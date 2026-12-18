import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Sonda temporária: verifica se a API administrativa aceita gravar a senha inicial 123456.
// Cria um usuário de teste, informa o resultado e apaga o usuário em seguida.
Deno.serve(async () => {
  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );

  const email = `probe-senha-${Date.now()}@multplick.local`;
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password: "123456",
    email_confirm: true,
  });

  const result: Record<string, unknown> = {
    created: Boolean(data?.user),
    create_error: error?.message ?? null,
  };

  if (data?.user?.id) {
    const del = await admin.auth.admin.deleteUser(data.user.id);
    result.deleted = !del.error;
    result.delete_error = del.error?.message ?? null;
  }

  return new Response(JSON.stringify(result), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});
