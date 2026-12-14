export { brl } from "@shared/rules";

export function dateBR(v: string | Date | null | undefined, opts: Intl.DateTimeFormatOptions = { day: "2-digit", month: "2-digit", year: "2-digit" }) {
  if (!v) return "";
  const d = typeof v === "string" ? new Date(v.length === 10 ? v + "T12:00:00" : v) : v;
  return d.toLocaleDateString("pt-BR", opts);
}

export function dayMonth(v: string | Date | null | undefined) {
  return dateBR(v, { day: "2-digit", month: "short" }).replace(".", "");
}

export function todayIso() {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export function daysSince(v: string | Date) {
  const d = typeof v === "string" ? new Date(v) : v;
  return Math.floor((Date.now() - d.getTime()) / 86_400_000);
}

export function relDue(v: string | Date | null | undefined) {
  if (!v) return "";
  const d = typeof v === "string" ? new Date(v.length === 10 ? v + "T12:00:00" : v) : v;
  const t = new Date(); t.setHours(0, 0, 0, 0);
  const dd = new Date(d); dd.setHours(0, 0, 0, 0);
  const n = Math.round((dd.getTime() - t.getTime()) / 86_400_000);
  if (n === 0) return "hoje";
  if (n === 1) return "amanhã";
  if (n === -1) return "ontem";
  return n < 0 ? `há ${-n} dias` : `em ${n} dias`;
}

export const STATUS_LABEL: Record<string, string> = {
  planejada: "Planejada", inscricoes: "Inscrições abertas", em_andamento: "Em andamento", concluida: "Concluída", cancelada: "Cancelada",
  planejado: "Planejado", confirmado: "Confirmado", realizado: "Realizado", cancelado: "Cancelado",
  inscrito: "Inscrito", ativo: "Ativo", concluido: "Concluído", desistente: "Desistente",
  novo: "Novo", renovacao: "Renovação", upsell: "Upsell", cross: "Cross-sell",
  admin: "Administrador", comercial: "Comercial", operacao: "Operação",
  nota: "Nota", ligacao: "Ligação", email: "E-mail", whatsapp: "WhatsApp", reuniao: "Reunião", tarefa: "Tarefa", etapa: "Etapa",
};
