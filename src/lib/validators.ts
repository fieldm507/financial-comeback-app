import { isPayFrequency, type PayFrequency } from "@/lib/constants";
import { isIsoDate } from "@/lib/dates";
import { moneyError, parseApr } from "@/lib/money";

export function cleanName(value: string, label = "name"): { error: string } | { name: string } {
  const name = value.trim().replace(/\s+/g, " ");
  if (!name) return { error: `Add a ${label}.` };
  if (name.length > 60) return { error: "Use a shorter name (60 characters or fewer)." };
  return { name };
}

export function cleanEmail(value: string) {
  const email = value.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: "That doesn't look like an email." as const };
  }
  return { email };
}

export function cleanPassword(value: string) {
  if (value.length < 8) return { error: "Use at least 8 characters." as const };
  if (value.length > 72) return { error: "Use 72 characters or fewer." as const };
  return { password: value };
}

export function cleanFrequency(value: string): { frequency: PayFrequency } | { error: string } {
  if (!isPayFrequency(value)) return { error: "Choose how often you get paid." };
  return { frequency: value };
}

export function cleanCents(cents: number): { error: string } | { cents: number } {
  const error = moneyError(cents);
  if (error) return { error };
  return { cents };
}

export function cleanApr(value: string) {
  const aprBps = parseApr(value);
  if (aprBps == null) return { error: "Enter the interest rate from the statement, like 19.99." as const };
  return { aprBps };
}

export function cleanDate(value: string) {
  if (!isIsoDate(value)) return { error: "That date doesn't look right." as const };
  return { date: value };
}
