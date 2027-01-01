import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { canReplaceWithNumericPassword, generateNumericPassword, isWeakPasswordError } from "../_shared/initialPassword.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "Não autenticado" }, 401);
    const { data: userData, error: userErr } = await admin.auth.getUser(authHeader.replace("Bearer ", ""));
    if (userErr || !userData.user) return json({ error: "Token inválido" }, 401);
    const { data: hasPerm } = await admin.rpc("has_permission", { _user_id: userData.user.id, _permission: "manage_users" });
    const { data: hasCourse } = await admin.rpc("has_permission", { _user_id: userData.user.id, _permission: "manage_courses" });
    if (!hasPerm && !hasCourse) return json({ error: "Sem permissão" }, 403);

    const { user_id, password } = await req.json();
    const cleanPassword = String(password ?? "").trim();
    if (!user_id || !cleanPassword || cleanPassword.length < 4) return json({ error: "Parâmetros inválidos" }, 400);

    const { data: target, error: targetError } = await admin.auth.admin.getUserById(user_id);
    if (targetError || !target.user) return json({ error: "Usuário não encontrado" }, 404);
    const { data: visibleProfile } = await admin.from("profiles").select("account_id").eq("user_id", user_id).maybeSingle();
    const { data: master } = await admin.rpc("is_network_master", { _uid: userData.user.id });
    const { data: callerAccount } = await admin.rpc("user_home_account_id", { _uid: userData.user.id });
    if (!master && (!visibleProfile || visibleProfile.account_id !== callerAccount)) return json({ error: "Sem permissão para este aluno" }, 403);
    const { data: targetRoles } = await admin.from("user_roles").select("role").eq("user_id", user_id);
    // O contador também troca a senha no primeiro acesso depois de uma redefinição.
    const { data: targetIsContador } = await admin.rpc("is_contador", { _user_id: user_id });
    const { data: profile, error: profileError } = await admin
      .from("profiles")
      .select("username")
      .eq("user_id", user_id)
      .maybeSingle();
    if (profileError) return json({ error: profileError.message }, 400);

    const username = String(profile?.username ?? "").trim().toLowerCase();
    const loginEmail = username ? `${username}@multplick.local` : undefined;

    // Se a provisória numérica constar na lista de senhas vazadas, gera outra e tenta de novo.
    let effectivePassword = cleanPassword;
    let updateError: string | null = null;
    for (let attempt = 0; attempt < 5; attempt++) {
      const { error } = await admin.auth.admin.updateUserById(user_id, {
        password: effectivePassword,
        app_metadata: { ...target.user.app_metadata, must_change_password: (targetRoles ?? []).length === 0 || targetIsContador === true },
        ...(loginEmail ? { email: loginEmail, email_confirm: true, user_metadata: { username } } : {}),
      });
      if (!error) { updateError = null; break; }
      updateError = error.message;
      if (isWeakPasswordError(error.message) && canReplaceWithNumericPassword(effectivePassword)) {
        effectivePassword = generateNumericPassword();
        continue;
      }
      break;
    }
    if (updateError) return json({ error: updateError }, 400);
    return json({ ok: true, username: username || null, password: effectivePassword });
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});