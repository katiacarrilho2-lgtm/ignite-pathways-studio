/** Regras da Central Financeira, Fiscal e Contábil (sem acesso a dados). */

export const CONTABIL_FOLDERS = [
  { key: "contrato_social", label: "Contrato social" },
  { key: "nf_emitidas", label: "Notas fiscais emitidas" },
  { key: "nf_recebidas", label: "Notas fiscais recebidas" },
  { key: "certidoes", label: "Certidões" },
  { key: "impostos_guias", label: "Impostos e guias" },
  { key: "contabil_contratos", label: "Contratos" },
  { key: "contabil_outros", label: "Outros" },
] as const;

export type ContabilCategoria = (typeof CONTABIL_FOLDERS)[number]["key"];
export const CONTABIL_CATEGORIAS: string[] = CONTABIL_FOLDERS.map(f => f.key);
export const isContabilCategoria = (categoria: string | null | undefined) => !!categoria && CONTABIL_CATEGORIAS.includes(categoria);
export const folderLabel = (key: string) => CONTABIL_FOLDERS.find(f => f.key === key)?.label ?? key;

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const parseDate = (iso: string) => { const [y, m, d] = iso.slice(0, 10).split("-").map(Number); return new Date(y, m - 1, d); };
export const isoDate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const dataBr = (iso: string | null | undefined) => (iso ? parseDate(iso).toLocaleDateString("pt-BR") : "—");

/** Dias corridos de hoje até a data (negativo = já passou). */
export const diasAte = (iso: string, hoje: Date) => Math.round((parseDate(iso).getTime() - startOfDay(hoje).getTime()) / 86400000);

export type ValidadeStatus = "vencida" | "vencendo" | "valida";
/** Vencida (vermelho), vence em até 30 dias (amarelo) ou válida (verde). Sem data = sem selo. */
export function validadeStatus(validade: string | null | undefined, hoje: Date): ValidadeStatus | null {
  if (!validade) return null;
  const dias = diasAte(validade, hoje);
  if (dias < 0) return "vencida";
  return dias <= 30 ? "vencendo" : "valida";
}
export const VALIDADE_LABEL: Record<ValidadeStatus, string> = { vencida: "Vencida", vencendo: "Vence em até 30 dias", valida: "Válida" };

/** Provisão estimada do DAS = faturamento do mês × alíquota efetiva configurada. */
export function provisaoDasCents(faturamentoCents: number, aliquotaPct: number | null | undefined): number | null {
  if (aliquotaPct == null || !Number.isFinite(aliquotaPct)) return null;
  return Math.round((faturamentoCents * aliquotaPct) / 100);
}

/** Próximo vencimento do DAS (dia 20) e dias restantes; no próprio dia 20 restam 0 dias. */
export function proximoVencimentoDas(hoje: Date): { data: Date; dias: number } {
  const base = startOfDay(hoje);
  const data = base.getDate() <= 20 ? new Date(base.getFullYear(), base.getMonth(), 20) : new Date(base.getFullYear(), base.getMonth() + 1, 20);
  return { data, dias: Math.round((data.getTime() - base.getTime()) / 86400000) };
}

/** Aceita "6", "6,5" ou "6.5%"; devolve null quando vazio ou fora de 0–100. */
export function parseAliquota(input: string): number | null {
  const n = Number(input.replace("%", "").trim().replace(",", "."));
  if (!input.trim() || !Number.isFinite(n) || n < 0 || n > 100) return null;
  return Math.round(n * 100) / 100;
}

export const CHECKLIST_PADRAO = [
  { chave: "conferir_matriculas_receitas", titulo: "Conferir matrículas e receitas" },
  { chave: "conferir_extratos_bancarios", titulo: "Conferir extratos bancários" },
  { chave: "conferir_notas_emitidas", titulo: "Conferir notas fiscais emitidas" },
  { chave: "conferir_notas_professores_fornecedores", titulo: "Conferir notas de professores e fornecedores" },
  { chave: "conferir_despesas_comprovantes", titulo: "Conferir despesas e comprovantes" },
  { chave: "revisar_parcelas_inadimplencia", titulo: "Revisar parcelas, cancelamentos e inadimplência" },
  { chave: "pro_labore_lancado", titulo: "Pró-labore do mês lançado e recibo arquivado" },
  { chave: "relatorio_financeiro_mensal", titulo: "Gerar relatório financeiro mensal" },
  { chave: "enviar_documentacao_contador", titulo: "Enviar documentação ao contador" },
  { chave: "receber_apuracao_conferir_das", titulo: "Receber apuração e conferir o DAS" },
  { chave: "arquivar_guias_comprovantes", titulo: "Arquivar guias e comprovantes" },
] as const;

export const CALENDARIO_FIXO = [
  { quando: "Dia 5", oque: "Fecha o financeiro do mês anterior" },
  { quando: "Dia 10", oque: "Documentação ao contador" },
  { quando: "Dia 15", oque: "Conferir apuração" },
  { quando: "Dia 20", oque: "DAS" },
  { quando: "31/03", oque: "DEFIS anual" },
] as const;

export const ordemChecklist = (chave: string) => { const i = CHECKLIST_PADRAO.findIndex(p => p.chave === chave); return i < 0 ? 999 : i; };
export const percentualConcluido = (itens: { concluido: boolean }[]) => (itens.length ? Math.round((itens.filter(i => i.concluido).length / itens.length) * 100) : 0);

const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
export const ymOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
export const isYm = (v: string | null | undefined): v is string => !!v && /^\d{4}-(0[1-9]|1[0-2])$/.test(v);
export const shiftYm = (ym: string, delta: number) => { const [y, m] = ym.split("-").map(Number); return ymOf(new Date(y, m - 1 + delta, 1)); };
export const ymLabel = (ym: string) => `${MESES[Number(ym.slice(5)) - 1]} de ${ym.slice(0, 4)}`;
