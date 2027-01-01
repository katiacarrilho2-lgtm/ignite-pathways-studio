import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Folder, FolderOpen } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { folderLabel, type ContabilCategoria } from "@/lib/contabil";
import { ContabilDocFolder } from "./ContabilDocFolder";

export const useFolderCount = (categoria: ContabilCategoria) =>
  useQuery({
    queryKey: ["contabil-docs", "contagem", categoria],
    queryFn: async () => {
      const { count, error } = await supabase.from("internal_documents").select("id", { count: "exact", head: true }).eq("categoria", categoria);
      if (error) throw error;
      return count ?? 0;
    },
  });

const FolderCard = ({ categoria, active, onSelect }: { categoria: ContabilCategoria; active: boolean; onSelect: () => void }) => {
  const count = useFolderCount(categoria);
  const Icon = active ? FolderOpen : Folder;
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onSelect}
      className={`flex items-center gap-3 rounded-lg border p-4 text-left transition-colors focus:outline-none focus:ring-2 focus:ring-ring ${active ? "border-primary-glow bg-primary-glow/10" : "border-border bg-card hover:border-primary-glow/60"}`}
    >
      <span className="rounded-lg bg-primary-glow/10 p-2 text-primary-glow"><Icon className="size-5" /></span>
      <span>
        <span className="block font-semibold text-primary">{folderLabel(categoria)}</span>
        <span className="block text-xs text-muted-foreground">{count.isSuccess ? `${count.data} ${count.data === 1 ? "arquivo" : "arquivos"}` : "…"}</span>
      </span>
    </button>
  );
};

/** Cartões de pasta com contagem; a pasta aberta fica no endereço (?pasta=). */
export const ContabilFolderTabs = ({ folders }: { folders: ContabilCategoria[] }) => {
  const [params, setParams] = useSearchParams();
  const atual = folders.find(f => f === params.get("pasta")) ?? folders[0];
  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {folders.map(f => (
          <FolderCard key={f} categoria={f} active={f === atual} onSelect={() => setParams(prev => { const p = new URLSearchParams(prev); p.set("pasta", f); return p; })} />
        ))}
      </div>
      <ContabilDocFolder key={atual} categoria={atual} />
    </div>
  );
};
