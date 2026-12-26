import { useEffect, useRef, useState, useCallback } from "react";
import { useParams, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Plus, Trash2, Pencil, ArrowLeft, GripVertical, ChevronDown, ChevronRight, ArrowUp, ArrowDown,
  Video, FileText, HelpCircle, RotateCw, Rows, Upload, Loader2, Eye, Send, Lock,
  Sparkles, Download, Image as ImageIcon, Square,
} from "lucide-react";
import { toast } from "sonner";
import { RequirePermission } from "@/components/admin/AdminLayout";
import { useAuth } from "@/hooks/useAuth";
import { Link as RLink } from "react-router-dom";
import { ImageDropZone } from "@/components/admin/ImageDropZone";
import { RichTextEditor } from "@/components/admin/RichTextEditor";
import { LessonAttachmentsEditor, type Attachment } from "@/components/admin/LessonAttachmentsEditor";
import { AiGenerateDialog, type AiOptions } from "@/components/admin/AiGenerateDialog";
import { LessonImageAiDialog } from "@/components/admin/LessonImageAiDialog";
import { LessonImageGenDialog } from "@/components/admin/LessonImageGenDialog";
import { YoutubePickerDialog, type YoutubeVideo } from "@/components/admin/YoutubePickerDialog";
function extractYtId(raw: string): string | null {
  const s = raw.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(s)) return s;
  try {
    const u = new URL(s.startsWith("http") ? s : `https://${s}`);
    const host = u.hostname.replace(/^www\./, "").replace(/^m\./, "");
    if (host === "youtu.be") return u.pathname.slice(1).split("/")[0] || null;
    if (host.endsWith("youtube.com") || host.endsWith("youtube-nocookie.com")) {
      const v = u.searchParams.get("v"); if (v) return v;
      const parts = u.pathname.split("/").filter(Boolean);
      const i = parts.findIndex(p => ["shorts", "embed", "live", "v"].includes(p));
      if (i >= 0 && parts[i + 1]) return parts[i + 1];
    }
  } catch { /* noop */ }
  return null;
}
import { exportCourseJson } from "@/lib/courseExport";
import { generateApostila } from "@/lib/apostila";
import { CourseCertificateDialog } from "@/components/admin/CourseCertificateDialog";
import { UploadedLessonVideo } from "@/components/aluno/UploadedLessonVideo";
import { moveLessonBy, persistLessonOrder, reorderLessonsById } from "@/lib/lessonOrder";

import { uploadCourseImage } from "@/lib/courseMedia";
import { supabase as sb } from "@/integrations/supabase/client";

const DRAFT_PREFIX = "lesson-draft:v1:";
const draftKeyFor = (e: Partial<Lesson> & { _new_section_id?: string } | null) =>
  !e ? null : e.id ? `${DRAFT_PREFIX}id:${e.id}` : `${DRAFT_PREFIX}new:${e.section_id}:${e.lesson_type}`;

const HISTORY_PREFIX = "lesson-history:v1:";
const HISTORY_MAX = 10;
const REPROCESS_NEXT_DELAY_MS = 15000;
const RATE_LIMIT_RETRY_DELAY_MS = 30000;
const MAX_REPROCESS_ATTEMPTS = 2;
type HistoryEntry = { savedAt: number; data: any };
const historyKeyFor = (lessonId?: string | null) => (lessonId ? `${HISTORY_PREFIX}${lessonId}` : null);
const readHistory = (lessonId?: string | null): HistoryEntry[] => {
  const k = historyKeyFor(lessonId); if (!k) return [];
  try { return JSON.parse(localStorage.getItem(k) || "[]") as HistoryEntry[]; } catch { return []; }
};
const pushHistory = (lessonId: string | undefined, data: any) => {
  const k = historyKeyFor(lessonId); if (!k) return;
  try {
    const list = readHistory(lessonId);
    const last = list[0];
    const snap = JSON.stringify(data);
    if (last && JSON.stringify(last.data) === snap) return;
    list.unshift({ savedAt: Date.now(), data });
    localStorage.setItem(k, JSON.stringify(list.slice(0, HISTORY_MAX)));
  } catch {/* quota */}
};

type Lesson = {
  id: string;
  section_id: string;
  title: string;
  lesson_type: "video" | "text" | "quiz" | "flip" | "accordion";
  sort_order: number;
  content: any;
  video_path: string | null;
  duration_seconds: number | null;
  passing_score: number;
};
type Section = { id: string; course_id: string; title: string; sort_order: number; ai_meta?: any; lessons: Lesson[] };

const TYPE_META: Record<Lesson["lesson_type"], { icon: any; label: string }> = {
  video: { icon: Video, label: "Vídeo" },
  text: { icon: FileText, label: "Texto" },
  quiz: { icon: HelpCircle, label: "Quiz" },
  flip: { icon: RotateCw, label: "Cartões flip" },
  accordion: { icon: Rows, label: "Acordeão" },
};

type SortableLessonRowProps = {
  lesson: Lesson;
  index: number;
  total: number;
  isMaster: boolean;
  editingId?: string;
  disabled: boolean;
  onEdit: (lesson: Lesson) => void;
  onRemove: (lesson: Lesson) => void;
  onMove: (lessonId: string, direction: -1 | 1) => void;
  onGenerate: (lesson: Lesson) => void;
};

const SortableLessonRow = ({ lesson, index, total, isMaster, editingId, disabled, onEdit, onRemove, onMove, onGenerate }: SortableLessonRowProps) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: lesson.id, disabled });
  const T = TYPE_META[lesson.lesson_type].icon;
  const pending = lesson.content?.ai_pending === true;
  const err = lesson.content?.ai_error;
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      data-testid={`lesson-row-${lesson.id}`}
      className={`flex items-center gap-3 p-2 rounded-lg hover:bg-secondary/40 ${isDragging ? "relative z-10 opacity-60 bg-secondary" : ""}`}
    >
      <button
        type="button"
        aria-label={`Arrastar aula ${lesson.title}`}
        title="Arrastar para reordenar"
        disabled={disabled}
        className="p-1 text-muted-foreground cursor-grab active:cursor-grabbing disabled:cursor-not-allowed disabled:opacity-40"
        {...attributes}
        {...listeners}
      >
        <GripVertical className="size-4" />
      </button>
      <T className="size-4 text-primary" />
      <button onClick={() => onEdit(lesson)} className="flex-1 text-left text-sm font-medium hover:underline">{lesson.title}</button>
      {pending && <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 flex items-center gap-1"><Loader2 className="size-3 animate-spin" /> Gerando...</span>}
      {err && <span title={err} className="text-[10px] px-2 py-0.5 rounded-full bg-destructive/10 text-destructive">Falhou</span>}
      <span className="text-xs text-muted-foreground">{TYPE_META[lesson.lesson_type].label}</span>
      <Button size="icon" variant="ghost" className="size-7" aria-label={`Subir aula ${lesson.title}`} title="Subir aula" disabled={disabled || index === 0} onClick={() => onMove(lesson.id, -1)}>
        <ArrowUp className="size-3.5" />
      </Button>
      <Button size="icon" variant="ghost" className="size-7" aria-label={`Descer aula ${lesson.title}`} title="Descer aula" disabled={disabled || index === total - 1} onClick={() => onMove(lesson.id, 1)}>
        <ArrowDown className="size-3.5" />
      </Button>
      {isMaster && (
        <Button size="sm" variant="ghost" title={editingId === lesson.id ? "Aula em edição — feche para gerar com IA" : "Gerar com IA"}
          disabled={editingId === lesson.id}
          onClick={() => onGenerate(lesson)}>
          <Sparkles className="size-3.5 text-primary" />
        </Button>
      )}
      <Button size="sm" variant="ghost" onClick={() => onEdit(lesson)}><Pencil className="size-3.5" /></Button>
      <Button size="sm" variant="ghost" onClick={() => onRemove(lesson)} className="text-destructive"><Trash2 className="size-3.5" /></Button>
    </div>
  );
};

const pickContentHtml = (content: any = {}) => {
  const html = typeof content?.html === "string" && content.html.trim() ? content.html : "";
  if (html) return content.html;
  const body = typeof content?.body === "string" && content.body.trim() ? content.body : "";
  if (body) return content.body;
  const contentHtml = typeof content?.content_html === "string" && content.content_html.trim() ? content.content_html : "";
  return contentHtml ? content.content_html : "";
};

