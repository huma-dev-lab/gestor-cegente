import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { trpc } from "../lib/trpc";
import { dateBR, relDue, STATUS_LABEL, todayIso } from "../lib/format";
import { Button, Card, cx, Dot, Empty, ErrorText, Input, PageHeader, Pill, Progress, Select } from "../components/ui";
import { checklistState } from "@shared/rules";
import { SessionFormModal } from "./ClassPage";

export default function SessionPage() {
  const id = Number(useParams().id);
  const nav = useNavigate();
  const q = trpc.sessions.get.useQuery({ id });
  const lookups = trpc.settings.lookups.useQuery();
  const utils = trpc.useUtils();
  const refresh = () => { utils.sessions.invalidate(); utils.classes.invalidate(); };
  const updItem = trpc.sessions.updateItem.useMutation({ onSuccess: refresh });
  const addItem = trpc.sessions.addItem.useMutation({ onSuccess: refresh });
  const rmItem = trpc.sessions.removeItem.useMutation({ onSuccess: refresh });
  const saveAtt = trpc.sessions.setAttendance.useMutation({ onSuccess: refresh });
  const remove = trpc.sessions.remove.useMutation({ onSuccess: () => { refresh(); nav(-1); } });
  const [edit, setEdit] = useState(false);
  const [newItem, setNewItem] = useState({ text: "", dueDate: "" });
  const [marks, setMarks] = useState<Record<number, boolean>>({});

  useEffect(() => {
    if (!q.data) return;
    const m: Record<number, boolean> = {};
    for (const s of q.data.students) m[s.id] = q.data.attendance.find((a) => a.enrollmentId === s.id)?.present ?? true;
    setMarks(m);
  }, [q.data]);

  if (!q.data) return <div className="text-gray-1">Carregando…</div>;
  const { session: s, checklist, students } = q.data;
  const today = todayIso();
  const done = checklist.filter((i) => i.doneAt).length;
  const pct = checklist.length ? Math.round((done / checklist.length) * 100) : 0;
  const areas = [...new Set(checklist.map((i) => i.area ?? "Geral"))];
  const activeStudents = students.filter((x) => x.status !== "desistente");

  return (
    <>
      <Link to={`/turmas/${s.classId}`} className="text-[13px] text-gray-2 hover:text-ink">← {s.className}</Link>
      <PageHeader
        title={s.title}
        subtitle={<span className="inline-flex items-center gap-2"><Dot color={s.productColor} />{dateBR(s.date, { weekday: "long", day: "2-digit", month: "long" })}{s.startTime && ` · ${s.startTime}–${s.endTime ?? ""}`}{s.venue && ` · ${s.venue}`}{s.speaker && ` · ${s.speaker}`}</span>}
        actions={<><Pill color={s.status === "realizado" ? "#1F9D6B" : s.status === "confirmado" ? "#3B5BFF" : undefined}>{STATUS_LABEL[s.status]}</Pill><Button variant="outline" onClick={() => setEdit(true)}>Editar</Button></>}
      />

      <div className="grid lg:grid-cols-[1fr_380px] gap-4">
        <Card className="p-6">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-lg">Checklist</h3>
            <span className="text-sm text-gray-2">{done}/{checklist.length} feitas</span>
          </div>
          <Progress pct={pct} />
          <div className="mt-6 space-y-6">
            {areas.map((area) => (
              <div key={area}>
                <div className="text-[12px] font-semibold text-gray-2 uppercase tracking-wider mb-2">{area}</div>
                <div className="space-y-1.5">
                  {checklist.filter((i) => (i.area ?? "Geral") === area).map((i) => {
                    const st = checklistState(i, today);
                    return (
                      <div key={i.id} className={cx("group flex items-center gap-3 rounded-xl px-3 py-2.5", st === "feito" ? "bg-paper/60" : st === "atrasado" ? "bg-bad/8" : "bg-paper")}>
                        <input type="checkbox" className="accent-blue cursor-pointer w-4 h-4" checked={!!i.doneAt} onChange={(e) => updItem.mutate({ id: i.id, done: e.target.checked })} />
                        <span className={cx("flex-1 text-sm", st === "feito" && "line-through text-gray-1")}>{i.text}</span>
                        <Select value={i.ownerId ?? 0} onChange={(e) => updItem.mutate({ id: i.id, ownerId: Number(e.target.value) || null })} className="!h-7 !w-32 !text-[12px] !px-2 !rounded-lg">
                          <option value={0}>Sem dono</option>
                          {lookups.data?.users.filter((u) => u.active).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                        </Select>
                        <span className={cx("text-[12px] w-24 text-right whitespace-nowrap", st === "atrasado" ? "text-bad font-semibold" : st === "esta_semana" ? "text-[#9A6200]" : "text-gray-2")} title={dateBR(i.dueDate)}>
                          {i.dueDate ? (st === "feito" ? dateBR(i.dueDate, { day: "2-digit", month: "2-digit" }) : relDue(i.dueDate)) : ""}
                        </span>
                        <button onClick={() => rmItem.mutate({ id: i.id })} className="opacity-0 group-hover:opacity-100 text-gray-1 hover:text-bad cursor-pointer" title="Remover">×</button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
            {checklist.length === 0 && <Empty>Sem tarefas. Configure o modelo em Configurações.</Empty>}
          </div>
          <div className="flex gap-2 mt-5">
            <Input placeholder="Adicionar tarefa só para este encontro" value={newItem.text} onChange={(e) => setNewItem({ ...newItem, text: e.target.value })} />
            <Input type="date" value={newItem.dueDate} onChange={(e) => setNewItem({ ...newItem, dueDate: e.target.value })} className="!w-40" />
            <Button disabled={!newItem.text.trim()} onClick={() => addItem.mutate({ sessionId: s.id, text: newItem.text, dueDate: newItem.dueDate || null, area: "Extra" }, { onSuccess: () => setNewItem({ text: "", dueDate: "" }) })}>Adicionar</Button>
          </div>
        </Card>

        <Card className="p-6 self-start">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg">Presença</h3>
            <span className="text-sm text-gray-2">{Object.values(marks).filter(Boolean).length}/{activeStudents.length}</span>
          </div>
          <div className="space-y-1 max-h-[480px] overflow-y-auto">
            {activeStudents.map((st) => (
              <label key={st.id} className="flex items-center gap-3 rounded-xl px-3 py-2 hover:bg-paper cursor-pointer">
                <input type="checkbox" className="accent-blue w-4 h-4" checked={marks[st.id] ?? true} onChange={(e) => setMarks({ ...marks, [st.id]: e.target.checked })} />
                <span className="flex-1 text-sm">{st.name}</span>
                <span className="text-[12px] text-gray-1 truncate max-w-28">{st.companyName}</span>
              </label>
            ))}
            {activeStudents.length === 0 && <Empty>Nenhum aluno na turma.</Empty>}
          </div>
          {activeStudents.length > 0 && (
            <Button className="w-full mt-4" disabled={saveAtt.isPending || s.date > today} onClick={() => saveAtt.mutate({ sessionId: s.id, marks: Object.entries(marks).map(([k, v]) => ({ enrollmentId: Number(k), present: v })) })}>
              {s.date > today ? "Disponível no dia do encontro" : s.status === "realizado" ? "Atualizar presença" : "Salvar presença e marcar como realizado"}
            </Button>
          )}
          {saveAtt.isSuccess && <p className="text-sm text-ok mt-2">Presença salva.</p>}
          <ErrorText error={saveAtt.error} />
        </Card>
      </div>

      <div className="mt-10 flex justify-end">
        <Button variant="danger" size="sm" onClick={() => confirm("Apagar este encontro e seu checklist?") && remove.mutate({ id: s.id })}>Apagar encontro</Button>
      </div>
      {edit && <SessionFormModal classId={s.classId} initial={s} onClose={() => setEdit(false)} />}
    </>
  );
}
