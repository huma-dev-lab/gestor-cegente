// Aplica as migrações pendentes (roda antes do servidor no Railway).
import "./env";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { db, sql } from "./db";

const here = path.dirname(fileURLToPath(import.meta.url));
const folder = path.resolve(here, "..", "drizzle");
await migrate(db, { migrationsFolder: folder });
await sql.end();
console.log("Migrações aplicadas.");
