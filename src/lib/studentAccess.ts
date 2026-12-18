// Senha provisória do primeiro acesso: a mesma para todos os alunos, 8 números.
// Senhas de 6 números (como 123456) são recusadas pela proteção contra senhas
// vazadas; este valor foi testado no backend e é aceito. O aluno é obrigado a
// criar uma senha pessoal no primeiro acesso.
export const INITIAL_STUDENT_PASSWORD = "20261218";

export function mustChangeStudentPassword(user: { app_metadata?: Record<string, unknown> } | null) {
  return user?.app_metadata?.must_change_password === true;
}

export function passwordChangeError(current: string, password: string, confirmation: string) {
  if (!current) return "Informe sua senha atual.";
  if (password.length < 8) return "A nova senha deve ter pelo menos 8 caracteres.";
  if (password === current) return "Escolha uma senha pessoal diferente da senha inicial.";
  if (password !== confirmation) return "As senhas não coincidem.";
  return null;
}
