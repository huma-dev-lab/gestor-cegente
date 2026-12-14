import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { trpc } from "../lib/trpc";
import { dateBR, STATUS_LABEL, todayIso } from "../lib/format";
import { Button, Card, Dot, Empty, ErrorText, PageHeader, Pill } from "../components/ui";
import { ChecklistBoard } from "../components/ChecklistBoard";
import { SessionFormModal } from "./ClassPage";

export default function SessionPage() {
  const id = Number(useParams().id);
  const nav = useNavigate();
  const q = trpc.sessions.get.useQuery({ id });
  const mats = trpc.materials.forClass.useQuery({ classId: q.data?.session.classId ?? 0 }, { enabled: !!q.data });
  const utils = trpc.useUtils();
  const refresh = () => { utils.sessions.invalidate(); utils.classes.invalidate(); };
  const saveAtt = trpc.sessions.setAttendance.useMutation({ onSuccess: refresh });
  const remove = trpc.sessions.remove.useMutation({ onSuccess: () => { refresh(); nav(-1); } });
  const [edit, setEdit] = useState(false);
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
        <ChecklistBoard title="Checklist do encontro" items={checklist} target={{ sessionId: s.id }} library={mats.data?.library ?? []} />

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
