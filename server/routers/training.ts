import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { router, protectedProcedure } from "../trpc";
import { productColor } from "../productColor";
import { db } from "../db";
import {
  attendance,
  checklistItems,
  classes,
  companies,
  contacts,
  deals,
  enrollments,
  pipelineStages,
  products,
  sessions,
  users,
} from "../schema";
import { attendanceRate, certificateEligible } from "../../shared/rules";
import { applyClassTemplate, applySessionTemplate } from "../checklist";

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const optStr = z.string().trim().max(2000).nullable().optional();

const classInput = z.object({
  productId: z.number().int().positive(),
  name: z.string().trim().min(1).max(160),
  city: optStr,
  startDate: isoDate.nullable().optional(),
  endDate: isoDate.nullable().optional(),
  capacity: z.number().int().min(1).max(5000).optional(),
  status: z.enum(["planejada", "inscricoes", "em_andamento", "concluida", "cancelada"]).optional(),
  minAttendance: z.number().int().min(0).max(100).optional(),
  notes: optStr,
});

export const classesRouter = router({
  list: protectedProcedure.input(z.object({ productId: z.number().optional(), history: z.boolean().optional() }).optional()).query(async ({ input }) => {
    // Padrão: turmas em curso e futuras. history = concluídas e de formações encerradas.
    const hist = sql`(${classes.status} in ('concluida','cancelada') or not ${products.active})`;
    return db
      .select({
        id: classes.id, name: classes.name, city: classes.city, startDate: classes.startDate, endDate: classes.endDate,
        capacity: classes.capacity, status: classes.status, productId: classes.productId, productName: products.name,
        productCode: products.code, productColor: productColor(), productActive: products.active,
        enrolled: sql<number>`(select count(*)::int from enrollments e where e.class_id = ${classes.id} and e.status <> 'desistente')`,
        seatsSold: sql<number>`(select coalesce(sum(d.seats),0)::int from deals d join pipeline_stages s on s.id = d.stage_id where d.class_id = ${classes.id} and s.kind = 'ganho')`,
        sessionsTotal: sql<number>`(select count(*)::int from sessions s where s.class_id = ${classes.id} and s.status <> 'cancelado')`,
        sessionsHeld: sql<number>`(select count(*)::int from sessions s where s.class_id = ${classes.id} and s.status = 'realizado')`,
        nextSession: sql<string | null>`(select min(s.date)::text from sessions s where s.class_id = ${classes.id} and s.date >= current_date and s.status <> 'cancelado')`,
      })
      .from(classes)
      .innerJoin(products, eq(products.id, classes.productId))
      .where(and(input?.productId ? eq(classes.productId, input.productId) : undefined, input?.history ? hist : sql`not ${hist}`))
      .orderBy(...(input?.history ? [sql`${classes.startDate} desc nulls last`, sql`${classes.name} desc`] : [asc(classes.startDate)]));
  }),

  get: protectedProcedure.input(z.object({ id: z.number() })).query(async ({ input }) => {
    const [cls] = await db
      .select({ c: classes, productName: products.name, productColor: productColor() })
      .from(classes)
      .innerJoin(products, eq(products.id, classes.productId))
      .where(eq(classes.id, input.id));
    if (!cls) throw new TRPCError({ code: "NOT_FOUND" });

    const [sessionRows, students, att, soldDeals, prep] = await Promise.all([
      db
        .select({
          id: sessions.id, title: sessions.title, date: sessions.date, startTime: sessions.startTime, endTime: sessions.endTime,
          venue: sessions.venue, speaker: sessions.speaker, status: sessions.status,
          checklistTotal: sql<number>`(select count(*)::int from checklist_items i where i.session_id = ${sessions.id})`,
          checklistDone: sql<number>`(select count(*)::int from checklist_items i where i.session_id = ${sessions.id} and i.done_at is not null)`,
          checklistLate: sql<number>`(select count(*)::int from checklist_items i where i.session_id = ${sessions.id} and i.done_at is null and i.due_date < current_date)`,
        })
        .from(sessions)
        .where(eq(sessions.classId, input.id))
        .orderBy(asc(sessions.date)),
      db
        .select({
          id: enrollments.id, status: enrollments.status, contactId: contacts.id, name: contacts.name, email: contacts.email,
          phone: contacts.phone, companyName: companies.name, companyId: enrollments.companyId,
        })
        .from(enrollments)
        .innerJoin(contacts, eq(contacts.id, enrollments.contactId))
        .leftJoin(companies, eq(companies.id, enrollments.companyId))
        .where(eq(enrollments.classId, input.id))
        .orderBy(asc(contacts.name)),
      db
        .select({ sessionId: attendance.sessionId, enrollmentId: attendance.enrollmentId, present: attendance.present })
        .from(attendance)
        .innerJoin(sessions, eq(sessions.id, attendance.sessionId))
        .where(eq(sessions.classId, input.id)),
      db
        .select({ id: deals.id, title: deals.title, seats: deals.seats, companyName: companies.name })
        .from(deals)
        .innerJoin(pipelineStages, eq(pipelineStages.id, deals.stageId))
        .leftJoin(companies, eq(companies.id, deals.companyId))
        .where(and(eq(deals.classId, input.id), eq(pipelineStages.kind, "ganho"))),
      db
        .select({ id: checklistItems.id, text: checklistItems.text, area: checklistItems.area, dueDate: checklistItems.dueDate, doneAt: checklistItems.doneAt, ownerId: checklistItems.ownerId, ownerName: users.name })
        .from(checklistItems)
        .leftJoin(users, eq(users.id, checklistItems.ownerId))
        .where(eq(checklistItems.classId, input.id))
        .orderBy(asc(checklistItems.dueDate), asc(checklistItems.sortOrder)),
    ]);

    const active = sessionRows.filter((s) => s.status !== "cancelado");
    const held = active.filter((s) => s.status === "realizado");
    const heldIds = new Set(held.map((s) => s.id));
    const studentsWithRate = students.map((st) => {
      const present = att.filter((a) => a.enrollmentId === st.id && a.present && heldIds.has(a.sessionId)).length;
      const rate = attendanceRate(present, held.length);
      return {
        ...st,
        present,
        rate,
        certificate: st.status !== "desistente" && certificateEligible(rate, cls.c.minAttendance, held.length, active.length),
      };
    });

    return {
      class: { ...cls.c, productName: cls.productName, productColor: cls.productColor },
      sessions: sessionRows,
      students: studentsWithRate,
      attendance: att,
      soldDeals,
      prep,
      seatsSold: soldDeals.reduce((a, d) => a + d.seats, 0),
    };
  }),

  /** Cria a turma e já gera a preparação (checklist da turma) a partir do modelo da formação. */
  create: protectedProcedure.input(classInput).mutation(async ({ input }) => {
    const [row] = await db.insert(classes).values(input).returning();
    await applyClassTemplate(row);
    return row;
  }),

  update: protectedProcedure.input(classInput.partial().extend({ id: z.number() })).mutation(async ({ input }) => {
    const { id, ...data } = input;
    const [before] = await db.select().from(classes).where(eq(classes.id, id));
    const [row] = await db.update(classes).set(data).where(eq(classes.id, id)).returning();
    // Datas da turma mudaram: prazos da preparação andam junto (início e fim separadamente).
    const shift = async (anchor: "inicio" | "fim", from: string | null | undefined, to: string | null | undefined) => {
      if (!from || !to || from === to) return;
      const diff = Math.round((new Date(to).getTime() - new Date(from).getTime()) / 86_400_000);
      await db.execute(sql`update checklist_items set due_date = due_date + ${diff}::int where class_id = ${id} and anchor = ${anchor} and due_date is not null`);
    };
    if (before) {
      await shift("inicio", before.startDate, row.startDate);
      await shift("fim", before.endDate ?? before.startDate, row.endDate ?? row.startDate);
      // Turma criada sem data ganha prazos quando a data aparece.
      if (!before.startDate && row.startDate) {
        await db.execute(sql`delete from checklist_items where class_id = ${id} and due_date is null and done_at is null`);
        await applyClassTemplate(row);
      }
    }
    return row;
  }),

  /** Inscreve um aluno: usa contato existente ou cria um novo na hora. */
  enroll: protectedProcedure
    .input(
      z.object({
        classId: z.number(),
        contactId: z.number().optional(),
        newContact: z
          .object({ name: z.string().trim().min(1), email: z.string().trim().email().optional().or(z.literal("")), phone: z.string().trim().optional(), companyId: z.number().nullable().optional() })
          .optional(),
        dealId: z.number().nullable().optional(),
      }),
    )
    .mutation(async ({ input }) => {
      let contactId = input.contactId;
      let companyId: number | null = null;
      if (!contactId) {
        if (!input.newContact) throw new TRPCError({ code: "BAD_REQUEST", message: "Escolha ou cadastre o aluno" });
        const nc = input.newContact;
        const [c] = await db.insert(contacts).values({ name: nc.name, email: nc.email || null, phone: nc.phone || null, companyId: nc.companyId ?? null }).returning();
        contactId = c.id;
        companyId = c.companyId;
      } else {
        const [c] = await db.select().from(contacts).where(eq(contacts.id, contactId));
        companyId = c?.companyId ?? null;
      }
      const [row] = await db
        .insert(enrollments)
        .values({ classId: input.classId, contactId, companyId, dealId: input.dealId ?? null })
        .onConflictDoNothing()
        .returning();
      if (!row) throw new TRPCError({ code: "CONFLICT", message: "Aluno já está nesta turma" });
      return row;
    }),

  setEnrollmentStatus: protectedProcedure
    .input(z.object({ id: z.number(), status: z.enum(["inscrito", "ativo", "concluido", "desistente"]) }))
    .mutation(async ({ input }) => {
      const [row] = await db.update(enrollments).set({ status: input.status }).where(eq(enrollments.id, input.id)).returning();
      return row;
    }),
});

