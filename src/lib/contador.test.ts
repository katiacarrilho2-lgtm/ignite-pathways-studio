import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { contadorPagina, contadorPodeAbrir } from "./contador";

describe("acesso do contador", () => {
  it("abre somente a Central Contábil e o Financeiro", () => {
    ["/admin/contabil", "/admin/contabil/", "/admin/contabil/central", "/admin/contabil/notas-fiscais", "/admin/financeiro"]
      .forEach(p => expect(contadorPodeAbrir(p)).toBe(true));
  });
  it("bloqueia alunos, CRM, cursos, turmas, Connect, marketing, repasses e configurações", () => {
    ["/admin", "/admin/alunos", "/admin/alunos/abc", "/admin/crm", "/admin/cursos", "/admin/turmas", "/admin/connect", "/admin/marketing",
      "/admin/financeiro/repasses", "/admin/corporativo/configuracoes", "/admin/usuarios", "/admin/contabilidade", "/admin/meu-afiliado", "/admin/relatorios/pagamentos"]
      .forEach(p => expect(contadorPodeAbrir(p)).toBe(false));
  });
  it("descreve a página aberta para o registro de atividades", () => {
    expect(contadorPagina("/admin/contabil/central")).toBe("Checklist de fechamento");
    expect(contadorPagina("/admin/financeiro/")).toBe("Financeiro");
  });
});
