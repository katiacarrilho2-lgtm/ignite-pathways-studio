import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import AdminAlunoEdit from "./AdminAlunoEdit";

vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ hasPermission: () => true, isSuperAdmin: true }) }));
vi.mock("@/hooks/useCommercialAccounts", () => ({ useCommercialAccounts: () => ({ activeAccountId: null }) }));
vi.mock("@/components/admin/AdminLayout", () => ({ RequirePermission: ({ children }: any) => children }));
vi.mock("@/components/admin/RepasseSection", () => ({ default: () => null }));
vi.mock("@/components/admin/StudentAnexos", () => ({ StudentAnexos: () => null }));
vi.mock("@/components/admin/StudentContractDialog", () => ({ StudentContractDialog: () => null }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      const result = { data: table === "profiles" ? { display_name: "Aluno de teste", username: "TESTE" } : table === "student_profiles" ? {} : [], error: null };
      const query: any = { then: (resolve: any) => Promise.resolve(result).then(resolve) };
      for (const method of ["select", "eq", "in", "order", "maybeSingle", "ilike"]) query[method] = () => query;
      return query;
    },
  },
}));

afterEach(cleanup);
describe("student record render order", () => {
  it.each(["/admin", "/polo"])("opens %s student record after loading without a hook-order crash", async (base) => {
    render(<MemoryRouter initialEntries={[`${base}/alunos/test-id`]}><Routes><Route path={`${base}/alunos/:userId`} element={<AdminAlunoEdit />} /></Routes></MemoryRouter>);
    expect(screen.getByText("Carregando…")).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: /^Aluno de teste$/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Salvar cadastro$/ })).toBeInTheDocument();
  });
});