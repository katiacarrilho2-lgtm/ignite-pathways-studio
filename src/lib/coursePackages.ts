export type PackageCourse = { id: string; title: string; category: string | null; published: boolean };

/** Converte o texto digitado em reais ("1.290,00", "1290", "R$ 99,9") em centavos; vazio = sem preço. */
export function parsePriceToCents(input: string): number | null | undefined {
  const raw = (input ?? "").replace(/[R$\s]/g, "");
  if (!raw) return null;
  if (!/^\d{1,3}(\.\d{3})*(,\d{1,2})?$|^\d+([.,]\d{1,2})?$/.test(raw)) return undefined;
  const normalized = raw.includes(",") ? raw.replace(/\./g, "").replace(",", ".") : raw;
  const value = Number(normalized);
  if (!Number.isFinite(value) || value < 0) return undefined;
  return Math.round(value * 100);
}

export function formatCents(cents: number | null | undefined): string {
  if (cents === null || cents === undefined) return "—";
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function centsToInput(cents: number | null | undefined): string {
  if (cents === null || cents === undefined) return "";
  return (cents / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

const normalize = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** Agrupa os cursos por categoria (ordem alfabética), filtrando pela busca no título ou na categoria. */
export function groupCoursesByCategory(courses: PackageCourse[], search = ""): { category: string; courses: PackageCourse[] }[] {
  const term = normalize(search.trim());
  const groups = new Map<string, PackageCourse[]>();
  for (const course of courses) {
    const category = course.category?.trim() || "Sem categoria";
    if (term && !normalize(course.title).includes(term) && !normalize(category).includes(term)) continue;
    groups.set(category, [...(groups.get(category) ?? []), course]);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b, "pt-BR"))
    .map(([category, list]) => ({ category, courses: list.sort((a, b) => a.title.localeCompare(b.title, "pt-BR")) }));
}

/** Mensagem de sucesso da liberação: "X cursos liberados" e, se houver, "Y já estavam liberados". */
export function grantMessage(created: number, already: number): string {
  const first = `${created} ${created === 1 ? "curso liberado" : "cursos liberados"}`;
  if (already <= 0) return first;
  return `${first} · ${already} já ${already === 1 ? "estava liberado" : "estavam liberados"}`;
}
