// Regras da emissão manual de certificados (tela Certificação do painel).

export type EnrollmentForIssue = { status?: string | null; progress?: number | null; completed_at?: string | null };

const STATUS_CONCLUIDA = ["completed", "concluida", "concluída", "concluido", "concluído", "finalizada", "finalizado"];

/** Matrícula concluída: progresso 100%, data de conclusão ou status de concluída. */
export const matriculaConcluida = (e: EnrollmentForIssue | null | undefined): boolean => {
  if (!e) return false;
  if ((e.progress ?? 0) >= 100) return true;
  if (e.completed_at) return true;
  return STATUS_CONCLUIDA.includes((e.status ?? "").trim().toLowerCase());
};

/** Já existe certificado não cancelado para o mesmo aluno e curso. */
export const temCertificadoAtivo = (
  certs: { user_id: string; course_id: string; status?: string | null }[],
  userId: string,
  courseId: string,
): boolean => certs.some((c) => c.user_id === userId && c.course_id === courseId && c.status !== "cancelado");

/** Texto salvo em `observacoes`; null quando a justificativa obrigatória está vazia. */
export const observacoesDaEmissao = (concluida: boolean, justificativa: string, observacoes: string): string | null | undefined => {
  const obs = observacoes.trim();
  if (concluida) return obs || null;
  const j = justificativa.trim();
  if (!j) return undefined; // emissão bloqueada
  const linha = `Justificativa de emissão manual: ${j}`;
  return obs ? `${linha}\n${obs}` : linha;
};
