import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { CALENDAR_LEAD_SOURCE } from "@/lib/trainingCalendar";
export default function CalendarLeadAlert() {
  const { user, isMaster, hasPermission } = useAuth();
  const allowed = !!user && isMaster && hasPermission("manage_leads");
  const navigate = useNavigate();
  const [count, setCount] = useState(0);
  const key = "mp_calendar_seen_" + (user?.id || "");
  const [seen, setSeen] = useState("");
  useEffect(() => {
    if (!allowed) return;
    try { setSeen(localStorage.getItem(key) || "2026-12-29T00:00:00Z"); } catch { setSeen("2026-12-29T00:00:00Z"); }
  }, [key, allowed]);
  useEffect(() => {
    if (!allowed || !seen) return;
    let active=true;
    const check=async()=>{
      const { count, error }=await supabase.from("leads").select("id",{ count:"exact",head:true }).eq("source",CALENDAR_LEAD_SOURCE).gt("created_at",seen);
      if(active && !error) setCount(count||0);
    };
    void check(); const timer=window.setInterval(check,20000);
    return ()=>{active=false; window.clearInterval(timer);};
  },[allowed,seen]);
  const acknowledge=()=>{
    const now=new Date().toISOString(); try{localStorage.setItem(key,now);}catch{} setSeen(now); setCount(0);
  };
  if(!allowed || count===0) return null;
  return <aside className="fixed bottom-4 right-4 z-[60] w-[min(90vw,320px)] bg-card border border-primary/30 shadow-lg rounded-xl p-4 space-y-3" role="status">
    <div className="flex items-start gap-2"><Bell className="size-5 text-primary shrink-0"/><div className="flex-1"><p className="font-semibold text-primary">{count===1 ? "Novo interessado no calendário!" : count+" novos pré-cadastros"}</p><p className="text-sm text-muted-foreground">Confira os dados no CRM.</p></div><button type="button" aria-label="Dispensar aviso" onClick={acknowledge}><X className="size-4"/></button></div>
    <Button size="sm" className="w-full" onClick={()=>{acknowledge();navigate("/admin/crm/calendario");}}>Ver interessados</Button>
  </aside>;
}
