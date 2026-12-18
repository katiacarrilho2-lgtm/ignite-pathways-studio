import { describe, expect, it } from "vitest";
import { INITIAL_STUDENT_PASSWORD, mustChangeStudentPassword, passwordChangeError } from "./studentAccess";

describe("primeiro acesso do aluno", () => {
  it("usa a senha institucional, nunca 123456", () => {
    expect(INITIAL_STUDENT_PASSWORD).toBe("Multplick@123");
    expect(INITIAL_STUDENT_PASSWORD).not.toBe("123456");
  });
  it("exige troca apenas para o indicador do servidor, sem afetar contas existentes", () => {
    expect(mustChangeStudentPassword({ app_metadata: { must_change_password: true } })).toBe(true);
    expect(mustChangeStudentPassword({ app_metadata: { must_change_password: false } })).toBe(false);
    expect(mustChangeStudentPassword({})).toBe(false);
    expect(mustChangeStudentPassword(null)).toBe(false);
  });
  it("exige senha atual, nova senha pessoal e confirmação", () => {
    expect(passwordChangeError("", "Pessoal!8#2026", "Pessoal!8#2026")).toBeTruthy();
    expect(passwordChangeError(INITIAL_STUDENT_PASSWORD, "123456", "123456")).toBeTruthy();
    expect(passwordChangeError(INITIAL_STUDENT_PASSWORD, INITIAL_STUDENT_PASSWORD, INITIAL_STUDENT_PASSWORD)).toBeTruthy();
    expect(passwordChangeError(INITIAL_STUDENT_PASSWORD, "Pessoal!8#2026", "outra")).toBeTruthy();
    expect(passwordChangeError(INITIAL_STUDENT_PASSWORD, "Pessoal!8#2026", "Pessoal!8#2026")).toBeNull();
  });
});