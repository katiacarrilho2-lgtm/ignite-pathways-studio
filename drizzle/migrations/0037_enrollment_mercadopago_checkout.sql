CREATE TABLE public.enrollment_mp_payments (
 id uuid PRIMARY KEY,
 application_id uuid NOT NULL UNIQUE REFERENCES public.enrollment_applications(id) ON DELETE CASCADE,
 account_id uuid NOT NULL,
 token_hash text NOT NULL,
 amount_cents integer NOT NULL DEFAULT 129000,
 currency text NOT NULL DEFAULT 'BRL',
 status text NOT NULL DEFAULT 'pending',
 mp_payment_id text UNIQUE,
 preference_id text,
 checkout_url text,
 attempt integer NOT NULL DEFAULT 1,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.enrollment_mp_payments TO authenticated;
GRANT ALL ON public.enrollment_mp_payments TO service_role;
ALTER TABLE public.enrollment_mp_payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY enrollment_mp_staff_read ON public.enrollment_mp_payments FOR SELECT TO authenticated USING ((select public.is_staff((select auth.uid()))) AND public.account_visible(account_id));
CREATE INDEX enrollment_mp_account_idx ON public.enrollment_mp_payments(account_id,created_at DESC);
CREATE FUNCTION public.enrollment_mp_register(_id uuid, _token_hash text, _application jsonb) RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE existing public.enrollment_mp_payments; a public.enrollment_applications;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended(_id::text,0));
 SELECT * INTO existing FROM public.enrollment_mp_payments WHERE id=_id;
 IF FOUND THEN
  IF existing.token_hash <> _token_hash THEN RAISE EXCEPTION 'Invalid payment access'; END IF;
  RETURN existing.id;
 END IF;
 SELECT * INTO a FROM jsonb_populate_record(NULL::public.enrollment_applications, _application);
 INSERT INTO public.enrollment_applications(id,course_id,course_title,full_name,cpf,birth_date,rg,rg_issuer,rg_issue_date,naturalidade,father_name,mother_name,cep,street,neighborhood,city,state,phone,email,schooling,graduation_year,institution,payment_method,notes,source,promo_code,course_modality,custom_data,account_id,submitted_by)
 VALUES (_id,a.course_id,a.course_title,a.full_name,a.cpf,a.birth_date,a.rg,a.rg_issuer,a.rg_issue_date,a.naturalidade,a.father_name,a.mother_name,a.cep,a.street,a.neighborhood,a.city,a.state,a.phone,a.email,a.schooling,a.graduation_year,a.institution,a.payment_method,a.notes,a.source,a.promo_code,a.course_modality,coalesce(a.custom_data,'{}'::jsonb),'00000000-0000-0000-0000-000000000001',a.submitted_by);
 INSERT INTO public.enrollment_mp_payments(id,application_id,account_id,token_hash) VALUES (_id,_id,'00000000-0000-0000-0000-000000000001',_token_hash);
 RETURN _id;
END $$;
REVOKE ALL ON FUNCTION public.enrollment_mp_register(uuid,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.enrollment_mp_register(uuid,text,jsonb) TO service_role;
CREATE FUNCTION public.enrollment_mp_confirm(_id uuid,_payment_id text,_status text,_amount_cents integer,_currency text) RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE p public.enrollment_mp_payments;
BEGIN
 SELECT * INTO p FROM public.enrollment_mp_payments WHERE id=_id FOR UPDATE;
 IF NOT FOUND THEN RETURN false; END IF;
 IF _amount_cents <> p.amount_cents OR _currency <> p.currency THEN RETURN false; END IF;
 IF _status='approved' AND p.status='pending' THEN
  UPDATE public.enrollment_mp_payments SET status='paid',mp_payment_id=_payment_id,updated_at=now() WHERE id=_id;
  UPDATE public.enrollment_applications SET paid_at=now(),paid_amount_cents=p.amount_cents WHERE id=p.application_id AND paid_at IS NULL;
  RETURN true;
 ELSIF _status IN ('refunded','charged_back') AND p.status='paid' AND p.mp_payment_id=_payment_id THEN
  UPDATE public.enrollment_mp_payments SET status=_status,updated_at=now() WHERE id=_id;
  UPDATE public.enrollment_applications SET paid_at=NULL,paid_amount_cents=NULL WHERE id=p.application_id AND paid_amount_cents=p.amount_cents;
  RETURN true;
 END IF;
 RETURN false;
END $$;
REVOKE ALL ON FUNCTION public.enrollment_mp_confirm(uuid,text,text,integer,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.enrollment_mp_confirm(uuid,text,text,integer,text) TO service_role;