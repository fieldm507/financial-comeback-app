"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { zonedToday } from "@/lib/dates";
import { sum } from "@/lib/money";
import { minimumsOnlyPhase, step1Ready, step2Ready, step4Ready } from "@/lib/path";
import { requireMember } from "@/lib/session";
import { refreshMoney } from "@/server/ledger";
import { applyMinimumsOnly } from "@/server/minimums";
import { ensureMonth } from "@/server/month";

export async function completePathStep(step: number) {
  const user = await requireMember();
  const active = Math.min(5, user.pathCompletedThrough + 1);
  if (step !== active || step > 4) {
    return { error: "Finish the step you're on first." };
  }

  const today = zonedToday(user.timeZone);
  const month = await ensureMonth(user.id, today.year, today.month);
  const lines = month.month.lines;
  const income = month.month.incomeCents;
  const planned = sum(lines.map((line) => line.plannedCents));
  const cover = sum(lines.filter((line) => line.bucket === "cover").map((line) => line.plannedCents));

  if (step === 1) {
    const open = [user.openedIncome, user.openedRecurring, user.openedPersonal, user.openedSavings].filter(Boolean).length;
    if (!step1Ready(open)) {
      return { error: "Check off all four accounts first." };
    }
  }

  if (step === 2) {
    if (!step2Ready(income, income - planned)) {
      return { error: "Give every dollar a job first. Left to assign should be $0." };
    }
  }

  if (step === 4 && !step4Ready(user.emergencyFundCents, cover)) {
    return { error: "The emergency fund isn't at one month of Cover yet." };
  }

  const next = Math.max(user.pathCompletedThrough, step);
  await prisma.user.update({
    where: { id: user.id },
    data: {
      pathCompletedThrough: next,
      ...(step === 2 && !user.pathStep3StartedOn ? { pathStep3StartedOn: today.iso } : {}),
    },
  });

  if (step === 2) {
    await applyMinimumsOnly(user.id, today.year, today.month);
  }

  refreshMoney();
  redirect(step === 4 ? "/path?monthSaved=1" : "/path");
}

export async function sendLeftToCrush() {
  const user = await requireMember();
  if (minimumsOnlyPhase(user.pathCompletedThrough) || user.pathCompletedThrough < 4) {
    return { error: "Extra money stays in savings until you reach the crush step." };
  }
  const today = zonedToday(user.timeZone);
  const month = await ensureMonth(user.id, today.year, today.month);
  const planned = sum(month.month.lines.map((line) => line.plannedCents));
  const left = month.month.incomeCents - planned;
  if (left <= 0) return { error: "There's no leftover to send. Lower something, or raise Crush in the plan." };

  const crush = month.month.lines.find((line) => line.bucket === "crush");
  if (crush) {
    await prisma.budgetLine.update({
      where: { id: crush.id },
      data: { plannedCents: crush.plannedCents + left },
    });
  } else {
    const max = month.month.lines.reduce((highest, line) => Math.max(highest, line.sortOrder), 0);
    await prisma.budgetLine.create({
      data: {
        monthId: month.month.id,
        userId: user.id,
        bucket: "crush",
        group: "extra",
        name: "Extra debt payment",
        plannedCents: left,
        sortOrder: max + 1,
      },
    });
  }
  refreshMoney();
  redirect("/path?step=5");
}
