import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { trpc } from "../lib/trpc";
import { brl, dateBR, STATUS_LABEL } from "../lib/format";
import { Button, Card, Dot, Empty, PageHeader, Pill, Stat } from "../components/ui";
import { CompanyFormModal } from "./CompaniesPage";
import { ContactFormModal } from "./ContactsPage";
import { NewDealModal } from "./CrmPage";

export default function CompanyPage() {
  const id = Number(useParams().id);
  const q = trpc.companies.get.useQuery({ id });
  const [edit, setEdit] = useState(false);
  const [newContact, setNewContact] = useState(false);
  const [newDeal, setNewDeal] = useState(false);
  if (!q.data) return <div className="text-gray-1">Carregando…</div>;
  const { company: c, contacts, deals, students, suggestions, isClient } = q.data;
  const won = deals.filter((d) => d.stageKind === "ganho");
  const wonDates = won.map((d) => d.closedAt).filter(Boolean).map((d) => new Date(d!).getTime());
  const since = wonDates.length ? new Date(Math.min(...wonDates)) : null;
  return (
    <>
      <Link to="/empresas" className="text-[13px] text-gray-2 hover:text-ink">← Empresas</Link>
      <PageHeader
        title={c.name}
        subtitle={[c.city, c.segment, c.size && `${c.size} funcionários`, c.cnpj].filter(Boolean).join(" · ")}
        actions={<><Button variant="outline" onClick={() => setEdit(true)}>Editar</Button><Button onClick={() => setNewDeal(true)}>+ Negócio</Button></>}
      />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
        <Stat label="Status" value={isClient ? "Cliente" : "Prospect"} sub={since ? `cliente desde ${since.getFullYear()}` : undefined} />
        <Stat label="LTV (total comprado)" value={brl(won.reduce((a, d) => a + Number(d.value), 0))} sub={`${won.length} compra(s)`} accent={won.length > 0} />
        <Stat label="Em negociação" value={brl(deals.filter((d) => d.stageKind === "aberto").reduce((a, d) => a + Number(d.value), 0))} />
        <Stat label="Alunos" value={students.length} />
      </div>

      {suggestions.length > 0 && (
        <Card className="p-5 mb-4 !bg-royal !border-royal text-white">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-[12px] text-white/60 font-semibold mb-1">{isClient ? "Oportunidade de cross-sell" : "Formações para apresentar"}</div>
              <div className="display text-xl">{suggestions.map((s) => s.name).join(" · ")}</div>
              <div className="text-[13px] text-white/70 mt-1">{isClient ? "A empresa já comprou com o Cegente e ainda não tem estas formações." : "Nenhuma compra ainda: comece pela porta de entrada."}</div>
            </div>
            <Button variant="primary" onClick={() => setNewDeal(true)}>Criar oportunidade</Button>
          </div>
        </Card>
      )}

      <div className="grid lg:grid-cols-2 gap-4">
        <Card className="p-5">
          <div className="flex items-center justify-between mb-3"><h3 className="text-lg">Compras e negócios</h3></div>
          <div className="space-y-2">
            {deals.map((d) => (
              <Link key={d.id} to={`/crm?negocio=${d.id}`} className="flex items-center justify-between gap-3 rounded-xl bg-paper px-3 py-2.5 hover:bg-black/5">
                <span className="flex items-center gap-2 min-w-0 text-sm">{d.productColor && <Dot color={d.productColor} />}<span className="truncate">{d.title}</span>{d.stageKind === "ganho" && d.closedAt && <span className="text-[12px] text-gray-2 shrink-0">{dateBR(d.closedAt, { month: "short", year: "numeric" })}</span>}</span>
                <span className="flex items-center gap-2">
                  <span className="text-sm display">{brl(d.value)}</span>
                  <Pill color={d.stageKind === "ganho" ? "#1F9D6B" : d.stageKind === "perdido" ? "#D8453B" : undefined}>{d.stageName}</Pill>
                </span>
              </Link>
            ))}
            {deals.length === 0 && <Empty>Nenhum negócio.</Empty>}
          </div>
        </Card>
        <Card className="p-5">
          <div className="flex items-center justify-between mb-3"><h3 className="text-lg">Pessoas ({contacts.length})</h3><Button size="sm" variant="outline" onClick={() => setNewContact(true)}>+ Contato</Button></div>
          <div className="space-y-2">
            {contacts.map((p) => (
              <div key={p.id} className="rounded-xl bg-paper px-3 py-2.5">
                <Link to={`/contatos/${p.id}`} className="text-sm font-medium hover:text-blue">{p.name} {p.jobTitle && <span className="text-gray-2 font-normal">· {p.jobTitle}</span>}</Link>
                <div className="text-[12px] text-gray-2">{[p.email, p.phone].filter(Boolean).join(" · ")}</div>
              </div>
            ))}
            {contacts.length === 0 && <Empty>Nenhum contato.</Empty>}
          </div>
        </Card>
        <Card className="p-5 lg:col-span-2">
          <h3 className="text-lg mb-3">Alunos da empresa ({students.length})</h3>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {students.map((s) => (
              <Link key={s.id} to={`/turmas/${s.classId}`} className="rounded-xl bg-paper px-3 py-2.5 hover:bg-black/5">
                <div className="text-sm font-medium">{s.contactName}</div>
                <div className="text-[12px] text-gray-2">{s.className} · {STATUS_LABEL[s.status]}</div>
              </Link>
            ))}
          </div>
          {students.length === 0 && <Empty>Nenhum aluno ainda.</Empty>}
        </Card>
      </div>
      <p className="text-[12px] text-gray-1 mt-6">Cadastrada em {dateBR(c.createdAt)}</p>

      {edit && <CompanyFormModal open onClose={() => { setEdit(false); q.refetch(); }} initial={{ id: c.id, name: c.name, cnpj: c.cnpj ?? "", city: c.city ?? "", segment: c.segment ?? "", size: c.size ?? "", website: c.website ?? "", notes: c.notes ?? "" }} />}
      {newContact && <ContactFormModal open onClose={() => { setNewContact(false); q.refetch(); }} companyId={c.id} />}
      {newDeal && <NewDealModal open onClose={() => { setNewDeal(false); q.refetch(); }} companyId={c.id} defaultProductId={suggestions[0]?.id ?? null} />}
    </>
  );
}
