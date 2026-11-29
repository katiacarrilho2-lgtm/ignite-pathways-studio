export const COMBO_PRICE_CENTS = 129000;
export const COMBO_INSTALLMENTS = 12;
export const COMBO_SLUG = 'tecnico-em-refrigeracao-e-climatizacao';
export const COMBO_EXTRAS = ['instalacao-e-manutencao-do-ar-condicionado', 'pmoc-do-a-ao-z', 'placas', 'principais-defeitos-do-ar-condiciopnado'];
export function isCampaign(slug: string, extras: string) {
  const set = new Set(extras.split(',').map(s => s.trim()).filter(Boolean));
  return slug === COMBO_SLUG && set.size === 4 && COMBO_EXTRAS.every(s => set.has(s));
}
export function safeOrigin(value: string) {
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && ['multplick.live', 'www.multplick.live', 'ignite-pathways-studio.lovable.app'].includes(url.host)) return url.origin;
  } catch { /* use published origin */ }
  return 'https://multplick.live';
}
export function matchesPayment(payment: { transaction_amount?: number; currency_id?: string }, order: { amount_cents: number; currency: string }) {
  return typeof payment.transaction_amount === 'number' && Math.round(payment.transaction_amount * 100) === order.amount_cents && payment.currency_id === order.currency;
}