import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

// Aviso de pagamento da InfinitePay para parcelas. Nunca confia no conteúdo:
// confirma na API oficial (payment_check) e confere o valor antes da baixa.
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  let p: Record<string, any> = {};
  try { p = await req.json(); } catch { return json({ ok: false }, 400); }
  const id = String(p.order_nsu ?? "");
  const nsu = p.transaction_nsu ? String(p.transaction_nsu) : null;
  const slug = p.invoice_slug ?? p.slug ?? null;
  const log = (resultado: string, extra: unknown = null) =>
    sb.from("store_webhook_logs").insert({ provider: "infinitepay_parcela", order_nsu: id, resultado, payload: { recebido: p, extra } });
  if (!/^[0-9a-f-]{36}$/i.test(id) || !nsu || !slug) { await log("dados_incompletos"); return json({ ok: false }, 400); }

  const { data: i } = await sb.from("installments").select("id,status,valor_cents,valor_final_cents").eq("id", id).maybeSingle();
  if (!i) { await log("parcela_inexistente"); return json({ ok: false }, 400); }
  if (i.status === "pago") { await log("duplicado"); return json({ ok: true }); }

  const handle = (Deno.env.get("INFINITEPAY_HANDLE") || "").replace(/^\$/, "").trim();
  const r = await fetch("https://api.infinitepay.io/invoices/public/checkout/payment_check", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ handle, order_nsu: id, transaction_nsu: nsu, slug }),
  });
  const chk = await r.json().catch(() => ({}));
  if (!r.ok || !chk?.success || !chk?.paid) { await log("nao_confirmado", chk); return json({ ok: true }); }
  const devido = i.valor_final_cents ?? i.valor_cents;
  const pago = Number(chk.paid_amount ?? chk.amount ?? 0);
  if (pago < devido) { await log("valor_menor", chk); return json({ ok: true }); }

  const { error } = await sb.from("installments").update({
    status: "pago", paid_at: new Date().toISOString(), forma_pagamento: "infinitepay", infinitepay_nsu: nsu,
  }).eq("id", id).neq("status", "pago");
  await log(error ? "erro" : "pago", error?.message ?? chk);
  return json({ ok: !error }, error ? 500 : 200);
});
