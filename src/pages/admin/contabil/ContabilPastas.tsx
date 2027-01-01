import { RequirePermission } from "@/components/admin/AdminLayout";
import { ContabilShell } from "@/components/admin/contabil/ContabilShell";
import { ContabilFolderTabs } from "@/components/admin/contabil/ContabilFolderTabs";
import type { ContabilCategoria } from "@/lib/contabil";

const GRUPOS: Record<"notas" | "documentos", { title: string; subtitle: string; folders: ContabilCategoria[] }> = {
  notas: { title: "Notas fiscais", subtitle: "Notas emitidas e recebidas", folders: ["nf_emitidas", "nf_recebidas"] },
  documentos: { title: "Outros documentos da empresa", subtitle: "Contrato social, contratos e demais arquivos", folders: ["contrato_social", "contabil_contratos", "contabil_outros"] },
};

const ContabilPastas = ({ grupo }: { grupo: "notas" | "documentos" }) => {
  const g = GRUPOS[grupo];
  return (
    <RequirePermission perm="manage_courses">
      <ContabilShell title={g.title} subtitle={g.subtitle}>
        <ContabilFolderTabs folders={g.folders} />
      </ContabilShell>
    </RequirePermission>
  );
};
export default ContabilPastas;
