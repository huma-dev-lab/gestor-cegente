import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { and, asc, desc, eq, ilike, isNull, or, sql, type SQL } from "drizzle-orm";
import { router, protectedProcedure } from "../trpc";
import { productColor } from "../productColor";
import { db } from "../db";
import { activities, classes, companies, contacts, deals, enrollments, pipelineStages, products, users } from "../schema";
import { crossSellSuggestions, recompraDueDate } from "../../shared/rules";

const money = z.union([z.number(), z.string()]).transform((v) => String(Number(v) || 0));
const optId = z.number().int().positive().nullable().optional();
const optStr = z.string().trim().max(2000).nullable().optional();
const pipelineZ = z.enum(["novos", "carteira", "incompany"]);

/* ---------- Empresas ---------- */

const companyInput = z.object({
  name: z.string().trim().min(1).max(180),
  cnpj: optStr,
  city: optStr,
  segment: optStr,
  size: optStr,
  website: optStr,
  notes: optStr,
  ownerId: optId,
});

export const companiesRouter = router({
  list: protectedProcedure
    .input(z.object({ q: z.string().optional(), sort: z.enum(["ltv", "nome", "recente"]).optional(), onlyClients: z.boolean().optional() }).optional())
    .query(async ({ input }) => {
      const q = input?.q?.trim();
      const won = sql`(select coalesce(sum(d.value),0) from deals d join pipeline_stages s on s.id = d.stage_id where d.company_id = ${companies.id} and s.kind = 'ganho')`;
      const last = sql`(select max(d.closed_at) from deals d join pipeline_stages s on s.id = d.stage_id where d.company_id = ${companies.id} and s.kind = 'ganho')`;
      const conds: (SQL | undefined)[] = [];
      if (q) conds.push(or(ilike(companies.name, `%${q}%`), ilike(companies.cnpj, `%${q}%`), ilike(companies.notes, `%${q}%`)));
      if (input?.onlyClients) conds.push(sql`${won} > 0`);
      const sort = input?.sort ?? "ltv";
      const rows = await db
        .select({
          id: companies.id,
          name: companies.name,
          city: companies.city,
          segment: companies.segment,
          ownerName: users.name,
          openDeals: sql<number>`(select count(*)::int from deals d join pipeline_stages s on s.id = d.stage_id where d.company_id = ${companies.id} and s.kind = 'aberto')`,
          wonValue: sql<string>`${won}`,
          purchases: sql<number>`(select count(*)::int from deals d join pipeline_stages s on s.id = d.stage_id where d.company_id = ${companies.id} and s.kind = 'ganho')`,
          lastPurchase: sql<string | null>`${last}`,
          products: sql<string | null>`(select string_agg(distinct p.code || case when p.active then '' else '!' end, ' ') from deals d join pipeline_stages s on s.id = d.stage_id join products p on p.id = d.product_id where d.company_id = ${companies.id} and s.kind = 'ganho')`,
          students: sql<number>`(select count(distinct e.contact_id)::int from enrollments e where e.company_id = ${companies.id})`,
        })
        .from(companies)
        .leftJoin(users, eq(users.id, companies.ownerId))
        .where(conds.length ? and(...conds) : undefined)
        .orderBy(...(sort === "nome" ? [asc(companies.name)] : sort === "recente" ? [sql`${last} desc nulls last`, asc(companies.name)] : [sql`${won} desc`, asc(companies.name)]))
        .limit(2000);
      return rows;
    }),

  get: protectedProcedure.input(z.object({ id: z.number() })).query(async ({ input }) => {
    const [company] = await db.select().from(companies).where(eq(companies.id, input.id));
    if (!company) throw new TRPCError({ code: "NOT_FOUND" });
    const [people, companyDeals, studentRows, allProducts] = await Promise.all([
      db.select().from(contacts).where(eq(contacts.companyId, input.id)).orderBy(asc(contacts.name)),
      db
        .select({
          id: deals.id, title: deals.title, value: deals.value, seats: deals.seats, type: deals.type,
          stageName: pipelineStages.name, stageKind: pipelineStages.kind, productId: deals.productId,
          productName: products.name, productColor: productColor(), closedAt: deals.closedAt, createdAt: deals.createdAt,
        })
        .from(deals)
        .innerJoin(pipelineStages, eq(pipelineStages.id, deals.stageId))
        .leftJoin(products, eq(products.id, deals.productId))
        .where(eq(deals.companyId, input.id))
        .orderBy(desc(deals.createdAt)),
      db
        .select({ id: enrollments.id, status: enrollments.status, contactName: contacts.name, className: classes.name, classId: classes.id, productName: products.name })
        .from(enrollments)
        .innerJoin(contacts, eq(contacts.id, enrollments.contactId))
        .innerJoin(classes, eq(classes.id, enrollments.classId))
        .innerJoin(products, eq(products.id, classes.productId))
        .where(eq(enrollments.companyId, input.id)),
      db.select().from(products),
    ]);
    const boughtIds = companyDeals.filter((d) => d.stageKind === "ganho" && d.productId).map((d) => d.productId!);
    const openIds = new Set(companyDeals.filter((d) => d.stageKind === "aberto" && d.productId).map((d) => d.productId!));
    const suggestions = crossSellSuggestions(boughtIds, allProducts)
      .filter((id) => !openIds.has(id))
      .map((id) => allProducts.find((p) => p.id === id)!)
      .slice(0, 3);
    return { company, contacts: people, deals: companyDeals, students: studentRows, suggestions, isClient: boughtIds.length > 0 };
  }),

  create: protectedProcedure.input(companyInput).mutation(async ({ input, ctx }) => {
    const [row] = await db.insert(companies).values({ ...input, ownerId: input.ownerId ?? ctx.user.id }).returning();
    return row;
  }),

  update: protectedProcedure.input(companyInput.partial().extend({ id: z.number() })).mutation(async ({ input }) => {
    const { id, ...data } = input;
    const [row] = await db.update(companies).set(data).where(eq(companies.id, id)).returning();
    return row;
  }),
});

