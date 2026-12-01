import { describe, it, expect } from "vitest";
import { resultadoObjetivo, whatsappNatal } from "./campanhaNatal";
describe("Campanha de Natal — regras objetivas", () => {
  it("reprova com 13 acertos", () => expect(resultadoObjetivo(13)).toEqual({ acertos: 13, nota: 65, aprovado: false }));
  it("aprova com 14 acertos", () => expect(resultadoObjetivo(14)).toEqual({ acertos: 14, nota: 70, aprovado: true }));
  it("aceita os limites", () => { expect(resultadoObjetivo(0).nota).toBe(0); expect(resultadoObjetivo(20).nota).toBe(100); });
  it("rejeita notas inválidas", () => { for (const n of [-1, 21, 13.5, NaN]) expect(() => resultadoObjetivo(n)).toThrow(); });
  it("só fornece link para aprovados", () => { expect(whatsappNatal(false)).toBeNull(); expect(whatsappNatal(true)).toContain("https://wa.me/5518996841902?text="); });
});
