import { describe, expect, it } from "vitest";
import { CHECKLIST_PADRAO, CONTABIL_CATEGORIAS, isContabilCategoria, parseAliquota, percentualConcluido, provisaoDasCents, proximoVencimentoDas, validadeStatus } from "./contabil";

const hoje = new Date(2027, 0, 1);

describe("regras da central contábil", () => {
  it("certidão: vencida, vence em até 30 dias ou válida", () => {
    expect(validadeStatus("2026-12-31", hoje)).toBe("vencida");
    expect(validadeStatus("2027-01-01", hoje)).toBe("vencendo");
    expect(validadeStatus("2027-01-31", hoje)).toBe("vencendo");
    expect(validadeStatus("2027-02-01", hoje)).toBe("valida");
    expect(validadeStatus(null, hoje)).toBeNull();
  });

  it("provisão do DAS = faturamento do mês × alíquota configurada", () => {
    expect(provisaoDasCents(2390000, 6)).toBe(143400);
    expect(provisaoDasCents(100000, 7.25)).toBe(7250);
    expect(provisaoDasCents(100000, null)).toBeNull();
  });

  it("próximo vencimento do DAS é o dia 20, com os dias restantes", () => {
    expect(proximoVencimentoDas(new Date(2027, 0, 1))).toEqual({ data: new Date(2027, 0, 20), dias: 19 });
    expect(proximoVencimentoDas(new Date(2027, 0, 20)).dias).toBe(0);
    expect(proximoVencimentoDas(new Date(2026, 11, 21))).toEqual({ data: new Date(2027, 0, 20), dias: 30 });
  });

  it("alíquota aceita vírgula e recusa valores fora de 0 a 100", () => {
    expect(parseAliquota("6,5")).toBe(6.5);
    expect(parseAliquota("101")).toBeNull();
    expect(parseAliquota("")).toBeNull();
  });

  it("checklist tem os 11 itens padrão e calcula o percentual concluído", () => {
    expect(CHECKLIST_PADRAO).toHaveLength(11);
    expect(new Set(CHECKLIST_PADRAO.map(i => i.chave)).size).toBe(11);
    expect(percentualConcluido([{ concluido: true }, { concluido: false }, { concluido: false }, { concluido: true }])).toBe(50);
    expect(percentualConcluido([])).toBe(0);
  });

  it("pastas contábeis não se misturam com as categorias de Documentos Internos", () => {
    expect(CONTABIL_CATEGORIAS).toHaveLength(7);
    expect(isContabilCategoria("certidoes")).toBe(true);
    expect(isContabilCategoria("contratos")).toBe(false);
    expect(isContabilCategoria("outros")).toBe(false);
    expect(isContabilCategoria("pedagogico")).toBe(false);
  });
});
