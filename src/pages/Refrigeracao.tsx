import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Navbar } from "@/components/site/Navbar";
import { Button } from "@/components/ui/button";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { CheckCircle2, CreditCard, MessageCircle, ShieldCheck, Snowflake, BadgeCheck, FileCheck2, Award, Clock, Wrench, Building2, Briefcase, GraduationCap, ArrowRight, Star, Gift } from "lucide-react";
import { BF_MSG } from "@/components/site/BlackFridayRefrigeracao";
import heroImg from "@/assets/refrigeracao-hero.jpg";
import vanderleiVideo from "@/assets/depoimento-vanderlei.mp4.asset.json";
import { youtubeIdFromUrl } from "@/lib/courseMedia";
import { SECTION_REFRIGERACAO, REFRIGERACAO_DEFAULTS, RefrigeracaoSettings, mergeRefrigeracao, Plano } from "@/lib/refrigeracaoPage";

// Paleta gelo/marinho exclusiva desta página
const NAVY = "#002f5b"; const NAVY2 = "#00376b"; const ICE = "#38d6ff"; const BLUE = "#1274bf"; const SOFT = "#ecf4fa";

const wa = (n: string, m: string) => `https://wa.me/${n}?text=${encodeURIComponent(m)}`;
const ANALISE_GRATUITA_MSG = "Olá! Quero uma análise gratuita do meu perfil para o Técnico em Refrigeração.";
const NATAL_FAQS = [
  { q: "O diploma é válido em todo o Brasil?", a: "Sim. É um diploma técnico emitido por instituição credenciada, com registro que pode ser validado no SISTEC/MEC." },
  { q: "Com o diploma, consigo registro no CFT?", a: "Sim. Com o diploma você solicita seu registro no CFT/CRT, pode emitir TRT e assinar PMOC, como manda a Lei 13.589/2018." },
  { q: "Já trabalho na área há anos. Preciso fazer o curso inteiro?", a: "Não. Pelo caminho do Técnico por Competência (Lei 9.394/96, art. 41), sua experiência é analisada e avaliada — e vira diploma em até 10 dias úteis após a aprovação na avaliação." },
  { q: "Nunca trabalhei com refrigeração. Posso fazer?", a: "Pode. O caminho é o Técnico Regular: formação completa, do zero, com aulas EAD no seu ritmo." },
  { q: "É tudo online?", a: "Sim, 100% online: análise, estudos e avaliação feitos de onde você estiver, no seu ritmo." },
  { q: "Quanto custa e como pago?", a: "R$ 999,90 à vista no Pix ou 12x de R$ 102,00 no cartão. E até 25/12 a matrícula é grátis, pela Campanha de Natal." },
];

