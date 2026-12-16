import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { randomBytes } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { router, protectedProcedure, publicProcedure } from "../trpc";
import { db } from "../db";
import { classes, companies, contacts, enrollments, products } from "../schema";
import { companyKey, cpfFormat, cpfValid, onlyDigits } from "../../shared/signup";

const s = (max: number) => z.string().trim().max(max);
const opt = (max: number) => s(max).optional().transform((v) => v || null);

const fichaInput = z.object({
  token: s(40).min(6),
  consent: z.literal(true),
  name: s(180).min(3),
  cpf: s(20).refine(cpfValid, "CPF inválido"),
  email: s(180).email(),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  phone: s(40).min(8),
  cep: opt(10), street: opt(200), complement: opt(120), district: opt(120), city: opt(120), state: opt(2),
  badgeName: s(80).min(1),
  social: opt(200),
  company: s(180).min(1),
  area: s(120).min(1),
  jobTitle: s(120).min(1),
});

async function classByToken(token: string) {
  const [row] = await db
    .select({ id: classes.id, name: classes.name, startDate: classes.startDate, endDate: classes.endDate, city: classes.city, open: classes.signupOpen, status: classes.status, productId: classes.productId, productName: products.name })
    .from(classes)
    .innerJoin(products, eq(products.id, classes.productId))
    .where(eq(classes.signupToken, token));
  return row;
}

export const signupRouter = router({
  /** Dados públicos da turma para o topo da ficha. */
  info: publicProcedure.input(z.object({ token: s(40) })).query(async ({ input }) => {
    const c = await classByToken(input.token);
    if (!c) throw new TRPCError({ code: "NOT_FOUND", message: "Link de inscrição inválido." });
    return { name: c.name, productName: c.productName, startDate: c.startDate, endDate: c.endDate, city: c.city, open: c.open && c.status !== "cancelada" && c.status !== "concluida" };
  }),

  submit: publicProcedure.input(fichaInput).mutation(async ({ input }) => {
    const c = await classByToken(input.token);
    if (!c || !c.open) throw new TRPCError({ code: "BAD_REQUEST", message: "As inscrições desta turma estão fechadas." });
    const cpf = cpfFormat(input.cpf);

    // Empresa: procura pelo nome (ignorando LTDA, acentos, etc.); se não achar, cria.
    let companyId: number | null = null;
    const key = companyKey(input.company);
    if (key) {
      const all = await db.select({ id: companies.id, name: companies.name, notes: companies.notes }).from(companies);
      const hit = all.find((x) => companyKey(x.name) === key) ?? all.find((x) => (x.notes ?? "").split(" · ").some((a) => companyKey(a.replace(/^Nomes nas planilhas: /, "")) === key));
      companyId = hit?.id ?? (await db.insert(companies).values({ name: input.company, notes: "Criada pela ficha de inscrição." }).returning({ id: companies.id }))[0].id;
    }

    const data = {
      name: input.name, cpf, email: input.email.toLowerCase(), birthDate: input.birthDate, phone: input.phone, cep: input.cep, street: input.street, complement: input.complement,
      district: input.district, city: input.city, state: input.state?.toUpperCase() ?? null, badgeName: input.badgeName, social: input.social, area: input.area, jobTitle: input.jobTitle,
      companyId, consentAt: new Date(),
    };
    // Mesma pessoa: mesmo CPF (com ou sem pontuação) ou, sem CPF cadastrado, mesmo e-mail.
    const [byCpf] = await db.select({ id: contacts.id }).from(contacts).where(sql`regexp_replace(coalesce(${contacts.cpf}, ''), '\\D', '', 'g') = ${onlyDigits(cpf)}`);
    const [byEmail] = byCpf ? [undefined] : await db.select({ id: contacts.id }).from(contacts).where(and(sql`lower(${contacts.email}) = ${data.email}`, sql`${contacts.cpf} is null`));
    const existing = byCpf ?? byEmail;
    const contactId = existing ? (await db.update(contacts).set(data).where(eq(contacts.id, existing.id)).returning({ id: contacts.id }))[0].id : (await db.insert(contacts).values(data).returning({ id: contacts.id }))[0].id;

    await db.insert(enrollments).values({ classId: c.id, contactId, companyId, status: "inscrito" }).onConflictDoUpdate({ target: [enrollments.classId, enrollments.contactId], set: { companyId } });
    return { ok: true, className: c.name };
  }),

  /** Gera (ou devolve) o link da ficha de uma turma e abre/fecha as inscrições. */
  link: protectedProcedure.input(z.object({ classId: z.number(), open: z.boolean().optional() })).mutation(async ({ input }) => {
    const [c] = await db.select({ token: classes.signupToken, open: classes.signupOpen }).from(classes).where(eq(classes.id, input.classId));
    if (!c) throw new TRPCError({ code: "NOT_FOUND" });
    const token = c.token ?? randomBytes(9).toString("base64url");
    await db.update(classes).set({ signupToken: token, ...(input.open !== undefined ? { signupOpen: input.open } : {}) }).where(eq(classes.id, input.classId));
    return { token, open: input.open ?? c.open };
  }),
});
