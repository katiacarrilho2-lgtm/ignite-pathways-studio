ALTER TABLE public.crm_leads
  ADD COLUMN IF NOT EXISTS bolsa_instituicao text,
  ADD COLUMN IF NOT EXISTS bolsa_tipo text,
  ADD COLUMN IF NOT EXISTS bolsa_valor_cents integer;

CREATE OR REPLACE FUNCTION public.affiliate_crm_leads()
RETURNS TABLE (
  id uuid,
  nome text,
  telefone text,
  email text,
  estagio text,
  created_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT l.id, l.nome, l.telefone, l.email, l.estagio::text, l.created_at
  FROM public.crm_leads l
  WHERE l.owner_id = auth.uid()
    AND public.account_visible(l.account_id)
    AND EXISTS (SELECT 1 FROM public.affiliates a WHERE a.user_id = auth.uid())
  ORDER BY l.created_at DESC
  LIMIT 100;
$$;

REVOKE ALL ON FUNCTION public.affiliate_crm_leads() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.affiliate_crm_leads() TO authenticated;

ALTER POLICY "Owner reads own leads" ON public.crm_leads
  USING (
    auth.uid() = owner_id
    AND (
      public.has_permission(auth.uid(), 'mod_crm'::public.app_permission)
      OR NOT EXISTS (SELECT 1 FROM public.affiliates a WHERE a.user_id = auth.uid())
    )
  );