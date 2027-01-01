ALTER TABLE public.internal_documents ADD COLUMN validade date;
CREATE INDEX internal_documents_categoria_idx ON public.internal_documents (categoria, created_at DESC);

CREATE POLICY contabil_docs_finance_only ON public.internal_documents
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (
    categoria NOT IN ('contrato_social','nf_emitidas','nf_recebidas','certidoes','impostos_guias','contabil_contratos','contabil_outros')
    OR (SELECT public.has_permission((SELECT auth.uid()), 'manage_courses'::public.app_permission))
  )
  WITH CHECK (
    categoria NOT IN ('contrato_social','nf_emitidas','nf_recebidas','certidoes','impostos_guias','contabil_contratos','contabil_outros')
    OR (SELECT public.has_permission((SELECT auth.uid()), 'manage_courses'::public.app_permission))
  );

ALTER TABLE public.company_settings ADD COLUMN simples_aliquota_efetiva numeric(5,2);
ALTER TABLE public.company_settings ADD CONSTRAINT company_settings_simples_aliquota_check
  CHECK (simples_aliquota_efetiva IS NULL OR (simples_aliquota_efetiva >= 0 AND simples_aliquota_efetiva <= 100));

CREATE TABLE public.contabil_checklist (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  competencia text NOT NULL CHECK (competencia ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  item_chave text NOT NULL,
  titulo text NOT NULL,
  concluido boolean NOT NULL DEFAULT false,
  concluido_em timestamptz,
  observacao text,
  account_id uuid NOT NULL DEFAULT public.current_account_id(),
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (account_id, competencia, item_chave)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.contabil_checklist TO authenticated;
GRANT ALL ON public.contabil_checklist TO service_role;
ALTER TABLE public.contabil_checklist ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Finance staff manage contabil checklist" ON public.contabil_checklist
  FOR ALL TO authenticated
  USING ((SELECT public.has_permission((SELECT auth.uid()), 'manage_courses'::public.app_permission)))
  WITH CHECK ((SELECT public.has_permission((SELECT auth.uid()), 'manage_courses'::public.app_permission)));
CREATE POLICY account_isolation_contabil_checklist ON public.contabil_checklist
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (public.account_visible(account_id))
  WITH CHECK (public.account_can_write(account_id));
CREATE TRIGGER contabil_checklist_updated_at BEFORE UPDATE ON public.contabil_checklist
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE FUNCTION public.contabil_simples_resumo()
RETURNS TABLE (faturamento_mes_cents bigint, rbt12_cents bigint)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public
AS $$
  WITH ref AS (
    SELECT date_trunc('month', (now() AT TIME ZONE 'America/Campo_Grande'))::date AS mes
  )
  SELECT
    COALESCE(SUM(f.amount_cents) FILTER (WHERE f.due_date >= ref.mes AND f.due_date < (ref.mes + interval '1 month')), 0)::bigint,
    COALESCE(SUM(f.amount_cents) FILTER (WHERE f.due_date >= (ref.mes - interval '12 months') AND f.due_date < ref.mes), 0)::bigint
  FROM ref
  LEFT JOIN public.finance_entries f
    ON f.kind = 'receber' AND f.paid_at IS NOT NULL
   AND f.due_date >= (ref.mes - interval '12 months') AND f.due_date < (ref.mes + interval '1 month')
  GROUP BY ref.mes
$$;
REVOKE EXECUTE ON FUNCTION public.contabil_simples_resumo() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.contabil_simples_resumo() TO authenticated, service_role;