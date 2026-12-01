import { describe, it, expect } from "vitest";
import { canOpenLesson, firstBlockingIndex } from "./trainingGate";
const ls = [
  { id: "t1", lesson_type: "text" }, { id: "q1", lesson_type: "quiz" },
  { id: "t2", lesson_type: "text" }, { id: "q2", lesson_type: "quiz" },
];
describe("bloqueio de treinamentos", () => {
  it("reprovado no quiz não avança além dele", () => {
    expect(firstBlockingIndex(ls, {})).toBe(1);
    expect(canOpenLesson(1, ls, {})).toBe(true);
    expect(canOpenLesson(2, ls, {})).toBe(false);
  });
  it("aprovado libera até o próximo quiz", () => {
    expect(canOpenLesson(3, ls, { q1: true })).toBe(true);
    expect(canOpenLesson(2, ls, { q1: true })).toBe(true);
  });
  it("todos aprovados libera tudo", () => {
    expect(firstBlockingIndex(ls, { q1: true, q2: true })).toBe(4);
  });
});
