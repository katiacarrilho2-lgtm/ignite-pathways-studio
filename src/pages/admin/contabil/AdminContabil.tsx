import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight, Boxes, Calculator, ClipboardCheck, ExternalLink, FileText, Folder, GraduationCap, Landmark, LineChart, ShieldCheck, Wallet,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { RequirePermission } from "@/components/admin/AdminLayout";
import { useAuth } from "@/hooks/useAuth";
import { ContadorAtividade } from "@/components/admin/contabil/ContadorAtividade";
import { contadorPodeAbrir } from "@/lib/contador";
import { CertidoesAlertas } from "@/components/admin/contabil/ContabilShell";
import { useFolderCount } from "@/components/admin/contabil/ContabilFolderTabs";
import { folderLabel, type ContabilCategoria } from "@/lib/contabil";

const CARDS = [
  { to: "/admin/financeiro", icon: Wallet, title: "Financeiro", subtitle: "Entradas, saídas e fluxo de caixa" },
  { to: "/admin/contabil/viabilidade", icon: LineChart, title: "Viabilidade de turmas", subtitle: "Custos, margem e ponto de equilíbrio" },
  { to: "/admin/contabil/notas-fiscais", icon: FileText, title: "Notas fiscais", subtitle: "Notas emitidas e recebidas" },
  { to: "/admin/financeiro/repasses", icon: GraduationCap, title: "Professores", subtitle: "Contratos, pagamentos e documentos" },
  { to: "/admin/escola-fisica", icon: Boxes, title: "Patrimônio", subtitle: "Equipamentos e materiais" },
  { to: "/admin/contabil/simples-nacional", icon: Calculator, title: "Simples Nacional", subtitle: "Tributos, guias e parcelamentos" },
  { to: "/admin/contabil/central", icon: ClipboardCheck, title: "Central contábil", subtitle: "Fechamentos e relatórios" },
  { to: "/admin/contabil/regularidade", icon: ShieldCheck, title: "Regularidade fiscal", subtitle: "Certidões, pendências e vencimentos" },
];

const OUTRAS_PASTAS: ContabilCategoria[] = ["contrato_social", "contabil_contratos", "contabil_outros"];

const PastaLink = ({ categoria }: { categoria: ContabilCategoria }) => {
  const count = useFolderCount(categoria);
  return (
    <Link to={`/admin/contabil/documentos?pasta=${categoria}`} className="flex items-center gap-3 rounded-lg border border-border bg-card p-4 transition-colors hover:border-primary-glow/60 focus:outline-none focus:ring-2 focus:ring-ring">
      <span className="rounded-lg bg-primary-glow/10 p-2 text-primary-glow"><Folder className="size-5" /></span>
      <span>
        <span className="block font-semibold text-primary">{folderLabel(categoria)}</span>
        <span className="block text-xs text-muted-foreground">{count.isSuccess ? `${count.data} ${count.data === 1 ? "arquivo" : "arquivos"}` : "…"}</span>
      </span>
    </Link>
  );
};

const Inner = () => {
  const { isContador, isSuperAdmin, roles } = useAuth();
  // O contador só recebe os cartões das áreas liberadas para ele.
  const cards = isContador ? CARDS.filter(c => contadorPodeAbrir(c.to)) : CARDS;
  const verAtividade = !!isSuperAdmin || (roles ?? []).includes("admin");
  const links = useQuery({
    queryKey: ["contabil-links"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("doc_links").select("id, title, description, url")
        .eq("categoria", "contabil").eq("active", true).order("sort_order").order("id");
      if (error) throw error;
      return data ?? [];
    },
  });

  return (
    <div className="p-4 md:p-6 space-y-6">
      <header className="rounded-xl bg-primary p-6 text-primary-foreground shadow-card">
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary-foreground/70"><Landmark className="size-4" /> Simples Nacional</p>
        <h1 className="mt-1 text-2xl font-bold md:text-3xl">Central Financeira, Fiscal e Contábil</h1>
        <p className="mt-1 text-sm text-primary-foreground/80">Documentos, tributos, fechamentos e certidões da empresa em um só lugar.</p>
      </header>

      <CertidoesAlertas />

      <nav aria-label="Áreas da central" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((c, i) => (
          <Link key={c.title} to={c.to} className="group flex min-h-[150px] flex-col rounded-xl border border-border bg-card p-5 shadow-card transition-all hover:-translate-y-0.5 hover:border-primary-glow/60 focus:outline-none focus:ring-2 focus:ring-ring">
            <span className={`inline-flex size-12 items-center justify-center rounded-xl ${i % 2 === 0 ? "bg-primary-glow/10 text-primary-glow" : "bg-fiscal/10 text-fiscal"}`}>
              <c.icon className="size-6" />
            </span>
            <span className="mt-4 text-lg font-bold text-primary">{c.title}</span>
            <span className="text-sm text-muted-foreground">{c.subtitle}</span>
            <span className="mt-auto flex items-center gap-1 pt-3 text-sm font-medium text-primary-glow">Abrir <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" /></span>
          </Link>
        ))}
      </nav>

      <section aria-label="Outros documentos da empresa" className="space-y-3">
        <h2 className="text-lg font-semibold text-primary">Outros documentos da empresa</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {OUTRAS_PASTAS.map(p => <PastaLink key={p} categoria={p} />)}
        </div>
      </section>

      {verAtividade && <ContadorAtividade />}

      <section aria-label="Links rápidos" className="space-y-3 border-t border-border pt-5">
        <h2 className="text-lg font-semibold text-primary">Links rápidos</h2>
        {links.isLoading && <p className="text-sm text-muted-foreground">Carregando…</p>}
        {links.isError && <p className="text-sm text-destructive">Não foi possível carregar os links.</p>}
        {links.isSuccess && links.data.length === 0 && <p className="text-sm text-muted-foreground">Nenhum link cadastrado.</p>}
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {(links.data ?? []).map(l => (
            <a key={l.id} href={l.url} target="_blank" rel="noopener noreferrer" className="flex items-start gap-3 rounded-lg border border-border bg-card p-4 transition-colors hover:border-fiscal/60 focus:outline-none focus:ring-2 focus:ring-ring">
              <ExternalLink className="mt-0.5 size-4 shrink-0 text-fiscal" />
              <span>
                <span className="block text-sm font-semibold text-primary">{l.title}</span>
                {l.description && <span className="block text-xs text-muted-foreground">{l.description}</span>}
              </span>
            </a>
          ))}
        </div>
      </section>
    </div>
  );
};

const AdminContabil = () => <RequirePermission perm="manage_courses"><Inner /></RequirePermission>;
export default AdminContabil;
