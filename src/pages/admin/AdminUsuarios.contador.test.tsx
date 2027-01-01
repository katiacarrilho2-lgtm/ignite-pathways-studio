import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import AdminUsuarios from "./AdminUsuarios";

const db = vi.hoisted(() => ({ profiles: [] as any[] }));
vi.mock("@/components/admin/AdminLayout", () => ({ RequirePermission: ({ children }: any) => children }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      refreshSession: () => Promise.resolve({ data: { session: { access_token: "t" } } }),
      getSession: () => Promise.resolve({ data: { session: { access_token: "t" } } }),
    },
    from: (table: string) => {
      const q: any = { then: (resolve: any) => Promise.resolve({ data: table === "profiles" ? db.profiles : [], error: null }).then(resolve) };
      ["select", "order", "eq"].forEach(m => (q[m] = () => q));
      return q;
    },
  },
}));
afterEach(() => { cleanup(); db.profiles = []; vi.unstubAllGlobals(); });

describe("usuário do contador", () => {
  it("cria o 002 com nome Contador sem pedir senha e mostra a senha temporária uma única vez", async () => {
    const fetchMock = vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ username: "002", user_id: "u2", password: "TempSenha2345xy" }) }));
    vi.stubGlobal("fetch", fetchMock);
    render(<AdminUsuarios />);
    fireEvent.click(await screen.findByRole("button", { name: "Criar usuário do contador" }));
    fireEvent.click(await screen.findByRole("button", { name: "Criar usuário e gerar senha" }));
    expect(await screen.findByTestId("contador-senha")).toHaveTextContent("TempSenha2345xy");
    expect(JSON.parse((fetchMock.mock.calls[0] as any)[1].body)).toEqual({ contador: true });
    fireEvent.click(screen.getByRole("button", { name: "Já anotei a senha, fechar" }));
    await waitFor(() => expect(screen.queryByText("TempSenha2345xy")).not.toBeInTheDocument());
    expect(localStorage.length + sessionStorage.length).toBe(0);
  });

  it("não oferece criar de novo quando o 002 já existe", async () => {
    db.profiles = [{ user_id: "u2", email: null, display_name: "Contador", username: "002" }];
    render(<AdminUsuarios />);
    expect(await screen.findByRole("button", { name: "Usuário do contador (002) já criado" })).toBeDisabled();
  });
});
