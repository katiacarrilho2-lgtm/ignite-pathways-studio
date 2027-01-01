import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import AdminChamada from "./AdminChamada";
const writes = vi.hoisted(() => ({ update: vi.fn(), attendance: vi.fn() }));
vi.mock("@/components/admin/ChamadaFolhaDialog", () => ({ ChamadaFolhaDialog: () => null }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "professor-test" } }) }));
vi.mock("@/components/admin/AdminLayout", () => ({ RequirePermission: ({ children }: any) => children }));
vi.mock("@/lib/audit", () => ({ logAudit: vi.fn() }));
vi.mock("@/components/ui/select", () => ({
 Select: ({ children, value, onValueChange }: any) => <select value={value} onChange={e => onValueChange(e.target.value)}>{children}</select>,
 SelectTrigger: () => null, SelectValue: () => null, SelectContent: ({children}: any) => <>{children}</>,
 SelectItem: ({children,value}: any) => <option value={value}>{children}</option>,
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: (table: string) => {
 const data: Record<string, any> = { turmas: [{ id: "turma-test", nome: "Turma de teste" }], turma_alunos: [{ user_id: "aluno-test" }], profiles: [{ user_id: "aluno-test", display_name: "Aluno de teste" }], class_sessions: { id: "sessao-test", titulo: "Aula existente", observacoes: "Anotação anterior" }, attendance: [{ student_user_id: "aluno-test", presente: false, observacao: "Falta justificada" }] };
 let writing = false;
 const q: any = { then: (resolve: any) => Promise.resolve({ data: writing ? null : data[table] ?? [], error: null }).then(resolve) };
 ["select","order","eq","in","maybeSingle"].forEach(m => q[m] = () => q);
 q.update = (v: any) => { writing=true; writes.update(v); return q; };
 q.upsert = (v: any) => { writing=true; writes.attendance(v); return q; }; return q;
} } }));
afterEach(cleanup);
describe("anotações da aula na chamada", () => {
 it("carrega e salva anotações da turma/data sem alterar a frequência existente", async () => {
  render(<AdminChamada />);
  await screen.findByRole("option", { name: "Turma de teste" });
  fireEvent.change(screen.getAllByRole("combobox")[0], { target: { value: "turma-test" } });
  await waitFor(() => expect(screen.getByLabelText("Anotações gerais da aula")).toHaveValue("Anotação anterior"));
  fireEvent.change(screen.getByLabelText("Anotações gerais da aula"), { target: { value: "Prática concluída" } });
  fireEvent.click(screen.getByRole("button", { name: "Salvar chamada" }));
  await waitFor(() => expect(writes.update).toHaveBeenCalledWith(expect.objectContaining({ observacoes: "Prática concluída", titulo: "Aula existente" })));
  expect(writes.attendance).toHaveBeenCalledWith([expect.objectContaining({ presente: false, observacao: "Falta justificada", student_user_id: "aluno-test" })]);
 });
});