/* ---------- Contatos ---------- */

const contactInput = z.object({
  name: z.string().trim().min(1).max(180),
  email: z.string().trim().email().max(180).nullable().optional().or(z.literal("").transform(() => null)),
  phone: optStr,
  jobTitle: optStr,
  companyId: optId,
  notes: optStr,
});

export const contactsRouter = router({
  list: protectedProcedure.input(z.object({ q: z.string().optional(), companyId: z.number().optional() }).optional()).query(async ({ input }) => {
    const q = input?.q?.trim();
    const conds = [];
    if (q) conds.push(or(ilike(contacts.name, `%${q}%`), ilike(contacts.email, `%${q}%`), ilike(contacts.phone, `%${q}%`), ilike(contacts.cpf, `%${q}%`)));
    if (input?.companyId) conds.push(eq(contacts.companyId, input.companyId));
    return db
      .select({
        id: contacts.id, name: contacts.name, email: contacts.email, phone: contacts.phone, jobTitle: contacts.jobTitle, companyId: contacts.companyId, companyName: companies.name,
        courses: sql<number>`(select count(*)::int from enrollments e where e.contact_id = ${contacts.id})`,
        pfValue: sql<string>`(select coalesce(sum(d.value),0) from deals d join pipeline_stages s on s.id = d.stage_id where d.contact_id = ${contacts.id} and d.company_id is null and s.kind = 'ganho')`,
      })
      .from(contacts)
      .leftJoin(companies, eq(companies.id, contacts.companyId))
      .where(conds.length ? and(...conds) : undefined)
      .orderBy(asc(contacts.name))
      .limit(2000);
  }),
  get: protectedProcedure.input(z.object({ id: z.number() })).query(async ({ input }) => {
    const [person] = await db.select().from(contacts).where(eq(contacts.id, input.id));
    if (!person) throw new TRPCError({ code: "NOT_FOUND" });
    const [company] = person.companyId ? await db.select({ id: companies.id, name: companies.name }).from(companies).where(eq(companies.id, person.companyId)) : [null];
    const [courses, purchases] = await Promise.all([
      db
        .select({ id: enrollments.id, status: enrollments.status, classId: classes.id, className: classes.name, productName: products.name, productColor: productColor(), companyName: companies.name, createdAt: enrollments.createdAt })
        .from(enrollments)
        .innerJoin(classes, eq(classes.id, enrollments.classId))
        .innerJoin(products, eq(products.id, classes.productId))
        .leftJoin(companies, eq(companies.id, enrollments.companyId))
        .where(eq(enrollments.contactId, input.id))
        .orderBy(desc(enrollments.createdAt)),
      db
        .select({ id: deals.id, title: deals.title, value: deals.value, seats: deals.seats, closedAt: deals.closedAt, stageName: pipelineStages.name, stageKind: pipelineStages.kind, productColor: productColor() })
        .from(deals)
        .innerJoin(pipelineStages, eq(pipelineStages.id, deals.stageId))
        .leftJoin(products, eq(products.id, deals.productId))
        .where(and(eq(deals.contactId, input.id), isNull(deals.companyId)))
        .orderBy(desc(deals.closedAt)),
    ]);
    return { person, company, courses, purchases };
  }),
  create: protectedProcedure.input(contactInput).mutation(async ({ input }) => {
    const [row] = await db.insert(contacts).values(input).returning();
    return row;
  }),
  update: protectedProcedure.input(contactInput.partial().extend({ id: z.number() })).mutation(async ({ input }) => {
    const { id, ...data } = input;
    const [row] = await db.update(contacts).set(data).where(eq(contacts.id, id)).returning();
    return row;
  }),
});

