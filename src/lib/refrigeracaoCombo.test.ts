import { describe, expect, it } from "vitest";
import { getRefrigeracaoComboPayment, REFRIGERACAO_COMBO_ENROLLMENT } from "./refrigeracaoCombo";

const combo = "instalacao-e-manutencao-do-ar-condicionado,pmoc-do-a-ao-z,placas,principais-defeitos-do-ar-condiciopnado";

describe("pagamento da pré-matrícula do combo", () => {
  it("mantém o Mercado Pago no link de pré-matrícula da campanha", () => {
    const url = new URL(REFRIGERACAO_COMBO_ENROLLMENT, "https://multplick.live");
    expect(url.pathname).toBe("/matricula/tecnico-em-refrigeracao-e-climatizacao");
    expect(url.searchParams.get("combo")).toBe(combo);
    expect(url.searchParams.get("pagar")).toBe("https://mpago.la/1QpqeiT");
  });
  it("permite pagamento no link original do combo já compartilhado", () => {
    expect(getRefrigeracaoComboPayment("tecnico-em-refrigeracao-e-climatizacao", combo)).toBe("https://mpago.la/1QpqeiT");
  });
  it("não aplica o pagamento do combo a cursos ou combos diferentes", () => {
    expect(getRefrigeracaoComboPayment("pmoc-do-a-ao-z", combo)).toBe("");
    expect(getRefrigeracaoComboPayment("tecnico-em-refrigeracao-e-climatizacao", "placas")).toBe("");
    expect(getRefrigeracaoComboPayment("tecnico-em-refrigeracao-e-climatizacao", "")).toBe("");
  });
});