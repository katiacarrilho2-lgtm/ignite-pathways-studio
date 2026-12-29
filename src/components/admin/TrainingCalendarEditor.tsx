import type { ChangeEvent } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  STATUS_LABELS, UF_NAMES, emptyEntry, safeLink,
  type CalendarEntry, type CalendarSettings, type CalendarStatus, type UF,
} from "@/lib/trainingCalendar";

type Props = {
  value: CalendarSettings;
  onChange: (update: (previous: CalendarSettings) => CalendarSettings) => void;
  onUpload: (file: File, apply: (url: string) => void) => Promise<void>;
  busy: boolean;
};

function Field({ label, id, value, onChange, placeholder, type = "text" }: {
  label: string; id: string; value: string; onChange: (v: string) => void; placeholder?: string; type?: string;
}) {
  return <div className="space-y-1.5"><Label htmlFor={id}>{label}</Label><Input id={id} type={type} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} /></div>;
}

function PhotoField({ id, value, fallback, onChange, onUpload, busy }: {
  id: string; value: string; fallback?: string; onChange: (v: string) => void; onUpload: Props["onUpload"]; busy: boolean;
}) {
  const src = safeLink(value) || fallback;
  const handleUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) void onUpload(file, onChange);
  };
  return <div className="space-y-3">
    {src && <img className="w-full max-w-sm aspect-[16/9] object-cover rounded-lg border" src={src} alt="Prévia da imagem" />}
    <Label htmlFor={id + "-file"} className="flex flex-wrap items-center gap-2"><Upload className="size-4" /> Enviar fotografia</Label>
    <Input id={id + "-file"} type="file" accept="image/*" disabled={busy} onChange={handleUpload} />
    <Field id={id + "-url"} label="Ou cole o endereço da imagem" value={value} onChange={onChange} placeholder="https://..." />
    {value && <Button type="button" variant="ghost" size="sm" onClick={() => onChange("")}>{fallback ? "Restaurar imagem ilustrativa" : "Remover imagem"}</Button>}
  </div>;
}