/* ---------- Negócios ---------- */

const dealInput = z.object({
  title: z.string().trim().min(1).max(200),
  pipeline: pipelineZ.optional(),
  companyId: optId,
  contactId: optId,
  productId: optId,
  stageId: z.number().int().positive().optional(),
  ownerId: optId,
  type: z.enum(["novo", "renovacao", "upsell", "cross"]).optional(),
  value: money.optional(),
  seats: z.number().int().min(0).max(10000).optional(),
  source: optStr,
  expectedClose: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  notes: optStr,
  classId: optId,
  /** Próxima ação obrigatória ao criar: o que fazer e quando. */
  nextAction: z.object({ text: z.string().trim().min(1).max(500), dueAt: z.coerce.date() }).optional(),
});

async function stageById(id: number) {
  const [s] = await db.select().from(pipelineStages).where(eq(pipelineStages.id, id));
  if (!s) throw new TRPCError({ code: "BAD_REQUEST", message: "Etapa inválida" });
  return s;
}

async function isClient(companyId: number) {
  const [r] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(deals)
    .innerJoin(pipelineStages, eq(pipelineStages.id, deals.stageId))
    .where(and(eq(deals.companyId, companyId), eq(pipelineStages.kind, "ganho")));
  return r.n > 0;
}

/**
 * Venda ganha abre a próxima conversa na carteira, se a empresa ainda não tiver
 * uma oportunidade de recompra em aberto. A data vem do fim da turma (ou +60 dias).
 */
async function openRecompra(won: typeof deals.$inferSelect, userId: number) {
  if (!won.companyId) return null;
  const existing = await db
    .select({ id: deals.id })
    .from(deals)
    .innerJoin(pipelineStages, eq(pipelineStages.id, deals.stageId))
    .where(and(eq(deals.companyId, won.companyId), eq(deals.pipeline, "carteira"), eq(pipelineStages.kind, "aberto")));
  if (existing.length) return null;
  const [first] = await db
    .select()
    .from(pipelineStages)
    .where(and(eq(pipelineStages.pipeline, "carteira"), eq(pipelineStages.kind, "aberto")))
    .orderBy(asc(pipelineStages.sortOrder))
    .limit(1);
  if (!first) return null;
  const [company] = await db.select({ name: companies.name }).from(companies).where(eq(companies.id, won.companyId));
  let classEnd: string | null = null;
  if (won.classId) {
    const [c] = await db.select({ endDate: classes.endDate }).from(classes).where(eq(classes.id, won.classId));
    classEnd = c?.endDate ?? null;
  }
  const due = recompraDueDate(new Date(), classEnd);
  const [row] = await db
    .insert(deals)
    .values({
      title: `${company?.name ?? "Cliente"} · recompra`,
      pipeline: "carteira",
      companyId: won.companyId,
      contactId: won.contactId,
      stageId: first.id,
      ownerId: won.ownerId ?? userId,
      type: "renovacao",
      value: "0",
      seats: 0,
    })
    .returning();
  await db.insert(activities).values({
    type: "tarefa",
    text: "Conversar sobre a próxima formação (recompra)",
    dueAt: due,
    dealId: row.id,
    companyId: row.companyId,
    ownerId: row.ownerId,
  });
  return row;
}

