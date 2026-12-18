import { useState } from "react";
import { Link } from "react-router-dom";
import { trpc } from "../lib/trpc";
import { brl, dateBR, daysSince, dayMonth, relDue } from "../lib/format";
import { Card, cx, Dot, Empty, PageHeader, Pill, Progress, Stat, Tabs } from "../components/ui";
import { PIPELINE_LABEL, type Pipeline } from "@shared/rules";

export default function DashboardPage() {
  const [productId, setProductId] = useState<number | null>(null);
  const [pipeline, setPipeline] = useState<Pipeline | null>(null);
  const lookups = trpc.settings.lookups.useQuery();
  const sum = trpc.dashboard.summary.useQuery({ productId, pipeline });
  const trend = trpc.dashboard.trend.useQuery();
  const agenda = trpc.activities.agenda.useQuery({ mine: true });
  const checklist = trpc.sessions.pending.useQuery({ untilDays: 7 });
  const classes = trpc.classes.list.useQuery();
  const me = trpc.auth.me.useQuery();
  const annual = trpc.dashboard.annual.useQuery({ year: GOAL_YEAR });

  const s = sum.data;
  const monthName = s ? new Date(s.month + "T12:00:00").toLocaleDateString("pt-BR", { month: "long" }) : "";
  const upcoming = (classes.data ?? []).filter((c) => c.nextSession).sort((a, b) => a.nextSession!.localeCompare(b.nextSession!)).slice(0, 4);
  const maxTrend = Math.max(1, ...(trend.data ?? []).map((t) => t.value));

  return (
    <>
      <PageHeader
        title={`Olá, ${me.data?.name.split(" ")[0] ?? ""}`}
        subtitle={`Resultado de ${monthName} e o que precisa de atenção hoje.`}
        actions={
          <Tabs
            value={productId}
            onChange={setProductId}
            items={[{ value: null, label: "Geral" }, ...(lookups.data?.products.filter((p) => p.active).map((p) => ({ value: p.id as number | null, label: p.code })) ?? [])]}
          />
        }
      />

      {s && (
        <>
          <div className="grid grid-cols-3 gap-4 mb-4">
            {s.split.map((sp) => (
              <button
                key={sp.pipeline}
                onClick={() => setPipeline(pipeline === sp.pipeline ? null : sp.pipeline)}
                className={cx("text-left rounded-[20px] border p-5 transition cursor-pointer", pipeline === sp.pipeline ? "bg-ink text-white border-ink" : "bg-white border-line/70 hover:border-ink/20")}
              >
                <div className={cx("text-[12px] font-semibold mb-2", pipeline === sp.pipeline ? "text-white/60" : "text-gray-2")}>Funil · {PIPELINE_LABEL[sp.pipeline]}</div>
                <div className="display text-[22px] leading-none">{brl(sp.wonValue)} <span className={cx("text-sm font-normal", pipeline === sp.pipeline ? "text-white/60" : "text-gray-1")}>ganho no mês</span></div>
                <div className={cx("text-[12px] mt-2", pipeline === sp.pipeline ? "text-white/70" : "text-gray-2")}>{sp.openCount} em aberto · {brl(sp.openValue)}</div>
              </button>
            ))}
          </div>
          {pipeline && <p className="text-[13px] text-gray-2 -mt-2 mb-4">Mostrando só o funil {PIPELINE_LABEL[pipeline]}. Clique de novo no cartão para ver tudo.</p>}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
            <Stat accent label={`Vendido em ${monthName}`} value={brl(s.wonMonth.value)} sub={s.goal.target ? `${s.goal.pct}% da meta · faltam ${brl(s.goal.missing)}` : `${s.wonMonth.count} negócios · ${s.wonMonth.seats} vagas`} />
            <Stat label="Em negociação" value={brl(s.funnel.open)} sub={`${s.funnel.openCount} negócios abertos`} />
            <Stat label="Previsão ponderada" value={brl(s.funnel.weighted)} sub="valor × chance da etapa" />
            <Stat label="Conversão" value={`${s.funnel.conversion}%`} sub={`${s.funnel.wonCount} ganhos · ${s.funnel.lostCount} perdidos`} />
          </div>

          {annual.data && annual.data.items.length > 0 && <AnnualGoals data={annual.data} productId={productId} />}

          <div className="grid lg:grid-cols-3 gap-4 mb-4">
            <Card className="p-6 lg:col-span-2">
              <div className="flex items-center justify-between mb-5">
                <h3 className="text-lg">Meta do mês por formação</h3>
                <Link to="/configuracoes?aba=metas" className="text-[13px] text-blue">Definir metas</Link>
              </div>
              <div className="space-y-4">
                {s.byProduct.filter((p) => !productId || p.id === productId).map((p) => (
                  <div key={p.id}>
                    <div className="flex items-baseline justify-between text-sm mb-1.5">
                      <span className="flex items-center gap-2 font-display font-medium"><Dot color={p.color} />{p.name}</span>
                      <span className="text-gray-2">
                        <b className="text-ink font-semibold">{brl(p.wonValue)}</b>
                        {p.target ? <> de {brl(p.target)}</> : <span className="text-gray-1"> · sem meta</span>}
                        {p.pipeline > 0 && <span className="text-gray-1"> · {brl(p.pipeline)} no funil</span>}
                      </span>
                    </div>
                    <Progress pct={p.target ? p.pct : 0} color={p.color} />
                  </div>
                ))}
              </div>
            </Card>

            <Card className="p-6">
              <h3 className="text-lg mb-5">Vendas nos últimos meses</h3>
              <div className="flex items-end gap-3 h-40">
                {(trend.data ?? []).map((t) => (
                  <div key={t.month} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                    <span className="text-[11px] text-gray-2">{brl(t.value).replace("R$", "").trim()}</span>
                    <div className="w-full rounded-t-lg bg-blue" style={{ height: `${(t.value / maxTrend) * 100}%`, minHeight: 4 }} />
                    <span className="text-[11px] text-gray-1">{new Date(t.month + "-15").toLocaleDateString("pt-BR", { month: "short" }).replace(".", "")}</span>
                  </div>
                ))}
                {trend.data?.length === 0 && <Empty>Nenhuma venda fechada ainda.</Empty>}
              </div>
            </Card>
          </div>

          <div className="grid lg:grid-cols-3 gap-4">
            <Card className="p-6">
              <h3 className="text-lg mb-1">Precisa de atenção</h3>
              <p className="text-[13px] text-gray-2 mb-4">Negócios sem próxima ação ou parados há mais de 14 dias.</p>
              <div className="space-y-2">
                {s.withoutNextAction.slice(0, 5).map((d) => (
                  <Link key={"n" + d.id} to={`/crm?negocio=${d.id}`} className="flex items-center justify-between gap-2 rounded-xl bg-paper px-3 py-2.5 hover:bg-black/5">
                    <span className="text-sm truncate">{d.title}</span>
                    <Pill color="#D8453B">sem próxima ação</Pill>
                  </Link>
                ))}
                {s.stale.slice(0, 5).map((d) => (
                  <Link key={"s" + d.id} to={`/crm?negocio=${d.id}`} className="flex items-center justify-between gap-2 rounded-xl bg-paper px-3 py-2.5 hover:bg-black/5">
                    <span className="text-sm truncate">{d.title}</span>
                    <Pill color="#E39A1B">parado {daysSince(d.since)}d</Pill>
                  </Link>
                ))}
                {s.withoutNextAction.length + s.stale.length === 0 && <Empty>Tudo andando.</Empty>}
              </div>
            </Card>

            <Card className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg">Minhas tarefas</h3>
                <Link to="/tarefas" className="text-[13px] text-blue">Ver todas</Link>
              </div>
              <div className="space-y-2">
                {(agenda.data ?? []).slice(0, 6).map((a) => {
                  const late = a.dueAt && new Date(a.dueAt) < new Date(new Date().toDateString());
                  return (
                    <Link key={a.id} to={a.dealId ? `/crm?negocio=${a.dealId}` : "/tarefas"} className="block rounded-xl bg-paper px-3 py-2.5 hover:bg-black/5">
                      <div className="text-sm">{a.text}</div>
                      <div className="text-[12px] text-gray-2 flex gap-2 mt-0.5">
                        <span className={late ? "text-bad font-semibold" : ""}>{relDue(a.dueAt)}</span>
                        {a.companyName && <span>· {a.companyName}</span>}
                      </div>
                    </Link>
                  );
                })}
                {agenda.data?.length === 0 && <Empty>Nenhuma tarefa aberta.</Empty>}
              </div>
            </Card>

            <Card className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg">Próximos encontros</h3>
                <Link to="/checklist" className="text-[13px] text-blue">Checklist</Link>
              </div>
              <div className="space-y-2">
                {upcoming.map((c) => (
                  <Link key={c.id} to={`/turmas/${c.id}`} className="flex items-center gap-3 rounded-xl bg-paper px-3 py-2.5 hover:bg-black/5">
                    <div className="w-12 text-center">
                      <div className="display text-lg leading-none">{dateBR(c.nextSession, { day: "2-digit" })}</div>
                      <div className="text-[11px] text-gray-2">{dateBR(c.nextSession, { month: "short" }).replace(".", "")}</div>
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm truncate flex items-center gap-2"><Dot color={c.productColor} />{c.name}</div>
                      <div className="text-[12px] text-gray-2">{c.enrolled} alunos</div>
                    </div>
                  </Link>
                ))}
                {upcoming.length === 0 && <Empty>Nenhum encontro agendado.</Empty>}
              </div>
              {(checklist.data?.length ?? 0) > 0 && (
                <div className="mt-4 rounded-xl border border-warn/40 bg-warn/10 px-3 py-2.5 text-[13px]">
                  <b>{checklist.data!.length}</b> tarefa(s) de checklist vencem até {dayMonth(new Date(Date.now() + 7 * 86_400_000))}.
                </div>
              )}
            </Card>
          </div>
        </>
      )}
    </>
  );
}

