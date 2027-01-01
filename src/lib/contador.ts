import { supabase } from "@/integrations/supabase/client";

/** Página inicial do Contador: qualquer outra área do painel devolve para cá. */
export const CONTADOR_HOME = "/admin/contabil";
/** Login reservado ao contador; a numeração automática dos outros usuários nunca o ocupa. */
export const CONTADOR_USERNAME = "002";
/** Nome da aba do menu que reúne as áreas do contador. */
export const CONTADOR_MENU = "CONTADOR";

const limpa = (pathname: string) => pathname.replace(/\/+$/, "") || "/";

/** O Contador só abre a Central Contábil (e suas subpáginas) e o Financeiro. */
export const contadorPodeAbrir = (pathname: string) => {
  const p = limpa(pathname);
  return p === CONTADOR_HOME || p.startsWith(`${CONTADOR_HOME}/`) || p === "/admin/financeiro";
};

const PAGINAS: Record<string, string> = {
  "/admin/contabil": "Central Contábil",
  "/admin/contabil/notas-fiscais": "Notas fiscais",
  "/admin/contabil/documentos": "Outros documentos da empresa",
  "/admin/contabil/simples-nacional": "Simples Nacional",
  "/admin/contabil/central": "Checklist de fechamento",
  "/admin/contabil/regularidade": "Regularidade fiscal",
  "/admin/contabil/viabilidade": "Viabilidade de turmas",
  "/admin/financeiro": "Financeiro",
};
export const contadorPagina = (pathname: string) => PAGINAS[limpa(pathname)] ?? limpa(pathname);

/** Ações registradas pela tela; as alterações do checklist são registradas pelo próprio banco de dados. */
export type AcaoContador = "login" | "pagina_aberta" | "pagina_bloqueada" | "documento_visualizado" | "documento_baixado";

export const ACAO_LABEL: Record<string, string> = {
  login: "Entrou no painel",
  pagina_aberta: "Abriu a página",
  pagina_bloqueada: "Tentou abrir uma área não liberada",
  documento_visualizado: "Visualizou documento",
  documento_baixado: "Baixou documento",
  checklist_gerado: "Abriu um novo mês no checklist",
  checklist_marcado: "Marcou item do checklist",
  checklist_desmarcado: "Desmarcou item do checklist",
  checklist_observacao: "Alterou observação do checklist",
};
export const acaoLabel = (acao: string) => ACAO_LABEL[acao] ?? acao;

/** Grava a atividade do Contador. O servidor ignora a chamada de quem não é Contador. */
export async function registrarAtividadeContador(acao: AcaoContador, detalhes?: string) {
  try {
    await supabase.rpc("contador_registrar_atividade", { _acao: acao, _detalhes: detalhes });
  } catch {
    /* o registro nunca deve travar a tela */
  }
}
