import { useState } from "react";
import { Link } from "react-router-dom";
import { trpc } from "../lib/trpc";
import { brl } from "../lib/format";
import { Button, Card, Empty, ErrorText, Field, Input, Modal, PageHeader, Select } from "../components/ui";

export default function ContactsPage() {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const list = trpc.contacts.list.useQuery({ q });
  return (
    <>
      <PageHeader title="Contatos" subtitle="Decisores, compradores e alunos." actions={<Button onClick={() => setOpen(true)}>+ Novo contato</Button>} />
      <Input placeholder="Buscar por nome, e-mail, telefone ou CPF" value={q} onChange={(e) => setQ(e.target.value)} className="!w-80 mb-4" />
      <div className="text-[13px] text-gray-2 mb-2">{list.data?.length ?? 0} pessoa(s)</div>
      <Card className="overflow-hidden">
        <table className="w-full text-sm">
          <thead className="text-left text-[12px] text-gray-2 border-b border-line">
            <tr><th className="px-5 py-3 font-semibold">Nome</th><th className="px-3 font-semibold">Cargo</th><th className="px-3 font-semibold">Empresa</th><th className="px-3 font-semibold">E-mail</th><th className="px-3 font-semibold">Telefone</th><th className="px-3 font-semibold">Formações</th><th className="px-3 font-semibold">Comprou (PF)</th></tr>
          </thead>
          <tbody>
            {list.data?.map((c) => (
              <tr key={c.id} className="border-b border-line/60 last:border-0">
                <td className="px-5 py-3 font-medium"><Link to={`/contatos/${c.id}`} className="hover:text-blue">{c.name}</Link></td>
                <td className="px-3 text-gray-2">{c.jobTitle}</td>
                <td className="px-3">{c.companyId ? <Link to={`/empresas/${c.companyId}`} className="hover:text-blue">{c.companyName}</Link> : <span className="text-gray-1">Pessoa física</span>}</td>
                <td className="px-3 text-gray-2">{c.email}</td>
                <td className="px-3 text-gray-2 whitespace-nowrap">{c.phone}</td>
                <td className="px-3">{c.courses || "—"}</td>
                <td className="px-3 whitespace-nowrap">{Number(c.pfValue) > 0 ? brl(c.pfValue) : <span className="text-gray-1">—</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {list.data?.length === 0 && <Empty>Nenhum contato.</Empty>}
      </Card>
      <ContactFormModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}

export function ContactFormModal({ open, onClose, companyId }: { open: boolean; onClose: () => void; companyId?: number }) {
  const [f, setF] = useState({ name: "", email: "", phone: "", jobTitle: "", companyId: companyId ?? 0 });
  const companies = trpc.companies.list.useQuery(undefined, { enabled: open && !companyId });
  const utils = trpc.useUtils();
  const create = trpc.contacts.create.useMutation({ onSuccess: () => { utils.contacts.invalidate(); utils.companies.invalidate(); onClose(); setF({ name: "", email: "", phone: "", jobTitle: "", companyId: companyId ?? 0 }); } });
  return (
    <Modal open={open} onClose={onClose} title="Novo contato">
      <div className="grid grid-cols-2 gap-4">
        <Field label="Nome" className="col-span-2"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="E-mail"><Input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
        <Field label="Telefone / WhatsApp"><Input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
        <Field label="Cargo"><Input value={f.jobTitle} onChange={(e) => setF({ ...f, jobTitle: e.target.value })} /></Field>
        {!companyId && (
          <Field label="Empresa">
            <Select value={f.companyId} onChange={(e) => setF({ ...f, companyId: Number(e.target.value) })}>
              <option value={0}>Pessoa física</option>
              {companies.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </Field>
        )}
      </div>
      <ErrorText error={create.error} />
      <div className="flex justify-end gap-2 mt-6">
        <Button variant="ghost" onClick={onClose}>Cancelar</Button>
        <Button disabled={!f.name.trim()} onClick={() => create.mutate({ ...f, companyId: f.companyId || null })}>Salvar</Button>
      </div>
    </Modal>
  );
}
