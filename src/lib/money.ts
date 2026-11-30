import { MAX_CENTS } from "@/lib/constants";

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

export function formatMoney(cents: number) {
  const sign = cents < 0 ? "-" : "";
  return sign + money.format(Math.abs(cents) / 100);
}

export function centsToInput(cents: number) {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  const dollars = Math.floor(abs / 100);
  const rem = abs % 100;
  if (rem === 0) return sign + String(dollars);
  return `${sign}${dollars}.${String(rem).padStart(2, "0")}`;
}

export function dollarsToCents(value: string): number | null {
  const cleaned = value.replace(/[$,\s]/g, "");
  if (!cleaned) return 0;
  if (!/^\d+(\.\d{0,2})?$/.test(cleaned)) return null;
  const [dollars, fraction = ""] = cleaned.split(".");
  const cents = Number(dollars) * 100 + Number((fraction + "00").slice(0, 2));
  if (!Number.isSafeInteger(cents) || cents > MAX_CENTS) return null;
  return cents;
}

export function moneyError(cents: number) {
  if (!Number.isInteger(cents) || cents < 0 || cents > MAX_CENTS) {
    return "Enter a normal dollar amount, like 150 or 48.50.";
  }
  return null;
}

export function formatApr(bps: number) {
  const text = (bps / 100).toFixed(2).replace(/\.00$/, "").replace(/(\.\d)0$/, "$1");
  return `${text}%`;
}

export function parseApr(value: string): number | null {
  const cleaned = value.replace("%", "").trim();
  if (!cleaned) return 0;
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const bps = Math.round(Number(cleaned) * 100);
  if (bps < 0 || bps > 20000) return null;
  return bps;
}

export function sum(values: number[]) {
  return values.reduce((total, value) => total + value, 0);
}

export function nearestDollar(cents: number) {
  return Math.round(cents / 100) * 100;
}
