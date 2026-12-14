import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { trpc, type Out } from "../lib/trpc";
import { brl, daysSince, relDue, STATUS_LABEL } from "../lib/format";
import { Button, Card, cx, Drawer, ErrorText, Field, Input, Modal, PageHeader, Pill, Select, Tabs, Textarea } from "../components/ui";
import { isStale } from "@shared/rules";

type BoardDeal = Out["deals"]["board"]["deals"][number];

export default function CrmPage() {
  const [params, setParams] = useSearchParams();
  const [productId, setProductId] = useState<number | null>(null);
  const [q, setQ] = useState("");
  const [creating, setCreating] = useState(false);
  const [dragId, setDragId] = useState<number | null>(null);
  const [losing, setLosing] = useState<{ id: number; stageId: number } | null>(null);
  const openId = params.get("negocio") ? Number(params.get("negocio")) : null;

  const lookups = trpc.settings.lookups.useQuery();
  const board = trpc.deals.board.useQuery({ productId, q });
  const utils = trpc.useUtils();
  const move = trpc.deals.move.useMutation({
    onSuccess: () => {
      utils.deals.board.invalidate();
      utils.dashboard.invalidate();
    },
  });

  const stages = board.data?.stages ?? [];
  const byStage = useMemo(() => {
    const m = new Map<number, BoardDeal[]>();
    for (const s of stages) m.set(s.id, []);
    for (const d of board.data?.deals ?? []) m.get(d.stageId)?.push(d);
    return m;
  }, [board.data, stages]);

  function drop(stageId: number) {
    if (dragId == null) return;
    const deal = board.data?.deals.find((d) => d.id === dragId);
    setDragId(null);
    if (!deal || deal.stageId === stageId) return;
    const stage = stages.find((s) => s.id === stageId);
    if (stage?.kind === "perdido") return setLosing({ id: deal.id, stageId });
    move.mutate({ id: deal.id, stageId });
  }

  const openStages = stages.filter((s) => s.kind === "aberto");
  const closedStages = stages.filter((s) => s.kind !== "aberto");

  return (
    <>
      <PageHeader
        title="Funil comercial"
        subtitle="Arraste os cards entre as etapas. Todo negócio aberto deve ter uma próxima ação com data."
        actions={<Button onClick={() => setCreating(true)}>+ Novo negócio</Button>}
      />
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <Tabs
          value={productId}
          onChange={setProductId}
          items={[{ value: null, label: "Todos" }, ...(lookups.data?.products.filter((p) => p.active).map((p) => ({ value: p.id as number | null, label: p.name })) ?? [])]}
        />
        <Input placeholder="Buscar negócio ou empresa" value={q} onChange={(e) => setQ(e.target.value)} className="!w-64" />
      </div>

      <div className="flex gap-3 overflow-x-auto pb-4 -mx-2 px-2">
        {[...openStages, ...closedStages].map((s) => {
          const items = byStage.get(s.id) ?? [];
          const total = items.reduce((a, d) => a + Number(d.value), 0);
          return (
            <div
              key={s.id}
              className={cx("w-[272px] shrink-0 rounded-[20px] p-2.5 transition", dragId ? "bg-white/60 outline-2 outline-dashed outline-line" : "bg-black/[0.03]")}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => drop(s.id)}
            >
              <div className="px-2 pt-1 pb-3">
                <div className="flex items-center justify-between">
                  <span className={cx("font-display font-semibold text-[14px]", s.kind === "ganho" && "text-ok", s.kind === "perdido" && "text-bad")}>{s.name}</span>
                  <span className="text-[12px] text-gray-1">{items.length}</span>
                </div>
                <div className="text-[12px] text-gray-2">{brl(total)}{s.kind === "aberto" && <span className="text-gray-1"> · {s.probability}%</span>}</div>
              </div>
              <div className="space-y-2 min-h-16">
                {items.map((d) => (
                  <DealCard key={d.id} d={d} kind={s.kind} onOpen={() => setParams({ negocio: String(d.id) })} onDrag={() => setDragId(d.id)} />
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <NewDealModal open={creating} onClose={() => setCreating(false)} defaultProductId={productId} />
      <LostModal
        target={losing}
        onClose={() => setLosing(null)}
        onConfirm={(reason) => {
          if (losing) move.mutate({ ...losing, lostReason: reason });
          setLosing(null);
        }}
      />
      <Drawer open={openId != null} onClose={() => setParams({})}>
        {openId != null && <DealDetail id={openId} onClose={() => setParams({})} />}
      </Drawer>
      <ErrorText error={move.error} />
    </>
  );
}

function DealCard({ d, kind, onOpen, onDrag }: { d: BoardDeal; kind: string; onOpen: () => void; onDrag: () => void }) {
  const stale = kind === "aberto" && isStale(d.stageChangedAt, new Date());
  const late = d.nextActionDue && new Date(d.nextActionDue) < new Date(new Date().toDateString());
  return (
    <Card draggable onDragStart={onDrag} onClick={onOpen} className="p-3.5 cursor-pointer hover:border-ink/20 hover:shadow-sm active:cursor-grabbing">
      <div className="flex items-start justify-between gap-2">
        <div className="text-[14px] font-medium leading-snug">{d.companyName ?? d.contactName ?? d.title}</div>
        {d.productCode && <Pill color={d.productColor ?? undefined} className="!h-5 !px-2 !text-[11px]">{d.productCode}</Pill>}
      </div>
      <div className="text-[12px] text-gray-2 mt-0.5 truncate">{d.title}</div>
      <div className="flex items-center justify-between mt-2.5">
        <span className="display text-[15px] whitespace-nowrap">{brl(d.value)}</span>
        <span className="text-[12px] text-gray-2 whitespace-nowrap">{d.seats} vaga{d.seats === 1 ? "" : "s"}</span>
      </div>
      {kind === "aberto" && (
        <div className={cx("mt-2.5 rounded-lg px-2 py-1.5 text-[12px] truncate", !d.nextActionText ? "bg-bad/10 text-bad" : late ? "bg-warn/15 text-[#9A6200]" : "bg-paper text-gray-2")}>
          {d.nextActionText ? <>Próx.: {d.nextActionText} · {relDue(d.nextActionDue)}</> : "Sem próxima ação"}
        </div>
      )}
      {(stale || d.type !== "novo") && (
        <div className="flex gap-1.5 mt-2">
          {stale && <Pill color="#E39A1B" className="!h-5 !text-[11px]">parado {daysSince(d.stageChangedAt)}d</Pill>}
          {d.type !== "novo" && <Pill color="#3B5BFF" className="!h-5 !text-[11px]">{STATUS_LABEL[d.type]}</Pill>}
        </div>
      )}
    </Card>
  );
}

function LostModal({ target, onClose, onConfirm }: { target: unknown; onClose: () => void; onConfirm: (r: string) => void }) {
  const [reason, setReason] = useState("");
  return (
    <Modal open={!!target} onClose={onClose} title="Por que perdemos?">
      <Field label="Motivo da perda" hint="Ajuda a entender o que melhorar nas próximas propostas.">
        <Select value={reason} onChange={(e) => setReason(e.target.value)}>
          <option value="">Escolha…</option>
          {["Preço", "Data / agenda", "Escolheu concorrente", "Sem orçamento este ano", "Sem retorno do cliente", "Outro"].map((r) => <option key={r}>{r}</option>)}
        </Select>
      </Field>
      <div className="flex justify-end gap-2 mt-6">
        <Button variant="ghost" onClick={onClose}>Cancelar</Button>
        <Button variant="ink" disabled={!reason} onClick={() => { onConfirm(reason); setReason(""); }}>Marcar como perdido</Button>
      </div>
    </Modal>
  );
}

const plusDays = (n: number) => {
  const d = new Date(Date.now() + n * 86_400_000);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

export function NewDealModal({ open, onClose, defaultProductId, companyId }: { open: boolean; onClose: () => void; defaultProductId?: number | null; companyId?: number }) {
  const lookups = trpc.settings.lookups.useQuery();
  const companies = trpc.companies.list.useQuery(undefined, { enabled: open });
  const classes = trpc.classes.list.useQuery(undefined, { enabled: open });
  const utils = trpc.useUtils();
  const [f, setF] = useState({ companyId: companyId ?? 0, newCompany: "", contactName: "", productId: defaultProductId ?? 0, seats: 1, value: "", type: "novo", classId: 0, action: "", actionDate: plusDays(2), source: "" });
  const contacts = trpc.contacts.list.useQuery({ companyId: f.companyId || undefined }, { enabled: open && !!f.companyId });
  const [contactId, setContactId] = useState(0);
  const createCompany = trpc.companies.create.useMutation();
  const createContact = trpc.contacts.create.useMutation();
  const create = trpc.deals.create.useMutation();
  const product = lookups.data?.products.find((p) => p.id === f.productId);
  const suggested = product?.defaultPrice ? Number(product.defaultPrice) * f.seats : 0;
  const company = companies.data?.find((c) => c.id === f.companyId);

  async function save() {
    let cid = f.companyId || null;
    if (!cid && f.newCompany.trim()) cid = (await createCompany.mutateAsync({ name: f.newCompany.trim() })).id;
    let pid: number | null = contactId || null;
    if (!pid && f.contactName.trim()) pid = (await createContact.mutateAsync({ name: f.contactName.trim(), companyId: cid })).id;
    const companyName = company?.name ?? f.newCompany.trim();
    await create.mutateAsync({
      title: `${companyName || f.contactName || "Negócio"}${product ? ` · ${product.code}` : ""}${f.seats > 1 ? ` ${f.seats} vagas` : ""}`,
      companyId: cid,
      contactId: pid,
      productId: f.productId || null,
      seats: f.seats,
      value: f.value ? Number(f.value) : suggested,
      type: f.type as "novo",
      classId: f.classId || null,
      source: f.source || null,
      nextAction: { text: f.action, dueAt: new Date(f.actionDate + "T09:00:00") },
    });
    utils.deals.board.invalidate();
    utils.dashboard.invalidate();
    utils.companies.invalidate();
    onClose();
  }

  const err = createCompany.error ?? createContact.error ?? create.error;
  const busy = createCompany.isPending || createContact.isPending || create.isPending;
  const valid = (f.companyId || f.newCompany.trim() || f.contactName.trim()) && f.action.trim() && f.actionDate;

  return (
    <Modal open={open} onClose={onClose} title="Novo negócio" wide>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Empresa">
          <Select value={f.companyId} onChange={(e) => setF({ ...f, companyId: Number(e.target.value) })} disabled={!!companyId}>
            <option value={0}>Nova empresa ou aluno sem empresa…</option>
            {companies.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </Field>
        {!f.companyId ? (
          <Field label="Nome da nova empresa"><Input value={f.newCompany} onChange={(e) => setF({ ...f, newCompany: e.target.value })} placeholder="Deixe vazio se for pessoa física" /></Field>
        ) : (
          <Field label="Contato">
            <Select value={contactId} onChange={(e) => setContactId(Number(e.target.value))}>
              <option value={0}>Novo contato…</option>
              {contacts.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </Field>
        )}
        {!contactId && <Field label="Nome do contato"><Input value={f.contactName} onChange={(e) => setF({ ...f, contactName: e.target.value })} /></Field>}
        <Field label="Formação">
          <Select value={f.productId} onChange={(e) => setF({ ...f, productId: Number(e.target.value), classId: 0 })}>
            <option value={0}>Escolha…</option>
            {lookups.data?.products.filter((p) => p.active).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </Select>
        </Field>
        <Field label="Turma (opcional)">
          <Select value={f.classId} onChange={(e) => setF({ ...f, classId: Number(e.target.value) })}>
            <option value={0}>Definir depois</option>
            {classes.data?.filter((c) => !f.productId || c.productId === f.productId).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </Field>
        <Field label="Vagas"><Input type="number" min={1} value={f.seats} onChange={(e) => setF({ ...f, seats: Number(e.target.value) || 1 })} /></Field>
        <Field label="Valor (R$)" hint={suggested ? `Sugerido pela tabela: ${brl(suggested)}` : undefined}>
          <Input type="number" min={0} step="0.01" value={f.value} placeholder={suggested ? String(suggested) : "0"} onChange={(e) => setF({ ...f, value: e.target.value })} />
        </Field>
        <Field label="Tipo">
          <Select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>
            {["novo", "renovacao", "upsell", "cross"].map((t) => <option key={t} value={t}>{STATUS_LABEL[t]}</option>)}
          </Select>
        </Field>
        <Field label="Origem">
          <Select value={f.source} onChange={(e) => setF({ ...f, source: e.target.value })}>
            <option value="">—</option>
            {["Indicação", "Site", "Instagram", "LinkedIn", "Evento", "Cliente atual", "Prospecção ativa", "Outro"].map((s) => <option key={s}>{s}</option>)}
          </Select>
        </Field>
      </div>
      <div className="mt-5 rounded-2xl bg-paper p-4">
        <div className="text-[13px] font-semibold mb-3">Próxima ação <span className="text-gray-2 font-normal">· obrigatória, para nenhum negócio ficar esquecido</span></div>
        <div className="grid grid-cols-[1fr_170px] gap-3">
          <Input placeholder="Ex.: ligar para apresentar a proposta" value={f.action} onChange={(e) => setF({ ...f, action: e.target.value })} />
          <Input type="date" value={f.actionDate} onChange={(e) => setF({ ...f, actionDate: e.target.value })} />
        </div>
      </div>
      <ErrorText error={err} />
      <div className="flex justify-end gap-2 mt-6">
        <Button variant="ghost" onClick={onClose}>Cancelar</Button>
        <Button disabled={!valid || busy} onClick={save}>{busy ? "Salvando…" : "Criar negócio"}</Button>
      </div>
    </Modal>
  );
}

function DealDetail({ id, onClose }: { id: number; onClose: () => void }) {
  const q = trpc.deals.get.useQuery({ id });
  const lookups = trpc.settings.lookups.useQuery();
  const classes = trpc.classes.list.useQuery();
  const utils = trpc.useUtils();
  const refresh = () => {
    utils.deals.invalidate();
    utils.dashboard.invalidate();
    utils.activities.agenda.invalidate();
  };
  const update = trpc.deals.update.useMutation({ onSuccess: refresh });
  const move = trpc.deals.move.useMutation({ onSuccess: refresh });
  const addAct = trpc.activities.create.useMutation({ onSuccess: refresh });
  const toggle = trpc.activities.toggle.useMutation({ onSuccess: refresh });
  const remove = trpc.deals.remove.useMutation({ onSuccess: () => { refresh(); onClose(); } });
  const [act, setAct] = useState({ type: "tarefa", text: "", due: plusDays(2) });
  const [lost, setLost] = useState(false);

  if (!q.data) return <div className="p-8 text-gray-1">Carregando…</div>;
  const d = q.data.deal;
  const stage = lookups.data?.stages.find((s) => s.id === d.stageId);
  const product = lookups.data?.products.find((p) => p.id === d.productId);
  const pending = q.data.activities.filter((a) => a.dueAt && !a.doneAt);
  const history = q.data.activities.filter((a) => !(a.dueAt && !a.doneAt));

  return (
    <div className="p-7">
      <div className="flex items-start justify-between gap-4 mb-1">
        <h2 className="text-2xl leading-tight">{d.title}</h2>
        <button onClick={onClose} className="text-gray-1 hover:text-ink text-2xl leading-none cursor-pointer">×</button>
      </div>
      <div className="flex flex-wrap gap-2 mb-6">
        {product && <Pill color={product.color}>{product.name}</Pill>}
        {stage && <Pill color={stage.kind === "ganho" ? "#1F9D6B" : stage.kind === "perdido" ? "#D8453B" : undefined}>{stage.name}</Pill>}
        {d.companyId && <Link to={`/empresas/${d.companyId}`} className="text-[13px] text-blue self-center">ver empresa →</Link>}
      </div>

      <div className="mb-6">
        <div className="text-[12px] font-semibold text-gray-2 mb-2">Mover para</div>
        <div className="flex flex-wrap gap-1.5">
          {lookups.data?.stages.map((s) => (
            <button
              key={s.id}
              disabled={s.id === d.stageId || move.isPending}
              onClick={() => (s.kind === "perdido" ? setLost(true) : move.mutate({ id: d.id, stageId: s.id }))}
              className={cx(
                "h-8 px-3 rounded-full text-[13px] border transition cursor-pointer disabled:cursor-default",
                s.id === d.stageId ? "bg-ink text-white border-ink" : "bg-white border-line hover:border-ink/30",
                s.kind === "ganho" && s.id !== d.stageId && "text-ok",
                s.kind === "perdido" && s.id !== d.stageId && "text-bad",
              )}
            >
              {s.name}
            </button>
          ))}
        </div>
        {d.lostReason && <p className="text-[13px] text-bad mt-2">Motivo da perda: {d.lostReason}</p>}
      </div>

      <Card className="p-5 mb-5">
        <div className="grid grid-cols-2 gap-4">
          <Field label="Valor (R$)"><Input type="number" defaultValue={Number(d.value)} onBlur={(e) => Number(e.target.value) !== Number(d.value) && update.mutate({ id: d.id, value: Number(e.target.value) })} /></Field>
          <Field label="Vagas"><Input type="number" defaultValue={d.seats} onBlur={(e) => Number(e.target.value) !== d.seats && update.mutate({ id: d.id, seats: Number(e.target.value) })} /></Field>
          <Field label="Formação">
            <Select value={d.productId ?? 0} onChange={(e) => update.mutate({ id: d.id, productId: Number(e.target.value) || null })}>
              <option value={0}>—</option>
              {lookups.data?.products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Select>
          </Field>
          <Field label="Turma">
            <Select value={d.classId ?? 0} onChange={(e) => update.mutate({ id: d.id, classId: Number(e.target.value) || null })}>
              <option value={0}>Definir depois</option>
              {classes.data?.filter((c) => !d.productId || c.productId === d.productId).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </Field>
          <Field label="Previsão de fechamento"><Input type="date" defaultValue={d.expectedClose ?? ""} onBlur={(e) => update.mutate({ id: d.id, expectedClose: e.target.value || null })} /></Field>
          <Field label="Responsável">
            <Select value={d.ownerId ?? 0} onChange={(e) => update.mutate({ id: d.id, ownerId: Number(e.target.value) || null })}>
              {lookups.data?.users.filter((u) => u.active).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
            </Select>
          </Field>
        </div>
        <ErrorText error={update.error ?? move.error} />
      </Card>

      <Card className="p-5 mb-5">
        <div className="text-[13px] font-semibold mb-3">Registrar</div>
        <div className="flex gap-2 mb-2">
          <Select value={act.type} onChange={(e) => setAct({ ...act, type: e.target.value })} className="!w-36">
            {["tarefa", "ligacao", "whatsapp", "email", "reuniao", "nota"].map((t) => <option key={t} value={t}>{STATUS_LABEL[t]}</option>)}
          </Select>
          {act.type === "tarefa" && <Input type="date" value={act.due} onChange={(e) => setAct({ ...act, due: e.target.value })} className="!w-40" />}
        </div>
        <Textarea placeholder={act.type === "tarefa" ? "Próxima ação…" : "O que aconteceu?"} value={act.text} onChange={(e) => setAct({ ...act, text: e.target.value })} />
        <div className="flex justify-end mt-2">
          <Button
            size="sm"
            disabled={!act.text.trim() || addAct.isPending}
            onClick={() =>
              addAct.mutate(
                { dealId: d.id, type: act.type as "nota", text: act.text, dueAt: act.type === "tarefa" ? new Date(act.due + "T09:00:00") : null },
                { onSuccess: () => setAct({ ...act, text: "" }) },
              )
            }
          >
            Salvar
          </Button>
        </div>
      </Card>

      {pending.length > 0 && (
        <div className="mb-5">
          <div className="text-[12px] font-semibold text-gray-2 mb-2">Próximas ações</div>
          <div className="space-y-1.5">
            {pending.map((a) => (
              <label key={a.id} className="flex items-start gap-3 rounded-xl bg-white border border-line/70 px-3 py-2.5 cursor-pointer">
                <input type="checkbox" className="mt-1 accent-blue" onChange={() => toggle.mutate({ id: a.id, done: true })} />
                <span className="flex-1 text-sm">{a.text}</span>
                <span className={cx("text-[12px] whitespace-nowrap", a.dueAt && new Date(a.dueAt) < new Date(new Date().toDateString()) ? "text-bad font-semibold" : "text-gray-2")}>{relDue(a.dueAt)}</span>
              </label>
            ))}
          </div>
        </div>
      )}

      <div className="text-[12px] font-semibold text-gray-2 mb-2">Histórico</div>
      <div className="space-y-3 border-l-2 border-line pl-4 ml-1">
        {history.map((a) => (
          <div key={a.id}>
            <div className="text-[12px] text-gray-1">{STATUS_LABEL[a.type]} · {new Date(a.createdAt).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}{a.ownerName && ` · ${a.ownerName}`}</div>
            <div className={cx("text-sm", a.type === "etapa" && "text-gray-2")}>{a.text}</div>
          </div>
        ))}
        {history.length === 0 && <div className="text-sm text-gray-1">Nada registrado ainda.</div>}
      </div>

      <div className="mt-10 pt-5 border-t border-line flex justify-end">
        <Button variant="danger" size="sm" onClick={() => confirm("Apagar este negócio?") && remove.mutate({ id: d.id })}>Apagar negócio</Button>
      </div>

      <LostModal target={lost ? d : null} onClose={() => setLost(false)} onConfirm={(reason) => { move.mutate({ id: d.id, stageId: lookups.data!.stages.find((s) => s.kind === "perdido")!.id, lostReason: reason }); setLost(false); }} />
    </div>
  );
}