const PlanoCard = ({ p, num, slug }: { p: Plano; num: string; slug: string }) => (
  <div className="rounded-3xl p-8 flex flex-col shadow-2xl border-t-8 transition-transform hover:-translate-y-1" style={{ background: "#fff", borderColor: BLUE }}>
    <span className="text-xs font-bold uppercase tracking-widest" style={{ color: BLUE }}>{p.subtitulo}</span>
    <h3 className="text-3xl font-black mt-2" style={{ color: NAVY }}>{p.titulo}</h3>
    <p className="mt-3 text-sm" style={{ color: "#334" }}>{p.publico}</p>
    {slug === "tecnico-refrigeracao-climatizacao-competencia" && (
      <p className="mt-3 flex gap-2 text-sm font-semibold" style={{ color: NAVY2 }}><Clock className="size-5 shrink-0" style={{ color: BLUE }} />Diploma em até 10 dias úteis após a aprovação na avaliação.</p>
    )}
    <ul className="mt-4 space-y-2 flex-1">
      {p.beneficios.split("\n").filter(Boolean).map((b) => (
        <li key={b} className="flex gap-2 text-sm" style={{ color: "#223" }}><CheckCircle2 className="size-5 shrink-0" style={{ color: BLUE }} />{b}</li>
      ))}
    </ul>
    <div className="mt-5 rounded-xl p-4 text-center" style={{ background: SOFT }}>
      <div className="text-2xl font-extrabold" style={{ color: NAVY }}>R$ 999,90 à vista no Pix</div>
      <div className="text-sm mt-1" style={{ color: NAVY2 }}>ou 12x de R$ 102,00 no cartão</div>
    </div>
    <div className="mt-5 grid gap-2">
      {(
        <a href={`/matricula/${slug}${p.link_pagamento ? `?pagar=${encodeURIComponent(p.link_pagamento)}` : ""}`}
          onClick={() => window.__lovableEvents?.track?.("project.pre_enrollment_clicked", { placement: slug === "tecnico-refrigeracao-climatizacao-competencia" ? "competencia_card" : "regular_card" })}
          className="flex items-center justify-center gap-2 rounded-xl py-4 font-bold text-lg"
          style={{ background: `linear-gradient(135deg, ${BLUE}, ${NAVY})`, color: "#fff" }}>
          <CreditCard className="size-5" /> Fazer minha pré-matrícula
        </a>
      )}
      <a href={wa(num, p.whatsapp_msg)} target="_blank" rel="noopener noreferrer"
        onClick={() => window.__lovableEvents?.track?.("project.whatsapp_clicked", { placement: slug === "tecnico-refrigeracao-climatizacao-competencia" ? "competencia_card" : "regular_card" })}
        className="flex items-center justify-center gap-2 rounded-xl py-3 font-semibold border-2"
        style={{ borderColor: "#1FA855", color: "#1FA855" }}>
        <MessageCircle className="size-5" /> Falar no WhatsApp
      </a>
    </div>
  </div>
);

