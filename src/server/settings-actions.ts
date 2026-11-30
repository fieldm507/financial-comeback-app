"use server";

import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { clearSession, requireUser } from "@/lib/session";
import { cleanCents, cleanFrequency, cleanName, cleanPassword } from "@/lib/validators";
import { refreshMoney } from "@/server/ledger";
import { cancelSubscriptionsForDeletion } from "@/lib/account-deletion";
import { getStripe } from "@/lib/stripe";
import { redirect } from "next/navigation";

export async function updateProfile(input: {
  name: string;
  partnerName: string;
  payFrequency: string;
  paycheckCents: number;
  timeZone: string;
  smallDebtThresholdCents: number;
}) {
  const user = await requireUser();
  const name = cleanName(input.name, "name");
  if ("error" in name) return name;
  const frequency = cleanFrequency(input.payFrequency);
  if ("error" in frequency) return frequency;
  const paycheck = cleanCents(input.paycheckCents);
  if ("error" in paycheck) return paycheck;
  const cutoff = cleanCents(input.smallDebtThresholdCents);
  if ("error" in cutoff) return cutoff;
  const zone = input.timeZone.trim() || user.timeZone;
  try {
    Intl.DateTimeFormat("en-US", { timeZone: zone }).format(new Date());
  } catch {
    return { error: "That time zone isn't one we recognize." };
  }
  await prisma.user.update({
    where: { id: user.id },
    data: {
      name: name.name,
      partnerName: input.partnerName.trim().replace(/\s+/g, " ").slice(0, 60),
      payFrequency: frequency.frequency,
      paycheckCents: paycheck.cents,
      smallDebtThresholdCents: cutoff.cents,
      timeZone: zone,
    },
  });
  refreshMoney();
  return { ok: true as const, message: "Saved." };
}

export async function setSmallDebtThreshold(cents: number) {
  const user = await requireUser();
  const cutoff = cleanCents(cents);
  if ("error" in cutoff) return cutoff;
  await prisma.user.update({
    where: { id: user.id },
    data: { smallDebtThresholdCents: cutoff.cents },
  });
  refreshMoney();
  return { ok: true as const, message: "Saved." };
}

export async function setAccountOpen(input: {
  account: "income" | "recurring" | "personal" | "savings";
  open: boolean;
}) {
  const user = await requireUser();
  const field = {
    income: "openedIncome",
    recurring: "openedRecurring",
    personal: "openedPersonal",
    savings: "openedSavings",
  }[input.account];
  await prisma.user.update({
    where: { id: user.id },
    data: { [field]: input.open },
  });
  refreshMoney();
  return { ok: true as const };
}

export async function changePassword(input: { current: string; next: string }) {
  const user = await requireUser();
  const ok = await bcrypt.compare(input.current, user.passwordHash);
  if (!ok) return { error: "The current password isn't right." };
  const next = cleanPassword(input.next);
  if ("error" in next) return next;
  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: await bcrypt.hash(next.password, 10) },
  });
  return { ok: true as const, message: "Password updated." };
}

export async function deleteAccount(input: { confirm: string }) {
  const user = await requireUser();
  if (input.confirm.trim() !== "DELETE") {
    return { error: 'Type DELETE in all caps to remove the account.' };
  }
  // Stop billing first. If Stripe can't confirm, keep the account.
  const stripe = process.env.STRIPE_SECRET_KEY ? getStripe() : null;
  const billing = await cancelSubscriptionsForDeletion(user, stripe);
  if ("error" in billing) return billing;
  await prisma.user.delete({ where: { id: user.id } });
  await clearSession();
  redirect("/");
}

export async function dismissMilestone(id: string) {
  const user = await requireUser();
  await prisma.milestone.updateMany({
    where: { id, userId: user.id },
    data: { seen: true },
  });
  refreshMoney();
  return { ok: true as const };
}
