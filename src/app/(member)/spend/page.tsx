import Link from "next/link";
import { MonthPager } from "@/components/month-pager";
import { AddSpend, UndoSpend, type SpendLine } from "@/components/spend-tools";
import { Progress } from "@/components/ui/progress";
import { prisma } from "@/lib/db";
import { monthBounds, monthIndex, parseMonthKey, zonedToday, formatDay } from "@/lib/dates";
import { formatMoney, sum } from "@/lib/money";
import { requireMember } from "@/lib/session";
import { sortPayoffOrder } from "@/lib/payoff";
import { ensureMonth, findMonth } from "@/server/month";
import type { Bucket } from "@/lib/constants";
import { BUCKETS } from "@/lib/constants";

export const metadata = { title: "Spending" };

export default async function SpendPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const user = await requireMember();
  const params = await searchParams;
  const today = zonedToday(user.timeZone);
  const requested = parseMonthKey(params.month) ?? today;
  const past = monthIndex(requested.year, requested.month) < monthIndex(today.year, today.month);
  const existing = await findMonth(user.id, requested.year, requested.month);
  if (!existing && past) {
    return (
      <div className="flex flex-col gap-4">
        <MonthPager year={requested.year} month={requested.month} basePath="/spend" />
        <p className="text-muted-foreground">Nothing was tracked this month.</p>
      </div>
    );
  }
  const month = existing ?? (await ensureMonth(user.id, requested.year, requested.month)).month;
  const bounds = monthBounds(month.year, month.month);
  const transactions = await prisma.transaction.findMany({
    where: { userId: user.id, date: { gte: bounds.start, lte: bounds.end } },
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
  });
  const lines: SpendLine[] = month.lines.map((line) => ({
    id: line.id,
    name: line.name,
    bucket: line.bucket as Bucket,
    plannedCents: line.plannedCents,
    spentCents: sum(
      transactions
        .filter((transaction) => transaction.lineId === line.id && transaction.amountCents > 0)
        .map((transaction) => transaction.amountCents),
    ),
  }));
  const coverPlanned = sum(lines.filter((line) => line.bucket === "cover").map((line) => line.plannedCents));
  const coverSpent = sum(lines.filter((line) => line.bucket === "cover").map((line) => line.spentCents));
  const debts = await prisma.debt.findMany({
    where: { userId: user.id, archivedAt: null, balanceCents: { gt: 0 } },
  });
  const target = sortPayoffOrder(debts, user.smallDebtThresholdCents)[0];

  return (
    <div className="flex flex-col gap-5">
      <MonthPager year={month.year} month={month.month} basePath="/spend" />
      <section className="rounded-3xl bg-card p-5 ring-1 ring-foreground/10">
        <p className="text-sm text-muted-foreground">Cover spent</p>
        <p className="font-display text-4xl font-medium">
          {formatMoney(coverSpent)} <span className="text-xl text-muted-foreground">of {formatMoney(coverPlanned)}</span>
        </p>
        <Progress className="mt-3" value={coverPlanned === 0 ? 0 : Math.min(100, (coverSpent / coverPlanned) * 100)} />
      </section>
      {lines.length === 0 ? (
        <p className="text-muted-foreground">
          Add categories in your <Link href="/budget" className="underline">plan</Link> first.
        </p>
      ) : (
        <AddSpend
          lines={lines}
          year={month.year}
          month={month.month}
          today={today.year === month.year && today.month === month.month ? today.iso : bounds.start}
          targetName={target?.name ?? null}
        />
      )}
      {(["cover", "cushion", "crush"] as Bucket[]).map((bucket) => {
        const group = lines.filter((line) => line.bucket === bucket && (line.plannedCents > 0 || line.spentCents > 0));
        if (group.length === 0) return null;
        return (
          <section key={bucket}>
            <h2 className="font-display text-2xl font-medium">{BUCKETS[bucket].title}</h2>
            <ul className="mt-2 flex flex-col gap-3">
              {group.map((line) => {
                const over = line.spentCents > line.plannedCents && line.plannedCents > 0;
                return (
                  <li key={line.id} className="rounded-2xl bg-card p-3 ring-1 ring-foreground/10">
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-medium">{line.name}</span>
                      <span className="text-sm tabular-nums">
                        {formatMoney(line.spentCents)} / {formatMoney(line.plannedCents)}
                      </span>
                    </div>
                    <Progress
                      className="mt-2"
                      value={line.plannedCents === 0 ? 0 : Math.min(100, (line.spentCents / line.plannedCents) * 100)}
                    />
                    {over ? (
                      <p className="mt-1 text-xs text-crush">Over by {formatMoney(line.spentCents - line.plannedCents)}</p>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
      <section>
        <h2 className="font-display text-2xl font-medium">This month</h2>
        {transactions.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">
            Nothing yet. When you buy groceries or pay a bill, add it here. It takes about ten seconds.
          </p>
        ) : (
          <ul className="mt-2 flex flex-col">
            {transactions.map((transaction) => (
              <li key={transaction.id} className="flex items-center justify-between gap-3 border-b border-border/70 py-3">
                <div>
                  <p className="font-medium">{transaction.categoryName}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatDay(transaction.date, user.timeZone)}
                    {transaction.note ? ` · ${transaction.note}` : ""}
                  </p>
                </div>
                <div className="text-right">
                  <p className="tabular-nums">{formatMoney(transaction.amountCents)}</p>
                  <UndoSpend id={transaction.id} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
