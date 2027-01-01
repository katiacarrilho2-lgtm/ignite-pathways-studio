import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, AlertTriangle, ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { dataBr, isoDate, validadeStatus } from "@/lib/contabil";

/** Cabeçalho padrão das subpáginas da Central Financeira, Fiscal e Contábil. */
export const ContabilShell = ({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) => (
  <div className="p-4 md:p-6 space-y-5">
    <div>
      <Link to="/admin/contabil" className="inline-flex items-center gap-1 text-sm text-primary-glow hover:underline">
        <ArrowLeft className="size-4" /> Central Financeira, Fiscal e Contábil
      </Link>
      <h1 className="mt-2 text-2xl font-bold text-primary">{title}</h1>
      <p className="text-sm text-muted-foreground">{subtitle}</p>
    </div>
    {children}
  </div>
);

/** Certidões vencidas ou que vencem em até 30 dias. */
export const useCertidoesAlerta = () =>
  useQuery({
    queryKey: ["contabil-docs", "alertas-certidoes"],
    queryFn: async () => {
      const limite = new Date();
      limite.setDate(limite.getDate() + 30);
      const { data, error } = await supabase
        .from("internal_documents")
        .select("id, nome, validade")
        .eq("categoria", "certidoes")
        .not("validade", "is", null)
        .lte("validade", isoDate(limite))
        .order("validade")
        .order("id")
        .limit(100);
      if (error) throw error;
      return data ?? [];
    },
  });

export const CertidoesAlertas = () => {
  const alertas = useCertidoesAlerta();
  const hoje = new Date();
  if (alertas.isLoading) return <div className="rounded-lg border border-border bg-card p-4 text-sm text-muted-foreground">Conferindo certidões…</div>;
  if (alertas.isError) return <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">Não foi possível conferir as certidões.</div>;
  const lista = alertas.data ?? [];
  if (lista.length === 0) return (
    <div className="flex items-center gap-3 rounded-lg border border-fiscal/30 bg-fiscal/10 p-4">
      <ShieldCheck className="size-5 text-fiscal" />
      <p className="text-sm font-medium text-fiscal">Certidões em dia</p>
    </div>
  );
  return (
    <div role="alert" className="rounded-lg border border-gold/50 bg-gold/10 p-4">
      <p className="flex items-center gap-2 text-sm font-semibold text-foreground"><AlertTriangle className="size-5 text-gold" /> Certidões que precisam de atenção</p>
      <ul className="mt-2 space-y-1 text-sm">
        {lista.map(c => {
          const vencida = validadeStatus(c.validade, hoje) === "vencida";
          return (
            <li key={c.id} className="flex flex-wrap items-center gap-x-2">
              <span className="font-medium">{c.nome}</span>
              <span className={vencida ? "text-destructive font-medium" : "text-muted-foreground"}>
                {vencida ? "venceu em" : "vence em"} {dataBr(c.validade)}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
};
