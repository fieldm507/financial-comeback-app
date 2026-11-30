import Link from "next/link";
import { redirect } from "next/navigation";
import { AccountToggle } from "@/components/account-toggle";
import { PathConfirm, SendToCrush } from "@/components/path-controls";
import { Progress } from "@/components/ui/progress";
import { prisma } from "@/lib/db";
import { formatMoney, sum } from "@/lib/money";
import { addMonths, formatMonth, monthBounds, zonedToday } from "@/lib/dates";
import { transferPlan } from "@/lib/plan";
import type { PayFrequency } from "@/lib/constants";
import { isPayFrequency } from "@/lib/constants";
import {
  activeStep,
  canViewStep,
  minimumsOnlyPhase,
  savingsEta,
  step1Ready,
  step2Ready,
  step3OfferReady,
  step4Ready,
  PATH_STEPS,
} from "@/lib/path";
import { projectPayoff, sortPayoffOrder } from "@/lib/payoff";
import { requireMember } from "@/lib/session";
import { refreshSubscription } from "@/lib/stripe";
import { hasAccess } from "@/lib/subscription";
import { applyMinimumsOnly } from "@/server/minimums";
import { ensureMonth } from "@/server/month";

export const metadata = { title: "Your Comeback Path" };

export default async function PathPage({
  searchParams,
}: {
  searchParams: Promise<{ step?: string; monthSaved?: string; checkout?: string }>;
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
  if (minimumsOnlyPhase(user.pathCompletedThrough)) {
    await applyMinimumsOnly(user.id, today.year, today.month);
  }
  const month = await ensureMonth(user.id, today.year, today.month);
  const lines = month.month.lines;
  const income = month.month.incomeCents;
  const planned = sum(lines.map((line) => line.plannedCents));
  const left = income - planned;
  const cover = sum(lines.filter((line) => line.bucket === "cover").map((line) => line.plannedCents));
  const cushion = sum(lines.filter((line) => line.bucket === "cushion").map((line) => line.plannedCents));
  const crush = sum(lines.filter((line) => line.bucket === "crush").map((line) => line.plannedCents));
  const bills = sum(lines.filter((line) => line.group === "bill" && !line.debtId).map((line) => line.plannedCents));
  const minimums = sum(lines.filter((line) => line.debtId).map((line) => line.plannedCents));
  const life = sum(lines.filter((line) => line.group === "personal").map((line) => line.plannedCents));

  if (
    user.pathCompletedThrough === 3 &&
    step4Ready(user.emergencyFundCents, cover) &&
    params.step !== "4"
  ) {
    await prisma.user.update({ where: { id: user.id }, data: { pathCompletedThrough: 4 } });
    redirect("/path?monthSaved=1");
  }

  const active = activeStep(user.pathCompletedThrough);
  const requested = Number(params.step);
  const step = canViewStep(requested, user.pathCompletedThrough) ? requested : active;
  const frequency: PayFrequency = isPayFrequency(user.payFrequency) ? user.payFrequency : "biweekly";
  const transfers = transferPlan({
    paycheckCents: user.paycheckCents,
    frequency,
    billCents: sum(lines.filter((line) => line.bucket === "cover" && line.group === "bill").map((line) => line.plannedCents)),
    personalCents: life,
    cushionCents: cushion,
    crushCents: crush,
  });

  const bounds = monthBounds(today.year, today.month);
  const transactions = await prisma.transaction.findMany({
    where: { userId: user.id, date: { gte: bounds.start, lte: bounds.end }, amountCents: { gt: 0 } },
  });
  const spentByLine = new Map<string, number>();
  for (const transaction of transactions) {
    if (!transaction.lineId) continue;
    spentByLine.set(transaction.lineId, (spentByLine.get(transaction.lineId) ?? 0) + transaction.amountCents);
  }
  const comparisons = lines
    .filter((line) => line.plannedCents > 0 || (spentByLine.get(line.id) ?? 0) > 0)
    .map((line) => ({
      id: line.id,
      name: line.name,
      planned: line.plannedCents,
      spent: spentByLine.get(line.id) ?? 0,
    }));
  const overspent = comparisons.filter((line) => line.planned > 0 && line.spent > line.planned);

  const debts = await prisma.debt.findMany({
    where: { userId: user.id, archivedAt: null },
  });
  const openDebts = debts.filter((debt) => !debt.paidOffAt && debt.balanceCents > 0);
  const paidOff = debts.filter((debt) => debt.paidOffAt || debt.balanceCents === 0);
  const freedMinimums = sum(paidOff.map((debt) => debt.minimumCents));
  const projection = projectPayoff(
    openDebts.map((debt) => ({
      id: debt.id,
      name: debt.name,
      balanceCents: debt.balanceCents,
      aprBps: debt.aprBps,
      minimumCents: debt.minimumCents,
    })),
    crush + freedMinimums,
    user.smallDebtThresholdCents,
  );
  const ordered = sortPayoffOrder(
    openDebts.map((debt) => ({
      id: debt.id,
      name: debt.name,
      balanceCents: debt.balanceCents,
      aprBps: debt.aprBps,
      minimumCents: debt.minimumCents,
    })),
    user.smallDebtThresholdCents,
  );
  const target = ordered[0];
  const following = ordered[1];
  const eta = savingsEta({
    savedCents: user.emergencyFundCents,
    targetCents: cover,
    monthlyCents: cushion,
    year: today.year,
    month: today.month,
  });
  const offer = step3OfferReady({
    startedOn: user.pathStep3StartedOn,
    today: today.iso,
    overspentCategories: overspent.length,
  });

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-sm text-muted-foreground">Step {step} of 5</p>
        <h1 className="font-display text-4xl font-medium tracking-tight">Your Comeback Path</h1>
        <p className="mt-1 text-sm text-muted-foreground">One step at a time. You don't have to guess what comes next.</p>
      </div>
      <ol className="grid grid-cols-5 gap-1" aria-label="Path progress">
        {PATH_STEPS.map((item) => {
          const done = item.step <= user.pathCompletedThrough;
          const current = item.step === active;
          const open = canViewStep(item.step, user.pathCompletedThrough);
          const className = `h-2 rounded-full ${done ? "bg-primary" : current ? "bg-cushion" : "bg-muted"}`;
          return (
            <li key={item.step}>
              {open ? (
                <Link href={`/path?step=${item.step}`} aria-label={item.title} className={`block ${className}`} />
              ) : (
                <span className={`block ${className}`} />
              )}
            </li>
          );
        })}
      </ol>

      {params.monthSaved === "1" && step === 5 ? (
        <p className="rounded-2xl bg-[oklch(0.93_0.05_85)] px-4 py-3 text-sm">
          One month of expenses is saved. You'll finally feel less stressed about money. Now the extra can go to debt.
        </p>
      ) : null}

      {step === 1 ? (
        <StepFrame
          title="Open your four accounts"
          body="Your paycheck needs four homes. Open them at one bank or four. The name on the account can be anything. The job is what matters."
        >
          <AccountCard
            index="1"
            title="Income account"
            body="Your paycheck lands here. Money only leaves by a transfer. You don't spend from this account."
            amount={
              user.paycheckCents > 0
                ? `After the other transfers, about ${formatMoney(Math.max(0, transfers.leftover))} stays until next payday.`
                : "Your paycheck amount will show here once it's in the plan."
            }
            account="income"
            open={user.openedIncome}
          />
          <AccountCard
            index="2"
            title="Recurring account"
            body="Bills, subscriptions, and debt minimums come out of here."
            amount={`Transfer ${formatMoney(transfers.recurring)} each payday.`}
            account="recurring"
            open={user.openedRecurring}
          />
          <AccountCard
            index="3"
            title="Personal spending account"
            body="Gas, groceries, date night, and gifts. When this account is empty, you're done until next payday."
            amount={`Transfer ${formatMoney(transfers.personal)} each payday.`}
            account="personal"
            open={user.openedPersonal}
          />
          <AccountCard
            index="4"
            title="Savings account"
            body="This one is the emergency fund. Leave the debit card off it if you can."
            amount={`Transfer ${formatMoney(transfers.savings)} each payday.`}
            account="savings"
            open={user.openedSavings}
          />
          {step === active ? (
            <PathConfirm
              step={1}
              disabled={!step1Ready([user.openedIncome, user.openedRecurring, user.openedPersonal, user.openedSavings].filter(Boolean).length)}
              label="I've done this"
            />
          ) : (
            <DoneNote />
          )}
        </StepFrame>
      ) : null}

      {step === 2 ? (
        <StepFrame
          title="Build your budget"
          body="Give every dollar a job. Cover comes first, then Cushion, then Crush. This step is done when nothing is left sitting around."
        >
          <div className="rounded-3xl bg-card p-4 ring-1 ring-foreground/10">
            <p className="text-sm text-muted-foreground">Left to assign</p>
            <p className={`font-display text-5xl font-medium ${left === 0 ? "text-primary" : "text-crush"}`}>
              {formatMoney(left)}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {left === 0 ? "Every dollar has a job." : "This step waits until that number is $0."}
            </p>
          </div>
          <ul className="flex flex-col gap-2 text-sm">
            <GuideRow title="Cover · bills" detail={formatMoney(bills)} href="/budget" />
            <GuideRow title="Cover · everyday spending" detail={formatMoney(life)} href="/budget" />
            <GuideRow title="Cover · debt minimums" detail={formatMoney(minimums)} href="/debts" />
            <GuideRow title="Cushion · savings" detail={formatMoney(cushion)} href="/budget" />
            <GuideRow title="Crush · extra on debt" detail={formatMoney(crush)} href="/budget" />
          </ul>
          {step === active ? (
            <PathConfirm step={2} disabled={!step2Ready(income, left)} label="I've done this" />
          ) : (
            <DoneNote />
          )}
          <p className="text-sm text-muted-foreground">
            You bring home {formatMoney(income)} this month. Add the bills, the life stuff, the debts, and a savings number in the plan.
          </p>
          <Link href="/budget" className="text-sm font-medium underline underline-offset-2">
            Open the plan
          </Link>
        </StepFrame>
      ) : null}

      {step === 3 ? (
        <StepFrame
          title="Stay inside the plan"
          body="This month, stick to the numbers. No overspending, and no new credit card charges. Pay the minimums only. Any extra goes to savings, not to debt."
        >
          <p className="rounded-2xl bg-secondary px-4 py-3 text-sm">
            Crush stays at {formatMoney(crush)}. Minimums on the debts are {formatMoney(minimums)}. Everything extra is for the emergency fund.
          </p>
          {offer && step === active ? (
            <p className="rounded-2xl bg-[oklch(0.93_0.05_85)] px-4 py-3 text-sm">
              A full month has passed and nothing is over the plan. If you also didn't add new card charges, you can mark this done.
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">
              {overspent.length > 0
                ? `${overspent.length} ${overspent.length === 1 ? "category is" : "categories are"} over. You can still mark this done when the month was honest and the cards didn't grow.`
                : "You can mark this done after a full month inside the budget. You don't have to wait for the app to count the days."}
            </p>
          )}
          {step === active ? <PathConfirm step={3} label="I've done this" /> : <DoneNote />}
          <ul className="flex flex-col gap-2">
            {comparisons.length === 0 ? (
              <li className="text-sm text-muted-foreground">Nothing spent yet this month. Log it as you go.</li>
            ) : (
              comparisons.map((line) => {
                const over = line.planned > 0 && line.spent > line.planned;
                return (
                  <li key={line.id} className="rounded-2xl bg-card p-3 ring-1 ring-foreground/10">
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <span className="font-medium">{line.name}</span>
                      <span className="tabular-nums">
                        {formatMoney(line.spent)} / {formatMoney(line.planned)}
                      </span>
                    </div>
                    <Progress
                      className="mt-2"
                      value={line.planned === 0 ? 0 : Math.min(100, (line.spent / line.planned) * 100)}
                    />
                    {over ? (
                      <p className="mt-1 text-xs text-crush">Over by {formatMoney(line.spent - line.planned)}</p>
                    ) : null}
                  </li>
                );
              })
            )}
          </ul>
          <Link href="/spend" className="text-sm font-medium underline underline-offset-2">
            Add spending
          </Link>
        </StepFrame>
      ) : null}

      {step === 4 ? (
        <StepFrame
          title="Save one month of expenses"
          body="One month of Cover, sitting in savings. Still pay minimums only. The extra keeps going to the emergency fund. When you hit this, money feels less scary."
        >
          <div className="rounded-3xl bg-card p-4 ring-1 ring-foreground/10">
            <p className="text-sm text-muted-foreground">Emergency fund</p>
            <p className="font-display text-5xl font-medium">{formatMoney(user.emergencyFundCents)}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              of {formatMoney(cover)} · one month of Cover
            </p>
            <Progress
              className="mt-3"
              value={cover === 0 ? 0 : Math.min(100, (user.emergencyFundCents / cover) * 100)}
            />
            <p className="mt-2 text-sm">
              {eta.reached
                ? "You're there. You'll finally feel less stressed about money."
                : `${formatMoney(eta.leftCents)} still to go.`}
            </p>
            {!eta.reached && eta.months != null ? (
              <p className="mt-1 text-sm text-muted-foreground">
                At {formatMoney(cushion)} a month into Cushion, that's around {formatMonth(eta.year, eta.month)}.
              </p>
            ) : null}
            {!eta.reached && eta.months == null && cover > 0 ? (
              <p className="mt-1 text-sm text-muted-foreground">
                Add a Cushion amount in the plan and we'll estimate the date.
              </p>
            ) : null}
          </div>
          {step === active ? (
            <PathConfirm step={4} disabled={!step4Ready(user.emergencyFundCents, cover)} label="I've done this" />
          ) : (
            <div className="flex flex-col gap-2">
              <p className="text-sm">You'll finally feel less stressed about money. This month of expenses is saved.</p>
              <DoneNote />
            </div>
          )}
          <p className="text-sm text-muted-foreground">Crush is still {formatMoney(crush)}. Debt gets the minimum, and that's it.</p>
          <Link href="/fund" className="text-sm font-medium underline underline-offset-2">
            See the full cushion, including 3 and 6 months
          </Link>
        </StepFrame>
      ) : null}

      {step === 5 ? (
        <StepFrame
          title="Crush the debt"
          body="The accounts are open, the budget holds, and one month of expenses is saved. Now extra money goes to debt."
        >
          <div className="rounded-3xl bg-card p-4 ring-1 ring-foreground/10">
            <p className="text-sm text-muted-foreground">Send this extra</p>
            <p className="font-display text-5xl font-medium">{formatMoney(crush + freedMinimums)}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {formatMoney(crush)} from Crush
              {freedMinimums > 0 ? `, plus ${formatMoney(freedMinimums)} in minimums already freed.` : "."}
            </p>
            {target ? (
              <p className="mt-3 text-sm">
                Attack <span className="font-medium">{target.name}</span> next
                {target.balanceCents <= user.smallDebtThresholdCents ? ", because it's a small debt." : ", because it has the highest rate left."}{" "}
                Balance {formatMoney(target.balanceCents)}.
              </p>
            ) : (
              <p className="mt-3 text-sm">No open debts. The crush work is done.</p>
            )}
            {target && following ? (
              <p className="mt-2 text-sm text-muted-foreground">
                When {target.name} is gone, its {formatMoney(target.minimumCents)} minimum rolls onto {following.name}.
              </p>
            ) : null}
            {projection.months && projection.months > 0 ? (
              <p className="mt-2 text-sm">
                Debt-free around {formatMonth(
                  addMonths(today.year, today.month, projection.months - 1).year,
                  addMonths(today.year, today.month, projection.months - 1).month,
                )}.
              </p>
            ) : null}
          </div>
          {left > 0 ? (
            <div className="flex flex-col gap-2">
              <p className="text-sm">{formatMoney(left)} still needs a job. Put it on the debt you're attacking.</p>
              <SendToCrush label={`Put ${formatMoney(left)} on Crush`} />
            </div>
          ) : null}
          <ol className="flex flex-col gap-2">
            {ordered.map((debt, index) => (
              <li key={debt.id} className="rounded-2xl bg-card px-4 py-3 text-sm ring-1 ring-foreground/10">
                <span className="text-muted-foreground">#{index + 1} · {debt.balanceCents <= user.smallDebtThresholdCents ? "small debt" : "by interest rate"}</span>
                <span className="mt-1 block font-medium">{debt.name}</span>
                <span className="text-muted-foreground">{formatMoney(debt.balanceCents)}</span>
              </li>
            ))}
          </ol>
          <Link href="/debts" className="text-sm font-medium underline underline-offset-2">
            Open the debt list
          </Link>
        </StepFrame>
      ) : null}

      {step < active ? (
        <Link href="/path" className="text-sm font-medium underline underline-offset-2">
          Back to step {active}
        </Link>
      ) : null}
    </div>
  );
}

