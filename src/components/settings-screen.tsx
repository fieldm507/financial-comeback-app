"use client";

import { useState } from "react";
import Link from "next/link";
import { MoneyField } from "@/components/money-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FREQUENCIES, PRICE_LABEL, type PayFrequency } from "@/lib/constants";
import { formatLongDate } from "@/lib/dates";
import { resultError, resultMessage } from "@/lib/result";
import { logout } from "@/server/auth-actions";
import {
  cancelDemoSubscription,
  openBillingPortal,
  refreshBilling,
} from "@/server/billing-actions";
import { changePassword, deleteAccount, updateProfile } from "@/server/settings-actions";

const ZONES = [
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Phoenix",
  "America/Los_Angeles",
  "America/Anchorage",
  "Pacific/Honolulu",
];

export function SettingsScreen({
  user,
}: {
  user: {
    name: string;
    email: string;
    partnerName: string;
    payFrequency: PayFrequency;
    paycheckCents: number;
    smallDebtThresholdCents: number;
    timeZone: string;
    subscriptionStatus: string;
    trialEndsAt: string | null;
    currentPeriodEnd: string | null;
    billingMode: string;
    stripeReady: boolean;
  };
}) {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link href="/more" className="text-sm text-muted-foreground underline underline-offset-2">
          Back
        </Link>
        <h1 className="mt-2 font-display text-4xl font-medium tracking-tight">Settings</h1>
      </div>
      <ProfileForm user={user} />
      <Billing user={user} />
      <PasswordForm />
      <DeleteForm />
      <form action={logout}>
        <Button type="submit" variant="outline" size="touch" className="w-full">
          Log out
        </Button>
      </form>
    </div>
  );
}

function ProfileForm({
  user,
}: {
  user: {
    name: string;
    partnerName: string;
    payFrequency: PayFrequency;
    paycheckCents: number;
    smallDebtThresholdCents: number;
    timeZone: string;
  };
}) {
  const [name, setName] = useState(user.name);
  const [partnerName, setPartnerName] = useState(user.partnerName);
  const [payFrequency, setPayFrequency] = useState(user.payFrequency);
  const [paycheck, setPaycheck] = useState((user.paycheckCents / 100).toString());
  const [smallDebtCents, setSmallDebtCents] = useState(user.smallDebtThresholdCents);
  const [timeZone, setTimeZone] = useState(
    ZONES.includes(user.timeZone) ? user.timeZone : "America/Chicago",
  );
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  return (
    <form
      className="flex flex-col gap-3 rounded-3xl bg-card p-4 ring-1 ring-foreground/10"
      onSubmit={async (event) => {
        event.preventDefault();
        setPending(true);
        setError("");
        setMessage("");
        const dollars = Number(paycheck.replace(/[$,]/g, ""));
        const result = await updateProfile({
          name,
          partnerName,
          payFrequency,
          paycheckCents: Number.isFinite(dollars) ? Math.round(dollars * 100) : -1,
          smallDebtThresholdCents: smallDebtCents,
          timeZone,
        });
        setPending(false);
        const problem = resultError(result);
        if (problem) setError(problem);
        else setMessage(resultMessage(result) ?? "Saved.");
      }}
    >
      <h2 className="font-display text-2xl font-medium">You</h2>
      <Label htmlFor="settings-name">Name</Label>
      <Input id="settings-name" value={name} onChange={(event) => setName(event.target.value)} />
      <Label htmlFor="partner">Partner's name</Label>
      <Input id="partner" value={partnerName} onChange={(event) => setPartnerName(event.target.value)} />
      <Label htmlFor="zone">Time zone</Label>
      <select
        id="zone"
        className="h-12 rounded-xl border border-input bg-card px-3"
        value={timeZone}
        onChange={(event) => setTimeZone(event.target.value)}
      >
        {ZONES.map((zone) => (
          <option key={zone} value={zone}>
            {zone.replace("America/", "").replace("_", " ")}
          </option>
        ))}
      </select>
      <Label htmlFor="freq">How often you're paid</Label>
      <select
        id="freq"
        className="h-12 rounded-xl border border-input bg-card px-3"
        value={payFrequency}
        onChange={(event) => setPayFrequency(event.target.value as PayFrequency)}
      >
        {FREQUENCIES.map((item) => (
          <option key={item.id} value={item.id}>
            {item.label}
          </option>
        ))}
      </select>
      <Label htmlFor="paycheck">Paycheck</Label>
      <Input id="paycheck" inputMode="decimal" value={paycheck} onChange={(event) => setPaycheck(event.target.value)} />
      <p className="text-xs text-muted-foreground">
        This changes the payday math. A month's plan stays as you set it, so an extra paycheck doesn't surprise you.
      </p>
      <Label htmlFor="small-debt">Small debt cutoff</Label>
      <MoneyField
        id="small-debt"
        label="Small debt cutoff"
        cents={smallDebtCents}
        onChange={setSmallDebtCents}
      />
      <p className="text-xs text-muted-foreground">
        Debts at or under this amount are paid smallest first. After those are gone, extra money goes to the highest interest rate.
      </p>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      {message ? <p className="text-sm text-primary">{message}</p> : null}
      <Button type="submit" size="touch" disabled={pending}>
        {pending ? "Saving…" : "Save"}
      </Button>
    </form>
  );
}

