import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { fmtBRL } from "@/lib/crm";
import { centsToInput, loadRepasses, netCents, parseRepasse, saveRepasse, type RepasseKind } from "@/lib/repasse";

/**
 * Repasse à faculdade parceira + valor líquido de uma venda.
 * Somente para telas do painel administrativo — nunca usar na área do aluno.
 */
export default function RepasseInline({ kind, id, paidCents, paidLabel = "Valor pago", onSaved }: {
  kind: RepasseKind; id: string; paidCents: number | null | undefined; paidLabel?: string; onSaved?: () => void;
}) {
  const qc = useQueryClient();
  const key = ["venda-repasse", kind, id];
  const { data: saved, isLoading, isError } = useQuery({ queryKey: key, queryFn: async () => (await loadRepasses(kind, [id]))[id] ?? 0 });
  const [value, setValue] = useState("");
  useEffect(() => { if (saved !== undefined) setValue(centsToInput(saved)); }, [saved, id]);

  const parsed = parseRepasse(value, paidCents);
  const mutation = useMutation({
    mutationFn: async () => {
      if (parsed.ok === false) throw new Error(parsed.error);
      await saveRepasse(kind, id, parsed.cents);
      return parsed.cents ?? 0;
    },
    onSuccess: (cents) => { qc.setQueryData(key, cents); toast.success(cents ? "Repasse salvo" : "Venda sem repasse"); onSaved?.(); },
    onError: (e: Error) => toast.error(e.message),
  });

  const inputId = `repasse-${kind}-${id}`;
  const dirty = value.trim() !== centsToInput(saved);
  return (
    <div className="border border-border rounded-lg p-3 bg-secondary/30 space-y-2" data-testid="repasse-inline">
      <div className="flex flex-wrap items-end gap-2">
        <div className="flex-1 min-w-40">
          <Label htmlFor={inputId} className="text-xs text-muted-foreground">Repasse à faculdade parceira (R$) — opcional</Label>
          <Input id={inputId} className="h-8 text-sm" inputMode="decimal" placeholder="Sem repasse" value={value}
            disabled={isLoading || isError} onChange={e => setValue(e.target.value)} />
        </div>
        <Button size="sm" variant="outline" disabled={!dirty || mutation.isPending || isLoading || isError} onClick={() => mutation.mutate()}>
          {mutation.isPending ? "Salvando..." : "Salvar repasse"}
        </Button>
      </div>
      {isError && <p className="text-xs text-destructive">Não foi possível carregar o repasse desta venda.</p>}
      {parsed.ok === false && <p className="text-xs text-destructive">{parsed.error}</p>}
      <p className="text-xs text-muted-foreground">
        {paidLabel}: <span className="font-medium text-foreground">{fmtBRL(paidCents ?? 0)}</span>
        {" · "}Valor líquido: <span className="font-semibold text-emerald-700">{fmtBRL(netCents(paidCents, parsed.ok ? parsed.cents : saved))}</span>
        <span className="block">Visível só no painel administrativo. O aluno não vê repasse nem valor líquido.</span>
      </p>
    </div>
  );
}
