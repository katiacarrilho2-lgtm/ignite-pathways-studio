CREATE TABLE public.venda_repasses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  installment_id uuid UNIQUE REFERENCES public.installments(id) ON DELETE CASCADE,
  application_id uuid UNIQUE REFERENCES public.enrollment_applications(id) ON DELETE CASCADE,
  lead_id uuid UNIQUE REFERENCES public.crm_leads(id) ON DELETE CASCADE,
  repasse_cents integer NOT NULL CHECK (repasse_cents > 0),
  account_id uuid DEFAULT public.current_account_id(),
  created_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT venda_repasses_um_vinculo CHECK (num_nonnulls(installment_id, application_id, lead_id) = 1)
);

COMMENT ON TABLE public.venda_repasses IS 'Repasse à faculdade parceira por venda. Somente equipe do painel; nunca exposto ao aluno. Líquido = valor pago - repasse_cents.';

GRANT SELECT, INSERT, UPDATE, DELETE ON public.venda_repasses TO authenticated;
GRANT ALL ON public.venda_repasses TO service_role;

ALTER TABLE public.venda_repasses ENABLE ROW LEVEL SECURITY;

CREATE POLICY venda_repasses_staff_read ON public.venda_repasses FOR SELECT TO authenticated
  USING ((select public.is_staff((select auth.uid()))) AND public.account_visible(account_id));
CREATE POLICY venda_repasses_staff_insert ON public.venda_repasses FOR INSERT TO authenticated
  WITH CHECK ((select public.is_staff((select auth.uid()))) AND public.account_can_write(account_id));
CREATE POLICY venda_repasses_staff_update ON public.venda_repasses FOR UPDATE TO authenticated
  USING ((select public.is_staff((select auth.uid()))) AND public.account_visible(account_id))
  WITH CHECK ((select public.is_staff((select auth.uid()))) AND public.account_can_write(account_id));
CREATE POLICY venda_repasses_staff_delete ON public.venda_repasses FOR DELETE TO authenticated
  USING ((select public.is_staff((select auth.uid()))) AND public.account_visible(account_id));

CREATE TRIGGER venda_repasses_updated_at BEFORE UPDATE ON public.venda_repasses
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();