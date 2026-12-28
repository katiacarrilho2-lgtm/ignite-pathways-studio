export const SECTION_CALENDAR = "calendario_turmas";

export const UF_NAMES = {
  AC: "Acre", AL: "Alagoas", AP: "Amapá", AM: "Amazonas", BA: "Bahia", CE: "Ceará", DF: "Distrito Federal",
  ES: "Espírito Santo", GO: "Goiás", MA: "Maranhão", MT: "Mato Grosso", MS: "Mato Grosso do Sul", MG: "Minas Gerais",
  PA: "Pará", PB: "Paraíba", PR: "Paraná", PE: "Pernambuco", PI: "Piauí", RJ: "Rio de Janeiro",
  RN: "Rio Grande do Norte", RS: "Rio Grande do Sul", RO: "Rondônia", RR: "Roraima", SC: "Santa Catarina",
  SP: "São Paulo", SE: "Sergipe", TO: "Tocantins",
} as const;
export type UF = keyof typeof UF_NAMES;

export const STATUS_LABELS = {
  planning: "Em planejamento",
  confirmed: "Turma confirmada",
  open: "Inscrições abertas",
  sold_out: "Turma esgotada",
  closed: "Inscrições encerradas",
} as const;
export type CalendarStatus = keyof typeof STATUS_LABELS;

export type CalendarEntry = {
  id: string;
  visible: boolean;
  city: string;
  state: UF;
  date: string;
  time: string;
  venue: string;
  description: string;
  price: string;
  status: CalendarStatus;
  image_url: string;
  registration_url: string;
  cta_label: string;
};

export type CalendarSettings = {
  enabled: boolean;
  eyebrow: string;
  title: string;
  subtitle: string;
  hero_image_url: string;
  hero_cta_label: string;
  region_heading: string;
  planning_note: string;
  whatsapp: string;
  entries: CalendarEntry[];
};

export const emptyEntry = (id: string): CalendarEntry => ({
  id, visible: true, city: "", state: "SP", date: "", time: "", venue: "", description: "",
  price: "", status: "planning", image_url: "", registration_url: "", cta_label: "",
});

export const CALENDAR_DEFAULTS: CalendarSettings = {
  enabled: false,
  eyebrow: "Formação presencial",
  title: "Calendário de turmas 2027",
  subtitle: "Aprenda na prática. Confira as cidades previstas para receber os cursos presenciais da Multplick e manifeste seu interesse.",
  hero_image_url: "",
  hero_cta_label: "Confira as cidades",
  region_heading: "Encontre uma turma perto de você",
  planning_note: "Paraná e dois polos em Minas Gerais também estão em planejamento. Novas datas e cidades serão divulgadas.",
  whatsapp: "5518996841902",
  entries: [
    { ...emptyEntry("rio-preto"), city: "São José do Rio Preto", state: "SP" },
    { ...emptyEntry("olimpia"), city: "Olímpia", state: "SP" },
    { ...emptyEntry("tres-lagoas"), city: "Três Lagoas", state: "MS" },
    { ...emptyEntry("dourados"), city: "Dourados", state: "MS" },
  ],
};

export const isUF = (key: string): key is UF => Object.prototype.hasOwnProperty.call(UF_NAMES, key);
export const isStatus = (key: string): key is CalendarStatus => Object.prototype.hasOwnProperty.call(STATUS_LABELS, key);

export function safeLink(value: string): string | null {
  const url = value.trim();
  if (!url || /[\u0000-\u001f\u007f\\]/.test(url)) return null;
  if (url.startsWith("/") && !url.startsWith("//")) return url;
  try {
    const parsed = new URL(url);
    return (parsed.protocol === "https:" || parsed.protocol === "http:") && !parsed.username && !parsed.password ? parsed.href : null;
  } catch { return null; }
}

export function formatCalendarDate(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return "";
  const date = new Date(value + "T12:00:00Z");
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) return "";
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "long", timeZone: "UTC" }).format(date);
}

export function visibleEntries(settings: CalendarSettings): CalendarEntry[] {
  return (Array.isArray(settings.entries) ? settings.entries : []).filter(
    (e) => e && e.visible && typeof e.city === "string" && e.city.trim() && isUF(e.state) && isStatus(e.status)
  );
}

export const calendarStates = (entries: CalendarEntry[]) => Array.from(new Set(entries.map((e) => e.state)));

export function calendarAction(entry: CalendarEntry, settings: CalendarSettings): { href: string; label: string } | null {
  if (entry.status === "closed") return null;
  const label = entry.status === "sold_out" ? "Lista de espera" : entry.cta_label.trim() || (entry.status === "open" ? "Inscreva-se" : "Tenho interesse");
  const link = entry.status === "sold_out" ? null : safeLink(entry.registration_url);
  if (link) return { href: link, label };
  const phone = settings.whatsapp.replace(/\D/g, "");
  if (!/^\d{10,15}$/.test(phone)) return null;
  const message = `Olá! Tenho interesse ${entry.status === "sold_out" ? "na lista de espera" : "na turma"} da Multplick em ${entry.city} - ${entry.state}.${entry.description ? " Curso: " + entry.description + "." : ""}`;
  return { href: `https://wa.me/${phone}?text=${encodeURIComponent(message)}`, label };
}

export function validateCalendar(settings: CalendarSettings): string | null {
  if (!settings.enabled) return null;
  if (!settings.title.trim()) return "Informe o título do calendário.";
  if (settings.hero_image_url.trim() && !safeLink(settings.hero_image_url)) return "O endereço da imagem da capa não é válido.";
  if (!/^\d{10,15}$/.test(settings.whatsapp.replace(/\D/g, ""))) return "Informe um WhatsApp válido, com o código do país.";
  for (const [index, e] of settings.entries.entries()) {
    if (!e.visible) continue;
    const name = e.city.trim() || `Turma ${index + 1}`;
    if (!e.city.trim() || !isUF(e.state)) return `${name}: informe a cidade e o estado.`;
    if (!isStatus(e.status)) return `${name}: selecione uma situação válida.`;
    if (e.date && !formatCalendarDate(e.date)) return `${name}: informe uma data válida.`;
    if (["open", "confirmed"].includes(e.status) && !e.date) return `${name}: informe a data antes de confirmar ou abrir inscrições.`;
    if (e.registration_url.trim() && !safeLink(e.registration_url)) return `${name}: o endereço do botão não é válido.`;
    if (e.image_url.trim() && !safeLink(e.image_url)) return `${name}: o endereço da imagem não é válido.`;
  }
  return null;
}
