"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MoneyField } from "@/components/money-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { resultError, resultMessage } from "@/lib/result";
import { addToFund, useFromFund } from "@/server/fund-actions";

export function FundTools({ today }: { today: string }) {
  return (
    <div className="grid gap-3">
      <FundForm today={today} label="Add money you moved to savings" submit="Add to the fund" action={addToFund} />
      <FundForm today={today} label="I had to use some" submit="Update the balance" action={useFromFund} />
    </div>
  );
}

function FundForm({
  today,
  label,
  submit,
  action,
}: {
  today: string;
  label: string;
  submit: string;
  action: (input: { amountCents: number; date: string; note: string }) => Promise<{ error?: string; message?: string }>;
}) {
  const router = useRouter();
  const [amount, setAmount] = useState(0);
  const [date, setDate] = useState(today);
  const [note, setNote] = useState("");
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
        const result = await action({ amountCents: amount, date, note });
        setPending(false);
        const problem = resultError(result);
        if (problem) {
          setError(problem);
          return;
        }
        setMessage(resultMessage(result) ?? "Saved.");
        setAmount(0);
        setNote("");
        router.refresh();
      }}
    >
      <h2 className="font-medium">{label}</h2>
      <MoneyField label="Amount" cents={amount} onChange={setAmount} />
      <Input type="date" aria-label="Date" value={date} onChange={(event) => setDate(event.target.value)} />
      <Input aria-label="Note" placeholder="Note, if you want one" value={note} onChange={(event) => setNote(event.target.value)} />
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      {message ? <p className="text-sm text-primary">{message}</p> : null}
      <Button type="submit" size="touch" disabled={pending}>
        {pending ? "Saving…" : submit}
      </Button>
    </form>
  );
}
