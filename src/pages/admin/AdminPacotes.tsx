import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Plus, Pencil, Trash2, Power, Search, X } from "lucide-react";
import { toast } from "sonner";
import { RequirePermission } from "@/components/admin/AdminLayout";
import { centsToInput, formatCents, groupCoursesByCategory, parsePriceToCents, type PackageCourse } from "@/lib/coursePackages";

type PackageRow = {
  id: string; name: string; description: string | null; reference_price_cents: number | null; active: boolean;
  course_package_items: { course_id: string }[];
};
type FormState = { id?: string; name: string; description: string; price: string; courseIds: Set<string> };

const emptyForm = (): FormState => ({ name: "", description: "", price: "", courseIds: new Set() });

const AdminPacotesInner = () => {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<FormState | null>(null);
  const [search, setSearch] = useState("");
  const [toDelete, setToDelete] = useState<PackageRow | null>(null);

  const packages = useQuery({
    queryKey: ["course-packages", "all"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("course_packages")
        .select("id, name, description, reference_price_cents, active, course_package_items(course_id)")
        .order("name");
      if (error) throw error;
      return (data ?? []) as PackageRow[];
    },
  });

  const courses = useQuery({
    queryKey: ["course-packages", "courses"],
    queryFn: async () => {
      const { data, error } = await supabase.from("courses").select("id, title, category, published").order("title");
      if (error) throw error;
      return (data ?? []) as PackageCourse[];
    },
  });

  const groups = useMemo(() => groupCoursesByCategory(courses.data ?? [], search), [courses.data, search]);
  const selectedCourses = useMemo(
    () => (courses.data ?? []).filter(course => form?.courseIds.has(course.id)),
    [courses.data, form?.courseIds],
  );
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["course-packages"] });

  const save = useMutation({
    mutationFn: async (f: FormState) => {
      const name = f.name.trim();
      if (!name) throw new Error("Nome é obrigatório");
      const cents = parsePriceToCents(f.price);
      if (cents === undefined) throw new Error("Preço de referência inválido. Use um valor como 1.290,00");
      const payload = { name, description: f.description.trim() || null, reference_price_cents: cents };
      let packageId = f.id;
      if (packageId) {
        const { error } = await supabase.from("course_packages").update(payload).eq("id", packageId);
        if (error) throw error;
      } else {
        const { data, error } = await supabase.from("course_packages").insert(payload).select("id").single();
        if (error) throw error;
        packageId = data.id;
      }
      // Substitui os itens do pacote: remove os que saíram e grava os selecionados na ordem exibida.
      const ordered = (courses.data ?? []).filter(c => f.courseIds.has(c.id)).map(c => c.id);
      let removal = supabase.from("course_package_items").delete().eq("package_id", packageId);
      if (ordered.length) removal = removal.not("course_id", "in", `(${ordered.join(",")})`);
      const { error: delError } = await removal;
      if (delError) throw delError;
      if (ordered.length) {
        const { error: itemsError } = await supabase
          .from("course_package_items")
          .upsert(ordered.map((course_id, i) => ({ package_id: packageId, course_id, sort_order: (i + 1) * 10 })), { onConflict: "package_id,course_id" });
        if (itemsError) throw itemsError;
      }
    },
    onSuccess: () => { toast.success("Pacote salvo!"); setForm(null); setSearch(""); refresh(); },
    onError: (e: any) => { toast.error(e.message); refresh(); },
  });

  const toggle = useMutation({
    mutationFn: async (p: PackageRow) => {
      const { error } = await supabase.from("course_packages").update({ active: !p.active }).eq("id", p.id);
      if (error) throw error;
      return !p.active;
    },
    onSuccess: (active) => { toast.success(active ? "Pacote ativado" : "Pacote inativado"); refresh(); },
    onError: (e: any) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (p: PackageRow) => {
      const { error } = await supabase.from("course_packages").delete().eq("id", p.id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Pacote excluído"); setToDelete(null); refresh(); },
    onError: (e: any) => toast.error(e.message),
  });

  const openEdit = (p: PackageRow) => setForm({
    id: p.id, name: p.name, description: p.description ?? "", price: centsToInput(p.reference_price_cents),
    courseIds: new Set(p.course_package_items.map(i => i.course_id)),
  });

  const toggleCourse = (id: string) => setForm(f => {
    if (!f) return f;
    const next = new Set(f.courseIds);
    if (next.has(id)) next.delete(id); else next.add(id);
    return { ...f, courseIds: next };
  });

  return (
    <div className="p-8 space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-3xl font-bold text-primary">Pacotes de cursos</h1>
          <p className="text-muted-foreground">Monte pacotes e libere vários cursos de uma vez na ficha do aluno.</p>
        </div>
        <Button onClick={() => { setSearch(""); setForm(emptyForm()); }} variant="hero"><Plus className="size-4" /> Novo pacote</Button>
      </div>

      <div className="bg-card rounded-xl border border-border overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-secondary/60">
            <tr>
              <th className="text-left p-3">Nome</th>
              <th className="text-left p-3">Cursos</th>
              <th className="text-left p-3">Preço de referência</th>
              <th className="text-left p-3">Status</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {packages.data?.map(p => (
              <tr key={p.id} className="border-t border-border hover:bg-secondary/30">
                <td className="p-3">
                  <div className="font-medium text-primary">{p.name}</div>
                  {p.description && <div className="text-xs text-muted-foreground line-clamp-1">{p.description}</div>}
                </td>
                <td className="p-3 text-muted-foreground">{p.course_package_items.length}</td>
                <td className="p-3 text-muted-foreground">{formatCents(p.reference_price_cents)}</td>
                <td className="p-3">
                  <span className={`px-2 py-1 rounded text-xs ${p.active ? "bg-green-100 text-green-800" : "bg-muted text-muted-foreground"}`}>
                    {p.active ? "Ativo" : "Inativo"}
                  </span>
                </td>
                <td className="p-3 text-right whitespace-nowrap">
                  <Button size="sm" variant="ghost" aria-label={`Editar ${p.name}`} onClick={() => openEdit(p)}><Pencil className="size-4" /></Button>
                  <Button size="sm" variant="ghost" aria-label={`${p.active ? "Inativar" : "Ativar"} ${p.name}`} title={p.active ? "Inativar" : "Ativar"} disabled={toggle.isPending} onClick={() => toggle.mutate(p)}><Power className="size-4" /></Button>
                  <Button size="sm" variant="ghost" aria-label={`Excluir ${p.name}`} className="text-destructive" onClick={() => setToDelete(p)}><Trash2 className="size-4" /></Button>
                </td>
              </tr>
            ))}
            {packages.isLoading && <tr><td colSpan={5} className="p-8 text-center text-muted-foreground">Carregando…</td></tr>}
            {packages.isError && <tr><td colSpan={5} className="p-8 text-center text-destructive">Não foi possível carregar os pacotes.</td></tr>}
            {packages.data?.length === 0 && <tr><td colSpan={5} className="p-8 text-center text-muted-foreground">Nenhum pacote cadastrado.</td></tr>}
          </tbody>
        </table>
      </div>

      <Dialog open={!!form} onOpenChange={(v) => { if (!v) setForm(null); }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{form?.id ? "Editar pacote" : "Novo pacote"}</DialogTitle></DialogHeader>
          {form && (
            <div className="space-y-4">
              <div>
                <Label htmlFor="pkg-name">Nome *</Label>
                <Input id="pkg-name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
              </div>
              <div>
                <Label htmlFor="pkg-desc">Descrição</Label>
                <Textarea id="pkg-desc" rows={2} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
              </div>
              <div>
                <Label htmlFor="pkg-price">Preço de referência (R$) — opcional</Label>
                <Input id="pkg-price" inputMode="decimal" placeholder="ex: 1.290,00" value={form.price} onChange={e => setForm({ ...form, price: e.target.value })} />
              </div>
              <section aria-label="Cursos selecionados" className="sticky top-0 z-20 space-y-3 rounded-lg border border-border bg-background p-3 shadow-sm">
                <h3 className="text-sm font-medium">Cursos selecionados ({form.courseIds.size})</h3>
                {selectedCourses.length > 0 ? (
                  <div className="flex max-h-32 flex-wrap gap-2 overflow-y-auto pr-1">
                    {selectedCourses.map(course => (
                      <span key={course.id} className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-border bg-secondary py-1 pl-3 pr-1.5 text-xs text-secondary-foreground">
                        <span className="truncate">{course.title}</span>
                        <button
                          type="button"
                          aria-label={`Remover ${course.title}`}
                          title={`Remover ${course.title}`}
                          onClick={() => toggleCourse(course.id)}
                          className="rounded-full p-0.5 hover:bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                        >
                          <X className="size-3.5" />
                        </button>
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">Nenhum curso selecionado.</p>
                )}
              </section>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="pkg-search">Cursos do pacote</Label>
                  <span className="text-xs text-muted-foreground">{form.courseIds.size} selecionado(s)</span>
                </div>
                <div className="relative">
                  <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input id="pkg-search" className="pl-9" placeholder="Buscar curso ou categoria" value={search} onChange={e => setSearch(e.target.value)} />
                </div>
                <div className="border border-border rounded-lg max-h-72 overflow-y-auto divide-y divide-border">
                  {courses.isLoading && <p className="p-4 text-sm text-muted-foreground">Carregando cursos…</p>}
                  {courses.isError && <p className="p-4 text-sm text-destructive">Não foi possível carregar os cursos.</p>}
                  {courses.data && groups.length === 0 && <p className="p-4 text-sm text-muted-foreground">Nenhum curso encontrado.</p>}
                  {groups.map(g => (
                    <div key={g.category}>
                      <div className="px-3 py-1.5 bg-secondary/60 text-xs font-semibold uppercase tracking-wide text-muted-foreground sticky top-0">{g.category}</div>
                      {g.courses.map(c => (
                        <label key={c.id} className="flex items-center gap-3 px-3 py-2 text-sm cursor-pointer hover:bg-secondary/30">
                          <Checkbox checked={form.courseIds.has(c.id)} onCheckedChange={() => toggleCourse(c.id)} />
                          <span className="flex-1">{c.title}</span>
                          {!c.published && <span className="px-2 py-0.5 rounded text-[11px] bg-amber-100 text-amber-800">não publicado</span>}
                        </label>
                      ))}
                    </div>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">Mudar os cursos vale só para as próximas liberações; matrículas já criadas não são alteradas.</p>
              </div>
              <Button onClick={() => save.mutate(form)} variant="hero" className="w-full" disabled={save.isPending}>
                {save.isPending ? "Salvando..." : "Salvar pacote"}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!toDelete} onOpenChange={(v) => { if (!v) setToDelete(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir o pacote "{toDelete?.name}"?</AlertDialogTitle>
            <AlertDialogDescription>
              O pacote e o histórico de liberações dele serão removidos. As matrículas já liberadas aos alunos continuam valendo.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction disabled={remove.isPending} onClick={(e) => { e.preventDefault(); if (toDelete) remove.mutate(toDelete); }}>
              {remove.isPending ? "Excluindo…" : "Excluir pacote"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

const AdminPacotes = () => <RequirePermission perm="manage_courses"><AdminPacotesInner /></RequirePermission>;
export default AdminPacotes;
