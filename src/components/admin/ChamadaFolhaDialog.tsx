import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Printer, X } from "lucide-react";
import { toast } from "sonner";
import logoUrl from "@/assets/multplick-logo.png";
import { dataBr, montarLinhasChamada, type FolhaLinha } from "@/lib/chamadaFolha";

type Props = { turmaId: string | null; open: boolean; onOpenChange: (open: boolean) => void; defaultDate?: string; defaultProfessor?: string };
type Folha = { turma: string; data: string; horario: string; local: string; professor: string; linhas: FolhaLinha[] };

const PRINT_CSS = `
@page { size: A4 portrait; margin: 12mm; }
.chamada-folha { font-family: Arial, Helvetica, sans-serif; color: #111; background: #fff; }
.chamada-folha table { width: 100%; border-collapse: collapse; }
.chamada-folha th, .chamada-folha td { border: 1px solid #555; padding: 0 6px; height: 8.5mm; font-size: 10pt; text-align: left; }
.chamada-folha th { background: #10233F; color: #fff; font-size: 9pt; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.chamada-folha thead { display: table-header-group; }
.chamada-folha tr { break-inside: avoid; }
.chamada-folha .rodape { break-inside: avoid; }
@media print {
  body > *:not(.chamada-print-root) { display: none !important; }
  .chamada-print-root { position: static !important; overflow: visible !important; background: #fff !important; padding: 0 !important; }
  .chamada-print-root .no-print { display: none !important; }
  .chamada-folha { box-shadow: none !important; margin: 0 !important; padding: 0 !important; width: auto !important; min-height: 0 !important; }
}
`;

const Campo = ({ rotulo, valor }: { rotulo: string; valor: string }) => (
  <div style={{ display: "flex", gap: 6, alignItems: "baseline", fontSize: "10.5pt" }}>
    <strong>{rotulo}</strong>
    <span style={{ flex: 1, borderBottom: valor ? "none" : "1px solid #555", minHeight: "1.2em" }}>{valor}</span>
  </div>
);

