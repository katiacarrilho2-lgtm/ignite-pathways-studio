import { useEffect, useState } from "react";
import { ArrowUpRight, CalendarDays, MapPin } from "lucide-react";
import { Link } from "react-router-dom";
import { fetchSection } from "@/lib/siteSettings";
import {
  CALENDAR_DEFAULTS, SECTION_CALENDAR, formatCalendarDate, calendarCities, calendarCityPath, calendarCourseTitle,
  type CalendarSettings, type CalendarCity, type CalendarEntry,
} from "@/lib/trainingCalendar";

const cityDate = (city: CalendarCity) => {
  const dates = city.entries.map((entry) => entry.date).filter((date) => formatCalendarDate(date)).sort();
  return dates.length ? formatCalendarDate(dates[0]) : "Datas em breve";
};

export function CalendarCourseDetails({ entry }: { entry: CalendarEntry }) {
  const details = [
    ["O que você vai aprender", entry.learning],
    ["Cronograma", entry.schedule],
    ["Combo e benefícios", entry.combo],
    ["Para quem é o curso", entry.audience],
  ];
  return <div className="space-y-4 text-sm text-slate-600">
    {entry.description && <p className="whitespace-pre-line break-words leading-relaxed">{entry.description}</p>}
    <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
      {entry.workload && <span><strong>Carga horária:</strong> {entry.workload}</span>}
      {entry.modality && <span><strong>Modalidade:</strong> {entry.modality}</span>}
      <span><strong>Data:</strong> {formatCalendarDate(entry.date) || "A definir"}</span>
      {entry.time && <span><strong>Horário:</strong> {entry.time}</span>}
      {entry.venue && <span><strong>Local:</strong> {entry.venue}</span>}
      {entry.price && <span><strong>Investimento:</strong> {entry.price}</span>}
    </div>
    {details.map(([label, value]) => value?.trim() && <div key={label}><h3 className="font-semibold text-[#172e52] mb-1">{label}</h3><p className="whitespace-pre-line break-words">{value}</p></div>)}
  </div>;
}

export function TrainingCalendarView({ settings, preview = false }: { settings: CalendarSettings; preview?: boolean }) {
  const [previewCity, setPreviewCity] = useState<string | null>(null);
  const cities = calendarCities(settings);
  const selected = cities.find((city) => city.key === previewCity);
  if (!settings.enabled && !preview) return null;
  return <section id={preview ? "calendar-admin-preview" : "calendario-2027"} className="scroll-mt-24 bg-white text-[#172e52] py-8 sm:py-12" aria-labelledby={preview ? "calendar-preview-title" : "calendar-title"}>
    <div className="container max-w-4xl">
      <div className="border border-slate-200 rounded-xl px-5 py-5 sm:px-8 sm:py-6">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <p className="text-xs text-slate-500 mb-1">{settings.eyebrow || "Formação presencial"}</p>
            <h2 id={preview ? "calendar-preview-title" : "calendar-title"} className="font-heading text-xl sm:text-3xl font-bold leading-tight">{settings.title || "Calendário de cursos 2027"}</h2>
          </div>
          <CalendarDays className="size-7 sm:size-9 shrink-0 text-[#a18146]" aria-hidden="true" />
        </div>
        {cities.map((city) => {
          const content = <>
            <div className="min-w-0 flex-1">
              <span className="block font-semibold text-[#172e52] text-sm sm:text-base">{city.city} <span className="text-slate-500 font-normal">· {city.state}</span></span>
              <span className="text-xs text-slate-500">{city.entries.length > 1 ? city.entries.length + " turmas" : calendarCourseTitle(city.entries[0])}</span>
            </div>
            <span className="shrink-0 text-xs sm:text-sm text-slate-500 text-right">{cityDate(city)}</span>
            <ArrowUpRight className="size-4 shrink-0 text-[#a18146]" aria-hidden="true" />
          </>;
          return preview ? <button type="button" aria-expanded={selected?.key === city.key} key={city.key} onClick={() => setPreviewCity(selected?.key === city.key ? null : city.key)} className="group w-full flex items-center gap-3 py-3 text-left border-b border-slate-100 hover:bg-slate-50 focus-visible:outline focus-visible:outline-primary">{content}</button>
            : <Link key={city.key} to={calendarCityPath(city.key)} className="group flex items-center gap-3 py-3 border-b border-slate-100 hover:bg-slate-50 focus-visible:outline focus-visible:outline-primary">{content}</Link>;
        })}
        {cities.length === 0 && <p className="py-4 text-sm text-slate-500">Novas cidades serão divulgadas em breve.</p>}
        <div className="pt-3 flex items-center gap-2"><MapPin className="size-4 text-[#a18146]" aria-hidden="true" /><p className="text-xs text-slate-500">{settings.planning_note || "Selecione uma cidade para conhecer a programação."}</p></div>
        {preview && selected && <div className="mt-5 border rounded-lg p-4 space-y-5 bg-slate-50"><p className="font-bold text-lg">{selected.city} – {selected.state}</p>{selected.entries.map(entry => <div key={entry.id} className="space-y-2"><h4 className="font-semibold">{calendarCourseTitle(entry)}</h4><CalendarCourseDetails entry={entry} /><span className="inline-block text-sm font-medium text-primary">Prévia do botão: {entry.status === "sold_out" ? "Lista de espera" : entry.status === "closed" ? "Inscrições encerradas" : entry.cta_label || "Tenho interesse"}</span></div>)}</div>}
      </div>
    </div>
  </section>;
}
export default function TrainingCalendar() {
  const [settings, setSettings] = useState(CALENDAR_DEFAULTS);
  useEffect(() => {
    let live = true;
    fetchSection(SECTION_CALENDAR, CALENDAR_DEFAULTS, "published").then((value) => { if (live) setSettings(value); }).catch(() => {});
    return () => { live = false; };
  }, []);
  return <TrainingCalendarView settings={settings} />;
}
