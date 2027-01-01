import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarClock, Info, PiggyBank, TrendingUp, Wallet } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RequirePermission } from "@/components/admin/AdminLayout";
import { useAuth } from "@/hooks/useAuth";
import { ContabilShell } from "@/components/admin/contabil/ContabilShell";
import { ContabilDocFolder } from "@/components/admin/contabil/ContabilDocFolder";
import { parseAliquota, provisaoDasCents, proximoVencimentoDas } from "@/lib/contabil";
import { brl } from "@/lib/store";

const Inner = () => {
  const { isContador } = useAuth();
  const queryClient = useQueryClient();
  const [aliquotaStr, setAliquotaStr] = useState("");

  const config = useQuery({
    queryKey: ["contabil-simples", "config"],
    queryFn: async () => {
      const { data, error } = await supabase.from("company_settings").select("id, simples_aliquota_efetiva").limit(1).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const resumo = useQuery({
    queryKey: ["contabil-simples", "resumo"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("contabil_simples_resumo");
      if (error) throw error;
      const row = Array.isArray(data) ? data[0] : data;
      return { mes: Number(row?.faturamento_mes_cents ?? 0), rbt12: Number(row?.rbt12_cents ?? 0) };
    },
  });

  const aliquota = config.data?.simples_aliquota_efetiva == null ? null : Number(config.data.simples_aliquota_efetiva);
  useEffect(() => { setAliquotaStr(aliquota == null ? "" : String(aliquota).replace(".", ",")); }, [aliquota]);

  const salvar = useMutation({
    mutationFn: async () => {
      const valor = aliquotaStr.trim() ? parseAliquota(aliquotaStr) : null;
      if (aliquotaStr.trim() && valor == null) throw new Error("Informe uma alíquota entre 0 e 100");
      if (!config.data?.id) throw new Error("Cadastre os dados da empresa antes de definir a alíquota");
      const { data, error } = await supabase.from("company_settings").update({ simples_aliquota_efetiva: valor }).eq("id", config.data.id).select("id");
      if (error) throw error;
      if (!data?.length) throw new Error("Você não tem permissão para alterar a alíquota");
    },
    onSuccess: () => { toast.success("Alíquota salva"); queryClient.invalidateQueries({ queryKey: ["contabil-simples", "config"] }); },
    onError: (e: any) => toast.error(e?.message ?? "Não foi possível salvar"),
  });

  const venc = proximoVencimentoDas(new Date());
  const provisao = resumo.data ? provisaoDasCents(resumo.data.mes, aliquota) : null;
  const valor = (v: string) => (resumo.isLoading ? "…" : resumo.isError ? "Erro ao calcular" : v);
  const cards = [
    { l: "Faturamento do mês atual", v: valor(brl(resumo.data?.mes ?? 0)), d: "Entradas recebidas lançadas no Financeiro", i: Wallet, c: "text-primary-glow bg-primary-glow/10" },
    { l: "Receita dos últimos 12 meses (RBT12)", v: valor(brl(resumo.data?.rbt12 ?? 0)), d: "12 meses anteriores ao mês atual", i: TrendingUp, c: "text-fiscal bg-fiscal/10" },
    { l: "Provisão estimada do DAS do mês", v: valor(provisao == null ? "Defina a alíquota" : brl(provisao)), d: aliquota == null ? "Faturamento do mês × alíquota" : `Faturamento do mês × ${String(aliquota).replace(".", ",")}%`, i: PiggyBank, c: "text-primary-glow bg-primary-glow/10" },
    { l: "Próximo vencimento do DAS", v: venc.data.toLocaleDateString("pt-BR"), d: venc.dias === 0 ? "Vence hoje" : venc.dias === 1 ? "Falta 1 dia" : `Faltam ${venc.dias} dias`, i: CalendarClock, c: "text-fiscal bg-fiscal/10" },
  ];

  return (
    <ContabilShell title="Simples Nacional" subtitle="Tributos, guias e parcelamentos">
      <div role="note" className="flex items-center gap-3 rounded-lg border border-gold/50 bg-gold/10 p-4 text-sm font-medium">
        <Info className="size-5 shrink-0 text-gold" /> Estimativa gerencial — a apuração oficial é do contador.
      </div>

      <form className="flex flex-wrap items-end gap-3 rounded-lg border border-border bg-card p-4" onSubmit={e => { e.preventDefault(); if (!isContador) salvar.mutate(); }}>
        <div>
          <Label htmlFor="simples-aliquota">Alíquota efetiva do Simples (%)</Label>
          <Input id="simples-aliquota" className="w-40" inputMode="decimal" placeholder="ex: 6,5" value={aliquotaStr} disabled={config.isLoading || isContador} onChange={e => setAliquotaStr(e.target.value)} />
        </div>
        {!isContador && <Button type="submit" disabled={salvar.isPending || config.isLoading}>{salvar.isPending ? "Salvando…" : "Salvar alíquota"}</Button>}
        {config.isError && <p className="text-sm text-destructive">Não foi possível carregar a alíquota.</p>}
      </form>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(k => (
          <div key={k.l} className="rounded-xl border border-border bg-card p-5 shadow-card">
            <span className={`inline-flex size-10 items-center justify-center rounded-lg ${k.c}`}><k.i className="size-5" /></span>
            <p className="mt-3 text-xs font-medium uppercase tracking-wide text-muted-foreground">{k.l}</p>
            <p className="text-2xl font-bold text-primary">{k.v}</p>
            <p className="text-xs text-muted-foreground">{k.d}</p>
          </div>
        ))}
      </div>

      <ContabilDocFolder categoria="impostos_guias" />
    </ContabilShell>
  );
};

const ContabilSimples = () => <RequirePermission perm="manage_courses"><Inner /></RequirePermission>;
export default ContabilSimples;