export function ChamadaFolhaDialog({ turmaId, open, onOpenChange, defaultDate, defaultProfessor }: Props) {
  const [turma, setTurma] = useState("");
  const [data, setData] = useState("");
  const [horario, setHorario] = useState("");
  const [local, setLocal] = useState("");
  const [professor, setProfessor] = useState("");
  const [gerando, setGerando] = useState(false);
  const [folha, setFolha] = useState<Folha | null>(null);

  const info = useQuery({
    queryKey: ["chamada-folha", "turma", turmaId],
    enabled: open && !!turmaId,
    queryFn: async () => {
      const { data: t, error } = await supabase.from("turmas").select("id, nome, data_inicio, capacidade, courses(title)").eq("id", turmaId!).maybeSingle();
      if (error) throw error;
      if (!t) throw new Error("Turma não encontrada");
      return t as any as { id: string; nome: string; data_inicio: string | null; capacidade: number; courses: { title: string } | null };
    },
  });

  // Preenche os campos sempre que a tela de preparação abre para uma turma.
  useEffect(() => {
    if (!open || !info.data) return;
    const t = info.data;
    setTurma([t.nome, t.courses?.title].filter(Boolean).join(" — "));
    setData(defaultDate || (t.data_inicio ? t.data_inicio.slice(0, 10) : ""));
    setProfessor(defaultProfessor ?? "");
    setHorario(""); setLocal("");
  }, [open, info.data, defaultDate, defaultProfessor]);

  const gerar = async () => {
    if (!turmaId || !info.data) return;
    setGerando(true);
    try {
      const { data: vinculos, error } = await supabase.from("turma_alunos").select("user_id").eq("turma_id", turmaId);
      if (error) throw error;
      const ids = (vinculos ?? []).map((v: any) => v.user_id as string);
      let alunos: { nome: string; rg: string }[] = [];
      if (ids.length) {
        const [sp, pr] = await Promise.all([
          supabase.from("student_profiles").select("user_id, full_name, rg").in("user_id", ids),
          supabase.from("profiles").select("user_id, display_name").in("user_id", ids),
        ]);
        if (pr.error) throw pr.error;
        alunos = ids.map((id) => {
          const s = (sp.data ?? []).find((x: any) => x.user_id === id) as any;
          const p = (pr.data ?? []).find((x: any) => x.user_id === id) as any;
          return { nome: (s?.full_name || "").trim() || (p?.display_name || "").trim() || "Aluno sem nome cadastrado", rg: (s?.rg || "").trim() };
        });
      }
      setFolha({ turma: turma.trim(), data: dataBr(data), horario: horario.trim(), local: local.trim(), professor: professor.trim(), linhas: montarLinhasChamada(alunos, info.data.capacidade) });
      onOpenChange(false);
    } catch (e: any) {
      toast.error(e.message ?? "Não foi possível gerar a folha.");
    } finally {
      setGerando(false);
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Baixar lista de chamada</DialogTitle>
            <DialogDescription>Confira os dados da folha. Eles servem só para a impressão e não alteram a turma nem a chamada digital.</DialogDescription>
          </DialogHeader>
          {info.isLoading && <p className="text-sm text-muted-foreground">Carregando turma…</p>}
          {info.isError && <p className="text-sm text-destructive">Não foi possível carregar a turma.</p>}
          {info.data && (
            <div className="space-y-3">
              <div><Label htmlFor="folha-turma">Turma</Label><Input id="folha-turma" value={turma} onChange={e => setTurma(e.target.value)} /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><Label htmlFor="folha-data">Data</Label><Input id="folha-data" type="date" value={data} onChange={e => setData(e.target.value)} /></div>
                <div><Label htmlFor="folha-horario">Horário</Label><Input id="folha-horario" value={horario} onChange={e => setHorario(e.target.value)} placeholder="ex.: 8h às 18h" /></div>
              </div>
              <div><Label htmlFor="folha-local">Local</Label><Input id="folha-local" value={local} onChange={e => setLocal(e.target.value)} /></div>
              <div><Label htmlFor="folha-professor">Professor(a)</Label><Input id="folha-professor" value={professor} onChange={e => setProfessor(e.target.value)} /></div>
              <p className="text-xs text-muted-foreground">Campos em branco saem como linha para preencher à mão.</p>
              <Button variant="hero" className="w-full" onClick={gerar} disabled={gerando}>{gerando ? "Gerando…" : "Gerar folha"}</Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {folha && createPortal(
        <div className="chamada-print-root fixed inset-0 z-[100] overflow-auto bg-slate-200 p-4">
          <style>{PRINT_CSS}</style>
          <div className="no-print sticky top-0 z-10 mx-auto mb-4 flex max-w-[210mm] flex-wrap items-center justify-between gap-2 rounded-lg bg-card p-3 shadow">
            <span className="text-sm text-muted-foreground">Na janela de impressão, escolha "Salvar como PDF" para baixar.</span>
            <div className="flex gap-2">
              <Button variant="hero" onClick={() => window.print()}><Printer className="size-4" /> Imprimir / Salvar em PDF</Button>
              <Button variant="outline" onClick={() => setFolha(null)}><X className="size-4" /> Fechar</Button>
            </div>
          </div>
          <div className="chamada-folha mx-auto shadow-lg" style={{ width: "210mm", maxWidth: "100%", minHeight: "297mm", padding: "12mm" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", borderBottom: "3px solid #10233F", paddingBottom: 8 }}>
              <img src={logoUrl} alt="Multplick" style={{ height: "18mm", width: "auto" }} />
              <h1 style={{ fontSize: "20pt", fontWeight: 800, color: "#10233F", margin: 0 }}>LISTA DE CHAMADA</h1>
            </div>
            <div style={{ height: 2, background: "#C88D19", marginBottom: 12, WebkitPrintColorAdjust: "exact", printColorAdjust: "exact" } as React.CSSProperties} />
            <div style={{ display: "grid", gap: 7, marginBottom: 12 }}>
              <Campo rotulo="Turma:" valor={folha.turma} />
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                <Campo rotulo="Data:" valor={folha.data} />
                <Campo rotulo="Horário:" valor={folha.horario} />
              </div>
              <Campo rotulo="Local:" valor={folha.local} />
              <Campo rotulo="Professor(a):" valor={folha.professor} />
            </div>
            <table>
              <thead>
                <tr><th style={{ width: "9%" }}>Nº</th><th style={{ width: "43%" }}>NOME DO ALUNO(A)</th><th style={{ width: "18%" }}>RG</th><th>ASSINATURA</th></tr>
              </thead>
              <tbody>
                {folha.linhas.map(l => (
                  <tr key={l.numero}><td>{l.numero}</td><td>{l.nome}</td><td>{l.rg}</td><td></td></tr>
                ))}
              </tbody>
            </table>
            <div className="rodape" style={{ marginTop: 14 }}>
              <strong style={{ fontSize: "10.5pt" }}>Observações:</strong>
              {[0, 1, 2].map(i => <div key={i} style={{ borderBottom: "1px solid #555", height: "8mm" }} />)}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 32, marginTop: "18mm", fontSize: "9pt", textAlign: "center" }}>
                <div style={{ borderTop: "1px solid #111", paddingTop: 4 }}>Professor(a) — Assinatura</div>
                <div style={{ borderTop: "1px solid #111", paddingTop: 4 }}>Coordenação Pedagógica — Multplick Formação Profissional</div>
              </div>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
