import { describe, expect, it } from "vitest";
import { grantMessage, groupCoursesByCategory, parsePriceToCents } from "./coursePackages";

describe("pacotes de cursos", () => {
  it("converte o preço de referência em centavos e aceita vazio", () => {
    expect(parsePriceToCents("1.290,00")).toBe(129000);
    expect(parsePriceToCents("R$ 99,9")).toBe(9990);
    expect(parsePriceToCents("549.90")).toBe(54990);
    expect(parsePriceToCents("")).toBeNull();
    expect(parsePriceToCents("abc")).toBeUndefined();
  });

  it("agrupa por categoria e filtra pela busca", () => {
    const courses = [
      { id: "1", title: "Refrigeração", category: "Técnicos", published: true },
      { id: "2", title: "EJA Médio", category: "EJA", published: false },
      { id: "3", title: "Elétrica", category: "Técnicos", published: true },
    ];
    expect(groupCoursesByCategory(courses).map(g => [g.category, g.courses.map(c => c.title)])).toEqual([
      ["EJA", ["EJA Médio"]],
      ["Técnicos", ["Elétrica", "Refrigeração"]],
    ]);
    expect(groupCoursesByCategory(courses, "refrigeracao").flatMap(g => g.courses.map(c => c.id))).toEqual(["1"]);
  });

  it("monta a mensagem da liberação", () => {
    expect(grantMessage(3, 0)).toBe("3 cursos liberados");
    expect(grantMessage(1, 2)).toBe("1 curso liberado · 2 já estavam liberados");
    expect(grantMessage(0, 1)).toBe("0 cursos liberados · 1 já estava liberado");
  });
});
