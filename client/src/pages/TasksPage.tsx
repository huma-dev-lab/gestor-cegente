import { useState } from "react";
import { Link } from "react-router-dom";
import { trpc } from "../lib/trpc";
import { dateBR, relDue, STATUS_LABEL } from "../lib/format";
import { Card, cx, Empty, PageHeader, Tabs } from "../components/ui";

export default function TasksPage() {
  const [mine, setMine] = useState(true);
  const agenda = trpc.activities.agenda.useQuery({ mine });
  const utils = trpc.useUtils();
  const toggle = trpc.activities.toggle.useMutation({ onSuccess: () => { utils.activities.agenda.invalidate(); utils.deals.invalidate(); utils.dashboard.invalidate(); } });
  const today = new Date(new Date().toDateString());
  const groups = [
    { label: "Atrasadas", items: (agenda.data ?? []).filter((a) => new Date(a.dueAt!) < today), tone: "text-bad" },
    { label: "Hoje", items: (agenda.data ?? []).filter((a) => new Date(a.dueAt!).toDateString() === today.toDateString()), tone: "text-blue" },
    { label: "Próximas", items: (agenda.data ?? []).filter((a) => new Date(a.dueAt!) >= new Date(today.getTime() + 86_400_000)), tone: "text-ink" },
  ];
  return (
    <>
      <PageHeader title="Tarefas" subtitle="Próximas ações dos negócios. Marque como feita e registre a próxima no negócio." actions={<Tabs value={mine} onChange={setMine} items={[{ value: true, label: "Minhas" }, { value: false, label: "Do time" }]} />} />
      <div className="grid lg:grid-cols-3 gap-4">
        {groups.map((g) => (
          <Card key={g.label} className="p-5">
            <h3 className={cx("text-lg mb-4", g.tone)}>{g.label} <span className="text-gray-1 text-sm">{g.items.length}</span></h3>
            <div className="space-y-2">
              {g.items.map((a) => (
                <div key={a.id} className="flex items-start gap-3 rounded-xl bg-paper px-3 py-2.5">
                  <input type="checkbox" className="mt-1 accent-blue cursor-pointer" onChange={() => toggle.mutate({ id: a.id, done: true })} />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm">{a.text}</div>
                    <div className="text-[12px] text-gray-2 mt-0.5">
                      {STATUS_LABEL[a.type]} · {relDue(a.dueAt)} ({dateBR(a.dueAt, { day: "2-digit", month: "2-digit" })})
                      {!mine && a.ownerName && ` · ${a.ownerName}`}
                    </div>
                    {a.dealId && <Link to={`/crm?negocio=${a.dealId}`} className="text-[12px] text-blue">{a.dealTitle}</Link>}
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
