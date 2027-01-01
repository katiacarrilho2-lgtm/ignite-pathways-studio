import { cleanup, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import AdminContabil from "./AdminContabil";

vi.mock("@/components/admin/AdminLayout", () => ({ RequirePermission: ({ children }: any) => children }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: (table: string) => {
  const rows = table === "doc_links" ? [{ id: "l1", title: "e-CAC Receita Federal", description: null, url: "https://cav.receita.fazenda.gov.br/" }] : [];
  const q: any = { then: (resolve: any) => Promise.resolve({ data: rows, count: 0, error: null }).then(resolve) };
  ["select", "order", "eq", "not", "lte", "limit"].forEach(m => (q[m] = () => q)); return q;
} } }));
afterEach(cleanup);

describe("central contábil", () => {
  it("abre os 8 cartões nos destinos certos, mostra certidões em dia e os links rápidos", async () => {
    render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><AdminContabil /></MemoryRouter></QueryClientProvider>);
    const destinos: Record<string, string> = {
      "Financeiro": "/admin/financeiro", "Viabilidade de turmas": "/admin/contabil/viabilidade", "Notas fiscais": "/admin/contabil/notas-fiscais",
      "Professores": "/admin/financeiro/repasses", "Patrimônio": "/admin/escola-fisica", "Simples Nacional": "/admin/contabil/simples-nacional",
      "Central contábil": "/admin/contabil/central", "Regularidade fiscal": "/admin/contabil/regularidade",
    };
    const nav = screen.getByRole("navigation", { name: "Áreas da central" });
    const links = Array.from(nav.querySelectorAll("a"));
    expect(links.map(a => a.getAttribute("href"))).toEqual(Object.values(destinos));
    Object.keys(destinos).forEach((t, i) => expect(links[i].textContent).toContain(t));
    expect(await screen.findByText("Certidões em dia")).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: /e-CAC Receita Federal/ })).toHaveAttribute("target", "_blank");
  });
});
