import {
  pgTable,
  pgEnum,
  serial,
  integer,
  text,
  varchar,
  boolean,
  timestamp,
  date,
  numeric,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";

const createdAt = () => timestamp("created_at", { withTimezone: true }).defaultNow().notNull();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true }).defaultNow().notNull().$onUpdate(() => new Date());

/* ---------- Pessoas do time ---------- */

export const roleEnum = pgEnum("role", ["admin", "comercial", "operacao"]);

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 120 }).notNull(),
  email: varchar("email", { length: 180 }).notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: roleEnum("role").notNull().default("comercial"),
  active: boolean("active").notNull().default(true),
  createdAt: createdAt(),
});

/* ---------- Cadastros ---------- */

/** Formações / programas que o Cegente vende (GP, Conecta, Fórum, In Company...). */
export const products = pgTable("products", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 120 }).notNull(),
  code: varchar("code", { length: 20 }).notNull().unique(),
  color: varchar("color", { length: 9 }).notNull().default("#3B5BFF"),
  defaultPrice: numeric("default_price", { precision: 12, scale: 2 }),
  active: boolean("active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  /** Pasta da formação no Drive (modelos de crachá, certificado, apresentação...). */
  driveFolderUrl: varchar("drive_folder_url", { length: 500 }),
});

export const companies = pgTable("companies", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 180 }).notNull(),
  cnpj: varchar("cnpj", { length: 20 }),
  city: varchar("city", { length: 120 }),
  segment: varchar("segment", { length: 120 }),
  size: varchar("size", { length: 40 }),
  website: varchar("website", { length: 200 }),
  notes: text("notes"),
  ownerId: integer("owner_id").references(() => users.id),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/** Pessoas: decisores B2B, alunos, indicações. Um contato pode não ter empresa (aluno PF). */