function StepFrame({
  title,
  body,
  children,
}: {
  title: string;
  body: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4">
      <div>
        <h2 className="font-display text-3xl font-medium tracking-tight">{title}</h2>
        <p className="mt-2 text-sm text-muted-foreground">{body}</p>
      </div>
      {children}
    </section>
  );
}

function AccountCard({
  index,
  title,
  body,
  amount,
  account,
  open,
}: {
  index: string;
  title: string;
  body: string;
  amount: string;
  account: "income" | "recurring" | "personal" | "savings";
  open: boolean;
}) {
  return (
    <article className="rounded-3xl bg-card p-4 ring-1 ring-foreground/10">
      <p className="text-sm text-muted-foreground">{index}</p>
      <h3 className="font-display text-2xl font-medium">{title}</h3>
      <p className="mt-1 text-sm text-muted-foreground">{body}</p>
      <p className="mt-2 text-sm font-medium">{amount}</p>
      <AccountToggle account={account} open={open} label="I've opened this" />
    </article>
  );
}

function GuideRow({ title, detail, href }: { title: string; detail: string; href: string }) {
  return (
    <li>
      <Link href={href} className="flex items-center justify-between gap-3 rounded-2xl bg-card px-4 py-3 ring-1 ring-foreground/10">
        <span>{title}</span>
        <span className="font-medium tabular-nums">{detail}</span>
      </Link>
    </li>
  );
}

function DoneNote() {
  return <p className="text-sm text-primary">You finished this step. You can look back anytime.</p>;
}
