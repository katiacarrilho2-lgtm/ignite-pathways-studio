import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CalendarDays, MessageCircle, RefreshCw } from "lucide-react";
import { CALENDAR_LEAD_SOURCE, calendarLeadPhone, readCalendarLead } from "@/lib/trainingCalendar";

type Lead = { id: string; name: string; phone: string | null; email: string | null; message: string | null; created_at: string };
export default function CrmCalendar() {
  const { isMaster, hasPermission } = useAuth();
  const allowed = isMaster && hasPermission("manage_leads");
  const [rows, setRows] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    if (!allowed) return;
    let active = true;
    const load = async () => {
      const { data, error } = await supabase.from("leads").select("id,name,phone,email,message,created_at").eq("source", CALENDAR_LEAD_SOURCE).order("created_at", { ascending: false }).limit(1000);
      if (!active) return;
      setLoading(false);
      if (error) { setError("Não foi possível carregar os interessados."); return; }
      setError(""); setRows(data || []);
    };
    setLoading(true); void load();
    const timer = window.setInterval(load, 20000);
    return () => { active = false; window.clearInterval(timer); };
  }, [allowed, refresh]);
  const leads = useMemo(() => {
    const groups = new Map<string, { lead: Lead; count: number; details: ReturnType<typeof readCalendarLead> }>();
    for (const row of rows) {
      const details = readCalendarLead(row.message);
      if (!details) continue;
      const phone = calendarLeadPhone(row.phone || "");
      const key = phone ? phone + ":" + details.entry_id : row.id;
      const existing = groups.get(key);
      if (existing) existing.count++;
      else groups.set(key, { lead: row, count: 1, details });
    }
    return Array.from(groups.values()).filter(({lead,details}) => [lead.name,lead.phone,lead.email,details?.city,details?.course,details?.interest].join(" ").toLowerCase().includes(search.toLowerCase().trim()));
  }, [rows, search]);
  if (!allowed) return <p className="p-6 text-muted-foreground">Acesso reservado à administração da matriz.</p>;
  return <div className="p-4 sm:p-8 space-y-5">
    <div className="flex items-start justify-between gap-3 flex-wrap"><div><h2 className="text-xl font-bold text-primary flex gap-2 items-center"><CalendarDays className="size-5" /> Interessados – Calendário 2027</h2><p className="text-sm text-muted-foreground mt-1">Pré-cadastros enviados pelo site. Reenvios do mesmo telefone e turma aparecem agrupados, sem apagar o histórico.</p></div><Button size="sm" variant="outline" onClick={()=>setRefresh(v=>v+1)}><RefreshCw className="size-4" /> Atualizar</Button></div>
    <Input placeholder="Buscar por nome, telefone, cidade ou curso" value={search} onChange={e=>setSearch(e.target.value)} />
    {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    {loading && <p className="text-sm text-muted-foreground">Carregando...</p>}
    {!loading && !error && !leads.length && <p className="rounded-lg border p-5 text-muted-foreground">Nenhum interesse encontrado.</p>}
    {rows.length === 1000 && <p className="text-xs text-muted-foreground">Exibindo os 1.000 registros mais recentes. O histórico completo permanece em Leads recebidos.</p>}
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{leads.map(({lead,details,count}) => {
      const phone=calendarLeadPhone(lead.phone||"");
      const href=phone ? "https://wa.me/55"+phone+"?text="+encodeURIComponent("Olá, "+lead.name+"! Aqui é da Multplick. Recebemos seu interesse em "+(details?.interest || details?.course)+" em "+details?.city+". Podemos conversar?") : "";
      return <article key={lead.id} className="bg-card border rounded-xl p-4 space-y-3 min-w-0">
        <div><p className="font-semibold break-words">{lead.name}</p><p className="text-sm text-muted-foreground">{new Date(lead.created_at).toLocaleString("pt-BR")}{count>1 ? " · "+count+" registros" : ""}</p></div>
        <div className="text-sm break-words space-y-1"><p><strong>Turma:</strong> {details?.city} – {details?.state}</p><p><strong>Curso:</strong> {details?.course}</p>{details?.interest && <p><strong>Interesse:</strong> {details.interest}</p>}{details?.residence && <p><strong>Reside em:</strong> {details.residence}</p>}<p><strong>WhatsApp:</strong> {lead.phone}</p>{lead.email && <p><strong>E-mail:</strong> {lead.email}</p>}</div>
        {href && <Button size="sm" asChild variant="outline"><a href={href} target="_blank" rel="noopener noreferrer"><MessageCircle className="size-4" /> Entrar em contato</a></Button>}
      </article>;
    })}</div>
  </div>;
}
