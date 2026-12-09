import { supabase } from "@/integrations/supabase/client";

/** Cria (ou reaproveita) o link InfinitePay de uma ou mais parcelas. */
export async function linksInfinitePay(ids: string[]): Promise<{ id: string; url?: string; error?: string }[]> {
  const { data, error } = await supabase.functions.invoke("installment-infinitepay", { body: { ids } });
  if (error) {
    let msg = "Não foi possível gerar a cobrança InfinitePay";
    try { const b = await (error as any).context?.json(); if (typeof b?.error === "string") msg = b.error; } catch { /* */ }
    throw new Error(msg);
  }
  return data?.results ?? [];
}
