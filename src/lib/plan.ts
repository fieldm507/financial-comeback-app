import type { PayFrequency } from "@/lib/constants";
import { nearestDollar } from "@/lib/money";

export function paychecksPerYear(frequency: PayFrequency) {
  switch (frequency) {
    case "weekly":
      return 52;
    case "biweekly":
      return 26;
    case "semimonthly":
      return 24;
    case "monthly":
      return 12;
  }
}

export function perPaycheckCents(monthlyCents: number, frequency: PayFrequency) {
  return Math.round((monthlyCents * 12) / paychecksPerYear(frequency));
}

export function monthlyIncomeFromPaycheck(paycheckCents: number, frequency: PayFrequency) {
  const cents = Math.round((paycheckCents * paychecksPerYear(frequency)) / 12);
  return Math.round(cents / 100) * 100;
}

export function transferPlan(input: {
  paycheckCents: number;
  frequency: PayFrequency;
  billCents: number;
  personalCents: number;
  cushionCents: number;
  crushCents: number;
}) {
  const recurring = nearestDollar(
    perPaycheckCents(input.billCents + input.crushCents, input.frequency),
  );
  const personal = nearestDollar(perPaycheckCents(input.personalCents, input.frequency));
  const savings = nearestDollar(perPaycheckCents(input.cushionCents, input.frequency));
  return {
    recurring,
    personal,
    savings,
    leftover: input.paycheckCents - recurring - personal - savings,
  };
}

export type CushionStep = {
  months: 1 | 3 | 6;
  targetCents: number;
  reached: boolean;
};

export function cushionProgress(coverCents: number, savedCents: number) {
  const steps: CushionStep[] = ([1, 3, 6] as const).map((months) => ({
    months,
    targetCents: Math.max(0, coverCents) * months,
    reached: coverCents > 0 && savedCents >= coverCents * months,
  }));
  const current = steps.find((step) => !step.reached) ?? null;
  return {
    steps,
    current,
    complete: coverCents > 0 && current == null,
    coverCents,
    savedCents,
  };
}
