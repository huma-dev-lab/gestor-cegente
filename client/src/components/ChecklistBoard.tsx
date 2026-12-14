import { useState } from "react";
import { trpc } from "../lib/trpc";
import { dateBR, relDue, todayIso } from "../lib/format";
import { checklistState } from "@shared/rules";
import { materialKindForTask, MATERIAL_LABEL } from "@shared/materials";
import { Button, Card, cx, Empty, Input, Progress, Select } from "./ui";

type Item = { id: number; text: string; area: string | null; dueDate: string | null; doneAt: Date | string | null; ownerId: number | null };

type Lib = { kind: string; url: string; title: string }[];

/** Lista de tarefas agrupada por etapa (área). `library` = modelos da formação, para o atalho "ver modelo". */
export function ChecklistBoard({ title, items, target, hint, library = [] }: { title: string; items: Item[]; target: { sessionId: number } | { classId: number }; hint?: string; library?: Lib }) {
  const lookups = trpc.settings.lookups.useQuery();
  const utils = trpc.useUtils();
  const refresh = () => { utils.sessions.invalidate(); utils.classes.invalidate(); };
  const updItem = trpc.sessions.updateItem.useMutation({ onSuccess: refresh });
  const addItem = trpc.sessions.addItem.useMutation({ onSuccess: refresh });
  const rmItem = trpc.sessions.removeItem.useMutation({ onSuccess: refresh });
  const [newItem, setNewItem] = useState({ text: "", dueDate: "" });
  const [hideDone, setHideDone] = useState(false);
  const today = todayIso();
  const done = items.filter((i) => i.doneAt).length;
  const pct = items.length ? Math.round((done / items.length) * 100) : 0;
  const areas = [...new Set(items.map((i) => i.area ?? "Geral"))];
  const late = items.filter((i) => checklistState(i, today) === "atrasado").length;

  return (
    <Card className="p-6">
      <div className="flex items-center justify-between mb-2 gap-3">
        <h3 className="text-lg">{title}</h3>
        <div className="flex items-center gap-4 text-sm text-gray-2">
          {late > 0 && <span className="text-bad font-semibold">{late} atrasada(s)</span>}
          <span>{done}/{items.length} feitas</span>
          <label className="flex items-center gap-1.5 text-[13px] cursor-pointer"><input type="checkbox" className="accent-blue" checked={hideDone} onChange={(e) => setHideDone(e.target.checked)} />esconder feitas</label>
        </div>
      </div>
      <Progress pct={pct} />
      {hint && <p className="text-[12px] text-gray-2 mt-3">{hint}</p>}
      <div className="mt-6 space-y-6">
        {areas.map((area) => {
          const list = items.filter((i) => (i.area ?? "Geral") === area && !(hideDone && i.doneAt));
          if (!list.length) return null;
          return (
            <div key={area}>
              <div className="text-[12px] font-semibold text-gray-2 uppercase tracking-wider mb-2">{area}</div>
              <div className="space-y-1.5">
                {list.map((i) => {
                  const st = checklistState(i, today);
                  return (
                    <div key={i.id} className={cx("group flex items-center gap-3 rounded-xl px-3 py-2.5", st === "feito" ? "bg-paper/60" : st === "atrasado" ? "bg-bad/8" : "bg-paper")}>
                      <input type="checkbox" className="accent-blue cursor-pointer w-4 h-4 shrink-0" checked={!!i.doneAt} onChange={(e) => updItem.mutate({ id: i.id, done: e.target.checked })} />
                      <span className={cx("flex-1 text-sm", st === "feito" && "line-through text-gray-1")}>{i.text}</span>
                      {(() => {
                        const k = materialKindForTask(i.text);
                        const m = k && library.find((x) => x.kind === k);
                        return m ? <a href={m.url} target="_blank" rel="noreferrer" title={m.title} className="shrink-0 rounded-full border border-blue/30 text-blue px-2.5 h-6 inline-flex items-center text-[11px] font-semibold hover:bg-blue hover:text-white">modelo de {MATERIAL_LABEL[k].toLowerCase()} ↗</a> : null;
                      })()}
                      <Select value={i.ownerId ?? 0} onChange={(e) => updItem.mutate({ id: i.id, ownerId: Number(e.target.value) || null })} className="!h-7 !w-32 !text-[12px] !px-2 !rounded-lg">
                        <option value={0}>Sem dono</option>
                        {lookups.data?.users.filter((u) => u.active).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                      </Select>
                      <span className={cx("text-[12px] w-24 text-right whitespace-nowrap", st === "atrasado" ? "text-bad font-semibold" : st === "esta_semana" ? "text-[#9A6200]" : "text-gray-2")} title={dateBR(i.dueDate)}>
                        {i.dueDate ? (st === "feito" ? dateBR(i.dueDate, { day: "2-digit", month: "2-digit" }) : relDue(i.dueDate)) : "sem data"}
                      </span>
                      <button onClick={() => rmItem.mutate({ id: i.id })} className="opacity-0 group-hover:opacity-100 text-gray-1 hover:text-bad cursor-pointer" title="Remover">×</button>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
        {items.length === 0 && <Empty>Sem tarefas. Configure o modelo da formação em Configurações › Checklists.</Empty>}
      </div>
      <div className="flex gap-2 mt-5">
        <Input placeholder="Adicionar tarefa só aqui" value={newItem.text} onChange={(e) => setNewItem({ ...newItem, text: e.target.value })} />
        <Input type="date" value={newItem.dueDate} onChange={(e) => setNewItem({ ...newItem, dueDate: e.target.value })} className="!w-40" />
        <Button disabled={!newItem.text.trim()} onClick={() => addItem.mutate({ ...target, text: newItem.text, dueDate: newItem.dueDate || null, area: "Extra" }, { onSuccess: () => setNewItem({ text: "", dueDate: "" }) })}>Adicionar</Button>
      </div>
    </Card>
  );
}
