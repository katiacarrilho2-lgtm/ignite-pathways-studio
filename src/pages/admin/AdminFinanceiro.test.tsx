import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import AdminFinanceiro from "./AdminFinanceiro";

const db = vi.hoisted(() => ({ installmentUpdate: vi.fn(), repasseUpsert: vi.fn(), repasseDelete: vi.fn() }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ hasPermission: () => true, isSuperAdmin: true }) }));
vi.mock("@/hooks/useCommercialAccounts", () => ({ default: () => ({ activeAccountId: null }), useCommercialAccounts: () => ({ activeAccountId: null }) }));
vi.mock("@/components/admin/AdminLayout", () => ({ RequirePermission: ({ children }: any) => children }));
vi.mock("@/components/admin/FinanceWidget", () => ({ default: () => null }));
vi.mock("@/components/admin/PoloComercialResumo", () => ({ default: () => null }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: (table: string) => {
    const data = table === "installments" ? [
      { id: "parc-1", enrollment_id: "enr-1", numero: 1, valor_cents: 99990, vencimento: "2026-12-10", status: "aberto", paid_at: null, forma_pagamento: null, desconto_cents: 0, valor_final_cents: null },
    ] : table === "enrollments" ? [{ id: "enr-1", user_id: "u-1", course_id: "c-1" }]
      : table === "profiles" ? [{ user_id: "u-1", display_name: "Aluno de teste", email: "aluno@example.test" }]
      : table === "courses" ? [{ id: "c-1", title: "Curso de teste" }] : [];
    const query: any = { then: (resolve: any) => Promise.resolve({ data, error: null }).then(resolve) };
    for (const method of ["select", "eq", "order", "in"]) query[method] = () => query;
    query.update = (values: any) => { if (table === "installments") db.installmentUpdate(values); return query; };
    query.upsert = (values: any, options: any) => { db.repasseUpsert(table, values, options); return query; };
    query.delete = () => { db.repasseDelete(table); return query; };
    return query;
  } },
}));

afterEach(() => { cleanup(); Object.values(db).forEach(fn => fn.mockClear()); });

const openSettle = async () => {
  render(<AdminFinanceiro />);
  fireEvent.click(await screen.findByRole("button", { name: "Marcar como pago" }));
  const dialog = await screen.findByRole("dialog");
  expect(within(dialog).getByText("Tem repasse para a faculdade parceira?")).toBeInTheDocument();
  return dialog;
};

describe("Financeiro: repasse no acerto da venda", () => {
  it("pergunta sobre o repasse antes de confirmar e não marca pago sem resposta", async () => {
    const dialog = await openSettle();
    expect(within(dialog).getByRole("button", { name: "Confirmar pagamento" })).toBeDisabled();
    expect(within(dialog).queryByLabelText("Valor do repasse (R$)")).not.toBeInTheDocument();
    expect(db.installmentUpdate).not.toHaveBeenCalled();
  });

  it("sem repasse: marca como pago e não grava repasse", async () => {
    const dialog = await openSettle();
    fireEvent.click(within(dialog).getByRole("button", { name: "Não" }));
    expect(within(dialog).getByTestId("settle-liquido")).toHaveTextContent("999,90");
    fireEvent.click(within(dialog).getByRole("button", { name: "Confirmar pagamento" }));
    await waitFor(() => expect(db.installmentUpdate).toHaveBeenCalledWith(expect.objectContaining({ status: "pago" })));
    expect(db.repasseUpsert).not.toHaveBeenCalled();
  });

  it("com repasse: campo vazio por padrão, mostra o líquido e grava o repasse da parcela", async () => {
    const dialog = await openSettle();
    fireEvent.click(within(dialog).getByRole("button", { name: "Sim" }));
    const input = within(dialog).getByLabelText("Valor do repasse (R$)");
    expect(input).toHaveValue("");
    fireEvent.change(input, { target: { value: "300,00" } });
    expect(within(dialog).getByTestId("settle-liquido")).toHaveTextContent("699,90");
    fireEvent.click(within(dialog).getByRole("button", { name: "Confirmar pagamento" }));
    await waitFor(() => expect(db.repasseUpsert).toHaveBeenCalledWith("venda_repasses", { installment_id: "parc-1", repasse_cents: 30000 }, { onConflict: "installment_id" }));
    expect(db.installmentUpdate).toHaveBeenCalledWith(expect.objectContaining({ status: "pago" }));
  });

  it("não aceita repasse maior que o valor pago", async () => {
    const dialog = await openSettle();
    fireEvent.click(within(dialog).getByRole("button", { name: "Sim" }));
    fireEvent.change(within(dialog).getByLabelText("Valor do repasse (R$)"), { target: { value: "2000,00" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Confirmar pagamento" }));
    expect(within(dialog).getByText("O repasse não pode ser maior que o valor da venda.")).toBeInTheDocument();
    expect(db.installmentUpdate).not.toHaveBeenCalled();
    expect(db.repasseUpsert).not.toHaveBeenCalled();
  });
});
