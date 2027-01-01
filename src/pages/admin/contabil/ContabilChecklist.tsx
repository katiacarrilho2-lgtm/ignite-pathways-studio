import { useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { RequirePermission } from "@/components/admin/AdminLayout";
import { ContabilShell } from "@/components/admin/contabil/ContabilShell";
import { CALENDARIO_FIXO, CHECKLIST_PADRAO, isYm, ordemChecklist, percentualConcluido, shiftYm, ymLabel, ymOf } from "@/lib/contabil";

type Item = { id: string; item_chave: string; titulo: string; concluido: boolean; concluido_em: string | null; observacao: string | null };
const COLS = "id, item_chave, titulo, concluido, concluido_em, observacao";

const Inner = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const ym = isYm(params.get("mes")) ? (params.get("mes") as string) : ymOf(new Date());
  const setYm = (v: string) => setParams(prev => { const p = new URLSearchParams(prev); p.set("mes", v); return p; });
  const key = ["contabil-checklist", ym];

  const itens = useQuery({
    queryKey: key,
    queryFn: async () => {
      const ler = async () => {
        const { data, error } = await supabase.from("contabil_checklist").select(COLS).eq("competencia", ym);
        if (error) throw error;
        return (data ?? []) as Item[];
      };
      let lista = await ler();
      if (lista.length === 0) {
        // Mês aberto pela primeira vez: gera os itens padrão (sem duplicar se outra pessoa abrir junto).
        const { error } = await supabase.from("contabil_checklist").upsert(
          CHECKLIST_PADRAO.map(p => ({ competencia: ym, item_chave: p.chave, titulo: p.titulo, created_by: user?.id ?? null })),
          { onConflict: "account_id,competencia,item_chave", ignoreDuplicates: true },
        );
        if (error) throw error;
        lista = await ler();
      }
      return lista.sort((a, b) => ordemChecklist(a.item_chave) - ordemChecklist(b.item_chave));
    },
  });

  const salvar = useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: Partial<Pick<Item, "concluido" | "concluido_em" | "observacao">> }) => {
      const { data, error } = await supabase.from("contabil_checklist").update(patch).eq("id", id).select("id");
      if (error) throw error;
      if (!data?.length) throw new Error("Você não tem permissão para alterar o checklist");
    },
    onMutate: async ({ id, patch }) => {
      await queryClient.cancelQueries({ queryKey: key });
      const anterior = queryClient.getQueryData<Item[]>(key);
      queryClient.setQueryData<Item[]>(key, old => (old ?? []).map(i => (i.id === id ? { ...i, ...patch } : i)));
      return { anterior };
    },
    onError: (e: any, _v, ctx) => { queryClient.setQueryData(key, ctx?.anterior); toast.error(e?.message ?? "Não foi possível salvar"); },
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  });

  const lista = itens.data ?? [];
  const pct = percentualConcluido(lista);

  return (
    <ContabilShell title="Central contábil" subtitle="Fechamentos e relatórios">
      <section aria-label="Calendário fixo" className="rounded-lg border border-border bg-card p-4">
        <p className="flex items-center gap-2 text-sm font-semibold text-primary"><CalendarDays className="size-4 text-fiscal" /> Calendário fixo</p>
        <ul className="mt-2 flex flex-wrap gap-2 text-sm">
          {CALENDARIO_FIXO.map(c => (
            <li key={c.quando} className="rounded-full border border-fiscal/30 bg-fiscal/10 px-3 py-1">
              <span className="font-semibold text-fiscal">{c.quando}</span> <span className="text-foreground">{c.oque}</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-label="Checklist de fechamento" className="space-y-4 rounded-lg border border-border bg-card p-4">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="mr-auto text-lg font-semibold text-primary">Checklist de fechamento</h2>
          <div className="flex items-center gap-1">
            <Button variant="outline" size="icon" aria-label="Mês anterior" onClick={() => setYm(shiftYm(ym, -1))}><ChevronLeft className="size-4" /></Button>
            <Input type="month" aria-label="Competência" className="w-44" value={ym} onChange={e => { if (isYm(e.target.value)) setYm(e.target.value); }} />
            <Button variant="outline" size="icon" aria-label="Próximo mês" onClick={() => setYm(shiftYm(ym, 1))}><ChevronRight className="size-4" /></Button>
          </div>
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between text-sm">
            <span className="font-medium">{ymLabel(ym)}</span>
            <span className="font-semibold text-fiscal">{pct}% concluído</span>
          </div>
          <Progress value={pct} aria-label="Percentual concluído" />
        </div>

        {itens.isLoading && <p className="text-sm text-muted-foreground">Carregando…</p>}
        {itens.isError && <p className="text-sm text-destructive">Não foi possível carregar o checklist deste mês.</p>}

        <ul className="divide-y divide-border">
          {lista.map(i => (
            <li key={i.id} className="grid gap-2 py-3 md:grid-cols-[1fr_minmax(220px,320px)] md:items-center">
              <label className="flex cursor-pointer items-start gap-3">
                <Checkbox
                  className="mt-0.5"
                  checked={i.concluido}
                  onCheckedChange={v => salvar.mutate({ id: i.id, patch: { concluido: v === true, concluido_em: v === true ? new Date().toISOString() : null } })}
                />
                <span>
                  <span className={`block text-sm font-medium ${i.concluido ? "text-muted-foreground line-through" : ""}`}>{i.titulo}</span>
                  {i.concluido && i.concluido_em && <span className="block text-xs text-fiscal">Concluído em {new Date(i.concluido_em).toLocaleDateString("pt-BR")}</span>}
                </span>
              </label>
              <Input
                key={`${i.id}-${i.observacao ?? ""}`}
                aria-label={`Observação: ${i.titulo}`}
                placeholder="Observação"
                defaultValue={i.observacao ?? ""}
                onBlur={e => { const v = e.target.value.trim() || null; if (v !== (i.observacao ?? null)) salvar.mutate({ id: i.id, patch: { observacao: v } }); }}
              />
            </li>
          ))}
        </ul>
      </section>
    </ContabilShell>
  );
};

const ContabilChecklist = () => <RequirePermission perm="manage_courses"><Inner /></RequirePermission>;
export default ContabilChecklist;
