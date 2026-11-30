import { Prisma, type BudgetLine, type BudgetMonth } from "@prisma/client";
import { prisma } from "@/lib/db";

export type MonthWithLines = BudgetMonth & { lines: BudgetLine[] };

const lineOrder = { bill: 0, personal: 1, savings: 2, extra: 3 };

export function orderLines(lines: BudgetLine[]) {
  return [...lines].sort((a, b) => {
    const group = (lineOrder[a.group as keyof typeof lineOrder] ?? 9) -
      (lineOrder[b.group as keyof typeof lineOrder] ?? 9);
    if (group !== 0) return group;
    return a.sortOrder - b.sortOrder || a.name.localeCompare(b.name);
  });
}

export async function syncDebtMinimums(userId: string, monthId: string) {
  const [debts, lines] = await Promise.all([
    prisma.debt.findMany({
      where: { userId, archivedAt: null, paidOffAt: null, balanceCents: { gt: 0 } },
      orderBy: { createdAt: "asc" },
    }),
    prisma.budgetLine.findMany({ where: { monthId, userId } }),
  ]);
  const activeIds = new Set(debts.map((debt) => debt.id));

  for (const line of lines) {
    if (line.debtId && !activeIds.has(line.debtId)) {
      await prisma.budgetLine.delete({ where: { id: line.id } });
    }
  }

  let sort = lines.reduce((max, line) => Math.max(max, line.sortOrder), 0);
  for (const debt of debts) {
    const name = `${debt.name} minimum`;
    const existing = lines.find((line) => line.debtId === debt.id);
    if (!existing) {
      sort += 1;
      await prisma.budgetLine.create({
        data: {
          monthId,
          userId,
          bucket: "cover",
          group: "bill",
          name,
          plannedCents: debt.minimumCents,
          sortOrder: sort,
          debtId: debt.id,
        },
      });
    } else if (existing.plannedCents !== debt.minimumCents || existing.name !== name) {
      await prisma.budgetLine.update({
        where: { id: existing.id },
        data: { plannedCents: debt.minimumCents, name, bucket: "cover", group: "bill" },
      });
    }
  }
}

export async function ensureMonth(userId: string, year: number, month: number) {
  const existing = await prisma.budgetMonth.findUnique({
    where: { userId_year_month: { userId, year, month } },
    include: { lines: true },
  });
  if (existing) {
    await syncDebtMinimums(userId, existing.id);
    const lines = orderLines(
      await prisma.budgetLine.findMany({ where: { monthId: existing.id } }),
    );
    return { month: { ...existing, lines }, created: false, carried: false };
  }

  const previous = await prisma.budgetMonth.findFirst({
    where: {
      userId,
      OR: [{ year: { lt: year } }, { year, month: { lt: month } }],
    },
    orderBy: [{ year: "desc" }, { month: "desc" }],
    include: { lines: true },
  });

  let created: BudgetMonth & { lines: BudgetLine[] };
  try {
    created = await prisma.budgetMonth.create({
      data: {
        userId,
        year,
        month,
        incomeCents: previous?.incomeCents ?? 0,
        lines: previous
          ? {
              create: previous.lines.map((line) => ({
                userId,
                bucket: line.bucket,
                group: line.group,
                name: line.name,
                plannedCents: line.plannedCents,
                sortOrder: line.sortOrder,
                debtId: line.debtId,
              })),
            }
          : undefined,
      },
      include: { lines: true },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const raced = await prisma.budgetMonth.findUnique({
        where: { userId_year_month: { userId, year, month } },
        include: { lines: true },
      });
      if (raced) {
        await syncDebtMinimums(userId, raced.id);
        const lines = orderLines(await prisma.budgetLine.findMany({ where: { monthId: raced.id } }));
        return { month: { ...raced, lines }, created: false, carried: false };
      }
    }
    throw error;
  }

  await syncDebtMinimums(userId, created.id);
  const lines = orderLines(await prisma.budgetLine.findMany({ where: { monthId: created.id } }));
  return { month: { ...created, lines }, created: true, carried: Boolean(previous) };
}

export async function findMonth(userId: string, year: number, month: number) {
  const monthRecord = await prisma.budgetMonth.findUnique({
    where: { userId_year_month: { userId, year, month } },
    include: { lines: true },
  });
  if (!monthRecord) return null;
  await syncDebtMinimums(userId, monthRecord.id);
  const lines = orderLines(
    await prisma.budgetLine.findMany({ where: { monthId: monthRecord.id } }),
  );
  return { ...monthRecord, lines };
}
