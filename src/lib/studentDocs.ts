import { supabase } from "@/integrations/supabase/client";

export type DocDef = { key: string; label: string; desc?: string; opcional?: boolean };

export const DOC_TYPES: DocDef[] = [
  { key: "certidao", label: "Certidão de nascimento ou casamento", desc: "Documento obrigatório" },
  { key: "certificado_medio", label: "Certificado do Ensino Médio", desc: "Documento opcional", opcional: true },
  { key: "comprovante_experiencia", label: "Comprovante de Experiência", desc: "Declaração assinada, CTPS ou contrato" },
  { key: "comprovante_residencia", label: "Comprovante de Residência", desc: "Últimos 90 dias" },
  { key: "cpf", label: "CPF", desc: "Documento obrigatório" },
  { key: "foto_3x4", label: "Foto 3x4", desc: "Foto recente para o certificado" },
  { key: "historico_medio", label: "Histórico do Ensino Médio", desc: "Documento obrigatório" },
  { key: "reservista", label: "Reservista", desc: "Obrigatório para candidato masculino", opcional: true },
  { key: "rg", label: "RG ou CNH", desc: "Documento obrigatório" },
  { key: "titulo_eleitor", label: "Título de Eleitor", desc: "Documento obrigatório" },
];

export const EXTRA_DOC_TYPE = "documento_adicional";

export const ALL_DOC_KEYS = [...DOC_TYPES.map((d) => d.key), EXTRA_DOC_TYPE];

/** Tipos anexados só pela equipe na ficha do aluno (não aparecem no envio feito pelo aluno). */
export const ADMIN_DOC_TYPES: DocDef[] = [
  { key: "contrato", label: "Contrato" },
  { key: "contrato_assinado", label: "Contrato assinado" },
  { key: "comprovante_pagamento", label: "Recibo / Comprovante de pagamento" },
  { key: "ficha_matricula", label: "Ficha de matrícula" },
  { key: "comprovante_matricula_parceira", label: "Comprovante de matrícula na faculdade parceira" },
];

const LEGACY_LABELS: Record<string, string> = {
  historico_escolar: "Histórico escolar",
  diploma_medio: "Diploma do Ensino Médio",
  outros: "Outros",
};

export const DOC_LABEL = (key: string) =>
  key === EXTRA_DOC_TYPE
    ? "Documento adicional"
    : DOC_TYPES.find((d) => d.key === key)?.label
      ?? ADMIN_DOC_TYPES.find((d) => d.key === key)?.label
      ?? LEGACY_LABELS[key]
      ?? key;

/** Pastas fixas da aba Anexos, iguais para todos os alunos, nesta ordem. */
export const DOC_FOLDERS = [
  { key: "contratos", label: "Contratos" },
  { key: "pessoais", label: "Documentos Pessoais" },
  { key: "escolaridade", label: "Escolaridade" },
  { key: "experiencia", label: "Experiência Profissional" },
  { key: "financeiro", label: "Financeiro" },
  { key: "matricula", label: "Matrícula e Faculdade Parceira" },
] as const;

export type DocFolderKey = (typeof DOC_FOLDERS)[number]["key"];

const FOLDER_BY_TYPE: Record<string, DocFolderKey> = {
  contrato: "contratos",
  contrato_assinado: "contratos",
  rg: "pessoais",
  cpf: "pessoais",
  titulo_eleitor: "pessoais",
  reservista: "pessoais",
  foto_3x4: "pessoais",
  comprovante_residencia: "pessoais",
  certidao: "pessoais",
  documento_adicional: "pessoais",
  certificado_medio: "escolaridade",
  historico_medio: "escolaridade",
  historico_escolar: "escolaridade",
  diploma_medio: "escolaridade",
  comprovante_experiencia: "experiencia",
  comprovante_pagamento: "financeiro",
  ficha_matricula: "matricula",
  comprovante_matricula_parceira: "matricula",
};

/** Pasta de um tipo de documento; tipos desconhecidos ficam em Documentos Pessoais para nunca sumirem. */
export const docFolderOf = (docType: string): DocFolderKey => FOLDER_BY_TYPE[docType] ?? "pessoais";

export async function signedDocUrl(path: string, seconds = 3600) {
  const { data } = await supabase.storage.from("student-docs").createSignedUrl(path, seconds);
  return data?.signedUrl ?? null;
}

export async function uploadStudentDoc(userId: string, docType: string, file: File) {
  if (file.size > 10 * 1024 * 1024) throw new Error("Arquivo maior que 10 MB");
  const ext = file.name.split(".").pop()?.toLowerCase() || "pdf";
  const path = `${userId}/${docType}-${Date.now()}.${ext}`;
  const { error } = await supabase.storage.from("student-docs").upload(path, file, { upsert: true });
  if (error) throw error;
  const { error: dbErr } = await supabase.from("student_documents").insert({
    user_id: userId,
    doc_type: docType,
    file_path: path,
    file_name: file.name,
    mime: file.type,
    size_bytes: file.size,
    status: "enviado",
  });
  if (dbErr) throw dbErr;
  return path;
}
