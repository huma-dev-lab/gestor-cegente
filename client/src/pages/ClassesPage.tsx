import { useState } from "react";
import { Link } from "react-router-dom";
import { trpc } from "../lib/trpc";
import { dateBR, STATUS_LABEL } from "../lib/format";
import { Button, Card, Dot, Empty, ErrorText, Field, Input, Modal, PageHeader, Pill, Progress, Select, Tabs } from "../components/ui";

export default function ClassesPage() {
  const [productId, setProductId] = useState<number | null>(null);
  const [history, setHistory] = useState(false);
  const [open, setOpen] = useState(false);
  const lookups = trpc.settings.lookups.useQuery();
  const list = trpc.classes.list.useQuery({ productId: productId ?? undefined, history });
  const prods = (lookups.data?.products ?? []).filter((p) => history || p.active);
  return (
    <>
      <PageHeader title="Turmas" subtitle="Formações em andamento e próximas turmas." actions={<Button onClick={() => setOpen(true)}>+ Nova turma</Button>} />
      <div className="mb-5 space-y-3">
        <Tabs value={history} onChange={(v) => { setHistory(v); setProductId(null); }} items={[{ value: false, label: "Em andamento e próximas" }, { value: true, label: "Histórico" }]} />
        <Tabs value={productId} onChange={setProductId} items={[{ value: null, label: "Todas" }, ...prods.map((p) => ({ value: p.id as number | null, label: p.active ? p.name : <span className="text-bad">{p.code} · encerrada</span> }))]} />
      </div>
      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
        {list.data?.map((c) => {
          const occ = Math.round((c.enrolled / c.capacity) * 100);
          return (
            <Link key={c.id} to={`/turmas/${c.id}`}>
              <Card className="p-5 h-full hover:border-ink/20 hover:shadow-sm transition">
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div>
                    <div className="flex items-center gap-2 text-[12px] text-gray-2 mb-1"><Dot color={c.productColor} />{c.productName}</div>
                    <h3 className="text-lg leading-tight">{c.name}</h3>
                  </div>
                  {c.productActive ? <Pill color={c.status === "em_andamento" ? "#3B5BFF" : c.status === "inscricoes" ? "#1F9D6B" : undefined}>{STATUS_LABEL[c.status]}</Pill> : <Pill color="#D8453B">{c.productCode} · encerrada</Pill>}
                </div>
                <div className="text-[13px] text-gray-2 mb-4">{c.city}{c.startDate && ` · ${dateBR(c.startDate)} a ${dateBR(c.endDate)}`}</div>
                <div className="flex justify-between text-[13px] mb-1.5"><span>{c.enrolled} de {c.capacity} alunos</span><span className="text-gray-2">{c.seatsSold} vagas vendidas</span></div>
                <Progress pct={occ} color={c.productColor} />
                <div className="flex justify-between text-[12px] text-gray-2 mt-4">
                  <span>Encontros: {c.sessionsHeld}/{c.sessionsTotal}</span>
                  <span>{c.nextSession ? `Próximo: ${dateBR(c.nextSession, { day: "2-digit", month: "2-digit" })}` : "Sem próximo encontro"}</span>
                </div>
              </Card>
            </Link>
          );
        })}
      </div>
      {list.data?.length === 0 && <Empty>{history ? "Nenhuma turma no histórico." : "Nenhuma turma em andamento. As antigas estão em Histórico."}</Empty>}
      {open && <ClassFormModal onClose={() => setOpen(false)} />}
    </>
  );
}

type ClassRow = { id: number; productId: number; name: string; city: string | null; startDate: string | null; endDate: string | null; capacity: number; status: string; minAttendance: number };

export function ClassFormModal({ onClose, initial }: { onClose: () => void; initial?: ClassRow }) {
  const lookups = trpc.settings.lookups.useQuery();
  const [f, setF] = useState({ productId: initial?.productId ?? 0, name: initial?.name ?? "", city: initial?.city ?? "", startDate: initial?.startDate ?? "", endDate: initial?.endDate ?? "", capacity: initial?.capacity ?? 30, status: initial?.status ?? "planejada", minAttendance: initial?.minAttendance ?? 75 });
  const utils = trpc.useUtils();
  const done = () => { utils.classes.invalidate(); onClose(); };
  const create = trpc.classes.create.useMutation({ onSuccess: done });
  const update = trpc.classes.update.useMutation({ onSuccess: done });
  const payload = { ...f, startDate: f.startDate || null, endDate: f.endDate || null, status: f.status as "planejada" };
  return (
    <Modal open onClose={onClose} title={initial ? "Editar turma" : "Nova turma"}>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Formação" className="col-span-2">
          <Select value={f.productId} onChange={(e) => setF({ ...f, productId: Number(e.target.value) })}>
            <option value={0}>Escolha…</option>
            {lookups.data?.products.filter((p) => p.active || p.id === f.productId).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </Select>
        </Field>
        <Field label="Nome da turma" className="col-span-2"><Input value={f.name} placeholder="ex.: GP 2027 · Turma 1" onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Cidade"><Input value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} /></Field>
        <Field label="Vagas"><Input type="number" value={f.capacity} onChange={(e) => setF({ ...f, capacity: Number(e.target.value) || 1 })} /></Field>
        <Field label="Início"><Input type="date" value={f.startDate} onChange={(e) => setF({ ...f, startDate: e.target.value })} /></Field>
        <Field label="Fim"><Input type="date" value={f.endDate} onChange={(e) => setF({ ...f, endDate: e.target.value })} /></Field>
        <Field label="Status">
          <Select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>
            {["planejada", "inscricoes", "em_andamento", "concluida", "cancelada"].map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
          </Select>
        </Field>
        <Field label="Frequência mínima p/ certificado (%)"><Input type="number" value={f.minAttendance} onChange={(e) => setF({ ...f, minAttendance: Number(e.target.value) })} /></Field>
      </div>
      <ErrorText error={create.error ?? update.error} />
      <div className="flex justify-end gap-2 mt-6">
        <Button variant="ghost" onClick={onClose}>Cancelar</Button>
        <Button disabled={!f.productId || !f.name.trim()} onClick={() => (initial ? update.mutate({ id: initial.id, ...payload }) : create.mutate(payload))}>Salvar</Button>
      </div>
    </Modal>
  );
}
