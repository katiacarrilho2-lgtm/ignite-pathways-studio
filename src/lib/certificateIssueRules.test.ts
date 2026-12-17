import { describe, expect, it } from "vitest";
import { matriculaConcluida, observacoesDaEmissao, temCertificadoAtivo } from "./certificateIssueRules";

describe("emissão manual de certificados", () => {
  it("considera concluída por progresso 100%, completed_at ou status", () => {
    expect(matriculaConcluida({ status: "active", progress: 100 })).toBe(true);
    expect(matriculaConcluida({ status: "active", progress: 40, completed_at: "2026-12-01T00:00:00Z" })).toBe(true);
    expect(matriculaConcluida({ status: "completed", progress: 0 })).toBe(true);
    expect(matriculaConcluida({ status: "active", progress: 99, completed_at: null })).toBe(false);
    expect(matriculaConcluida(null)).toBe(false);
  });

  it("exige justificativa quando a matrícula não está concluída e a salva no formato pedido", () => {
    expect(observacoesDaEmissao(false, "   ", "algo")).toBeUndefined();
    expect(observacoesDaEmissao(false, " Aluno concluiu presencialmente ", "")).toBe(
      "Justificativa de emissão manual: Aluno concluiu presencialmente",
    );
    expect(observacoesDaEmissao(true, "", "")).toBeNull();
  });

  it("bloqueia quando já há certificado não cancelado do mesmo aluno e curso", () => {
    const certs = [
      { user_id: "u1", course_id: "c1", status: "cancelado" },
      { user_id: "u1", course_id: "c2", status: "ativo" },
    ];
    expect(temCertificadoAtivo(certs, "u1", "c1")).toBe(false);
    expect(temCertificadoAtivo(certs, "u1", "c2")).toBe(true);
    expect(temCertificadoAtivo(certs, "u2", "c2")).toBe(false);
  });
});
