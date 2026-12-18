import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { trpc } from "../lib/trpc";
import { STATUS_LABEL } from "../lib/format";
import { PIPELINE_LABEL, type Pipeline } from "@shared/rules";
import { Button, Card, Dot, Empty, ErrorText, Field, Input, PageHeader, Select, Tabs } from "../components/ui";

type Aba = "formacoes" | "etapas" | "checklist" | "metas" | "equipe" | "senha";

export default function SettingsPage() {
  const [params, setParams] = useSearchParams();
  const aba = (params.get("aba") as Aba) ?? "metas";
  const me = trpc.auth.me.useQuery();
  const isAdmin = me.data?.role === "admin";
  return (
    <>
      <PageHeader title="Configurações" subtitle={isAdmin ? "Cadastros que mudam o funcionamento do gestor." : "Só administradores podem alterar estes cadastros."} />
      <div className="mb-5">
        <Tabs
          value={aba}
          onChange={(v) => setParams({ aba: v })}
          items={[
            { value: "metas", label: "Metas" },
            { value: "formacoes", label: "Formações" },
            { value: "etapas", label: "Etapas do funil" },
            { value: "checklist", label: "Checklists" },
            { value: "equipe", label: "Equipe" },
            { value: "senha", label: "Minha senha" },
          ]}
        />
      </div>
      {aba === "metas" && (
        <div className="space-y-4">
          <AnnualGoalsForm />
          <Goals />
        </div>
      )}
      {aba === "formacoes" && <Products />}
      {aba === "etapas" && <Stages />}
      {aba === "checklist" && <Template />}
      {aba === "equipe" && <Team />}
      {aba === "senha" && <Password />}
    </>
  );
}

function monthOptions() {
  const out: { value: string; label: string }[] = [];
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - 1);
  for (let i = 0; i < 14; i++) {
    const v = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
    out.push({ value: v, label: d.toLocaleDateString("pt-BR", { month: "long", year: "numeric" }) });
    d.setMonth(d.getMonth() + 1);
  }
  return out;
}

function AnnualGoalsForm() {
  const thisYear = new Date().getFullYear();
  const years = [thisYear, thisYear + 1, thisYear + 2].filter((y) => y >= 2026);
  const [year, setYear] = useState(Math.max(thisYear, 2027));
  const lookups = trpc.settings.lookups.useQuery();
  const goals = trpc.settings.annualGoals.useQuery({ year });
  const utils = trpc.useUtils();
  const save = trpc.settings.saveAnnualGoal.useMutation({ onSuccess: () => { utils.settings.annualGoals.invalidate(); utils.dashboard.invalidate(); } });
  const prods = (lookups.data?.products ?? []).filter((p) => p.active && p.code !== "INC");
  const total = (goals.data ?? []).reduce((a, g) => a + g.seats, 0);
  return (
    <Card className="p-6 max-w-3xl">
      <div className="flex items-center justify-between mb-1">
        <h3 className="text-lg">Metas do ano (vagas)</h3>
        <Select value={year} onChange={(e) => setYear(Number(e.target.value))} className="!w-32">{years.map((y) => <option key={y} value={y}>{y}</option>)}</Select>
      </div>
      <p className="text-[13px] text-gray-2 mb-4">Quantas vagas cada formação precisa vender no ano. A super meta é opcional. Aparece no painel.</p>
      <div className="grid grid-cols-[1fr_130px_130px] gap-3 text-[12px] font-semibold text-gray-2 mb-2 px-1"><span>Formação</span><span>Meta</span><span>Super meta</span></div>
      <div className="space-y-2">
        {prods.map((p) => {
          const g = goals.data?.find((x) => x.productId === p.id);
          return (
            <div key={`${year}-${p.id}-${g?.id ?? 0}`} className="grid grid-cols-[1fr_130px_130px] gap-3 items-center">
              <span className="flex items-center gap-2 text-sm font-medium"><Dot color={p.color} />{p.name}</span>
              <Input type="number" min={0} defaultValue={g?.seats ?? ""} placeholder="—" onBlur={(e) => { const v = Number(e.target.value) || 0; if (v !== (g?.seats ?? 0)) save.mutate({ productId: p.id, year, seats: v, superSeats: g?.superSeats ?? null }); }} />
              <Input type="number" min={0} defaultValue={g?.superSeats ?? ""} placeholder="—" onBlur={(e) => { const v = e.target.value ? Number(e.target.value) : null; if (v !== (g?.superSeats ?? null)) save.mutate({ productId: p.id, year, seats: g?.seats ?? 0, superSeats: v }); }} />
            </div>
          );
        })}
      </div>
      <p className="text-[12px] text-gray-2 mt-4">Total {year}: <b className="text-ink">{total} vagas</b>. Conta as vagas dos negócios ganhos com turma em {year} (sem turma, vale a data de fechamento). Salva ao sair do campo.</p>
      <ErrorText error={save.error} />
    </Card>
  );
}

