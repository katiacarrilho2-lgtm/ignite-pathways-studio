export const TOTAL_QUESTOES = 20;
export const MIN_ACERTOS = 14;
export type ModalidadeNatal = "tecnico" | "eja" | "graduacao" | "pos";
export type SituacaoNatal = "incompleto" | "aprovado" | "nao_aprovado";
// A nota oficial deve vir exclusivamente do servidor.
export function resultadoObjetivo(acertos: number) {
  if (!Number.isInteger(acertos) || acertos < 0 || acertos > TOTAL_QUESTOES) throw new Error("Número de acertos inválido");
  return { acertos, nota: acertos * 5, aprovado: acertos >= MIN_ACERTOS };
}
export function whatsappNatal(aprovado: boolean): string | null {
  if (!aprovado) return null;
  return "https://wa.me/5518996841902?text=" + encodeURIComponent("Olá! Realizei a prova gratuita da Campanha de Natal Multplick, fui aprovado(a) e desejo conversar sobre a matrícula.");
}
export const RESULTADO_NATAL = {
  aprovado: { label: "APROVADO", className: "bg-emerald-100 text-emerald-800" },
  nao_aprovado: { label: "NÃO APROVADO", className: "bg-red-100 text-red-800" },
  incompleto: { label: "NÃO CONCLUIU", className: "bg-neutral-100 text-neutral-700" },
} as const;
