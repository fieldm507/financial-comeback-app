"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MoneyField } from "@/components/money-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BUCKETS, type Bucket, type LineGroup } from "@/lib/constants";
import { addMonths, formatMonth } from "@/lib/dates";
import { formatMoney, sum } from "@/lib/money";
import { cushionProgress } from "@/lib/plan";
import { projectPayoff, type DebtInput } from "@/lib/payoff";
import { resultError, resultMessage } from "@/lib/result";
import { addLine, deleteLine, savePlan } from "@/server/plan-actions";

export type EditorLine = {
  id: string;
  bucket: Bucket;
  group: LineGroup;
  name: string;
  plannedCents: number;
  debtId: string | null;
  spentCents: number;
};

export function BudgetEditor({
  year,
  month,
  revision,
  incomeCents,
  lines,
  debts,
  emergencyFundCents,
  smallDebtCents,
  minimumsOnly,
  carried,
}: {
  year: number;
  month: number;
  revision: string;
  incomeCents: number;
  lines: EditorLine[];
  debts: DebtInput[];
  emergencyFundCents: number;
  smallDebtCents: number;
  minimumsOnly?: boolean;
  carried: boolean;
}) {
  const router = useRouter();
  const [income, setIncome] = useState(incomeCents);
  const [items, setItems] = useState(lines);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const incomeRef = useRef(incomeCents);
  const itemsRef = useRef(lines);

  useEffect(() => {
    incomeRef.current = incomeCents;
    itemsRef.current = lines;
    setIncome(incomeCents);
    setItems(lines);
  }, [revision, incomeCents, lines]);

  const planned = sum(items.map((line) => line.plannedCents));
  const left = income - planned;
  const crush = sum(items.filter((line) => line.bucket === "crush").map((line) => line.plannedCents));
  const cover = sum(items.filter((line) => line.bucket === "cover").map((line) => line.plannedCents));
  const projection = projectPayoff(debts, crush, smallDebtCents);
  const fund = cushionProgress(cover, emergencyFundCents);
  const debtFree = (() => {
    if (!projection.months || projection.months <= 0) return null;
    const when = addMonths(year, month, projection.months - 1);
    return formatMonth(when.year, when.month);
  })();
  const sooner = projectPayoff(debts, crush + 5000, smallDebtCents);
  const monthsSooner =
    projection.months && sooner.months && sooner.months < projection.months
      ? projection.months - sooner.months
      : 0;

  async function persist(nextIncome = incomeRef.current, nextItems = itemsRef.current) {
    setStatus("Saving…");
    setError("");
    const result = await savePlan({
      year,
      month,
      incomeCents: nextIncome,
      lines: nextItems.map((line) => ({
        id: line.id,
        name: line.name,
        plannedCents: line.plannedCents,
      })),
    });
    const problem = resultError(result);
    if (problem) {
      setStatus("");
      setError(problem);
      return false;
    }
    setStatus(resultMessage(result) ?? "Saved");
    router.refresh();
    return true;
  }

  function patch(id: string, update: Partial<EditorLine>, save = false) {
    const next = itemsRef.current.map((line) => (line.id === id ? { ...line, ...update } : line));
    itemsRef.current = next;
    setItems(next);
    if (save) void persist(incomeRef.current, next);
  }

  return (
    <div className="flex flex-col gap-5">
      {minimumsOnly ? (
        <p className="rounded-2xl bg-secondary px-4 py-3 text-sm">
          You're on the part of the path where you pay minimums only. Extra money goes to savings, and Crush stays at $0.
        </p>
      ) : null}
      <section className="rounded-3xl bg-card px-5 py-6 ring-1 ring-foreground/10">
        <p className="text-sm text-muted-foreground">Left to assign</p>
        <p className={`font-display text-6xl font-medium tracking-tight ${left < 0 ? "text-crush" : "text-foreground"}`}>
          {formatMoney(left)}
        </p>
        <p className="mt-2 text-sm text-muted-foreground">
          {left === 0
            ? "Every dollar has a job."
            : left > 0
              ? "Give the rest a job. Cover first, then Cushion, then Crush."
              : "You've given jobs to more money than you bring home."}
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2 text-sm">
          <div className="rounded-2xl bg-muted px-3 py-3">
            <p className="text-muted-foreground">Debt-free</p>
            <p className="mt-1 font-medium">
              {debts.length === 0 ? "No debts listed" : projection.stalled ? "Not yet" : debtFree}
            </p>
          </div>
          <div className="rounded-2xl bg-muted px-3 py-3">
            <p className="text-muted-foreground">Emergency fund</p>
            <p className="mt-1 font-medium">
              {cover <= 0
                ? "Add Cover first"
                : fund.complete
                  ? "Six months saved"
                  : `Building ${fund.current?.months} month${fund.current?.months === 1 ? "" : "s"}`}
            </p>
          </div>
        </div>
        {monthsSooner > 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">
            Another $50 a month on Crush would finish {monthsSooner} month{monthsSooner === 1 ? "" : "s"} sooner.
          </p>
        ) : null}
      </section>

      {carried ? (
        <p className="rounded-2xl bg-secondary px-4 py-3 text-sm">
          This month started as a copy of the last one. Change anything that won't repeat.
        </p>
      ) : null}

      <section className="rounded-3xl bg-card p-4 ring-1 ring-foreground/10">
        <label className="text-sm text-muted-foreground" htmlFor="income">
          You bring home this month
        </label>
        <MoneyField
          id="income"
          label="Monthly income"
          cents={income}
          onChange={(cents) => {
            incomeRef.current = cents;
            setIncome(cents);
          }}
          onBlur={() => void persist()}
        />
        <p className="mt-2 text-xs text-muted-foreground">
          Some months have an extra paycheck. Change this number when that happens.
        </p>
        {status ? <p className="mt-2 text-xs text-muted-foreground">{status}</p> : null}
        {error ? <p className="mt-2 text-sm text-destructive">{error}</p> : null}
      </section>

      <Bucket
        bucket="cover"
        total={cover}
        lines={items.filter((line) => line.bucket === "cover")}
        onPatch={patch}
        onDelete={async (id) => {
          const result = await deleteLine(id);
          const problem = resultError(result);
          if (problem) setError(problem);
          else router.refresh();
        }}
        onAdd={async (name, group) => {
          const saved = await persist();
          if (!saved) return;
          const result = await addLine({ year, month, bucket: "cover", group, name });
          const problem = resultError(result);
          if (problem) setError(problem);
          else router.refresh();
        }}
      />
      <Bucket
        bucket="cushion"
        total={sum(items.filter((line) => line.bucket === "cushion").map((line) => line.plannedCents))}
        lines={items.filter((line) => line.bucket === "cushion")}
        onPatch={patch}
        onDelete={async (id) => {
          const result = await deleteLine(id);
          if (!resultError(result)) router.refresh();
        }}
        onAdd={async (name) => {
          const saved = await persist();
          if (!saved) return;
          const result = await addLine({ year, month, bucket: "cushion", group: "savings", name });
          if (!resultError(result)) router.refresh();
        }}
      />
      <Bucket
        bucket="crush"
        total={crush}
        lines={items.filter((line) => line.bucket === "crush")}
        onPatch={patch}
        onDelete={async (id) => {
          const result = await deleteLine(id);
          if (!resultError(result)) router.refresh();
        }}
        onAdd={async (name) => {
          const saved = await persist();
          if (!saved) return;
          const result = await addLine({ year, month, bucket: "crush", group: "extra", name });
          if (!resultError(result)) router.refresh();
        }}
      />

      <details className="rounded-2xl bg-card px-4 py-3 text-sm ring-1 ring-foreground/10">
        <summary className="cursor-pointer font-medium">What Cover, Cushion, and Crush mean</summary>
        <p className="mt-2 text-muted-foreground">{BUCKETS.cover.hint}</p>
        <p className="mt-2 text-muted-foreground">{BUCKETS.cushion.hint}</p>
        <p className="mt-2 text-muted-foreground">{BUCKETS.crush.hint}</p>
      </details>
    </div>
  );
}