function Billing({
  user,
}: {
  user: {
    email: string;
    subscriptionStatus: string;
    trialEndsAt: string | null;
    currentPeriodEnd: string | null;
    billingMode: string;
    stripeReady: boolean;
    timeZone: string;
  };
}) {
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const demo = !user.stripeReady || user.billingMode === "demo";
  const when = user.trialEndsAt ?? user.currentPeriodEnd;

  return (
    <section id="billing" className="flex flex-col gap-3 rounded-3xl bg-card p-4 ring-1 ring-foreground/10">
      <h2 className="font-display text-2xl font-medium">Billing</h2>
      <p className="text-sm text-muted-foreground">
        Status: {user.subscriptionStatus}. {PRICE_LABEL} a month after the free month.
        {when ? ` Current date on the subscription: ${formatLongDate(new Date(when), user.timeZone)}.` : ""}
      </p>
      {demo ? (
        <p className="text-sm text-muted-foreground">
          This copy of the app is in practice billing. No card is charged until Stripe keys are added.
        </p>
      ) : null}
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      {message ? <p className="text-sm text-primary">{message}</p> : null}
      {demo ? (
        <Button
          variant="outline"
          disabled={pending}
          onClick={async () => {
            setPending(true);
            await cancelDemoSubscription();
          }}
        >
          Cancel the practice subscription
        </Button>
      ) : (
        <Button
          variant="outline"
          disabled={pending}
          onClick={async () => {
            setPending(true);
            setError("");
            const result = await openBillingPortal();
            const problem = resultError(result);
            if (problem) {
              setError(problem);
              setPending(false);
            }
          }}
        >
          Manage or cancel subscription
        </Button>
      )}
      {!demo ? (
        <Button
          variant="ghost"
          disabled={pending}
          onClick={async () => {
            setPending(true);
            const result = await refreshBilling();
            setPending(false);
            const problem = resultError(result);
            if (problem) setError(problem);
            else setMessage(resultMessage(result) ?? "Updated.");
          }}
        >
          Refresh subscription status
        </Button>
      ) : null}
    </section>
  );
}

function PasswordForm() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  return (
    <form
      className="flex flex-col gap-3 rounded-3xl bg-card p-4 ring-1 ring-foreground/10"
      onSubmit={async (event) => {
        event.preventDefault();
        setPending(true);
        setError("");
        setMessage("");
        const result = await changePassword({ current, next });
        setPending(false);
        const problem = resultError(result);
        if (problem) setError(problem);
        else {
          setMessage(resultMessage(result) ?? "Saved.");
          setCurrent("");
          setNext("");
        }
      }}
    >
      <h2 className="font-display text-2xl font-medium">Password</h2>
      <Input type="password" aria-label="Current password" placeholder="Current password" value={current} onChange={(event) => setCurrent(event.target.value)} />
      <Input type="password" aria-label="New password" placeholder="New password" value={next} onChange={(event) => setNext(event.target.value)} />
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      {message ? <p className="text-sm text-primary">{message}</p> : null}
      <Button type="submit" variant="outline" disabled={pending}>
        {pending ? "Saving…" : "Change password"}
      </Button>
    </form>
  );
}

function DeleteForm() {
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  return (
    <form
      className="flex flex-col gap-3 rounded-3xl bg-card p-4 ring-1 ring-foreground/10"
      onSubmit={async (event) => {
        event.preventDefault();
        setPending(true);
        setError("");
        const result = await deleteAccount({ confirm });
        const problem = resultError(result);
        if (problem) {
          setError(problem);
          setPending(false);
        }
      }}
    >
      <h2 className="font-display text-2xl font-medium">Delete account</h2>
      <p className="text-sm text-muted-foreground">
        This removes your budget, debts, and spending for good. It also cancels your subscription right away, with no refund for the current period. Type DELETE to confirm.
      </p>
      <Input aria-label="Type DELETE" value={confirm} onChange={(event) => setConfirm(event.target.value)} />
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      <Button type="submit" variant="destructive" disabled={pending}>
        Delete my account
      </Button>
    </form>
  );
}
