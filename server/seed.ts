/**
 * Dados iniciais. Uso:
 *   ADMIN_EMAIL=... ADMIN_PASSWORD=... pnpm db:seed          -> cadastros base + admin
 *   ... pnpm db:seed --demo  (ou SEED_DEMO=1)                -> + dados fictícios para teste
 * No Railway roda a cada deploy: sem ADMIN_* e SEED_DEMO só garante os cadastros base.
 * É idempotente para os cadastros base: só insere o que ainda não existe.
 */
import "./env";
import { desc, eq, sql } from "drizzle-orm";
import { db, sql as pg } from "./db";
import {
  activities, checklistTemplateItems, materials, classes, companies, contacts, deals, enrollments, goals, pipelineStages, products, sessions, users,
} from "./schema";
import { hashPassword } from "./auth";
import { CHECKLIST_TEMPLATES, EVENT_PRODUCTS } from "../shared/checklistTemplates";
import { applyClassTemplate, applySessionTemplate } from "./checklist";

const PRODUCTS = [
  { code: "GP", name: "Gestão na Prática", color: "#1E8C87", defaultPrice: "4900", sortOrder: 1 },
  { code: "FL", name: "Formação de Líderes", color: "#F5A300", defaultPrice: "6900", sortOrder: 2 },
  { code: "FLE", name: "Formação de Líderes Estratégicos", color: "#C9A45C", defaultPrice: "9800", sortOrder: 3 },
  { code: "VN", name: "Vendas e Negociação", color: "#FF6B5B", defaultPrice: "4200", sortOrder: 4 },
  { code: "FRH", name: "Fórum Empreende RH", color: "#44BE9F", defaultPrice: "890", sortOrder: 5 },
  { code: "CON", name: "Cegente Conecta", color: "#2B2B2F", defaultPrice: "18000", sortOrder: 6 },
  { code: "INC", name: "In Company", color: "#3B5BFF", defaultPrice: null, sortOrder: 7 },
];

// Etapas iniciais de cada funil (ajustáveis em Configurações).
const STAGES = {
  novos: [
    { name: "Lead", kind: "aberto", probability: 10 },
    { name: "Qualificado", kind: "aberto", probability: 20 },
    { name: "Diagnóstico feito", kind: "aberto", probability: 40 },
    { name: "Proposta enviada", kind: "aberto", probability: 60 },
    { name: "Negociação", kind: "aberto", probability: 80 },
    { name: "Ganho", kind: "ganho", probability: 100 },
    { name: "Perdido", kind: "perdido", probability: 0 },
  ],
  carteira: [
    { name: "A contatar", kind: "aberto", probability: 20 },
    { name: "Conversa", kind: "aberto", probability: 40 },
    { name: "Proposta enviada", kind: "aberto", probability: 60 },
    { name: "Negociação", kind: "aberto", probability: 80 },
    { name: "Recomprou", kind: "ganho", probability: 100 },
    { name: "Não recomprou", kind: "perdido", probability: 0 },
  ],
  incompany: [
    { name: "Demanda", kind: "aberto", probability: 10 },
    { name: "Diagnóstico com RH", kind: "aberto", probability: 30 },
    { name: "Desenho do programa", kind: "aberto", probability: 50 },
    { name: "Proposta enviada", kind: "aberto", probability: 60 },
    { name: "Negociação", kind: "aberto", probability: 80 },
    { name: "Fechado", kind: "ganho", probability: 100 },
    { name: "Perdido", kind: "perdido", probability: 0 },
  ],
} as const;

