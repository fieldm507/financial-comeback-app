import Link from "next/link";
import { AccountToggle } from "@/components/account-toggle";
import { MonthPager } from "@/components/month-pager";
import { frequencyLabel, type PayFrequency } from "@/lib/constants";
import { formatMoney, sum } from "@/lib/money";
import { monthIndex, monthKey, parseMonthKey, zonedToday } from "@/lib/dates";
import { transferPlan } from "@/lib/plan";
import { requireMember } from "@/lib/session";
import { ensureMonth, findMonth } from "@/server/month";

export const metadata = { title: "Payday transfers" };

export default async function AccountsPage({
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
  const month = !existing && past ? null : existing ?? (await ensureMonth(user.id, requested.year, requested.month)).month;
  const frequency = (user.payFrequency as PayFrequency) || "biweekly";
  const lines = month?.lines ?? [];
  const transfers = transferPlan({
    paycheckCents: user.paycheckCents,
    frequency,
    billCents: sum(lines.filter((line) => line.bucket === "cover" && line.group === "bill").map((line) => line.plannedCents)),
    personalCents: sum(lines.filter((line) => line.group === "personal").map((line) => line.plannedCents)),
    cushionCents: sum(lines.filter((line) => line.bucket === "cushion").map((line) => line.plannedCents)),
    crushCents: sum(lines.filter((line) => line.bucket === "crush").map((line) => line.plannedCents)),
  });
  const bills = lines.filter((line) => line.bucket === "cover" && line.group === "bill" && line.plannedCents > 0);
  const life = lines.filter((line) => line.group === "personal" && line.plannedCents > 0);

  return (
    <div className="flex flex-col gap-5">
      <div>
        <p className="text-sm text-muted-foreground">Four accounts</p>
        <h1 className="font-display text-4xl font-medium tracking-tight">Payday routine</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          These can be four accounts at one bank. The names don't have to match. What matters is the job each one has. Amounts are rounded to the nearest dollar so they're easy to type.
        </p>
      </div>
      {month ? <MonthPager year={month.year} month={month.month} basePath="/accounts" /> : null}
      {user.paycheckCents <= 0 ? (
        <p className="rounded-2xl bg-secondary px-4 py-3 text-sm">
          Add your paycheck in <Link href="/settings" className="underline">Settings</Link> so we can split the transfers.
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">
          Your paycheck is {formatMoney(user.paycheckCents)}, {frequencyLabel(frequency).toLowerCase()}. A dollar or two may stay in the income account. That's fine.
        </p>
      )}
      {transfers.leftover < 0 ? (
        <p className="rounded-2xl bg-[oklch(0.95_0.03_40)] px-4 py-3 text-sm">
          These transfers add up to more than the paycheck. Lower the plan, or check the paycheck amount in Settings.
        </p>
      ) : null}

      <AccountCard
        index="1"
        title="Income"
        body="Your paycheck lands here and only leaves when you transfer it. You don't spend from this account."
        amount={transfers.leftover > 0 ? `About ${formatMoney(transfers.leftover)} stays until the next payday.` : "Move the money out on payday."}
        account="income"
        open={user.openedIncome}
      />
      <AccountCard
        index="2"
        title="Recurring"
        body="Bills, subscriptions, and extra debt payments come out of here."
        amount={`Transfer ${formatMoney(transfers.recurring)} each paycheck.`}
        account="recurring"
        open={user.openedRecurring}
        items={bills.map((line) => line.name)}
      />
      <AccountCard
        index="3"
        title="Personal spending"
        body="Groceries, gas, date night, gifts. When this account is empty, you're done until next payday. That's the point."
        amount={`Transfer ${formatMoney(transfers.personal)} each paycheck.`}
        account="personal"
        open={user.openedPersonal}
        items={life.map((line) => line.name)}
      />
      <AccountCard
        index="4"
        title="Savings"
        body="This is the Cushion. Don't link a debit card to it if you can help it."
        amount={`Transfer ${formatMoney(transfers.savings)} each paycheck.`}
        account="savings"
        open={user.openedSavings}
      />

      <section className="rounded-3xl bg-primary p-5 text-primary-foreground">
        <h2 className="font-display text-2xl font-medium">On payday</h2>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm">
          <li>The paycheck hits the income account.</li>
          <li>Transfer {formatMoney(transfers.recurring)} to Recurring.</li>
          <li>Transfer {formatMoney(transfers.personal)} to Personal.</li>
          <li>Transfer {formatMoney(transfers.savings)} to Savings.</li>
          <li>The income account should be nearly empty. That's correct.</li>
        </ol>
      </section>
      {month ? (
        <Link href={`/budget?month=${monthKey(month.year, month.month)}`} className="text-sm underline underline-offset-2">
          Edit this month's plan
        </Link>
      ) : null}
    </div>
  );
}

function AccountCard({
  index,
  title,
  body,
  amount,
  account,
  open,
  items = [],
}: {
  index: string;
  title: string;
  body: string;
  amount: string;
  account: "income" | "recurring" | "personal" | "savings";
  open: boolean;
  items?: string[];
}) {
  return (
    <section className="rounded-3xl bg-card p-4 ring-1 ring-foreground/10">
      <p className="text-sm text-muted-foreground">{index}</p>
      <h2 className="font-display text-3xl font-medium">{title}</h2>
      <p className="mt-2 text-sm text-muted-foreground">{body}</p>
      <p className="mt-3 font-medium">{amount}</p>
      {items.length > 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">Includes {items.join(", ")}.</p>
      ) : null}
      <div className="mt-3">
        <AccountToggle account={account} open={open} label="I've opened this account" />
      </div>
    </section>
  );
}