function Goals() {
  const months = monthOptions();
  const [month, setMonth] = useState(months[1].value);
  const lookups = trpc.settings.lookups.useQuery();
  const goals = trpc.settings.goals.useQuery({ month });
  const utils = trpc.useUtils();
  const save = trpc.settings.saveGoal.useMutation({ onSuccess: () => { utils.settings.goals.invalidate(); utils.dashboard.invalidate(); } });
  const rows = [{ id: null as number | null, name: "Meta geral do mês", color: "#0D0D10" }, ...(lookups.data?.products.filter((p) => p.active) ?? [])];
  return (
    <Card className="p-6 max-w-3xl">
      <div className="flex items-center justify-between mb-5">
        <h3 className="text-lg">Metas de venda do mês (R$)</h3>
        <Select value={month} onChange={(e) => setMonth(e.target.value)} className="!w-56">{months.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}</Select>
      </div>
      <div className="grid grid-cols-[1fr_160px_110px] gap-3 text-[12px] font-semibold text-gray-2 mb-2 px-1"><span>Formação</span><span>Valor (R$)</span><span>Vagas</span></div>
      <div className="space-y-2">
        {rows.map((p) => {
          const g = goals.data?.find((x) => x.productId === p.id);
          return (
            <div key={`${month}-${p.id}`} className="grid grid-cols-[1fr_160px_110px] gap-3 items-center">
              <span className="flex items-center gap-2 text-sm font-medium"><Dot color={p.color} />{p.name}</span>
              <Input type="number" defaultValue={g ? Number(g.value) : ""} placeholder="0" onBlur={(e) => save.mutate({ productId: p.id, month, value: e.target.value || 0, seats: g?.seats ?? 0 })} />
              <Input type="number" defaultValue={g?.seats ?? ""} placeholder="0" onBlur={(e) => save.mutate({ productId: p.id, month, value: g?.value ?? 0, seats: Number(e.target.value) || 0 })} />
            </div>
          );
        })}
      </div>
      <p className="text-[12px] text-gray-2 mt-4">Se a meta geral ficar vazia, o painel soma as metas das formações. Salva ao sair do campo.</p>
      <ErrorText error={save.error} />
    </Card>
  );
}

