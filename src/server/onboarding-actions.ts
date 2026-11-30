"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { zonedToday } from "@/lib/dates";
import { monthlyIncomeFromPaycheck } from "@/lib/plan";
import { requireUser } from "@/lib/session";
import { hasAccess } from "@/lib/subscription";
import { cleanCents, cleanFrequency, cleanName } from "@/lib/validators";
import { parseApr } from "@/lib/money";

type Row = { name: string; cents: number };
type DebtRow = { name: string; balanceCents: number; apr: string; minimumCents: number };

export async function completeOnboarding(input: {
  partnerName: string;
  payFrequency: string;
  paycheckCents: number;
  bills: Row[];
  personal: Row[];
  debts: DebtRow[];
  savedCents: number;
  cushionCents: number;
  crushCents: number;
  timeZone: string;
}) {
  const user = await requireUser();
  if (user.onboardingDone) {
    redirect(hasAccess(user) ? "/budget" : "/paywall");
  }

  const frequency = cleanFrequency(input.payFrequency);
  if ("error" in frequency) return frequency;
  const paycheck = cleanCents(input.paycheckCents);
  if ("error" in paycheck || paycheck.cents <= 0) {
    return { error: "Enter what you bring home in a paycheck, even a rough number." };
  }
  const saved = cleanCents(input.savedCents);
  if ("error" in saved) return saved;
  const cushion = cleanCents(input.cushionCents);
  if ("error" in cushion) return cushion;
  const crush = cleanCents(input.crushCents);
  if ("error" in crush) return crush;

  const bills = cleanRows(input.bills, "bill");
  if ("error" in bills) return bills;
  const personal = cleanRows(input.personal, "spending item");
  if ("error" in personal) return personal;
  const debts = cleanDebts(input.debts);
  if ("error" in debts) return debts;

  const partner = input.partnerName.trim().replace(/\s+/g, " ").slice(0, 60);
  const timeZone = input.timeZone || user.timeZone || "America/Chicago";
  const today = zonedToday(timeZone);
  const incomeCents = monthlyIncomeFromPaycheck(paycheck.cents, frequency.frequency);

  try {
    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: {
          partnerName: partner,
          payFrequency: frequency.frequency,
          paycheckCents: paycheck.cents,
          emergencyFundCents: saved.cents,
          timeZone,
          onboardingDone: true,
        },
      });

      const month = await tx.budgetMonth.create({
        data: {
          userId: user.id,
          year: today.year,
          month: today.month,
          incomeCents,
        },
      });

      const lines: {
        monthId: string;
        userId: string;
        bucket: string;
        group: string;
        name: string;
        plannedCents: number;
        sortOrder: number;
        debtId?: string;
      }[] = [];
      let sort = 0;
      for (const bill of bills.rows) {
        lines.push({
          monthId: month.id,
          userId: user.id,
          bucket: "cover",
          group: "bill",
          name: bill.name,
          plannedCents: bill.cents,
          sortOrder: sort++,
        });
      }
      for (const debt of debts.rows) {
        const created = await tx.debt.create({
          data: {
            userId: user.id,
            name: debt.name,
            balanceCents: debt.balanceCents,
            aprBps: debt.aprBps,
            minimumCents: debt.minimumCents,
            startingBalanceCents: debt.balanceCents,
          },
        });
        await tx.balanceLog.create({
          data: {
            userId: user.id,
            kind: "debt",
            debtId: created.id,
            balanceCents: debt.balanceCents,
            date: today.iso,
          },
        });
        lines.push({
          monthId: month.id,
          userId: user.id,
          bucket: "cover",
          group: "bill",
          name: `${debt.name} minimum`,
          plannedCents: debt.minimumCents,
          sortOrder: sort++,
          debtId: created.id,
        });
      }
      for (const item of personal.rows) {
        lines.push({
          monthId: month.id,
          userId: user.id,
          bucket: "cover",
          group: "personal",
          name: item.name,
          plannedCents: item.cents,
          sortOrder: sort++,
        });
      }
      lines.push({
        monthId: month.id,
        userId: user.id,
        bucket: "cushion",
        group: "savings",
        name: "Emergency fund",
        plannedCents: cushion.cents,
        sortOrder: sort++,
      });
      lines.push({
        monthId: month.id,
        userId: user.id,
        bucket: "crush",
        group: "extra",
        name: "Extra on the smallest debt",
        plannedCents: crush.cents,
        sortOrder: sort++,
      });
      await tx.budgetLine.createMany({ data: lines });
      await tx.balanceLog.create({
        data: {
          userId: user.id,
          kind: "emergency",
          balanceCents: saved.cents,
          date: today.iso,
        },
      });
    });
  } catch (error) {
    console.error(error);
    return { error: "We couldn't save the budget. Please try again." };
  }

  redirect("/paywall");
}

function cleanRows(rows: Row[], label: string): { error: string } | { rows: Row[] } {
  if (rows.length > 40) return { error: `That's a lot of ${label}s. Start with the big ones.` };
  const cleaned: Row[] = [];
  for (const row of rows) {
    const name = cleanName(row.name, label);
    if (!("name" in name)) return { error: name.error };
    const cents = cleanCents(row.cents);
    if (!("cents" in cents)) return { error: cents.error };
    cleaned.push({ name: name.name, cents: cents.cents });
  }
  return { rows: cleaned };
}

function cleanDebts(
  rows: DebtRow[],
): { error: string } | { rows: { name: string; balanceCents: number; aprBps: number; minimumCents: number }[] } {
  if (rows.length > 30) return { error: "Start with the debts you can name today. You can add more later." };
  const cleaned: { name: string; balanceCents: number; aprBps: number; minimumCents: number }[] = [];
  for (const row of rows) {
    const name = cleanName(row.name, "debt name");
    if (!("name" in name)) return { error: name.error };
    const balance = cleanCents(row.balanceCents);
    if (!("cents" in balance)) return { error: balance.error };
    if (balance.cents <= 0) {
      return { error: `Enter what you still owe on ${name.name}.` };
    }
    const minimum = cleanCents(row.minimumCents);
    if (!("cents" in minimum)) return { error: minimum.error };
    const aprBps = parseApr(row.apr);
    if (aprBps == null) {
      return { error: `Enter the interest rate for ${name.name}, like 19.99. Use 0 if there's no interest.` };
    }
    cleaned.push({
      name: name.name,
      balanceCents: balance.cents,
      minimumCents: minimum.cents,
      aprBps,
    });
  }
  return { rows: cleaned };
}
