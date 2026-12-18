import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "https://esm.sh/zod@3.25.76";

const schema = z.object({ current_password: z.string().min(1).max(256), password: z.string().min(8).max(256) });
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...corsHeaders, "Content-Type": "application/json" },
});

Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Método inválido" }, 405);
  try {
    const authorization = req.headers.get("Authorization") || "";
    const token = authorization.replace(/^Bearer\s+/i, "");
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
    const { data: verified, error: authError } = await admin.auth.getUser(token);
    if (authError || !verified.user) return json({ error: "Entre novamente para trocar sua senha." }, 401);
    const parsed = schema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ error: "Informe a senha atual e uma nova senha com pelo menos 8 caracteres." }, 400);
    const { current_password, password } = parsed.data;
    if (password === current_password || password === "Multplick@123") return json({ error: "Escolha uma senha pessoal diferente da senha inicial." }, 400);
    if (verified.user.app_metadata.must_change_password !== true) return json({ error: "A troca de primeiro acesso não está pendente." }, 409);
    // A troca passa pelo Auth do próprio aluno: mantém a verificação de senha atual e a proteção de senhas vazadas.
    const client = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: authorization } }, auth: { persistSession: false },
    });
    // Confirma a senha atual mesmo quando a configuração global não a exige.
    const { error: currentError } = await client.auth.signInWithPassword({ email: verified.user.email!, password: current_password });
    if (currentError) return json({ error: "Senha atual inválida." }, 400);
    const { error: changeError } = await client.auth.updateUser({ password, current_password });
    if (changeError) return json({ error: "Senha não aceita. Escolha uma senha mais forte e diferente de senhas comuns." }, 400);
    const { error: flagError } = await admin.auth.admin.updateUserById(verified.user.id, {
      app_metadata: { ...verified.user.app_metadata, must_change_password: false },
    });
    if (flagError) return json({ error: "A senha foi alterada, mas a liberação falhou. Tente novamente usando sua nova senha como senha atual." }, 500);
    return json({ ok: true });
  } catch { return json({ error: "Não foi possível trocar a senha. Tente novamente." }, 500); }
});