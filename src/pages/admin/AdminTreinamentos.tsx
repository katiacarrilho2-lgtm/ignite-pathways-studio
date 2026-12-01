import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";

type Curso = { id: string; title: string; description: string | null; image_url: string | null };

export default function AdminTreinamentos() {
  const [cursos, setCursos] = useState<Curso[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    supabase
      .from("courses")
      .select("id,title,description,image_url")
      .eq("is_treinamento", true)
      .order("title")
      .then(({ data, error }) => {
        if (error) setErro(error.message);
        setCursos((data as Curso[]) ?? []);
      });
  }, []);

  return (
    <div className="p-6 space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Treinamentos da equipe</h1>
        <p className="text-muted-foreground text-sm">Cursos internos, visíveis apenas para funcionários autorizados.</p>
      </div>
      {erro && <p className="text-destructive text-sm">Não foi possível carregar os treinamentos.</p>}
      {cursos === null ? (
        <p className="text-muted-foreground">Carregando…</p>
      ) : cursos.length === 0 ? (
        <p className="text-muted-foreground">Nenhum treinamento disponível.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {cursos.map((c) => (
            <Link key={c.id} to={`/admin/cursos/${c.id}/preview`} className="rounded-lg border bg-card overflow-hidden hover:shadow-md transition">
              {c.image_url && <img src={c.image_url} alt="" className="h-36 w-full object-cover" />}
              <div className="p-4">
                <h2 className="font-semibold">{c.title}</h2>
                {c.description && <p className="text-sm text-muted-foreground line-clamp-2 mt-1">{c.description}</p>}
                <span className="text-sm text-primary mt-2 inline-block">Abrir treinamento →</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
