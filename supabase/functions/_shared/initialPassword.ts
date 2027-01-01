// Senha provisória de 8 números para o primeiro acesso do aluno: a mesma para todos.
// A proteção contra senhas vazadas rejeita praticamente toda senha de 6 números;
// este valor foi testado no backend e é aceito. Se um dia for recusado, o chamador
// gera outra senha numérica e devolve a senha realmente gravada.
export const INITIAL_STUDENT_PASSWORD = "20261218";

export function generateNumericPassword(length = 8): string {
  const size = Math.max(8, Math.min(32, Math.floor(length)));
  const values = new Uint32Array(size);
  crypto.getRandomValues(values);
  return Array.from(values, (n, i) => String(i === 0 ? 1 + (n % 9) : n % 10)).join("");
}

export function isWeakPasswordError(message: string): boolean {
  const text = message.toLowerCase();
  return text.includes("weak") || text.includes("easy to guess");
}

// Só vale tentar outra senha quando a recusada era a provisória numérica automática:
// uma senha digitada manualmente pelo operador deve continuar mostrando o erro.
export function canReplaceWithNumericPassword(password: string): boolean {
  return password === INITIAL_STUDENT_PASSWORD || /^\d{8}$/.test(password);
}

// Senha temporária forte (letras e números sem caracteres parecidos), mostrada uma única vez a quem cria o usuário.
export function generateTemporaryPassword(length = 14): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  const values = new Uint32Array(Math.max(12, Math.min(64, Math.floor(length))));
  crypto.getRandomValues(values);
  return Array.from(values, n => alphabet[n % alphabet.length]).join("");
}