async function base() {
  const existingP = await db.select({ code: products.code }).from(products);
  const haveP = new Set(existingP.map((p) => p.code));
  const newP = [...PRODUCTS, ...EVENT_PRODUCTS].filter((p) => !haveP.has(p.code));
  if (newP.length) await db.insert(products).values(newP);

  for (const pipeline of ["novos", "carteira", "incompany"] as const) {
    const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(pipelineStages).where(eq(pipelineStages.pipeline, pipeline));
    if (n === 0) await db.insert(pipelineStages).values(STAGES[pipeline].map((s, i) => ({ ...s, pipeline, sortOrder: i })));
  }

  const [{ n: tplCount }] = await db.select({ n: sql<number>`count(*)::int` }).from(checklistTemplateItems);
  if (tplCount === 0) {
    const prods = await db.select().from(products);
    const rows: (typeof checklistTemplateItems.$inferInsert)[] = [];
    const add = (productId: number | null, code: string) => {
      const t = CHECKLIST_TEMPLATES[code];
      if (!t) return;
      for (const scope of ["turma", "encontro"] as const)
        t[scope].forEach((it, i) => rows.push({ productId, scope, anchor: it.anchor ?? "inicio", text: it.text, offsetDays: it.offsetDays, area: it.area, sortOrder: i }));
    };
    add(null, "GP"); // modelo padrão para formações sem modelo próprio
    for (const p of prods) add(p.id, p.code);
    if (rows.length) await db.insert(checklistTemplateItems).values(rows);
  }

  // Biblioteca do Gestão na Prática (Drive 2027 > Formações > Gestão na Prática).
  const [gpP] = await db.select().from(products).where(eq(products.code, "GP"));
  if (gpP) {
    const [{ n: matCount }] = await db.select({ n: sql<number>`count(*)::int` }).from(materials).where(eq(materials.productId, gpP.id));
    if (matCount === 0) {
      if (!gpP.driveFolderUrl) await db.update(products).set({ driveFolderUrl: "https://drive.google.com/drive/folders/1nNnUenBWq8X-foKHorLZoHiuc8LwOMfq" }).where(eq(products.id, gpP.id));
      const f = (id: string) => `https://drive.google.com/file/d/${id}/view`;
      await db.insert(materials).values([
        { productId: gpP.id, kind: "cracha", title: "Crachá 2027 (modelo 11,9 x 14 cm)", url: f("1FvfthZTT_thVTla5NddbmSQogTnw7wHJ"), year: 2027, sortOrder: 1 },
        { productId: gpP.id, kind: "certificado", title: "Certificado 2027 (A4)", url: f("1-5bG20-mXJ0HIQOiGQbsJi-cdboi-Bn6"), year: 2027, sortOrder: 2 },
        { productId: gpP.id, kind: "fichario", title: "Fichário 2027 completo (52,5 x 29,5 cm)", url: f("1M5IBTLHg8vOTeyEM2SKa0xA7D2bySndR"), year: 2027, sortOrder: 3 },
        { productId: gpP.id, kind: "fichario", title: "Folha de apresentação Cegente 2027 (A4)", url: f("1l4qnJbZjUSuT4Eu9wlLTr6Y3UW7X3AV6"), year: 2027, sortOrder: 4 },
        { productId: gpP.id, kind: "carta", title: "Carta de agradecimento 2027 (A4)", url: f("1GoGGbxlsqdILl_GaeUGg6nyvY02ffnix"), year: 2027, sortOrder: 5 },
        { productId: gpP.id, kind: "apresentacao", title: "Pasta Apresentação (desktop e mobile)", url: "https://drive.google.com/drive/folders/15Y62bjkkMC9zobLJeyDlJimcSaiGZvNo", year: 2027, sortOrder: 6 },
      ]);
    }
  }

  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (email && password) {
    const [u] = await db.select().from(users).where(eq(users.email, email));
    if (!u) {
      await db.insert(users).values({ name: process.env.ADMIN_NAME ?? "Administrador", email, passwordHash: await hashPassword(password), role: "admin" });
      console.log(`Admin criado: ${email}`);
    }
  }
}

const iso = (d: Date) => d.toISOString().slice(0, 10);
const daysFromNow = (n: number) => new Date(Date.now() + n * 86_400_000);

