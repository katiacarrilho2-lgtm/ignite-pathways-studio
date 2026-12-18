// Senha provisória do primeiro acesso: 8 números, fáceis de digitar no celular.
// Senhas de 6 números são recusadas pela proteção contra senhas vazadas; quando uma
// provisória é recusada, o backend gera outra e devolve a senha realmente gravada.
export function generateInitialStudentPassword(): string {
  const values = new Uint32Array(8);
  crypto.getRandomValues(values);
  return Array.from(values, (n, i) => String(i === 0 ? 1 + (n % 9) : n % 10)).join("");
}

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
