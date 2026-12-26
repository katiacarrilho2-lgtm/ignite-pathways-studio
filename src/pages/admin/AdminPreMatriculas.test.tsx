import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import AdminPreMatriculas, { EnrollmentAction } from "./AdminPreMatriculas";

vi.mock("@/hooks/useCommercialAccounts", () => ({ useCommercialAccounts: () => ({ activeAccountId: null }) }));
vi.mock("@/components/admin/AdminLayout", () => ({ RequirePermission: ({ children }: any) => children }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: (table: string) => {
    const data = table === "enrollment_applications" ? [
      { id: "missing-course", full_name: "William de teste", email: "teste@example.test", course_title: "Edificações", course_id: null, status: "novo", created_at: "2026-12-25" },
      { id: "enrolled", full_name: "Aluno matriculado de teste", email: "teste2@example.test", course_title: "Curso", course_id: "course", status: "matriculado", created_at: "2026-12-25" },
    ] : [];
    const query: any = { then: (resolve: any) => Promise.resolve({ data, error: null }).then(resolve) };
    for (const method of ["select", "eq", "order", "in"]) query[method] = () => query;
    return query;
  } },
}));

afterEach(cleanup);
describe("pré-matrícula: botão sempre visível", () => {
  it.each(["novo", "pendente", "em_contato", "cancelado"])("permite abrir a ação para status %s", status => {
    const onClick = vi.fn();
    render(<EnrollmentAction status={status} onClick={onClick} />);
    fireEvent.click(screen.getByRole("button", { name: /^Matricular$/ }));
    expect(onClick).toHaveBeenCalledOnce();
  });
  it("não permite matricular novamente uma ficha já matriculada", () => {
    const onClick = vi.fn();
    render(<EnrollmentAction status="matriculado" onClick={onClick} />);
    const button = screen.getByRole("button", { name: /^MATRICULADO$/ });
    expect(button).toBeDisabled();
    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });
  it("mantém o botão da ficha sem curso e abre detalhes para vincular o curso", async () => {
    render(<MemoryRouter initialEntries={["/admin/pre-matriculas"]}><AdminPreMatriculas /></MemoryRouter>);
    const row = (await screen.findByText("William de teste")).closest("tr")!;
    fireEvent.click(within(row).getByRole("button", { name: /^Matricular$/ }));
    expect(await screen.findByText("Vincule um curso na seção \"Curso\" abaixo antes de matricular.")).toBeInTheDocument();
    expect(within(screen.getByRole("dialog")).getAllByRole("button", { name: /^Matricular$/ }).length).toBeGreaterThan(0);
  });
});