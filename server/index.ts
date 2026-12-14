import "./env";
import express from "express";
import cookieParser from "cookie-parser";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { appRouter } from "./routers";
import { createContext } from "./trpc";

const app = express();
app.set("trust proxy", 1);
app.use(express.json({ limit: "2mb" }));
app.use(cookieParser());

app.get("/api/health", (_req, res) => res.json({ ok: true }));
app.use("/api/trpc", createExpressMiddleware({ router: appRouter, createContext }));

if (process.env.NODE_ENV === "production") {
  const dir = path.dirname(fileURLToPath(import.meta.url));
  const pub = path.join(dir, "public");
  app.use(express.static(pub, { maxAge: "1h", index: false }));
  app.get(/^(?!\/api).*/, (_req, res) => res.sendFile(path.join(pub, "index.html")));
}

const port = Number(process.env.PORT ?? 3000);
app.listen(port, () => console.log(`Gestor Cegente na porta ${port}`));
