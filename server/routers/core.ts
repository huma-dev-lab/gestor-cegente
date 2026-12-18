import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { and, asc, eq, gte, isNull, lt, sql } from "drizzle-orm";
import { router, publicProcedure, protectedProcedure, adminProcedure } from "../trpc";
import { db } from "../db";
import { annualGoals, checklistTemplateItems, classes, deals, goals, pipelineStages, products, users } from "../schema";
import { checkPassword, clearSession, hashPassword, setSession } from "../auth";
import { funnelSummary, goalProgress, isStale } from "../../shared/rules";

/* ---------- Login ---------- */

export const authRouter = router({
  me: publicProcedure.query(({ ctx }) => ctx.user),
  login: publicProcedure.input(z.object({ email: z.string().trim().toLowerCase(), password: z.string() })).mutation(async ({ input, ctx }) => {
    const [u] = await db.select().from(users).where(eq(users.email, input.email));
    if (!u || !u.active || !(await checkPassword(input.password, u.passwordHash))) {
      throw new TRPCError({ code: "UNAUTHORIZED", message: "E-mail ou senha incorretos" });
    }
    await setSession(ctx.res, u.id);
    return { id: u.id, name: u.name };
  }),
  logout: publicProcedure.mutation(({ ctx }) => {
    clearSession(ctx.res);
    return { ok: true };
  }),
  changePassword: protectedProcedure.input(z.object({ current: z.string(), next: z.string().min(8) })).mutation(async ({ input, ctx }) => {
    const [u] = await db.select().from(users).where(eq(users.id, ctx.user.id));
    if (!(await checkPassword(input.current, u.passwordHash))) throw new TRPCError({ code: "BAD_REQUEST", message: "Senha atual incorreta" });
    await db.update(users).set({ passwordHash: await hashPassword(input.next) }).where(eq(users.id, ctx.user.id));
    return { ok: true };
  }),
});

/* ---------- Configurações ---------- */