export default function Refrigeracao() {
  const { search } = useLocation();
  const preview = new URLSearchParams(search).get("preview") === "1";
  const [s, setS] = useState<RefrigeracaoSettings>(REFRIGERACAO_DEFAULTS);

  useEffect(() => {
    document.title = "Técnico em Refrigeração e Climatização | Multplick";
    const col = preview ? "draft" : "published";
    supabase.from("site_settings").select(col).eq("section", SECTION_REFRIGERACAO).maybeSingle()
      .then(({ data }) => { const raw = (data as any)?.[col]; if (raw) setS(mergeRefrigeracao(raw)); });
  }, [preview]);

  const yt = youtubeIdFromUrl(s.video_youtube);

  return (
    <div style={{ background: SOFT }}>
      <Navbar />
      <style>{`
        .refrigeracao-natal {
          --natal-deep: 215 87% 12%; --natal-blue: 212 86% 43%;
          --natal-gold: 43 83% 65%; --natal-gold-light: 45 100% 88%;
          --natal-white: 0 0% 100%; --natal-ice: 195 88% 86%;
          --natal-red: 353 76% 45%; --natal-green: 145 70% 30%;
          position: relative; isolation: isolate; overflow: hidden; padding: 120px 0 44px;
          color: hsl(var(--natal-white));
          background: radial-gradient(ellipse at 94% 8%, hsl(var(--natal-gold) / .25), transparent 48%), linear-gradient(125deg, hsl(var(--natal-deep)), hsl(var(--natal-blue)));
          border-bottom: 2px solid hsl(var(--natal-gold) / .8);
        }
        .refrigeracao-natal-content { position: relative; z-index: 2; }
        .refrigeracao-natal-copy { max-width: 740px; }
        .refrigeracao-natal-pill { display: inline-flex; align-items: center; gap: 9px; border: 1px solid hsl(var(--natal-gold) / .7); border-radius: 999px; padding: 8px 17px; font-size: 11px; font-weight: 800; letter-spacing: .2em; color: hsl(var(--natal-gold-light)); background: hsl(var(--natal-deep) / .35); }
        .refrigeracao-natal-title { margin-top: 22px; font-size: clamp(30px, 4.2vw, 54px); font-weight: 900; line-height: 1; letter-spacing: -.035em; }
        .refrigeracao-natal-offer { display: flex; align-items: baseline; flex-wrap: wrap; gap: 18px; margin-top: 6px; }
        .refrigeracao-natal-free { font-size: clamp(68px, 8vw, 110px); background: linear-gradient(155deg, hsl(var(--natal-gold-light)) 10%, hsl(var(--natal-gold)) 54%, hsl(var(--natal-gold-light)) 100%); background-clip: text; -webkit-background-clip: text; color: transparent; }
        .refrigeracao-natal-deadline { font-size: clamp(23px, 2.5vw, 32px); letter-spacing: -.02em; font-weight: 700; }
        .refrigeracao-natal-description { max-width: 620px; margin-top: 20px; font-size: 17px; line-height: 1.7; color: hsl(var(--natal-white) / .9); }
        .refrigeracao-natal-cta { background: hsl(var(--natal-green)); color: hsl(var(--natal-white)); border: 1px solid hsl(var(--natal-white) / .2); box-shadow: 0 10px 30px hsl(var(--natal-deep) / .35); }
        .refrigeracao-natal-art { position: absolute; width: 440px; height: 470px; right: max(0px, calc((100vw - 1280px) / 2)); top: 80px; pointer-events: none; z-index: 0; }
        .refrigeracao-natal-art .natal-gold { color: hsl(var(--natal-gold)); }
        .refrigeracao-natal-art .natal-red { color: hsl(var(--natal-red)); }
        .refrigeracao-natal-art .natal-ice { color: hsl(var(--natal-ice)); }
        @media (max-width: 1023px) {
          .refrigeracao-natal-art { right: -70px; opacity: .6; width: 320px; }
          .refrigeracao-natal-copy { max-width: 650px; }
        }
        @media (max-width: 767px) {
          .refrigeracao-natal { padding: 112px 0 34px; }
          .refrigeracao-natal-art { width: 190px; height: 210px; right: -28px; top: 80px; opacity: .3; }
          .refrigeracao-natal-copy { text-align: left; }
          .refrigeracao-natal-pill { font-size: 9px; padding: 8px 12px; letter-spacing: .15em; }
          .refrigeracao-natal-title { margin-top: 26px; }
          .refrigeracao-natal-offer { gap: 12px; }
          .refrigeracao-natal-description { font-size: 15px; }
          .refrigeracao-natal-cta { width: 100%; font-size: 16px; }
        }
      `}</style>
      <section aria-label="Campanha de Natal" className="refrigeracao-natal">
        <svg className="refrigeracao-natal-art" viewBox="0 0 440 470" aria-hidden="true" focusable="false">
          <defs>
            <filter id="refrigeracao-natal-bokeh"><feGaussianBlur stdDeviation="7" /></filter>
            {["red", "gold", "ice"].map((color) => (
              <radialGradient key={color} id={`refrigeracao-natal-bauble-${color}`} cx="30%" cy="25%" r="75%">
                <stop offset="0%" stopColor="hsl(var(--natal-white))" stopOpacity=".85" />
                <stop offset="25%" stopColor={`hsl(var(--natal-${color}))`} />
                <stop offset="70%" stopColor={`hsl(var(--natal-${color}))`} />
                <stop offset="100%" stopColor="hsl(var(--natal-deep))" stopOpacity=".8" />
              </radialGradient>
            ))}
          </defs>
          <g filter="url(#refrigeracao-natal-bokeh)" opacity=".5">
            {[[50, 130, 12], [310, 325, 18], [170, 365, 10], [390, 80, 16], [75, 280, 8], [380, 420, 13], [250, 80, 9], [420, 240, 14]].map(([cx, cy, r], i) => (
              <circle key={i} cx={cx} cy={cy} r={r} fill={i % 3 === 0 ? "hsl(var(--natal-gold))" : i % 3 === 1 ? "hsl(var(--natal-white))" : "hsl(var(--natal-ice))"} />
            ))}
          </g>
          {[[105, 160, 50, "natal-red"], [235, 245, 62, "natal-gold"], [360, 120, 44, "natal-ice"]].map(([cx, cy, radius, color], i) => (
            <g key={i} className={String(color)}>
              <line x1={cx} y1="0" x2={cx} y2={Number(cy) - Number(radius) - 12} stroke="hsl(var(--natal-gold-light))" strokeWidth="1" opacity=".65" />
              <rect x={Number(cx) - 9} y={Number(cy) - Number(radius) - 12} width="18" height="14" rx="3" fill="hsl(var(--natal-gold))" />
              <circle cx={cx} cy={cy} r={radius} fill={`url(#refrigeracao-natal-bauble-${String(color).replace("natal-", "")})`} />
              <path d={`M ${Number(cx) - Number(radius) * .55} ${Number(cy) - Number(radius) * .4} Q ${cx} ${Number(cy) - Number(radius) * .9} ${Number(cx) + Number(radius) * .45} ${Number(cy) - Number(radius) * .45}`} fill="none" stroke="hsl(var(--natal-white))" strokeWidth="2" opacity=".45" />
            </g>
          ))}
          <g fill="hsl(var(--natal-gold-light))">
            {[[50, 60, 9], [180, 120, 6], [340, 300, 10], [100, 350, 7], [415, 175, 6], [260, 380, 5]].map(([x, y, size], i) => (
              <path key={i} d={`M ${x} ${y - size} Q ${x} ${y} ${x + size} ${y} Q ${x} ${y} ${x} ${y + size} Q ${x} ${y} ${x - size} ${y} Q ${x} ${y} ${x} ${y - size} Z`} />
            ))}
          </g>
        </svg>
        <div className="container refrigeracao-natal-content">
          <div className="refrigeracao-natal-copy">
          <span className="refrigeracao-natal-pill"><Star className="size-3" /> CAMPANHA DE NATAL</span>
          <h2 className="refrigeracao-natal-title">MATRÍCULA<span className="refrigeracao-natal-offer"><span className="refrigeracao-natal-free">GRÁTIS</span><span className="refrigeracao-natal-deadline">até 25/12</span></span></h2>
          <p className="refrigeracao-natal-description">Técnico em Refrigeração e Climatização — por competência ou regular. Garanta a sua vaga e comece 2027 com diploma técnico.</p>
          <a href={wa(s.whatsapp, ANALISE_GRATUITA_MSG)} target="_blank" rel="noopener noreferrer"
            onClick={() => window.__lovableEvents?.track?.("project.whatsapp_clicked", { placement: "natal_banner" })}
            className="refrigeracao-natal-cta inline-flex items-center justify-center gap-2 rounded-full px-7 py-4 mt-6 text-lg font-extrabold transition-transform hover:scale-105">
            <MessageCircle className="size-5" /> Quero minha matrícula grátis
          </a>
          </div>
        </div>
      </section>
      {s.campanha_ativa && s.campanha_texto && (
        <div className=" text-center py-3 font-bold" style={{ background: ICE, color: NAVY }}>❄️ {s.campanha_texto}</div>
      )}
      <section className="relative overflow-hidden text-white" style={{ background: NAVY }}>
        <img src={heroImg} alt="Técnico Multplick instalando ar-condicionado" width={1600} height={912} className="absolute inset-0 w-full h-full object-cover opacity-60" />
        <div className="absolute inset-0" style={{ background: `linear-gradient(90deg, ${NAVY} 0%, ${NAVY}ee 40%, ${NAVY}55 75%, transparent 100%)` }} />
        <div className={`relative container pt-12 pb-20 grid lg:grid-cols-2 gap-10 items-center`}>
          <div>
            <span className="inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-bold uppercase tracking-wider" style={{ background: ICE, color: NAVY }}>
              <Snowflake className="size-4" /> Formação exclusiva Multplick
            </span>
            <h1 className="text-4xl md:text-6xl font-black mt-5 leading-[1.05] drop-shadow-lg">{s.titulo}</h1>
            <p className="mt-5 text-lg md:text-xl opacity-95 max-w-xl">{s.subtitulo}</p>
            <div className="grid grid-cols-2 gap-3 mt-7 text-sm max-w-lg">
              {["MEC / SISTEC", "Registro CFT/CRT", "PMOC Lei 13.589", "Válido em todo o Brasil"].map((t) => (
                <span key={t} className="flex items-center gap-2 rounded-lg px-3 py-2.5 font-semibold backdrop-blur" style={{ background: "rgba(255,255,255,.12)", border: "1px solid rgba(56,214,255,.4)" }}><BadgeCheck className="size-5" style={{ color: ICE }} />{t}</span>
              ))}
            </div>
            <div className="flex flex-wrap gap-3 mt-8">
              <a href="#modalidades" className="inline-flex items-center gap-2 rounded-xl px-7 py-4 text-lg font-extrabold shadow-2xl transition-transform hover:scale-105" style={{ background: ICE, color: NAVY }}>
                Quero meu diploma <ArrowRight className="size-5" />
              </a>
              <a href={wa(s.whatsapp, ANALISE_GRATUITA_MSG)} target="_blank" rel="noopener noreferrer" onClick={() => window.__lovableEvents?.track?.("project.whatsapp_clicked", { placement: "profile_analysis" })} className="inline-flex items-center gap-2 rounded-xl px-6 py-4 font-bold border-2 border-white/70 hover:bg-white/10">
                <MessageCircle className="size-5" /> Análise gratuita
              </a>
            </div>
          </div>
          <div className="rounded-2xl overflow-hidden shadow-2xl aspect-video ring-4" style={{ background: "#00213f", boxShadow: `0 0 60px ${ICE}66`, borderColor: ICE }}>
            {yt ? (
              <iframe className="w-full h-full" src={`https://www.youtube.com/embed/${yt}`} title="Vídeo Multplick" allowFullScreen allow="accelerometer; autoplay; encrypted-media; picture-in-picture" />
            ) : s.video_arquivo ? (
              <video className="w-full h-full" src={s.video_arquivo} controls playsInline />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center opacity-80"><Snowflake className="size-14" style={{ color: ICE }} /><p className="mt-2">Vídeo em breve</p></div>
            )}
          </div>
        </div>
      </section>

      <section style={{ background: `linear-gradient(90deg, ${BLUE}, ${NAVY2})` }} className="text-white">
        <div className="container grid grid-cols-2 md:grid-cols-4 gap-6 py-8 text-center">
          {[["100%", "Online e no seu ritmo"], ["MEC", "Diploma registrado"], ["CFT", "Registro profissional"], ["Brasil", "Validade nacional"]].map(([n, t]) => (
            <div key={t}><div className="text-3xl md:text-4xl font-black" style={{ color: ICE }}>{n}</div><div className="text-sm opacity-90 mt-1">{t}</div></div>
          ))}
        </div>
      </section>

      <section className="py-16 container">
        <p className="text-center text-sm font-bold uppercase tracking-widest" style={{ color: BLUE }}>O que muda na sua carreira</p>
        <h2 className="text-3xl md:text-4xl font-black text-center mt-2" style={{ color: NAVY }}>Transforme sua experiência em diploma técnico</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 mt-10">
          {[
            [FileCheck2, "Assine PMOC", "Obrigatório por lei em prédios, hospitais, shoppings e empresas."],
            [ShieldCheck, "Registro no CFT", "Emita TRT e trabalhe como responsável técnico."],
            [Briefcase, "Mais contratos", "Participe de licitações e feche contratos com empresas."],
            [Building2, "Abra seu CNPJ técnico", "Atue com sua própria empresa de climatização."],
            [Award, "Valorização", "Cobre mais caro com o título de técnico registrado."],
            [Wrench, "Respeito do cliente", "Mostre o diploma e passe confiança em cada serviço."],
          ].map(([I, t, d]: any) => (
            <div key={t} className="group rounded-2xl p-6 bg-white shadow-lg border-t-4 transition-transform hover:-translate-y-1" style={{ borderColor: ICE }}>
              <div className="size-14 rounded-xl grid place-items-center" style={{ background: `linear-gradient(135deg, ${BLUE}, ${NAVY})` }}><I className="size-7 text-white" /></div>
              <h3 className="font-extrabold text-xl mt-4" style={{ color: NAVY }}>{t}</h3><p className="text-sm mt-2" style={{ color: "#445" }}>{d}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="modalidades" className="py-14" style={{ background: "#fff" }}>
        <div className="container">
          <h2 className="text-3xl md:text-4xl font-black text-center" style={{ color: NAVY }}>Escolha o caminho certo para você</h2>
          <p className="text-center mt-2" style={{ color: "#556" }}>Duas modalidades, a mesma qualidade Multplick.</p>
          <div className="grid md:grid-cols-2 gap-6 mt-10 max-w-5xl mx-auto">
            <PlanoCard p={s.competencia} num={s.whatsapp} slug="tecnico-refrigeracao-climatizacao-competencia" />
            <PlanoCard p={s.regular} num={s.whatsapp} slug="tecnico-refrigeracao-climatizacao-regular" />
          </div>
        </div>
      </section>

      <section className="py-14 container">
        <div className="max-w-4xl mx-auto rounded-3xl bg-white shadow-xl p-8 md:p-10 text-center border-t-4" style={{ borderColor: ICE }}>
          <BadgeCheck className="size-12 mx-auto" style={{ color: BLUE }} />
          <h2 className="text-3xl md:text-4xl font-black mt-4" style={{ color: NAVY }}>Diploma de verdade, que você pode conferir</h2>
          <p className="mt-4 text-base md:text-lg" style={{ color: "#445" }}>Seu diploma é emitido pela Unicorp e Faculdade LA, instituições credenciadas, com registro validável no SISTEC/MEC — o portal oficial do Ministério da Educação. Antes de se matricular, confira você mesmo.</p>
          <a href="https://sistec.mec.gov.br" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-xl px-7 py-3 mt-6 font-bold text-white" style={{ background: NAVY }}>
            <ShieldCheck className="size-5" /> Validar no SISTEC <ArrowRight className="size-5" />
          </a>
        </div>
      </section>

      <section className="py-14 container">
        <h2 className="text-3xl font-extrabold text-center" style={{ color: NAVY }}>Nossos alunos e treinamentos</h2>
        {s.fotos.length > 0 && (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mt-8">
            {s.fotos.map((f, i) => (
              <figure key={i} className="rounded-xl overflow-hidden bg-white shadow">
                <img src={f.url} alt={f.legenda || "Foto Multplick"} className="w-full aspect-[4/3] object-cover" loading="lazy" />
                {f.legenda && <figcaption className="p-2 text-sm text-center" style={{ color: NAVY }}>{f.legenda}</figcaption>}
              </figure>
            ))}
          </div>
        )}
        <figure className="max-w-3xl mx-auto mt-8 rounded-2xl shadow-lg p-5 md:p-8 border-t-4 grid md:grid-cols-[240px_1fr] gap-6 md:gap-8 items-center" style={{ borderColor: BLUE, background: "hsl(var(--card))" }}>
          <video aria-label="Depoimento de José Vanderlei" src={vanderleiVideo.url} controls preload="metadata" playsInline width={406} height={720} className="w-full max-w-[280px] md:max-w-none mx-auto aspect-[406/720] object-contain rounded-xl" />
          <div className="text-center md:text-left">
            <blockquote className="text-xl md:text-2xl font-bold" style={{ color: NAVY }}>É aula prática, mão na massa. Você aprende bastante mesmo! Já estou comprando as ferramentas, já vou começar a trabalhar!</blockquote>
            <figcaption className="mt-4 text-sm font-semibold" style={{ color: BLUE }}>José Vanderlei — aluno de Andradina/SP</figcaption>
          </div>
        </figure>
      </section>

      <section className="py-16 text-white" style={{ background: `linear-gradient(160deg, ${NAVY} 0%, ${NAVY2} 100%)` }}>
        <div className="container">
          <h2 className="text-3xl md:text-4xl font-black text-center">Simples assim: <span style={{ color: ICE }}>4 passos</span></h2>
          <div className="grid md:grid-cols-4 gap-5 mt-10">
            {[["Análise gratuita", "Fale com a gente e veja qual modalidade é a sua."], ["Pré-matrícula", "Preencha sua ficha online em poucos minutos."], ["Estudos e avaliação", "Aulas e provas online, no seu ritmo."], ["Diploma na mão", "Receba o diploma e solicite seu registro no CFT."]].map(([t, d], i) => (
              <div key={t} className="rounded-2xl p-6 relative" style={{ background: "rgba(255,255,255,.07)", border: "1px solid rgba(56,214,255,.35)" }}>
                <div className="size-12 rounded-full grid place-items-center text-xl font-black" style={{ background: ICE, color: NAVY }}>{i + 1}</div>
                <h3 className="font-extrabold text-lg mt-4">{t}</h3><p className="text-sm mt-1 opacity-85">{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-16 container">
        <div className="rounded-3xl p-8 md:p-12 grid md:grid-cols-[auto,1fr] gap-8 items-center shadow-xl" style={{ background: "#fff", border: `2px dashed ${BLUE}` }}>
          <div className="size-24 rounded-2xl grid place-items-center mx-auto" style={{ background: `linear-gradient(135deg, ${ICE}, ${BLUE})` }}><Gift className="size-12 text-white" /></div>
          <div>
            <p className="text-sm font-bold uppercase tracking-widest" style={{ color: BLUE }}>Bônus Multplick</p>
            <h2 className="text-2xl md:text-3xl font-black mt-1" style={{ color: NAVY }}>Você ainda leva cursos de capacitação inclusos</h2>
            <div className="flex flex-wrap gap-2 mt-4">
              {["Instalação e manutenção de Split", "PMOC na prática", "Elétrica aplicada", "Apostilas completas", "Certificados"].map((b) => (
                <span key={b} className="flex items-center gap-1 rounded-full px-3 py-1.5 text-sm font-semibold" style={{ background: SOFT, color: NAVY }}><Star className="size-4" style={{ color: BLUE }} />{b}</span>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="py-14 container max-w-3xl">
        <h2 className="text-3xl font-extrabold text-center" style={{ color: NAVY }}>Dúvidas frequentes</h2>
        <Accordion type="single" collapsible className="mt-6 bg-white rounded-2xl px-5">
          {NATAL_FAQS.map((f, i) => (
            <AccordionItem key={i} value={`f${i}`}><AccordionTrigger style={{ color: NAVY }}>{f.q}</AccordionTrigger><AccordionContent>{f.a}</AccordionContent></AccordionItem>
          ))}
        </Accordion>
      </section>

      <section className="py-16 text-white text-center" style={{ background: `linear-gradient(135deg, ${BLUE}, ${NAVY})` }}>
        <div className="container max-w-3xl">
          <GraduationCap className="size-14 mx-auto" style={{ color: ICE }} />
          <h2 className="text-3xl md:text-5xl font-black mt-4">Seu diploma técnico começa hoje</h2>
          <p className="mt-3 text-lg opacity-90 flex items-center justify-center gap-2"><Clock className="size-5" /> Matrícula grátis só até 25/12. Depois, volta ao valor normal — garanta a sua vaga agora.</p>
          <a href="#modalidades" className="inline-flex items-center gap-2 mt-8 rounded-xl px-10 py-5 text-xl font-black shadow-2xl transition-transform hover:scale-105" style={{ background: ICE, color: NAVY }}>
            Garantir minha vaga <ArrowRight className="size-6" />
          </a>
        </div>
      </section>

      <a href={wa(s.whatsapp, BF_MSG)} target="_blank" rel="noopener noreferrer"
        onClick={() => window.__lovableEvents?.track?.("project.whatsapp_clicked", { placement: "floating_button" })}
        className="fixed bottom-5 right-5 z-50 rounded-full p-4 shadow-xl" style={{ background: "#1FA855", color: "#fff" }} aria-label="WhatsApp">
        <MessageCircle className="size-7" />
      </a>
    </div>
  );
}
