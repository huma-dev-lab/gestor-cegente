import { sql } from "drizzle-orm";
import { ENDED_COLOR, products } from "./schema";

/** Cor da formação; encerrada = vermelho. */
export const productColor = () => sql<string>`case when ${products.active} then ${products.color} else ${ENDED_COLOR} end`;
