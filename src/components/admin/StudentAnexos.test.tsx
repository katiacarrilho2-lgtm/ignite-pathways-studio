import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";

const rows = [
  { id: "1", doc_type: "rg", file_path: "u/rg-1.pdf", file_name: "rg.pdf", size_bytes: 2048, status: "enviado", created_at: "2026-12-01T10:00:00Z" },
  { id: "2", doc_type: "contrato_assinado", file_path: "u/c-1.pdf", file_name: "contrato.pdf", size_bytes: 2048, status: "enviado", created_at: "2026-12-02T10:00:00Z" },
  { id: "3", doc_type: "historico_medio", file_path: "u/h-1.pdf", file_name: "historico.pdf", size_bytes: 2048, status: "aprovado", created_at: "2026-12-03T10:00:00Z" },
];

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: () => ({ eq: () => ({ order: () => Promise.resolve({ data: rows, error: null }) }) }),
    }),
  },
}));

import { StudentAnexos } from "./StudentAnexos";

describe("aba Anexos em pastas", () => {
  it("mostra as 6 pastas com contagem, arquivos e aviso de pasta vazia", async () => {
    render(<StudentAnexos userId="u" studentName="Aluno Teste" />);

    const contratos = await screen.findByTestId("pasta-contratos");
    expect(within(contratos).getByText("1 arquivo")).toBeInTheDocument();
    expect(within(contratos).getByText("contrato.pdf")).toBeInTheDocument();
    expect(within(contratos).getByText(/Contrato assinado · .* · 02\/12\/2026/)).toBeInTheDocument();

    expect(within(screen.getByTestId("pasta-pessoais")).getByText("rg.pdf")).toBeInTheDocument();
    expect(within(screen.getByTestId("pasta-escolaridade")).getByText("historico.pdf")).toBeInTheDocument();

    for (const vazia of ["experiencia", "financeiro", "matricula"]) {
      const pasta = screen.getByTestId(`pasta-${vazia}`);
      expect(within(pasta).getByText("0 arquivos")).toBeInTheDocument();
      expect(within(pasta).getByText("Nenhum documento ainda")).toBeInTheDocument();
    }

    const titulos = screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
    expect(titulos).toEqual([
      "Contratos", "Documentos Pessoais", "Escolaridade",
      "Experiência Profissional", "Financeiro", "Matrícula e Faculdade Parceira",
    ]);
  });
});
