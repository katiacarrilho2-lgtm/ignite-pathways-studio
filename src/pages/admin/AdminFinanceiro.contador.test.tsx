import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import AdminFinanceiro from "./AdminFinanceiro";

const db = vi.hoisted(() => ({ tables: [] as string[], widgetProps: null as any }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ hasPermission: () => false, isSuperAdmin: false, isContador: true }) }));
vi.mock("@/hooks/useCommercialAccounts", () => ({ default: () => ({ activeAccountId: null }), useCommercialAccounts: () => ({ activeAccountId: null }) }));
vi.mock("@/components/admin/AdminLayout", () => ({ RequirePermission: ({ children }: any) => children }));
vi.mock("@/components/admin/FinanceWidget", () => ({ default: (props: any) => { db.widgetProps = props; return null; } }));
vi.mock("@/components/admin/PoloComercialResumo", () => ({ default: () => null }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      db.tables.push(table);
      const data = table === "installments" ? [
        { id: "p1", enrollment_id: "enr-1", numero: 1, valor_cents: 20000, vencimento: "2026-12-10", status: "aberto", paid_at: null, forma_pagamento: null, desconto_cents: 0, valor_final_cents: null },
        { id: "p2", enrollment_id: "enr-1", numero: 2, valor_cents: 14990, vencimento: "2026-11-10", status: "pago", paid_at: "2026-11-09T12:00:00Z", forma_pagamento: "pix", desconto_cents: 0, valor_final_cents: 14990 },
      ] : [];
      const query: any = { then: (resolve: any) => Promise.resolve({ data, error: null }).then(resolve) };
      for (const method of ["select", "eq", "order", "in"]) query[method] = () => query;
      return query;
    },
    rpc: (name: string) => Promise.resolve(name === "contador_financeiro_alunos"
      ? { data: [{ enrollment_id: "enr-1", student_name: "Aluna de teste", course_title: "Curso de teste" }], error: null }
      : { data: null, error: null }),
  },
}));
afterEach(() => { cleanup(); db.tables = []; db.widgetProps = null; });

describe("Financeiro para o contador", () => {
  it("mostra aluno e valores, somente leitura, sem consultar fichas, contatos ou repasses", async () => {
    render(<AdminFinanceiro />);
    expect((await screen.findAllByText("Aluna de teste")).length).toBe(2);
    expect(screen.getByText("Somente leitura — acesso do contador")).toBeInTheDocument();
    expect(db.widgetProps).toEqual({ readOnly: true });
    for (const nome of ["Marcar como pago", "Repasse", /Cobrar/, /WhatsApp/]) expect(screen.queryByRole("button", { name: nome })).not.toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "Repasse" })).not.toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "Líquido" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Baixar recibo de Aluna de teste" })).toBeInTheDocument();
    ["profiles", "student_profiles", "enrollments", "venda_repasses"].forEach(t => expect(db.tables).not.toContain(t));
  });
});
