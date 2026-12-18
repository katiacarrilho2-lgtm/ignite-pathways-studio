import { describe, expect, it } from "vitest";
import { generateInitialStudentPassword, mustChangeStudentPassword, passwordChangeError } from "./studentAccess";

describe("primeiro acesso do aluno", () => {
  it("gera senha provisória de 8 números, nunca 123456", () => {
    for (let i = 0; i < 30; i++) {
      const password = generateInitialStudentPassword();
      expect(password).toMatch(/^\d{8}$/);
      expect(password).not.toBe("123456");
      expect(password[0]).not.toBe("0");
    }
  });
  it("gera provisórias diferentes entre alunos", () => {
    expect(generateInitialStudentPassword()).not.toBe(generateInitialStudentPassword());
  });
  it("exige troca apenas para o indicador do servidor, sem afetar contas existentes", () => {
    expect(mustChangeStudentPassword({ app_metadata: { must_change_password: true } })).toBe(true);
    expect(mustChangeStudentPassword({ app_metadata: { must_change_password: false } })).toBe(false);
    expect(mustChangeStudentPassword({})).toBe(false);
    expect(mustChangeStudentPassword(null)).toBe(false);
  });
  it("exige senha atual, nova senha pessoal e confirmação", () => {
    const provisoria = generateInitialStudentPassword();
    expect(passwordChangeError("", "Pessoal!8#2026", "Pessoal!8#2026")).toBeTruthy();
    expect(passwordChangeError(provisoria, "123456", "123456")).toBeTruthy();
    expect(passwordChangeError(provisoria, provisoria, provisoria)).toBeTruthy();
    expect(passwordChangeError(provisoria, "Pessoal!8#2026", "outra")).toBeTruthy();
    expect(passwordChangeError(provisoria, "Pessoal!8#2026", "Pessoal!8#2026")).toBeNull();
  });
});
