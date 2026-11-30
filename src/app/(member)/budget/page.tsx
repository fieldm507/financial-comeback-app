import Link from "next/link";
import { redirect } from "next/navigation";
import { BudgetEditor, type EditorLine } from "@/components/budget-editor";
import { MeetingCard } from "@/components/meeting-card";
import { MonthPager } from "@/components/month-pager";
import { monthBounds, monthIndex, monthKey, parseMonthKey, zonedToday } from "@/lib/dates";
import { requireMember } from "@/lib/session";
import { hasAccess } from "@/lib/subscription";
import { refreshSubscription } from "@/lib/stripe";
import { prisma } from "@/lib/db";
import { ensureMonth, findMonth } from "@/server/month";
import type { Bucket, LineGroup } from "@/lib/constants";
import { minimumsOnlyPhase } from "@/lib/path";

export const metadata = { title: "Plan" };

export default async function BudgetPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; checkout?: string }>;
}) {
  let user = await requireMember();
  const params = await searchParams;
  if (params.checkout === "success" && user.stripeCustomerId) {
    try {
      await refreshSubscription(user);
      const fresh = await prisma.user.findUnique({ where: { id: user.id } });
      if (fresh) user = fresh;
    } catch (error) {
      console.error(error);
    }
  }
  if (!hasAccess(user)) redirect("/paywall");

  const today = zonedToday(user.timeZone);
  const requested = parseMonthKey(params.month) ?? today;
  const past = monthIndex(requested.year, requested.month) < monthIndex(today.year, today.month);
  const existing = await findMonth(user.id, requested.year, requested.month);
  if (!existing && past) {
    return (
      <div className="flex flex-col gap-4">
        <MonthPager year={requested.year} month={requested.month} basePath="/budget" />
        <p className="rounded-3xl bg-card p-5 text-muted-foreground ring-1 ring-foreground/10">
          You didn't use the app this month.{" "}
          <Link href="/budget" className="underline underline-offset-2">
            Back to this month
          </Link>
        </p>
      </div>
    );
  }
  const result = existing
    ? { month: existing, carried: false }
    : await ensureMonth(user.id, requested.year, requested.month);
  const bounds = monthBounds(result.month.year, result.month.month);
  const transactions = await prisma.transaction.findMany({
    where: { userId: user.id, date: { gte: bounds.start, lte: bounds.end } },
  });
  const spent = new Map<string, number>();
  for (const transaction of transactions) {
    if (!transaction.lineId || transaction.amountCents <= 0) continue;
    spent.set(transaction.lineId, (spent.get(transaction.lineId) ?? 0) + transaction.amountCents);
  }
  const lines: EditorLine[] = result.month.lines.map((line) => ({
    id: line.id,
    bucket: line.bucket as Bucket,
    group: line.group as LineGroup,
    name: line.name,
    plannedCents: line.plannedCents,
    debtId: line.debtId,
    spentCents: spent.get(line.id) ?? 0,
  }));
  const debts = await prisma.debt.findMany({
    where: { userId: user.id, archivedAt: null, paidOffAt: null, balanceCents: { gt: 0 } },
  });

  return (
    <div className="flex flex-col gap-5">
      <MonthPager year={result.month.year} month={result.month.month} basePath="/budget" />
      <BudgetEditor
        year={result.month.year}
        month={result.month.month}
        revision={`${result.month.id}:${result.month.incomeCents}:${lines.map((line) => `${line.id}:${line.plannedCents}:${line.name}:${line.spentCents}`).join("|")}`}
        incomeCents={result.month.incomeCents}
        lines={lines}
        debts={debts.map((debt) => ({
          id: debt.id,
          name: debt.name,
          balanceCents: debt.balanceCents,
          aprBps: debt.aprBps,
          minimumCents: debt.minimumCents,
        }))}
        emergencyFundCents={user.emergencyFundCents}
        smallDebtCents={user.smallDebtThresholdCents}
        minimumsOnly={minimumsOnlyPhase(user.pathCompletedThrough)}
        carried={result.carried}
      />
      <MeetingCard
        year={result.month.year}
        month={result.month.month}
        done={result.month.meetingDone}
        partnerName={user.partnerName}
      />
      <Link
        href={`/accounts?month=${monthKey(result.month.year, result.month.month)}`}
        className="rounded-3xl bg-card p-4 ring-1 ring-foreground/10"
      >
        <span className="font-medium">Payday transfers</span>
        <span className="mt-1 block text-sm text-muted-foreground">
          How much to move into the recurring, personal, and savings accounts each paycheck.
        </span>
      </Link>
    </div>
  );
}
