import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Package } from "lucide-react";
import { toast } from "sonner";
import { grantMessage } from "@/lib/coursePackages";

type Props = { userId: string; open: boolean; onOpenChange: (open: boolean) => void; onGranted: () => void };

export function GrantPackageDialog({ userId, open, onOpenChange, onGranted }: Props) {
  const [selected, setSelected] = useState<string>("");

  const packages = useQuery({
    queryKey: ["course-packages", "active"],
    enabled: open,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("course_packages")
        .select("id, name, course_package_items(course_id)")
        .eq("active", true)
        .order("name");
      if (error) throw error;
      return (data ?? []).map((p: any) => ({ id: p.id as string, name: p.name as string, count: (p.course_package_items ?? []).length as number }));
    },
  });

  const grant = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc("pacote_liberar", { _package_id: selected, _user_id: userId });
      if (error) throw error;
      return data as { created: number; already: number };
    },
    onSuccess: (result) => {
      toast.success(grantMessage(result?.created ?? 0, result?.already ?? 0));
      setSelected("");
      onOpenChange(false);
      onGranted();
    },
    onError: (e: any) => toast.error(e.message ?? "Não foi possível liberar o pacote."),
  });

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) setSelected(""); onOpenChange(v); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Liberar pacote</DialogTitle>
          <DialogDescription>Escolha um pacote ativo. Cursos em que o aluno já está matriculado são mantidos, sem duplicar.</DialogDescription>
        </DialogHeader>
        <div className="space-y-2 max-h-[50vh] overflow-y-auto">
          {packages.isLoading && <p className="text-sm text-muted-foreground">Carregando pacotes…</p>}
          {packages.isError && <p className="text-sm text-destructive">Não foi possível carregar os pacotes.</p>}
          {packages.data?.length === 0 && <p className="text-sm text-muted-foreground">Nenhum pacote ativo. Cadastre em Pacotes, no menu do painel.</p>}
          {packages.data?.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={selected === p.id}
              onClick={() => setSelected(p.id)}
              className={`w-full flex items-center gap-3 rounded-lg border p-3 text-left transition-colors ${selected === p.id ? "border-primary bg-primary/5" : "border-border hover:bg-secondary/40"}`}
            >
              <Package className="size-4 text-primary shrink-0" />
              <span className="flex-1 font-medium">{p.name}</span>
              <span className="text-xs text-muted-foreground">{p.count} {p.count === 1 ? "curso" : "cursos"}</span>
            </button>
          ))}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button variant="hero" disabled={!selected || grant.isPending} onClick={() => grant.mutate()}>
            {grant.isPending ? "Liberando…" : "Confirmar liberação"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
