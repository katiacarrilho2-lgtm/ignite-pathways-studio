const MAIN_COURSE = "tecnico-em-refrigeracao-e-climatizacao";
const COMBO_COURSES = [
  "instalacao-e-manutencao-do-ar-condicionado",
  "pmoc-do-a-ao-z",
  "placas",
  "principais-defeitos-do-ar-condiciopnado",
];

export const REFRIGERACAO_COMBO_PAYMENT = "https://mpago.la/1QpqeiT";
export const REFRIGERACAO_COMBO_ENROLLMENT = `/matricula/${MAIN_COURSE}?combo=${COMBO_COURSES.join(",")}&pagar=${encodeURIComponent(REFRIGERACAO_COMBO_PAYMENT)}`;

export function getRefrigeracaoComboPayment(slug: string | undefined, combo: string): string {
  const courses = new Set(combo.split(",").map(value => value.trim()).filter(Boolean));
  return slug === MAIN_COURSE && courses.size === COMBO_COURSES.length && COMBO_COURSES.every(value => courses.has(value))
    ? REFRIGERACAO_COMBO_PAYMENT
    : "";
}