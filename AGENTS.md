<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Regras técnicas

- Installability is manifest-only with `/app` as the stable entry point; reuse website authentication and permissions, without service workers or offline caches.

- Declare React hooks before conditional returns in shared pages and campaign banners so loading and visibility transitions keep render order stable.

- Uploaded lesson videos use the existing private `course-videos` bucket and `course_lessons.video_path` across all lesson types; shared `UploadedLessonVideo` playback uses signed URLs so editor, preview and student views stay consistent without public storage.

- Ilustrações de aula por IA passam pela Edge Function `generate-lesson-image` (gateway Lovable AI, modelo `openai/gpt-image-2.5-sunburst`, SSE) e são salvas no bucket `course-images` via `uploadDataUrlAsImage` — a chave de IA nunca vai para o navegador.
- Landing /refrigeracao reads site_settings section pagina_refrigeracao (editable in /admin/site-refrigeracao); payment buttons are owner-pasted InfinitePay links, no API integration.
- Keep campaign combo enrollment/payment resolution in a shared helper so landing links and previously shared enrollment URLs use the same checkout destination without affecting other courses.
- Campaign Mercado Pago checkout uses `enrollment-mp` with per-form capability hashes and service-only transactional RPCs; confirm via webhook and return lookup against provider amounts, marking the existing form paid without automatic academic enrollment. Legacy direct-token payments and other courses remain unchanged.

- Internal training courses (`courses.is_treinamento`) open in the real `CursoPlayer` via `/admin/treinamentos/curso/:enrollmentId`; quizzes are graded server-side by `treinamento_responder_quiz` (attempts in `training_quiz_attempts`, sequential gating, per-lesson `passing_score`) so staff progress cannot be faked; other courses keep client grading.
- Student installment payments via InfinitePay use `installment-infinitepay` (link per installment, order_nsu = installment id, reused while amount unchanged) and `installment-infinitepay-webhook`, which confirms with InfinitePay `payment_check` and the amount before marking paid — never trust the webhook body.

- First student access uses server-controlled auth app_metadata.must_change_password, verified with getUser before rendering the student outlet; only the self-service password function clears it after Auth accepts the new password, preserving leaked-password protection.
- Sale repasse to the partner college lives only in the staff-only `venda_repasses` table (one row per installment, application or CRM lead; net = paid − repasse, computed in `src/lib/repasse.ts`), never as a column on `installments`, `enrollment_applications` or `crm_leads`, because students and affiliates can read their own rows there.
- Accounting documents reuse `internal_documents` + the private `internal-docs` bucket; their category keys live in `src/lib/contabil.ts` and are mirrored in the restrictive `contabil_docs_finance_only` policy (finance access = `manage_courses`), so a new accounting folder must be added in both places or it leaks to Documentos Internos.
- The accountant role is the dedicated `acesso_contador` permission on a `viewer` base role (never `manage_courses` or staff roles): `is_contador()` policies give read-only access to finance and accounting documents plus checklist marking, student names reach it only through `contador_financeiro_alunos`, and the allowed pages live in `src/lib/contador.ts`; its actions are written to the insert-protected `activity_log` (checklist changes by database triggers), so any new accountant-visible page or write must be added in both the database rules and that file.
- The accountant account is created only through `admin-create-user` with `{ contador: true }` (reserved username `002`, server-generated temporary password returned once, `must_change_password` enforced in `AdminLayout` and re-armed by `admin-reset-password`); never accept or persist a client-supplied password for it.