function Products() {
  const lookups = trpc.settings.lookups.useQuery();
  const utils = trpc.useUtils();
  const save = trpc.settings.saveProduct.useMutation({ onSuccess: () => { utils.settings.lookups.invalidate(); utils.classes.invalidate(); utils.companies.invalidate(); } });
  const [n, setN] = useState({ name: "", code: "", color: "#3B5BFF", defaultPrice: "" });
  const all = lookups.data?.products ?? [];
  const cols = "grid grid-cols-[48px_1fr_90px_150px_110px] gap-3 items-center";
  type Prod = (typeof all)[number];
  const row = (p: Prod) => (
    <div key={p.id} className={cols}>
      {p.active ? <input type="color" defaultValue={p.color} onBlur={(e) => save.mutate({ ...p, color: e.target.value })} className="h-10 w-12 rounded-lg border border-line cursor-pointer" /> : <span className="h-10 w-12 rounded-lg bg-bad" title="Encerrada: aparece em vermelho" />}
      <Input defaultValue={p.name} onBlur={(e) => e.target.value !== p.name && save.mutate({ ...p, name: e.target.value })} />
      <Input defaultValue={p.code} className={p.active ? "" : "!text-bad !font-semibold"} onBlur={(e) => e.target.value.trim() && e.target.value !== p.code && save.mutate({ ...p, code: e.target.value.trim().toUpperCase() })} />
      <Input type="number" defaultValue={p.defaultPrice ?? ""} placeholder="—" disabled={!p.active} onBlur={(e) => save.mutate({ ...p, defaultPrice: e.target.value || null })} />
      <Button size="sm" variant={p.active ? "outline" : "ghost"} onClick={() => save.mutate({ ...p, active: !p.active })}>{p.active ? "Encerrar" : "Reativar"}</Button>
    </div>
  );
  return (
    <div className="space-y-4 max-w-4xl">
      <Card className="p-6">
        <h3 className="text-lg mb-1">Formações em atividade</h3>
        <p className="text-[13px] text-gray-2 mb-4">Aparecem para venda, nas turmas e na biblioteca. "Encerrar" manda a formação para o histórico sem apagar compras nem alunos.</p>
        <div className={cols + " text-[12px] font-semibold text-gray-2 mb-2"}><span>Cor</span><span>Nome</span><span>Sigla</span><span>Preço por vaga</span><span /></div>
        <div className="space-y-2">
          {all.filter((p) => p.active).map(row)}
          <div className={cols + " pt-3 border-t border-line"}>
            <input type="color" value={n.color} onChange={(e) => setN({ ...n, color: e.target.value })} className="h-10 w-12 rounded-lg border border-line" />
            <Input placeholder="Nova formação" value={n.name} onChange={(e) => setN({ ...n, name: e.target.value })} />
            <Input placeholder="Sigla" value={n.code} onChange={(e) => setN({ ...n, code: e.target.value.toUpperCase() })} />
            <Input type="number" placeholder="Preço" value={n.defaultPrice} onChange={(e) => setN({ ...n, defaultPrice: e.target.value })} />
            <Button size="sm" disabled={!n.name || !n.code} onClick={() => save.mutate({ ...n, defaultPrice: n.defaultPrice || null, sortOrder: all.length + 1 }, { onSuccess: () => setN({ name: "", code: "", color: "#3B5BFF", defaultPrice: "" }) })}>Adicionar</Button>
          </div>
        </div>
      </Card>
      <Card className="p-6">
        <h3 className="text-lg mb-1">Formações encerradas <span className="text-bad">(histórico)</span></h3>
        <p className="text-[13px] text-gray-2 mb-4">Programas que o Cegente não vende mais. Continuam no LTV das empresas e na ficha dos alunos, sempre com a sigla em vermelho.</p>
        <div className="space-y-2">{all.filter((p) => !p.active).map(row)}</div>
        {all.every((p) => p.active) && <Empty>Nenhuma formação encerrada.</Empty>}
      </Card>
      <ErrorText error={save.error} />
    </div>
  );
}

function Stages() {
  const lookups = trpc.settings.lookups.useQuery();
  const utils = trpc.useUtils();
  const inv = () => { utils.settings.lookups.invalidate(); utils.deals.invalidate(); };
  const save = trpc.settings.saveStage.useMutation({ onSuccess: inv });
  const rm = trpc.settings.removeStage.useMutation({ onSuccess: inv });
  const [name, setName] = useState("");
  const [pipeline, setPipeline] = useState<Pipeline>("novos");
  const stages = lookups.data?.stages.filter((s) => s.pipeline === pipeline) ?? [];
  return (
    <Card className="p-6 max-w-3xl">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-1">
        <h3 className="text-lg">Etapas do funil</h3>
        <Tabs value={pipeline} onChange={setPipeline} items={(Object.keys(PIPELINE_LABEL) as Pipeline[]).map((p) => ({ value: p, label: PIPELINE_LABEL[p] }))} />
      </div>
      <p className="text-[13px] text-gray-2 mb-4">Cada funil tem suas etapas. A chance (%) alimenta a previsão ponderada do painel.</p>
      <div className="space-y-2">
        {stages.map((s, i) => (
          <div key={s.id} className="grid grid-cols-[1fr_130px_90px_70px_32px] gap-2 items-center">
            <Input defaultValue={s.name} onBlur={(e) => e.target.value !== s.name && save.mutate({ ...s, name: e.target.value })} />
            <Select value={s.kind} onChange={(e) => save.mutate({ ...s, kind: e.target.value as "aberto" })}>
              <option value="aberto">Em aberto</option><option value="ganho">Ganho</option><option value="perdido">Perdido</option>
            </Select>
            <Input type="number" defaultValue={s.probability} onBlur={(e) => save.mutate({ ...s, probability: Number(e.target.value) })} />
            <div className="flex">
              <Button size="sm" variant="ghost" disabled={i === 0} onClick={() => { const o = stages[i - 1]; save.mutate({ ...s, sortOrder: o.sortOrder }); save.mutate({ ...o, sortOrder: s.sortOrder }); }}>↑</Button>
              <Button size="sm" variant="ghost" disabled={i === stages.length - 1} onClick={() => { const o = stages[i + 1]; save.mutate({ ...s, sortOrder: o.sortOrder }); save.mutate({ ...o, sortOrder: s.sortOrder }); }}>↓</Button>
            </div>
            <button className="text-gray-1 hover:text-bad cursor-pointer" onClick={() => rm.mutate({ id: s.id })}>×</button>
          </div>
        ))}
      </div>
      <div className="flex gap-2 mt-4 pt-4 border-t border-line">
        <Input placeholder="Nova etapa" value={name} onChange={(e) => setName(e.target.value)} />
        <Button disabled={!name.trim()} onClick={() => save.mutate({ pipeline, name, kind: "aberto", probability: 50, sortOrder: -1 }, { onSuccess: () => setName("") })}>Adicionar</Button>
      </div>
      <ErrorText error={save.error ?? rm.error} />
    </Card>
  );
}

