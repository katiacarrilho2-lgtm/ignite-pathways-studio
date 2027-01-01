import { describe, expect, it } from "vitest";
import { dataBr, montarLinhasChamada } from "./chamadaFolha";

describe("folha de chamada", () => {
  it("ordena os alunos e completa com linhas em branco até a capacidade", () => {
    const linhas = montarLinhasChamada([{ nome: "Zélia", rg: "" }, { nome: "ana", rg: "12.345" }, { nome: "Érica", rg: "" }], 5);
    expect(linhas.map(l => [l.numero, l.nome, l.rg])).toEqual([[1, "ana", "12.345"], [2, "Érica", ""], [3, "Zélia", ""], [4, "", ""], [5, "", ""]]);
  });

  it("lista todos os alunos mesmo acima da capacidade", () => {
    expect(montarLinhasChamada([{ nome: "A", rg: "" }, { nome: "B", rg: "" }], 1)).toHaveLength(2);
  });

  it("formata a data", () => {
    expect(dataBr("2026-12-12")).toBe("12/12/2026");
    expect(dataBr("")).toBe("");
  });
});
