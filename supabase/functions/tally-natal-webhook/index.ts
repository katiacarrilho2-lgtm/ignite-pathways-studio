import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const FORM_ID = "WJ5zpa";
const encoder = new TextEncoder();
const reply = (status: number) => new Response(null, { status });
Deno.serve(async (req) => {
  if (req.method !== "POST") return reply(405);
  const secret = Deno.env.get("TALLY_NATAL_SIGNING_SECRET");
  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!secret || !url || !serviceKey) return reply(503);
  const signature = req.headers.get("Tally-Signature");
  if (!signature) return reply(401);
  const body = new Uint8Array(await req.arrayBuffer());
  if (body.length > 262144) return reply(413);
  try {
    const key = await crypto.subtle.importKey("raw", encoder.encode(secret), {name:"HMAC",hash:"SHA-256"}, false, ["verify"]);
    const valid = await crypto.subtle.verify("HMAC", key, Uint8Array.from(atob(signature), c=>c.charCodeAt(0)), body);
    if (!valid) return reply(401);
    const event = JSON.parse(new TextDecoder().decode(body));
    if (event.eventType !== "FORM_RESPONSE" || event.data?.formId !== FORM_ID) return reply(400);
    const data = event.data;
    if (typeof data.submissionId !== "string" || !Array.isArray(data.fields)) return reply(400);
    const db = createClient(url, serviceKey, {auth:{persistSession:false}});
    // RPC deliberately unavailable until reviewed migration is applied.
    // Never store full candidate payload in logs or public CRM description.
    const { error } = await db.rpc("natal_receber_tally", {p_submission_id:data.submissionId,p_payload:data});
    return reply(error ? 503 : 204);
  } catch { return reply(400); }
});
