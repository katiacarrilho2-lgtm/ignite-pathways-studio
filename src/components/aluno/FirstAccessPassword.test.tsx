import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FirstAccessPassword } from "./FirstAccessPassword";

const mocks = vi.hoisted(() => ({ invoke: vi.fn(), refresh: vi.fn(), error: vi.fn(), success: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke: mocks.invoke }, auth: { refreshSession: mocks.refresh } } }));
vi.mock("sonner", () => ({ toast: { error: mocks.error, success: mocks.success } }));
const fill = (confirmation = "Nova!Pessoal#2026") => {
  fireEvent.change(screen.getByLabelText("Senha atual"), { target: { value: "Multplick@123" } });
  fireEvent.change(screen.getByLabelText("Nova senha"), { target: { value: "Nova!Pessoal#2026" } });
  fireEvent.change(screen.getByLabelText("Confirme a nova senha"), { target: { value: confirmation } });
  fireEvent.click(screen.getByRole("button", { name: "Salvar senha e continuar" }));
};
describe("troca obrigatória", () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.refresh.mockResolvedValue({ error: null }); });
  it("permite ao administrador retornar sem alterar a senha do aluno", () => {
    const back = vi.fn();
    render(<FirstAccessPassword onComplete={vi.fn()} onSignOut={vi.fn()} onReturnToAdmin={back} />);
    fireEvent.click(screen.getByRole("button", { name: "Voltar ao admin" }));
    expect(back).toHaveBeenCalledOnce();
    expect(mocks.invoke).not.toHaveBeenCalled();
  });
  it("não envia confirmação diferente", () => {
    render(<FirstAccessPassword onComplete={vi.fn()} onSignOut={vi.fn()} />);
    fill("outra");
    expect(mocks.invoke).not.toHaveBeenCalled();
  });
  it("não libera cursos quando a senha é recusada", async () => {
    mocks.invoke.mockResolvedValue({ data: { error: "Senha não aceita" }, error: null });
    const done = vi.fn();
    render(<FirstAccessPassword onComplete={done} onSignOut={vi.fn()} />);
    fill();
    await waitFor(() => expect(mocks.error).toHaveBeenCalledWith("Senha não aceita"));
    expect(done).not.toHaveBeenCalled();
  });
  it("renova a sessão antes de liberar os cursos", async () => {
    mocks.invoke.mockResolvedValue({ data: { ok: true }, error: null });
    const done = vi.fn();
    render(<FirstAccessPassword onComplete={done} onSignOut={vi.fn()} />);
    fill();
    await waitFor(() => expect(done).toHaveBeenCalledOnce());
    expect(mocks.invoke).toHaveBeenCalledWith("student-first-access", { body: { current_password: "Multplick@123", password: "Nova!Pessoal#2026" } });
    expect(mocks.refresh).toHaveBeenCalledOnce();
  });
});