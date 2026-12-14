import { describe, it, expect } from "vitest";
import { checklistDueDate, checklistState, attendanceRate, certificateEligible, funnelSummary, seatsLeft } from "./rules";

describe("checklist", () => {
  it("calcula prazo relativo ao encontro", () => {
    expect(checklistDueDate("2027-03-10", -30)).toBe("2027-02-08");
    expect(checklistDueDate("2027-03-10", 2)).toBe("2027-03-12");
  });
  it("classifica estado", () => {
    expect(checklistState({ dueDate: "2027-01-01", doneAt: null }, "2027-01-05")).toBe("atrasado");
    expect(checklistState({ dueDate: "2027-01-08", doneAt: null }, "2027-01-05")).toBe("esta_semana");
    expect(checklistState({ dueDate: "2027-02-08", doneAt: null }, "2027-01-05")).toBe("em_dia");
    expect(checklistState({ dueDate: "2027-01-01", doneAt: new Date() }, "2027-01-05")).toBe("feito");
  });
});

describe("frequência", () => {
  it("calcula taxa e certificado", () => {
    expect(attendanceRate(3, 4)).toBe(75);
    expect(attendanceRate(0, 0)).toBe(0);
    expect(certificateEligible(75, 75, 4, 4)).toBe(true);
    expect(certificateEligible(100, 75, 3, 4)).toBe(false);
    expect(certificateEligible(50, 75, 4, 4)).toBe(false);
  });
});

describe("funil", () => {
  it("resume valores", () => {
    const s = funnelSummary([
      { value: 10000, stageKind: "aberto", probability: 50 },
      { value: 20000, stageKind: "ganho", probability: 100 },
      { value: 5000, stageKind: "perdido", probability: 0 },
      { value: 8000, stageKind: "ganho", probability: 100 },
    ]);
    expect(s.open).toBe(10000);
    expect(s.weighted).toBe(5000);
    expect(s.won).toBe(28000);
    expect(s.conversion).toBe(67);
  });
  it("vagas", () => {
    expect(seatsLeft(25, 28)).toBe(0);
    expect(seatsLeft(30, 12)).toBe(18);
  });
});

import { isStale, goalProgress, crossSellSuggestions } from "./rules";
describe("resultados", () => {
  it("parado", () => {
    expect(isStale("2027-01-01T00:00:00Z", new Date("2027-01-20T00:00:00Z"))).toBe(true);
    expect(isStale("2027-01-10T00:00:00Z", new Date("2027-01-20T00:00:00Z"))).toBe(false);
  });
  it("meta", () => {
    expect(goalProgress(50, 200)).toEqual({ pct: 25, missing: 150 });
    expect(goalProgress(300, 200)).toEqual({ pct: 100, missing: 0 });
  });
  it("cross-sell", () => {
    expect(crossSellSuggestions([1], [{ id: 2, sortOrder: 2, active: true }, { id: 1, sortOrder: 1, active: true }, { id: 3, sortOrder: 0, active: false }])).toEqual([2]);
  });
});

import { recompraDueDate } from "./rules";
describe("recompra", () => {
  it("usa fim da turma menos 30 dias", () => {
    expect(recompraDueDate(new Date("2027-01-10T12:00:00Z"), "2027-06-30").toISOString().slice(0, 10)).toBe("2027-05-31");
  });
  it("sem turma ou turma acabando: +60 dias", () => {
    expect(recompraDueDate(new Date("2027-01-10T12:00:00Z"), null).toISOString().slice(0, 10)).toBe("2027-03-11");
    expect(recompraDueDate(new Date("2027-01-10T12:00:00Z"), "2027-01-20").toISOString().slice(0, 10)).toBe("2027-03-11");
  });
});
