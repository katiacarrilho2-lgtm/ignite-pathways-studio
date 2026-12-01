// Treinamentos internos: o colaborador só avança até o primeiro quiz ainda não aprovado.
export type GateLesson = { id: string; lesson_type: string };
export function firstBlockingIndex(lessons: GateLesson[], completed: Record<string, boolean>): number {
  const i = lessons.findIndex((l) => l.lesson_type === "quiz" && !completed[l.id]);
  return i === -1 ? lessons.length : i;
}
export function canOpenLesson(index: number, lessons: GateLesson[], completed: Record<string, boolean>): boolean {
  return index <= firstBlockingIndex(lessons, completed);
}
