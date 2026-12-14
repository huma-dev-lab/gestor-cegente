import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { asc, eq } from "drizzle-orm";
import { router, protectedProcedure } from "../trpc";
import { db } from "../db";
import { classes, materials, products } from "../schema";

const kind = z.enum(["cracha", "certificado", "fichario", "apostila", "apresentacao", "carta", "foto", "outro"]);
const url = z.string().trim().url().max(500);

export const materialsRouter = router({
  /** Biblioteca de uma formação. */
  library: protectedProcedure.input(z.object({ productId: z.number() })).query(async ({ input }) => {
    const [product] = await db.select().from(products).where(eq(products.id, input.productId));
    if (!product) throw new TRPCError({ code: "NOT_FOUND" });
    const items = await db.select().from(materials).where(eq(materials.productId, input.productId)).orderBy(asc(materials.sortOrder), asc(materials.id));
    return { product, items };
  }),

  /** Galeria da turma + modelos da formação dela. */
  forClass: protectedProcedure.input(z.object({ classId: z.number() })).query(async ({ input }) => {
    const [cls] = await db.select().from(classes).where(eq(classes.id, input.classId));
    if (!cls) throw new TRPCError({ code: "NOT_FOUND" });
    const [product] = await db.select().from(products).where(eq(products.id, cls.productId));
    const [gallery, library] = await Promise.all([
      db.select().from(materials).where(eq(materials.classId, cls.id)).orderBy(asc(materials.sortOrder), asc(materials.id)),
      db.select().from(materials).where(eq(materials.productId, cls.productId)).orderBy(asc(materials.sortOrder), asc(materials.id)),
    ]);
    return { classFolder: cls.driveFolderUrl, product, gallery, library };
  }),

  save: protectedProcedure
    .input(
      z.object({
        id: z.number().optional(),
        productId: z.number().nullable().optional(),
        classId: z.number().nullable().optional(),
        kind,
        title: z.string().trim().min(1).max(200),
        url,
        year: z.number().int().min(2000).max(2100).nullable().optional(),
        notes: z.string().trim().max(2000).nullable().optional(),
      }),
    )
    .mutation(async ({ input }) => {
      const { id, ...data } = input;
      if (id) return (await db.update(materials).set(data).where(eq(materials.id, id)).returning())[0];
      if (!data.productId === !data.classId) throw new TRPCError({ code: "BAD_REQUEST", message: "Informe a formação ou a turma." });
      return (await db.insert(materials).values(data).returning())[0];
    }),

  remove: protectedProcedure.input(z.object({ id: z.number() })).mutation(async ({ input }) => {
    await db.delete(materials).where(eq(materials.id, input.id));
    return { ok: true };
  }),

  /** Pasta do Drive da formação ou da turma. */
  setFolder: protectedProcedure
    .input(z.union([z.object({ productId: z.number(), url: url.nullable() }), z.object({ classId: z.number(), url: url.nullable() })]))
    .mutation(async ({ input }) => {
      if ("productId" in input) await db.update(products).set({ driveFolderUrl: input.url }).where(eq(products.id, input.productId));
      else await db.update(classes).set({ driveFolderUrl: input.url }).where(eq(classes.id, input.classId));
      return { ok: true };
    }),
});
