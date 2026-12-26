import { supabase } from "@/integrations/supabase/client";
import { parseBRLToCents } from "@/lib/crm";

/** Onde o repasse está ligado: parcela do Financeiro, ficha de venda ou card do CRM. */
export type RepasseKind = "installment" | "application" | "lead";
const COLUMN = { installment: "installment_id", application: "application_id", lead: "lead_id" } as const;

const cents = (v: number | null | undefined) => (Number.isFinite(Number(v)) ? Number(v) : 0);

/** Valor líquido da escola = valor pago − repasse à faculdade parceira. */
export const netCents = (paidCents: number | null | undefined, repasseCents: number | null | undefined) =>
  cents(paidCents) - cents(repasseCents);

/**
 * Lê o repasse digitado. Campo vazio = sem repasse (opcional).
 * O repasse não pode ser negativo nem maior que o valor da venda.
 */
export function parseRepasse(input: string, paidCents: number | null | undefined):
  { ok: true; cents: number | null } | { ok: false; error: string } {
  const raw = (input ?? "").trim();
  if (!raw) return { ok: true, cents: null };
  if (!/\d/.test(raw) || raw.includes("-")) return { ok: false, error: "Informe um valor de repasse válido." };
  const value = parseBRLToCents(raw);
  if (value <= 0) return { ok: true, cents: null };
  if (value > cents(paidCents)) return { ok: false, error: "O repasse não pode ser maior que o valor da venda." };
  return { ok: true, cents: value };
}

export const centsToInput = (v: number | null | undefined) =>
  cents(v) > 0 ? (cents(v) / 100).toFixed(2).replace(".", ",") : "";

/** Repasses de vários registros de uma vez (id → centavos). Só a equipe do painel recebe dados. */
export async function loadRepasses(kind: RepasseKind, ids: string[]): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  const col = COLUMN[kind];
  for (let i = 0; i < ids.length; i += 200) {
    const { data, error } = await supabase.from("venda_repasses").select(`${col}, repasse_cents`).in(col, ids.slice(i, i + 200));
    if (error) throw new Error(error.message);
    for (const row of (data ?? []) as unknown as Record<string, unknown>[]) out[String(row[col])] = cents(row.repasse_cents as number);
  }
  return out;
}

/** Grava o repasse; sem valor, remove o registro (venda sem repasse). */
export async function saveRepasse(kind: RepasseKind, id: string, repasseCents: number | null): Promise<void> {
  const col = COLUMN[kind];
  if (!repasseCents || repasseCents <= 0) {
    const { error } = await supabase.from("venda_repasses").delete().eq(col, id);
    if (error) throw new Error(error.message);
    return;
  }
  const payload = { [col]: id, repasse_cents: repasseCents } as { repasse_cents: number };
  const { error } = await supabase.from("venda_repasses").upsert(payload, { onConflict: col });
  if (error) throw new Error(error.message);
}
