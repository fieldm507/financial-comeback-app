"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MoneyField } from "@/components/money-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { addMonths, formatMonth } from "@/lib/dates";
import { formatApr, formatMoney } from "@/lib/money";
import { monthlyInterest, projectPayoff, type DebtInput } from "@/lib/payoff";
import { resultError, resultMessage } from "@/lib/result";
import { addDebt, archiveDebt, logPayment, setDebtBalance, updateDebt } from "@/server/debt-actions";

export type DebtView = DebtInput & {
  startingBalanceCents: number;
  paidOff: boolean;
};

export function DebtScreen({
  debts,
  crushCents,
  year,
  month,
  today,
}: {
  debts: DebtView[];
  crushCents: number;
  year: number;
  month: number;
  today: string;
}) {
  const open = debts.filter((debt) => !debt.paidOff && debt.balanceCents > 0);
  const wins = debts.filter((debt) => debt.paidOff || debt.balanceCents === 0);
  const projection = projectPayoff(open, crushCents);
  const when =
    projection.months && projection.months > 0
      ? formatMonth(addMonths(year, month, projection.months - 1).year, addMonths(year, month, projection.months - 1).month)
      : null;

  return (
    <div className="flex flex-col gap-5">
      <section className="rounded-3xl bg-card p-5 ring-1 ring-foreground/10">
        <p className="text-sm text-muted-foreground">Debt-free</p>
        <p className="font-display text-4xl font-medium">
          {open.length === 0 ? "You're out of consumer debt." : projection.stalled ? "Payments aren't winning yet" : when}
        </p>
        <p className="mt-2 text-sm text-muted-foreground">
          {open.length === 0
            ? "Give the Crush dollars a new job, usually Cushion."
            : projection.stalled
              ? "The minimums aren't covering the interest. Raising Crush, even a little, changes the date."
              : `If you keep putting ${formatMoney(crushCents)} extra on the smallest one. About ${formatMoney(projection.totalInterestCents)} of the remaining path is interest.`}
        </p>
      </section>

      <p className="text-sm text-muted-foreground">
        Pay the minimum on all of them. Put the extra on the smallest balance. If two balances match, the higher interest rate goes first.
      </p>

      {open.map((debt) => {
        const projected = projection.perDebt.find((item) => item.id === debt.id);
        const payoff = projected?.payoffMonthIndex
          ? formatMonth(
              addMonths(year, month, projected.payoffMonthIndex - 1).year,
              addMonths(year, month, projected.payoffMonthIndex - 1).month,
            )
          : "No date yet";
        const interest = monthlyInterest(debt.balanceCents, debt.aprBps);
        const paid = Math.max(0, debt.startingBalanceCents - debt.balanceCents);
        const pct = debt.startingBalanceCents === 0 ? 0 : Math.min(100, (paid / debt.startingBalanceCents) * 100);
        return (
          <article key={debt.id} className="rounded-3xl bg-card p-4 ring-1 ring-foreground/10">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs text-muted-foreground">#{projected?.order ?? ""} · smallest first</p>
                <h2 className="font-display text-2xl font-medium">{debt.name}</h2>
              </div>
              <p className="text-right font-medium tabular-nums">{formatMoney(debt.balanceCents)}</p>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              {formatApr(debt.aprBps)} · minimum {formatMoney(debt.minimumCents)}
            </p>
            <Progress className="mt-3" value={pct} />
            <p className="mt-2 text-sm">Gone by {payoff}</p>
            {debt.minimumCents < interest ? (
              <p className="mt-2 text-sm text-crush">
                The minimum doesn't cover the interest, so this can grow while smaller debts get the extra. When those are gone, the payment rolls here.
              </p>
            ) : null}
            <DebtTools debt={debt} today={today} />
          </article>
        );
      })}

      <AddDebtForm />

      {wins.length > 0 ? (
        <section>
          <h2 className="font-display text-2xl font-medium">Paid off</h2>
          <ul className="mt-2 flex flex-col gap-2">
            {wins.map((debt) => (
              <li key={debt.id} className="rounded-2xl bg-secondary px-4 py-3">
                <span className="font-medium">{debt.name}</span>
                <span className="mt-1 block text-sm text-muted-foreground">This one's gone.</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function DebtTools({ debt, today }: { debt: DebtView; today: string }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [amount, setAmount] = useState(0);
  const [balance, setBalance] = useState(debt.balanceCents);
  const [name, setName] = useState(debt.name);
  const [apr, setApr] = useState((debt.aprBps / 100).toFixed(2).replace(/\.00$/, ""));
  const [minimum, setMinimum] = useState(debt.minimumCents);
  const [date, setDate] = useState(today);
  const [kind, setKind] = useState<"minimum" | "extra">("extra");
  const [removeOpen, setRemoveOpen] = useState(false);
  const [pending, setPending] = useState(false);

  async function run(action: () => Promise<{ error?: string; message?: string; ok?: boolean }>) {
    setPending(true);
    setError("");
    setMessage("");
    const result = await action();
    setPending(false);
    const problem = resultError(result);
    if (problem) setError(problem);
    else {
      setMessage(resultMessage(result) ?? "Saved.");
      setAmount(0);
      router.refresh();
    }
  }

  return (
    <details className="mt-3">
      <summary className="cursor-pointer text-sm font-medium">Update this debt</summary>
      <div className="mt-3 flex flex-col gap-3">
        <p className="text-sm font-medium">Log a payment</p>
        <MoneyField label="Payment amount" cents={amount} onChange={setAmount} />
        <div className="grid grid-cols-2 gap-2">
          {(["extra", "minimum"] as const).map((value) => (
            <button
              key={value}
              type="button"
              className={`rounded-xl px-3 py-3 text-sm ${kind === value ? "bg-primary text-primary-foreground" : "bg-muted"}`}
              onClick={() => setKind(value)}
            >
              {value === "extra" ? "Extra (Crush)" : "Minimum"}
            </button>
          ))}
        </div>
        <Input type="date" aria-label="Payment date" value={date} onChange={(event) => setDate(event.target.value)} />
        <Button size="touch" disabled={pending} onClick={() => run(() => logPayment({ debtId: debt.id, amountCents: amount, date, kind, note: "" }))}>
          Log payment
        </Button>
        <p className="text-sm font-medium">My statement says</p>
        <MoneyField label="Statement balance" cents={balance} onChange={setBalance} />
        <Button variant="outline" disabled={pending} onClick={() => run(() => setDebtBalance({ debtId: debt.id, balanceCents: balance, date }))}>
          Match the statement
        </Button>
        <p className="text-sm font-medium">Name, rate, minimum</p>
        <Input aria-label="Debt name" value={name} onChange={(event) => setName(event.target.value)} />
        <Input aria-label="Interest rate" inputMode="decimal" value={apr} onChange={(event) => setApr(event.target.value)} />
        <MoneyField label="Minimum" cents={minimum} onChange={setMinimum} />
        <Button variant="outline" disabled={pending} onClick={() => run(() => updateDebt({ id: debt.id, name, apr, minimumCents: minimum }))}>
          Save details
        </Button>
        <Button variant="ghost" className="text-destructive" onClick={() => setRemoveOpen(true)}>
          Remove from my list
        </Button>
        {message ? <p className="text-sm text-primary">{message}</p> : null}
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
      </div>
      <Dialog open={removeOpen} onOpenChange={setRemoveOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove {debt.name}?</DialogTitle>
            <DialogDescription>
              It leaves the plan. Past payments stay in your history.
            </DialogDescription>
          </DialogHeader>
          <Button
            variant="destructive"
            disabled={pending}
            onClick={() =>
              run(async () => {
                const result = await archiveDebt(debt.id);
                setRemoveOpen(false);
                return result;
              })
            }
          >
            Remove it
          </Button>
        </DialogContent>
      </Dialog>
    </details>
  );
}

function AddDebtForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [balance, setBalance] = useState(0);
  const [apr, setApr] = useState("");
  const [minimum, setMinimum] = useState(0);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  return (
    <form
      className="flex flex-col gap-3 rounded-3xl bg-card p-4 ring-1 ring-foreground/10"
      onSubmit={async (event) => {
        event.preventDefault();
        setPending(true);
        setError("");
        const result = await addDebt({ name, balanceCents: balance, apr, minimumCents: minimum });
        setPending(false);
        const problem = resultError(result);
        if (problem) {
          setError(problem);
          return;
        }
        setName("");
        setBalance(0);
        setApr("");
        setMinimum(0);
        router.refresh();
      }}
    >
      <h2 className="font-display text-2xl font-medium">Add a debt</h2>
      <Input aria-label="Debt name" placeholder="Car loan" value={name} onChange={(event) => setName(event.target.value)} />
      <MoneyField label="Balance" cents={balance} onChange={setBalance} />
      <Input aria-label="Interest rate" placeholder="Interest rate, like 6.5" inputMode="decimal" value={apr} onChange={(event) => setApr(event.target.value)} />
      <MoneyField label="Minimum payment" cents={minimum} onChange={setMinimum} />
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      <Button type="submit" size="touch" disabled={pending}>
        {pending ? "Adding…" : "Add debt"}
      </Button>
    </form>
  );
}
