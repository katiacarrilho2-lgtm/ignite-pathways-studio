-- PROPOSTA NÃO APLICADA. Integrar à cadeia Drizzle após revisão.
-- Recepção privada: nenhuma informação pessoal fica exposta a anon ou vendedores.
begin;
create table public.natal_tally_inbox (
  submission_id text primary key check (length(submission_id) between 1 and 128),
  received_at timestamptz not null default now(),
  payload jsonb not null,
  processed_at timestamptz,
  crm_lead_id uuid references public.crm_leads(id) on delete set null
);
alter table public.natal_tally_inbox enable row level security;
revoke all on public.natal_tally_inbox from public, anon, authenticated;
grant select on public.natal_tally_inbox to authenticated;
grant all on public.natal_tally_inbox to service_role;
create policy natal_inbox_master_read on public.natal_tally_inbox for select to authenticated
using (public.is_network_master((select auth.uid())));
create function public.natal_receber_tally(p_submission_id text,p_payload jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_payload->>'formId' is distinct from 'WJ5zpa'
     or p_payload->>'submissionId' is distinct from p_submission_id
     or jsonb_typeof(p_payload->'fields') is distinct from 'array'
     or octet_length(p_payload::text)>262144 then
    raise exception 'invalid submission';
  end if;
  insert into public.natal_tally_inbox(submission_id,payload)
    values(p_submission_id,p_payload) on conflict(submission_id) do nothing;
  if found then
    perform public.notify_network_master('NOVA PROVA REALIZADA — NATAL MULTPLICK','Nova avaliação recebida; aguardando conferência administrativa.','/admin/leads/entradas');
  end if;
end;
$$;
revoke all on function public.natal_receber_tally(text,jsonb) from public, anon, authenticated;
grant execute on function public.natal_receber_tally(text,jsonb) to service_role;
commit;
-- Antes de ativar: validar assinatura Tally com fixture oficial; mapear campos reais
-- e consentimento; recomputar nota a partir de gabarito versionado; integrar apenas
-- contatos autorizados ao CRM com deduplicação dentro da conta raiz e preservação
-- de origem/estágio; definir retenção, tela privada e confirmação da sirene.
-- O recebimento e a notificação visual não equivalem à integração comercial completa.