function Template() {
  const lookups = trpc.settings.lookups.useQuery();
  const [productId, setProductId] = useState<number | null>(null);
  const [scope, setScope] = useState<"turma" | "encontro">("encontro");
  const tpl = trpc.settings.checklistTemplate.useQuery({ productId, scope });
  const utils = trpc.useUtils();
  const inv = () => utils.settings.checklistTemplate.invalidate();
  const save = trpc.settings.saveTemplateItem.useMutation({ onSuccess: inv });
  const rm = trpc.settings.removeTemplateItem.useMutation({ onSuccess: inv });
  const [n, setN] = useState({ text: "", offsetDays: -7, area: "", anchor: "inicio" as "inicio" | "fim" });
  const cols = scope === "turma" ? "grid-cols-[1fr_170px_90px_110px_32px]" : "grid-cols-[1fr_170px_90px_32px]";
  return (
    <Card className="p-6 max-w-5xl">
      <h3 className="text-lg mb-1">Checklists por formação</h3>
      <p className="text-[13px] text-gray-2 mb-4">
        Ao criar uma turma, entram as tarefas de <b>preparação da turma</b>. Ao criar um encontro, entram as tarefas do <b>encontro</b>. Dias negativos = antes; positivos = depois. Formação sem modelo próprio usa o padrão. Mudanças valem para as próximas turmas e encontros.
      </p>
      <div className="flex flex-wrap items-center gap-3 mb-5">
        <Select value={productId ?? 0} onChange={(e) => setProductId(Number(e.target.value) || null)} className="!w-72">
          <option value={0}>Modelo padrão</option>
          {lookups.data?.products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </Select>
        <Tabs value={scope} onChange={setScope} items={[{ value: "turma", label: "Preparação da turma" }, { value: "encontro", label: "Cada encontro" }]} />
      </div>
      <div className={`grid ${cols} gap-2 text-[12px] font-semibold text-gray-2 mb-2`}><span>Tarefa</span><span>Etapa</span><span>Dias</span>{scope === "turma" && <span>Contar do</span>}<span /></div>
      <div className="space-y-2">
        {tpl.data?.map((t) => (
          <div key={t.id} className={`grid ${cols} gap-2 items-center`}>
            <Input defaultValue={t.text} onBlur={(e) => e.target.value !== t.text && save.mutate({ ...t, text: e.target.value })} />
            <Input defaultValue={t.area ?? ""} onBlur={(e) => save.mutate({ ...t, area: e.target.value || null })} />
            <Input type="number" defaultValue={t.offsetDays} onBlur={(e) => save.mutate({ ...t, offsetDays: Number(e.target.value) })} />
            {scope === "turma" && (
              <Select value={t.anchor} onChange={(e) => save.mutate({ ...t, anchor: e.target.value as "inicio" })}><option value="inicio">início</option><option value="fim">fim</option></Select>
            )}
            <button className="text-gray-1 hover:text-bad cursor-pointer" onClick={() => rm.mutate({ id: t.id })}>×</button>
          </div>
        ))}
        {tpl.data?.length === 0 && <Empty>Sem modelo próprio{productId ? ": usa o modelo padrão" : ""}.</Empty>}
      </div>
      <div className={`grid ${scope === "turma" ? "grid-cols-[1fr_170px_90px_110px_auto]" : "grid-cols-[1fr_170px_90px_auto]"} gap-2 mt-4 pt-4 border-t border-line`}>
        <Input placeholder="Nova tarefa" value={n.text} onChange={(e) => setN({ ...n, text: e.target.value })} />
        <Input placeholder="Etapa (ex.: 1 dia antes)" value={n.area} onChange={(e) => setN({ ...n, area: e.target.value })} />
        <Input type="number" value={n.offsetDays} onChange={(e) => setN({ ...n, offsetDays: Number(e.target.value) })} />
        {scope === "turma" && <Select value={n.anchor} onChange={(e) => setN({ ...n, anchor: e.target.value as "inicio" })}><option value="inicio">início</option><option value="fim">fim</option></Select>}
        <Button disabled={!n.text.trim()} onClick={() => save.mutate({ ...n, productId, scope, area: n.area || null, sortOrder: (tpl.data?.length ?? 0) + 1 }, { onSuccess: () => setN({ ...n, text: "" }) })}>Adicionar</Button>
      </div>
      <ErrorText error={save.error} />
    </Card>
  );
}

function Team() {
  const lookups = trpc.settings.lookups.useQuery();
  const utils = trpc.useUtils();
  const save = trpc.settings.saveUser.useMutation({ onSuccess: () => utils.settings.lookups.invalidate() });
  const [n, setN] = useState({ name: "", email: "", role: "comercial" as "comercial" | "admin" | "operacao", password: "" });
  return (
    <Card className="p-6 max-w-4xl">
      <h3 className="text-lg mb-4">Equipe</h3>
      <div className="space-y-2">
        {lookups.data?.users.map((u) => (
          <div key={u.id} className="grid grid-cols-[1fr_1fr_160px_100px] gap-3 items-center">
            <span className="text-sm font-medium">{u.name}</span>
            <span className="text-sm text-gray-2">{u.email}</span>
            <Select value={u.role} onChange={(e) => save.mutate({ ...u, role: e.target.value as "admin" })}>
              {["admin", "comercial", "operacao"].map((r) => <option key={r} value={r}>{STATUS_LABEL[r]}</option>)}
            </Select>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-blue" checked={u.active} onChange={(e) => save.mutate({ ...u, active: e.target.checked })} />ativo</label>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-[1fr_1fr_140px_150px_auto] gap-2 mt-5 pt-4 border-t border-line">
        <Input placeholder="Nome" value={n.name} onChange={(e) => setN({ ...n, name: e.target.value })} />
        <Input placeholder="E-mail" type="email" value={n.email} onChange={(e) => setN({ ...n, email: e.target.value })} />
        <Select value={n.role} onChange={(e) => setN({ ...n, role: e.target.value as "admin" })}>{["admin", "comercial", "operacao"].map((r) => <option key={r} value={r}>{STATUS_LABEL[r]}</option>)}</Select>
        <Input placeholder="Senha inicial" type="text" value={n.password} onChange={(e) => setN({ ...n, password: e.target.value })} />
        <Button disabled={!n.name || !n.email || n.password.length < 8} onClick={() => save.mutate(n, { onSuccess: () => setN({ name: "", email: "", role: "comercial", password: "" }) })}>Adicionar</Button>
      </div>
      <p className="text-[12px] text-gray-2 mt-2">Senha inicial com 8 caracteres ou mais. A pessoa troca em Configurações › Minha senha.</p>
      <ErrorText error={save.error} />
    </Card>
  );
}

function Password() {
  const [f, setF] = useState({ current: "", next: "" });
  const ch = trpc.auth.changePassword.useMutation();
  useEffect(() => { if (ch.isSuccess) setF({ current: "", next: "" }); }, [ch.isSuccess]);
  return (
    <Card className="p-6 max-w-md space-y-4">
      <Field label="Senha atual"><Input type="password" value={f.current} onChange={(e) => setF({ ...f, current: e.target.value })} /></Field>
      <Field label="Nova senha" hint="Mínimo 8 caracteres"><Input type="password" value={f.next} onChange={(e) => setF({ ...f, next: e.target.value })} /></Field>
      <ErrorText error={ch.error} />
      {ch.isSuccess && <p className="text-sm text-ok">Senha alterada.</p>}
      <Button disabled={f.next.length < 8 || !f.current} onClick={() => ch.mutate(f)}>Trocar senha</Button>
    </Card>
  );
}

