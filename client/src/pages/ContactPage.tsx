import { Link, useParams } from "react-router-dom";
import { trpc } from "../lib/trpc";
import { brl, dateBR, STATUS_LABEL } from "../lib/format";
import { Card, Dot, Empty, PageHeader, Pill, Stat } from "../components/ui";

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  if (!value) return null;
  return (
    <div className="flex gap-4 py-2 border-b border-line/60 last:border-0 text-sm">
      <div className="w-40 shrink-0 text-gray-2">{label}</div>
      <div className="min-w-0 break-words">{value}</div>
    </div>
  );
}

export default function ContactPage() {
  const id = Number(useParams().id);
  const q = trpc.contacts.get.useQuery({ id });
  if (!q.data) return <div className="text-gray-1">Carregando…</div>;
  const { person: p, company, courses, purchases } = q.data;
  const won = purchases.filter((d) => d.stageKind === "ganho");
  const address = [p.street, p.complement, p.district, [p.city, p.state].filter(Boolean).join("/"), p.cep].filter(Boolean).join(" · ");
  return (
    <>
      <Link to="/contatos" className="text-[13px] text-gray-2 hover:text-ink">← Contatos</Link>
      <PageHeader
        title={p.name}
        subtitle={<>{[p.jobTitle, p.area].filter(Boolean).join(" · ")}{company && <> · <Link to={`/empresas/${company.id}`} className="hover:text-blue">{company.name}</Link></>}</>}
      />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
        <Stat label="Formações cursadas" value={courses.length} sub={courses[0] ? `última: ${courses[0].className}` : undefined} />
        <Stat label="Comprou como pessoa física" value={brl(won.reduce((a, d) => a + Number(d.value), 0))} sub={`${won.length} compra(s)`} />
        <Stat label="Empresa" value={company ? <Link to={`/empresas/${company.id}`} className="hover:text-blue text-lg">{company.name}</Link> : "—"} />
        <Stat label="Termo LGPD" value={p.consentAt ? "Aceito" : "Sem registro"} sub={p.consentAt ? dateBR(p.consentAt) : "pedir na próxima ficha"} />
      </div>
      <div className="grid lg:grid-cols-2 gap-4">
        <Card className="p-5">
          <h3 className="text-lg mb-2">Ficha</h3>
          <Row label="CPF" value={p.cpf} />
          <Row label="Nascimento" value={p.birthDate && dateBR(p.birthDate, { day: "2-digit", month: "2-digit", year: "numeric" })} />
          <Row label="E-mail" value={p.email} />
          <Row label="Celular" value={p.phone} />
          <Row label="Endereço" value={address} />
          <Row label="Nome no crachá" value={p.badgeName} />
          <Row label="Redes sociais" value={p.social} />
          <Row label="Área" value={p.area} />
          <Row label="Cargo" value={p.jobTitle} />
          {!p.cpf && !p.email && !p.phone && <Empty>Sem dados de ficha.</Empty>}
        </Card>
        <div className="space-y-4">
          <Card className="p-5">
            <h3 className="text-lg mb-3">Formações</h3>
            <div className="space-y-2">
              {courses.map((c) => (
                <Link key={c.id} to={`/turmas/${c.classId}`} className="flex items-center justify-between gap-3 rounded-xl bg-paper px-3 py-2.5 hover:bg-black/5">
                  <span className="flex items-center gap-2 text-sm"><Dot color={c.productColor} />{c.className}{c.companyName && <span className="text-gray-2">· {c.companyName}</span>}</span>
                  <span className="text-[12px] text-gray-2">{STATUS_LABEL[c.status]}</span>
                </Link>
              ))}
              {courses.length === 0 && <Empty>Ainda não fez nenhuma formação.</Empty>}
            </div>
          </Card>
          {purchases.length > 0 && (
            <Card className="p-5">
              <h3 className="text-lg mb-3">Compras como pessoa física</h3>
              <div className="space-y-2">
                {purchases.map((d) => (
                  <Link key={d.id} to={`/crm?negocio=${d.id}`} className="flex items-center justify-between gap-3 rounded-xl bg-paper px-3 py-2.5 hover:bg-black/5">
                    <span className="flex items-center gap-2 text-sm min-w-0">{d.productColor && <Dot color={d.productColor} />}<span className="truncate">{d.title}</span></span>
                    <span className="flex items-center gap-2"><span className="text-sm display">{brl(d.value)}</span><Pill color={d.stageKind === "ganho" ? "#1F9D6B" : undefined}>{d.stageName}</Pill></span>
                  </Link>
                ))}
              </div>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
