import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { trpc } from "../lib/trpc";
import { dateBR, STATUS_LABEL } from "../lib/format";
import { Button, Card, cx, Dot, Empty, ErrorText, Field, Input, Modal, PageHeader, Pill, Select, Stat, Tabs } from "../components/ui";
import { ClassFormModal } from "./ClassesPage";
import { ChecklistBoard } from "../components/ChecklistBoard";
import { FolderBar, MaterialGrid, MaterialModal, thumbHint, type Material } from "../components/Materials";

export default function ClassPage() {
  const id = Number(useParams().id);
  const q = trpc.classes.get.useQuery({ id });
  const [tab, setTab] = useState<"preparacao" | "alunos" | "encontros" | "frequencia" | "materiais">("alunos");
  const mats = trpc.materials.forClass.useQuery({ classId: id });
  const [ficha, setFicha] = useState(false);
  const [matModal, setMatModal] = useState<{ open: boolean; editing: Material | null }>({ open: false, editing: null });
  const [edit, setEdit] = useState(false);
  const [enroll, setEnroll] = useState(false);
  const [newSession, setNewSession] = useState(false);
  const utils = trpc.useUtils();
  const setStatus = trpc.classes.setEnrollmentStatus.useMutation({ onSuccess: () => utils.classes.invalidate() });
  if (!q.data) return <div className="text-gray-1">Carregando…</div>;
  const { class: c, sessions, students, attendance, seatsSold, soldDeals, prep } = q.data;
  const prepLate = prep.filter((i) => !i.doneAt && i.dueDate && i.dueDate < new Date().toISOString().slice(0, 10)).length;
  const active = students.filter((s) => s.status !== "desistente");
  const held = sessions.filter((s) => s.status === "realizado");
  const avg = active.length && held.length ? Math.round(active.reduce((a, s) => a + s.rate, 0) / active.length) : 0;
  const pendingNames = Math.max(0, seatsSold - students.length);

  return (
    <>
      <Link to="/turmas" className="text-[13px] text-gray-2 hover:text-ink">← Turmas</Link>
      <PageHeader
        title={c.name}
        subtitle={<span className="inline-flex items-center gap-2"><Dot color={c.productColor} />{c.productName}{c.city && ` · ${c.city}`}{c.startDate && ` · ${dateBR(c.startDate)} a ${dateBR(c.endDate)}`} · {STATUS_LABEL[c.status]}</span>}
        actions={<Button variant="outline" onClick={() => setEdit(true)}>Editar turma</Button>}
      />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
        <Stat label="Alunos" value={`${active.length}/${c.capacity}`} sub={`${Math.max(0, c.capacity - active.length)} vagas livres`} />
        <Stat label="Vagas vendidas no CRM" value={seatsSold} sub={pendingNames ? `${pendingNames} sem nome cadastrado` : "todas com aluno"} />
        <Stat label="Encontros" value={`${held.length}/${sessions.filter((s) => s.status !== "cancelado").length}`} sub="realizados" />
        <Stat label="Frequência média" value={held.length ? `${avg}%` : "—"} sub={`mínimo para certificado: ${c.minAttendance}%`} />
      </div>
      {pendingNames > 0 && (
        <div className="rounded-2xl border border-warn/40 bg-warn/10 px-4 py-3 text-sm mb-4">
          Faltam <b>{pendingNames}</b> aluno(s) para completar as vagas vendidas ({soldDeals.map((d) => `${d.companyName ?? d.title}: ${d.seats}`).join(", ")}). Peça os nomes ao RH das empresas.
        </div>
      )}

      <div className="flex items-center justify-between mb-4">
        <Tabs value={tab} onChange={setTab} items={[{ value: "alunos", label: `Alunos (${students.length})` }, { value: "encontros", label: `Encontros (${sessions.length})` }, { value: "frequencia", label: "Frequência" }, { value: "preparacao", label: <>Preparação da turma {prepLate > 0 && <span className="text-bad">· {prepLate} atrasada(s)</span>}</> }, { value: "materiais", label: "Materiais" }]} />
        {tab === "materiais" && <Button onClick={() => setMatModal({ open: true, editing: null })}>+ Adicionar à galeria</Button>}
        {tab === "alunos" && <div className="flex gap-2"><Button variant="outline" onClick={() => setFicha(true)}>Ficha de inscrição</Button><Button onClick={() => setEnroll(true)}>+ Inscrever aluno</Button></div>}
        {tab === "encontros" && <Button onClick={() => setNewSession(true)}>+ Novo encontro</Button>}
      </div>

      {tab === "preparacao" && (
        <ChecklistBoard
          title="Preparação e encerramento da turma"
          items={prep}
          target={{ classId: c.id }}
          hint="Tarefas que acontecem uma vez por turma: pastas, contratos, reposição, certificados. Prazos contados do início ou do fim da turma."
          library={mats.data?.library ?? []}
        />
      )}

      {tab === "materiais" && mats.data && (
        <div className="space-y-4">
          <FolderBar label="Pasta desta turma no Drive" url={mats.data.classFolder} target={{ classId: c.id }} />
          <Card className="p-6">
            <h3 className="text-lg mb-1">Galeria da turma</h3>
            <p className="text-[13px] text-gray-2 mb-5">O que é só desta turma: crachás com os nomes, fotos dos encontros, certificados emitidos, lista de presença.</p>
            <MaterialGrid items={mats.data.gallery as Material[]} onEdit={(m) => setMatModal({ open: true, editing: m })} empty="Nada na galeria ainda. Use “Adicionar à galeria” e cole o link do Drive." />
          </Card>
          <Card className="p-6">
            <div className="flex items-baseline justify-between mb-5">
              <div>
                <h3 className="text-lg mb-1">Modelos do {mats.data.product?.name}</h3>
                <p className="text-[13px] text-gray-2">Vêm da Biblioteca da formação. Use como base para os materiais da turma.</p>
              </div>
              <Link to={`/biblioteca?formacao=${c.productId}`} className="text-[13px] text-blue hover:underline">Abrir biblioteca →</Link>
            </div>
            <MaterialGrid items={mats.data.library as Material[]} empty="Esta formação ainda não tem modelos na Biblioteca." />
            <p className="text-[12px] text-gray-2 mt-6">{thumbHint}</p>
          </Card>
        </div>
      )}
      {ficha && <SignupLinkModal classId={c.id} onClose={() => setFicha(false)} />}
      <MaterialModal open={matModal.open} editing={matModal.editing} target={{ classId: c.id }} onClose={() => setMatModal({ open: false, editing: null })} />

      {tab === "alunos" && (
        <Card className="overflow-hidden">
          <table className="w-full text-sm">
            <thead className="text-left text-[12px] text-gray-2 border-b border-line"><tr><th className="px-5 py-3 font-semibold">Aluno</th><th className="px-3 font-semibold">Empresa</th><th className="px-3 font-semibold">Contato</th><th className="px-3 font-semibold">Frequência</th><th className="px-3 font-semibold">Certificado</th><th className="px-3 font-semibold">Situação</th></tr></thead>
            <tbody>
              {students.map((s) => (
                <tr key={s.id} className={cx("border-b border-line/60 last:border-0", s.status === "desistente" && "opacity-50")}>
                  <td className="px-5 py-3 font-medium">{s.name}</td>
                  <td className="px-3">{s.companyId ? <Link className="hover:text-blue" to={`/empresas/${s.companyId}`}>{s.companyName}</Link> : <span className="text-gray-1">PF</span>}</td>
                  <td className="px-3 text-gray-2 text-[13px]">{[s.email, s.phone].filter(Boolean).join(" · ")}</td>
                  <td className="px-3">{held.length ? <span className={s.rate < c.minAttendance ? "text-bad font-semibold" : ""}>{s.rate}%</span> : "—"}</td>
                  <td className="px-3">{s.certificate ? <Pill color="#1F9D6B">apto</Pill> : <span className="text-gray-1 text-[13px]">{held.length < sessions.length ? "em curso" : "não apto"}</span>}</td>
                  <td className="px-3">
                    <Select value={s.status} onChange={(e) => setStatus.mutate({ id: s.id, status: e.target.value as "ativo" })} className="!h-8 !w-36 !text-[13px]">
                      {["inscrito", "ativo", "concluido", "desistente"].map((x) => <option key={x} value={x}>{STATUS_LABEL[x]}</option>)}
                    </Select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {students.length === 0 && <Empty>Nenhum aluno inscrito.</Empty>}
        </Card>
      )}

      {tab === "encontros" && (
        <div className="grid md:grid-cols-2 gap-3">
          {sessions.map((s) => (
            <Link key={s.id} to={`/encontros/${s.id}`}>
              <Card className="p-5 hover:border-ink/20 flex gap-4">
                <div className="w-14 text-center shrink-0">
                  <div className="display text-2xl leading-none">{dateBR(s.date, { day: "2-digit" })}</div>
                  <div className="text-[12px] text-gray-2">{dateBR(s.date, { month: "short" }).replace(".", "")}</div>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2"><div className="font-medium">{s.title}</div><Pill color={s.status === "realizado" ? "#1F9D6B" : s.status === "confirmado" ? "#3B5BFF" : undefined}>{STATUS_LABEL[s.status]}</Pill></div>
                  <div className="text-[13px] text-gray-2 mt-0.5">{[s.startTime && `${s.startTime}–${s.endTime ?? ""}`, s.venue, s.speaker].filter(Boolean).join(" · ")}</div>
                  <div className="text-[12px] mt-2">
                    Checklist {s.checklistDone}/{s.checklistTotal}
                    {s.checklistLate > 0 && s.status !== "realizado" && <span className="text-bad font-semibold"> · {s.checklistLate} atrasada(s)</span>}
                  </div>
                </div>
              </Card>
            </Link>
          ))}
          {sessions.length === 0 && <Empty>Nenhum encontro. Ao criar, o checklist padrão já entra com os prazos.</Empty>}
        </div>
      )}

      {tab === "frequencia" && (
        <Card className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-[12px] text-gray-2 border-b border-line">
              <tr>
                <th className="px-5 py-3 text-left font-semibold">Aluno</th>
                {sessions.filter((s) => s.status !== "cancelado").map((s) => <th key={s.id} className="px-2 font-semibold whitespace-nowrap"><Link to={`/encontros/${s.id}`} className="hover:text-blue">{dateBR(s.date, { day: "2-digit", month: "2-digit" })}</Link></th>)}
                <th className="px-3 font-semibold">Total</th>
              </tr>
            </thead>
            <tbody>
              {active.map((st) => (
                <tr key={st.id} className="border-b border-line/60 last:border-0">
                  <td className="px-5 py-2.5">{st.name}</td>
                  {sessions.filter((s) => s.status !== "cancelado").map((s) => {
                    const a = attendance.find((x) => x.sessionId === s.id && x.enrollmentId === st.id);
                    return <td key={s.id} className="text-center">{s.status !== "realizado" ? <span className="text-gray-1">·</span> : a?.present ? <span className="text-ok">●</span> : <span className="text-bad">○</span>}</td>;
                  })}
                  <td className={cx("px-3 text-center font-semibold", st.rate < c.minAttendance && held.length > 0 && "text-bad")}>{held.length ? `${st.rate}%` : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {edit && <ClassFormModal initial={c} onClose={() => setEdit(false)} />}
      {enroll && <EnrollModal classId={c.id} onClose={() => setEnroll(false)} />}
      {newSession && <SessionFormModal classId={c.id} onClose={() => setNewSession(false)} />}
    </>
  );
}

function EnrollModal({ classId, onClose }: { classId: number; onClose: () => void }) {
  const [mode, setMode] = useState<"novo" | "existente">("novo");
  const [f, setF] = useState({ name: "", email: "", phone: "", companyId: 0 });
  const [contactQ, setContactQ] = useState("");
  const [contactId, setContactId] = useState(0);
  const companies = trpc.companies.list.useQuery();
  const contacts = trpc.contacts.list.useQuery({ q: contactQ }, { enabled: mode === "existente" });
  const utils = trpc.useUtils();
  const enroll = trpc.classes.enroll.useMutation({
    onSuccess: () => { utils.classes.invalidate(); utils.contacts.invalidate(); setF({ ...f, name: "", email: "", phone: "" }); setContactId(0); },
  });
  return (
    <Modal open onClose={onClose} title="Inscrever aluno">
      <div className="mb-4"><Tabs value={mode} onChange={setMode} items={[{ value: "novo", label: "Novo aluno" }, { value: "existente", label: "Contato já cadastrado" }]} /></div>
      {mode === "novo" ? (
        <div className="grid grid-cols-2 gap-4">
          <Field label="Nome" className="col-span-2"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <Field label="E-mail"><Input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
          <Field label="WhatsApp"><Input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
          <Field label="Empresa" className="col-span-2">
            <Select value={f.companyId} onChange={(e) => setF({ ...f, companyId: Number(e.target.value) })}>
              <option value={0}>Pessoa física</option>
              {companies.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </Field>
        </div>
      ) : (
        <div className="space-y-3">
          <Input placeholder="Buscar contato" value={contactQ} onChange={(e) => setContactQ(e.target.value)} />
          <div className="max-h-60 overflow-y-auto space-y-1">
            {contacts.data?.map((c) => (
              <button key={c.id} onClick={() => setContactId(c.id)} className={cx("w-full text-left rounded-xl px-3 py-2 text-sm cursor-pointer", contactId === c.id ? "bg-blue text-white" : "bg-paper hover:bg-black/5")}>
                {c.name} <span className={contactId === c.id ? "text-white/70" : "text-gray-2"}>· {c.companyName ?? "PF"}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      <ErrorText error={enroll.error} />
      {enroll.isSuccess && <p className="text-sm text-ok mt-2">Aluno inscrito. Pode cadastrar o próximo.</p>}
      <div className="flex justify-end gap-2 mt-6">
        <Button variant="ghost" onClick={onClose}>Fechar</Button>
        <Button
          disabled={mode === "novo" ? !f.name.trim() : !contactId}
          onClick={() => enroll.mutate(mode === "novo" ? { classId, newContact: { ...f, companyId: f.companyId || null } } : { classId, contactId })}
        >
          Inscrever
        </Button>
      </div>
    </Modal>
  );
}

export function SessionFormModal({ classId, onClose, initial }: { classId: number; onClose: () => void; initial?: { id: number; title: string; date: string; startTime: string | null; endTime: string | null; venue: string | null; speaker: string | null; status: string } }) {
  const [f, setF] = useState({ title: initial?.title ?? "", date: initial?.date ?? "", startTime: initial?.startTime ?? "", endTime: initial?.endTime ?? "", venue: initial?.venue ?? "", speaker: initial?.speaker ?? "", status: initial?.status ?? "planejado" });
  const utils = trpc.useUtils();
  const done = () => { utils.classes.invalidate(); utils.sessions.invalidate(); onClose(); };
  const create = trpc.sessions.create.useMutation({ onSuccess: done });
  const update = trpc.sessions.update.useMutation({ onSuccess: done });
  const payload = { ...f, startTime: f.startTime || null, endTime: f.endTime || null, status: f.status as "planejado" };
  return (
    <Modal open onClose={onClose} title={initial ? "Editar encontro" : "Novo encontro"}>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Título" className="col-span-2"><Input value={f.title} placeholder="ex.: Encontro 3 · Feedback" onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
        <Field label="Data"><Input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        <Field label="Status">
          <Select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>
            {["planejado", "confirmado", "realizado", "cancelado"].map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
          </Select>
        </Field>
        <Field label="Início"><Input type="time" value={f.startTime} onChange={(e) => setF({ ...f, startTime: e.target.value })} /></Field>
        <Field label="Fim"><Input type="time" value={f.endTime} onChange={(e) => setF({ ...f, endTime: e.target.value })} /></Field>
        <Field label="Local"><Input value={f.venue} onChange={(e) => setF({ ...f, venue: e.target.value })} /></Field>
        <Field label="Palestrante / facilitador"><Input value={f.speaker} onChange={(e) => setF({ ...f, speaker: e.target.value })} /></Field>
      </div>
      {!initial && <p className="text-[12px] text-gray-2 mt-4">O checklist padrão entra automaticamente, com os prazos contados a partir da data.</p>}
      {initial && <p className="text-[12px] text-gray-2 mt-4">Se mudar a data, os prazos do checklist andam junto.</p>}
      <ErrorText error={create.error ?? update.error} />
      <div className="flex justify-end gap-2 mt-6">
        <Button variant="ghost" onClick={onClose}>Cancelar</Button>
        <Button disabled={!f.title.trim() || !f.date} onClick={() => (initial ? update.mutate({ id: initial.id, ...payload }) : create.mutate({ classId, ...payload }))}>Salvar</Button>
      </div>
    </Modal>
  );
}

/** Link público da ficha de inscrição da turma. */
function SignupLinkModal({ classId, onClose }: { classId: number; onClose: () => void }) {
  const link = trpc.signup.link.useMutation();
  const [copied, setCopied] = useState(false);
  const ran = useRef(false);
  useEffect(() => {
    if (!ran.current) { ran.current = true; link.mutate({ classId }); }
  }, [classId, link]);
  const url = link.data ? `${window.location.origin}/inscricao/${link.data.token}` : "";
  return (
    <Modal open onClose={onClose} title="Ficha de inscrição">
      <p className="text-sm text-gray-2 mb-4">Mande este link para os alunos (ou para o RH da empresa). Cada ficha preenchida entra direto na lista de alunos da turma, com o termo de imagem e dados aceito.</p>
      {link.data ? (
        <div className="space-y-4">
          <div className="flex gap-2">
            <Input readOnly value={url} onFocus={(e) => e.target.select()} />
            <Button onClick={() => { navigator.clipboard?.writeText(url); setCopied(true); }}>{copied ? "Copiado" : "Copiar"}</Button>
          </div>
          <div className="flex items-center justify-between rounded-xl bg-paper px-4 py-3">
            <span className="text-sm">{link.data.open ? "Inscrições abertas" : "Inscrições fechadas"}</span>
            <Button size="sm" variant="outline" onClick={() => link.mutate({ classId, open: !link.data!.open })}>{link.data.open ? "Fechar inscrições" : "Reabrir"}</Button>
          </div>
          <a href={url} target="_blank" rel="noreferrer" className="text-[13px] text-blue hover:underline">Abrir a ficha ↗</a>
        </div>
      ) : <div className="text-gray-1 text-sm">Gerando link…</div>}
      <ErrorText error={link.error} />
    </Modal>
  );
}
