import { Construction } from "lucide-react";
import { RequirePermission } from "@/components/admin/AdminLayout";
import { ContabilShell } from "@/components/admin/contabil/ContabilShell";

const ContabilViabilidade = () => (
  <RequirePermission perm="manage_courses">
    <ContabilShell title="Viabilidade de turmas" subtitle="Custos, margem e ponto de equilíbrio">
      <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border bg-card p-10 text-center">
        <Construction className="size-10 text-fiscal" />
        <p className="text-lg font-semibold text-primary">Em construção — próxima fase: Simulador de Viabilidade</p>
      </div>
    </ContabilShell>
  </RequirePermission>
);
export default ContabilViabilidade;
