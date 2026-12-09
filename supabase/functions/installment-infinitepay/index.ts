import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3";

// Cria (ou reaproveita) o link InfinitePay de parcelas. Quem chama só enxerga
// as parcelas que a RLS permite (o próprio aluno ou a equipe).
const Body = z.object({ ids: z.array(z.string().uuid()).min(1).max(60) });
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const auth = req.headers.get("Authorization");
  if (!auth) return json({ error: "Sua sessão expirou. Entre novamente." }, 401);
  const url = Deno.env.get("SUPABASE_URL")!;
  const user = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
  const { data: u } = await user.auth.getUser();
  if (!u?.user) return json({ error: "Sua sessão expirou. Entre novamente." }, 401);
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return json({ error: parsed.error.flatten().fieldErrors }, 400);

  const handle = (Deno.env.get("INFINITEPAY_HANDLE") || "").replace(/^\$/, "").trim();
  if (!handle) return json({ error: "InfinitePay ainda não configurada." }, 503);

  const { data: rows, error } = await user.from("installments")
    .select("id, numero, valor_cents, valor_final_cents, vencimento, status, infinitepay_url, infinitepay_link_cents, enrollments(courses(title))")
    .in("id", parsed.data.ids);
  if (error) return json({ error: error.message }, 400);

  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const out: { id: string; url?: string; error?: string }[] = [];
  for (const r of rows ?? []) {
    if (r.status === "pago" || r.status === "cancelado") { out.push({ id: r.id, error: "Parcela já paga ou cancelada" }); continue; }
    const cents = r.valor_final_cents ?? r.valor_cents;
    if (r.infinitepay_url && r.infinitepay_link_cents === cents) { out.push({ id: r.id, url: r.infinitepay_url }); continue; }
    const curso = (r as any).enrollments?.courses?.title ?? "Curso Multplick";
    const res = await fetch("https://api.infinitepay.io/invoices/public/checkout/links", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        handle, order_nsu: r.id,
        items: [{ quantity: 1, price: cents, description: `${curso} — Parcela ${r.numero}`.slice(0, 120) }],
        webhook_url: `${url}/functions/v1/installment-infinitepay-webhook`,
        redirect_url: "https://multplick.live/aluno/financeiro",
      }),
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok || !d?.url) { out.push({ id: r.id, error: "A InfinitePay recusou a cobrança" }); console.error("checkout", d); continue; }
    await admin.from("installments").update({ infinitepay_url: d.url, infinitepay_slug: d.slug ?? null, infinitepay_link_cents: cents }).eq("id", r.id);
    out.push({ id: r.id, url: d.url });
  }
  return json({ results: out });
});
