export type FolhaAluno = { nome: string; rg: string };
export type FolhaLinha = { numero: number; nome: string; rg: string };

/** Alunos em ordem alfabética, completados com linhas em branco numeradas até a capacidade da turma. */
export function montarLinhasChamada(alunos: FolhaAluno[], capacidade: number | null | undefined): FolhaLinha[] {
  const ordenados = [...alunos].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR", { sensitivity: "base" }));
  const total = Math.max(ordenados.length, Math.min(Math.max(Number(capacidade) || 0, 0), 200));
  return Array.from({ length: total }, (_, i) => ({ numero: i + 1, nome: ordenados[i]?.nome ?? "", rg: ordenados[i]?.rg ?? "" }));
}

/** "2026-12-12" -> "12/12/2026"; mantém o texto quando não for uma data ISO. */
export function dataBr(data: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(data ?? "");
  return m ? `${m[3]}/${m[2]}/${m[1]}` : (data ?? "");
}
