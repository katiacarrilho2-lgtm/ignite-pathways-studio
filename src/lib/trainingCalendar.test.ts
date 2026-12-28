import { describe, it, expect } from "vitest";
import { CALENDAR_DEFAULTS, calendarAction, calendarStates, emptyEntry, formatCalendarDate, safeLink, validateCalendar, visibleEntries } from "./trainingCalendar";

describe("calendário editável", () => {
  it("começa oculto, com cidades previstas mas nenhuma data fictícia", () => {
    expect(CALENDAR_DEFAULTS.enabled).toBe(false);
    expect(CALENDAR_DEFAULTS.entries).toHaveLength(4);
    expect(CALENDAR_DEFAULTS.entries.every((entry) => entry.status === "planning" && !entry.date)).toBe(true);
  });
  it("filtra turmas ocultas e mantém a ordem cadastrada", () => {
    const entries = visibleEntries({ ...CALENDAR_DEFAULTS, entries: [CALENDAR_DEFAULTS.entries[2], { ...CALENDAR_DEFAULTS.entries[0], visible: false }, CALENDAR_DEFAULTS.entries[1]] });
    expect(entries.map((e) => e.city)).toEqual(["Três Lagoas", "Olímpia"]);
    expect(calendarStates(entries)).toEqual(["MS", "SP"]);
  });
  it("abre o WhatsApp com a cidade correta, sem enviar a mensagem", () => {
    const action = calendarAction(CALENDAR_DEFAULTS.entries[2], CALENDAR_DEFAULTS)!;
    expect(action.label).toBe("Tenho interesse");
    expect(new URL(action.href).pathname).toBe("/5518996841902");
    expect(new URL(action.href).searchParams.get("text")).toContain("Três Lagoas - MS");
  });
  it("respeita links definidos pelo painel e remove o botão quando encerrado", () => {
    const e = { ...CALENDAR_DEFAULTS.entries[0], registration_url: "/cursos", cta_label: "Matricular" };
    expect(calendarAction(e, CALENDAR_DEFAULTS)).toEqual({ href: "/cursos", label: "Matricular" });
    expect(calendarAction({ ...e, status: "closed" }, CALENDAR_DEFAULTS)).toBeNull();
    expect(calendarAction({ ...e, status: "sold_out" }, CALENDAR_DEFAULTS)?.label).toBe("Lista de espera");
    expect(calendarAction({ ...e, status: "sold_out" }, CALENDAR_DEFAULTS)?.href).toContain("https://wa.me/");
  });
  it("rejeita links inseguros e datas inválidas", () => {
    for (const href of ["javascript:alert(1)", "//external.test", "/\\external.test", "data:text/html,no", "https://user:password@example.com"]) expect(safeLink(href)).toBeNull();
    expect(formatCalendarDate("2027-02-30")).toBe("");
    expect(formatCalendarDate("2027-03-22")).toBe("22 de março de 2027");
  });
  it("impede publicar turmas incompletas e aceita planejamento sem data", () => {
    const settings = { ...CALENDAR_DEFAULTS, enabled: true };
    expect(validateCalendar(settings)).toBeNull();
    expect(validateCalendar({ ...settings, entries: [emptyEntry("new")] })).toContain("cidade");
    expect(validateCalendar({ ...settings, entries: [{ ...settings.entries[0], status: "open" }] })).toContain("data");
  });
});
