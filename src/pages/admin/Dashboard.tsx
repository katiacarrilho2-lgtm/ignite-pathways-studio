import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import {
  UserPlus, MessageSquareWarning, GraduationCap, DollarSign,
  AlertTriangle, Users2, UserCheck, ClipboardList, Building2, RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import AdminTasksWidget from "@/components/admin/AdminTasksWidget";
import { useAuth } from "@/hooks/useAuth";
import { usePortalBase } from "@/lib/portal";
import useCommercialAccounts from "@/hooks/useCommercialAccounts";
import FinanceWidget from "@/components/admin/FinanceWidget";

const brl = (c: number) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

type Kpi = { key: string; label: string; value: string | number; icon: any; to: string; tone: string };

export default function Dashboard() {
  const { isMaster, roles } = useAuth();
  const base = usePortalBase();
  const isPolo = base === "/polo";
  const { activeAccountId, loading: loadingAccounts } = useCommercialAccounts();
  const canSee = isMaster || roles.includes("admin");
  const [loading, setLoading] = useState(true);
  const [corporate, setCorporate] = useState<{ rows: any[]; companies: any[]; contracts: any[]; invoices: any[] } | null>(null);
  const [corporateError, setCorporateError] = useState(false);
  const [k, setK] = useState<Record<string, number>>({});

  /** No Portal do Polo todas as consultas ficam presas ao account_id da unidade. */
  const scoped = (q: any) => (isPolo && activeAccountId ? q.eq("account_id", activeAccountId) : q);

  const load = async () => {
    setLoading(true);
    const now = new Date();
    const startLocal = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const endLocal = new Date(startLocal.getTime() + 86400000);
    const startIso = startLocal.toISOString();
    const endIso = endLocal.toISOString();
    const today = `${startLocal.getFullYear()}-${String(startLocal.getMonth() + 1).padStart(2, "0")}-${String(startLocal.getDate()).padStart(2, "0")}`;

    const cnt = (q: any) => q.then(({ count }: any) => count ?? 0).catch(() => 0);

    const [
      novosLeads, semResposta, matriculas, pagas, vencidas, turmasHoje, presencas, propostas, empresas,
    ] = await Promise.all([
      cnt(scoped(supabase.from("crm_leads").select("id", { count: "exact", head: true })).gte("created_at", startIso).lt("created_at", endIso)),
      cnt(scoped(supabase.from("crm_leads").select("id", { count: "exact", head: true })).in("estagio", ["novo", "lead"]).eq("atendimentos", 0)),
      cnt(scoped(supabase.from("enrollments").select("id", { count: "exact", head: true })).gte("enrolled_at", startIso).lt("enrolled_at", endIso)),
      scoped(supabase.from("installments").select("valor_cents, valor_final_cents")).gte("paid_at", startIso).lt("paid_at", endIso).then(({ data }: any) => data ?? [], () => []),
      cnt(scoped(supabase.from("installments").select("id", { count: "exact", head: true })).neq("status", "pago").lt("vencimento", today)),
      cnt(scoped(supabase.from("turmas").select("id", { count: "exact", head: true })).lte("data_inicio", today).gte("data_fim", today)),
      supabase.from("lesson_progress").select("user_id").gte("updated_at", startIso).lt("updated_at", endIso).then(({ data }) => data ?? [], () => []),
      cnt(scoped(supabase.from("enrollment_applications").select("id", { count: "exact", head: true })).not("status", "in", "(matriculado,cancelado,recusado)")),
      cnt(scoped(supabase.from("crm_appointments").select("id", { count: "exact", head: true })).eq("done", false).gte("scheduled_at", startIso).lt("scheduled_at", endIso)),
    ]);

    const recebimentos = (pagas as any[]).reduce((s, p) => s + (p.valor_final_cents ?? p.valor_cents ?? 0), 0);
    const presentes = new Set((presencas as any[]).map(p => p.user_id)).size;

    setK({ novosLeads, semResposta, matriculas, recebimentos, vencidas, turmasHoje, presentes, propostas, empresas });
    if (!isPolo) {
      const db = supabase as any;
      const results = await Promise.all([
        db.from("corp_propostas").select("id,empresa_id,titulo,status,valor_cents,enviada_em,validade_em").order("created_at", { ascending: false }),
        db.from("corp_empresas").select("id,razao_social,proxima_acao_em,estagio,valor_negociacao_cents"),
        db.from("corp_contratos").select("id,status,proposta_id,valor_cents"),
        db.from("corp_faturamento").select("status,valor_cents,pago_em,contrato_id"),
      ]);
      setCorporateError(results.some((r: any) => !!r.error));
      setCorporate(results.some((r: any) => !!r.error) ? null : { rows: results[0].data || [], companies: results[1].data || [], contracts: results[2].data || [], invoices: results[3].data || [] });
    } else { setCorporate(null); setCorporateError(false); }
    setLoading(false);
  };

  useEffect(() => { if (canSee && !loadingAccounts) load(); }, [canSee, loadingAccounts, activeAccountId, isPolo]);

  const allKpis: Kpi[] = [
    { key: "novosLeads", label: "Novos leads", value: k.novosLeads ?? 0, icon: UserPlus, to: `${base}/crm`, tone: "text-primary bg-primary/10" },
    { key: "semResposta", label: "Leads sem resposta", value: k.semResposta ?? 0, icon: MessageSquareWarning, to: `${base}/crm`, tone: "text-amber-600 bg-amber-500/10" },
    { key: "matriculas", label: "Matrículas", value: k.matriculas ?? 0, icon: GraduationCap, to: `${base}/alunos`, tone: "text-emerald-600 bg-emerald-500/10" },
    { key: "recebimentos", label: "Recebimentos", value: brl(k.recebimentos ?? 0), icon: DollarSign, to: `${base}/financeiro`, tone: "text-emerald-600 bg-emerald-500/10" },
    { key: "vencidas", label: "Parcelas vencidas", value: k.vencidas ?? 0, icon: AlertTriangle, to: `${base}/relatorios/pagamentos`, tone: "text-destructive bg-destructive/10" },
    { key: "turmasHoje", label: "Turmas hoje", value: k.turmasHoje ?? 0, icon: Users2, to: `${base}/turmas`, tone: "text-primary bg-primary/10" },
    { key: "presentes", label: "Alunos presentes", value: k.presentes ?? 0, icon: UserCheck, to: `${base}/andamento`, tone: "text-sky-600 bg-sky-500/10" },
    { key: "propostas", label: "Pré-matrículas pendentes", value: k.propostas ?? 0, icon: ClipboardList, to: `${base}/pre-matriculas`, tone: "text-violet-600 bg-violet-500/10" },
    { key: "empresas", label: "Compromissos comerciais hoje", value: k.empresas ?? 0, icon: Building2, to: `${base}/crm/agenda`, tone: "text-orange-600 bg-orange-500/10" },
  ];

  // KPIs corporativos são exclusivos da Matriz.
  const kpis = isPolo ? allKpis.filter((kpi) => kpi.key !== "empresas") : allKpis;

  if (!canSee) return (
    <div className="min-h-[60vh] grid place-items-center p-6 text-center">
      <div className="max-w-md space-y-2">
        <h1 className="text-2xl font-bold text-primary">Acesso restrito</h1>
        <p className="text-muted-foreground">O Dashboard geral é exclusivo do master e dos administradores. Use os módulos liberados no menu lateral.</p>
      </div>
    </div>
  );

  return (
    <div className="p-6 md:p-8 space-y-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-3xl font-bold text-primary">Hoje</h1>
          <p className="text-muted-foreground">
            {new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long", year: "numeric" })}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={load} disabled={loading}>
          <RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} />Atualizar
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {kpis.map(kpi => (
          <Link key={kpi.key} to={kpi.to}>
            <Card className="hover:shadow-md transition-smooth h-full">
              <CardContent className="p-5 flex items-center gap-4">
                <div className={`size-12 rounded-xl grid place-items-center ${kpi.tone}`}>
                  <kpi.icon className="size-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-2xl font-bold truncate">{loading ? "—" : kpi.value}</div>
                  <div className="text-xs text-muted-foreground">{kpi.label}</div>
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      {!isPolo && <Card><CardContent className="p-5 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-lg font-semibold">Gestão Corporativa B2B</h2>
          <Button asChild variant="outline" size="sm"><Link to="/admin/corporativo/crm">Abrir CRM Corporativo</Link></Button>
        </div>
        {corporateError ? <p className="text-sm text-destructive">Não foi possível consultar os dados corporativos. Atualize o painel.</p> : !corporate ? <p className="text-sm text-muted-foreground">Carregando dados corporativos...</p> : <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["Propostas abertas", corporate.rows.filter(p => ["aberta","enviada"].includes(p.status)).length],
              ["Valor das propostas abertas", brl(corporate.rows.filter(p => ["aberta","enviada"].includes(p.status)).reduce((s,p) => s + (p.valor_cents || 0),0))],
              ["Contratos ativos", corporate.contracts.filter(c => c.status === "ativo").length],
              ["A receber", brl(corporate.invoices.filter(f => ["pendente","vencido"].includes(f.status)).reduce((s,f) => s + (f.valor_cents || 0),0))]
            ].map(([label,value]) => <div key={String(label)} className="rounded-lg border p-3"><div className="text-xs text-muted-foreground">{label}</div><div className="text-xl font-bold">{value}</div></div>)}
          </div>
          <div className="space-y-2">
            <h3 className="font-medium">Propostas registradas</h3>
            {corporate.rows.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma proposta registrada. Cadastre a proposta no CRM.</p>}
            {corporate.rows.map(p => { const contract = corporate.contracts.find(c => c.proposta_id === p.id); const invoices = corporate.invoices.filter(f => f.contrato_id === contract?.id && f.status !== "cancelado"); const status = contract ? contract.status === "cancelado" ? "Contrato cancelado" : contract.status === "encerrado" ? invoices.length > 0 && invoices.every(f => f.status === "pago") && invoices.reduce((s,f)=>s+f.valor_cents,0) === contract.valor_cents ? "Finalizada e quitada" : "Serviço finalizado" : "Contratada" : ({aberta:"Em elaboração",enviada:"Enviada",ganha:"Aprovada",perdida:"Recusada"} as Record<string,string>)[p.status] || p.status; return <Link key={p.id} to="/admin/corporativo/crm?aba=propostas" className="block rounded-lg border p-3 hover:bg-muted/50">
              <div className="flex flex-wrap justify-between gap-2"><strong>{corporate.companies.find(e => e.id === p.empresa_id)?.razao_social || "Empresa não vinculada"}</strong><span>{brl(p.valor_cents || 0)}</span></div>
              <div className="text-sm">{p.titulo}</div>
              <div className="text-xs text-muted-foreground">{status}{p.validade_em ? " · Validade: " + p.validade_em : ""}</div>
            </Link>})}
          </div>
        </>}
      </CardContent></Card>}

      <Tabs defaultValue="agenda" className="space-y-4">
        <TabsList>
          <TabsTrigger value="agenda">Agenda e tarefas</TabsTrigger>
          <TabsTrigger value="contas">Contas a pagar / receber</TabsTrigger>
        </TabsList>
        <TabsContent value="agenda"><AdminTasksWidget /></TabsContent>
        <TabsContent value="contas"><FinanceWidget /></TabsContent>
      </Tabs>
    </div>
  );
}
