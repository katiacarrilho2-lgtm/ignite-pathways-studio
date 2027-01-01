import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Download, Eye, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { logAudit } from "@/lib/audit";
import { registrarAtividadeContador } from "@/lib/contador";
import { dataBr, folderLabel, validadeStatus, VALIDADE_LABEL, type ContabilCategoria, type ValidadeStatus } from "@/lib/contabil";

type Doc = { id: string; nome: string; file_path: string; size_bytes: number | null; descricao: string | null; validade: string | null; created_at: string };
type FormState = { nome: string; validade: string; descricao: string; file: File | null };

const emptyForm = (): FormState => ({ nome: "", validade: "", descricao: "", file: null });
const kb = (n: number | null) => (!n ? "—" : n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const SELO: Record<ValidadeStatus, string> = {
  vencida: "bg-destructive/10 text-destructive border-destructive/30",
  vencendo: "bg-gold/15 text-gold-foreground border-gold/50",
  valida: "bg-fiscal/10 text-fiscal border-fiscal/30",
};

/** Lista de documentos de uma pasta contábil: busca, envio, abrir/baixar e exclusão com confirmação. */
export const ContabilDocFolder = ({ categoria, validadeDestaque = false }: { categoria: ContabilCategoria; validadeDestaque?: boolean }) => {
  // Contador: só abre e baixa — não envia nem exclui (o banco de dados aplica a mesma regra).
  const { user, isContador } = useAuth();
  const queryClient = useQueryClient();
  const titulo = folderLabel(categoria);
  const [busca, setBusca] = useState("");
  const [form, setForm] = useState<FormState | null>(null);
  const [toDelete, setToDelete] = useState<Doc | null>(null);
  const hoje = new Date();

  const docs = useQuery({
    queryKey: ["contabil-docs", "lista", categoria, busca],
    queryFn: async () => {
      let q = supabase
        .from("internal_documents")
        .select("id, nome, file_path, size_bytes, descricao, validade, created_at")
        .eq("categoria", categoria);
      const termo = busca.trim().replace(/[%_\\]/g, "\\$&");
      if (termo) q = q.ilike("nome", `%${termo}%`);
      const { data, error } = await q.order("created_at", { ascending: false }).order("id").limit(200);
      if (error) throw error;
      return (data ?? []) as Doc[];
    },
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["contabil-docs"] });

  const enviar = useMutation({
    mutationFn: async (f: FormState) => {
      if (!f.file) throw new Error("Selecione o arquivo");
      const nome = f.nome.trim() || f.file.name;
      const path = `${user?.id}/${Date.now()}-${f.file.name.replace(/[^\w.\-]/g, "_")}`;
      const up = await supabase.storage.from("internal-docs").upload(path, f.file, { upsert: false });
      if (up.error) throw up.error;
      const { error } = await supabase.from("internal_documents").insert({
        nome, categoria, file_path: path, mime: f.file.type || null, size_bytes: f.file.size,
        descricao: f.descricao.trim() || null, validade: f.validade || null, restrito: false, created_by: user?.id ?? null,
      });
      if (error) {
        await supabase.storage.from("internal-docs").remove([path]);
        throw error;
      }
      logAudit("Contábil", "enviou documento", `${titulo}: ${nome}`);
    },
    onSuccess: () => { toast.success("Documento adicionado"); setForm(null); refresh(); },
    onError: (e: any) => toast.error(e?.message ?? "Não foi possível enviar o documento"),
  });

  const excluir = useMutation({
    mutationFn: async (d: Doc) => {
      // O arquivo sai primeiro: o armazenamento só permite remover arquivos ainda registrados.
      await supabase.storage.from("internal-docs").remove([d.file_path]);
      const { error } = await supabase.from("internal_documents").delete().eq("id", d.id);
      if (error) throw error;
      logAudit("Contábil", "excluiu documento", `${titulo}: ${d.nome}`, d.id);
    },
    onSuccess: () => { toast.success("Documento excluído"); setToDelete(null); refresh(); },
    onError: (e: any) => toast.error(e?.message ?? "Não foi possível excluir"),
  });

  const abrir = async (d: Doc, baixar = false) => {
    const { data, error } = await supabase.storage.from("internal-docs").createSignedUrl(d.file_path, 300, baixar ? { download: true } : undefined);
    if (error || !data) return toast.error("Não foi possível abrir o arquivo");
    if (isContador) registrarAtividadeContador(baixar ? "documento_baixado" : "documento_visualizado", `${titulo}: ${d.nome}`);
    else logAudit("Contábil", baixar ? "baixou documento" : "abriu documento", `${titulo}: ${d.nome}`, d.id);
    window.open(data.signedUrl, "_blank", "noopener");
  };

  const lista = docs.data ?? [];

  return (
    <section aria-label={titulo} className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-auto text-lg font-semibold text-primary">{titulo}</h2>
        <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input aria-label={`Buscar em ${titulo}`} className="pl-9" placeholder="Buscar por nome…" value={busca} onChange={e => setBusca(e.target.value)} />
        </div>
        {!isContador && <Button onClick={() => setForm(emptyForm())}><Plus className="size-4" /> Adicionar documento</Button>}
      </div>

      <div className="overflow-x-auto rounded-lg border border-border bg-card">
        <table className="w-full text-sm">
          <thead className="bg-secondary/50 text-xs uppercase text-muted-foreground">
            <tr>
              <th className="p-2 text-left">Nome</th>
              <th className="p-2 text-left">Validade</th>
              <th className="p-2 text-left">Tamanho</th>
              <th className="p-2 text-left">Enviado</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {lista.map(d => {
              const status = validadeStatus(d.validade, hoje);
              return (
                <tr key={d.id} className="border-t border-border">
                  <td className="p-2">
                    <p className="font-medium">{d.nome}</p>
                    {d.descricao && <p className="text-xs text-muted-foreground">{d.descricao}</p>}
                  </td>
                  <td className="p-2 whitespace-nowrap">
                    {d.validade ? (
                      <span className="inline-flex flex-wrap items-center gap-2">
                        {dataBr(d.validade)}
                        {status && <span className={`rounded-full border px-2 py-0.5 text-xs font-medium ${SELO[status]}`}>{VALIDADE_LABEL[status]}</span>}
                      </span>
                    ) : "—"}
                  </td>
                  <td className="p-2">{kb(d.size_bytes)}</td>
                  <td className="p-2">{new Date(d.created_at).toLocaleDateString("pt-BR")}</td>
                  <td className="p-2 text-right whitespace-nowrap">
                    <Button variant="ghost" size="icon" aria-label={`Abrir ${d.nome}`} title="Visualizar" onClick={() => abrir(d)}><Eye className="size-4" /></Button>
                    <Button variant="ghost" size="icon" aria-label={`Baixar ${d.nome}`} title="Baixar" onClick={() => abrir(d, true)}><Download className="size-4" /></Button>
                    {!isContador && <Button variant="ghost" size="icon" aria-label={`Excluir ${d.nome}`} title="Excluir" onClick={() => setToDelete(d)}><Trash2 className="size-4" /></Button>}
                  </td>
                </tr>
              );
            })}
            {docs.isLoading && <tr><td colSpan={5} className="p-6 text-center text-muted-foreground">Carregando…</td></tr>}
            {docs.isError && <tr><td colSpan={5} className="p-6 text-center text-destructive">Não foi possível carregar os documentos.</td></tr>}
            {docs.isSuccess && lista.length === 0 && (
              <tr><td colSpan={5} className="p-6 text-center text-muted-foreground">{busca.trim() ? "Nenhum documento encontrado." : "Nenhum documento nesta pasta."}</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <Dialog open={!!form} onOpenChange={o => { if (!o) setForm(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Adicionar documento — {titulo}</DialogTitle></DialogHeader>
          {form && (
            <div className="space-y-3">
              <div><Label htmlFor="ctb-file">Arquivo</Label><Input id="ctb-file" type="file" onChange={e => setForm({ ...form, file: e.target.files?.[0] ?? null })} /></div>
              <div><Label htmlFor="ctb-nome">Nome</Label><Input id="ctb-nome" value={form.nome} placeholder={form.file?.name ?? "Nome do documento"} onChange={e => setForm({ ...form, nome: e.target.value })} /></div>
              <div className={validadeDestaque ? "rounded-lg border border-gold/50 bg-gold/10 p-3" : ""}>
                <Label htmlFor="ctb-validade">Data de validade {validadeDestaque ? "da certidão" : "(opcional)"}</Label>
                <Input id="ctb-validade" type="date" value={form.validade} onChange={e => setForm({ ...form, validade: e.target.value })} />
                {validadeDestaque && <p className="mt-1 text-xs text-muted-foreground">Usada nos alertas de vencimento.</p>}
              </div>
              <div><Label htmlFor="ctb-desc">Descrição</Label><Textarea id="ctb-desc" rows={2} value={form.descricao} onChange={e => setForm({ ...form, descricao: e.target.value })} /></div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setForm(null)}>Cancelar</Button>
            <Button disabled={enviar.isPending} onClick={() => form && enviar.mutate(form)}>{enviar.isPending ? "Enviando…" : "Salvar documento"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!toDelete} onOpenChange={o => { if (!o) setToDelete(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir documento?</AlertDialogTitle>
            <AlertDialogDescription>"{toDelete?.nome}" será removido da pasta {titulo}. Esta ação não pode ser desfeita.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction disabled={excluir.isPending} onClick={e => { e.preventDefault(); if (toDelete) excluir.mutate(toDelete); }}>Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
};
