import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MessageCircle, Loader2, Zap } from "lucide-react";
import { toast } from "sonner";

export const BF_MSG = "Quero participar da campanha da black de 5 cursos, pode me dar mais informações?";
const PRE_MATRICULA = "https://multplick.live/matricula/tecnico-em-refrigeracao-e-climatizacao?combo=instalacao-e-manutencao-do-ar-condicionado,pmoc-do-a-ao-z,placas,principais-defeitos-do-ar-condiciopnado";
const PAGAMENTO = "https://mpago.la/1QpqeiT";
const FIM = new Date("2026-11-29T23:59:59-03:00").getTime();
const CURSOS = [
  ["🎓", "Técnico em Refrigeração e Climatização", "O principal: diploma técnico com registro no CFT"],
  ["❄️", "Instalação e Manutenção de Ar-Condicionado", "Prática completa de instalação e manutenção"],
  ["📋", "PMOC", "Plano de manutenção exigido por lei para empresas"],
  ["🔍", "Defeitos", "Diagnóstico e correção dos defeitos mais comuns"],
  ["⚡", "Placas", "Manutenção de placas eletrônicas de ar-condicionado"],
];

function useCountdown() {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const d = Math.max(0, FIM - now);
  return [Math.floor(d / 864e5), Math.floor(d / 36e5) % 24, Math.floor(d / 6e4) % 60, Math.floor(d / 1e3) % 60];
}

