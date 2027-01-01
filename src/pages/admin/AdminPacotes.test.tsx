import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import AdminPacotes from "./AdminPacotes";

const rows = vi.hoisted(() => ({
  course_packages: [{
    id: "p1", name: "Pacote atual", description: null, reference_price_cents: null, active: true,
    course_package_items: [{ course_id: "c2" }],
  }],
  courses: [
    { id: "c1", title: "Instalação", category: "Refrigeração", published: true },
    { id: "c2", title: "Elétrica", category: "Refrigeração", published: true },
  ],
}));

vi.mock("@/components/admin/AdminLayout", () => ({ RequirePermission: ({ children }: any) => children }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: (table: keyof typeof rows) => {
    const query: any = { then: (resolve: any) => Promise.resolve({ data: rows[table], error: null }).then(resolve) };
    for (const method of ["select", "order"]) query[method] = () => query;
    return query;
  } },
}));

const renderPage = () => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <AdminPacotes />
  </QueryClientProvider>,
);

afterEach(cleanup);

describe("seleção de cursos do pacote", () => {
  it("mostra a contagem e os nomes na hora e permite remover pelo X ao criar", async () => {
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Novo pacote" }));
    const dialog = screen.getByRole("dialog");
    const selected = within(dialog).getByRole("region", { name: "Cursos selecionados" });
    expect(within(selected).getByText("Cursos selecionados (0)")).toBeInTheDocument();

    fireEvent.click(await within(dialog).findByRole("checkbox", { name: /Instalação/ }));
    expect(within(selected).getByText("Cursos selecionados (1)")).toBeInTheDocument();
    expect(within(selected).getByText("Instalação")).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole("checkbox", { name: /Elétrica/ }));
    expect(within(selected).getByText("Cursos selecionados (2)")).toBeInTheDocument();
    expect(within(selected).getByText("Elétrica")).toBeInTheDocument();

    fireEvent.click(within(selected).getByRole("button", { name: "Remover Instalação" }));
    expect(within(selected).getByText("Cursos selecionados (1)")).toBeInTheDocument();
    expect(within(selected).queryByText("Instalação")).not.toBeInTheDocument();
    expect(within(dialog).getByRole("checkbox", { name: /Instalação/ })).not.toBeChecked();
  });

  it("abre a edição já mostrando os cursos atuais e a quantidade", async () => {
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Editar Pacote atual" }));
    const dialog = screen.getByRole("dialog");
    const selected = within(dialog).getByRole("region", { name: "Cursos selecionados" });
    expect(within(selected).getByText("Cursos selecionados (1)")).toBeInTheDocument();
    expect(await within(selected).findByText("Elétrica")).toBeInTheDocument();
    expect(within(selected).getByRole("button", { name: "Remover Elétrica" })).toBeInTheDocument();
  });
});
