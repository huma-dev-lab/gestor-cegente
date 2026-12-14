/** Regras de negócio puras, usadas no servidor e na tela. */

export type StageKind = "aberto" | "ganho" | "perdido";

export function addDays(isoDate: string, days: number): string {
  const d = new Date(isoDate + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Prazo de uma tarefa do checklist a partir da data do encontro. */
export function checklistDueDate(sessionDate: string, offsetDays: number): string {
  return addDays(sessionDate, offsetDays);
}

export type ChecklistState = "feito" | "atrasado" | "esta_semana" | "em_dia";

export function checklistState(item: { dueDate: string | null; doneAt: Date | string | null }, today: string): ChecklistState {
  if (item.doneAt) return "feito";
  if (!item.dueDate) return "em_dia";
  if (item.dueDate < today) return "atrasado";
  if (item.dueDate <= addDays(today, 7)) return "esta_semana";
  return "em_dia";
}

/** Frequência de um aluno: presenças / encontros já realizados. */
export function attendanceRate(presentCount: number, heldSessions: number): number {
  if (heldSessions <= 0) return 0;
  return Math.round((presentCount / heldSessions) * 100);
}

export function certificateEligible(rate: number, minAttendance: number, heldSessions: number, totalSessions: number): boolean {
  return totalSessions > 0 && heldSessions >= totalSessions && rate >= minAttendance;
}

export interface DealLike {
  value: number;
  stageKind: StageKind;
  probability: number;
}

/** Totais do funil: em aberto, previsão ponderada, ganhos, perdidos e conversão. */
export function funnelSummary(deals: DealLike[]) {
  let open = 0, weighted = 0, won = 0, lost = 0, wonCount = 0, lostCount = 0, openCount = 0;
  for (const d of deals) {
    if (d.stageKind === "aberto") {
      open += d.value;
      weighted += (d.value * d.probability) / 100;
      openCount++;
    } else if (d.stageKind === "ganho") {
      won += d.value;
      wonCount++;
    } else {
      lost += d.value;
      lostCount++;
    }
  }
  const closed = wonCount + lostCount;
  return {
    open, weighted: Math.round(weighted * 100) / 100, won, lost,
    openCount, wonCount, lostCount,
    conversion: closed ? Math.round((wonCount / closed) * 100) : 0,
  };
}

/** Vagas livres numa turma. */
export function seatsLeft(capacity: number, enrolled: number) {
  return Math.max(0, capacity - enrolled);
}

export function brl(n: number | string | null | undefined): string {
  const v = typeof n === "string" ? Number(n) : n ?? 0;
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
}

/** Negócio parado: sem mudar de etapa há mais de N dias. */
export function isStale(stageChangedAt: Date | string, today: Date, days = 14): boolean {
  const d = typeof stageChangedAt === "string" ? new Date(stageChangedAt) : stageChangedAt;
  return (today.getTime() - d.getTime()) / 86_400_000 > days;
}

/** Progresso de meta em % (limitado a 100 para a barra) e quanto falta. */
export function goalProgress(achieved: number, target: number) {
  if (target <= 0) return { pct: 0, missing: 0 };
  return { pct: Math.min(100, Math.round((achieved / target) * 100)), missing: Math.max(0, target - achieved) };
}

/**
 * Oportunidades de cross/upsell: formações que a empresa ainda não comprou,
 * na ordem da trilha de produtos (sortOrder).
 */
export function crossSellSuggestions(boughtProductIds: number[], products: { id: number; sortOrder: number; active: boolean }[]) {
  const bought = new Set(boughtProductIds);
  return products.filter((p) => p.active && !bought.has(p.id)).sort((a, b) => a.sortOrder - b.sortOrder).map((p) => p.id);
}

/**
 * Quando puxar a conversa de recompra: 30 dias antes do fim da turma comprada
 * (se ainda estiver no futuro), senão 60 dias depois do ganho.
 */
export function recompraDueDate(wonAt: Date, classEnd: string | null): Date {
  if (classEnd) {
    const d = new Date(classEnd + "T12:00:00Z");
    d.setUTCDate(d.getUTCDate() - 30);
    if (d.getTime() > wonAt.getTime() + 7 * 86_400_000) return d;
  }
  return new Date(wonAt.getTime() + 60 * 86_400_000);
}

export type Pipeline = "novos" | "carteira" | "incompany";
export const PIPELINE_LABEL: Record<Pipeline, string> = { novos: "Novos clientes", carteira: "Recompra", incompany: "In Company" };
