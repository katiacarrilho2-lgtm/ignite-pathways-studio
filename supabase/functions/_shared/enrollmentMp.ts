import { createClient } from 'npm:@supabase/supabase-js@2';
import { matchesPayment } from './enrollmentMpRules.ts';
export const admin = () => {
  const url = Deno.env.get('SUPABASE_URL');
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) throw new Error('Configuração de pagamentos indisponível');
  return createClient(url, key);
};
export class ProviderError extends Error {
  constructor(public status: number, public details: string) { super(`Mercado Pago [${status}]: ${details}`); }
}
export async function mp(path: string, body?: unknown, idempotencyKey?: string) {
  const key = Deno.env.get('LOVABLE_API_KEY');
  const connection = Deno.env.get('MERCADOPAGO_CONNECTION_KEY');
  if (!key || !connection) throw new Error('Mercado Pago não configurado');
  const response = await fetch(`https://connector-gateway.lovable.dev/mercadopago/${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: `Bearer ${key}`, 'X-Connection-Api-Key': connection, 'Content-Type': 'application/json', ...(idempotencyKey ? { 'X-Idempotency-Key': idempotencyKey } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  if (!response.ok) {
    const details = await response.text();
    console.error('Mercado Pago', response.status, details);
    throw new ProviderError(response.status, details);
  }
  return response.json();
}
export async function confirmPayment(paymentId: string) {
  const payment = await mp(`v1/payments/${paymentId}`);
  const reference = String(payment.external_reference ?? '');
  if (!/^enrollment:[0-9a-f-]{36}$/i.test(reference)) return;
  const id = reference.slice('enrollment:'.length);
  const db = admin();
  const { data: order, error } = await db.from('enrollment_mp_payments').select('id,amount_cents,currency').eq('id', id).maybeSingle();
  if (error) throw error;
  if (!order || !matchesPayment(payment, order)) return;
  const { error: confirmError } = await db.rpc('enrollment_mp_confirm', {
    _id: id, _payment_id: String(payment.id), _status: payment.status,
    _amount_cents: Math.round(payment.transaction_amount * 100), _currency: payment.currency_id,
  });
  if (confirmError) throw confirmError;
}