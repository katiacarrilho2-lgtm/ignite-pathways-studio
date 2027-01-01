CREATE TABLE public.course_packages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid DEFAULT public.current_account_id(),
  name text NOT NULL,
  description text,
  reference_price_cents int CHECK (reference_price_cents IS NULL OR reference_price_cents >= 0),
  active boolean NOT NULL DEFAULT true,
  created_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_course_packages_account ON public.course_packages (account_id, name);

CREATE TABLE public.course_package_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  package_id uuid NOT NULL REFERENCES public.course_packages(id) ON DELETE CASCADE,
  course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  sort_order int NOT NULL DEFAULT 0,
  UNIQUE (package_id, course_id)
);
CREATE INDEX idx_course_package_items_course ON public.course_package_items (course_id);

CREATE TABLE public.course_package_grants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid DEFAULT public.current_account_id(),
  package_id uuid NOT NULL REFERENCES public.course_packages(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  granted_by uuid DEFAULT auth.uid(),
  courses_created int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_course_package_grants_package ON public.course_package_grants (package_id);
CREATE INDEX idx_course_package_grants_user ON public.course_package_grants (user_id, created_at DESC);
CREATE INDEX idx_course_package_grants_account ON public.course_package_grants (account_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.course_packages, public.course_package_items TO authenticated;
GRANT SELECT ON public.course_package_grants TO authenticated;
GRANT ALL ON public.course_packages, public.course_package_items, public.course_package_grants TO service_role;

ALTER TABLE public.course_packages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_package_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_package_grants ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff manage course packages" ON public.course_packages
  FOR ALL TO authenticated
  USING ((select public.has_permission((select auth.uid()), 'manage_courses')) OR (select public.has_permission((select auth.uid()), 'manage_users')))
  WITH CHECK ((select public.has_permission((select auth.uid()), 'manage_courses')) OR (select public.has_permission((select auth.uid()), 'manage_users')));
CREATE POLICY "account_isolation_course_packages" ON public.course_packages
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (public.account_visible(account_id))
  WITH CHECK (public.account_can_write(account_id));

CREATE POLICY "Staff manage course package items" ON public.course_package_items
  FOR ALL TO authenticated
  USING (((select public.has_permission((select auth.uid()), 'manage_courses')) OR (select public.has_permission((select auth.uid()), 'manage_users')))
         AND package_id IN (SELECT id FROM public.course_packages))
  WITH CHECK (((select public.has_permission((select auth.uid()), 'manage_courses')) OR (select public.has_permission((select auth.uid()), 'manage_users')))
         AND package_id IN (SELECT id FROM public.course_packages));

CREATE POLICY "Staff view course package grants" ON public.course_package_grants
  FOR SELECT TO authenticated
  USING ((select public.has_permission((select auth.uid()), 'manage_courses')) OR (select public.has_permission((select auth.uid()), 'manage_users')));
CREATE POLICY "account_isolation_course_package_grants" ON public.course_package_grants
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (public.account_visible(account_id))
  WITH CHECK (public.account_can_write(account_id));

CREATE TRIGGER course_packages_set_updated_at BEFORE UPDATE ON public.course_packages
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE FUNCTION public.pacote_liberar(_package_id uuid, _user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_pkg public.course_packages%ROWTYPE;
  v_acc uuid;
  v_total int;
  v_created int;
BEGIN
  IF v_uid IS NULL OR NOT (public.has_permission(v_uid, 'manage_courses') OR public.has_permission(v_uid, 'manage_users')) THEN
    RAISE EXCEPTION 'Você não tem permissão para liberar pacotes.' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_pkg FROM public.course_packages WHERE id = _package_id AND public.account_visible(account_id);
  IF NOT FOUND THEN RAISE EXCEPTION 'Pacote não encontrado.'; END IF;
  IF NOT v_pkg.active THEN RAISE EXCEPTION 'Este pacote está inativo.'; END IF;
  IF _user_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.profiles WHERE user_id = _user_id) THEN
    RAISE EXCEPTION 'Aluno não encontrado.';
  END IF;
  SELECT count(*) INTO v_total FROM public.course_package_items WHERE package_id = _package_id;
  IF v_total = 0 THEN RAISE EXCEPTION 'Este pacote não tem cursos.'; END IF;

  v_acc := COALESCE(public.current_account_id(), public.account_root_id());

  WITH ins AS (
    INSERT INTO public.enrollments (user_id, course_id, status, account_id)
    SELECT _user_id, i.course_id, 'active', v_acc
    FROM public.course_package_items i
    WHERE i.package_id = _package_id
    ORDER BY i.sort_order
    ON CONFLICT (user_id, course_id) DO NOTHING
    RETURNING 1
  )
  SELECT count(*) INTO v_created FROM ins;

  INSERT INTO public.course_package_grants (account_id, package_id, user_id, granted_by, courses_created)
  VALUES (v_acc, _package_id, _user_id, v_uid, v_created);

  RETURN jsonb_build_object('created', v_created, 'already', v_total - v_created);
END;
$$;
REVOKE EXECUTE ON FUNCTION public.pacote_liberar(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pacote_liberar(uuid, uuid) TO authenticated, service_role;