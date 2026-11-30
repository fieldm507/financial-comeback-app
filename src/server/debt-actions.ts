"use server";

import { prisma } from "@/lib/db";
import { zonedToday } from "@/lib/dates";
import { requireMember } from "@/lib/session";
import { formatMoney } from "@/lib/money";
import { cleanApr, cleanCents, cleanDate, cleanName } from "@/lib/validators";
import { refreshMoney, recordDebtChange } from "@/server/ledger";
import { ensureMonth } from "@/server/month";

export async function addDebt(input: {
  name: string;
  balanceCents: number;
  apr: string;
  minimumCents: number;
}) {
  const user = await requireMember();
  const name = cleanName(input.name, "debt name");
  if ("error" in name) return name;
  const balance = cleanCents(input.balanceCents);
  if ("error" in balance || balance.cents <= 0) {
    return { error: "Enter what you still owe today." };
  }
  const minimum = cleanCents(input.minimumCents);
  if ("error" in minimum) return minimum;
  const apr = cleanApr(input.apr);
  if ("error" in apr) return apr;
  const today = zonedToday(user.timeZone);

  await prisma.$transaction(async (tx) => {
    const debt = await tx.debt.create({
      data: {
        userId: user.id,
        name: name.name,
        balanceCents: balance.cents,
        aprBps: apr.aprBps,
        minimumCents: minimum.cents,
        startingBalanceCents: balance.cents,
      },
    });
    await tx.balanceLog.create({
      data: {
        userId: user.id,
        kind: "debt",
        debtId: debt.id,
        balanceCents: balance.cents,
        date: today.iso,
      },
    });
  });
  await ensureMonth(user.id, today.year, today.month);
  refreshMoney();
  return { ok: true as const };
}

export async function updateDebt(input: {
  id: string;
  name: string;
  apr: string;
  minimumCents: number;
}) {
  const user = await requireMember();
  const debt = await prisma.debt.findFirst({
    where: { id: input.id, userId: user.id, archivedAt: null },
  });
  if (!debt) return { error: "That debt is no longer on the list." };
  const name = cleanName(input.name, "debt name");
  if ("error" in name) return name;
  const minimum = cleanCents(input.minimumCents);
  if ("error" in minimum) return minimum;
  const apr = cleanApr(input.apr);
  if ("error" in apr) return apr;
  await prisma.debt.update({
    where: { id: debt.id },
    data: { name: name.name, minimumCents: minimum.cents, aprBps: apr.aprBps },
  });
  const today = zonedToday(user.timeZone);
  await ensureMonth(user.id, today.year, today.month);
  refreshMoney();
  return { ok: true as const };
}

export async function logPayment(input: {
  debtId: string;
  amountCents: number;
  date: string;
  kind: "minimum" | "extra";
  note: string;
}) {
  const user = await requireMember();
  const amount = cleanCents(input.amountCents);
  if ("error" in amount || amount.cents <= 0) return { error: "Enter the amount you paid." };
  const date = cleanDate(input.date);
  if ("error" in date) return date;
  const debt = await prisma.debt.findFirst({
    where: { id: input.debtId, userId: user.id, archivedAt: null },
  });
  if (!debt) return { error: "That debt is no longer on the list." };
  if (amount.cents > debt.balanceCents) {
    return { error: `${debt.name} only has ${formatMoney(debt.balanceCents)} left. Enter that amount, or less.` };
  }

  const { year, month } = {
    year: Number(date.date.slice(0, 4)),
    month: Number(date.date.slice(5, 7)),
  };
  const ensured = await ensureMonth(user.id, year, month);
  let line =
    input.kind === "minimum"
      ? ensured.month.lines.find((item) => item.debtId === debt.id)
      : ensured.month.lines.find((item) => item.bucket === "crush");
  if (!line && input.kind === "extra") {
    line = await prisma.budgetLine.create({
      data: {
        monthId: ensured.month.id,
        userId: user.id,
        bucket: "crush",
        group: "extra",
        name: "Extra on the smallest debt",
        plannedCents: 0,
        sortOrder: 100,
      },
    });
  }

  const result = await recordDebtChange({
    userId: user.id,
    debtId: debt.id,
    signedAmountCents: amount.cents,
    date: date.date,
    bucket: input.kind === "extra" ? "crush" : "cover",
    categoryName: line?.name ?? debt.name,
    lineId: line?.id ?? null,
    note: input.note.trim().slice(0, 140),
  });
  if ("error" in result) return result;
  refreshMoney();
  return {
    ok: true as const,
    message: result.paidOff
      ? `${result.name} is paid off.`
      : `Logged. ${result.name} now shows a lower balance.`,
  };
}

export async function setDebtBalance(input: { debtId: string; balanceCents: number; date: string }) {
  const user = await requireMember();
  const balance = cleanCents(input.balanceCents);
  if ("error" in balance) return balance;
  const date = cleanDate(input.date);
  if ("error" in date) return date;
  const debt = await prisma.debt.findFirst({
    where: { id: input.debtId, userId: user.id, archivedAt: null },
  });
  if (!debt) return { error: "That debt is no longer on the list." };
  const delta = debt.balanceCents - balance.cents;
  if (delta === 0) return { ok: true as const, message: "That's already the balance." };
  if (delta < 0) {
    const next = balance.cents;
    await prisma.$transaction([
      prisma.debt.update({
        where: { id: debt.id },
        data: { balanceCents: next, paidOffAt: null },
      }),
      prisma.transaction.create({
        data: {
          userId: user.id,
          debtId: debt.id,
          bucket: "adjust",
          categoryName: debt.name,
          amountCents: delta,
          date: date.date,
          note: "Statement balance went up",
        },
      }),
      prisma.balanceLog.create({
        data: {
          userId: user.id,
          kind: "debt",
          debtId: debt.id,
          balanceCents: next,
          date: date.date,
        },
      }),
    ]);
    refreshMoney();
    return { ok: true as const, message: "Balance updated. Interest or a new charge can do that." };
  }
  return logPayment({
    debtId: debt.id,
    amountCents: delta,
    date: date.date,
    kind: "extra",
    note: "Matched to the statement",
  });
}

export async function archiveDebt(id: string) {
  const user = await requireMember();
  const debt = await prisma.debt.findFirst({ where: { id, userId: user.id, archivedAt: null } });
  if (!debt) return { error: "That debt is already off the list." };
  await prisma.debt.update({ where: { id: debt.id }, data: { archivedAt: new Date() } });
  const today = zonedToday(user.timeZone);
  await ensureMonth(user.id, today.year, today.month);
  refreshMoney();
  return { ok: true as const };
}
