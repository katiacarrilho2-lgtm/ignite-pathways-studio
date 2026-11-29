import { useEffect, useState } from 'react';
import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { CreditCard, Loader2, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
export type EnrollmentPaymentAccess = { id: string; token: string };
export async function enrollmentMpRequest(body: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke('enrollment-mp', { body });
  if (error) {
    let message = error.message;
    if (error instanceof FunctionsHttpError) {
      const text = await error.context.text();
      try { const result = JSON.parse(text); message = [result.error, result.details].filter(Boolean).map(v => typeof v === 'string' ? v : JSON.stringify(v)).join(': '); }
      catch { message = text || message; }
    }
    throw new Error(message);
  }
  return data;
}
export function EnrollmentMpPayment({ access }: { access: EnrollmentPaymentAccess }) {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('pending');
  useEffect(() => {
    let active = true;
    enrollmentMpRequest({ action: 'status', ...access }).then(result => {
      if (active) setStatus(result.status);
    }).catch(err => { if (active) toast.error(err instanceof Error ? err.message : 'Não foi possível consultar o pagamento'); });
    return () => { active = false; };
  }, [access.id, access.token]);
  const check = async () => {
    setBusy(true);
    try {
      const result = await enrollmentMpRequest({ action: 'status', ...access });
      setStatus(result.status);
      if (result.status === 'pending') toast.info('Pagamento ainda não confirmado pelo Mercado Pago.');
    } catch (err) { toast.error(err instanceof Error ? err.message : 'Não foi possível consultar o pagamento'); }
    finally { setBusy(false); }
  };
  const pay = async () => {
    setBusy(true);
    try {
      const result = await enrollmentMpRequest({ action: 'checkout', ...access, origin: window.location.origin });
      window.location.assign(result.init_point);
    } catch (err) { toast.error(err instanceof Error ? err.message : 'Não foi possível abrir o pagamento'); setBusy(false); }
  };
  return <div className="space-y-3 border-t border-border py-4">
    <h2 className="font-semibold text-primary">{status === 'paid' ? 'Pagamento confirmado!' : 'Pagar'}</h2>
    <p className="text-sm text-muted-foreground">{status === 'paid' ? 'Sua ficha está marcada como paga. A escola dará continuidade à matrícula.' : status === 'refunded' || status === 'charged_back' ? 'Pagamento estornado. Entre em contato com a escola.' : 'Combo 5 cursos: R$ 1.290 — Pix ou cartão em até 12x. Confira as condições no Mercado Pago.'}</p>
    {status === 'pending' && <Button variant="hero" size="lg" disabled={busy} onClick={pay} className="w-full h-auto whitespace-normal py-3">{busy ? <Loader2 className="size-4 animate-spin" /> : <CreditCard className="size-4" />}Pagar no Mercado Pago</Button>}
    <Button variant="outline" disabled={busy} onClick={check} className="w-full"><RefreshCw className="size-4" />Já paguei / verificar pagamento</Button>
  </div>;
}