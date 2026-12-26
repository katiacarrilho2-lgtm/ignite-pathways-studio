import type { SupabaseClient } from "@supabase/supabase-js";

export type OrderableLesson = { id: string; sort_order: number };

export const sequentialLessonOrder = <T extends OrderableLesson>(lessons: T[]): T[] =>
  lessons.map((lesson, index) => ({ ...lesson, sort_order: (index + 1) * 10 }));

export const reorderLessonsById = <T extends OrderableLesson>(lessons: T[], activeId: string, overId: string): T[] => {
  const from = lessons.findIndex(lesson => lesson.id === activeId);
  const to = lessons.findIndex(lesson => lesson.id === overId);
  if (from < 0 || to < 0 || from === to) return lessons;
  const next = [...lessons];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return sequentialLessonOrder(next);
};

export const moveLessonBy = <T extends OrderableLesson>(lessons: T[], lessonId: string, direction: -1 | 1): T[] => {
  const from = lessons.findIndex(lesson => lesson.id === lessonId);
  const to = from + direction;
  if (from < 0 || to < 0 || to >= lessons.length) return lessons;
  const next = [...lessons];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return sequentialLessonOrder(next);
};

export type LessonOrderClient = Pick<SupabaseClient, "from">;

export const persistLessonOrder = async (client: LessonOrderClient, sectionId: string, lessons: OrderableLesson[]) => {
  for (const lesson of lessons) {
    const { data, error } = await client.from("course_lessons")
      .update({ sort_order: lesson.sort_order })
      .eq("id", lesson.id)
      .eq("section_id", sectionId)
      .select("id")
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new Error("Aula não encontrada ou sem permissão para reordenar.");
  }
};
