import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';
import { admin, mp, confirmPayment, ProviderError } from '../_shared/enrollmentMp.ts';
import { COMBO_SLUG, COMBO_EXTRAS, COMBO_INSTALLMENTS, isCampaign, safeOrigin } from '../_shared/enrollmentMpRules.ts';

const text = z.string().trim().min(1).max(200);
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const applicationSchema = z.object({
  full_name: text.min(3).max(120), email: z.string().trim().email().max(160), cpf: text.max(20),
  birth_date: date, rg: text, rg_issuer: text, rg_issue_date: date, naturalidade: text,
  father_name: text, mother_name: text, cep: text, street: text, neighborhood: text, city: text,
  state: text.max(2), phone: text.max(30), schooling: text, graduation_year: text, institution: text,
  payment_method: text, course_modality: z.enum(['regular','competencia']),
  notes: z.string().max(4000).nullable().optional(), promo_code: z.string().max(40).optional(),
  custom_data: z.record(z.string().max(2000)).refine(v => Object.keys(v).length <= 50).optional(),
});
const schema = z.object({
  action: z.enum(['register','checkout','status']), id: z.string().uuid(), token: z.string().regex(/^[a-f0-9]{64}$/),
  slug: z.string().max(150).optional(), combo: z.string().max(500).optional(),
  application: applicationSchema.optional(), origin: z.string().max(300).optional(),
});
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

// Public pre-enrollment: a high-entropy per-form capability authorizes payment operations;
// no public SELECT policy or account-level credentials are exposed.
Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Método inválido' }, 405);
  try {
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) return json({ error: 'Dados inválidos', details: parsed.error.flatten() }, 400);
    const input = parsed.data;
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input.token));
    const hash = Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2,'0')).join('');
    const db = admin();
    if (input.action === 'register') {
      if (!input.application || !isCampaign(input.slug ?? '', input.combo ?? '')) return json({ error: 'Combo inválido' }, 400);
      const { data: course, error: courseError } = await db.from('courses').select('id').eq('slug', COMBO_SLUG).maybeSingle();
      if (courseError) throw courseError;
      if (!course) return json({ error: 'Curso não encontrado' }, 404);
      const { data: fields, error: fieldsError } = await db.from('enrollment_custom_fields').select('field_key,required').eq('active', true);
      if (fieldsError) throw fieldsError;
      if (fields?.some(f => f.required && !input.application?.custom_data?.[f.field_key]?.trim())) return json({ error: 'Preencha os campos complementares obrigatórios' }, 400);
      const { error } = await db.rpc('enrollment_mp_register', {
        _id: input.id, _token_hash: hash,
        _application: {
          ...input.application, course_id: course.id,
          course_title: 'COMBO: Técnico em Refrigeração e Climatização + Instalação e Manutenção do Ar Condicionado + PMOC + Placas + Principais Defeitos do Ar Condicionado',
          source: '/matricula/tecnico-em-refrigeracao-e-climatizacao',
        },
      });
      if (error) throw error;
      return json({ id: input.id, status: 'pending' });
    }
    const { data: order, error } = await db.from('enrollment_mp_payments').select('*').eq('id', input.id).eq('token_hash', hash).maybeSingle();
    if (error) throw error;
    if (!order) return json({ error: 'Pagamento não encontrado ou acesso inválido' }, 403);
    if (input.action === 'status') {
      const result = await mp(`v1/payments/search?external_reference=${encodeURIComponent(`enrollment:${order.id}`)}&sort=date_created&criteria=desc&limit=100`);
      for (const payment of result.results ?? []) {
        if (['approved','refunded','charged_back'].includes(payment.status) && /^\d+$/.test(String(payment.id))) await confirmPayment(String(payment.id));
      }
      const { data: fresh, error: freshError } = await db.from('enrollment_mp_payments').select('status').eq('id', order.id).single();
      if (freshError) throw freshError;
      return json({ status: fresh.status });
    }
    if (order.status !== 'pending') return json({ error: 'Este pagamento já foi concluído; consulte a escola', status: order.status }, 409);
    if (order.checkout_url) return json({ init_point: order.checkout_url });
    const { data: application, error: appError } = await db.from('enrollment_applications').select('email,full_name').eq('id', order.application_id).single();
    if (appError) throw appError;
    const returnPath = `/matricula/${COMBO_SLUG}?combo=${COMBO_EXTRAS.join(',')}&payment_order=${order.id}`;
    const origin = safeOrigin(input.origin ?? '');
    const body = {
      items: [{ id: order.id, title: 'Multplick — Combo 5 cursos Refrigeração', quantity: 1, unit_price: order.amount_cents / 100, currency_id: order.currency }],
      payer: { email: application.email, name: application.full_name },
      payment_methods: { installments: COMBO_INSTALLMENTS },
      external_reference: `enrollment:${order.id}`,
      notification_url: `${Deno.env.get('SUPABASE_URL')}/functions/v1/enrollment-mp-webhook`,
      back_urls: { success: `${origin}${returnPath}`, pending: `${origin}${returnPath}`, failure: `${origin}${returnPath}` },
      auto_return: 'approved', statement_descriptor: 'MULTPLICK',
    };
    let preference;
    try { preference = await mp('checkout/preferences', body, `enrollment-${order.id}-${order.attempt}`); }
    catch (err) {
      if (err instanceof ProviderError && err.status >= 400 && err.status < 500) {
        const { error: attemptError } = await db.from('enrollment_mp_payments').update({ attempt: order.attempt + 1 }).eq('id', order.id).eq('attempt', order.attempt);
        if (attemptError) throw attemptError;
      }
      throw err;
    }
    if (typeof preference.init_point !== 'string' || !preference.init_point.startsWith('https://')) throw new Error('Mercado Pago não retornou o endereço de pagamento');
    const { error: updateError } = await db.from('enrollment_mp_payments').update({ preference_id: String(preference.id), checkout_url: preference.init_point, updated_at: new Date().toISOString() }).eq('id', order.id);
    if (updateError) throw updateError;
    return json({ init_point: preference.init_point });
  } catch (err) {
    if (err instanceof ProviderError) return json({ error: 'Mercado Pago não concluiu a solicitação', status: err.status, details: err.details }, err.status);
    console.error('enrollment-mp', err);
    return json({ error: 'Não foi possível concluir a solicitação. Tente novamente.' }, 500);
  }
});