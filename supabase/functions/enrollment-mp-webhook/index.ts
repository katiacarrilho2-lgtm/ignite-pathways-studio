import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { confirmPayment, ProviderError } from '../_shared/enrollmentMp.ts';
Deno.serve(async req => {
  const respond = (status = 200) => new Response('ok', { status, headers: corsHeaders });
  if (req.method === 'OPTIONS') return respond();
  const url = new URL(req.url);
  // Unsigned notifications are hints only; every payment is fetched and verified.
  const id = url.searchParams.get('type') === 'payment' ? url.searchParams.get('data.id')
    : url.searchParams.get('topic') === 'payment' ? url.searchParams.get('id') : null;
  if (!id || !/^\d+$/.test(id)) return respond();
  try { await confirmPayment(id); return respond(); }
  catch (err) {
    if (err instanceof ProviderError && err.status === 404) return respond();
    console.error('enrollment-mp-webhook', err);
    return respond(500);
  }
});