function Bucket({
  bucket,
  total,
  lines,
  onPatch,
  onDelete,
  onAdd,
}: {
  bucket: Bucket;
  total: number;
  lines: EditorLine[];
  onPatch: (id: string, update: Partial<EditorLine>, save?: boolean) => void;
  onDelete: (id: string) => Promise<void>;
  onAdd: (name: string, group: LineGroup) => Promise<void>;
}) {
  const info = BUCKETS[bucket];
  const groups: { group: LineGroup; label: string }[] =
    bucket === "cover"
      ? [
          { group: "bill", label: "Bills" },
          { group: "personal", label: "Life" },
        ]
      : bucket === "cushion"
        ? [{ group: "savings", label: "Savings" }]
        : [{ group: "extra", label: "Extra on debt" }];

  return (
    <section className="rounded-3xl bg-card p-4 ring-1 ring-foreground/10">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2
            className={`font-display text-3xl font-medium ${
              bucket === "cover" ? "text-cover" : bucket === "cushion" ? "text-cushion" : "text-crush"
            }`}
          >
            {info.title}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">{info.hint}</p>
        </div>
        <p className="font-medium tabular-nums">{formatMoney(total)}</p>
      </div>
      {groups.map((group) => (
        <div key={group.group} className="mt-4">
          <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{group.label}</h3>
          <ul className="mt-1">
            {lines.filter((line) => line.group === group.group).map((line) => (
              <li key={line.id} className="border-b border-border/70 py-3">
                <div className="flex items-center gap-2">
                  <Input
                    aria-label={`${line.name} name`}
                    value={line.name}
                    disabled={Boolean(line.debtId)}
                    onChange={(event) => onPatch(line.id, { name: event.target.value })}
                    onBlur={() => onPatch(line.id, {}, true)}
                  />
                  {line.debtId ? (
                    <p className="w-28 text-right text-base font-medium tabular-nums">
                      {formatMoney(line.plannedCents)}
                    </p>
                  ) : (
                    <MoneyField
                      label={`${line.name} amount`}
                      className="w-28"
                      cents={line.plannedCents}
                      onChange={(cents) => onPatch(line.id, { plannedCents: cents })}
                      onBlur={() => onPatch(line.id, {}, true)}
                    />
                  )}
                </div>
                <div className="mt-1 flex items-center justify-between text-xs text-muted-foreground">
                  {line.debtId ? (
                    <Link href="/debts" className="underline underline-offset-2">
                      Change this minimum on Debts
                    </Link>
                  ) : (
                    <button type="button" onClick={() => void onDelete(line.id)}>
                      Remove
                    </button>
                  )}
                  {line.spentCents > 0 ? <span>Spent {formatMoney(line.spentCents)}</span> : <span />}
                </div>
              </li>
            ))}
          </ul>
          <AddRow placeholder={`Add to ${group.label.toLowerCase()}`} onAdd={(name) => onAdd(name, group.group)} />
        </div>
      ))}
    </section>
  );
}

function AddRow({ placeholder, onAdd }: { placeholder: string; onAdd: (name: string) => Promise<void> }) {
  const [name, setName] = useState("");
  const [pending, setPending] = useState(false);
  return (
    <form
      className="mt-3 flex gap-2"
      onSubmit={async (event) => {
        event.preventDefault();
        const next = name.trim();
        if (!next) return;
        setPending(true);
        await onAdd(next);
        setName("");
        setPending(false);
      }}
    >
      <Input
        aria-label={placeholder}
        placeholder={placeholder}
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      <Button type="submit" variant="outline" className="h-12" disabled={pending}>
        Add
      </Button>
    </form>
  );
}
