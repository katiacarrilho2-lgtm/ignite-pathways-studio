import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, MapPin, CalendarDays } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { fetchSection } from "@/lib/siteSettings";
import { CalendarCourseDetails } from "@/components/site/TrainingCalendar";
import { CALENDAR_DEFAULTS, SECTION_CALENDAR, STATUS_LABELS, CALENDAR_LEAD_SOURCE, calendarCities, calendarCourseTitle, calendarLeadPhone, safeLink, type CalendarSettings, type CalendarEntry } from "@/lib/trainingCalendar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function InterestForm({ entry }: { entry: CalendarEntry }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [residence, setResidence] = useState("");
  const [interest, setInterest] = useState("");
  const [consent, setConsent] = useState(false);
  const [website, setWebsite] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const sending = useRef(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (sending.current || sent) return;
    const digits = calendarLeadPhone(phone);
    if (!name.trim() || !digits || !residence.trim() || !consent || website || entry.status === "closed") {
      setError("Informe seu nome, WhatsApp válido, cidade e autorização para contato."); return;
    }
    sending.current = true; setBusy(true); setError("");
    try {
      const message = JSON.stringify({
        entry_id: entry.id, city: entry.city, state: entry.state, course: calendarCourseTitle(entry),
        residence: residence.trim(), interest: interest.trim(), consent: true,
      });
      const { error: dbError } = await supabase.from("leads").insert({
        name: name.trim(), phone: digits, email: email.trim() || null, source: CALENDAR_LEAD_SOURCE, message,
      });
      if (dbError) throw dbError;
      setSent(true);
    } catch {
      setError("Não foi possível registrar seu interesse. Confira a conexão e tente novamente.");
    } finally { sending.current = false; setBusy(false); }
  };
  if (sent) return <div role="status" className="bg-emerald-50 text-emerald-800 p-5 rounded-lg flex gap-3 items-start"><CheckCircle2 className="size-6 shrink-0" /><div><p className="font-semibold">Interesse registrado!</p><p className="text-sm mt-1">A equipe Multplick poderá entrar em contato para informar os próximos passos. Este pré-cadastro não é uma matrícula.</p></div></div>;
  return <form onSubmit={submit} className="space-y-4" aria-label="Pré-cadastro de interesse">
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="space-y-1"><Label htmlFor="calendar-name">Nome completo</Label><Input id="calendar-name" required maxLength={150} value={name} onChange={e=>setName(e.target.value)} autoComplete="name" /></div>
      <div className="space-y-1"><Label htmlFor="calendar-phone">WhatsApp com DDD</Label><Input id="calendar-phone" required maxLength={25} type="tel" value={phone} onChange={e=>setPhone(e.target.value)} autoComplete="tel" /></div>
      <div className="space-y-1"><Label htmlFor="calendar-email">E-mail (opcional)</Label><Input id="calendar-email" type="email" maxLength={250} value={email} onChange={e=>setEmail(e.target.value)} autoComplete="email" /></div>
      <div className="space-y-1"><Label htmlFor="calendar-residence">Cidade onde reside</Label><Input id="calendar-residence" required maxLength={120} value={residence} onChange={e=>setResidence(e.target.value)} autoComplete="address-level2" /></div>
    </div>
    {!entry.course_title?.trim() && <div className="space-y-1"><Label htmlFor="calendar-interest">Qual curso você procura? (opcional)</Label><Input id="calendar-interest" maxLength={150} value={interest} onChange={e=>setInterest(e.target.value)} /></div>}
    <div hidden aria-hidden="true"><label htmlFor="calendar-website">Site</label><input id="calendar-website" tabIndex={-1} autoComplete="off" value={website} onChange={e=>setWebsite(e.target.value)} /></div>
    <label className="flex gap-2 items-start text-sm text-slate-600"><input className="mt-1" type="checkbox" required checked={consent} onChange={e=>setConsent(e.target.checked)} /><span>Autorizo a Multplick a entrar em contato para fornecer informações sobre meu interesse. Este cadastro não gera cobrança ou matrícula.</span></label>
    {error && <p className="text-sm text-red-700" role="alert">{error}</p>}
    <Button type="submit" disabled={busy} className="w-full sm:w-auto">{busy ? "Enviando..." : "Enviar meu interesse"}</Button>
  </form>;
}