export const dealsRouter = router({
  board: protectedProcedure
    .input(z.object({ pipeline: pipelineZ.default("novos"), productId: z.number().nullable().optional(), ownerId: z.number().nullable().optional(), q: z.string().optional() }).optional())
    .query(async ({ input }) => {
      const pipeline = input?.pipeline ?? "novos";
      const conds: (SQL | undefined)[] = [eq(deals.pipeline, pipeline)];
      if (input?.productId) conds.push(eq(deals.productId, input.productId));
      if (input?.ownerId) conds.push(eq(deals.ownerId, input.ownerId));
      if (input?.q?.trim()) conds.push(or(ilike(deals.title, `%${input.q.trim()}%`), ilike(companies.name, `%${input.q.trim()}%`)));
      const [stages, rows] = await Promise.all([
        db.select().from(pipelineStages).where(eq(pipelineStages.pipeline, pipeline)).orderBy(asc(pipelineStages.sortOrder)),
        db
          .select({
            id: deals.id, title: deals.title, value: deals.value, seats: deals.seats, type: deals.type, stageId: deals.stageId,
            expectedClose: deals.expectedClose, stageChangedAt: deals.stageChangedAt, closedAt: deals.closedAt,
            companyId: deals.companyId, companyName: companies.name, contactName: contacts.name,
            productId: deals.productId, productCode: products.code, productColor: productColor(), productActive: products.active,
            ownerName: users.name,
            nextActionText: sql<string | null>`(select a.text from activities a where a.deal_id = ${deals.id} and a.done_at is null and a.due_at is not null order by a.due_at asc limit 1)`,
            nextActionDue: sql<string | null>`(select a.due_at from activities a where a.deal_id = ${deals.id} and a.done_at is null and a.due_at is not null order by a.due_at asc limit 1)`,
          })
          .from(deals)
          .leftJoin(companies, eq(companies.id, deals.companyId))
          .leftJoin(contacts, eq(contacts.id, deals.contactId))
          .leftJoin(products, eq(products.id, deals.productId))
          .leftJoin(users, eq(users.id, deals.ownerId))
          .where(and(...conds))
          .orderBy(desc(deals.updatedAt)),
      ]);
      return { stages, deals: rows };
    }),

  get: protectedProcedure.input(z.object({ id: z.number() })).query(async ({ input }) => {
    const [deal] = await db.select().from(deals).where(eq(deals.id, input.id));
    if (!deal) throw new TRPCError({ code: "NOT_FOUND" });
    const history = await db
      .select({ id: activities.id, type: activities.type, text: activities.text, dueAt: activities.dueAt, doneAt: activities.doneAt, createdAt: activities.createdAt, ownerName: users.name })
      .from(activities)
      .leftJoin(users, eq(users.id, activities.ownerId))
      .where(eq(activities.dealId, input.id))
      .orderBy(desc(activities.createdAt));
    return { deal, activities: history };
  }),

  create: protectedProcedure.input(dealInput).mutation(async ({ input, ctx }) => {
    const { nextAction, ...data } = input;
    // Sem funil informado: quem já comprou vai para a carteira, o resto é novo cliente.
    if (!data.pipeline) {
      const [inc] = data.productId ? await db.select({ code: products.code }).from(products).where(eq(products.id, data.productId)) : [];
      data.pipeline = inc?.code === "INC" ? "incompany" : data.companyId && (await isClient(data.companyId)) ? "carteira" : "novos";
    }
    if (!data.type && data.companyId && (await isClient(data.companyId))) data.type = "renovacao";
    let stageId = data.stageId;
    if (stageId) {
      const s = await stageById(stageId);
      if (s.pipeline !== data.pipeline) throw new TRPCError({ code: "BAD_REQUEST", message: "Etapa de outro funil" });
    } else {
      const [first] = await db
        .select()
        .from(pipelineStages)
        .where(and(eq(pipelineStages.kind, "aberto"), eq(pipelineStages.pipeline, data.pipeline)))
        .orderBy(asc(pipelineStages.sortOrder))
        .limit(1);
      if (!first) throw new TRPCError({ code: "BAD_REQUEST", message: "Funil sem etapas" });
      stageId = first.id;
    }
    if (!data.value && data.productId) {
      const [p] = await db.select().from(products).where(eq(products.id, data.productId));
      if (p?.defaultPrice) data.value = String(Number(p.defaultPrice) * (data.seats ?? 1));
    }
    const [row] = await db.insert(deals).values({ ...data, stageId, ownerId: data.ownerId ?? ctx.user.id }).returning();
    if (nextAction) {
      await db.insert(activities).values({ type: "tarefa", text: nextAction.text, dueAt: nextAction.dueAt, dealId: row.id, companyId: row.companyId, ownerId: row.ownerId });
    }
    return row;
  }),

  update: protectedProcedure.input(dealInput.omit({ nextAction: true, stageId: true }).partial().extend({ id: z.number() })).mutation(async ({ input }) => {
    const { id, ...data } = input;
    const [row] = await db.update(deals).set(data).where(eq(deals.id, id)).returning();
    return row;
  }),

  move: protectedProcedure
    .input(z.object({ id: z.number(), stageId: z.number(), lostReason: z.string().trim().max(1000).optional() }))
    .mutation(async ({ input, ctx }) => {
      const [current] = await db.select().from(deals).where(eq(deals.id, input.id));
      if (!current) throw new TRPCError({ code: "NOT_FOUND" });
      if (current.stageId === input.stageId) return { ...current, recompraId: null as number | null };
      const [from, to] = await Promise.all([stageById(current.stageId), stageById(input.stageId)]);
      if (to.pipeline !== current.pipeline) throw new TRPCError({ code: "BAD_REQUEST", message: "Etapa de outro funil" });
      if (to.kind === "perdido" && !input.lostReason) throw new TRPCError({ code: "BAD_REQUEST", message: "Informe o motivo da perda" });
      const [row] = await db
        .update(deals)
        .set({
          stageId: to.id,
          stageChangedAt: new Date(),
          closedAt: to.kind === "aberto" ? null : new Date(),
          lostReason: to.kind === "perdido" ? input.lostReason : null,
        })
        .where(eq(deals.id, input.id))
        .returning();
      await db.insert(activities).values({
        type: "etapa",
        text: `${from.name} → ${to.name}${input.lostReason ? `: ${input.lostReason}` : ""}`,
        dealId: row.id,
        companyId: row.companyId,
        ownerId: ctx.user.id,
        doneAt: new Date(),
      });
      // Negócio fechado não deixa tarefa pendurada na agenda.
      if (to.kind !== "aberto") {
        await db.update(activities).set({ doneAt: new Date() }).where(and(eq(activities.dealId, row.id), isNull(activities.doneAt)));
      }
      const recompra = to.kind === "ganho" && from.kind !== "ganho" ? await openRecompra(row, ctx.user.id) : null;
      return { ...row, recompraId: recompra?.id ?? null };
    }),

  remove: protectedProcedure.input(z.object({ id: z.number() })).mutation(async ({ input }) => {
    await db.delete(deals).where(eq(deals.id, input.id));
    return { ok: true };
  }),
});

