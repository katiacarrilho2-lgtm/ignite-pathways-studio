CREATE TABLE public.training_quiz_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  course_id uuid NOT NULL,
  lesson_id uuid NOT NULL,
  score integer NOT NULL,
  passing_score integer NOT NULL,
  passed boolean NOT NULL,
  answers jsonb NOT NULL DEFAULT '[]'::jsonb,
  wrong_questions jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.training_quiz_attempts TO authenticated;
GRANT ALL ON public.training_quiz_attempts TO service_role;
ALTER TABLE public.training_quiz_attempts ENABLE ROW LEVEL SECURITY;
CREATE INDEX training_quiz_attempts_user_idx ON public.training_quiz_attempts (user_id, created_at DESC);
CREATE INDEX training_quiz_attempts_course_idx ON public.training_quiz_attempts (course_id);
CREATE POLICY "Own or admin view training attempts" ON public.training_quiz_attempts FOR SELECT TO authenticated
USING (user_id = (select auth.uid())
  OR (select public.has_role((select auth.uid()), 'admin'))
  OR (select public.has_role((select auth.uid()), 'super_admin')));

-- Quiz lessons of training courses can only be completed through the grading function.
CREATE OR REPLACE FUNCTION public.is_training_quiz_lesson(_lesson_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM course_lessons l JOIN course_sections s ON s.id = l.section_id JOIN courses c ON c.id = s.course_id
    WHERE l.id = _lesson_id AND l.lesson_type = 'quiz' AND c.is_treinamento = true)
$$;
CREATE POLICY "Training quizzes only via grading" ON public.lesson_progress AS RESTRICTIVE FOR INSERT TO authenticated
WITH CHECK (NOT public.is_training_quiz_lesson(lesson_id));
CREATE POLICY "Training quizzes only via grading upd" ON public.lesson_progress AS RESTRICTIVE FOR UPDATE TO authenticated
USING (NOT public.is_training_quiz_lesson(lesson_id)) WITH CHECK (NOT public.is_training_quiz_lesson(lesson_id));

CREATE OR REPLACE FUNCTION public.treinamento_iniciar(_course_id uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid(); _id uuid;
BEGIN
  IF _uid IS NULL OR NOT public.has_permission(_uid, 'mod_treinamentos') THEN RAISE EXCEPTION 'Sem permissão de treinamentos'; END IF;
  IF NOT EXISTS (SELECT 1 FROM courses WHERE id = _course_id AND is_treinamento = true) THEN RAISE EXCEPTION 'Curso não é treinamento interno'; END IF;
  SELECT id INTO _id FROM enrollments WHERE user_id = _uid AND course_id = _course_id;
  IF _id IS NULL THEN
    INSERT INTO enrollments (user_id, course_id, notes) VALUES (_uid, _course_id, 'treinamento_interno') RETURNING id INTO _id;
  END IF;
  RETURN _id;
END $$;

CREATE OR REPLACE FUNCTION public.treinamento_responder_quiz(_lesson_id uuid, _answers jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid(); _course uuid; _content jsonb; _pass int; _qs jsonb; _n int; _ok int := 0; _wrong jsonb := '[]'::jsonb;
  _i int; _corr int; _score int; _passed boolean; _sec_order int; _les_order int;
BEGIN
  IF _uid IS NULL OR NOT public.has_permission(_uid, 'mod_treinamentos') THEN RAISE EXCEPTION 'Sem permissão de treinamentos'; END IF;
  SELECT c.id, l.content, coalesce(l.passing_score, 80), s.sort_order, l.sort_order INTO _course, _content, _pass, _sec_order, _les_order
    FROM course_lessons l JOIN course_sections s ON s.id = l.section_id JOIN courses c ON c.id = s.course_id
    WHERE l.id = _lesson_id AND l.lesson_type = 'quiz' AND c.is_treinamento = true;
  IF _course IS NULL THEN RAISE EXCEPTION 'Quiz de treinamento não encontrado'; END IF;
  IF NOT EXISTS (SELECT 1 FROM enrollments WHERE user_id = _uid AND course_id = _course) THEN RAISE EXCEPTION 'Treinamento não iniciado'; END IF;
  -- earlier quizzes must be passed first
  IF EXISTS (SELECT 1 FROM course_lessons l JOIN course_sections s ON s.id = l.section_id
      WHERE s.course_id = _course AND l.lesson_type = 'quiz' AND l.id <> _lesson_id
        AND (s.sort_order < _sec_order OR (s.sort_order = _sec_order AND l.sort_order < _les_order))
        AND NOT EXISTS (SELECT 1 FROM lesson_progress p WHERE p.user_id = _uid AND p.lesson_id = l.id AND p.completed)) THEN
    RAISE EXCEPTION 'Conclua os quizzes anteriores primeiro';
  END IF;
  _qs := coalesce(_content->'questions', _content->'quiz', '[]'::jsonb);
  _n := jsonb_array_length(_qs);
  IF _n = 0 THEN RAISE EXCEPTION 'Quiz sem perguntas'; END IF;
  FOR _i IN 0.._n-1 LOOP
    _corr := coalesce((_qs->_i->>'correct')::int, (_qs->_i->>'answer')::int, 0);
    IF (_answers->>_i) IS NOT NULL AND (_answers->>_i)::int = _corr THEN _ok := _ok + 1;
    ELSE _wrong := _wrong || to_jsonb(_i); END IF;
  END LOOP;
  _score := round(_ok * 100.0 / _n);
  _passed := _score >= _pass;
  INSERT INTO training_quiz_attempts (user_id, course_id, lesson_id, score, passing_score, passed, answers, wrong_questions)
    VALUES (_uid, _course, _lesson_id, _score, _pass, _passed, _answers, _wrong);
  IF _passed THEN
    INSERT INTO lesson_progress (user_id, lesson_id, completed, score, completed_at) VALUES (_uid, _lesson_id, true, _score, now())
    ON CONFLICT (user_id, lesson_id) DO UPDATE SET completed = true, score = greatest(coalesce(lesson_progress.score,0), excluded.score), completed_at = coalesce(lesson_progress.completed_at, now());
  END IF;
  RETURN jsonb_build_object('score', _score, 'passed', _passed, 'passing_score', _pass, 'wrong', _wrong);
END $$;

REVOKE EXECUTE ON FUNCTION public.treinamento_iniciar(uuid) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.treinamento_responder_quiz(uuid, jsonb) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.treinamento_iniciar(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.treinamento_responder_quiz(uuid, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_training_quiz_lesson(uuid) TO authenticated;