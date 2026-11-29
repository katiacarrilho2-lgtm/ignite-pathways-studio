import { describe, it, expect } from 'vitest';
import { COMBO_PRICE_CENTS, COMBO_INSTALLMENTS, isCampaign, matchesPayment, safeOrigin } from '../../supabase/functions/_shared/enrollmentMpRules';
describe('pagamento automático da campanha', () => {
  it('cobra R$ 1290 pelo combo', () => expect(COMBO_PRICE_CENTS).toBe(129000));
  it('permite até 12 parcelas', () => expect(COMBO_INSTALLMENTS).toBe(12));
  it('restringe o checkout ao combo de cinco cursos', () => {
    expect(isCampaign('tecnico-em-refrigeracao-e-climatizacao','instalacao-e-manutencao-do-ar-condicionado,pmoc-do-a-ao-z,placas,principais-defeitos-do-ar-condiciopnado')).toBe(true);
    expect(isCampaign('placas','pmoc-do-a-ao-z')).toBe(false);
  });
  it('confirma somente o valor integral em BRL', () => {
    const order = { amount_cents: 129000, currency: 'BRL' };
    expect(matchesPayment({ transaction_amount: 1290, currency_id: 'BRL' }, order)).toBe(true);
    expect(matchesPayment({ transaction_amount: 12.9, currency_id: 'BRL' }, order)).toBe(false);
    expect(matchesPayment({ transaction_amount: 1290, currency_id: 'USD' }, order)).toBe(false);
  });
  it('rejeita hosts não autorizados e preview em URLs de retorno', () => {
    expect(safeOrigin('https://www.multplick.live')).toBe('https://www.multplick.live');
    expect(safeOrigin('https://multplick.live.evil.example')).toBe('https://multplick.live');
    expect(safeOrigin('http://localhost:8080')).toBe('https://multplick.live');
  });
});