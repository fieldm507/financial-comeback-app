import { prisma } from "@/lib/db";
import { monthBounds } from "@/lib/dates";
import { sum } from "@/lib/money";

function isoInZone(date: Date, timeZone: string) {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(date);
    const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
    return `${get("year")}-${get("month")}-${get("day")}`;
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

export type MonthSummary = {
  year: number;
  month: number;
  hasPlan: boolean;
  incomeCents: number;
  coverPlanned: number;
  coverSpent: number;
  cushionPlanned: number;
  cushionSaved: number;
  crushPlanned: number;
  debtPaid: number;
  debtOwed: number | null;
  emergencyFund: number | null;
};

export async function loadHistory(userId: string, timeZone: string) {
  const [months, lines, transactions, debts, logs] = await Promise.all([
    prisma.budgetMonth.findMany({ where: { userId }, orderBy: [{ year: "asc" }, { month: "asc" }] }),
    prisma.budgetLine.findMany({ where: { userId } }),
    prisma.transaction.findMany({ where: { userId }, orderBy: { date: "asc" } }),
    prisma.debt.findMany({ where: { userId, archivedAt: null } }),
    prisma.balanceLog.findMany({ where: { userId }, orderBy: { createdAt: "asc" } }),
  ]);

  const keys = new Set<string>();
  for (const month of months) keys.add(`${month.year}-${month.month}`);
  for (const transaction of transactions) {
    const year = Number(transaction.date.slice(0, 4));
    const month = Number(transaction.date.slice(5, 7));
    keys.add(`${year}-${month}`);
  }

  const summaries: MonthSummary[] = [...keys]
    .map((key) => {
      const [year, month] = key.split("-").map(Number);
      const plan = months.find((item) => item.year === year && item.month === month);
      const planLines = lines.filter((line) => line.monthId === plan?.id);
      const bounds = monthBounds(year, month);
      const monthTx = transactions.filter(
        (transaction) => transaction.date >= bounds.start && transaction.date <= bounds.end,
      );
      const owed = owedAt(debts, logs, bounds.end, timeZone);
      const fundLog = logs
        .filter((log) => log.kind === "emergency" && log.date <= bounds.end)
        .sort(
          (a, b) => a.date.localeCompare(b.date) || a.createdAt.getTime() - b.createdAt.getTime(),
        )
        .at(-1);
      return {
        year,
        month,
        hasPlan: Boolean(plan),
        incomeCents: plan?.incomeCents ?? 0,
        coverPlanned: sum(planLines.filter((line) => line.bucket === "cover").map((line) => line.plannedCents)),
        coverSpent: sum(
          monthTx.filter((transaction) => transaction.bucket === "cover" && transaction.amountCents > 0).map((transaction) => transaction.amountCents),
        ),
        cushionPlanned: sum(planLines.filter((line) => line.bucket === "cushion").map((line) => line.plannedCents)),
        cushionSaved: sum(monthTx.filter((transaction) => transaction.bucket === "cushion").map((transaction) => transaction.amountCents)),
        crushPlanned: sum(planLines.filter((line) => line.bucket === "crush").map((line) => line.plannedCents)),
        debtPaid: sum(
          monthTx.filter((transaction) => transaction.debtId && transaction.amountCents > 0).map((transaction) => transaction.amountCents),
        ),
        debtOwed: owed,
        emergencyFund: fundLog ? fundLog.balanceCents : null,
      };
    })
    .sort((a, b) => a.year - b.year || a.month - b.month);

  const years = [...new Set(summaries.map((item) => item.year))];
  return { summaries, years };
}

function owedAt(
  debts: { id: string; createdAt: Date; startingBalanceCents: number; balanceCents: number }[],
  logs: { debtId: string | null; kind: string; balanceCents: number; date: string; createdAt: Date }[],
  asOf: string,
  timeZone: string,
) {
  if (debts.length === 0) return 0;
  let total = 0;
  let any = false;
  for (const debt of debts) {
    if (isoInZone(debt.createdAt, timeZone) > asOf) continue;
    any = true;
    const relevant = logs
      .filter((log) => log.kind === "debt" && log.debtId === debt.id && log.date <= asOf)
      .sort(
        (a, b) => a.date.localeCompare(b.date) || a.createdAt.getTime() - b.createdAt.getTime(),
      );
    const latest = relevant[relevant.length - 1];
    total += latest ? latest.balanceCents : debt.startingBalanceCents;
  }
  return any ? total : null;
}
