import { useQuery } from "@tanstack/react-query";
import { History, RefreshCw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { acaoLabel } from "@/lib/contador";

const LIMITE = 200;

/** Registro do que o contador fez no painel. Só administradores recebem estes dados. */
export const ContadorAtividade = () => {
  const atividade = useQuery({
    queryKey: ["contador-atividade"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("activity_log").select("id, user_name, acao, detalhes, created_at")
        .order("created_at", { ascending: false }).order("id").limit(LIMITE);
      if (error) throw error;
      return data ?? [];
    },
  });
  const lista = atividade.data ?? [];

  return (
    <section aria-label="Atividade do contador" className="space-y-3 rounded-xl border border-border bg-card p-5 shadow-card">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-auto flex items-center gap-2 text-lg font-semibold text-primary"><History className="size-5 text-fiscal" /> Atividade do contador</h2>
        <Button variant="outline" size="sm" disabled={atividade.isFetching} onClick={() => atividade.refetch()}><RefreshCw className="size-4" /> Atualizar</Button>
      </div>
      <p className="text-sm text-muted-foreground">Entradas no painel, páginas abertas, documentos vistos ou baixados e alterações no checklist. Visível somente para administradores.</p>
      {atividade.isLoading && <p className="text-sm text-muted-foreground">Carregando…</p>}
      {atividade.isError && <p className="text-sm text-destructive">Não foi possível carregar a atividade do contador.</p>}
      {atividade.isSuccess && lista.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma atividade registrada.</p>}
      {lista.length > 0 && (
        <div className="max-h-96 overflow-auto rounded-lg border border-border">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-secondary text-xs uppercase text-muted-foreground">
              <tr><th className="p-2 text-left">Data e hora</th><th className="p-2 text-left">Quem</th><th className="p-2 text-left">O que fez</th></tr>
            </thead>
            <tbody>
              {lista.map(a => (
                <tr key={a.id} className="border-t border-border">
                  <td className="p-2 whitespace-nowrap">{new Date(a.created_at).toLocaleString("pt-BR")}</td>
                  <td className="p-2">{a.user_name ?? "—"}</td>
                  <td className="p-2"><span className="font-medium">{acaoLabel(a.acao)}</span>{a.detalhes ? <span className="text-muted-foreground"> — {a.detalhes}</span> : null}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {lista.length === LIMITE && <p className="text-xs text-muted-foreground">Mostrando os {LIMITE} registros mais recentes.</p>}
    </section>
  );
};
