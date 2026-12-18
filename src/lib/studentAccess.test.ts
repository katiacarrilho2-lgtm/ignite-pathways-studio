import { describe, expect, it } from "vitest";
import { INITIAL_STUDENT_PASSWORD, mustChangeStudentPassword, passwordChangeError } from "./studentAccess";

describe("primeiro acesso do aluno", () => {
  it("usa a mesma senha provisória de 8 números para todos os alunos", () => {
    expect(INITIAL_STUDENT_PASSWORD).toMatch(/^\d{8}$/);
    expect(INITIAL_STUDENT_PASSWORD).not.toBe("123456");
    expect(INITIAL_STUDENT_PASSWORD[0]).not.toBe("0");
  });
  it("exige troca apenas para o indicador do servidor, sem afetar contas existentes", () => {
    expect(mustChangeStudentPassword({ app_metadata: { must_change_password: true } })).toBe(true);
    expect(mustChangeStudentPassword({ app_metadata: { must_change_password: false } })).toBe(false);
    expect(mustChangeStudentPassword({})).toBe(false);
    expect(mustChangeStudentPassword(null)).toBe(false);
  });
  it("exige senha atual, nova senha pessoal e confirmação", () => {
    const provisoria = INITIAL_STUDENT_PASSWORD;
    expect(passwordChangeError("", "Pessoal!8#2026", "Pessoal!8#2026")).toBeTruthy();
    expect(passwordChangeError(provisoria, "123456", "123456")).toBeTruthy();
    expect(passwordChangeError(provisoria, provisoria, provisoria)).toBeTruthy();
    expect(passwordChangeError(provisoria, "Pessoal!8#2026", "outra")).toBeTruthy();
    expect(passwordChangeError(provisoria, "Pessoal!8#2026", "Pessoal!8#2026")).toBeNull();
  });
});
