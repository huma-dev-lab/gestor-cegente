import { router } from "../trpc";
import { authRouter, dashboardRouter, settingsRouter } from "./core";
import { activitiesRouter, companiesRouter, contactsRouter, dealsRouter } from "./crm";
import { classesRouter, sessionsRouter } from "./training";
import { materialsRouter } from "./materials";

export const appRouter = router({
  auth: authRouter,
  settings: settingsRouter,
  dashboard: dashboardRouter,
  companies: companiesRouter,
  contacts: contactsRouter,
  deals: dealsRouter,
  activities: activitiesRouter,
  classes: classesRouter,
  sessions: sessionsRouter,
  materials: materialsRouter,
});

export type AppRouter = typeof appRouter;