export const contacts = pgTable(
  "contacts",
  {
    id: serial("id").primaryKey(),
    name: varchar("name", { length: 180 }).notNull(),
    email: varchar("email", { length: 180 }),
    phone: varchar("phone", { length: 40 }),
    jobTitle: varchar("job_title", { length: 120 }),
    companyId: integer("company_id").references(() => companies.id, { onDelete: "set null" }),
    notes: text("notes"),
    /* Ficha de inscrição do aluno */
    cpf: varchar("cpf", { length: 14 }),
    birthDate: date("birth_date"),
    cep: varchar("cep", { length: 10 }),
    street: varchar("street", { length: 200 }),
    complement: varchar("complement", { length: 120 }),
    district: varchar("district", { length: 120 }),
    city: varchar("city", { length: 120 }),
    state: varchar("state", { length: 2 }),
    badgeName: varchar("badge_name", { length: 80 }),
    social: varchar("social", { length: 200 }),
    area: varchar("area", { length: 120 }),
    /** Quando aceitou o termo de uso de imagem e dados (LGPD). */
    consentAt: timestamp("consent_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("contacts_company_idx").on(t.companyId), index("contacts_cpf_idx").on(t.cpf), index("contacts_email_idx").on(t.email)],
);

/* ---------- CRM ---------- */

export const stageKindEnum = pgEnum("stage_kind", ["aberto", "ganho", "perdido"]);

/** Funis: novos clientes (prospecção), carteira (recompra) e In Company (projeto sob medida). */
export const pipelineEnum = pgEnum("pipeline", ["novos", "carteira", "incompany"]);

/** Etapas de cada funil. Valem para todos os produtos; o filtro por produto vem do negócio. */
export const pipelineStages = pgTable("pipeline_stages", {
  id: serial("id").primaryKey(),
  pipeline: pipelineEnum("pipeline").notNull().default("novos"),
  name: varchar("name", { length: 80 }).notNull(),
  kind: stageKindEnum("kind").notNull().default("aberto"),
  probability: integer("probability").notNull().default(0),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const dealTypeEnum = pgEnum("deal_type", ["novo", "renovacao", "upsell", "cross"]);

export const deals = pgTable(
  "deals",
  {
    id: serial("id").primaryKey(),
    title: varchar("title", { length: 200 }).notNull(),
    pipeline: pipelineEnum("pipeline").notNull().default("novos"),
    companyId: integer("company_id").references(() => companies.id, { onDelete: "set null" }),
    contactId: integer("contact_id").references(() => contacts.id, { onDelete: "set null" }),
    productId: integer("product_id").references(() => products.id),
    stageId: integer("stage_id")
      .references(() => pipelineStages.id)
      .notNull(),
    ownerId: integer("owner_id").references(() => users.id),
    type: dealTypeEnum("type").notNull().default("novo"),
    value: numeric("value", { precision: 12, scale: 2 }).notNull().default("0"),
    seats: integer("seats").notNull().default(1),
    source: varchar("source", { length: 80 }),
    expectedClose: date("expected_close"),
    lostReason: text("lost_reason"),
    notes: text("notes"),
    /** Turma em que as vagas vendidas entram quando o negócio é ganho. */
    classId: integer("class_id"),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    stageChangedAt: timestamp("stage_changed_at", { withTimezone: true }).defaultNow().notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("deals_stage_idx").on(t.stageId), index("deals_product_idx").on(t.productId)],
);

export const activityTypeEnum = pgEnum("activity_type", [
  "nota",
  "ligacao",
  "email",
  "whatsapp",
  "reuniao",
  "tarefa",
  "etapa",
]);

/** Histórico e próximas ações de um negócio, empresa ou contato. */
export const activities = pgTable(
  "activities",
  {
    id: serial("id").primaryKey(),
    type: activityTypeEnum("type").notNull().default("nota"),
    text: text("text").notNull(),
    dealId: integer("deal_id").references(() => deals.id, { onDelete: "cascade" }),
    companyId: integer("company_id").references(() => companies.id, { onDelete: "cascade" }),
    contactId: integer("contact_id").references(() => contacts.id, { onDelete: "cascade" }),
    ownerId: integer("owner_id").references(() => users.id),
    dueAt: timestamp("due_at", { withTimezone: true }),
    doneAt: timestamp("done_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("activities_deal_idx").on(t.dealId), index("activities_due_idx").on(t.dueAt)],
);

/* ---------- Treinamentos ---------- */

export const classStatusEnum = pgEnum("class_status", ["planejada", "inscricoes", "em_andamento", "concluida", "cancelada"]);

export const classes = pgTable("classes", {
  id: serial("id").primaryKey(),
  productId: integer("product_id")
    .references(() => products.id)
    .notNull(),
  name: varchar("name", { length: 160 }).notNull(),
  city: varchar("city", { length: 120 }),
  startDate: date("start_date"),
  endDate: date("end_date"),
  capacity: integer("capacity").notNull().default(30),
  status: classStatusEnum("status").notNull().default("planejada"),
  /** Frequência mínima (%) para certificado. */
  minAttendance: integer("min_attendance").notNull().default(75),
  notes: text("notes"),
  /** Pasta da turma no Drive (crachás com nomes, fotos, certificados gerados). */
  driveFolderUrl: varchar("drive_folder_url", { length: 500 }),
  /** Link público da ficha de inscrição (/inscricao/<token>). */
  signupToken: varchar("signup_token", { length: 40 }).unique(),
  signupOpen: boolean("signup_open").notNull().default(true),
  createdAt: createdAt(),
});

export const enrollmentStatusEnum = pgEnum("enrollment_status", ["inscrito", "ativo", "concluido", "desistente"]);

export const enrollments = pgTable(
  "enrollments",
  {
    id: serial("id").primaryKey(),
    classId: integer("class_id")
      .references(() => classes.id, { onDelete: "cascade" })
      .notNull(),
    contactId: integer("contact_id")
      .references(() => contacts.id)
      .notNull(),
    companyId: integer("company_id").references(() => companies.id, { onDelete: "set null" }),
    dealId: integer("deal_id").references(() => deals.id, { onDelete: "set null" }),
    status: enrollmentStatusEnum("status").notNull().default("inscrito"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("enrollments_class_contact_uq").on(t.classId, t.contactId)],
);

export const sessionStatusEnum = pgEnum("session_status", ["planejado", "confirmado", "realizado", "cancelado"]);

/** Encontros presenciais/online de uma turma. */
export const sessions = pgTable("sessions", {
  id: serial("id").primaryKey(),
  classId: integer("class_id")
    .references(() => classes.id, { onDelete: "cascade" })
    .notNull(),
  title: varchar("title", { length: 160 }).notNull(),
  date: date("date").notNull(),
  startTime: varchar("start_time", { length: 5 }),
  endTime: varchar("end_time", { length: 5 }),
  venue: varchar("venue", { length: 180 }),
  speaker: varchar("speaker", { length: 160 }),
  status: sessionStatusEnum("status").notNull().default("planejado"),
  notes: text("notes"),
  createdAt: createdAt(),
});

export const checklistScopeEnum = pgEnum("checklist_scope", ["turma", "encontro"]);
export const checklistAnchorEnum = pgEnum("checklist_anchor", ["inicio", "fim"]);

/**
 * Modelo de checklist por formação (productId nulo = modelo padrão).
 * scope "turma": tarefas de preparação/encerramento da turma, com prazo contado do início ou do fim dela.
 * scope "encontro": tarefas de cada encontro, com prazo contado da data do encontro.
 */
export const checklistTemplateItems = pgTable("checklist_template_items", {
  id: serial("id").primaryKey(),
  productId: integer("product_id").references(() => products.id, { onDelete: "cascade" }),
  scope: checklistScopeEnum("scope").notNull().default("encontro"),
  anchor: checklistAnchorEnum("anchor").notNull().default("inicio"),
  text: varchar("text", { length: 240 }).notNull(),
  /** Dias em relação à âncora: -30 = 30 dias antes, 2 = 2 dias depois. */
  offsetDays: integer("offset_days").notNull().default(0),
  area: varchar("area", { length: 60 }),
  sortOrder: integer("sort_order").notNull().default(0),
});

/** Tarefa real: de um encontro (sessionId) ou da turma (classId). */
export const checklistItems = pgTable(
  "checklist_items",
  {
    id: serial("id").primaryKey(),
    sessionId: integer("session_id").references(() => sessions.id, { onDelete: "cascade" }),
    classId: integer("class_id").references(() => classes.id, { onDelete: "cascade" }),
    anchor: checklistAnchorEnum("anchor").notNull().default("inicio"),
    text: varchar("text", { length: 240 }).notNull(),
    area: varchar("area", { length: 60 }),
    dueDate: date("due_date"),
    ownerId: integer("owner_id").references(() => users.id),
    doneAt: timestamp("done_at", { withTimezone: true }),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (t) => [index("checklist_session_idx").on(t.sessionId), index("checklist_class_idx").on(t.classId)],
);

export const attendance = pgTable(
  "attendance",
  {
    id: serial("id").primaryKey(),
    sessionId: integer("session_id")
      .references(() => sessions.id, { onDelete: "cascade" })
      .notNull(),
    enrollmentId: integer("enrollment_id")
      .references(() => enrollments.id, { onDelete: "cascade" })
      .notNull(),
    present: boolean("present").notNull(),
  },
  (t) => [uniqueIndex("attendance_uq").on(t.sessionId, t.enrollmentId)],
);

/* ---------- Metas ---------- */

/** Meta de vendas por formação e mês (productId nulo = meta geral). */
export const goals = pgTable(
  "goals",
  {
    id: serial("id").primaryKey(),
    productId: integer("product_id").references(() => products.id, { onDelete: "cascade" }),
    /** Primeiro dia do mês, ex.: 2027-03-01. */
    month: date("month").notNull(),
    value: numeric("value", { precision: 12, scale: 2 }).notNull().default("0"),
    seats: integer("seats").notNull().default(0),
  },
  (t) => [uniqueIndex("goals_product_month_uq").on(t.productId, t.month)],
);

/** Meta anual de vagas por formação (ex.: 2027 GP = 30, super meta 40). */
export const annualGoals = pgTable(
  "annual_goals",
  {
    id: serial("id").primaryKey(),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    year: integer("year").notNull(),
    seats: integer("seats").notNull().default(0),
    /** Super meta (vazio = sem super meta). */
    superSeats: integer("super_seats"),
  },
  (t) => [uniqueIndex("annual_goals_product_year_uq").on(t.productId, t.year)],
);

/* ---------- Materiais (biblioteca da formação e galeria da turma) ---------- */

export const materialKindEnum = pgEnum("material_kind", ["cracha", "certificado", "fichario", "apostila", "apresentacao", "carta", "foto", "outro"]);

/** Arquivo no Drive. productId = modelo da formação (biblioteca); classId = material daquela turma (galeria). */
export const materials = pgTable(
  "materials",
  {
    id: serial("id").primaryKey(),
    productId: integer("product_id").references(() => products.id, { onDelete: "cascade" }),
    classId: integer("class_id").references(() => classes.id, { onDelete: "cascade" }),
    kind: materialKindEnum("kind").notNull().default("outro"),
    title: varchar("title", { length: 200 }).notNull(),
    url: varchar("url", { length: 500 }).notNull(),
    year: integer("year"),
    notes: text("notes"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [index("materials_product_idx").on(t.productId), index("materials_class_idx").on(t.classId)],
);

/** Cor da formação nas listas: formação encerrada (inativa) aparece sempre em vermelho. */
export const ENDED_COLOR = "#D8453B";