/* ---------- Atividades / tarefas ---------- */

export const activitiesRouter = router({
  create: protectedProcedure
    .input(
      z.object({
        type: z.enum(["nota", "ligacao", "email", "whatsapp", "reuniao", "tarefa"]),
        text: z.string().trim().min(1).max(4000),
        dealId: optId,
        companyId: optId,
        contactId: optId,
        dueAt: z.coerce.date().nullable().optional(),
        ownerId: optId,
      }),
    )
    .mutation(async ({ input, ctx }) => {
      let companyId = input.companyId ?? null;
      if (input.dealId && !companyId) {
        const [d] = await db.select({ companyId: deals.companyId }).from(deals).where(eq(deals.id, input.dealId));
        companyId = d?.companyId ?? null;
      }
      const isTask = !!input.dueAt;
      const [row] = await db
        .insert(activities)
        .values({ ...input, companyId, ownerId: input.ownerId ?? ctx.user.id, doneAt: isTask ? null : new Date() })
        .returning();
      if (input.dealId) await db.update(deals).set({ updatedAt: new Date() }).where(eq(deals.id, input.dealId));
      return row;
    }),

  toggle: protectedProcedure.input(z.object({ id: z.number(), done: z.boolean() })).mutation(async ({ input }) => {
    const [row] = await db.update(activities).set({ doneAt: input.done ? new Date() : null }).where(eq(activities.id, input.id)).returning();
    return row;
  }),

  /** Tarefas em aberto (minhas ou de todos), atrasadas primeiro. */
  agenda: protectedProcedure.input(z.object({ mine: z.boolean().default(true) }).optional()).query(async ({ input, ctx }) => {
    const conds = [isNull(activities.doneAt), sql`${activities.dueAt} is not null`];
    if (input?.mine ?? true) conds.push(eq(activities.ownerId, ctx.user.id));
    return db
      .select({
        id: activities.id, type: activities.type, text: activities.text, dueAt: activities.dueAt,
        dealId: activities.dealId, dealTitle: deals.title, companyName: companies.name, ownerName: users.name,
      })
      .from(activities)
      .leftJoin(deals, eq(deals.id, activities.dealId))
      .leftJoin(companies, eq(companies.id, activities.companyId))
      .leftJoin(users, eq(users.id, activities.ownerId))
      .where(and(...conds))
      .orderBy(asc(activities.dueAt))
      .limit(200);
  }),
});

