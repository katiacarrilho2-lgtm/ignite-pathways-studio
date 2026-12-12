import jsPDF from "jspdf";
import { MULTPLICK_LOGO_B64 } from "@/lib/corporativo/logo";

export type ChamadaPdfInput = { curso: string; turma: string; data: string; professor?: string; alunos: string[] };

const NAVY: [number, number, number] = [15, 32, 68];
const GOLD: [number, number, number] = [212, 170, 40];

/** Lista de chamada A4 retrato para impressão. Só nomes; RG e assinatura ficam em branco. */
export function gerarChamadaPdf(i: ChamadaPdfInput): jsPDF {
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  const W = 210, H = 297, M = 12, ROW = 9;
  const [y0, m0, d0] = i.data.split("-");
  const dataBr = `${d0}/${m0}/${y0}`;
  const cols = [{ t: "Nº", w: 12 }, { t: "Nome completo do aluno", w: 86 }, { t: "RG", w: 36 }, { t: "Assinatura", w: W - 2 * M - 134 }];
  const nomes = [...i.alunos, ...Array(5).fill("")];

  const header = () => {
    doc.setFillColor(...NAVY); doc.rect(0, 0, W, 30, "F");
    doc.setFillColor(...GOLD); doc.rect(0, 30, W, 1.2, "F");
    try { doc.addImage(MULTPLICK_LOGO_B64, "PNG", M, 7, 47, 16, undefined, "FAST"); } catch { /* logo opcional */ }
    doc.setTextColor(255, 255, 255); doc.setFont("helvetica", "bold"); doc.setFontSize(17);
    doc.text("LISTA DE CHAMADA", W - M, 17, { align: "right" });
    doc.setTextColor(0, 0, 0); doc.setFontSize(9.5);
    const lin = (lab: string, val: string, x: number, y: number, w: number) => {
      doc.setFont("helvetica", "bold"); doc.text(lab, x, y);
      const lx = x + doc.getTextWidth(lab) + 1.5;
      doc.setFont("helvetica", "normal");
      if (val) doc.text(doc.splitTextToSize(val, x + w - lx)[0], lx, y);
      else { doc.setDrawColor(120); doc.line(lx, y + 0.8, x + w, y + 0.8); }
    };
    lin("Curso:", i.curso, M, 39, W - 2 * M);
    lin("Turma:", i.turma, M, 46, 120);
    lin("Data:", dataBr, M + 128, 46, W - 2 * M - 128);
    lin("Professor(a):", (i.professor ?? "").trim(), M, 53, W - 2 * M);
    let x = M; const y = 58;
    doc.setFillColor(...NAVY); doc.rect(M, y, W - 2 * M, 7, "F");
    doc.setTextColor(255, 255, 255); doc.setFont("helvetica", "bold"); doc.setFontSize(9);
    cols.forEach(c => { doc.text(c.t, x + 2, y + 4.8); x += c.w; });
    doc.setTextColor(0, 0, 0); doc.setFont("helvetica", "normal");
    return y + 7;
  };

  const FOOT = 52; // observações + assinaturas na última página
  let y = header(); let n = 0;
  nomes.forEach((nome, idx) => {
    const ultima = idx === nomes.length - 1;
    if (y + ROW > H - 14 - (ultima ? FOOT : 0)) { doc.addPage(); y = header(); }
    n++;
    doc.setDrawColor(180); doc.setLineWidth(0.2);
    let x = M;
    cols.forEach(c => { doc.rect(x, y, c.w, ROW); x += c.w; });
    doc.setFontSize(9);
    doc.text(String(n), M + 2, y + 6);
    if (nome) doc.text(doc.splitTextToSize(nome, cols[1].w - 4)[0], M + cols[0].w + 2, y + 6);
    y += ROW;
  });

  y += 6;
  doc.setFont("helvetica", "bold"); doc.setFontSize(9.5); doc.text("Observações:", M, y);
  doc.setDrawColor(150);
  for (let k = 1; k <= 3; k++) doc.line(M, y + k * 7, W - M, y + k * 7);
  const ys = y + 40, half = (W - 2 * M - 16) / 2;
  doc.line(M, ys, M + half, ys); doc.line(W - M - half, ys, W - M, ys);
  doc.setFont("helvetica", "normal"); doc.setFontSize(8.5);
  doc.text("Assinatura do(a) professor(a)", M + half / 2, ys + 4.5, { align: "center" });
  doc.text("Assinatura da coordenação", W - M - half / 2, ys + 4.5, { align: "center" });

  const total = doc.getNumberOfPages();
  for (let p = 1; p <= total; p++) {
    doc.setPage(p); doc.setFillColor(...GOLD); doc.rect(M, H - 10, W - 2 * M, 0.4, "F");
    doc.setFontSize(7.5); doc.setTextColor(90);
    doc.text("Multplick — Formação Profissional", M, H - 6);
    doc.text(`Página ${p} de ${total}`, W - M, H - 6, { align: "right" });
  }
  return doc;
}
