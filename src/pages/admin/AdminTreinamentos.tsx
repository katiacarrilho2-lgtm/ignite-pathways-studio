import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

type Curso = { id: string; title: string; description: string | null; image_url: string | null };
type Attempt = { id: string; user_id: string; lesson_id: string; score: number; passing_score: number; passed: boolean; wrong_questions: number[]; created_at: string };

export default function AdminTreinamentos() {
  const nav = useNavigate();
  const [cursos, setCursos] = useState<Curso[] | null>(null);
  const [erro, setErro] = useState(false);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [lessons, setLessons] = useState<Record<string, string>>({});
  const [opening, setOpening] = useState<string | null>(null);

  useEffect(() => {
    supabase.from("courses").select("id,title,description,image_url").eq("is_treinamento", true).order("title")
      .then(({ data, error }) => { if (error) setErro(true); setCursos((data as Curso[]) ?? []); });
    (supabase.from("training_quiz_attempts" as any).select("*").order("created_at", { ascending: false }).limit(500) as any)
      .then(async ({ data }: any) => {
        const list = (data ?? []) as Attempt[];
        setAttempts(list);
        const uids = [...new Set(list.map(a => a.user_id))];
        const lids = [...new Set(list.map(a => a.lesson_id))];
        if (uids.length) {
          const { data: ps } = await supabase.from("profiles").select("user_id, display_name").in("user_id", uids);
          setNames(Object.fromEntries((ps ?? []).map((p: any) => [p.user_id, p.display_name ?? "—"])));
        }
        if (lids.length) {
          const { data: ls } = await supabase.from("course_lessons").select("id,title").in("id", lids);
          setLessons(Object.fromEntries((ls ?? []).map((l: any) => [l.id, l.title])));
        }
      });
  }, []);

  const abrir = async (id: string) => {
    setOpening(id);
    const { data, error } = await supabase.rpc("treinamento_iniciar" as any, { _course_id: id } as any);
    setOpening(null);
    if (error) return toast.error("Você não tem permissão para este treinamento.");
    nav(`/admin/treinamentos/curso/${data}`);
  };

  const porPessoa = Object.values(attempts.reduce((acc, a) => {
    const k = a.user_id;
    acc[k] ??= { user_id: k, total: 0, aprovadas: 0, soma: 0 };
    acc[k].total++; acc[k].soma += a.score; if (a.passed) acc[k].aprovadas++;
    return acc;
  }, {} as Record<string, { user_id: string; total: number; aprovadas: number; soma: number }>));

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Treinamentos da equipe</h1>
        <p className="text-muted-foreground text-sm">Cursos internos, só para funcionários autorizados. Os quizzes precisam ser aprovados para avançar.</p>
      </div>
      {erro && <p className="text-destructive text-sm">Não foi possível carregar os treinamentos.</p>}
      {cursos === null ? <p className="text-muted-foreground">Carregando…</p> : cursos.length === 0 ? (
        <p className="text-muted-foreground">Nenhum treinamento disponível.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {cursos.map((c) => (
            <button key={c.id} onClick={() => abrir(c.id)} disabled={opening === c.id} className="text-left rounded-lg border bg-card overflow-hidden hover:shadow-md transition">
              {c.image_url && <img src={c.image_url} alt="" className="h-36 w-full object-cover" />}
              <div className="p-4">
                <h2 className="font-semibold">{c.title}</h2>
                {c.description && <p className="text-sm text-muted-foreground line-clamp-2 mt-1">{c.description}</p>}
                <span className="text-sm text-primary mt-2 inline-block">{opening === c.id ? "Abrindo…" : "Abrir treinamento →"}</span>
              </div>
            </button>
          ))}
        </div>
      )}

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Desempenho</h2>
        {attempts.length === 0 ? <p className="text-sm text-muted-foreground">Nenhuma tentativa registrada ainda.</p> : (
          <>
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full text-sm">
                <thead className="bg-muted/50"><tr><th className="p-2 text-left">Funcionário</th><th className="p-2">Tentativas</th><th className="p-2">Aprovações</th><th className="p-2">Média</th></tr></thead>
                <tbody>{porPessoa.map(p => (
                  <tr key={p.user_id} className="border-t"><td className="p-2">{names[p.user_id] ?? "—"}</td><td className="p-2 text-center">{p.total}</td><td className="p-2 text-center">{p.aprovadas}</td><td className="p-2 text-center">{Math.round(p.soma / p.total)}%</td></tr>
                ))}</tbody>
              </table>
            </div>
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full text-sm">
                <thead className="bg-muted/50"><tr><th className="p-2 text-left">Data</th><th className="p-2 text-left">Funcionário</th><th className="p-2 text-left">Quiz</th><th className="p-2">Nota</th><th className="p-2">Resultado</th><th className="p-2">Questões erradas</th></tr></thead>
                <tbody>{attempts.map(a => (
                  <tr key={a.id} className="border-t">
                    <td className="p-2 whitespace-nowrap">{new Date(a.created_at).toLocaleString("pt-BR")}</td>
                    <td className="p-2">{names[a.user_id] ?? "—"}</td>
                    <td className="p-2">{lessons[a.lesson_id] ?? "—"}</td>
                    <td className="p-2 text-center">{a.score}% <span className="text-muted-foreground">(mín. {a.passing_score}%)</span></td>
                    <td className={`p-2 text-center font-medium ${a.passed ? "text-green-600" : "text-red-600"}`}>{a.passed ? "Aprovado" : "Reprovado"}</td>
                    <td className="p-2 text-center">{a.wrong_questions?.length ? a.wrong_questions.map(n => n + 1).join(", ") : "—"}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
