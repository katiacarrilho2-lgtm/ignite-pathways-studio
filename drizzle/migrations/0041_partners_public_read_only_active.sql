DROP POLICY IF EXISTS "Partners are publicly readable" ON public.partners;
DROP POLICY IF EXISTS "Admins manage partners" ON public.partners;

CREATE POLICY "Visitors read active partners" ON public.partners
  FOR SELECT TO anon
  USING (active = true);

CREATE POLICY "Signed-in read active partners, admins read all" ON public.partners
  FOR SELECT TO authenticated
  USING (
    active = true
    OR (select public.has_role((select auth.uid()), 'admin'::app_role))
    OR (select public.has_role((select auth.uid()), 'super_admin'::app_role))
    OR (select public.has_permission((select auth.uid()), 'mod_parceiros'::app_permission))
  );

CREATE POLICY "Admins insert partners" ON public.partners
  FOR INSERT TO authenticated
  WITH CHECK (
    (select public.has_role((select auth.uid()), 'admin'::app_role))
    OR (select public.has_role((select auth.uid()), 'super_admin'::app_role))
  );

CREATE POLICY "Admins update partners" ON public.partners
  FOR UPDATE TO authenticated
  USING (
    (select public.has_role((select auth.uid()), 'admin'::app_role))
    OR (select public.has_role((select auth.uid()), 'super_admin'::app_role))
  )
  WITH CHECK (
    (select public.has_role((select auth.uid()), 'admin'::app_role))
    OR (select public.has_role((select auth.uid()), 'super_admin'::app_role))
  );

CREATE POLICY "Admins delete partners" ON public.partners
  FOR DELETE TO authenticated
  USING (
    (select public.has_role((select auth.uid()), 'admin'::app_role))
    OR (select public.has_role((select auth.uid()), 'super_admin'::app_role))
  );