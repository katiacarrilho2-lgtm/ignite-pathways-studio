import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { passwordChangeError } from "@/lib/studentAccess";
import { toast } from "sonner";

export function FirstAccessPassword({ onComplete, onSignOut, onReturnToAdmin, successMessage = "Senha pessoal salva! Seus cursos estão liberados." }: { onComplete: () => void; onSignOut: () => Promise<void>; onReturnToAdmin?: () => Promise<void>; successMessage?: string }) {
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    const invalid = passwordChangeError(current, password, confirmation);
    if (invalid) return toast.error(invalid);
    setBusy(true);
    try {
      const { data, error } = await supabase.functions.invoke("student-first-access", {
        body: { current_password: current, password },
      });
      if (error || !data?.ok) {
        let message = data?.error || "Não foi possível trocar a senha. Tente novamente.";
        if (error && "context" in error) {
          const response = error.context as Response;
          const body = await response.json().catch(() => null);
          message = body?.error || message;
        }
        throw new Error(message);
      }
      const { error: refreshError } = await supabase.auth.refreshSession();
      if (refreshError) {
        await onSignOut();
        return toast.success("Senha alterada. Entre novamente com sua nova senha.");
      }
      toast.success(successMessage);
      onComplete();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível trocar a senha.");
    } finally { setBusy(false); }
  };
  return (
    <div className="min-h-screen grid place-items-center bg-secondary/30 p-4">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-elegant">
        <h1 className="text-2xl font-bold text-primary">Crie sua senha pessoal</h1>
        <p className="text-sm text-muted-foreground mt-2 mb-6">Olá! Para a sua segurança, crie a sua senha pessoal para continuar.</p>
        <form onSubmit={save} className="space-y-4">
          <div><Label htmlFor="first-current">Senha atual</Label><Input id="first-current" type="password" autoComplete="current-password" value={current} onChange={e => setCurrent(e.target.value)} required /></div>
          <div><Label htmlFor="first-new">Nova senha</Label><Input id="first-new" type="password" autoComplete="new-password" minLength={8} value={password} onChange={e => setPassword(e.target.value)} required /></div>
          <div><Label htmlFor="first-confirm">Confirme a nova senha</Label><Input id="first-confirm" type="password" autoComplete="new-password" value={confirmation} onChange={e => setConfirmation(e.target.value)} required /></div>
          <p className="text-xs text-muted-foreground">Use pelo menos 8 caracteres e evite senhas comuns. Não reutilize a senha inicial.</p>
          <Button className="w-full" type="submit" disabled={busy}>{busy ? "Salvando…" : "Salvar senha e continuar"}</Button>
        </form>
        <Button variant="ghost" className="w-full mt-2" onClick={onSignOut} disabled={busy}>Sair</Button>
        {onReturnToAdmin && <Button variant="outline" className="w-full mt-2" onClick={onReturnToAdmin} disabled={busy}>Voltar ao admin</Button>}
      </div>
    </div>
  );
}