export default function CalendarCity() {
  const { cidade } = useParams();
  const [settings, setSettings] = useState<CalendarSettings | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true; setSelected(null); setFailed(false);
    fetchSection(SECTION_CALENDAR, CALENDAR_DEFAULTS, "published").then(value => { if (live) setSettings(value); }).catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [cidade]);
  const city = settings?.enabled ? calendarCities(settings).find(c => c.key === cidade) : undefined;
  useEffect(() => {
    const old = document.title;
    if (city) document.title = `Cursos presenciais em ${city.city} – ${city.state} | Multplick`;
    return () => { document.title = old; };
  }, [city?.city, city?.state]);
  if (!settings && !failed) return <main className="min-h-[45vh] grid place-items-center text-slate-500">Carregando programação...</main>;
  if (!city) return <main className="container py-16 text-center"><h1 className="text-2xl font-bold text-primary">Programação indisponível</h1><p className="mt-2 text-muted-foreground">Consulte as cidades disponíveis na página inicial.</p><Button className="mt-4" asChild><Link to="/">Voltar ao site</Link></Button></main>;
  return <main className="bg-white text-[#172e52]">
    <div className="container max-w-4xl py-10 sm:py-16">
      <Link to="/#calendario-2027" className="flex items-center gap-2 text-sm text-slate-500 hover:text-primary mb-8"><ArrowLeft className="size-4" /> Voltar ao calendário</Link>
      <p className="flex items-center gap-2 text-sm text-slate-500"><MapPin className="size-4 text-[#a18146]" /> {city.city} – {city.state}</p>
      <h1 className="font-heading text-3xl sm:text-5xl font-bold mt-2">Cursos presenciais em {city.city}</h1>
      <p className="mt-3 text-slate-600">{settings?.subtitle || "Conheça a programação da Multplick e manifeste seu interesse. Datas e locais são informados conforme confirmação."}</p>
      <div className="mt-8 space-y-5">
      {city.entries.map(entry => {
        const image = safeLink(entry.image_url);
        return <article key={entry.id} className="rounded-xl border border-slate-200 p-5 sm:p-7 space-y-4">
          <div className="flex items-start justify-between gap-3 flex-wrap"><h2 className="font-bold text-xl sm:text-2xl">{calendarCourseTitle(entry)}</h2><span className="text-xs bg-slate-100 rounded-full px-3 py-1.5">{STATUS_LABELS[entry.status]}</span></div>
          {image && <img src={image} alt={calendarCourseTitle(entry)} className="rounded-lg w-full aspect-[2/1] object-cover" loading="lazy" />}
          {!entry.course_title?.trim() && !entry.description && <p className="text-sm text-slate-600">Estamos organizando as próximas turmas desta cidade. Informe seu interesse para receber a programação quando ela estiver definida.</p>}
          <CalendarCourseDetails entry={entry} />
          {entry.status !== "closed" && (selected === entry.id ? <div className="border-t pt-4"><h3 className="font-bold mb-3">{entry.status === "sold_out" ? "Lista de espera" : "Pré-cadastro de interesse"}</h3><InterestForm key={entry.id} entry={entry} /></div> : <Button type="button" onClick={()=>setSelected(entry.id)}>{entry.status === "sold_out" ? "Entrar na lista de espera" : entry.cta_label || "Tenho interesse"}</Button>)}
        </article>;
      })}
      </div>
      {settings?.planning_note && <p className="mt-6 flex gap-2 text-sm text-slate-500"><CalendarDays className="size-4 shrink-0 text-[#a18146]" />{settings.planning_note}</p>}
    </div>
  </main>;
}
