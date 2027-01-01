import { describe, expect, it } from "vitest";
import { bolsaDetalhe, bolsaObrigatoriaError, bolsaSugeridaCents } from "./bolsa";

describe("bolsa do aluno", () => {
  it("aplica os valores cadastrados por instituição e tipo", () => {
    expect(bolsaSugeridaCents("Faculdade LA", "Técnico regular")).toBe(22000);
    expect(bolsaSugeridaCents("Faculdade LA", "Técnico por competência")).toBe(28000);
    expect(bolsaSugeridaCents("Unicorp", "Técnico regular")).toBe(20000);
    expect(bolsaSugeridaCents("Unicorp", "Técnico por competência")).toBe(20000);
    expect(bolsaSugeridaCents("Unicorp", "Tecnólogo")).toBe(50000);
    expect(bolsaSugeridaCents("EducaNexus", "EJA")).toBe(20000);
  });

  it("deixa sem sugestão as combinações sem valor fixo", () => {
    expect(bolsaSugeridaCents("Faculdade LA", "Tecnólogo")).toBeNull();
    expect(bolsaSugeridaCents("EducaNexus", "Técnico regular")).toBeNull();
    expect(bolsaSugeridaCents("Outra", "EJA")).toBeNull();
  });

  it("exige valor somente para card matriculado", () => {
    expect(bolsaObrigatoriaError("matriculado", null)).toBe("Informe o valor da bolsa para cards matriculados.");
    expect(bolsaObrigatoriaError("matriculado", 0)).toBe("Informe o valor da bolsa para cards matriculados.");
    expect(bolsaObrigatoriaError("matriculado", 22000)).toBeNull();
    expect(bolsaObrigatoriaError("fechamento", null)).toBeNull();
  });

  it("monta o detalhe do card sem separador sobrando", () => {
    expect(bolsaDetalhe("Unicorp", "Tecnólogo")).toBe("Unicorp/Tecnólogo");
    expect(bolsaDetalhe("Outra", null)).toBe("Outra");
    expect(bolsaDetalhe(null, null)).toBe("");
  });
});