const GOAL_YEAR = Math.max(new Date().getFullYear(), 2027);

type Annual = { year: number; items: { productId: number; code: string; name: string; color: string; goal: number; superGoal: number | null; sold: number; inPipeline: number }[]; total: { goal: number; superGoal: number; sold: number; inPipeline: number } };

function GoalBar({ sold, goal, superGoal, color }: { sold: number; goal: number; superGoal: number | null; color: string }) {
  const scale = Math.max(superGoal ?? goal, sold, 1);
  return (
    <div className="relative h-2.5 rounded-full bg-paper">
      <div className="absolute inset-y-0 left-0 rounded-full transition-all" style={{ width: `${Math.min(100, (sold / scale) * 100)}%`, background: color }} />
      {superGoal && superGoal > goal && <div className="absolute -top-1 -bottom-1 w-[2px] bg-ink/70 rounded" style={{ left: `${(goal / scale) * 100}%` }} title={`Meta: ${goal} vagas`} />}
    </div>
  );
}

function goalStatus(sold: number, goal: number, superGoal: number | null) {
  if (superGoal && sold >= superGoal) return <Pill color="#3B5BFF">super meta batida</Pill>;
  if (sold >= goal) return <Pill color="#1E8C6B">meta batida</Pill>;
  return null;
}

