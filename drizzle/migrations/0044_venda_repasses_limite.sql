CREATE OR REPLACE FUNCTION public.venda_repasses_check_limite()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_venda integer;
BEGIN
  IF NEW.installment_id IS NOT NULL THEN
    SELECT COALESCE(valor_final_cents, valor_cents) INTO v_venda FROM public.installments WHERE id = NEW.installment_id;
  ELSIF NEW.application_id IS NOT NULL THEN
    SELECT paid_amount_cents INTO v_venda FROM public.enrollment_applications WHERE id = NEW.application_id;
  ELSE
    SELECT valor_cents INTO v_venda FROM public.crm_leads WHERE id = NEW.lead_id;
  END IF;
  IF NEW.repasse_cents > COALESCE(v_venda, 0) THEN
    RAISE EXCEPTION 'O repasse não pode ser maior que o valor da venda.' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.venda_repasses_check_limite() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER venda_repasses_limite BEFORE INSERT OR UPDATE ON public.venda_repasses
  FOR EACH ROW EXECUTE FUNCTION public.venda_repasses_check_limite();