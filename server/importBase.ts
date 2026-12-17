/**
 * Importa a base histórica consolidada das planilhas (empresas, pessoas, compras, turmas).
 * O arquivo vem cifrado (AES-256-GCM) em server/data/base.enc; a chave fica só na variável IMPORT_KEY.
 * Roda uma vez: se já existem negócios com source "Planilha", não faz nada.
 */
import { createDecipheriv } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { and, eq, sql } from "drizzle-orm";
import { db } from "./db";
import { classes, companies, contacts, deals, enrollments, pipelineStages, products } from "./schema";

type Enroll = { product: string; year: number; date: string | null; companyKey: string | null };
type Person = {
  key: string; name: string; cpf?: string; email?: string | null; phone?: string | null; birth?: string | null; cep?: string | null; street?: string | null;
  complement?: string | null; district?: string | null; city?: string | null; state?: string | null; badge?: string | null; social?: string | null;
  area?: string | null; job?: string | null; consent?: string; companyKey: string | null; enroll: Enroll[];
};
type Purchase = {
  product: string; year: number; buyer: string; resp: string | null; seats: number; list: number | null; paid: number | null; cond: string | null;
  date: string | null; type: "PF" | "PJ"; companyKey?: string | null; personKey?: string; file: string;
};
export type BaseData = { legacyProducts: Record<string, string>; companies: { key: string; name: string; cnpj?: string; aliases: string[] }[]; people: Person[]; purchases: Purchase[] };

export const IMPORT_SOURCE = "Planilha";

export function decryptBase(file: string, keyHex: string): BaseData {
  const buf = readFileSync(file);
  const iv = buf.subarray(0, 12), tag = buf.subarray(12, 28), body = buf.subarray(28);
  const d = createDecipheriv("aes-256-gcm", Buffer.from(keyHex, "hex"), iv);
  d.setAuthTag(tag);
  return JSON.parse(Buffer.concat([d.update(body), d.final()]).toString("utf8"));
}

const cpfFmt = (d?: string) => (d && d.length === 11 ? `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}` : null);
const cnpjFmt = (d?: string) => (d && d.length === 14 ? `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}` : null);
const brl = (v: number | null) => (v == null ? "—" : v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }));
const clip = (s: string | null | undefined, n: number) => (s ? s.slice(0, n) : null);

