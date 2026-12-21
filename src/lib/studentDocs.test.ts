import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { ADMIN_DOC_TYPES, DOC_FOLDERS, DOC_LABEL, docFolderOf } from "./studentDocs";

describe("pastas dos anexos do aluno", () => {
  it("mantém as 6 pastas fixas na ordem pedida", () => {
    expect(DOC_FOLDERS.map((f) => f.label)).toEqual([
      "Contratos",
      "Documentos Pessoais",
      "Escolaridade",
      "Experiência Profissional",
      "Financeiro",
      "Matrícula e Faculdade Parceira",
    ]);
  });

  it("arquiva cada tipo na pasta correspondente", () => {
    const esperado: Record<string, string[]> = {
      contratos: ["contrato", "contrato_assinado"],
      pessoais: ["rg", "cpf", "titulo_eleitor", "reservista", "foto_3x4", "comprovante_residencia", "certidao", "documento_adicional"],
      escolaridade: ["certificado_medio", "historico_medio"],
      experiencia: ["comprovante_experiencia"],
      financeiro: ["comprovante_pagamento"],
      matricula: ["ficha_matricula", "comprovante_matricula_parceira"],
    };
    for (const [pasta, tipos] of Object.entries(esperado)) {
      for (const t of tipos) expect(docFolderOf(t), t).toBe(pasta);
    }
  });

  it("não esconde documentos de tipo desconhecido", () => {
    expect(docFolderOf("tipo_antigo_qualquer")).toBe("pessoais");
  });

  it("oferece os novos tipos com os nomes pedidos", () => {
    expect(ADMIN_DOC_TYPES.map((d) => d.label)).toEqual([
      "Contrato",
      "Contrato assinado",
      "Recibo / Comprovante de pagamento",
      "Ficha de matrícula",
      "Comprovante de matrícula na faculdade parceira",
    ]);
    expect(DOC_LABEL("ficha_matricula")).toBe("Ficha de matrícula");
  });
});
