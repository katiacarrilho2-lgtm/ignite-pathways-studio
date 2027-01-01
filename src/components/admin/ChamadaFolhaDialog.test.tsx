import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ChamadaFolhaDialog } from "./ChamadaFolhaDialog";

const rows: Record<string, any> = {
  turmas: { id: "t1", nome: "Turma A", data_inicio: "2026-12-12", capacidade: 4, courses: { title: "Instalação de Ar-Condicionado" } },
  turma_alunos: [{ user_id: "u1" }, { user_id: "u2" }],
  student_profiles: [{ user_id: "u1", full_name: "Zeca Silva", rg: "12.345.678-9" }, { user_id: "u2", full_name: "", rg: null }],
  profiles: [{ user_id: "u1", display_name: "zeca" }, { user_id: "u2", display_name: "Ana Souza" }],
};
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      const query: any = { then: (resolve: any) => Promise.resolve({ data: rows[table], error: null }).then(resolve) };
      for (const method of ["select", "eq", "in", "maybeSingle"]) query[method] = () => query;
      return query;
    },
  },
}));

afterEach(cleanup);

describe("folha de chamada para baixar", () => {
  it("preenche os campos da turma e gera a folha com alunos em ordem, RG e linhas em branco até a capacidade", async () => {
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <ChamadaFolhaDialog turmaId="t1" open onOpenChange={() => {}} defaultProfessor="Prof. Carlos" />
      </QueryClientProvider>,
    );
    expect(await screen.findByDisplayValue("Turma A — Instalação de Ar-Condicionado")).toBeInTheDocument();
    expect(screen.getByLabelText("Data")).toHaveValue("2026-12-12");
    expect(screen.getByLabelText("Professor(a)")).toHaveValue("Prof. Carlos");
    fireEvent.change(screen.getByLabelText("Horário"), { target: { value: "8h às 18h" } });
    fireEvent.click(screen.getByRole("button", { name: "Gerar folha" }));

    expect(await screen.findByRole("heading", { name: "LISTA DE CHAMADA" })).toBeInTheDocument();
    const linhas = within(screen.getByRole("table")).getAllByRole("row").slice(1).map(r => within(r).getAllByRole("cell").map(c => c.textContent));
    expect(linhas).toEqual([["1", "Ana Souza", "", ""], ["2", "Zeca Silva", "12.345.678-9", ""], ["3", "", "", ""], ["4", "", "", ""]]);
    expect(screen.getByText("12/12/2026")).toBeInTheDocument();
    expect(screen.getByText("8h às 18h")).toBeInTheDocument();
    expect(screen.getByText("Coordenação Pedagógica — Multplick Formação Profissional")).toBeInTheDocument();
  });
});