function AnnualGoals({ data, productId }: { data: Annual; productId: number | null }) {
  const items = data.items.filter((i) => !productId || i.productId === productId);
  const t = data.total;
  const pct = t.goal ? Math.round((t.sold / t.goal) * 100) : 0;
  return (
    <Card className="p-6 mb-4">
      <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
        <div>
          <h3 className="text-lg">Metas {data.year} · vagas por formação</h3>
          <p className="text-[13px] text-gray-2">Vagas vendidas em turmas de {data.year}. O traço marca a meta; o fim da barra, a super meta.</p>
        </div>
        <div className="flex items-center gap-5">
          <div className="text-right">
            <div className="display text-[26px] leading-none">{t.sold}<span className="text-gray-1 text-base font-normal"> / {t.goal}</span></div>
            <div className="text-[12px] text-gray-2 mt-1">{pct}% da meta total · super meta {t.superGoal}</div>
          </div>
          <Link to="/configuracoes?aba=metas" className="text-[13px] text-blue">Editar metas</Link>
        </div>
      </div>
      <div className="grid md:grid-cols-2 gap-x-10 gap-y-5">
        {items.map((i) => {
          const missing = Math.max(0, i.goal - i.sold);
          return (
            <div key={i.productId}>
              <div className="flex items-baseline justify-between gap-2 text-sm mb-2">
                <span className="flex items-center gap-2 font-display font-medium min-w-0"><Dot color={i.color} /><span className="truncate">{i.name}</span></span>
                <span className="text-gray-2 whitespace-nowrap">
                  <b className="text-ink font-semibold">{i.sold}</b> de {i.goal} vagas{i.superGoal ? <> · super {i.superGoal}</> : null}
                </span>
              </div>
              <GoalBar sold={i.sold} goal={i.goal} superGoal={i.superGoal} color={i.color} />
              <div className="flex items-center justify-between text-[12px] text-gray-2 mt-1.5">
                <span>{missing ? `faltam ${missing} para a meta` : i.superGoal && i.sold < i.superGoal ? `faltam ${i.superGoal - i.sold} para a super meta` : ""}{i.inPipeline > 0 && <span className="text-gray-1"> · {i.inPipeline} em negociação</span>}</span>
                {goalStatus(i.sold, i.goal, i.superGoal)}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
