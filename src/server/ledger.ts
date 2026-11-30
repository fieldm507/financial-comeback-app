import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { sortPayoffOrder } from "@/lib/payoff";
import { ensureMonth } from "@/server/month";

export function refreshMoney() {
  for (const path of ["/path", "/budget", "/spend", "/debts", "/fund", "/accounts", "/history", "/more", "/paywall"]) {
    revalidatePath(path);
  }
}

export async function payoffTarget(userId: string) {
  const [debts, user] = await Promise.all([
    prisma.debt.findMany({
      where: { userId, archivedAt: null, paidOffAt: null, balanceCents: { gt: 0 } },
    }),
    prisma.user.findUnique({ where: { id: userId }, select: { smallDebtThresholdCents: true } }),
  ]);
  return sortPayoffOrder(debts, user?.smallDebtThresholdCents)[0] ?? null;
}

export async function recordDebtChange(input: {
  userId: string;
  debtId: string;
  signedAmountCents: number;
  date: string;
  bucket: string;
  categoryName: string;
  lineId: string | null;
  note: string;
}) {
  const debt = await prisma.debt.findFirst({
    where: { id: input.debtId, userId: input.userId, archivedAt: null },
  });
  if (!debt) return { error: "That debt is no longer on the list." as const };

  const nextBalance = debt.balanceCents - input.signedAmountCents;
  if (nextBalance < 0) {
    return { error: "That payment is bigger than the balance. Enter what's left on the statement." as const };
  }

  const paidOff = nextBalance === 0;
  await prisma.$transaction([
    prisma.debt.update({
      where: { id: debt.id },
      data: {
        balanceCents: nextBalance,
        paidOffAt: paidOff ? new Date() : null,
      },
    }),
    prisma.transaction.create({
      data: {
        userId: input.userId,
        lineId: input.lineId,
        debtId: debt.id,
        bucket: input.bucket,
        categoryName: input.categoryName,
        amountCents: input.signedAmountCents,
        date: input.date,
        note: input.note,
      },
    }),
    prisma.balanceLog.create({
      data: {
        userId: input.userId,
        kind: "debt",
        debtId: debt.id,
        balanceCents: nextBalance,
        date: input.date,
      },
    }),
  ]);

  const { year, month } = {
    year: Number(input.date.slice(0, 4)),
    month: Number(input.date.slice(5, 7)),
  };
  await ensureMonth(input.userId, year, month);
  return {
    ok: true as const,
    paidOff,
    name: debt.name,
    balanceCents: nextBalance,
  };
}

export async function changeEmergencyFund(input: {
  userId: string;
  signedAmountCents: number;
  date: string;
  lineId: string | null;
  categoryName: string;
  note: string;
}) {
  const user = await prisma.user.findUnique({ where: { id: input.userId } });
  if (!user) return { error: "Please log in again." as const };
  const next = user.emergencyFundCents + input.signedAmountCents;
  if (next < 0) {
    return { error: "That's more than what's in the emergency fund." as const };
  }
  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: { emergencyFundCents: next },
    }),
    prisma.transaction.create({
      data: {
        userId: user.id,
        lineId: input.lineId,
        bucket: "cushion",
        categoryName: input.categoryName,
        amountCents: input.signedAmountCents,
        date: input.date,
        note: input.note,
      },
    }),
    prisma.balanceLog.create({
      data: {
        userId: user.id,
        kind: "emergency",
        balanceCents: next,
        date: input.date,
      },
    }),
  ]);
  return { ok: true as const, balanceCents: next };
}

export async function undoTransaction(userId: string, transactionId: string) {
  const transaction = await prisma.transaction.findFirst({
    where: { id: transactionId, userId },
  });
  if (!transaction) return { error: "That entry is already gone." as const };

  await prisma.$transaction(async (tx) => {
    if (transaction.debtId) {
      const debt = await tx.debt.findFirst({
        where: { id: transaction.debtId, userId },
      });
      if (debt) {
        const next = Math.max(0, debt.balanceCents + transaction.amountCents);
        await tx.debt.update({
          where: { id: debt.id },
          data: { balanceCents: next, paidOffAt: next === 0 ? debt.paidOffAt : null },
        });
        await tx.balanceLog.create({
          data: {
            userId,
            kind: "debt",
            debtId: debt.id,
            balanceCents: next,
            date: transaction.date,
          },
        });
      }
    }
    if (transaction.bucket === "cushion") {
      const user = await tx.user.findUnique({ where: { id: userId } });
      if (user) {
        const next = Math.max(0, user.emergencyFundCents - transaction.amountCents);
        await tx.user.update({
          where: { id: userId },
          data: { emergencyFundCents: next },
        });
        await tx.balanceLog.create({
          data: { userId, kind: "emergency", balanceCents: next, date: transaction.date },
        });
      }
    }
    await tx.transaction.delete({ where: { id: transaction.id } });
  });
  return { ok: true as const };
}
