import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

type Event = { id: string; aprovado: boolean; nota: number };
export default function NatalExamAlert() {
  const { user, isSuperAdmin } = useAuth();
  const navigate = useNavigate();
  const [events, setEvents] = useState<Event[]>([]);
  const [enabled, setEnabled] = useState(false);
  const audio = useRef<AudioContext | null>(null);
  useEffect(() => {
    if (!user || !isSuperAdmin) return;
    let active = true;
    const poll = async () => {
      const { data, error } = await supabase.rpc("natal_alertas_pendentes" as never);
      if (active && !error) setEvents((data ?? []) as Event[]);
    };
    void poll();
    const timer = window.setInterval(poll, 20000);
    return () => { active = false; window.clearInterval(timer); };
  }, [user, isSuperAdmin]);
  useEffect(() => {
    if (!enabled || !events.length) return;
    const sound = () => {
      const ctx = audio.current;
      if (!ctx || ctx.state !== "running") return;
      for (const delay of [0, .45]) {
        const oscillator = ctx.createOscillator(), gain = ctx.createGain();
        oscillator.type = "sawtooth";
        oscillator.frequency.setValueAtTime(370, ctx.currentTime + delay);
        oscillator.frequency.linearRampToValueAtTime(520, ctx.currentTime + delay + .3);
        gain.gain.setValueAtTime(.08, ctx.currentTime + delay);
        gain.gain.exponentialRampToValueAtTime(.001, ctx.currentTime + delay + .4);
        oscillator.connect(gain).connect(ctx.destination);
        oscillator.start(ctx.currentTime + delay);
        oscillator.stop(ctx.currentTime + delay + .4);
      }
    };
    sound();
    const timer = window.setInterval(sound, 8000);
    return () => window.clearInterval(timer);
  }, [enabled, events.length]);
  useEffect(() => () => { void audio.current?.close(); }, []);
  if (!user || !isSuperAdmin) return null;
  const enable = async () => {
    try { audio.current ??= new AudioContext(); await audio.current.resume(); setEnabled(audio.current.state === "running"); } catch { setEnabled(false); }
  };
  const acknowledge = async () => {
    const ids = events.map(e => e.id);
    const {error} = await supabase.rpc("natal_confirmar_alertas" as never, {p_ids: ids} as never);
    if (!error) setEvents(prev => prev.filter(e => !ids.includes(e.id)));
  };
  if (!events.length && enabled) return null;
  return <aside className="fixed bottom-4 right-4 z-[60] max-w-sm rounded-xl border border-yellow-600 bg-card p-4 shadow-lg" role="status">
    <p className="font-bold">Campanha de Natal</p>
    {!enabled && <button className="underline" onClick={() => void enable()}>Ativar som das provas</button>}
    {events.length > 0 && <><p>{events.length} nova(s) prova(s) realizada(s)</p><p>Última nota: {events[0].nota}% — {events[0].aprovado ? "APROVADO" : "NÃO APROVADO"}</p><button className="mr-4 underline" onClick={() => navigate("/admin/leads/natal")}>Ver avaliações</button><button className="underline" onClick={() => void acknowledge()}>Confirmar alerta</button></>}
  </aside>;
}