const sessionInput = z.object({
  classId: z.number(),
  title: z.string().trim().min(1).max(160),
  date: isoDate,
  startTime: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional(),
  endTime: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional(),
  venue: optStr,
  speaker: optStr,
  status: z.enum(["planejado", "confirmado", "realizado", "cancelado"]).optional(),
  notes: optStr,
});

export const sessionsRouter = router({
  get: protectedProcedure.input(z.object({ id: z.number() })).query(async ({ input }) => {
    const [s] = await db
      .select({ s: sessions, className: classes.name, classId: classes.id, productName: products.name, productColor: productColor() })
      .from(sessions)
      .innerJoin(classes, eq(classes.id, sessions.classId))
      .innerJoin(products, eq(products.id, classes.productId))
      .where(eq(sessions.id, input.id));
    if (!s) throw new TRPCError({ code: "NOT_FOUND" });
    const [items, students, att] = await Promise.all([
      db
        .select({ id: checklistItems.id, text: checklistItems.text, area: checklistItems.area, dueDate: checklistItems.dueDate, doneAt: checklistItems.doneAt, ownerId: checklistItems.ownerId, ownerName: users.name })
        .from(checklistItems)
        .leftJoin(users, eq(users.id, checklistItems.ownerId))
        .where(eq(checklistItems.sessionId, input.id))
        .orderBy(asc(checklistItems.dueDate), asc(checklistItems.sortOrder)),
      db
        .select({ id: enrollments.id, name: contacts.name, companyName: companies.name, status: enrollments.status })
        .from(enrollments)
        .innerJoin(contacts, eq(contacts.id, enrollments.contactId))
        .leftJoin(companies, eq(companies.id, enrollments.companyId))
        .where(and(eq(enrollments.classId, s.classId)))
        .orderBy(asc(contacts.name)),
      db.select().from(attendance).where(eq(attendance.sessionId, input.id)),
    ]);
    return { session: { ...s.s, className: s.className, productName: s.productName, productColor: s.productColor }, checklist: items, students, attendance: att };
  }),

  /** Cria o encontro e já gera o checklist a partir do modelo. */
  create: protectedProcedure.input(sessionInput.extend({ applyTemplate: z.boolean().default(true) })).mutation(async ({ input }) => {
    const { applyTemplate, ...data } = input;
    const [row] = await db.insert(sessions).values(data).returning();
    if (applyTemplate) {
      const [cls] = await db.select({ productId: classes.productId }).from(classes).where(eq(classes.id, row.classId));
      await applySessionTemplate(row, cls.productId);
    }
    return row;
  }),

  update: protectedProcedure.input(sessionInput.omit({ classId: true }).partial().extend({ id: z.number() })).mutation(async ({ input }) => {
    const { id, ...data } = input;
    const [before] = await db.select().from(sessions).where(eq(sessions.id, id));
    const [row] = await db.update(sessions).set(data).where(eq(sessions.id, id)).returning();
    // Se a data mudou, os prazos do checklist andam junto.
    if (before && data.date && data.date !== before.date) {
      const diff = Math.round((new Date(data.date).getTime() - new Date(before.date).getTime()) / 86_400_000);
      await db.execute(sql`update checklist_items set due_date = due_date + ${diff}::int where session_id = ${id} and due_date is not null`);
    }
    return row;
  }),

  remove: protectedProcedure.input(z.object({ id: z.number() })).mutation(async ({ input }) => {
    await db.delete(sessions).where(eq(sessions.id, input.id));
    return { ok: true };
  }),

  addItem: protectedProcedure
    .input(z.object({ sessionId: z.number().optional(), classId: z.number().optional(), text: z.string().trim().min(1).max(240), area: optStr, dueDate: isoDate.nullable().optional(), ownerId: z.number().nullable().optional() }))
    .mutation(async ({ input }) => {
      if (!input.sessionId === !input.classId) throw new TRPCError({ code: "BAD_REQUEST", message: "Informe o encontro ou a turma" });
      const [row] = await db.insert(checklistItems).values({ ...input, sortOrder: 999 }).returning();
      return row;
    }),

  updateItem: protectedProcedure
    .input(z.object({ id: z.number(), done: z.boolean().optional(), ownerId: z.number().nullable().optional(), dueDate: isoDate.nullable().optional(), text: z.string().trim().min(1).max(240).optional() }))
    .mutation(async ({ input }) => {
      const { id, done, ...rest } = input;
      const data: Record<string, unknown> = { ...rest };
      if (done !== undefined) data.doneAt = done ? new Date() : null;
      const [row] = await db.update(checklistItems).set(data).where(eq(checklistItems.id, id)).returning();
      return row;
    }),

  removeItem: protectedProcedure.input(z.object({ id: z.number() })).mutation(async ({ input }) => {
    await db.delete(checklistItems).where(eq(checklistItems.id, input.id));
    return { ok: true };
  }),

  /** Lança a presença de vários alunos de uma vez e marca o encontro como realizado. */
  setAttendance: protectedProcedure
    .input(z.object({ sessionId: z.number(), marks: z.array(z.object({ enrollmentId: z.number(), present: z.boolean() })), markHeld: z.boolean().default(true) }))
    .mutation(async ({ input }) => {
      await db.transaction(async (tx) => {
        for (const m of input.marks) {
          await tx
            .insert(attendance)
            .values({ sessionId: input.sessionId, enrollmentId: m.enrollmentId, present: m.present })
            .onConflictDoUpdate({ target: [attendance.sessionId, attendance.enrollmentId], set: { present: m.present } });
        }
        if (input.markHeld) await tx.update(sessions).set({ status: "realizado" }).where(eq(sessions.id, input.sessionId));
      });
      return { ok: true };
    }),

  /** Checklist de todos os encontros e turmas, para a visão "o que vence". */
  pending: protectedProcedure.input(z.object({ untilDays: z.number().default(14) }).optional()).query(async ({ input }) => {
    const until = sql`current_date + ${input?.untilDays ?? 14}::int`;
    const [fromSessions, fromClasses] = await Promise.all([
      db
        .select({
          id: checklistItems.id, text: checklistItems.text, area: checklistItems.area, dueDate: checklistItems.dueDate, ownerName: users.name,
          sessionId: sessions.id, sessionTitle: sessions.title, sessionDate: sessions.date, classId: classes.id, className: classes.name, productColor: productColor(),
        })
        .from(checklistItems)
        .innerJoin(sessions, eq(sessions.id, checklistItems.sessionId))
        .innerJoin(classes, eq(classes.id, sessions.classId))
        .innerJoin(products, eq(products.id, classes.productId))
        .leftJoin(users, eq(users.id, checklistItems.ownerId))
        .where(and(sql`${checklistItems.doneAt} is null`, sql`${checklistItems.dueDate} <= ${until}`, inArray(sessions.status, ["planejado", "confirmado"]))),
      db
        .select({
          id: checklistItems.id, text: checklistItems.text, area: checklistItems.area, dueDate: checklistItems.dueDate, ownerName: users.name,
          sessionId: sql<number | null>`null`, sessionTitle: sql<string | null>`null`, sessionDate: sql<string | null>`null`, classId: classes.id, className: classes.name, productColor: productColor(),
        })
        .from(checklistItems)
        .innerJoin(classes, eq(classes.id, checklistItems.classId))
        .innerJoin(products, eq(products.id, classes.productId))
        .leftJoin(users, eq(users.id, checklistItems.ownerId))
        .where(and(sql`${checklistItems.doneAt} is null`, sql`${checklistItems.dueDate} <= ${until}`, inArray(classes.status, ["planejada", "inscricoes", "em_andamento"]))),
    ]);
    return [...fromSessions, ...fromClasses].sort((a, b) => (a.dueDate ?? "").localeCompare(b.dueDate ?? "")).slice(0, 300);
  }),
});