export async function importBase(data: BaseData) {
  return db.transaction(async (tx) => {
    // Formações antigas entram como inativas (não aparecem para venda).
    const prods = await tx.select().from(products);
    let order = 50;
    for (const [code, name] of Object.entries(data.legacyProducts)) {
      if (!prods.some((p) => p.code === code)) prods.push((await tx.insert(products).values({ code, name, color: "#9A9BA2", active: false, sortOrder: order++ }).returning())[0]);
    }
    const P = (code: string) => prods.find((p) => p.code === code)!;

    const compId = new Map<string, number>();
    for (const c of data.companies) {
      const [row] = await tx.insert(companies).values({ name: c.name.slice(0, 180), cnpj: cnpjFmt(c.cnpj), notes: c.aliases.length > 1 ? `Nomes nas planilhas: ${c.aliases.join(" · ")}` : null }).returning({ id: companies.id });
      compId.set(c.key, row.id);
    }

    const personId = new Map<string, number>();
    for (const p of data.people) {
      const [row] = await tx
        .insert(contacts)
        .values({
          name: p.name.slice(0, 180), email: clip(p.email, 180), phone: clip(p.phone, 40), jobTitle: clip(p.job, 120),
          companyId: p.companyKey ? compId.get(p.companyKey) ?? null : null, cpf: cpfFmt(p.cpf), birthDate: p.birth ?? null, cep: clip(p.cep, 10),
          street: clip(p.street, 200), complement: clip(p.complement, 120), district: clip(p.district, 120), city: clip(p.city, 120), state: clip(p.state, 2),
          badgeName: clip(p.badge, 80), social: clip(p.social, 200), area: clip(p.area, 120), consentAt: p.consent && /^\d{4}-/.test(p.consent) ? new Date(p.consent) : null,
        })
        .returning({ id: contacts.id });
      personId.set(p.key, row.id);
    }

    // Uma turma por formação e ano.
    const classId = new Map<string, number>();
    const turma = async (code: string, year: number) => {
      const k = `${code}-${year}`;
      if (!classId.has(k)) {
        const [row] = await tx.insert(classes).values({ productId: P(code).id, name: `${P(code).name} ${year}`, status: "concluida", capacity: 1, notes: "Turma histórica importada das planilhas." }).returning({ id: classes.id });
        classId.set(k, row.id);
      }
      return classId.get(k)!;
    };

    const stages = await tx.select().from(pipelineStages).where(eq(pipelineStages.kind, "ganho"));
    const wonNovos = stages.find((s) => s.pipeline === "novos")!, wonCarteira = stages.find((s) => s.pipeline === "carteira")!;

    // Primeira compra de cada cliente = novo cliente; as seguintes = recompra.
    const byBuyer = (p: Purchase) => (p.type === "PJ" ? `c:${p.companyKey}` : `p:${p.personKey}`);
    const firstDate = (p: Purchase) => p.date ?? `${p.year}-01-01`;
    const sorted = [...data.purchases].sort((a, b) => firstDate(a).localeCompare(firstDate(b)));
    const seen = new Set<string>();
    const dealOf = new Map<string, number>(); // buyer|class -> deal
    for (const p of sorted) {
      const buyer = byBuyer(p);
      const first = !seen.has(buyer);
      seen.add(buyer);
      const cid = await turma(p.product, p.year);
      const companyId = p.type === "PJ" && p.companyKey ? compId.get(p.companyKey) ?? null : null;
      const contactId = p.type === "PF" && p.personKey ? personId.get(p.personKey) ?? null : null;
      const value = p.paid ?? p.list ?? 0;
      const closed = new Date(`${firstDate(p)}T12:00:00-03:00`);
      const [row] = await tx
        .insert(deals)
        .values({
          title: `${P(p.product).name} ${p.year}${p.type === "PF" ? "" : ` · ${p.buyer.slice(0, 80)}`}`,
          pipeline: first ? "novos" : "carteira",
          stageId: first ? wonNovos.id : wonCarteira.id,
          type: first ? "novo" : "renovacao",
          companyId, contactId, productId: P(p.product).id, classId: cid,
          value: value.toFixed(2), seats: p.seats || 1, source: IMPORT_SOURCE,
          notes: [`Valor do curso: ${brl(p.list)} · Valor pago: ${brl(p.paid)}`, p.cond && `Condição: ${p.cond}`, p.resp && `Responsável: ${p.resp}`, `Origem: ${p.file}`].filter(Boolean).join("\n"),
          closedAt: closed, stageChangedAt: closed, createdAt: closed,
        })
        .returning({ id: deals.id });
      dealOf.set(`${buyer}|${cid}`, row.id);
    }

    let nEnroll = 0;
    for (const p of data.people) {
      const contactId = personId.get(p.key)!;
      for (const e of p.enroll) {
        const cid = await turma(e.product, e.year);
        const companyId = e.companyKey ? compId.get(e.companyKey) ?? null : null;
        const dealId = dealOf.get(`c:${e.companyKey}|${cid}`) ?? dealOf.get(`p:${p.key}|${cid}`) ?? null;
        const r = await tx.insert(enrollments).values({ classId: cid, contactId, companyId, dealId, status: "concluido", createdAt: e.date ? new Date(`${e.date}T12:00:00-03:00`) : new Date(`${e.year}-01-01T12:00:00-03:00`) }).onConflictDoNothing().returning({ id: enrollments.id });
        nEnroll += r.length;
      }
    }
    // Capacidade das turmas históricas = alunos ou vagas vendidas.
    await tx.execute(sql`update classes c set capacity = greatest(1, (select count(*) from enrollments e where e.class_id = c.id), coalesce((select sum(seats) from deals d where d.class_id = c.id), 0)) where c.notes = 'Turma histórica importada das planilhas.'`);
    return { companies: compId.size, people: personId.size, deals: sorted.length, classes: classId.size, enrollments: nEnroll };
  });
}

