import { cleanup, fireEvent, render, screen, within, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import AdminPreMatriculas, { EnrollmentAction } from "./AdminPreMatriculas";

const writes = vi.hoisted(() => ({ update: vi.fn(), error: null as null | { message: string } }));
vi.mock("@/components/ui/select", () => ({
  Select: ({ children, value, onValueChange, disabled }: any) => <select aria-label={children?.some?.((child: any) => child?.props?.id === "application-official-course") ? "Curso oficial para matrícula" : "Outro seletor"} value={value} onChange={e => onValueChange(e.target.value)} disabled={disabled}>{children}</select>,
  SelectTrigger: () => <option value="">Selecione...</option>, SelectValue: () => null,
  SelectContent: ({ children }: any) => children,
  SelectItem: ({ value, children }: any) => <option value={value}>{children}</option>,
}));

vi.mock("@/hooks/useCommercialAccounts", () => ({ useCommercialAccounts: () => ({ activeAccountId: null }) }));
vi.mock("@/components/admin/AdminLayout", () => ({ RequirePermission: ({ children }: any) => children }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: (table: string) => {
    const data = table === "enrollment_applications" ? [
      { id: "missing-course", full_name: "William de teste", email: "teste@example.test", course_title: "Edificações", course_id: null, status: "novo", created_at: "2026-12-25" },
      { id: "enrolled", full_name: "Aluno matriculado de teste", email: "teste2@example.test", course_title: "Curso", course_id: "course", status: "matriculado", created_at: "2026-12-25" },
    ] : table === "courses" ? [{ id: "official-course", slug: "tecnico-em-edificacoes", title: "Técnico em Edificações" }] : [];
    const query: any = { then: (resolve: any) => Promise.resolve({ data, error: null }).then(resolve) };
    for (const method of ["select", "eq", "order", "in"]) query[method] = () => query;
    query.update = (values: any) => { writes.update(values); return query; };
    query.single = async () => ({ data: { id: "missing-course", course_id: "official-course", course_title: "Técnico em Edificações" }, error: writes.error });
    return query;
  } },
}));

const renderPage = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}><MemoryRouter initialEntries={["/admin/pre-matriculas"]}><AdminPreMatriculas /></MemoryRouter></QueryClientProvider>);
afterEach(() => { cleanup(); writes.update.mockClear(); writes.error = null; });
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
    renderPage();
    const row = (await screen.findByText("William de teste")).closest("tr")!;
    fireEvent.click(within(row).getByRole("button", { name: /^Matricular$/ }));
    expect(await screen.findByText("Vincule um curso na seção \"Curso\" abaixo antes de matricular.")).toBeInTheDocument();
    expect(within(screen.getByRole("dialog")).getAllByRole("button", { name: /^Matricular$/ }).length).toBeGreaterThan(0);
  });
  it("salva o curso oficial e o título juntos e libera a matrícula sem reabrir a ficha", async () => {
    renderPage();
    const row = (await screen.findByText("William de teste")).closest("tr")!;
    fireEvent.click(within(row).getByRole("button", { name: /^Matricular$/ }));
    const dialog = screen.getByRole("dialog");
    fireEvent.change(within(dialog).getByRole("combobox", { name: "Curso oficial para matrícula" }), { target: { value: "official-course" } });
    await waitFor(() => expect(writes.update).toHaveBeenCalledWith({ course_id: "official-course", course_title: "Técnico em Edificações" }));
    await waitFor(() => expect(screen.queryByText('Vincule um curso na seção "Curso" abaixo antes de matricular.')).not.toBeInTheDocument());
    fireEvent.click(within(dialog).getAllByRole("button", { name: /^Matricular$/ })[0]);
    expect(await screen.findByText("Matricular aluno da ficha")).toBeInTheDocument();
    expect(within(screen.getByRole("dialog")).getByText("Técnico em Edificações")).toBeInTheDocument();
  });
  it("mantém a matrícula bloqueada se o salvamento do vínculo falhar", async () => {
    writes.error = { message: "Falha ao salvar" };
    renderPage();
    const row = (await screen.findByText("William de teste")).closest("tr")!;
    fireEvent.click(within(row).getByRole("button", { name: /^Matricular$/ }));
    fireEvent.change(within(screen.getByRole("dialog")).getByRole("combobox", { name: "Curso oficial para matrícula" }), { target: { value: "official-course" } });
    await waitFor(() => expect(writes.update).toHaveBeenCalledOnce());
    await waitFor(() => expect(screen.queryByText("Salvando vínculo...")).not.toBeInTheDocument());
    expect(screen.getByText('Vincule um curso na seção "Curso" abaixo antes de matricular.')).toBeInTheDocument();
  });
});