export function TrainingCalendarEditor({ value, onChange, onUpload, busy }: Props) {
  const patch = (update: Partial<CalendarSettings>) => onChange((previous) => ({ ...previous, ...update }));
  const editEntry = (id: string, update: Partial<CalendarEntry>) =>
    onChange((previous) => ({ ...previous, entries: previous.entries.map((entry) => entry.id === id ? { ...entry, ...update } : entry) }));
  const add = () => onChange((previous) => ({ ...previous, entries: [...previous.entries, emptyEntry(crypto.randomUUID())] }));
  const remove = (id: string) => onChange((previous) => ({ ...previous, entries: previous.entries.filter((entry) => entry.id !== id) }));
  const move = (id: string, delta: number) => onChange((previous) => {
    const entries = [...previous.entries];
    const index = entries.findIndex((entry) => entry.id === id);
    const target = index + delta;
    if (index < 0 || target < 0 || target >= entries.length) return previous;
    [entries[index], entries[target]] = [entries[target], entries[index]];
    return { ...previous, entries };
  });
  return (
    <fieldset disabled={busy} className="space-y-6 min-w-0">
      <Card>
        <CardHeader><CardTitle>Calendário de turmas</CardTitle></CardHeader>
        <CardContent className="space-y-5">
          <div className="flex flex-wrap items-center gap-3">
            <Switch id="calendar-enabled" checked={value.enabled} onCheckedChange={(enabled) => patch({ enabled })} />
            <Label htmlFor="calendar-enabled">Exibir calendário na página inicial</Label>
          </div>
          <p className="text-sm text-muted-foreground">Edite à vontade. Salvar rascunho e visualizar não altera a versão pública. Use Publicar quando estiver pronto. Desative a seção e publique para ocultá-la.</p>
          <div className="space-y-3">
              <Field id="calendar-eyebrow" label="Texto acima do título" value={value.eyebrow} onChange={(eyebrow) => patch({ eyebrow })} />
              <Field id="calendar-title-input" label="Título" value={value.title} onChange={(title) => patch({ title })} />
              <div className="space-y-1.5"><Label htmlFor="calendar-subtitle">Texto de apresentação</Label><Textarea id="calendar-subtitle" rows={3} value={value.subtitle} onChange={(e) => patch({ subtitle: e.target.value })} /></div>
          </div>
          <div className="space-y-1.5"><Label htmlFor="calendar-planning-note">Avisos abaixo das turmas</Label><Textarea id="calendar-planning-note" rows={2} value={value.planning_note} onChange={(e) => patch({ planning_note: e.target.value })} /></div>
          <p className="text-xs text-muted-foreground">Para destacar uma palavra ou um tópico em negrito, escreva **texto** nos campos de apresentação, grade, cronograma, combo e público-alvo. Parágrafos separados por uma linha em branco ficam mais fáceis de ler.</p>
          <p className="text-sm text-muted-foreground">A home mostra somente as cidades e datas. Cada cidade abre uma página com todos os cursos cadastrados nela e pré-cadastro integrado ao CRM.</p>
        </CardContent>
      </Card>
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div><h2 className="text-xl font-bold text-primary">Cidades e turmas</h2><p className="text-sm text-muted-foreground">Cadastre quantas precisar, na ordem que preferir.</p></div>
        <Button type="button" onClick={add}><Plus className="size-4" /> Nova turma</Button>
      </div>
      {value.entries.map((entry, index) => {
        const id = "calendar-" + entry.id;
        const set = (u: Partial<CalendarEntry>) => editEntry(entry.id, u);
        return (
          <Card key={entry.id}>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <CardTitle className="text-lg break-words">{entry.city || "Nova turma"} · {entry.state}</CardTitle>
              <div className="flex gap-1 items-center">
                <Button type="button" size="icon" variant="outline" disabled={busy || index === 0} onClick={() => move(entry.id, -1)} aria-label="Mover turma para cima"><ArrowUp className="size-4" /></Button>
                <Button type="button" size="icon" variant="outline" disabled={busy || index === value.entries.length - 1} onClick={() => move(entry.id, 1)} aria-label="Mover turma para baixo"><ArrowDown className="size-4" /></Button>
                <Button type="button" variant="ghost" size="icon" disabled={busy} onClick={() => { if (window.confirm("Excluir esta turma do rascunho? A versão pública só muda ao publicar.")) remove(entry.id); }} aria-label="Excluir turma"><Trash2 className="size-4 text-destructive" /></Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-2"><Switch id={id + "-visible"} checked={entry.visible} onCheckedChange={(visible) => set({ visible })} /><Label htmlFor={id + "-visible"}>Mostrar esta turma no calendário</Label></div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <Field id={id + "-city"} label="Cidade" value={entry.city} onChange={(city) => set({ city })} />
                <div className="space-y-1.5"><Label htmlFor={id + "-uf"}>Estado</Label><select id={id + "-uf"} className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={entry.state} onChange={(e) => set({ state: e.target.value as UF })}>
                  {Object.entries(UF_NAMES).sort((a, b) => a[1].localeCompare(b[1], "pt-BR")).map(([key, name]) => <option key={key} value={key}>{name} ({key})</option>)}
                </select></div>
                <div className="space-y-1.5"><Label htmlFor={id + "-status"}>Situação</Label><select id={id + "-status"} className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={entry.status} onChange={(e) => set({ status: e.target.value as CalendarStatus })}>
                  {Object.entries(STATUS_LABELS).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
                </select></div>
                <Field id={id + "-date"} label="Data (se confirmada)" type="date" value={entry.date} onChange={(date) => set({ date })} />
                <Field id={id + "-time"} label="Horário (opcional)" value={entry.time} onChange={(time) => set({ time })} placeholder="Ex.: 8h às 17h" />
                <Field id={id + "-price"} label="Valor (opcional)" value={entry.price} onChange={(price) => set({ price })} placeholder="Ex.: R$ 899,90" />
              </div>
              <Field id={id + "-venue"} label="Local / endereço (opcional)" value={entry.venue} onChange={(venue) => set({ venue })} />
              <Field id={id + "-course-title"} label="Nome do curso ou combo" value={entry.course_title || ""} onChange={(course_title) => set({ course_title })} placeholder="Deixe em branco para captar interesse geral na cidade" />
              <div className="grid gap-3 sm:grid-cols-2">
                <Field id={id + "-workload"} label="Carga horária" value={entry.workload || ""} onChange={(workload) => set({ workload })} />
                <Field id={id + "-modality"} label="Modalidade" value={entry.modality || ""} onChange={(modality) => set({ modality })} />
              </div>
              <div className="space-y-1.5"><Label htmlFor={id + "-description"}>Apresentação do curso</Label><Textarea id={id + "-description"} rows={4} value={entry.description} onChange={(e) => set({ description: e.target.value })} /></div>
              {([{ key: "learning", label: "O que o aluno vai aprender (grade curricular)" }, { key: "schedule", label: "Cronograma e etapas" }, { key: "combo", label: "Combo, bônus e benefícios" }, { key: "audience", label: "Público-alvo e pré-requisitos" }] as const).map(field => <div key={field.key} className="space-y-1.5"><Label htmlFor={id + "-" + field.key}>{field.label}</Label><Textarea id={id + "-" + field.key} rows={3} value={entry[field.key] || ""} onChange={e => set({ [field.key]: e.target.value })} /></div>)}
              <Field id={id + "-button"} label="Texto do botão de interesse (opcional)" value={entry.cta_label} onChange={(cta_label) => set({ cta_label })} placeholder="Tenho interesse" />
              <p className="text-xs text-muted-foreground">{entry.status === "closed" ? "Turma encerrada: o formulário é oculto." : "O botão abre o pré-cadastro. Os dados chegam no CRM – Calendário 2027."}</p>
              <PhotoField id={id + "-photo"} value={entry.image_url} onChange={(image_url) => set({ image_url })} onUpload={onUpload} busy={busy} />
            </CardContent>
          </Card>
        );
      })}
      {value.entries.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma turma cadastrada. Clique em Nova turma para começar.</p>}
      <Button type="button" variant="outline" onClick={add}><Plus className="size-4" /> Adicionar outra turma</Button>
    </fieldset>
  );
}