/** Chamado pelo seed: importa se houver arquivo + chave e se ainda não foi importado. */
export async function maybeImport() {
  const key = process.env.IMPORT_KEY;
  const file = resolve(process.cwd(), "server/data/base.enc");
  if (!key || !existsSync(file)) return;
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(deals).where(and(eq(deals.source, IMPORT_SOURCE)));
  if (n > 0) {
    console.log("Base das planilhas já importada.");
    return;
  }
  const r = await importBase(decryptBase(file, key));
  console.log(`Base importada: ${r.companies} empresas, ${r.people} pessoas, ${r.deals} compras, ${r.classes} turmas, ${r.enrollments} matrículas.`);
}

/* ---------- In Company (planilhas "In Company" e "Resultado In Company") ---------- */
type IncRow = { year: number; match: string; type: string | null; value: number; cnpj?: string | null; name: string };
export const IMPORT_INC_SOURCE = "Planilha In Company";

export async function importInCompany(rows: IncRow[]) {
  const { companyKey } = await import("../shared/signup");
  return db.transaction(async (tx) => {
    const [inc] = await tx.select().from(products).where(eq(products.code, "INC"));
    const [won] = await tx.select().from(pipelineStages).where(and(eq(pipelineStages.pipeline, "incompany"), eq(pipelineStages.kind, "ganho")));
    const all = await tx.select({ id: companies.id, name: companies.name, cnpj: companies.cnpj }).from(companies);
    const ltv = new Map((await tx.execute<{ id: number; v: string }>(sql`select company_id as id, sum(value) as v from deals where company_id is not null group by 1`)).map((r) => [Number(r.id), Number(r.v)]));
    const digits = (s?: string | null) => (s ?? "").replace(/\D/g, "");
    const cache = new Map<string, number>();
    let created = 0;
    const findCompany = async (r: IncRow) => {
      if (cache.has(r.match)) return cache.get(r.match)!;
      const tok = ` ${r.match} `;
      const hits = all.filter((c) => (r.cnpj && digits(c.cnpj) === r.cnpj) || ` ${companyKey(c.name)} `.includes(tok));
      hits.sort((a, b) => (ltv.get(b.id) ?? 0) - (ltv.get(a.id) ?? 0));
      let id = hits[0]?.id;
      if (!id) {
        id = (await tx.insert(companies).values({ name: r.name, notes: "Criada pela importação do In Company." }).returning({ id: companies.id }))[0].id;
        all.push({ id, name: r.name, cnpj: null });
        created++;
      }
      if (r.cnpj) {
        const cnpj = r.cnpj.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5");
        await tx.update(companies).set({ cnpj }).where(and(eq(companies.id, id), sql`coalesce(${companies.cnpj}, '') = ''`));
      }
      cache.set(r.match, id);
      return id;
    };
    for (const r of rows) {
      const companyId = await findCompany(r);
      const closed = new Date(`${r.year}-01-01T12:00:00-03:00`);
      const [c] = await tx.select({ name: companies.name }).from(companies).where(eq(companies.id, companyId));
      await tx.insert(deals).values({
        title: `In Company ${r.year}${r.type ? ` · ${r.type}` : ""} · ${c.name.slice(0, 80)}`,
        pipeline: "incompany", stageId: won.id, type: "novo", companyId, productId: inc.id, value: r.value.toFixed(2), seats: 1,
        source: IMPORT_INC_SOURCE, notes: `${r.type ? `Tipo: ${r.type}\n` : ""}Ano: ${r.year} (sem data exata na planilha)`, closedAt: closed, stageChangedAt: closed, createdAt: closed,
      });
    }
    return { deals: rows.length, created, matched: cache.size - created };
  });
}

export async function maybeImportInCompany() {
  const key = process.env.IMPORT_KEY;
  const file = resolve(process.cwd(), "server/data/incompany.enc");
  if (!key || !existsSync(file)) return;
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(deals).where(eq(deals.source, IMPORT_INC_SOURCE));
  if (n > 0) return console.log("In Company já importado.");
  const r = await importInCompany(decryptBase(file, key) as unknown as IncRow[]);
  console.log(`In Company importado: ${r.deals} contratos, ${r.matched} empresas já existentes, ${r.created} novas.`);
}
