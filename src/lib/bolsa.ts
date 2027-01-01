/** Tabela gerencial de bolsas do CRM; o valor pode ser ajustado na venda. */
export const BOLSA_INSTITUICOES = ["Faculdade LA", "Unicorp", "EducaNexus", "Outra"] as const;
export const BOLSA_TIPOS = ["Técnico regular", "Técnico por competência", "Tecnólogo", "EJA"] as const;

const BOLSA_TABELA: Record<string, number> = {
  "Faculdade LA|Técnico regular": 22000,
  "Faculdade LA|Técnico por competência": 28000,
  "Unicorp|Técnico regular": 20000,
  "Unicorp|Técnico por competência": 20000,
  "Unicorp|Tecnólogo": 50000,
  "EducaNexus|EJA": 20000,
};

export function bolsaSugeridaCents(instituicao?: string | null, tipo?: string | null): number | null {
  if (!instituicao || !tipo) return null;
  return BOLSA_TABELA[`${instituicao}|${tipo}`] ?? null;
}

export function bolsaObrigatoriaError(estagio: string, valorCents: number | null): string | null {
  if (estagio === "matriculado" && (!valorCents || valorCents <= 0)) {
    return "Informe o valor da bolsa para cards matriculados.";
  }
  return null;
}

export function bolsaDetalhe(instituicao?: string | null, tipo?: string | null): string {
  return [instituicao, tipo].filter(Boolean).join("/");
}