const normalizeQuizItem = (q: any) => ({
  question: String(q?.question ?? ""),
  options: Array.isArray(q?.options) ? q.options.map((o: any) => String(o)) : [],
  correct: Number.isFinite(Number(q?.correct ?? q?.answer)) ? Number(q?.correct ?? q?.answer) : 0,
  answer: Number.isFinite(Number(q?.answer ?? q?.correct)) ? Number(q?.answer ?? q?.correct) : 0,
  explanation: q?.explanation ? String(q.explanation) : "",
});

const normalizeLessonContentForSave = (lessonType: Lesson["lesson_type"] | undefined, content: any = {}) => {
  const base = content ?? {};
  const html = pickContentHtml(base);
  const normalized = html ? { ...base, html, body: html, content_html: html } : base;
  if (lessonType === "text" || lessonType === "video") {
    return normalized;
  }
  if (lessonType === "quiz") {
    const questions = (normalized.questions ?? normalized.quiz ?? []).map(normalizeQuizItem);
    return { ...normalized, questions, quiz: questions };
  }
  if (lessonType === "flip") {
    const items = normalized.items ?? normalized.flashcards ?? [];
    return { ...normalized, items, flashcards: items };
  }
  return normalized;
};

const Inner = () => {
  const { courseId } = useParams();
  const { isMaster } = useAuth();
  const [certOpen, setCertOpen] = useState(false);
  const [course, setCourse] = useState<{ title: string; passing_score: number; published: boolean; live_url: string | null; live_label: string | null } | null>(null);
  const [sections, setSections] = useState<Section[]>([]);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [editing, setEditing] = useState<Partial<Lesson> & { _new_section_id?: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [reorderingSectionId, setReorderingSectionId] = useState<string | null>(null);
  const [originalSnapshot, setOriginalSnapshot] = useState<string>("");
  const [autoSavedAt, setAutoSavedAt] = useState<Date | null>(null);
  const dirty = !!editing && JSON.stringify(editing) !== originalSnapshot;
  const dirtyRef = useRef(false);
  useEffect(() => { dirtyRef.current = dirty; }, [dirty]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyList, setHistoryList] = useState<HistoryEntry[]>([]);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [aiTarget, setAiTarget] = useState<{ kind: "lesson"; lessonId: string; title: string } | { kind: "module"; sectionId: string; title: string } | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [imgAiTarget, setImgAiTarget] = useState<{ lessonId: string; title: string } | null>(null);
  const [imgAiBusy, setImgAiBusy] = useState(false);
  const [imgGenOpen, setImgGenOpen] = useState(false);
  const [ytPickerOpen, setYtPickerOpen] = useState(false);
  const [pasteVideoUrl, setPasteVideoUrl] = useState("");
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const [reprocessingFailures, setReprocessingFailures] = useState(false);
  const [cancellingGeneration, setCancellingGeneration] = useState(false);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  // uploadingImg keeps the dropzone hint state in sync with the upload
  void uploadingImg;

  const load = async (opts?: { force?: boolean }) => {
    if (!courseId) return;
    // Bloqueia revalidação automática se houver alterações não salvas no editor
    if (dirtyRef.current && !opts?.force) {
      console.warn("[builder] load() ignorado — há alterações não salvas no editor.");
      return;
    }
    const [{ data: c }, { data: ss }, { data: ls }] = await Promise.all([
      supabase.from("courses").select("title, passing_score, published, live_url, live_label").eq("id", courseId).maybeSingle(),
      supabase.from("course_sections").select("*").eq("course_id", courseId).order("sort_order"),
      supabase.from("course_lessons").select("*").order("sort_order"),
    ]);
    setCourse(c as any);
    const sList = (ss ?? []).map((s: any) => ({ ...s, lessons: (ls ?? []).filter((l: any) => l.section_id === s.id) }));
    setSections(sList as Section[]);
    if (sList.length && Object.keys(expanded).length === 0) {
      setExpanded(Object.fromEntries(sList.map((s: any) => [s.id, true])));
    }
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [courseId]);

  useEffect(() => {
    if (!courseId) return;
    supabase.functions.invoke("generate-course-ai", {
      body: { action: "release_stale_pending", payload: { course_id: courseId } },
    }).then(({ data }: any) => {
      if ((data?.released ?? 0) > 0) {
        toast.info(`${data.released} geração(ões) presas foram marcadas como Falhou.`);
        load({ force: true });
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseId]);

  const delay = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));
  const isRateLimitError = (message: string) => /429|too many requests|rate limit|quota|limite/i.test(message);
  const isRetriableError = (message: string) =>
    /429|too many requests|rate limit|quota|limite|500|502|503|504|5\d{2}|bad gateway|gateway|service unavailable|internal server error|non-2xx|timeout|tempo esgotado|network|fetch failed|failed to fetch|temporar|edge function/i.test(message);
  // Extracts the real error message from a supabase.functions.invoke error,
  // including reading the underlying Response body when available so the
  // toast shows the actual API message (e.g. "429 Insufficient Quota").
  const extractInvokeError = async (error: any, data?: any): Promise<string> => {
    try {
      const ctx = error?.context;
      if (ctx && typeof ctx === "object" && typeof ctx.text === "function") {
        // ctx is a Response — try to parse the body
        const status = ctx.status ?? "";
        let bodyText = "";
        try { bodyText = await ctx.clone().text(); } catch { /* ignore */ }
        let bodyMsg = bodyText;
        try {
          const j = JSON.parse(bodyText);
          bodyMsg = j?.error || j?.message || j?.error_description || bodyText;
        } catch { /* not JSON */ }
        const joined = [status, bodyMsg].filter(Boolean).join(" ").trim();
        if (joined) return joined;
      }
      const ctxMsg = ctx?.error || ctx?.message;
      if (ctxMsg) return String(ctxMsg);
      if (error?.message) return String(error.message);
      if (data?.error) return String(data.error);
      return String(error ?? "Erro desconhecido");
    } catch (e: any) {
      return error?.message || String(error) || e?.message || "Erro desconhecido";
    }
  };
  const fetchFailedLessonIds = async () => {
    if (!courseId) return [] as string[];
    const { data: courseSections } = await supabase.from("course_sections").select("id").eq("course_id", courseId);
    const sectionIds = (courseSections ?? []).map((s: any) => s.id);
    if (!sectionIds.length) return [] as string[];
    const { data: lessons } = await supabase.from("course_lessons").select("id, lesson_type, content").in("section_id", sectionIds);
    return (lessons ?? [])
      .filter((l: any) => ["text", "quiz", "flip"].includes(l.lesson_type) && !!l.content?.ai_error)
      .map((l: any) => l.id as string);
  };

  const reprocessFailedLessons = async () => {
    console.log("[reprocessFailedLessons] clicked", { courseId });
    toast.info("Iniciando reprocessamento...");
    if (!courseId) { toast.error("courseId ausente — recarregue a página."); return; }
    setReprocessingFailures(true);
    const patchLessonContent = (lessonId: string, patch: Record<string, any>) => {
      setSections((prev) => prev.map((sec) => ({
        ...sec,
        lessons: sec.lessons.map((l: any) =>
          l.id === lessonId
            ? { ...l, content: { ...(l.content ?? {}), ...patch } }
            : l,
        ),
      })) as Section[]);
    };
    try {
      await supabase.functions.invoke("generate-course-ai", {
        body: { action: "release_stale_pending", payload: { course_id: courseId } },
      });
      const ids = await fetchFailedLessonIds();
      if (ids.length === 0) { toast.info("Nenhuma aula com falha encontrada."); return; }
      let ok = 0, processed = 0;
      for (const lessonId of ids) {
        processed++;
        // Marca como "Gerando..." na UI antes de chamar a API
        patchLessonContent(lessonId, { ai_pending: true, ai_error: null });
        const MAX_ATTEMPTS = 4;
        let attempt = 0;
        let succeeded = false;
        let lastErrorMsg = "";
        while (attempt < MAX_ATTEMPTS && !succeeded) {
          attempt++;
          try {
            const { data, error } = await supabase.functions.invoke("generate-course-ai", {
              body: { action: "reprocess_failures", payload: { course_id: courseId, lesson_ids: [lessonId], sync: true } },
            });
            if (error) {
              throw new Error(await extractInvokeError(error, data));
            }
            if ((data as any)?.error) throw new Error((data as any).error);
            succeeded = true;
            ok++;
            patchLessonContent(lessonId, { ai_pending: false, ai_error: null });
            toast.success(`Aula ${processed}/${ids.length} reprocessada${attempt > 1 ? ` (tentativa ${attempt})` : ""}.`);
          } catch (e: any) {
            lastErrorMsg = e?.message || String(e);
            const retriable = isRetriableError(lastErrorMsg);
            if (retriable && attempt < MAX_ATTEMPTS) {
              const waitMs = 30000 + (attempt - 1) * 15000; // 30s, 45s, 60s
              toast.info(`Limite da IA atingido. Aguardando ${Math.round(waitMs / 1000)}s para tentar novamente... (tentativa ${attempt}/${MAX_ATTEMPTS})`);
              patchLessonContent(lessonId, { ai_pending: true, ai_error: null });
              await delay(waitMs);
            } else {
              break;
            }
          }
        }
        if (!succeeded) {
          patchLessonContent(lessonId, { ai_pending: false, ai_error: lastErrorMsg });
          const retriable = isRetriableError(lastErrorMsg);
          toast.error(
            retriable
              ? `Aula ${processed}/${ids.length} falhou após ${attempt} tentativa(s). Erro: ${lastErrorMsg}`
              : `Aula ${processed}/${ids.length} — ERRO FATAL (não-retriável): ${lastErrorMsg}`,
            { duration: 15000 }
          );
          console.error(`[reprocessFailures] lesson ${lessonId} failed:`, lastErrorMsg);
        }
        if (processed < ids.length) {
          toast.info("Aguardando 20s antes da próxima aula...");
          await delay(20000);
        }
      }
      toast.message(`Reprocesso finalizado: ${ok}/${ids.length} concluída(s).`);
      await load({ force: true });
    } catch (e: any) {
      toast.error(`Erro: ${e?.message || String(e)}`);
    } finally {
      setReprocessingFailures(false);
    }
  };

  const cancelGeneration = async () => {
    if (!courseId) return;
    setCancellingGeneration(true);
    try {
      const { data, error } = await supabase.functions.invoke("generate-course-ai", {
        body: { action: "cancel_generation", payload: { course_id: courseId } },
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      toast.success(`${(data as any)?.cancelled ?? 0} geração(ões) cancelada(s).`);
      await load({ force: true });
    } catch (e: any) {
      toast.error(e?.message ?? String(e));
    } finally {
      setCancellingGeneration(false);
    }
  };

  // beforeunload — avisa o usuário ao tentar sair com alterações não salvas
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (!dirtyRef.current) return;
      e.preventDefault();
      e.returnValue = "Existem alterações não salvas. Deseja realmente sair?";
      return e.returnValue;
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, []);

  // Salva rascunho em localStorage a cada alteração
  useEffect(() => {
    if (!editing || !dirty) return;
    const key = draftKeyFor(editing);
    if (!key) return;
    try {
      localStorage.setItem(key, JSON.stringify({ data: editing, savedAt: Date.now() }));
    } catch {/* quota */}
  }, [editing, dirty]);

  const addSection = async () => {
    const title = prompt("Nome da seção:")?.trim();
    if (!title || !courseId) return;
    const next = (sections.at(-1)?.sort_order ?? 0) + 10;
    const { error } = await supabase.from("course_sections").insert({ course_id: courseId, title, sort_order: next });
    if (error) toast.error(error.message); else { toast.success("Seção criada"); load(); }
  };
  const renameSection = async (s: Section) => {
    const title = prompt("Renomear seção:", s.title)?.trim();
    if (!title) return;
    const { error } = await supabase.from("course_sections").update({ title }).eq("id", s.id);
    if (error) toast.error(error.message); else load();
  };
  const setSectionCover = (s: Section) => {
    const inp = document.createElement("input"); inp.type = "file"; inp.accept = "image/*";
    inp.onchange = async () => {
      const f = inp.files?.[0]; if (!f) return;
      const url = await uploadCourseImage(f, `modules/${s.id}`);
      if (!url) { toast.error("Falha ao enviar imagem"); return; }
      const { error } = await supabase.from("course_sections").update({ ai_meta: { ...(s.ai_meta ?? {}), cover_url: url } }).eq("id", s.id);
      if (error) toast.error(error.message); else { toast.success("Imagem do módulo salva"); load(); }
    };
    inp.click();
  };
  const removeSection = async (s: Section) => {
    if (!confirm(`Excluir seção "${s.title}" e todas as aulas dentro?`)) return;
    const { error } = await supabase.from("course_sections").delete().eq("id", s.id);
    if (error) toast.error(error.message); else { toast.success("Excluída"); load(); }
  };
  const removeLesson = async (l: Lesson) => {
    if (!confirm(`Excluir aula "${l.title}"?`)) return;
    const { error } = await supabase.from("course_lessons").delete().eq("id", l.id);
    if (error) toast.error(error.message); else { toast.success("Excluída"); load(); }
  };

  const updateLessonOrder = async (sectionId: string, orderedLessons: Lesson[], previousLessons: Lesson[]) => {
    if (reorderingSectionId) return;
    setReorderingSectionId(sectionId);
    setSections(prev => prev.map(s => s.id === sectionId ? { ...s, lessons: orderedLessons } : s));
    try {
      await persistLessonOrder(supabase, sectionId, orderedLessons);
      toast.success("Ordem das aulas salva");
    } catch (e: unknown) {
      setSections(prev => prev.map(s => s.id === sectionId ? { ...s, lessons: previousLessons } : s));
      const message = e instanceof Error ? e.message : "erro desconhecido";
      toast.error(`Não foi possível salvar a ordem: ${message}`);
      await load({ force: true });
    } finally {
      setReorderingSectionId(null);
    }
  };

  const moveLesson = (sectionId: string, lessonId: string, direction: -1 | 1) => {
    const section = sections.find(s => s.id === sectionId);
    if (!section || reorderingSectionId) return;
    const ordered = moveLessonBy(section.lessons, lessonId, direction);
    if (ordered === section.lessons) return;
    void updateLessonOrder(sectionId, ordered, section.lessons);
  };

  const handleLessonDragEnd = (sectionId: string, event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id || reorderingSectionId) return;
    const section = sections.find(s => s.id === sectionId);
    if (!section) return;
    const ordered = reorderLessonsById(section.lessons, String(active.id), String(over.id));
    if (ordered === section.lessons) return;
    void updateLessonOrder(sectionId, ordered, section.lessons);
  };

  const runAi = async (opts: AiOptions) => {
    if (!aiTarget) return;
    setAiBusy(true);
    try {
      if (aiTarget.kind === "lesson") {
        const payload: any = { options: opts, lesson_id: aiTarget.lessonId };
        const { data, error } = await sb.functions.invoke("generate-course-ai", {
          body: { action: "lesson", payload },
        });
        if (error) throw error;
        if ((data as any)?.error) throw new Error((data as any).error);
        toast.success("Geração iniciada. Atualize em alguns segundos.");
        setAiTarget(null);
        setTimeout(() => load(), 2000);
      } else {
        // ----- Fila SEQUENCIAL por aula (uma de cada vez) -----
        const sectionId = aiTarget.sectionId;
        const section = sections.find((s) => s.id === sectionId);
        const lessonQueue = (section?.lessons ?? [])
          .filter((l: any) => ["text", "quiz", "flip"].includes(l.lesson_type));
        if (!lessonQueue.length) {
          toast.warning("Nenhuma aula gerável neste módulo.");
          setAiTarget(null);
          return;
        }
        setAiTarget(null);
        toast.info(`Iniciando geração sequencial: ${lessonQueue.length} aula(s).`);
        const patchLessonContent = (lessonId: string, patch: Record<string, any>) => {
          setSections((prev) => prev.map((sec) => ({
            ...sec,
            lessons: sec.lessons.map((l: any) =>
              l.id === lessonId ? { ...l, content: { ...(l.content ?? {}), ...patch } } : l,
            ),
          })) as Section[]);
        };
        let ok = 0, idx = 0;
        for (const l of lessonQueue) {
          idx++;
          patchLessonContent(l.id, { ai_pending: true, ai_error: null });
          const MAX_ATTEMPTS = 4;
          let attempt = 0, succeeded = false, lastErrorMsg = "";
          while (attempt < MAX_ATTEMPTS && !succeeded) {
            attempt++;
            try {
              const { data, error } = await sb.functions.invoke("generate-course-ai", {
                body: { action: "lesson", payload: { lesson_id: l.id, options: opts, sync: true } },
              });
              if (error) throw new Error(await extractInvokeError(error, data));
              if ((data as any)?.error) throw new Error((data as any).error);
              succeeded = true; ok++;
              patchLessonContent(l.id, { ai_pending: false, ai_error: null });
              toast.success(`Aula ${idx}/${lessonQueue.length} concluída${attempt > 1 ? ` (tentativa ${attempt})` : ""}.`);
            } catch (e: any) {
              lastErrorMsg = e?.message || String(e);
              if (isRetriableError(lastErrorMsg) && attempt < MAX_ATTEMPTS) {
                const waitMs = 30000 + (attempt - 1) * 15000;
                toast.info(`Limite/erro temporário. Aguardando ${Math.round(waitMs / 1000)}s... (tentativa ${attempt}/${MAX_ATTEMPTS})`);
                await delay(waitMs);
              } else { break; }
            }
          }
          if (!succeeded) {
            patchLessonContent(l.id, { ai_pending: false, ai_error: lastErrorMsg });
            const retriable = isRetriableError(lastErrorMsg);
            toast.error(retriable
              ? `Aula ${idx}/${lessonQueue.length} falhou após ${attempt} tentativa(s): ${lastErrorMsg}`
              : `Aula ${idx}/${lessonQueue.length} — ERRO FATAL (não-retriável): ${lastErrorMsg}`,
              { duration: 15000 });
            console.error(`[runAi module] lesson ${l.id} failed:`, lastErrorMsg);
          }
          if (idx < lessonQueue.length) await delay(20000);
        }
        toast.message(`Geração do módulo finalizada: ${ok}/${lessonQueue.length} concluída(s).`);
        await load({ force: true });
      }
    } catch (e: any) {
      const m = e?.message || String(e);
      if (m.includes("429")) toast.error("Limite da IA atingido. Tente novamente em instantes.");
      else if (m.includes("402")) toast.error("Créditos de IA esgotados.");
      else toast.error(m);
    } finally { setAiBusy(false); }
  };

  const runImageAi = async (images: string[], extraPrompt: string) => {
    if (!imgAiTarget) return;
    setImgAiBusy(true);
    try {
      const { data, error } = await sb.functions.invoke("generate-course-ai", {
        body: {
          action: "lesson_from_image",
          payload: { lesson_id: imgAiTarget.lessonId, images, extra_prompt: extraPrompt },
        },
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      toast.success("Análise da imagem iniciada. Conteúdo será atualizado em instantes.");
      setImgAiTarget(null);
      setTimeout(() => load(), 2500);
    } catch (e: any) {
      const m = e?.message || String(e);
      if (m.includes("429")) toast.error("Limite da IA atingido. Tente novamente em instantes.");
      else if (m.includes("402")) toast.error("Créditos de IA esgotados.");
      else toast.error(m);
    } finally { setImgAiBusy(false); }
  };

  const openNewLesson = (sectionId: string, type: Lesson["lesson_type"]) => {
    const base: any = {
      section_id: sectionId,
      lesson_type: type,
      title: "",
      passing_score: 70,
      content: type === "text" ? { html: "" }
        : type === "quiz" ? { questions: [{ question: "", options: ["", "", "", ""], correct: 0 }] }
        : type === "flip" ? { items: [{ front: "", back: "" }] }
        : type === "accordion" ? { items: [{ title: "", body: "" }] }
        : {},
    };
    // Recupera rascunho local, se existir
    const key = draftKeyFor(base);
    let restored: any = null;
    try {
      const raw = key ? localStorage.getItem(key) : null;
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.data && confirm("Encontramos um rascunho local não salvo desta aula. Deseja recuperá-lo?")) {
          restored = parsed.data;
        } else if (key) localStorage.removeItem(key);
      }
    } catch {/* ignore */}
    const initial = restored ?? base;
    setOriginalSnapshot(restored ? "__restored__" : JSON.stringify(initial));
    setEditing(initial);
    setAutoSavedAt(null);
  };
  const openEditLesson = (l: Lesson) => {
    const base = { ...l };
    const key = draftKeyFor(base);
    let restored: any = null;
    try {
      const raw = key ? localStorage.getItem(key) : null;
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.data && JSON.stringify(parsed.data) !== JSON.stringify(base)) {
          if (confirm("Encontramos um rascunho local com alterações não salvas desta aula. Deseja recuperá-lo?")) {
            restored = parsed.data;
          } else if (key) localStorage.removeItem(key);
        }
      }
    } catch {/* ignore */}
    const initial = restored ?? base;
    setOriginalSnapshot(restored ? "__restored__" : JSON.stringify(initial));
    setEditing(initial);
    setAutoSavedAt(null);
  };

  const saveLesson = useCallback(async (opts?: { silent?: boolean; keepOpen?: boolean }) => {
    if (!editing) return;
    if (!editing.title?.trim()) {
      if (!opts?.silent) toast.error("Título obrigatório");
      return;
    }
    setSaving(true);
    try {
      const payload: any = {
        title: editing.title.trim(),
        lesson_type: editing.lesson_type,
        section_id: editing.section_id,
        content: normalizeLessonContentForSave(editing.lesson_type as Lesson["lesson_type"], editing.content),
        video_path: editing.video_path ?? null,
        duration_seconds: editing.duration_seconds ?? null,
        passing_score: editing.passing_score ?? 70,
      };
      let savedId = editing.id as string | undefined;
      if (editing.id) {
        const { error } = await supabase.from("course_lessons").update(payload).eq("id", editing.id);
        if (error) throw error;
      } else {
        const siblings = sections.find(s => s.id === editing.section_id)?.lessons ?? [];
        payload.sort_order = ((siblings.at(-1)?.sort_order) ?? 0) + 10;
        const { data: inserted, error } = await supabase.from("course_lessons").insert(payload).select("id").maybeSingle();
        if (error) throw error;
        savedId = (inserted as any)?.id;
      }
      // Limpa rascunho local
      const key = draftKeyFor(editing);
      if (key) try { localStorage.removeItem(key); } catch {/* */}
      // Push em histórico (até 10 versões)
      const histId = (editing.id as string | undefined) ?? savedId;
      if (histId) pushHistory(histId, { ...editing, id: histId });

      if (opts?.silent) {
        setAutoSavedAt(new Date());
        const next = !editing.id && savedId ? ({ ...editing, id: savedId } as any) : editing;
        setOriginalSnapshot(JSON.stringify(next));
        if (opts.keepOpen === false) setEditing(null);
        else setEditing(next);
        await load({ force: true });
        return;
      }
      toast.success("Aula salva");
      if (!opts?.keepOpen) {
        setOriginalSnapshot(JSON.stringify(editing));
        setEditing(null);
      }
      await load({ force: true });
    } catch (e: any) {
      if (!opts?.silent) toast.error(e.message);
      else console.warn("[autosave] falhou:", e?.message);
    }
    finally { setSaving(false); }
  }, [editing, sections]);

  // Autosave a cada 15s quando dirty (só para aulas já existentes — evita criar registros fantasmas)
  useEffect(() => {
    if (!editing || !editing.id || !dirty) return;
    const t = setInterval(() => {
      if (dirtyRef.current) saveLesson({ silent: true, keepOpen: true });
    }, 15_000);
    return () => clearInterval(t);
  }, [editing, dirty, saveLesson]);

  // Salva ao ocultar a aba ou perder o foco da janela (evita perder edição ao trocar de aba/app)
  useEffect(() => {
    if (!editing || !editing.id) return;
    const flush = () => { if (dirtyRef.current) saveLesson({ silent: true, keepOpen: true }); };
    const onVis = () => { if (document.visibilityState === "hidden") flush(); };
    window.addEventListener("visibilitychange", onVis);
    window.addEventListener("pagehide", flush);
    window.addEventListener("blur", flush);
    return () => {
      window.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pagehide", flush);
      window.removeEventListener("blur", flush);
    };
  }, [editing, saveLesson]);

  const onVideoUpload = async (file: File) => {
    if (!editing || !courseId) return;
    if (!file.type.startsWith("video/") && !/\.(mp4|webm|mov|m4v)$/i.test(file.name)) return toast.error("Selecione um arquivo de vídeo");
    if (file.size > 600 * 1024 * 1024) return toast.error("Vídeo acima de 600MB. Comprima antes de enviar.");
    setUploadingVideo(true);
    try {
      const path = `${courseId}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
      const { error } = await supabase.storage.from("course-videos").upload(path, file, { upsert: false, contentType: file.type });
      if (error) throw error;
      if (editing.id) {
        const { data, error: saveError } = await supabase.from("course_lessons").update({ video_path: path, duration_seconds: null }).eq("id", editing.id).select("id");
        if (saveError || !data?.length) {
          await supabase.storage.from("course-videos").remove([path]);
          throw saveError ?? new Error("Sem permissão para salvar o vídeo na aula");
        }
      }
      setEditing(current => current ? { ...current, video_path: path, duration_seconds: null } : current);
      toast.success(editing.id ? "Vídeo enviado e salvo na aula" : "Vídeo enviado — clique em Salvar para gravar a aula");
    } catch (e: any) { toast.error(e.message); }
    finally { setUploadingVideo(false); }
  };

  const removeUploadedVideo = async () => {
    if (!editing) return;
    setUploadingVideo(true);
    try {
      if (editing.id) {
        const { data, error } = await supabase.from("course_lessons").update({ video_path: null, duration_seconds: null }).eq("id", editing.id).select("id");
        if (error || !data?.length) throw error ?? new Error("Sem permissão para remover o vídeo");
      }
      setEditing(current => current ? { ...current, video_path: null, duration_seconds: null } : current);
      toast.success("Vídeo removido da aula");
    } catch (e: any) { toast.error(e.message); }
    finally { setUploadingVideo(false); }
  };

  const uploadLessonImage = async (file: File): Promise<string | null> => {
    if (!editing || !courseId) return null;
    setUploadingImg(true);
    try {
      const url = await uploadCourseImage(file, `lessons/${editing.id ?? courseId}`);
      toast.success("Imagem enviada");
      return url;
    } catch (e: any) { toast.error(e.message); return null; }
    finally { setUploadingImg(false); }
  };

  const uploadLessonMaterial = async (file: File): Promise<{ url: string; mime: string } | null> => {
    if (!editing || !courseId) return null;
    if (file.size > 20 * 1024 * 1024) { toast.error("Arquivo acima de 20 MB"); return null; }
    try {
      const safe = file.name.toLowerCase().replace(/[^a-z0-9.]+/g, "-");
      const path = `lessons/${courseId}/materials/${Date.now()}-${safe}`;
      const { error } = await supabase.storage.from("course-images").upload(path, file, { upsert: false, contentType: file.type });
      if (error) throw error;
      const { data: signed, error: signedError } = await supabase.storage.from("course-images").createSignedUrl(path, 60 * 60 * 24 * 365 * 10);
      if (signedError || !signed?.signedUrl) throw signedError ?? new Error("Falha ao gerar link do arquivo");
      toast.success("Arquivo enviado");
      return { url: signed.signedUrl, mime: file.type };
    } catch (e: any) { toast.error(e.message); return null; }
  };

  const setPassing = async (val: number) => {
    if (!courseId) return;
    const v = Math.max(0, Math.min(100, val));
    setCourse(c => c ? { ...c, passing_score: v } : c);
    await supabase.from("courses").update({ passing_score: v }).eq("id", courseId);
  };

  const setLiveUrl = async (val: string) => {
    if (!courseId) return;
    setCourse(c => c ? { ...c, live_url: val } : c);
    await supabase.from("courses").update({ live_url: val || null }).eq("id", courseId);
  };
  const setLiveLabel = async (val: string) => {
    if (!courseId) return;
    setCourse(c => c ? { ...c, live_label: val } : c);
    await supabase.from("courses").update({ live_label: val || null }).eq("id", courseId);
  };

  const togglePublish = async () => {
    if (!courseId || !course) return;
    if (!course.published) {
      const totalLessons = sections.reduce((a, s) => a + s.lessons.length, 0);
      if (sections.length === 0 || totalLessons === 0) {
        return toast.error("Adicione pelo menos 1 seção e 1 aula antes de publicar.");
      }
    }
    const next = !course.published;
    const { error } = await supabase.from("courses").update({ published: next }).eq("id", courseId);
    if (error) return toast.error(error.message);
    setCourse({ ...course, published: next });
    toast.success(next ? "Curso publicado! Já aparece para os alunos." : "Curso despublicado (rascunho).");
  };

  return (
    <div className="p-8 space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button asChild size="sm" variant="ghost"><Link to="/admin/cursos"><ArrowLeft className="size-4" /> Voltar</Link></Button>
          <div>
            <h1 className="text-2xl font-bold text-primary flex items-center gap-2">
              {course?.title ?? "Curso"}
              {course && (
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${course.published ? "bg-green-100 text-green-800" : "bg-yellow-100 text-yellow-800"}`}>
                  {course.published ? "Publicado" : "Rascunho"}
                </span>
              )}
            </h1>
            <p className="text-muted-foreground text-sm">Construa o conteúdo: seções e aulas.</p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-sm flex-wrap justify-end">
          <Label className="text-xs text-muted-foreground">Nota mínima para certificado</Label>
          <Input type="number" min={0} max={100} value={course?.passing_score ?? 70} onChange={e => setPassing(Number(e.target.value))} className="w-20" />
          <Label className="text-xs text-muted-foreground ml-2">Sala ao vivo (URL Zoom/Meet)</Label>
          <Input
            type="url"
            placeholder="https://meet.google.com/..."
            value={course?.live_url ?? ""}
            onChange={e => setLiveUrl(e.target.value)}
            onBlur={e => setLiveUrl(e.target.value)}
            className="w-64"
          />
          <Button asChild size="sm" variant="outline" title="Pré-visualizar como aluno">
            <RLink to={`/admin/cursos/${courseId}/preview`} target="_blank"><Eye className="size-4" /> Pré-visualizar</RLink>
          </Button>
          <Button size="sm" variant="outline" onClick={() => courseId && exportCourseJson(courseId).catch((e:any) => toast.error(e.message))} title="Exportar curso (JSON)">
            <Download className="size-4" /> Exportar
          </Button>
          <Button size="sm" variant="outline" title="Baixar apostila completa do aluno (PDF)"
            onClick={async () => {
              if (!course) return;
              try { toast.info("Gerando apostila do aluno…"); await generateApostila(course as any, sections as any, null, "aluno"); }
              catch (e: any) { toast.error(e?.message ?? "Falha ao gerar apostila"); }
            }}>
            <Download className="size-4" /> Apostila do aluno
          </Button>
          <Button size="sm" variant="outline" title="Baixar guia do professor com gabarito comentado (PDF)"
            onClick={async () => {
              if (!course) return;
              try { toast.info("Gerando guia do professor…"); await generateApostila(course as any, sections as any, null, "professor"); }
              catch (e: any) { toast.error(e?.message ?? "Falha ao gerar guia"); }
            }}>
            <Download className="size-4" /> Apostila do professor
          </Button>
          <Button size="sm" variant="outline" title="Editar o certificado deste curso" onClick={() => setCertOpen(true)}>
            🎓 Certificado
          </Button>

          {isMaster && sections.some(s => s.lessons.some((l: any) => !!l.content?.ai_error)) && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              title="Reprocessa apenas aulas com erro ou pendentes há mais de 10 min. Não toca em aulas concluídas."
              disabled={reprocessingFailures}
              onClick={reprocessFailedLessons}
            >
              {reprocessingFailures ? <Loader2 className="size-4 animate-spin" /> : <RotateCw className="size-4" />} Reprocessar Apenas Falhas
            </Button>
          )}
          {isMaster && (reprocessingFailures || cancellingGeneration || sections.some(s => s.lessons.some((l: any) => l.content?.ai_pending === true))) && (
            <Button
              size="sm"
              variant="destructive"
              title="Interrompe a fila atual e marca itens em Gerando como Falhou para destravar a tela."
              disabled={cancellingGeneration || reprocessingFailures}
              onClick={cancelGeneration}
            >
              {cancellingGeneration ? <Loader2 className="size-4 animate-spin" /> : <Square className="size-4" />} Cancelar Geração
            </Button>
          )}
          {isMaster ? (
            <Button size="sm" variant={course?.published ? "outline" : "hero"} onClick={togglePublish}>
              <Send className="size-4" /> {course?.published ? "Despublicar" : "Publicar curso"}
            </Button>
          ) : (
            <span className="text-xs text-muted-foreground flex items-center gap-1"><Lock className="size-3" /> Apenas o Master pode publicar</span>
          )}
        </div>
      </div>

      {!isMaster && (
        <div className="bg-yellow-50 border border-yellow-200 text-yellow-900 text-sm rounded-lg p-3 flex items-center gap-2">
          <Lock className="size-4" /> Você está em modo somente leitura. Apenas o usuário Master (001) pode criar, editar ou excluir conteúdo.
        </div>
      )}

      <div className="space-y-3">
        {sections.map(s => {
          const isOpen = expanded[s.id] ?? true;
          return (
            <div key={s.id} className="bg-card border border-border rounded-xl">
              <div className="flex items-center gap-2 p-3 border-b border-border">
                <button onClick={() => setExpanded(x => ({ ...x, [s.id]: !isOpen }))} className="p-1 hover:bg-secondary rounded">
                  {isOpen ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                </button>
                <GripVertical className="size-4 text-muted-foreground" />
                <span className="font-semibold flex-1">{s.title}</span>
                <span className="text-xs text-muted-foreground">{s.lessons.length} aulas</span>
                {isMaster && (
                  <Button size="sm" variant="ghost"
                    title={editing && s.lessons.some(l => l.id === editing.id) ? "Há uma aula deste módulo em edição — feche para gerar com IA" : "Gerar conteúdo do módulo com IA"}
                    disabled={!!(editing && s.lessons.some(l => l.id === editing.id))}
                    onClick={() => {
                      if (editing && s.lessons.some(l => l.id === editing.id)) { toast.warning("Há uma aula deste módulo aberta. Feche o editor antes de gerar com IA."); return; }
                      setAiTarget({ kind: "module", sectionId: s.id, title: s.title });
                    }}>
                    <Sparkles className="size-3.5 text-primary" />
                  </Button>
                )}
                <Button size="sm" variant="ghost" title="Imagem de capa do módulo" onClick={() => setSectionCover(s)}>
                  {s.ai_meta?.cover_url ? <img src={s.ai_meta.cover_url} alt="" className="size-5 rounded object-cover" /> : <span className="text-xs">🖼️ Capa</span>}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => renameSection(s)}><Pencil className="size-3.5" /></Button>
                <Button size="sm" variant="ghost" onClick={() => removeSection(s)} className="text-destructive"><Trash2 className="size-3.5" /></Button>
              </div>
              {isOpen && (
                <div className="p-3 space-y-2">
                  {s.ai_meta?.image_prompt && (
                    <div className="bg-primary/5 border border-primary/20 rounded-md p-2 text-xs flex items-start gap-2">
                      <ImageIcon className="size-3.5 text-primary mt-0.5 shrink-0" />
                      <div className="flex-1">
                        <div className="font-semibold text-primary mb-0.5">Prompt de imagem do módulo</div>
                        <div className="text-muted-foreground break-words">{s.ai_meta.image_prompt}</div>
                      </div>
                      <Button size="sm" variant="ghost" className="h-6 px-2" onClick={() => { navigator.clipboard.writeText(s.ai_meta.image_prompt); toast.success("Prompt copiado"); }}>
                        Copiar
                      </Button>
                    </div>
                  )}
                  <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={event => handleLessonDragEnd(s.id, event)}>
                    <SortableContext items={s.lessons.map(l => l.id)} strategy={verticalListSortingStrategy}>
                      {s.lessons.map((l, index) => (
                        <SortableLessonRow
                          key={l.id}
                          lesson={l}
                          index={index}
                          total={s.lessons.length}
                          isMaster={isMaster}
                          editingId={editing?.id}
                          disabled={!!reorderingSectionId}
                          onEdit={openEditLesson}
                          onRemove={removeLesson}
                          onMove={(lessonId, direction) => moveLesson(s.id, lessonId, direction)}
                          onGenerate={lesson => {
                            if (editing?.id === lesson.id) { toast.warning("Esta aula está aberta para edição. Feche o editor antes de gerar com IA."); return; }
                            setAiTarget({ kind: "lesson", lessonId: lesson.id, title: lesson.title });
                          }}
                        />
                      ))}
                    </SortableContext>
                  </DndContext>
                  <div className="flex flex-wrap gap-2 pt-2 border-t border-border">
                    <span className="text-xs text-muted-foreground self-center mr-1">+ Adicionar aula:</span>
                    {(Object.keys(TYPE_META) as Lesson["lesson_type"][]).map(t => {
                      const T = TYPE_META[t].icon;
                      return (
                        <Button key={t} size="sm" variant="outline" onClick={() => openNewLesson(s.id, t)}>
                          <T className="size-3.5" /> {TYPE_META[t].label}
                        </Button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          );
        })}
        <Button onClick={addSection} variant="hero"><Plus className="size-4" /> Nova seção</Button>
      </div>

      <Dialog open={!!editing} onOpenChange={o => {
        if (o) return;
        // Auto-save antes de fechar (se houver alterações e a aula tiver título)
        if (dirty && editing?.title?.trim()) {
          saveLesson({ silent: true, keepOpen: false });
          return;
        }
        if (dirty && !editing?.title?.trim()) {
          if (!confirm("Esta aula ainda não tem título e não pode ser salva. Fechar e descartar?")) return;
        }
        if (editing) {
          const key = draftKeyFor(editing);
          if (key) try { localStorage.removeItem(key); } catch {/* */}
        }
        setOriginalSnapshot("");
        setEditing(null);
      }}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 flex-wrap">
              {editing?.id ? "Editar aula" : "Nova aula"} — {editing && TYPE_META[editing.lesson_type as Lesson["lesson_type"]]?.label}
              {saving ? (
                <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 flex items-center gap-1">
                  <Loader2 className="size-3 animate-spin" /> Salvando…
                </span>
              ) : dirty ? (
                <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                  ● Editando — alterações não salvas
                </span>
              ) : autoSavedAt ? (
                <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-green-100 text-green-800">
                  ● Salvo às {autoSavedAt.toLocaleTimeString()}
                </span>
              ) : (
                <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-secondary text-muted-foreground">
                  ● Pronto
                </span>
              )}
              {editing?.id && (
                <Button size="sm" variant="ghost" className="ml-auto h-7 text-xs"
                  onClick={() => { setHistoryList(readHistory(editing.id as string)); setHistoryOpen(true); }}>
                  Histórico ({readHistory(editing.id as string).length})
                </Button>
              )}
            </DialogTitle>
          </DialogHeader>
          {dirty && (
            <div className="text-xs bg-amber-50 border border-amber-200 text-amber-900 rounded-md px-3 py-2 flex items-center gap-2">
              {saving ? <Loader2 className="size-3 animate-spin" /> : null}
              {saving ? "Salvando…" : "Alterações não salvas — auto-save a cada 15s, ao trocar de aba, ao fechar a aula e ao sair da página."}
            </div>
          )}
          {editing && (
            <div className="space-y-4">
              <div>
                <Label>Título *</Label>
                <Input value={editing.title ?? ""} onChange={e => setEditing({ ...editing, title: e.target.value })} />
              </div>

              {editing.lesson_type && (
                <div className="border border-border rounded-lg p-3 bg-secondary/20 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <Label className="text-sm">Vídeo da aula</Label>
                    <Button type="button" size="sm" variant="outline" onClick={() => setYtPickerOpen(true)}>
                      <Video className="size-3.5" /> {editing.content?.youtube?.videoId ? "Trocar vídeo" : "Buscar vídeo"}
                    </Button>
                  </div>
                  {editing.content?.youtube?.videoId ? (
                    <div className="flex items-center gap-3">
                      <img src={editing.content.youtube.thumbnail} alt="" className="w-32 aspect-video object-cover rounded" />
                      <div className="text-xs flex-1 min-w-0">
                        <div className="font-medium truncate">{editing.content.youtube.title}</div>
                        <div className="text-muted-foreground truncate">{editing.content.youtube.channel}</div>
                        <a href={editing.content.youtube.url} target="_blank" rel="noreferrer" className="text-primary hover:underline">Abrir no YouTube</a>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      Nenhum vídeo associado. A busca usa a API oficial do YouTube — nenhuma URL é gerada pela IA.
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <Input
                      className="min-w-0 flex-1 basis-48"
                      placeholder="Cole aqui o link do vídeo (YouTube)"
                      value={pasteVideoUrl}
                      onChange={e => setPasteVideoUrl(e.target.value)}
                    />
                    <Button type="button" size="sm" onClick={() => {
                      const id = extractYtId(pasteVideoUrl);
                      if (!id) { toast.error("Link do YouTube inválido"); return; }
                      const url = `https://www.youtube.com/watch?v=${id}`;
                      const newContent = { ...(editing.content ?? {}), youtube: { videoId: id, title: editing.title || "Vídeo da aula", channel: "", thumbnail: `https://img.youtube.com/vi/${id}/hqdefault.jpg`, url } };
                      setEditing({ ...editing, content: newContent });
                      setPasteVideoUrl("");
                      if (editing.id) {
                        supabase.from("course_lessons").update({ content: newContent }).eq("id", editing.id).select("id").then(({ data, error }) => {
                          if (error || !data?.length) toast.error("Não foi possível salvar o vídeo: " + (error?.message ?? "sem permissão"));
                          else toast.success("Vídeo salvo na aula — já aparece para o aluno");
                        });
                      } else toast.success("Vídeo adicionado — clique em Salvar para gravar a aula");
                    }}>Usar link</Button>
                    {editing.content?.youtube?.videoId && (
                      <Button type="button" size="sm" variant="ghost" onClick={() => {
                        const c = { ...(editing.content ?? {}) }; delete c.youtube;
                        setEditing({ ...editing, content: c });
                      }}>Remover</Button>
                    )}
                  </div>
                  <div className="space-y-2 border-t border-border pt-3">
                    <input ref={videoInputRef} type="file" aria-label="Arquivo de vídeo da aula" accept="video/*,.mp4,.webm,.mov,.m4v" className="hidden" disabled={saving || uploadingVideo}
                      onChange={e => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        if (file) void onVideoUpload(file);
                      }} />
                    <div className="flex flex-wrap gap-2">
                      <Button type="button" size="sm" variant="outline" disabled={saving || uploadingVideo} onClick={() => videoInputRef.current?.click()}>
                        {uploadingVideo ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}
                        {uploadingVideo ? "Enviando vídeo…" : editing.video_path ? "Trocar vídeo do computador" : "Carregar vídeo do computador"}
                      </Button>
                      {editing.video_path && <Button type="button" size="sm" variant="ghost" disabled={saving || uploadingVideo} onClick={() => void removeUploadedVideo()}><Trash2 className="size-4" /> Remover arquivo de vídeo</Button>}
                    </div>
                    <p className="text-xs text-muted-foreground">Preferencialmente MP4 (H.264) para reprodução no navegador.</p>
                    {editing.video_path && <UploadedLessonVideo path={editing.video_path} title={editing.title ?? "Vídeo da aula"} />}
                  </div>
                </div>
              )}

              {editing.lesson_type && (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <Label className="block">
                      {editing.lesson_type === "text" ? "Conteúdo da aula" : "Texto explicativo complementar"}
                    </Label>
                    {editing.lesson_type === "text" && editing.id && isMaster && (
                      <Button type="button" size="sm" variant="outline"
                        onClick={() => setImgAiTarget({ lessonId: editing.id as string, title: editing.title || "Aula" })}>
                        <ImageIcon className="size-3.5" /> Gerar a partir de imagem
                      </Button>
                    )}
                  </div>
                  <ImageDropZone
                    onFiles={async (files) => {
                      const url = files[0] ? await uploadLessonImage(files[0]) : null;
                      if (url) setEditing(prev => prev ? { ...prev, content: { ...(prev.content ?? {}), image_url: url, image_width: prev.content?.image_width ?? 720 } } : prev);
                    }}
                    multiple={false}
                    maxMB={8}
                    showHint
                  >
                    <RichTextEditor
                      value={pickContentHtml(editing.content)}
                      onChange={(html) => setEditing(prev => prev ? { ...prev, content: { ...(prev.content ?? {}), html, body: html, content_html: html } } : prev)}
                      onUploadImage={uploadLessonImage}
                    />
                  </ImageDropZone>
                  <p className="text-xs text-muted-foreground mt-1">
                    Use a barra para formatar. Para imagem no texto, clique no ícone de imagem; para capa da aula, arraste/cole nesta área. A imagem é salva no Storage com link assinado.
                  </p>
                  <div className="border border-border rounded-lg p-3 bg-secondary/20 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <Label className="text-sm">Imagens da aula</Label>
                      <div className="flex flex-wrap gap-2">
                        <Button type="button" size="sm" variant="outline" onClick={() => setImgGenOpen(true)}>
                          <Sparkles className="size-3.5" /> Gerar ilustração com IA
                        </Button>
                        <label className="inline-flex items-center gap-1 cursor-pointer text-xs px-2.5 py-1.5 rounded-md border border-border hover:bg-secondary">
                          <Plus className="size-3.5" /> Galeria
                          <input type="file" accept="image/*" className="hidden" onChange={async (e) => {
                            const url = e.target.files?.[0] ? await uploadLessonImage(e.target.files[0]) : null;
                            e.currentTarget.value = "";
                            if (!url) return;
                            setEditing(prev => prev ? {
                              ...prev,
                              content: { ...(prev.content ?? {}), extra_images: [...(prev.content?.extra_images ?? []), { url, width: 480, caption: "" }] },
                            } : prev);
                          }} />
                        </label>
                        {editing.content?.image_url && (
                          <Button type="button" variant="ghost" size="sm" className="text-destructive" onClick={() => setEditing(prev => prev ? { ...prev, content: { ...(prev.content ?? {}), image_url: null, image_width: null } } : prev)}>
                            <Trash2 className="size-3.5" /> Remover capa
                          </Button>
                        )}
                      </div>
                    </div>
                    {editing.content?.image_url ? (
                      <figure className="flex justify-center rounded-md bg-background/60 p-2">
                        <img src={editing.content.image_url} alt="Preview" className="max-h-48 rounded object-contain" />
                      </figure>
                    ) : (
                      <p className="text-xs text-muted-foreground">Arraste/cole uma imagem na área do editor para virar capa, ou use “Galeria” para imagens complementares.</p>
                    )}
                    {(editing.content?.extra_images ?? []).map((img: any, i: number) => (
                      <div key={i} className="flex items-center gap-2 border border-border rounded-md p-2 bg-background/60">
                        {img.url ? <img src={img.url} alt="" className="size-14 rounded object-cover" /> : <div className="size-14 rounded bg-muted" />}
                        <Input
                          value={img.caption ?? ""}
                          placeholder="Legenda opcional"
                          onChange={(e) => setEditing(prev => {
                            if (!prev) return prev;
                            const list = [...(prev.content?.extra_images ?? [])];
                            list[i] = { ...list[i], caption: e.target.value };
                            return { ...prev, content: { ...(prev.content ?? {}), extra_images: list } };
                          })}
                        />
                        <Button type="button" variant="ghost" size="icon" className="text-destructive shrink-0" onClick={() => setEditing(prev => prev ? { ...prev, content: { ...(prev.content ?? {}), extra_images: (prev.content?.extra_images ?? []).filter((_: any, idx: number) => idx !== i) } } : prev)}>
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {editing.lesson_type === "quiz" && (
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <Label className="text-xs">Nota mínima de aprovação (%)</Label>
                    <Input type="number" min={0} max={100} value={editing.passing_score ?? 70} className="w-20"
                      onChange={e => setEditing({ ...editing, passing_score: Number(e.target.value) })} />
                  </div>
                  {(editing.content?.questions ?? []).map((q: any, qi: number) => (
                    <div key={qi} className="border border-border rounded-lg p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-muted-foreground">Pergunta {qi + 1}</span>
                        <Button size="sm" variant="ghost" className="text-destructive" onClick={() => {
                          const qs = [...editing.content.questions]; qs.splice(qi, 1);
                          setEditing({ ...editing, content: { ...editing.content, questions: qs } });
                        }}><Trash2 className="size-3.5" /></Button>
                      </div>
                      <Textarea rows={2} value={q.question} placeholder="Texto da pergunta"
                        onChange={e => {
                          const qs = [...editing.content.questions]; qs[qi] = { ...q, question: e.target.value };
                          setEditing({ ...editing, content: { ...editing.content, questions: qs } });
                        }} />
                      {q.options.map((opt: string, oi: number) => (
                        <div key={oi} className="flex items-center gap-2">
                          <input type="radio" checked={q.correct === oi} onChange={() => {
                            const qs = [...editing.content.questions]; qs[qi] = { ...q, correct: oi };
                            setEditing({ ...editing, content: { ...editing.content, questions: qs } });
                          }} />
                          <Input value={opt} placeholder={`Alternativa ${oi + 1}`}
                            onChange={e => {
                              const qs = [...editing.content.questions]; const opts = [...q.options]; opts[oi] = e.target.value;
                              qs[qi] = { ...q, options: opts };
                              setEditing({ ...editing, content: { ...editing.content, questions: qs } });
                            }} />
                        </div>
                      ))}
                    </div>
                  ))}
                  <Button size="sm" variant="outline" onClick={() => {
                    const qs = [...(editing.content?.questions ?? []), { question: "", options: ["", "", "", ""], correct: 0 }];
                    setEditing({ ...editing, content: { ...editing.content, questions: qs } });
                  }}><Plus className="size-3.5" /> Adicionar pergunta</Button>
                </div>
              )}

              {editing.lesson_type === "flip" && (
                <div className="space-y-3">
                  {(editing.content?.items ?? []).map((it: any, i: number) => (
                    <div key={i} className="grid grid-cols-2 gap-2 border border-border rounded-lg p-3">
                      <div className="col-span-2 flex items-center justify-between">
                        <span className="text-xs text-muted-foreground">Cartão {i + 1}</span>
                        <Button size="sm" variant="ghost" className="text-destructive" onClick={() => {
                          const items = [...editing.content.items]; items.splice(i, 1);
                          setEditing({ ...editing, content: { ...editing.content, items } });
                        }}><Trash2 className="size-3.5" /></Button>
                      </div>
                      <Textarea rows={3} placeholder="Frente" value={it.front}
                        onChange={e => { const items = [...editing.content.items]; items[i] = { ...it, front: e.target.value }; setEditing({ ...editing, content: { ...editing.content, items } }); }} />
                      <Textarea rows={3} placeholder="Verso" value={it.back}
                        onChange={e => { const items = [...editing.content.items]; items[i] = { ...it, back: e.target.value }; setEditing({ ...editing, content: { ...editing.content, items } }); }} />
                    </div>
                  ))}
                  <Button size="sm" variant="outline" onClick={() => {
                    const items = [...(editing.content?.items ?? []), { front: "", back: "" }];
                    setEditing({ ...editing, content: { ...editing.content, items } });
                  }}><Plus className="size-3.5" /> Adicionar cartão</Button>
                </div>
              )}

              {editing.lesson_type === "accordion" && (
                <div className="space-y-3">
                  {(editing.content?.items ?? []).map((it: any, i: number) => (
                    <div key={i} className="border border-border rounded-lg p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-muted-foreground">Item {i + 1}</span>
                        <Button size="sm" variant="ghost" className="text-destructive" onClick={() => {
                          const items = [...editing.content.items]; items.splice(i, 1);
                          setEditing({ ...editing, content: { ...editing.content, items } });
                        }}><Trash2 className="size-3.5" /></Button>
                      </div>
                      <Input placeholder="Título" value={it.title}
                        onChange={e => { const items = [...editing.content.items]; items[i] = { ...it, title: e.target.value }; setEditing({ ...editing, content: { ...editing.content, items } }); }} />
                      <Textarea rows={3} placeholder="Conteúdo" value={it.body}
                        onChange={e => { const items = [...editing.content.items]; items[i] = { ...it, body: e.target.value }; setEditing({ ...editing, content: { ...editing.content, items } }); }} />
                    </div>
                  ))}
                  <Button size="sm" variant="outline" onClick={() => {
                    const items = [...(editing.content?.items ?? []), { title: "", body: "" }];
                    setEditing({ ...editing, content: { ...editing.content, items } });
                  }}><Plus className="size-3.5" /> Adicionar item</Button>
                </div>
              )}

              <LessonAttachmentsEditor
                value={(editing.content?.attachments ?? []) as Attachment[]}
                onChange={(attachments) =>
                  setEditing(prev => prev ? { ...prev, content: { ...(prev.content ?? {}), attachments } } : prev)
                }
                onUploadFile={uploadLessonMaterial}
              />

              <Button onClick={() => saveLesson()} variant="hero" className="w-full" disabled={saving}>
                {saving ? <Loader2 className="size-4 animate-spin" /> : null} Salvar aula
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <AiGenerateDialog
        open={!!aiTarget}
        onOpenChange={(o) => !o && setAiTarget(null)}
        title={aiTarget?.kind === "module" ? `Gerar conteúdo do módulo: ${aiTarget.title}` : `Gerar conteúdo da aula: ${aiTarget?.title ?? ""}`}
        description={aiTarget?.kind === "module" ? "A IA vai gerar/regerar o conteúdo de TODAS as aulas deste módulo (texto, quiz, flashcards). Pode levar alguns minutos." : "A IA vai gerar/regerar o conteúdo desta aula. Conteúdo atual será substituído."}
        busy={aiBusy}
        onConfirm={runAi}
      />

      {courseId && (
        <CourseCertificateDialog open={certOpen} onOpenChange={setCertOpen} courseId={courseId} courseTitle={course?.title ?? ""} sections={sections as any} />
      )}
      <Dialog open={historyOpen} onOpenChange={setHistoryOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Histórico de versões (últimas 10)</DialogTitle></DialogHeader>
          {historyList.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma versão salva ainda. As versões são registradas a cada salvamento.</p>
          ) : (
            <div className="space-y-2 max-h-[60vh] overflow-y-auto">
              {historyList.map((h, i) => (
                <div key={i} className="flex items-center justify-between gap-2 border border-border rounded-md p-2 text-sm">
                  <div>
                    <div className="font-medium">{i === 0 ? "Versão atual" : `Versão -${i}`}</div>
                    <div className="text-xs text-muted-foreground">{new Date(h.savedAt).toLocaleString()} — “{(h.data?.title ?? "sem título").slice(0, 60)}”</div>
                  </div>
                  <Button size="sm" variant="outline" disabled={i === 0} onClick={() => {
                    if (!confirm("Restaurar esta versão? O conteúdo atual será substituído (você ainda poderá salvar para confirmar).")) return;
                    setEditing(h.data);
                    setOriginalSnapshot("__restored__");
                    setHistoryOpen(false);
                    toast.success("Versão restaurada. Revise e clique em Salvar.");
                  }}>Restaurar</Button>
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <LessonImageGenDialog
        open={imgGenOpen}
        onOpenChange={setImgGenOpen}
        defaultPrompt={[editing?.title, course?.title].filter(Boolean).join(" — ")}
        folder={`lessons/${editing?.id ?? courseId}`}
        onUse={(url, target) => setEditing(prev => {
          if (!prev) return prev;
          const content = { ...(prev.content ?? {}) };
          if (target === "cover") {
            content.image_url = url;
            content.image_width = content.image_width ?? 720;
          } else {
            content.extra_images = [...(content.extra_images ?? []), { url, width: 480, caption: "" }];
          }
          return { ...prev, content };
        })}
      />

      <LessonImageAiDialog
        open={!!imgAiTarget}
        onOpenChange={(o) => !o && setImgAiTarget(null)}
        lessonTitle={imgAiTarget?.title ?? ""}
        onConfirm={runImageAi}
        busy={imgAiBusy}
      />

      <YoutubePickerDialog
        open={ytPickerOpen}
        onOpenChange={setYtPickerOpen}
        initialQuery={editing?.content?.ai_meta?.youtube?.youtube_query ?? editing?.content?.youtube_query ?? editing?.title ?? ""}
        current={editing?.content?.youtube ?? null}
        onPick={(v: YoutubeVideo, q: string) => {
          if (!editing) return;
          const prevMeta = (editing.content?.ai_meta as any) ?? {};
          setEditing({
            ...editing,
            content: {
              ...(editing.content ?? {}),
              youtube: {
                videoId: v.videoId, title: v.title, channel: v.channel,
                thumbnail: v.thumbnail, url: v.url, duration_seconds: v.duration_seconds,
              },
              ai_meta: {
                ...prevMeta,
                youtube: {
                  youtube_query: q,
                  selected_video_id: v.videoId,
                  selected_at: new Date().toISOString(),
                  source: "manual",
                },
              },
            },
          });
          setYtPickerOpen(false);
          toast.success("Vídeo selecionado. Lembre-se de salvar a aula.");
        }}
        onClear={() => {
          if (!editing) return;
          const c = { ...(editing.content ?? {}) };
          delete (c as any).youtube;
          setEditing({ ...editing, content: c });
          setYtPickerOpen(false);
        }}
      />
    </div>
  );
};

const AdminCursoBuilder = () => <RequirePermission perm="manage_courses"><Inner /></RequirePermission>;
export default AdminCursoBuilder;