export const settingsRouter = router({
  lookups: protectedProcedure.query(async () => {
    const [p, s, u] = await Promise.all([
      db.select().from(products).orderBy(asc(products.sortOrder)),
      db.select().from(pipelineStages).orderBy(asc(pipelineStages.sortOrder)),
      db.select({ id: users.id, name: users.name, role: users.role, active: users.active, email: users.email }).from(users).orderBy(asc(users.name)),
    ]);
    return { products: p, stages: s, users: u };
  }),

  saveProduct: adminProcedure
    .input(z.object({ id: z.number().optional(), name: z.string().trim().min(1), code: z.string().trim().min(1).max(20), color: z.string().regex(/^#[0-9A-Fa-f]{6}$/), defaultPrice: z.string().nullable().optional(), active: z.boolean().optional(), sortOrder: z.number().optional() }))
    .mutation(async ({ input }) => {
      const { id, ...data } = input;
      if (id) return (await db.update(products).set(data).where(eq(products.id, id)).returning())[0];
      return (await db.insert(products).values(data).returning())[0];
    }),

  saveStage: adminProcedure
    .input(z.object({ id: z.number().optional(), pipeline: z.enum(["novos", "carteira", "incompany"]), name: z.string().trim().min(1).max(80), kind: z.enum(["aberto", "ganho", "perdido"]), probability: z.number().int().min(0).max(100), sortOrder: z.number().int().min(-1) }))
    .mutation(async ({ input }) => {
      const { id, ...data } = input;
      if (id) return (await db.update(pipelineStages).set(data).where(eq(pipelineStages.id, id)).returning())[0];
      if (data.sortOrder < 0) {
        // Nova etapa entra depois da última etapa em aberto, antes de Ganho/Perdido.
        const all = await db.select().from(pipelineStages).where(eq(pipelineStages.pipeline, data.pipeline)).orderBy(asc(pipelineStages.sortOrder));
        const lastOpen = all.filter((s) => s.kind === "aberto").at(-1)?.sortOrder ?? -1;
        data.sortOrder = lastOpen + 1;
        await db
          .update(pipelineStages)
          .set({ sortOrder: sql`${pipelineStages.sortOrder} + 1` })
          .where(and(eq(pipelineStages.pipeline, data.pipeline), gte(pipelineStages.sortOrder, data.sortOrder)));
      }
      return (await db.insert(pipelineStages).values(data).returning())[0];
    }),

  removeStage: adminProcedure.input(z.object({ id: z.number() })).mutation(async ({ input }) => {
    const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(deals).where(eq(deals.stageId, input.id));
    if (n > 0) throw new TRPCError({ code: "BAD_REQUEST", message: `Há ${n} negócio(s) nesta etapa. Mova-os antes de apagar.` });
    await db.delete(pipelineStages).where(eq(pipelineStages.id, input.id));
    return { ok: true };
  }),

  checklistTemplate: protectedProcedure
    .input(z.object({ productId: z.number().nullable(), scope: z.enum(["turma", "encontro"]) }))
    .query(({ input }) =>
      db
        .select()
        .from(checklistTemplateItems)
        .where(and(input.productId ? eq(checklistTemplateItems.productId, input.productId) : isNull(checklistTemplateItems.productId), eq(checklistTemplateItems.scope, input.scope)))
        .orderBy(asc(checklistTemplateItems.sortOrder)),
    ),

  saveTemplateItem: adminProcedure
    .input(z.object({ id: z.number().optional(), productId: z.number().nullable().optional(), scope: z.enum(["turma", "encontro"]).optional(), anchor: z.enum(["inicio", "fim"]).optional(), text: z.string().trim().min(1).max(240), offsetDays: z.number().int().min(-365).max(365), area: z.string().nullable().optional(), sortOrder: z.number().int().optional() }))
    .mutation(async ({ input }) => {
      const { id, ...data } = input;
      if (id) return (await db.update(checklistTemplateItems).set(data).where(eq(checklistTemplateItems.id, id)).returning())[0];
      return (await db.insert(checklistTemplateItems).values(data).returning())[0];
    }),

  removeTemplateItem: adminProcedure.input(z.object({ id: z.number() })).mutation(async ({ input }) => {
    await db.delete(checklistTemplateItems).where(eq(checklistTemplateItems.id, input.id));
    return { ok: true };
  }),

  saveUser: adminProcedure
    .input(z.object({ id: z.number().optional(), name: z.string().trim().min(1), email: z.string().trim().toLowerCase().email(), role: z.enum(["admin", "comercial", "operacao"]), active: z.boolean().optional(), password: z.string().min(8).optional() }))
    .mutation(async ({ input }) => {
      const { id, password, ...data } = input;
      const extra = password ? { passwordHash: await hashPassword(password) } : {};
      if (id) return (await db.update(users).set({ ...data, ...extra }).where(eq(users.id, id)).returning({ id: users.id }))[0];
      if (!password) throw new TRPCError({ code: "BAD_REQUEST", message: "Defina uma senha inicial" });
      return (await db.insert(users).values({ ...data, passwordHash: extra.passwordHash! }).returning({ id: users.id }))[0];
    }),

  goals: protectedProcedure.input(z.object({ month: z.string().regex(/^\d{4}-\d{2}-01$/) })).query(({ input }) => db.select().from(goals).where(eq(goals.month, input.month))),

  annualGoals: protectedProcedure.input(z.object({ year: z.number().int() })).query(({ input }) => db.select().from(annualGoals).where(eq(annualGoals.year, input.year))),

  saveAnnualGoal: adminProcedure
    .input(z.object({ productId: z.number(), year: z.number().int().min(2020).max(2100), seats: z.number().int().min(0), superSeats: z.number().int().min(0).nullable() }))
    .mutation(async ({ input }) => {
      const { productId, year, seats, superSeats } = input;
      return (
        await db
          .insert(annualGoals)
          .values({ productId, year, seats, superSeats })
          .onConflictDoUpdate({ target: [annualGoals.productId, annualGoals.year], set: { seats, superSeats } })
          .returning()
      )[0];
    }),

  saveGoal: adminProcedure
    .input(z.object({ productId: z.number().nullable(), month: z.string().regex(/^\d{4}-\d{2}-01$/), value: z.union([z.number(), z.string()]), seats: z.number().int().min(0) }))
    .mutation(async ({ input }) => {
      const value = String(Number(input.value) || 0);
      const existing = await db
        .select()
        .from(goals)
        .where(and(eq(goals.month, input.month), input.productId ? eq(goals.productId, input.productId) : isNull(goals.productId)));
      if (existing[0]) return (await db.update(goals).set({ value, seats: input.seats }).where(eq(goals.id, existing[0].id)).returning())[0];
      return (await db.insert(goals).values({ productId: input.productId, month: input.month, value, seats: input.seats }).returning())[0];
    }),
});

/* ---------- Painel ---------- */

function monthStart(d = new Date()) {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
}

export const dashboardRouter = router({
  /**
   * Metas anuais de vagas. Conta as vagas dos negócios ganhos cuja turma começa no ano;
   * negócio sem turma conta pela data de fechamento.
   */
  annual: protectedProcedure.input(z.object({ year: z.number().int() })).query(async ({ input }) => {
    const { year } = input;
    const [gs, prods, rows] = await Promise.all([
      db.select().from(annualGoals).where(eq(annualGoals.year, year)),
      db.select().from(products).orderBy(asc(products.sortOrder)),
      db
        .select({ productId: deals.productId, seats: deals.seats, closedAt: deals.closedAt, kind: pipelineStages.kind, classStart: classes.startDate, classProduct: classes.productId })
        .from(deals)
        .innerJoin(pipelineStages, eq(pipelineStages.id, deals.stageId))
        .leftJoin(classes, eq(classes.id, deals.classId)),
    ]);
    const yearOf = (r: (typeof rows)[number]) => (r.classStart ? Number(r.classStart.slice(0, 4)) : r.closedAt ? r.closedAt.getUTCFullYear() : null);
    const items = gs
      .map((g) => {
        const p = prods.find((x) => x.id === g.productId)!;
        const mine = rows.filter((r) => (r.productId ?? r.classProduct) === g.productId);
        const sold = mine.filter((r) => r.kind === "ganho" && yearOf(r) === year).reduce((a, r) => a + r.seats, 0);
        const inPipeline = mine.filter((r) => r.kind === "aberto" && (!r.classStart || Number(r.classStart.slice(0, 4)) === year)).reduce((a, r) => a + r.seats, 0);
        return { productId: g.productId, code: p.code, name: p.name, color: p.color, sortOrder: p.sortOrder, goal: g.seats, superGoal: g.superSeats, sold, inPipeline };
      })
      .filter((i) => i.goal > 0)
      .sort((a, b) => a.sortOrder - b.sortOrder);
    const total = {
      goal: items.reduce((a, i) => a + i.goal, 0),
      superGoal: items.reduce((a, i) => a + (i.superGoal ?? i.goal), 0),
      sold: items.reduce((a, i) => a + i.sold, 0),
      inPipeline: items.reduce((a, i) => a + i.inPipeline, 0),
    };
    return { year, items, total };
  }),

  summary: protectedProcedure.input(z.object({ productId: z.number().nullable().optional(), pipeline: z.enum(["novos", "carteira", "incompany"]).nullable().optional() }).optional()).query(async ({ input }) => {
    const now = new Date();
    const start = monthStart(now);
    const next = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1));
    const monthIso = start.toISOString().slice(0, 10);

    const allDeals = await db
      .select({
        id: deals.id, title: deals.title, value: deals.value, seats: deals.seats, productId: deals.productId, closedAt: deals.closedAt, stageId: deals.stageId, pipeline: deals.pipeline,
        stageChangedAt: deals.stageChangedAt, stageName: pipelineStages.name, stageKind: pipelineStages.kind, probability: pipelineStages.probability,
        hasNextAction: sql<boolean>`exists(select 1 from activities a where a.deal_id = ${deals.id} and a.done_at is null and a.due_at is not null)`,
        overdueAction: sql<boolean>`exists(select 1 from activities a where a.deal_id = ${deals.id} and a.done_at is null and a.due_at < now())`,
      })
      .from(deals)
      .innerJoin(pipelineStages, eq(pipelineStages.id, deals.stageId))
      .where(
        and(
          input?.productId ? eq(deals.productId, input.productId) : undefined,
          input?.pipeline ? eq(deals.pipeline, input.pipeline) : undefined,
        ),
      );

    const asLike = allDeals.map((d) => ({ value: Number(d.value), stageKind: d.stageKind, probability: d.probability }));
    const funnel = funnelSummary(asLike);

    const wonThisMonth = allDeals.filter((d) => d.stageKind === "ganho" && d.closedAt && d.closedAt >= start && d.closedAt < next);
    const open = allDeals.filter((d) => d.stageKind === "aberto");

    const [prods, monthGoals, stages] = await Promise.all([
      db.select().from(products).where(eq(products.active, true)).orderBy(asc(products.sortOrder)),
      db.select().from(goals).where(eq(goals.month, monthIso)),
      db.select().from(pipelineStages).where(input?.pipeline ? eq(pipelineStages.pipeline, input.pipeline) : undefined).orderBy(asc(pipelineStages.sortOrder)),
    ]);

    const byProduct = prods.map((p) => {
      const won = wonThisMonth.filter((d) => d.productId === p.id);
      const wonValue = won.reduce((a, d) => a + Number(d.value), 0);
      const wonSeats = won.reduce((a, d) => a + d.seats, 0);
      const g = monthGoals.find((x) => x.productId === p.id);
      const target = Number(g?.value ?? 0);
      const pipeline = open.filter((d) => d.productId === p.id).reduce((a, d) => a + Number(d.value), 0);
      return { id: p.id, name: p.name, code: p.code, color: p.color, wonValue, wonSeats, target, targetSeats: g?.seats ?? 0, pipeline, ...goalProgress(wonValue, target) };
    });

    const generalGoal = monthGoals.find((g) => g.productId === null);
    const wonMonthValue = wonThisMonth.reduce((a, d) => a + Number(d.value), 0);
    const target = Number(generalGoal?.value ?? 0) || byProduct.reduce((a, p) => a + p.target, 0);

    const stageCounts = stages.map((s) => {
      const inStage = allDeals.filter((d) => d.stageId === s.id);
      return { id: s.id, name: s.name, kind: s.kind, count: inStage.length, value: inStage.reduce((a, d) => a + Number(d.value), 0) };
    });

    const split = (["novos", "carteira", "incompany"] as const).map((p) => {
      const won = wonThisMonth.filter((d) => d.pipeline === p);
      const opn = open.filter((d) => d.pipeline === p);
      return { pipeline: p, wonValue: won.reduce((a, d) => a + Number(d.value), 0), wonCount: won.length, openValue: opn.reduce((a, d) => a + Number(d.value), 0), openCount: opn.length };
    });

    return {
      month: monthIso,
      split,
      funnel,
      wonMonth: { value: wonMonthValue, count: wonThisMonth.length, seats: wonThisMonth.reduce((a, d) => a + d.seats, 0) },
      goal: { target, ...goalProgress(wonMonthValue, target) },
      byProduct,
      stages: stageCounts,
      stale: open.filter((d) => isStale(d.stageChangedAt, now)).map((d) => ({ id: d.id, title: d.title, stageName: d.stageName, since: d.stageChangedAt, value: Number(d.value) })),
      withoutNextAction: open.filter((d) => !d.hasNextAction).map((d) => ({ id: d.id, title: d.title, stageName: d.stageName, value: Number(d.value) })),
      overdue: open.filter((d) => d.overdueAction).length,
    };
  }),

  /** Ganhos por mês nos últimos 6 meses, para o gráfico do painel. */
  trend: protectedProcedure.query(async () => {
    const start = monthStart();
    start.setUTCMonth(start.getUTCMonth() - 5);
    const rows = await db
      .select({ month: sql<string>`to_char(date_trunc('month', ${deals.closedAt}), 'YYYY-MM')`, value: sql<string>`sum(${deals.value})`, count: sql<number>`count(*)::int` })
      .from(deals)
      .innerJoin(pipelineStages, eq(pipelineStages.id, deals.stageId))
      .where(and(eq(pipelineStages.kind, "ganho"), gte(deals.closedAt, start), lt(deals.closedAt, new Date(Date.now() + 86_400_000))))
      .groupBy(sql`1`)
      .orderBy(sql`1`);
    return rows.map((r) => ({ month: r.month, value: Number(r.value), count: r.count }));
  }),
});