async function demo() {
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(companies);
  if (n > 0) {
    console.log("Já há empresas cadastradas: dados de demonstração não foram inseridos.");
    return;
  }
  const pw = await hashPassword("cegente2027");
  const team = await db
    .insert(users)
    .values([
      { name: "Vinicio (demo)", email: "vinicio@demo.local", passwordHash: pw, role: "admin" },
      { name: "Bettina (demo)", email: "bettina@demo.local", passwordHash: pw, role: "operacao" },
    ])
    .onConflictDoNothing()
    .returning();
  const demoUsers = team.length === 2 ? team : await db.select().from(users).where(sql`${users.email} in ('vinicio@demo.local', 'bettina@demo.local')`).orderBy(desc(users.email));
  const vini = demoUsers.find((u) => u.email.startsWith("vinicio"))!;
  const bettina = demoUsers.find((u) => u.email.startsWith("bettina"))!;

  const prods = await db.select().from(products);
  const P = (code: string) => prods.find((p) => p.code === code)!;
  const stages = await db.select().from(pipelineStages);
  const S = (name: string, p: "novos" | "carteira" | "incompany" = "novos") => stages.find((s) => s.name === name && s.pipeline === p)!;

  const comp = await db
    .insert(companies)
    .values([
      { name: "PH Rio Preto", city: "São José do Rio Preto", segment: "Saúde", size: "200-500", ownerId: vini.id },
      { name: "Grupo Andorinha", city: "Presidente Prudente", segment: "Transporte", size: "500+", ownerId: vini.id },
      { name: "Usina Alta Paulista", city: "Junqueirópolis", segment: "Agro", size: "500+", ownerId: vini.id },
      { name: "Construtora Vértice", city: "Marília", segment: "Construção", size: "50-200", ownerId: vini.id },
      { name: "Rede Bom Preço", city: "Araçatuba", segment: "Varejo", size: "200-500", ownerId: vini.id },
      { name: "Clínica Sorrir", city: "Bauru", segment: "Saúde", size: "10-50", ownerId: vini.id },
    ])
    .returning();
  const C = (name: string) => comp.find((c) => c.name === name)!;

  const people = await db
    .insert(contacts)
    .values([
      { name: "Mariana Lopes", jobTitle: "Gerente de RH", email: "mariana@phrp.demo", phone: "(17) 99100-1000", companyId: C("PH Rio Preto").id },
      { name: "Ricardo Tanaka", jobTitle: "Diretor", email: "ricardo@andorinha.demo", phone: "(18) 99200-2000", companyId: C("Grupo Andorinha").id },
      { name: "Paula Mendes", jobTitle: "Coord. de T&D", email: "paula@altapaulista.demo", companyId: C("Usina Alta Paulista").id },
      { name: "Fernando Dias", jobTitle: "Sócio", email: "fernando@vertice.demo", companyId: C("Construtora Vértice").id },
      { name: "Aline Costa", jobTitle: "RH", email: "aline@bompreco.demo", companyId: C("Rede Bom Preço").id },
      { name: "Dra. Júlia Prado", jobTitle: "Proprietária", email: "julia@sorrir.demo", companyId: C("Clínica Sorrir").id },
    ])
    .returning();
  const K = (name: string) => people.find((c) => c.name === name)!;

  const gp = (await db.insert(classes).values({ productId: P("GP").id, name: "GP 2027 · Turma 1", city: "Presidente Prudente", startDate: iso(daysFromNow(20)), endDate: iso(daysFromNow(200)), capacity: 25, status: "inscricoes" }).returning())[0];
  const fl = (await db.insert(classes).values({ productId: P("FL").id, name: "FL 2027 · Turma 1", city: "São José do Rio Preto", startDate: iso(daysFromNow(-40)), endDate: iso(daysFromNow(120)), capacity: 30, status: "em_andamento" }).returning())[0];
  await applyClassTemplate(gp);
  await applyClassTemplate(fl);
  // Na turma que já começou, a preparação vencida está feita.
  await db.execute(sql`update checklist_items set done_at = now() where (class_id = ${fl.id} and due_date < current_date) or (class_id = ${gp.id} and due_date < current_date - 3)`);
  await db.execute(sql`update checklist_items set owner_id = ${bettina.id} where class_id in (${fl.id}, ${gp.id})`);

  const dealRows: (typeof deals.$inferInsert)[] = [
    { title: "PH Rio Preto · GP 6 vagas", pipeline: "carteira", companyId: C("PH Rio Preto").id, contactId: K("Mariana Lopes").id, productId: P("GP").id, stageId: S("Proposta enviada", "carteira").id, value: "29400", seats: 6, classId: gp.id, ownerId: vini.id, stageChangedAt: daysFromNow(-3) },
    { title: "Andorinha · In Company liderança", pipeline: "incompany", companyId: C("Grupo Andorinha").id, contactId: K("Ricardo Tanaka").id, productId: P("INC").id, stageId: S("Negociação", "incompany").id, value: "68000", seats: 40, ownerId: vini.id, stageChangedAt: daysFromNow(-20) },
    { title: "Alta Paulista · FLE 3 vagas", companyId: C("Usina Alta Paulista").id, contactId: K("Paula Mendes").id, productId: P("FLE").id, stageId: S("Diagnóstico feito").id, value: "29400", seats: 3, ownerId: vini.id, stageChangedAt: daysFromNow(-5) },
    { title: "Vértice · FL 2 vagas", companyId: C("Construtora Vértice").id, contactId: K("Fernando Dias").id, productId: P("FL").id, stageId: S("Ganho").id, value: "13800", seats: 2, classId: fl.id, ownerId: vini.id, closedAt: daysFromNow(-6), stageChangedAt: daysFromNow(-6) },
    { title: "Bom Preço · VN 8 vagas", companyId: C("Rede Bom Preço").id, contactId: K("Aline Costa").id, productId: P("VN").id, stageId: S("Qualificado").id, value: "33600", seats: 8, ownerId: vini.id, stageChangedAt: daysFromNow(-1) },
    { title: "Clínica Sorrir · GP 1 vaga", companyId: C("Clínica Sorrir").id, contactId: K("Dra. Júlia Prado").id, productId: P("GP").id, stageId: S("Lead").id, value: "4900", seats: 1, ownerId: vini.id, stageChangedAt: daysFromNow(-30) },
    { title: "PH Rio Preto · FL 4 vagas", pipeline: "carteira", companyId: C("PH Rio Preto").id, contactId: K("Mariana Lopes").id, productId: P("FL").id, stageId: S("Recomprou", "carteira").id, value: "27600", seats: 4, classId: fl.id, ownerId: vini.id, closedAt: daysFromNow(-2), stageChangedAt: daysFromNow(-2), type: "cross" },
    { title: "Andorinha · Fórum RH", companyId: C("Grupo Andorinha").id, productId: P("FRH").id, stageId: S("Perdido").id, value: "2670", seats: 3, ownerId: vini.id, closedAt: daysFromNow(-10), lostReason: "Data coincidiu com auditoria", stageChangedAt: daysFromNow(-10) },
  ];
  dealRows.push({ title: "Construtora Vértice · recompra", pipeline: "carteira", type: "renovacao", companyId: C("Construtora Vértice").id, contactId: K("Fernando Dias").id, stageId: S("A contatar", "carteira").id, value: "0", seats: 0, ownerId: vini.id, stageChangedAt: daysFromNow(-6) });
  const dl = await db.insert(deals).values(dealRows).returning();
  await db.insert(activities).values([
    { type: "tarefa", text: "Ligar para Mariana sobre a proposta", dueAt: daysFromNow(1), dealId: dl[0].id, companyId: dl[0].companyId, ownerId: vini.id },
    { type: "tarefa", text: "Enviar contraproposta com 10% para 40 pessoas", dueAt: daysFromNow(-2), dealId: dl[1].id, companyId: dl[1].companyId, ownerId: vini.id },
    { type: "reuniao", text: "Diagnóstico com a Paula na usina", dueAt: daysFromNow(4), dealId: dl[2].id, companyId: dl[2].companyId, ownerId: vini.id },
    { type: "tarefa", text: "Conversar sobre a próxima formação (recompra)", dueAt: daysFromNow(54), dealId: dl[dl.length - 1].id, companyId: dl[dl.length - 1].companyId, ownerId: vini.id },
    { type: "nota", text: "Ricardo pediu para incluir módulo de feedback", dealId: dl[1].id, companyId: dl[1].companyId, ownerId: vini.id, doneAt: daysFromNow(-4) },
  ]);

  const month = iso(new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1)));
  await db.insert(goals).values([
    { productId: null, month, value: "150000", seats: 40 },
    { productId: P("GP").id, month, value: "50000", seats: 10 },
    { productId: P("FL").id, month, value: "40000", seats: 6 },
    { productId: P("FLE").id, month, value: "30000", seats: 3 },
    { productId: P("VN").id, month, value: "30000", seats: 8 },
  ]);

  // Alunos da FL (turma em andamento) com encontros e presença.
  const flStudents = await db
    .insert(contacts)
    .values(["Bruno Alves", "Camila Rocha", "Diego Martins", "Elisa Nogueira", "Gustavo Pires", "Helena Souza"].map((name, i) => ({ name, companyId: i < 2 ? C("Construtora Vértice").id : C("PH Rio Preto").id })))
    .returning();
  await db.insert(enrollments).values(flStudents.map((s) => ({ classId: fl.id, contactId: s.id, companyId: s.companyId, status: "ativo" as const }))).returning();
  const flSessions = [
    { title: "Encontro 1 · Autoconhecimento", date: iso(daysFromNow(-40)), status: "realizado" as const },
    { title: "Encontro 2 · Comunicação", date: iso(daysFromNow(-12)), status: "realizado" as const },
    { title: "Encontro 3 · Feedback", date: iso(daysFromNow(9)), status: "confirmado" as const },
    { title: "Encontro 4 · Gestão do tempo", date: iso(daysFromNow(37)), status: "planejado" as const },
  ];
  for (const fs of flSessions) {
    const [s] = await db.insert(sessions).values({ classId: fl.id, ...fs, startTime: "08:30", endTime: "17:30", venue: "Hotel Saint Paul", speaker: "Convidado (demo)" }).returning();
    await applySessionTemplate(s, fl.productId);
    await db.execute(sql`update checklist_items set owner_id = ${bettina.id} where session_id = ${s.id}`);
    await db.execute(sql`update checklist_items set done_at = now() where session_id = ${s.id} and (${fs.status === "realizado"} or due_date < current_date - 3)`);
    if (fs.status === "realizado") {
      await db.execute(sql`insert into attendance (session_id, enrollment_id, present) select ${s.id}, id, (id % 5 <> 0) from enrollments where class_id = ${fl.id}`);
    }
  }

  const gpSession = (await db.insert(sessions).values({ classId: gp.id, title: "Aula inaugural", date: iso(daysFromNow(20)), startTime: "19:00", endTime: "22:00", venue: "Auditório Cegente", status: "confirmado" }).returning())[0];
  await applySessionTemplate(gpSession, gp.productId);
  await db.execute(sql`update checklist_items set owner_id = ${bettina.id} where session_id = ${gpSession.id}`);
  console.log("Dados de demonstração inseridos. Logins demo: vinicio@demo.local / bettina@demo.local, senha cegente2027");
}

// RESET_DEMO=1 apaga TODOS os dados de negócio (mantém usuários) e recria a demonstração.
// Só para a fase de testes: nunca deixar ligado com dados reais.
if (process.env.RESET_DEMO === "1") {
  await db.execute(sql`truncate attendance, checklist_items, sessions, enrollments, classes, activities, deals, goals, contacts, companies, pipeline_stages, checklist_template_items restart identity cascade`);
  console.log("Dados de negócio apagados (RESET_DEMO).");
}

await base();
if (process.argv.includes("--demo") || process.env.SEED_DEMO === "1" || process.env.RESET_DEMO === "1") await demo();
await pg.end();
console.log("Seed concluído.");
