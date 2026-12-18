export const INITIAL_STUDENT_PASSWORD = "Multplick@123";

export function mustChangeStudentPassword(user: { app_metadata?: Record<string, unknown> } | null) {
  return user?.app_metadata?.must_change_password === true;
}

export function passwordChangeError(current: string, password: string, confirmation: string) {
  if (!current) return "Informe sua senha atual.";
  if (password.length < 8) return "A nova senha deve ter pelo menos 8 caracteres.";
  if (password === current || password === INITIAL_STUDENT_PASSWORD) return "Escolha uma senha pessoal diferente da senha inicial.";
  if (password !== confirmation) return "As senhas não coincidem.";
  return null;
}