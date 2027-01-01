import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import AdminDocumentosInternos from "./AdminDocumentosInternos";
const access = vi.hoisted(() => ({ manage: false }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "test" }, hasPermission: (p: string) => access.manage && ["manage_courses", "manage_users"].includes(p) }) }));
vi.mock("@/components/admin/AdminLayout", () => ({ RequirePermission: ({ children }: any) => children }));
vi.mock("@/lib/audit", () => ({ logAudit: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: (table: string) => {
  const q: any = { then: (resolve: any) => Promise.resolve({ data: table === "internal_documents" ? [{ id: "doc", nome: "Apostila liberada", categoria: "pedagogico", file_path: "doc.pdf", created_at: "2026-12-26" }, { id: "ctb", nome: "Certidão federal", categoria: "certidoes", file_path: "c.pdf", created_at: "2026-12-26" }] : [], error: null }).then(resolve) };
  ["select", "order", "eq"].forEach(m => q[m] = () => q); return q;
} } }));
afterEach(cleanup);
describe("materiais da equipe", () => {
  it("Professor pode baixar, mas não enviar ou excluir materiais", async () => {
    access.manage = false; render(<AdminDocumentosInternos />);
    expect(await screen.findByRole("button", { name: "Baixar Apostila liberada" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Enviar documento" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Excluir Apostila liberada" })).not.toBeInTheDocument();
  });
  it("gestão preserva envio e exclusão dos materiais", async () => {
    access.manage = true; render(<AdminDocumentosInternos />);
    expect(await screen.findByRole("button", { name: "Excluir Apostila liberada" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Enviar documento" })).toBeInTheDocument();
  });
  it("documentos contábeis não aparecem em Documentos Internos, nem para a gestão", async () => {
    access.manage = true; render(<AdminDocumentosInternos />);
    expect(await screen.findByText("Apostila liberada")).toBeInTheDocument();
    expect(screen.queryByText("Certidão federal")).not.toBeInTheDocument();
  });
});