export function BlackFridayRefrigeracao({ whatsapp }: { whatsapp: string }) {
  const [d, h, m, s] = useCountdown();
  const [open, setOpen] = useState(false);
  const [nome, setNome] = useState(""); const [tel, setTel] = useState(""); const [busy, setBusy] = useState(false);
  const ativo = Date.now() < FIM;

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (nome.trim().length < 2 || tel.replace(/\D/g, "").length < 10) return toast.error("Informe nome e WhatsApp com DDD");
    setBusy(true);
    const win = window.open("about:blank", "_blank");
    const { error } = await supabase.rpc("store_registrar_interesse", { _tipo: "interesse", _dados: {
      nome: nome.trim(), whatsapp: tel, curso: "Black Friday Combo 5 cursos - Refrigeração",
      origem: "black_friday_tres_lagoas", campanha: "Black Friday Três Lagoas e Região", mensagem: BF_MSG,
    } as any });
    setBusy(false);
    if (error) console.error(error);
    const url = `https://wa.me/${whatsapp}?text=${encodeURIComponent(BF_MSG)}`;
    if (win) win.location.href = url; else window.location.href = url;
    setOpen(false);
  };

  if (!ativo) return null;
  const btn = (
    <button onClick={() => setOpen(true)} className={`bf-pulse inline-flex items-center justify-center gap-2 rounded-xl font-black uppercase text-black shadow-2xl px-10 py-5 text-xl`} style={{ background: "linear-gradient(135deg,#ffd76a,#f5a300)" }}>
      <MessageCircle className="size-6" /> Chame agora e aproveite
    </button>
  );

  return (
    <>
      <style>{`@keyframes bfp{0%,100%{transform:scale(1);box-shadow:0 0 0 0 #f5a30099}50%{transform:scale(1.04);box-shadow:0 0 30px 8px #f5a30066}}.bf-pulse{animation:bfp 1.4s ease-in-out infinite}@keyframes bfb{0%,100%{opacity:1}50%{opacity:.35}}.bf-blink{animation:bfb 1s steps(2,start) infinite}@media (prefers-reduced-motion:reduce){.bf-pulse,.bf-blink{animation:none}}`}</style>
      <section id="black-friday" className="pt-20 text-white" style={{ background: "radial-gradient(circle at 50% 0%,#1d1d1d,#000 70%)" }}>
        <div className="container py-10 text-center">
          <span className="bf-blink inline-block rounded-full px-5 py-1.5 text-sm font-black uppercase tracking-widest text-black" style={{ background: "#f5a300" }}>⚡ Últimos dias · até 29/11/2026</span>
          <h2 className="mt-4 text-4xl md:text-6xl font-black tracking-tight">BLACK <span style={{ color: "#f5a300" }}>FRIDAY</span></h2>
          <p className="mt-2 text-xl md:text-2xl font-extrabold" style={{ color: "#38d6ff" }}>Três Lagoas e Região</p>
          <p className="mt-3 text-2xl md:text-3xl font-black">5 cursos e você paga apenas 1</p>
          <div className="mt-6 flex justify-center gap-3">
            {[[d, "dias"], [h, "horas"], [m, "min"], [s, "seg"]].map(([v, l]) => (
              <div key={l as string} className="w-20 rounded-xl py-3 border" style={{ borderColor: "#f5a300", background: "#111" }}>
                <div className="text-3xl font-black tabular-nums" style={{ color: "#f5a300" }}>{String(v).padStart(2, "0")}</div>
                <div className="text-xs uppercase opacity-80">{l}</div>
              </div>
            ))}
          </div>
          <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-5 text-left">
            {CURSOS.map(([i, t, desc], idx) => (
              <div key={t} className="rounded-2xl p-4 border" style={{ background: idx === 0 ? "linear-gradient(135deg,#3a2a00,#111)" : "#111", borderColor: idx === 0 ? "#f5a300" : "#333" }}>
                <div className="text-3xl">{i}</div>
                {idx === 0 && <div className="mt-1 text-[10px] font-black uppercase" style={{ color: "#f5a300" }}>Curso principal</div>}
                <div className="mt-1 font-extrabold leading-tight">{t}</div>
                <div className="mt-1 text-xs opacity-75">{desc}</div>
              </div>
            ))}
          </div>
          <div className="mt-8 mx-auto max-w-md rounded-2xl border-2 p-6" style={{ borderColor: "#f5a300", background: "#111" }}>
            <div className="text-sm uppercase font-bold opacity-80">Combo 5 cursos por apenas</div>
            <div className="text-5xl md:text-6xl font-black" style={{ color: "#f5a300" }}>R$ 1.290</div>
            <div className="mt-1 font-bold" style={{ color: "#38d6ff" }}>ou em até 12x de R$ 107,50 no cartão</div>
            <div className="mt-5 grid gap-3">
              <a href={PRE_MATRICULA} className="rounded-xl py-4 font-black uppercase text-white" style={{ background: "#0b5ed7" }}>📝 Fazer minha pré-matrícula</a>
              <a href={PAGAMENTO} target="_blank" rel="noopener noreferrer" className="rounded-xl py-4 font-black uppercase text-black" style={{ background: "#38d6ff" }}>💳 Pagar com Mercado Pago</a>
            </div>
          </div>
          <div className="mt-8">{btn}</div>
          <p className="mt-3 text-sm opacity-70">Vagas com condição especial por tempo limitado</p>
        </div>
      </section>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle className="flex items-center gap-2"><Zap className="size-5 text-amber-500" /> Garanta sua condição Black Friday</DialogTitle></DialogHeader>
          <form onSubmit={enviar} className="space-y-3">
            <div><Label htmlFor="bf-nome">Seu nome</Label><Input id="bf-nome" value={nome} onChange={(e) => setNome(e.target.value)} maxLength={120} /></div>
            <div><Label htmlFor="bf-tel">WhatsApp com DDD</Label><Input id="bf-tel" value={tel} onChange={(e) => setTel(e.target.value)} inputMode="tel" placeholder="(67) 99999-9999" maxLength={20} /></div>
            <button type="submit" disabled={busy} className="w-full flex items-center justify-center gap-2 rounded-xl py-4 font-black text-white" style={{ background: "#1FA855" }}>
              {busy ? <Loader2 className="size-5 animate-spin" /> : <MessageCircle className="size-5" />} Ir para o WhatsApp
            </button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
