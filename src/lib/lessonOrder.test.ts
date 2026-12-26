import { describe, expect, it, vi } from "vitest";
import { moveLessonBy, persistLessonOrder, reorderLessonsById, sequentialLessonOrder, type LessonOrderClient } from "./lessonOrder";

const lessons = [
  { id: "a", title: "Aula A", sort_order: 10 },
  { id: "b", title: "Aula B", sort_order: 10 },
  { id: "c", title: "Aula C", sort_order: 20 },
];

describe("ordenação das aulas", () => {
  it("move uma aula arrastada e remove posições duplicadas", () => {
    expect(reorderLessonsById(lessons, "c", "a").map(({ id, sort_order }) => ({ id, sort_order }))).toEqual([
      { id: "c", sort_order: 10 },
      { id: "a", sort_order: 20 },
      { id: "b", sort_order: 30 },
    ]);
  });

  it("move uma aula para baixo e renumera todo o módulo", () => {
    expect(moveLessonBy(lessons, "a", 1).map(({ id, sort_order }) => ({ id, sort_order }))).toEqual([
      { id: "b", sort_order: 10 },
      { id: "a", sort_order: 20 },
      { id: "c", sort_order: 30 },
    ]);
  });

  it("não permite sair dos limites do módulo", () => {
    expect(moveLessonBy(lessons, "a", -1)).toBe(lessons);
    expect(moveLessonBy(lessons, "c", 1)).toBe(lessons);
    expect(sequentialLessonOrder(lessons).map(l => l.sort_order)).toEqual([10, 20, 30]);
  });

  it("salva todas as posições novas na tabela de aulas", async () => {
    const update = vi.fn();
    const query = {
      update: (values: { sort_order: number }) => { update(values); return query; },
      eq: () => query,
      select: () => query,
      maybeSingle: async () => ({ data: { id: "a" }, error: null }),
    };
    const client = { from: () => query } as unknown as LessonOrderClient;
    await persistLessonOrder(client, "secao-1", reorderLessonsById(lessons, "c", "a"));
    expect(update.mock.calls).toEqual([[{ sort_order: 10 }], [{ sort_order: 20 }], [{ sort_order: 30 }]]);
  });

  it("não confirma a reordenação quando o banco não encontra a aula", async () => {
    const query = {
      update: () => query,
      eq: () => query,
      select: () => query,
      maybeSingle: async () => ({ data: null, error: null }),
    };
    const client = { from: () => query } as unknown as LessonOrderClient;
    await expect(persistLessonOrder(client, "secao-1", lessons)).rejects.toThrow("Aula não encontrada");
  });
});
