import { useState } from "react";
import { trpc } from "../lib/trpc";
import { driveThumb, isDriveFolder, MATERIAL_KINDS, MATERIAL_LABEL, type MaterialKind } from "@shared/materials";
import { Button, Card, Empty, ErrorText, Field, Input, Modal, Select } from "./ui";

export type Material = { id: number; kind: MaterialKind; title: string; url: string; year: number | null; notes: string | null };

function FolderIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={1.5}>
      <path d="M3 7.5A1.5 1.5 0 0 1 4.5 6h4.4l2 2h8.6A1.5 1.5 0 0 1 21 9.5v8a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z" />
    </svg>
  );
}

function Thumb({ m }: { m: Material }) {
  const [broken, setBroken] = useState(false);
  const src = driveThumb(m.url);
  if (src && !broken) return <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(true)} className="w-full h-full object-cover" />;
  return (
    <div className="w-full h-full grid place-items-center text-gray-1">
      <div className="text-center">
        {isDriveFolder(m.url) ? <FolderIcon className="w-10 h-10 mx-auto" /> : <div className="font-display text-2xl font-semibold">{MATERIAL_LABEL[m.kind].slice(0, 2).toUpperCase()}</div>}
        <div className="text-[11px] mt-1">{isDriveFolder(m.url) ? "pasta no Drive" : "abrir no Drive"}</div>
      </div>
    </div>
  );
}

/** Grade de materiais, na ordem dos tipos (crachá, certificado, fichário...). */
export function MaterialGrid({ items, onEdit, empty }: { items: Material[]; onEdit?: (m: Material) => void; empty: string }) {
  if (!items.length) return <Empty>{empty}</Empty>;
  const order = MATERIAL_KINDS.map((k) => k.value);
  const sorted = [...items].sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
      {sorted.map((m) => (
        <div key={m.id} className="group rounded-2xl bg-paper overflow-hidden border border-line/60 flex flex-col">
          <a href={m.url} target="_blank" rel="noreferrer" className="block aspect-[4/3] bg-white/60 overflow-hidden"><Thumb m={m} /></a>
          <div className="p-3 flex-1 flex flex-col">
            <div className="text-[11px] font-semibold text-blue uppercase tracking-wider mb-1">{MATERIAL_LABEL[m.kind]}</div>
            <a href={m.url} target="_blank" rel="noreferrer" className="block text-[13px] font-medium leading-snug hover:text-blue flex-1">{m.title}</a>
            <div className="flex items-center justify-between mt-2 text-[12px] text-gray-2">
              <span>{m.year ?? ""}</span>
              {onEdit && <button onClick={() => onEdit(m)} className="opacity-0 group-hover:opacity-100 hover:text-ink cursor-pointer">editar</button>}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

/** Cadastro de um material (link do Drive). */
export function MaterialModal({ open, onClose, target, editing }: { open: boolean; onClose: () => void; target: { productId: number } | { classId: number }; editing: Material | null }) {
  const utils = trpc.useUtils();
  const blank = { kind: "cracha" as MaterialKind, title: "", url: "", year: String(new Date().getFullYear() + (new Date().getMonth() >= 9 ? 1 : 0)) };
  const [f, setF] = useState(blank);
  const [lastKey, setLastKey] = useState<string>("");
  const key = `${open}-${editing?.id ?? "novo"}`;
  if (key !== lastKey) {
    setLastKey(key);
    setF(editing ? { kind: editing.kind, title: editing.title, url: editing.url, year: editing.year ? String(editing.year) : "" } : blank);
  }
  const done = () => { utils.materials.invalidate(); onClose(); };
  const save = trpc.materials.save.useMutation({ onSuccess: done });
  const remove = trpc.materials.remove.useMutation({ onSuccess: done });
  return (
    <Modal open={open} onClose={onClose} title={editing ? "Editar material" : "Adicionar material"}>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Tipo">
            <Select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as MaterialKind })}>
              {MATERIAL_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
            </Select>
          </Field>
          <Field label="Ano"><Input inputMode="numeric" value={f.year} onChange={(e) => setF({ ...f, year: e.target.value.replace(/\D/g, "").slice(0, 4) })} /></Field>
        </div>
        <Field label="Nome"><Input placeholder="Ex.: Crachá 2027 (modelo)" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
        <Field label="Link do Drive" hint="No Drive: botão direito no arquivo ou pasta › Compartilhar › Copiar link.">
          <Input placeholder="https://drive.google.com/…" value={f.url} onChange={(e) => setF({ ...f, url: e.target.value })} />
        </Field>
        <ErrorText error={save.error} />
        <div className="flex justify-between pt-2">
          {editing ? <Button variant="danger" onClick={() => remove.mutate({ id: editing.id })}>Remover</Button> : <span />}
          <Button
            disabled={!f.title.trim() || !f.url.trim()}
            onClick={() => save.mutate({ ...(editing ? { id: editing.id } : target), kind: f.kind, title: f.title, url: f.url.trim(), year: f.year ? Number(f.year) : null })}
          >Salvar</Button>
        </div>
      </div>
    </Modal>
  );
}

/** Faixa com a pasta do Drive (abrir / definir). */
export function FolderBar({ label, url, target }: { label: string; url: string | null; target: { productId: number } | { classId: number } }) {
  const utils = trpc.useUtils();
  const [editing, setEditing] = useState(false);
  const [v, setV] = useState(url ?? "");
  const set = trpc.materials.setFolder.useMutation({ onSuccess: () => { utils.materials.invalidate(); setEditing(false); } });
  return (
    <Card className="px-5 py-4 flex items-center gap-4">
      <FolderIcon className="w-6 h-6 text-blue shrink-0" />
      <div className="flex-1 min-w-0">
        <div className="text-[12px] text-gray-2">{label}</div>
        {editing ? (
          <div className="flex gap-2 mt-1">
            <Input autoFocus placeholder="Link da pasta no Drive" value={v} onChange={(e) => setV(e.target.value)} />
            <Button onClick={() => set.mutate({ ...target, url: v.trim() || null })}>Salvar</Button>
            <Button variant="ghost" onClick={() => setEditing(false)}>Cancelar</Button>
          </div>
        ) : url ? <a href={url} target="_blank" rel="noreferrer" className="text-sm font-medium hover:text-blue truncate block">Abrir pasta no Drive ↗</a> : <div className="text-sm text-gray-1">Nenhuma pasta ligada ainda</div>}
        <ErrorText error={set.error} />
      </div>
      {!editing && <Button variant="outline" size="sm" onClick={() => { setV(url ?? ""); setEditing(true); }}>{url ? "Trocar pasta" : "Ligar pasta"}</Button>}
    </Card>
  );
}

export const thumbHint = "As miniaturas aparecem para quem está logado no Google com acesso à pasta. Os arquivos continuam no Drive; o sistema só guarda o link.";

