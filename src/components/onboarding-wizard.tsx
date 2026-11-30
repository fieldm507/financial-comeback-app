"use client";

import { useEffect, useState } from "react";
import { Logo } from "@/components/logo";
import { MoneyField } from "@/components/money-field";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  BILL_SUGGESTIONS,
  DEFAULT_SMALL_DEBT_CENTS,
  FREQUENCIES,
  LIFE_DEFAULTS,
  LIFE_SUGGESTIONS,
  type PayFrequency,
} from "@/lib/constants";
import { formatMoney, parseApr, sum } from "@/lib/money";
import { monthlyIncomeFromPaycheck } from "@/lib/plan";
import { sortPayoffOrder } from "@/lib/payoff";
import { completeOnboarding } from "@/server/onboarding-actions";
import { logout } from "@/server/auth-actions";

type Row = { key: string; name: string; cents: number };
type DebtDraft = {
  key: string;
  name: string;
  balanceCents: number;
  apr: string;
  minimumCents: number;
};

const STORAGE_KEY = "fc-setup-v1";

export function OnboardingWizard({ firstName }: { firstName: string }) {
  const [step, setStep] = useState(0);
  const [withPartner, setWithPartner] = useState(false);
  const [partnerName, setPartnerName] = useState("");
  const [frequency, setFrequency] = useState<PayFrequency>("biweekly");
  const [paycheckCents, setPaycheckCents] = useState(0);
  const [bills, setBills] = useState<Row[]>([]);
  const [personal, setPersonal] = useState<Row[]>(
    LIFE_DEFAULTS.map((name) => ({ key: name, name, cents: 0 })),
  );
  const [debts, setDebts] = useState<DebtDraft[]>([]);
  const [savedCents, setSavedCents] = useState(0);
  const [cushionCents, setCushionCents] = useState(0);
  const [crushCents, setCrushCents] = useState(0);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (raw) {
      try {
        const saved = JSON.parse(raw) as Partial<{
          step: number;
          withPartner: boolean;
          partnerName: string;
          frequency: PayFrequency;
          paycheckCents: number;
          bills: Row[];
          personal: Row[];
          debts: DebtDraft[];
          savedCents: number;
          cushionCents: number;
          crushCents: number;
        }>;
        if (typeof saved.step === "number") setStep(saved.step);
        if (typeof saved.withPartner === "boolean") setWithPartner(saved.withPartner);
        if (typeof saved.partnerName === "string") setPartnerName(saved.partnerName);
        if (saved.frequency) setFrequency(saved.frequency);
        if (typeof saved.paycheckCents === "number") setPaycheckCents(saved.paycheckCents);
        if (saved.bills) setBills(saved.bills);
        if (saved.personal) setPersonal(saved.personal);
        if (saved.debts) setDebts(saved.debts);
        if (typeof saved.savedCents === "number") setSavedCents(saved.savedCents);
        if (typeof saved.cushionCents === "number") setCushionCents(saved.cushionCents);
        if (typeof saved.crushCents === "number") setCrushCents(saved.crushCents);
      } catch {
        sessionStorage.removeItem(STORAGE_KEY);
      }
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        step,
        withPartner,
        partnerName,
        frequency,
        paycheckCents,
        bills,
        personal,
        debts,
        savedCents,
        cushionCents,
        crushCents,
      }),
    );
  }, [
    ready,
    step,
    withPartner,
    partnerName,
    frequency,
    paycheckCents,
    bills,
    personal,
    debts,
    savedCents,
    cushionCents,
    crushCents,
  ]);

  const income = monthlyIncomeFromPaycheck(paycheckCents, frequency);
  const cover = sum([...bills, ...personal].map((row) => row.cents)) + sum(debts.map((debt) => debt.minimumCents));
  const left = income - cover - cushionCents - crushCents;
  const nextDebt = sortPayoffOrder(
    debts
      .filter((debt) => debt.balanceCents > 0 && debt.name.trim())
      .map((debt) => ({
        id: debt.key,
        name: debt.name.trim(),
        balanceCents: debt.balanceCents,
        aprBps: parseApr(debt.apr) ?? 0,
        minimumCents: debt.minimumCents,
      })),
  )[0];

  function next() {
    const problem = validate(step, { paycheckCents, bills, personal, debts });
    if (problem) {
      setError(problem);
      return;
    }
    setError("");
    if (step === 5) seedReview();
    setStep((value) => Math.min(6, value + 1));
  }

  function seedReview() {
    const room = income - cover;
    if (room <= 0) {
      setCushionCents(0);
      setCrushCents(0);
      return;
    }
    const saveFirst = savedCents < cover && cover > 0;
    const save = saveFirst ? Math.min(room, 10_000) : 0;
    setCushionCents(save);
    setCrushCents(room - save);
  }

  async function finish() {
    setPending(true);
    setError("");
    const result = await completeOnboarding({
      partnerName: withPartner ? partnerName : "",
      payFrequency: frequency,
      paycheckCents,
      bills,
      personal,
      debts,
      savedCents,
      cushionCents,
      crushCents,
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    });
    if (result?.error) {
      setError(result.error);
      setPending(false);
      return;
    }
    sessionStorage.removeItem(STORAGE_KEY);
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-lg flex-col px-4 py-5">
      <div className="flex items-center justify-between">
        <Logo href="/" />
        <form action={logout}>
          <Button type="submit" variant="ghost">
            Log out
          </Button>
        </form>
      </div>
      <p className="mt-6 text-sm text-muted-foreground">Step {step + 1} of 7</p>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
        <div className="h-full bg-primary" style={{ width: `${((step + 1) / 7) * 100}%` }} />
      </div>

      <div className="mt-6 flex flex-1 flex-col gap-5">
        {step === 0 ? (
          <section className="flex flex-col gap-4">
            <h1 className="font-display text-4xl font-medium tracking-tight">
              Hi {firstName}. This takes a few minutes.
            </h1>
            <p className="text-muted-foreground">
              We'll build Cover, Cushion, and Crush. You can change every number later.
            </p>
            <label className="flex items-center gap-3 rounded-2xl bg-card p-4 ring-1 ring-foreground/10">
              <Checkbox checked={withPartner} onCheckedChange={(checked) => setWithPartner(Boolean(checked))} />
              <span>I budget with a partner</span>
            </label>
            {withPartner ? (
              <div className="flex flex-col gap-2">
                <Label htmlFor="partner">Partner's name</Label>
                <Input
                  id="partner"
                  value={partnerName}
                  onChange={(event) => setPartnerName(event.target.value)}
                  placeholder="Alex"
                />
              </div>
            ) : null}
          </section>
        ) : null}

        {step === 1 ? (
          <section className="flex flex-col gap-4">
            <h1 className="font-display text-4xl font-medium tracking-tight">What hits your account?</h1>
            <p className="text-muted-foreground">Use take-home pay, after taxes. A rough number is fine.</p>
            <div className="flex flex-col gap-2">
              <Label htmlFor="paycheck">Paycheck</Label>
              <MoneyField id="paycheck" label="Paycheck" cents={paycheckCents} onChange={setPaycheckCents} />
            </div>
            <div className="grid gap-2">
              {FREQUENCIES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFrequency(item.id)}
                  className={`rounded-2xl px-4 py-3 text-left ring-1 ${
                    frequency === item.id ? "bg-primary text-primary-foreground ring-primary" : "bg-card ring-foreground/10"
                  }`}
                >
                  <span className="block font-medium">{item.label}</span>
                  <span className={`block text-sm ${frequency === item.id ? "text-primary-foreground/80" : "text-muted-foreground"}`}>
                    {item.help}
                  </span>
                </button>
              ))}
            </div>
            {paycheckCents > 0 ? (
              <p className="text-sm">That's about {formatMoney(income)} a month.</p>
            ) : null}
          </section>
        ) : null}

        {step === 2 ? (
          <RowStep
            title="The bills"
            hint="Rent, utilities, insurance, phone, subscriptions. Debt minimums come next."
            rows={bills}
            onChange={setBills}
            suggestions={BILL_SUGGESTIONS}
            addLabel="Add a bill"
          />
        ) : null}

        {step === 3 ? (
          <RowStep
            title="Everyday spending"
            hint="This is still Cover. Groceries, gas, date night, and gifts belong here. Leave a row at zero if it doesn't apply, or remove it."
            rows={personal}
            onChange={setPersonal}
            suggestions={LIFE_SUGGESTIONS}
            addLabel="Add something"
          />
        ) : null}

        {step === 4 ? (
          <section className="flex flex-col gap-4">
            <h1 className="font-display text-4xl font-medium tracking-tight">What do you owe?</h1>
            <p className="text-muted-foreground">
              The balance today, not the original amount. Skip this if you're debt-free.
            </p>
            {debts.map((debt) => (
              <div key={debt.key} className="flex flex-col gap-3 rounded-2xl bg-card p-4 ring-1 ring-foreground/10">
                <Input
                  aria-label="Debt name"
                  value={debt.name}
                  placeholder="Store card"
                  onChange={(event) => updateDebt(debt.key, { name: event.target.value })}
                />
                <MoneyField
                  label="Balance"
                  cents={debt.balanceCents}
                  onChange={(cents) => updateDebt(debt.key, { balanceCents: cents })}
                />
                <Input
                  aria-label="Interest rate"
                  inputMode="decimal"
                  placeholder="Interest rate, like 19.99"
                  value={debt.apr}
                  onChange={(event) => updateDebt(debt.key, { apr: event.target.value })}
                />
                <MoneyField
                  label="Minimum payment"
                  cents={debt.minimumCents}
                  onChange={(cents) => updateDebt(debt.key, { minimumCents: cents })}
                />
                <button type="button" className="self-start text-sm text-destructive" onClick={() => setDebts((rows) => rows.filter((row) => row.key !== debt.key))}>
                  Remove
                </button>
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              size="touch"
              onClick={() =>
                setDebts((rows) => [
                  ...rows,
                  { key: crypto.randomUUID(), name: "", balanceCents: 0, apr: "", minimumCents: 0 },
                ])
              }
            >
              Add a debt
            </Button>
          </section>
        ) : null}

        {step === 5 ? (
          <section className="flex flex-col gap-4">
            <h1 className="font-display text-4xl font-medium tracking-tight">What's already saved?</h1>
            <p className="text-muted-foreground">
              Money you could use in an emergency. Checking doesn't count. Zero is a fine place to start.
            </p>
            <MoneyField label="Emergency fund today" cents={savedCents} onChange={setSavedCents} />
          </section>
        ) : null}

        {step === 6 ? (
          <section className="flex flex-col gap-4">
            <h1 className="font-display text-4xl font-medium tracking-tight">Your first plan</h1>
            <p className="text-muted-foreground">
              You bring home about {formatMoney(income)}. Cover is {formatMoney(cover)}, including debt minimums.
            </p>
            <div className="rounded-2xl bg-card p-4 ring-1 ring-foreground/10">
              <p className="text-sm text-muted-foreground">Left to assign</p>
              <p className={`font-display text-5xl font-medium ${left < 0 ? "text-crush" : "text-primary"}`}>
                {formatMoney(left)}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {left === 0
                  ? "Every dollar has a job."
                  : left > 0
                    ? "Still waiting for a job."
                    : "Cover is bigger than your paycheck. You can still save this and fix it in the plan."}
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <Label>Cushion this month</Label>
              <MoneyField label="Cushion" cents={cushionCents} onChange={setCushionCents} />
            </div>
            <div className="flex flex-col gap-2">
              <Label>Crush this month</Label>
              <MoneyField label="Crush" cents={crushCents} onChange={setCrushCents} />
              {nextDebt ? (
                <p className="text-sm text-muted-foreground">
                  Extra payments go to {nextDebt.name} first. Debts of {formatMoney(DEFAULT_SMALL_DEBT_CENTS)} or less come before the higher interest rates. You can change that cutoff later.
                </p>
              ) : null}
            </div>
            <div className="flex flex-col gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  const room = Math.max(0, income - cover);
                  setCushionCents(0);
                  setCrushCents(room);
                }}
              >
                Put what's left on debt
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  const room = Math.max(0, income - cover);
                  const save = Math.min(room, 10_000);
                  setCushionCents(save);
                  setCrushCents(room - save);
                }}
              >
                Save $100 first, then debt
              </Button>
            </div>
          </section>
        ) : null}
      </div>

      {error ? (
        <p className="mt-4 text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      <div className="mt-4 flex gap-3 pb-4">
        {step > 0 ? (
          <Button type="button" variant="outline" size="touch" onClick={() => { setError(""); setStep((value) => value - 1); }}>
            Back
          </Button>
        ) : null}
        {step < 6 ? (
          <Button type="button" size="touch" className="flex-1" onClick={next}>
            Next
          </Button>
        ) : (
          <Button type="button" size="touch" className="flex-1" disabled={pending} onClick={finish}>
            {pending ? "Saving…" : "Save my budget"}
          </Button>
        )}
      </div>
    </div>
  );

  function updateDebt(key: string, patch: Partial<DebtDraft>) {
    setDebts((rows) => rows.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  }
}

function RowStep({
  title,
  hint,
  rows,
  onChange,
  suggestions,
  addLabel,
}: {
  title: string;
  hint: string;
  rows: Row[];
  onChange: (rows: Row[]) => void;
  suggestions: string[];
  addLabel: string;
}) {
  const [draft, setDraft] = useState("");
  const unused = suggestions.filter((name) => !rows.some((row) => row.name.toLowerCase() === name.toLowerCase()));
  return (
    <section className="flex flex-col gap-4">
      <h1 className="font-display text-4xl font-medium tracking-tight">{title}</h1>
      <p className="text-muted-foreground">{hint}</p>
      {rows.map((row) => (
        <div key={row.key} className="flex items-center gap-2">
          <Input
            aria-label="Name"
            value={row.name}
            onChange={(event) =>
              onChange(rows.map((item) => (item.key === row.key ? { ...item, name: event.target.value } : item)))
            }
          />
          <MoneyField
            label={`Amount for ${row.name || "item"}`}
            className="w-32"
            cents={row.cents}
            onChange={(cents) =>
              onChange(rows.map((item) => (item.key === row.key ? { ...item, cents } : item)))
            }
          />
          <button
            type="button"
            className="min-h-12 px-2 text-sm text-muted-foreground"
            onClick={() => onChange(rows.filter((item) => item.key !== row.key))}
            aria-label={`Remove ${row.name || "item"}`}
          >
            Remove
          </button>
        </div>
      ))}
      <div className="flex flex-wrap gap-2">
        {unused.map((name) => (
          <button
            key={name}
            type="button"
            className="rounded-full bg-card px-3 py-2 text-sm ring-1 ring-foreground/10"
            onClick={() => onChange([...rows, { key: crypto.randomUUID(), name, cents: 0 }])}
          >
            {name}
          </button>
        ))}
      </div>
      <div className="flex gap-2">
        <Input
          aria-label={addLabel}
          placeholder={addLabel}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
        />
        <Button
          type="button"
          variant="outline"
          className="h-12"
          onClick={() => {
            const name = draft.trim();
            if (!name) return;
            onChange([...rows, { key: crypto.randomUUID(), name, cents: 0 }]);
            setDraft("");
          }}
        >
          Add
        </Button>
      </div>
    </section>
  );
}

function validate(
  step: number,
  input: { paycheckCents: number; bills: Row[]; personal: Row[]; debts: DebtDraft[] },
) {
  if (step === 1 && input.paycheckCents <= 0) {
    return "Enter a paycheck amount, even a rough one.";
  }
  if (step === 2 || step === 3) {
    const rows = step === 2 ? input.bills : input.personal;
    if (rows.some((row) => !row.name.trim())) return "Every row needs a name, or remove it.";
  }
  if (step === 4) {
    for (const debt of input.debts) {
      if (!debt.name.trim()) return "Every debt needs a name, or remove it.";
      if (debt.balanceCents <= 0) return `Enter what you still owe on ${debt.name}.`;
      if (debt.apr.trim() && !/^\d+(\.\d{1,2})?%?$/.test(debt.apr.trim())) {
        return `Enter the interest rate for ${debt.name}, like 19.99. Use 0 if there's no interest.`;
      }
    }
  }
  return "";
}
