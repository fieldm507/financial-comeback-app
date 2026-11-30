import { DebtScreen } from "@/components/debt-screen";
import { prisma } from "@/lib/db";
import { zonedToday } from "@/lib/dates";
import { DEFAULT_SMALL_DEBT_CENTS } from "@/lib/constants";
import { sum } from "@/lib/money";
import { requireMember } from "@/lib/session";
import { ensureMonth } from "@/server/month";

export const metadata = { title: "Debts" };

export default async function DebtsPage() {
  const user = await requireMember();
  const today = zonedToday(user.timeZone);
  const month = await ensureMonth(user.id, today.year, today.month);
  const crushCents = sum(
    month.month.lines.filter((line) => line.bucket === "crush").map((line) => line.plannedCents),
  );
  const debts = await prisma.debt.findMany({
    where: { userId: user.id, archivedAt: null },
    orderBy: { createdAt: "asc" },
  });

  return (
    <DebtScreen
      year={today.year}
      month={today.month}
      today={today.iso}
      crushCents={crushCents}
      smallDebtCents={user.smallDebtThresholdCents ?? DEFAULT_SMALL_DEBT_CENTS}
      debts={debts.map((debt) => ({
        id: debt.id,
        name: debt.name,
        balanceCents: debt.balanceCents,
        aprBps: debt.aprBps,
        minimumCents: debt.minimumCents,
        startingBalanceCents: debt.startingBalanceCents,
        paidOff: Boolean(debt.paidOffAt) || debt.balanceCents === 0,
      }))}
    />
  );
}
