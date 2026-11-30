import { addMonths, monthBounds } from "@/lib/dates";

export const PATH_STEPS = [
  { step: 1, title: "Open your four accounts" },
  { step: 2, title: "Build your budget" },
  { step: 3, title: "Stay inside the plan" },
  { step: 4, title: "Save one month" },
  { step: 5, title: "Crush the debt" },
] as const;

export type PathLine = {
  id: string;
  bucket: string;
  plannedCents: number;
};

export function activeStep(completedThrough: number) {
  const done = clampStep(completedThrough);
  return Math.min(5, done + 1);
}

export function canViewStep(step: number, completedThrough: number) {
  if (!Number.isInteger(step) || step < 1 || step > 5) return false;
  return step <= activeStep(completedThrough);
}

export function step1Ready(openCount: number) {
  return openCount >= 4;
}

export function step2Ready(incomeCents: number, leftToAssignCents: number) {
  return incomeCents > 0 && leftToAssignCents === 0;
}

export function step4Ready(savedCents: number, coverCents: number) {
  return coverCents > 0 && savedCents >= coverCents;
}

export function oneMonthLater(iso: string) {
  const year = Number(iso.slice(0, 4));
  const month = Number(iso.slice(5, 7));
  const day = Number(iso.slice(8, 10));
  const next = addMonths(year, month, 1);
  const lastDay = Number(monthBounds(next.year, next.month).end.slice(8, 10));
  const clamped = Math.min(day, lastDay);
  return `${next.year}-${String(next.month).padStart(2, "0")}-${String(clamped).padStart(2, "0")}`;
}

export function fullMonthHasPassed(startedOn: string, today: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startedOn) || !/^\d{4}-\d{2}-\d{2}$/.test(today)) return false;
  return today >= oneMonthLater(startedOn);
}

export function step3OfferReady(input: {
  startedOn: string;
  today: string;
  overspentCategories: number;
}) {
  return fullMonthHasPassed(input.startedOn, input.today) && input.overspentCategories === 0;
}

export function savingsEta(input: {
  savedCents: number;
  targetCents: number;
  monthlyCents: number;
  year: number;
  month: number;
}) {
  const leftCents = Math.max(0, input.targetCents - input.savedCents);
  if (input.targetCents <= 0) {
    return { reached: false, leftCents, months: null as number | null, year: input.year, month: input.month };
  }
  if (leftCents === 0) {
    return { reached: true, leftCents: 0, months: 0, year: input.year, month: input.month };
  }
  if (input.monthlyCents <= 0) {
    return { reached: false, leftCents, months: null, year: input.year, month: input.month };
  }
  const months = Math.ceil(leftCents / input.monthlyCents);
  const when = addMonths(input.year, input.month, Math.max(0, months - 1));
  return { reached: false, leftCents, months, year: when.year, month: when.month };
}

/** During the minimums-only steps, Crush dollars move onto Cushion. */
export function routeExtraToCushion<T extends PathLine>(lines: T[]) {
  const crush = lines.filter((line) => line.bucket === "crush");
  const movedCents = crush.reduce((total, line) => total + Math.max(0, line.plannedCents), 0);
  if (movedCents === 0) return { movedCents: 0, lines, needsCushionLine: false };
  const cushion = lines.find((line) => line.bucket === "cushion");
  if (!cushion) {
    return {
      movedCents,
      needsCushionLine: true,
      lines: lines.map((line) => (line.bucket === "crush" ? { ...line, plannedCents: 0 } : line)),
    };
  }
  return {
    movedCents,
    needsCushionLine: false,
    lines: lines.map((line) => {
      if (line.bucket === "crush") return { ...line, plannedCents: 0 };
      if (line.id === cushion.id) return { ...line, plannedCents: line.plannedCents + movedCents };
      return line;
    }),
  };
}

export function minimumsOnlyPhase(completedThrough: number) {
  return completedThrough === 2 || completedThrough === 3;
}

function clampStep(value: number) {
  if (!Number.isInteger(value) || value < 0) return 0;
  return Math.min(5, value);
}
