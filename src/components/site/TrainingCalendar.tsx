import { useEffect, useState } from "react";
import { ArrowDown, ArrowRight, CalendarDays, Clock, MapPin } from "lucide-react";
import { fetchSection } from "@/lib/siteSettings";
import {
  CALENDAR_DEFAULTS, SECTION_CALENDAR, STATUS_LABELS, UF_NAMES,
  calendarAction, calendarStates, formatCalendarDate, safeLink, visibleEntries,
  type CalendarSettings, type UF,
} from "@/lib/trainingCalendar";
import calendarPhoto from "@/assets/calendar-2027.webp";

const statusStyle = {
  planning: "text-[#77551c] bg-[#f8efe0]",
  confirmed: "text-[#20416c] bg-[#e9eff9]",
  open: "text-[#17633d] bg-[#e5f4e9]",
  sold_out: "text-[#77551c] bg-[#f8efe0]",
  closed: "text-slate-600 bg-slate-100",
};

export function TrainingCalendarView({ settings, preview = false }: { settings: CalendarSettings; preview?: boolean }) {
  const [selected, setSelected] = useState<UF | "all">("all");
  const entries = visibleEntries(settings);
  const states = calendarStates(entries);
  const active = selected !== "all" && !states.includes(selected) ? "all" : selected;
  const filtered = active === "all" ? entries : entries.filter((entry) => entry.state === active);
  const customPhoto = safeLink(settings.hero_image_url);
  if (!settings.enabled && !preview) return null;
  return (
    <section id={preview ? "calendar-admin-preview" : "calendario-2027"} className="scroll-mt-24 bg-[#f8f7f4] py-14 md:py-24 text-[#172b49]" aria-labelledby={preview ? "calendar-preview-title" : "calendar-title"}>
      <div className="container">
        <div className="grid gap-8 items-center lg:grid-cols-[0.88fr_1.12fr] lg:gap-14">
          <div className="py-2">
            {settings.eyebrow && <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-[#80591c] mb-5"><span className="h-px w-8 bg-[#b68b43]" />{settings.eyebrow}</p>}
            <h2 id={preview ? "calendar-preview-title" : "calendar-title"} className="font-heading text-4xl md:text-5xl lg:text-[3.65rem] leading-[1.08] font-bold tracking-tight text-primary break-words">{settings.title}</h2>
            {settings.subtitle && <p className="mt-5 max-w-lg text-base md:text-lg leading-relaxed text-slate-600 whitespace-pre-line break-words">{settings.subtitle}</p>}
            {settings.hero_cta_label && <a href={preview ? "#calendar-preview-cities" : "#calendar-turmas"} className="mt-7 inline-flex items-center gap-3 rounded-lg bg-[#ad8137] px-5 py-3 font-semibold text-[#16243b] hover:bg-[#c39b56] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">{settings.hero_cta_label}<ArrowDown className="size-4" aria-hidden="true" /></a>}
          </div>
          <figure className="relative overflow-hidden rounded-2xl">
            <img src={customPhoto || calendarPhoto} alt="Profissionais acompanhando uma atividade prática de refrigeração" width={1120} height={630} loading="lazy" decoding="async" className="aspect-[16/10] w-full object-cover" />
            {!customPhoto && <figcaption className="absolute bottom-2 right-2 rounded bg-black/65 px-2 py-1 text-[11px] text-white">Imagem ilustrativa</figcaption>}
          </figure>
        </div>
        <div id={preview ? "calendar-preview-cities" : "calendar-turmas"} className="mt-12 md:mt-16 scroll-mt-24">
          <h3 className="text-2xl md:text-3xl text-primary font-bold tracking-tight">{settings.region_heading}</h3>
          <div className="flex flex-wrap gap-2 mt-5 mb-6" role="group" aria-label="Filtrar por estado">
            {(["all", ...states] as const).map((state) => (
              <button type="button" key={state} aria-pressed={active === state} onClick={() => setSelected(state)}
                className={`rounded-full border px-4 py-2.5 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${active === state ? "bg-primary text-primary-foreground border-primary" : "border-[#ddd8cf] bg-white text-[#172b49] hover:border-primary"}`}>
                {state === "all" ? "Todas as cidades" : UF_NAMES[state]}
              </button>
            ))}
          </div>
          {filtered.length === 0 && <p className="rounded-xl border border-[#e5e0d8] bg-white p-5 text-slate-600">Novas turmas serão divulgadas em breve.</p>}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {filtered.map((entry) => {
              const action = calendarAction(entry, settings);
              const date = formatCalendarDate(entry.date);
              const photo = safeLink(entry.image_url);
              return (
                <article key={entry.id} className="flex min-w-0 flex-col rounded-2xl border border-[#e5e0d8] bg-white shadow-sm overflow-hidden">
                  {photo && <img src={photo} alt={`Turma em ${entry.city}`} loading="lazy" className="aspect-[16/9] w-full object-cover" />}
                  <div className="p-5 flex flex-col flex-1">
                    <div className="flex items-center gap-1.5 mb-3 text-xs font-semibold text-slate-600"><MapPin className="size-4 text-[#9d7837]" aria-hidden="true" />{UF_NAMES[entry.state]}</div>
                    <h4 className="font-bold text-xl leading-tight text-primary break-words">{entry.city}<span className="text-sm font-medium text-slate-500"> · {entry.state}</span></h4>
                    <span className={`self-start rounded-full px-2.5 py-1 mt-3 text-xs font-semibold ${statusStyle[entry.status]}`}>{STATUS_LABELS[entry.status]}</span>
                    <div className="mt-4 space-y-2 text-sm text-slate-600 break-words">
                      <p className="flex items-start gap-2"><CalendarDays className="size-4 shrink-0 mt-0.5 text-[#9d7837]" aria-hidden="true" />{date || "Data a definir"}</p>
                      {entry.time && <p className="flex items-start gap-2"><Clock className="size-4 shrink-0 mt-0.5 text-[#9d7837]" aria-hidden="true" />{entry.time}</p>}
                      {entry.venue && <p className="flex items-start gap-2"><MapPin className="size-4 shrink-0 mt-0.5 text-[#9d7837]" aria-hidden="true" />{entry.venue}</p>}
                      {entry.description && <p className="whitespace-pre-line">{entry.description}</p>}
                      {entry.price && <p className="font-semibold text-primary">{entry.price}</p>}
                    </div>
                    {action && <div className="mt-auto pt-5">
                      {preview ? <span className="flex items-center justify-between gap-2 rounded-lg border border-primary/30 px-3 py-2.5 text-sm font-semibold text-primary">{action.label}<ArrowRight className="size-4 shrink-0" aria-hidden="true" /></span>
                        : <a href={action.href} target={action.href.startsWith("/") ? undefined : "_blank"} rel={action.href.startsWith("/") ? undefined : "noopener noreferrer"} className="flex items-center justify-between gap-2 rounded-lg border border-primary/30 px-3 py-2.5 text-sm font-semibold text-primary hover:bg-primary hover:text-primary-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">{action.label}<ArrowRight className="size-4 shrink-0" aria-hidden="true" /></a>}
                    </div>}
                  </div>
                </article>
              );
            })}
          </div>
          {settings.planning_note && <p className="mt-6 border-l-2 border-[#b68b43] pl-4 text-sm leading-relaxed text-slate-600 whitespace-pre-line">{settings.planning_note}</p>}
        </div>
      </div>
    </section>
  );
}

export default function TrainingCalendar() {
  const [settings, setSettings] = useState(CALENDAR_DEFAULTS);
  useEffect(() => {
    let live = true;
    // Public visitors never request draft data, even with ?preview=1.
    fetchSection(SECTION_CALENDAR, CALENDAR_DEFAULTS, "published")
      .then((value) => { if (live) setSettings(value); })
      .catch(() => {});
    return () => { live = false; };
  }, []);
  return <TrainingCalendarView settings={settings} />;
}
