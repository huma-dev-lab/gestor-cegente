import { and, asc, eq, isNull } from "drizzle-orm";
import { db } from "./db";
import { checklistItems, checklistTemplateItems } from "./schema";
import { checklistDueDate } from "../shared/rules";

/** Modelo da formação; se ela não tiver nenhum item naquele escopo, usa o modelo padrão. */
async function templateFor(productId: number, scope: "turma" | "encontro") {
  const own = await db
    .select()
    .from(checklistTemplateItems)
    .where(and(eq(checklistTemplateItems.productId, productId), eq(checklistTemplateItems.scope, scope)))
    .orderBy(asc(checklistTemplateItems.sortOrder));
  if (own.length) return own;
  const anyOwn = await db.select({ id: checklistTemplateItems.id }).from(checklistTemplateItems).where(eq(checklistTemplateItems.productId, productId)).limit(1);
  // Formação com modelo próprio só de um escopo (ex.: Seminário do Agro sem tarefas por encontro): não herda o padrão.
  if (anyOwn.length) return [];
  return db
    .select()
    .from(checklistTemplateItems)
    .where(and(isNull(checklistTemplateItems.productId), eq(checklistTemplateItems.scope, scope)))
    .orderBy(asc(checklistTemplateItems.sortOrder));
}

export async function applyClassTemplate(cls: { id: number; productId: number; startDate: string | null; endDate: string | null }) {
  const tpl = await templateFor(cls.productId, "turma");
  if (!tpl.length) return 0;
  await db.insert(checklistItems).values(
    tpl.map((t, i) => {
      const base = t.anchor === "fim" ? cls.endDate ?? cls.startDate : cls.startDate;
      return { classId: cls.id, anchor: t.anchor, text: t.text, area: t.area, dueDate: base ? checklistDueDate(base, t.offsetDays) : null, sortOrder: i };
    }),
  );
  return tpl.length;
}

export async function applySessionTemplate(session: { id: number; date: string }, productId: number) {
  const tpl = await templateFor(productId, "encontro");
  if (!tpl.length) return 0;
  await db.insert(checklistItems).values(
    tpl.map((t, i) => ({ sessionId: session.id, text: t.text, area: t.area, dueDate: checklistDueDate(session.date, t.offsetDays), sortOrder: i })),
  );
  return tpl.length;
}
