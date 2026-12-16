import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { trpc } from "../lib/trpc";
import { brl, dateBR } from "../lib/format";
import { Button, Card, Empty, ErrorText, Field, Input, Modal, PageHeader, Pill, Select, Stat } from "../components/ui";

export default function CompaniesPage() {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [sort, setSort] = useState<"ltv" | "nome" | "recente">("ltv");
  const [onlyClients, setOnlyClients] = useState(false);
  const list = trpc.companies.list.useQuery({ q, sort, onlyClients });
  const rows = list.data ?? [];
  const clients = rows.filter((c) => Number(c.wonValue) > 0);
  const total = clients.reduce((a, c) => a + Number(c.wonValue), 0);
  const repeat = clients.filter((c) => c.purchases > 1).length;
  return (
    <>
      <PageHeader title="Empresas" subtitle="Clientes B2B e prospects." actions={<Button onClick={() => setOpen(true)}>+ Nova empresa</Button>} />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
        <Stat label="Empresas na lista" value={rows.length} sub={`${clients.length} já compraram`} />
        <Stat label="Total comprado (LTV somado)" value={brl(total)} />
        <Stat label="LTV médio por cliente" value={clients.length ? brl(total / clients.length) : "—"} />
        <Stat label="Compraram mais de uma vez" value={repeat} sub={clients.length ? `${Math.round((repeat / clients.length) * 100)}% dos clientes` : undefined} />
      </div>
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <Input placeholder="Buscar por nome ou CNPJ" value={q} onChange={(e) => setQ(e.target.value)} className="!w-80" />
        <Select value={sort} onChange={(e) => setSort(e.target.value as "ltv")} className="!w-56">
          <option value="ltv">Ordenar por LTV</option><option value="recente">Compra mais recente</option><option value="nome">Nome</option>
        </Select>
        <label className="flex items-center gap-2 text-sm cursor-pointer"><input type="checkbox" className="accent-blue" checked={onlyClients} onChange={(e) => setOnlyClients(e.target.checked)} />só quem já comprou</label>
      </div>
      <Card className="overflow-hidden">
        <table className="w-full text-sm">
          <thead className="text-left text-[12px] text-gray-2 border-b border-line">
            <tr><th className="px-5 py-3 font-semibold">Empresa</th><th className="px-3 font-semibold">LTV</th><th className="px-3 font-semibold">Compras</th><th className="px-3 font-semibold">Formações</th><th className="px-3 font-semibold">Última compra</th><th className="px-3 font-semibold">Alunos</th><th className="px-3 font-semibold">Em aberto</th></tr>
          </thead>
          <tbody>
            {list.data?.map((c) => (
              <tr key={c.id} className="border-b border-line/60 last:border-0 hover:bg-paper/60">
                <td className="px-5 py-3"><Link to={`/empresas/${c.id}`} className="font-medium hover:text-blue">{c.name}</Link></td>
                <td className="px-3 whitespace-nowrap">{Number(c.wonValue) > 0 ? <Pill color="#1F9D6B">{brl(c.wonValue)}</Pill> : <span className="text-gray-1">—</span>}</td>
                <td className="px-3">{c.purchases || "—"}</td>
                <td className="px-3"><div className="flex flex-wrap gap-1">{c.products?.split(" ").map((code) => code.endsWith("!") ? <span key={code} title="Formação encerrada" className="rounded-md px-1.5 text-[11px] font-semibold bg-bad/10 text-bad">{code.slice(0, -1)}</span> : <span key={code} className="rounded-md px-1.5 text-[11px] font-semibold bg-paper text-gray-2">{code}</span>)}</div></td>
                <td className="px-3 text-gray-2 whitespace-nowrap">{c.lastPurchase ? dateBR(c.lastPurchase, { month: "short", year: "numeric" }) : ""}</td>
                <td className="px-3">{c.students || "—"}</td>
                <td className="px-3">{c.openDeals || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {list.data?.length === 0 && <Empty>Nenhuma empresa encontrada.</Empty>}
      </Card>
      <CompanyFormModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}

type CompanyForm = { name: string; cnpj: string; city: string; segment: string; size: string; website: string; notes: string };
const blank: CompanyForm = { name: "", cnpj: "", city: "", segment: "", size: "", website: "", notes: "" };

export function CompanyFormModal({ open, onClose, initial }: { open: boolean; onClose: () => void; initial?: Partial<CompanyForm> & { id: number } }) {
  const [f, setF] = useState<CompanyForm>({ ...blank, ...Object.fromEntries(Object.entries(initial ?? {}).map(([k, v]) => [k, v ?? ""])) } as CompanyForm);
  const nav = useNavigate();
  const utils = trpc.useUtils();
  const create = trpc.companies.create.useMutation({ onSuccess: (r) => { utils.companies.invalidate(); onClose(); nav(`/empresas/${r.id}`); } });
  const update = trpc.companies.update.useMutation({ onSuccess: () => { utils.companies.invalidate(); onClose(); } });
  const set = (k: keyof CompanyForm) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  return (
    <Modal open={open} onClose={onClose} title={initial ? "Editar empresa" : "Nova empresa"}>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Nome" className="col-span-2"><Input value={f.name} onChange={set("name")} /></Field>
        <Field label="CNPJ"><Input value={f.cnpj} onChange={set("cnpj")} /></Field>
        <Field label="Cidade"><Input value={f.city} onChange={set("city")} /></Field>
        <Field label="Segmento"><Input value={f.segment} onChange={set("segment")} /></Field>
        <Field label="Porte (funcionários)"><Input value={f.size} onChange={set("size")} placeholder="ex.: 50-200" /></Field>
        <Field label="Site" className="col-span-2"><Input value={f.website} onChange={set("website")} /></Field>
      </div>
      <ErrorText error={create.error ?? update.error} />
      <div className="flex justify-end gap-2 mt-6">
        <Button variant="ghost" onClick={onClose}>Cancelar</Button>
        <Button disabled={!f.name.trim()} onClick={() => (initial ? update.mutate({ id: initial.id, ...f }) : create.mutate(f))}>Salvar</Button>
      </div>
    </Modal>
  );
}
