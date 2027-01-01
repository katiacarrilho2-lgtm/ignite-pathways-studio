-- 1) Quem é Contador: tem a permissão própria e não é super admin.
CREATE OR REPLACE FUNCTION public.is_contador(_user_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_permissions WHERE user_id = _user_id AND permission = 'acesso_contador')
     AND NOT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = 'super_admin')
$$;
REVOKE EXECUTE ON FUNCTION public.is_contador(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_contador(uuid) TO authenticated, service_role;

-- 2) Registro de atividades (somente inserção pelo servidor; leitura só de administradores).
CREATE TABLE public.activity_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  user_name text,
  acao text NOT NULL,
  detalhes text,
  account_id uuid NOT NULL DEFAULT public.current_account_id(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX activity_log_account_created_idx ON public.activity_log (account_id, created_at DESC);
CREATE INDEX activity_log_user_idx ON public.activity_log (user_id);
GRANT SELECT ON public.activity_log TO authenticated;
GRANT ALL ON public.activity_log TO service_role;
ALTER TABLE public.activity_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read activity log" ON public.activity_log
  FOR SELECT TO authenticated
  USING (
    ((SELECT public.has_role((SELECT auth.uid()), 'super_admin')) OR (SELECT public.has_role((SELECT auth.uid()), 'admin')))
    AND public.account_visible(account_id)
  );

CREATE OR REPLACE FUNCTION public.contador_log(_acao text, _detalhes text)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _uid uuid := auth.uid();
  _nome text;
BEGIN
  IF _uid IS NULL OR NOT public.is_contador(_uid) THEN RETURN; END IF;
  SELECT COALESCE(NULLIF(p.display_name, ''), p.username, p.email) INTO _nome FROM public.profiles p WHERE p.user_id = _uid;
  INSERT INTO public.activity_log (user_id, user_name, acao, detalhes)
  VALUES (_uid, _nome, _acao, NULLIF(left(btrim(COALESCE(_detalhes, '')), 500), ''));
END;
$$;
REVOKE EXECUTE ON FUNCTION public.contador_log(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.contador_log(text, text) TO service_role;

-- Ações que a tela registra (entrada, páginas e documentos). Quem não é Contador é ignorado.
CREATE OR REPLACE FUNCTION public.contador_registrar_atividade(_acao text, _detalhes text DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF _acao NOT IN ('login', 'pagina_aberta', 'pagina_bloqueada', 'documento_visualizado', 'documento_baixado') THEN
    RAISE EXCEPTION 'Ação inválida';
  END IF;
  PERFORM public.contador_log(_acao, _detalhes);
END;
$$;
REVOKE EXECUTE ON FUNCTION public.contador_registrar_atividade(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.contador_registrar_atividade(text, text) TO authenticated, service_role;

-- 3) Financeiro somente leitura.
CREATE POLICY "Contador reads finance entries" ON public.finance_entries
  FOR SELECT TO authenticated USING ((SELECT public.is_contador((SELECT auth.uid()))));
CREATE POLICY "Contador reads installments" ON public.installments
  FOR SELECT TO authenticated USING ((SELECT public.is_contador((SELECT auth.uid()))));
CREATE POLICY "Contador reads company settings" ON public.company_settings
  FOR SELECT TO authenticated USING ((SELECT public.is_contador((SELECT auth.uid()))));

-- Nome do aluno e curso de cada parcela, sem abrir a ficha do aluno ao Contador.
CREATE OR REPLACE FUNCTION public.contador_financeiro_alunos(_enrollment_ids uuid[])
RETURNS TABLE (enrollment_id uuid, student_name text, course_title text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT e.id, COALESCE(NULLIF(p.display_name, ''), sp.full_name), c.title
  FROM public.enrollments e
  LEFT JOIN public.profiles p ON p.user_id = e.user_id
  LEFT JOIN public.student_profiles sp ON sp.user_id = e.user_id
  LEFT JOIN public.courses c ON c.id = e.course_id
  WHERE e.id = ANY (_enrollment_ids)
    AND public.is_contador(auth.uid())
    AND public.account_visible(e.account_id)
    AND EXISTS (SELECT 1 FROM public.installments i WHERE i.enrollment_id = e.id)
$$;
REVOKE EXECUTE ON FUNCTION public.contador_financeiro_alunos(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.contador_financeiro_alunos(uuid[]) TO authenticated, service_role;

-- 4) Documentos contábeis: o Contador só lê (abrir/baixar).
CREATE POLICY "Contador reads contabil documents" ON public.internal_documents
  FOR SELECT TO authenticated
  USING (
    (SELECT public.is_contador((SELECT auth.uid())))
    AND categoria = ANY (ARRAY['contrato_social','nf_emitidas','nf_recebidas','certidoes','impostos_guias','contabil_contratos','contabil_outros'])
  );

ALTER POLICY materials_read_scope ON public.internal_documents
  USING (
    (
      public.has_permission(auth.uid(), 'mod_documentos_internos'::public.app_permission)
      OR public.has_permission(auth.uid(), 'manage_courses'::public.app_permission)
      OR public.has_permission(auth.uid(), 'manage_users'::public.app_permission)
      OR (
        (SELECT public.is_contador((SELECT auth.uid())))
        AND categoria = ANY (ARRAY['contrato_social','nf_emitidas','nf_recebidas','certidoes','impostos_guias','contabil_contratos','contabil_outros'])
      )
    )
    AND ((NOT restrito) OR public.has_permission(auth.uid(), 'manage_users'::public.app_permission))
  );

ALTER POLICY contabil_docs_finance_only ON public.internal_documents
  USING (
    (categoria <> ALL (ARRAY['contrato_social','nf_emitidas','nf_recebidas','certidoes','impostos_guias','contabil_contratos','contabil_outros']))
    OR (SELECT public.has_permission((SELECT auth.uid()), 'manage_courses'::public.app_permission))
    OR (SELECT public.is_contador((SELECT auth.uid())))
  );

CREATE POLICY "Contador reads contabil files" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'internal-docs'
    AND (SELECT public.is_contador((SELECT auth.uid())))
    AND EXISTS (
      SELECT 1 FROM public.internal_documents d
      WHERE d.file_path = objects.name
        AND d.categoria = ANY (ARRAY['contrato_social','nf_emitidas','nf_recebidas','certidoes','impostos_guias','contabil_contratos','contabil_outros'])
    )
  );

-- 5) Checklist contábil: o Contador abre o mês, marca e anota — não apaga nem renomeia itens.
CREATE POLICY "Contador reads contabil checklist" ON public.contabil_checklist
  FOR SELECT TO authenticated USING ((SELECT public.is_contador((SELECT auth.uid()))));
CREATE POLICY "Contador opens contabil checklist month" ON public.contabil_checklist
  FOR INSERT TO authenticated WITH CHECK ((SELECT public.is_contador((SELECT auth.uid()))));
CREATE POLICY "Contador marks contabil checklist" ON public.contabil_checklist
  FOR UPDATE TO authenticated
  USING ((SELECT public.is_contador((SELECT auth.uid()))))
  WITH CHECK ((SELECT public.is_contador((SELECT auth.uid()))));

CREATE OR REPLACE FUNCTION public.contabil_checklist_contador_guard()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF public.is_contador(auth.uid()) THEN
    NEW.titulo := OLD.titulo;
    NEW.item_chave := OLD.item_chave;
    NEW.competencia := OLD.competencia;
    NEW.account_id := OLD.account_id;
    NEW.created_by := OLD.created_by;
    NEW.created_at := OLD.created_at;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER contabil_checklist_contador_guard
  BEFORE UPDATE ON public.contabil_checklist
  FOR EACH ROW EXECUTE FUNCTION public.contabil_checklist_contador_guard();

CREATE OR REPLACE FUNCTION public.contabil_checklist_contador_audit()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT public.is_contador(auth.uid()) THEN RETURN NULL; END IF;
  IF NEW.concluido IS DISTINCT FROM OLD.concluido THEN
    PERFORM public.contador_log(
      CASE WHEN NEW.concluido THEN 'checklist_marcado' ELSE 'checklist_desmarcado' END,
      NEW.competencia || ': ' || NEW.titulo);
  END IF;
  IF NEW.observacao IS DISTINCT FROM OLD.observacao THEN
    PERFORM public.contador_log('checklist_observacao',
      NEW.competencia || ': ' || NEW.titulo || ' — ' || COALESCE(NULLIF(NEW.observacao, ''), '(observação apagada)'));
  END IF;
  RETURN NULL;
END;
$$;
CREATE TRIGGER contabil_checklist_contador_audit
  AFTER UPDATE ON public.contabil_checklist
  FOR EACH ROW EXECUTE FUNCTION public.contabil_checklist_contador_audit();

CREATE OR REPLACE FUNCTION public.contabil_checklist_contador_audit_insert()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _mes text;
  _n integer;
BEGIN
  IF NOT public.is_contador(auth.uid()) THEN RETURN NULL; END IF;
  SELECT min(competencia), count(*) INTO _mes, _n FROM novos;
  IF _n > 0 THEN
    PERFORM public.contador_log('checklist_gerado', _mes || ' (' || _n || ' itens)');
  END IF;
  RETURN NULL;
END;
$$;
CREATE TRIGGER contabil_checklist_contador_audit_insert
  AFTER INSERT ON public.contabil_checklist
  REFERENCING NEW TABLE AS novos
  FOR EACH STATEMENT EXECUTE FUNCTION public.contabil_checklist_contador_audit_insert();

REVOKE EXECUTE ON FUNCTION public.contabil_checklist_contador_guard() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.contabil_checklist_contador_audit() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.contabil_checklist_contador_audit_insert() FROM PUBLIC, anon, authenticated;