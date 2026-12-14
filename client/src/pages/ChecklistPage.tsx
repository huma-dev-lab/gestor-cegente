import { useState } from "react";
import { Link } from "react-router-dom";
import { trpc } from "../lib/trpc";
import { dateBR, relDue, todayIso } from "../lib/format";
import { Card, cx, Dot, Empty, PageHeader, Tabs } from "../components/ui";

export default function ChecklistPage() {
  const [days, setDays] = useState(14);
  const q = trpc.sessions.pending.useQuery({ untilDays: days });
  const utils = trpc.useUtils();
  const upd = trpc.sessions.updateItem.useMutation({ onSuccess: () => { utils.sessions.invalidate(); utils.classes.invalidate(); } });
  const today = todayIso();
  const late = (q.data ?? []).filter((i) => i.dueDate! < today);
  const next = (q.data ?? []).filter((i) => i.dueDate! >= today);
  return (
    <>
      <PageHeader title="Checklist dos encontros" subtitle="Tudo que vence na preparação das turmas e nos encontros planejados." actions={<Tabs value={days} onChange={setDays} items={[{ value: 7, label: "7 dias" }, { value: 14, label: "14 dias" }, { value: 30, label: "30 dias" }, { value: 90, label: "90 dias" }]} />} />
      <div className="grid lg:grid-cols-2 gap-4">
        {[{ label: "Atrasadas", items: late, tone: "text-bad" }, { label: "A vencer", items: next, tone: "text-ink" }].map((g) => (
          <Card key={g.label} className="p-5">
            <h3 className={cx("text-lg mb-4", g.tone)}>{g.label} <span className="text-gray-1 text-sm">{g.items.length}</span></h3>
            <div className="space-y-2">
              {g.items.map((i) => (
                <div key={i.id} className="flex items-start gap-3 rounded-xl bg-paper px-3 py-2.5">
                  <input type="checkbox" className="mt-1 accent-blue cursor-pointer" onChange={() => upd.mutate({ id: i.id, done: true })} />
                  <div className="flex-1 min-w-0">
                    <div className="text-sm">{i.text}</div>
                    <Link to={i.sessionId ? `/encontros/${i.sessionId}` : `/turmas/${i.classId}`} className="text-[12px] text-gray-2 hover:text-blue flex items-center gap-1.5 mt-0.5">
                      <Dot color={i.productColor} />{i.className} · {i.sessionId ? `${i.sessionTitle} (${dateBR(i.sessionDate, { day: "2-digit", month: "2-digit" })})` : `preparação da turma · ${i.area ?? ""}`}
                    </Link>
                  </div>
                  <div className="text-right">
                    <div className={cx("text-[12px] whitespace-nowrap", g.label === "Atrasadas" ? "text-bad font-semibold" : "text-gray-2")}>{relDue(i.dueDate)}</div>
                    <div className="text-[11px] text-gray-1">{i.ownerName ?? "sem dono"}</div>
                  </div>
                </div>
              ))}
              {g.items.length === 0 && <Empty>Nada aqui.</Empty>}
            </div>
          </Card>
        ))}
      </div>
    </>
  );
}
