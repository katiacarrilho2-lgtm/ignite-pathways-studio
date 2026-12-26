import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { netCents, parseRepasse } from "./repasse";

describe("repasse e valor líquido da venda", () => {
  it("valor líquido = valor pago − repasse", () => {
    expect(netCents(99990, 30000)).toBe(69990);
  });
  it("sem repasse, o líquido é o valor pago", () => {
    expect(netCents(99990, null)).toBe(99990);
  });
  it("o repasse é opcional: campo vazio significa sem repasse", () => {
    expect(parseRepasse("", 99990)).toEqual({ ok: true, cents: null });
  });
  it("lê o valor digitado em reais", () => {
    expect(parseRepasse("350,50", 99990)).toEqual({ ok: true, cents: 35050 });
    expect(parseRepasse("1.200,00", 200000)).toEqual({ ok: true, cents: 120000 });
  });
  it("recusa repasse maior que o valor da venda", () => {
    expect(parseRepasse("1000,00", 99990).ok).toBe(false);
  });
  it("recusa valor negativo ou sem números", () => {
    expect(parseRepasse("-50", 99990).ok).toBe(false);
    expect(parseRepasse("abc", 99990).ok).toBe(false);
  });
});
