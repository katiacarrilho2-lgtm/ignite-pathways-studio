import { RequirePermission } from "@/components/admin/AdminLayout";
import { CertidoesAlertas, ContabilShell } from "@/components/admin/contabil/ContabilShell";
import { ContabilDocFolder } from "@/components/admin/contabil/ContabilDocFolder";

const ContabilRegularidade = () => (
  <RequirePermission perm="manage_courses">
    <ContabilShell title="Regularidade fiscal" subtitle="Certidões, pendências e vencimentos">
      <CertidoesAlertas />
      <ContabilDocFolder categoria="certidoes" validadeDestaque />
    </ContabilShell>
  </RequirePermission>
);
export default ContabilRegularidade;
