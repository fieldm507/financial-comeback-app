"use server";

import { prisma } from "@/lib/db";
import { requireMember } from "@/lib/session";
import { cleanCents, cleanName } from "@/lib/validators";
import { minimumsOnlyPhase } from "@/lib/path";
import { refreshMoney } from "@/server/ledger";
import { applyMinimumsOnly } from "@/server/minimums";
import { ensureMonth } from "@/server/month";

export async function savePlan(input: {
  year: number;
  month: number;
  incomeCents: number;
  lines: { id: string; name: string; plannedCents: number }[];
}) {
  const user = await requireMember();
  const income = cleanCents(input.incomeCents);
  if ("error" in income) return income;
  const month = await prisma.budgetMonth.findUnique({
    where: { userId_year_month: { userId: user.id, year: input.year, month: input.month } },
  });
  if (!month) return { error: "Open that month from the plan first." };

  await prisma.budgetMonth.update({
    where: { id: month.id },
    data: { incomeCents: income.cents },
  });

  for (const line of input.lines) {
    const existing = await prisma.budgetLine.findFirst({
      where: { id: line.id, userId: user.id, monthId: month.id },
    });
    if (!existing || existing.debtId) continue;
    const name = cleanName(line.name, "name");
    if ("error" in name) return name;
    const cents = cleanCents(line.plannedCents);
    if ("error" in cents) return cents;
    await prisma.budgetLine.update({
      where: { id: existing.id },
      data: { name: name.name, plannedCents: cents.cents },
    });
  }
  let message: string | undefined;
  if (minimumsOnlyPhase(user.pathCompletedThrough)) {
    const moved = await applyMinimumsOnly(user.id, input.year, input.month);
    if (moved > 0) message = "This step is minimums only, so that extra went to savings.";
  }
  refreshMoney();
  return { ok: true as const, message };
}

export async function addLine(input: {
  year: number;
  month: number;
  bucket: "cover" | "cushion" | "crush";
  group: "bill" | "personal" | "savings" | "extra";
  name: string;
}) {
  const user = await requireMember();
  const name = cleanName(input.name, "name");
  if ("error" in name) return name;
  if (input.bucket === "crush" && minimumsOnlyPhase(user.pathCompletedThrough)) {
    return { error: "Crush stays at $0 on this step. Extra money goes to savings." };
  }
  const ensured = await ensureMonth(user.id, input.year, input.month);
  const max = ensured.month.lines.reduce((highest, line) => Math.max(highest, line.sortOrder), 0);
  await prisma.budgetLine.create({
    data: {
      monthId: ensured.month.id,
      userId: user.id,
      bucket: input.bucket,
      group: input.group,
      name: name.name,
      plannedCents: 0,
      sortOrder: max + 1,
    },
  });
  refreshMoney();
  return { ok: true as const };
}

export async function deleteLine(id: string) {
  const user = await requireMember();
  const line = await prisma.budgetLine.findFirst({ where: { id, userId: user.id } });
  if (!line) return { error: "That line is already gone." };
  if (line.debtId) {
    return { error: "Debt minimums are changed on the Debts page." };
  }
  await prisma.budgetLine.delete({ where: { id: line.id } });
  refreshMoney();
  return { ok: true as const };
}

export async function setMeetingDone(input: { year: number; month: number; done: boolean }) {
  const user = await requireMember();
  const month = await prisma.budgetMonth.findUnique({
    where: {
      userId_year_month: { userId: user.id, year: input.year, month: input.month },
    },
  });
  if (!month) return { error: "Open this month's plan first." };
  await prisma.budgetMonth.update({
    where: { id: month.id },
    data: { meetingDone: input.done },
  });
  refreshMoney();
  return { ok: true as const };
}
