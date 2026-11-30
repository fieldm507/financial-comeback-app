export const APP_NAME = "Financial Comeback";
export const BRAND_LINE = "Financial Comeback with Mark";
export const PRICE_LABEL = "$9";
export const TRIAL_DAYS = 30;
export const DEFAULT_SMALL_DEBT_CENTS = 200_000;
export const MAX_CENTS = 1_000_000_000;

export type PayFrequency = "weekly" | "biweekly" | "semimonthly" | "monthly";
export type Bucket = "cover" | "cushion" | "crush";
export type LineGroup = "bill" | "personal" | "savings" | "extra";

export const FREQUENCIES: { id: PayFrequency; label: string; help: string }[] = [
  { id: "weekly", label: "Every week", help: "52 paychecks a year" },
  { id: "biweekly", label: "Every two weeks", help: "26 paychecks a year" },
  { id: "semimonthly", label: "Twice a month", help: "Like the 1st and the 15th" },
  { id: "monthly", label: "Once a month", help: "12 paychecks a year" },
];

export const BILL_SUGGESTIONS = [
  "Rent",
  "Electric",
  "Water",
  "Heat",
  "Internet",
  "Phone",
  "Car insurance",
  "Health insurance",
  "Childcare",
];

export const LIFE_DEFAULTS = ["Groceries", "Gas", "Date night", "Gifts"];

export const LIFE_SUGGESTIONS = [
  "Personal care",
  "Eating out",
  "Kids",
  "Pets",
  "Fun money",
  "Medicine",
];

export const BUCKETS: Record<
  Bucket,
  { title: string; hint: string; tone: string }
> = {
  cover: {
    title: "Cover",
    hint: "Bills and the spending you still get to do. Groceries, gas, date night, and gifts count.",
    tone: "cover",
  },
  cushion: {
    title: "Cushion",
    hint: "Savings. First one month of expenses, then three, then six.",
    tone: "cushion",
  },
  crush: {
    title: "Crush",
    hint: "Extra money on debt, on top of the minimums in Cover.",
    tone: "crush",
  },
};

export function frequencyLabel(id: string) {
  return FREQUENCIES.find((item) => item.id === id)?.label ?? "Every two weeks";
}

export function isPayFrequency(value: string): value is PayFrequency {
  return FREQUENCIES.some((item) => item.id === value);
}
