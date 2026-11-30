"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MoneyField } from "@/components/money-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { BUCKETS, type Bucket } from "@/lib/constants";
import { resultError } from "@/lib/result";
import { addSpend, deleteSpend } from "@/server/spend-actions";

export type SpendLine = {
  id: string;
  name: string;
  bucket: Bucket;
  plannedCents: number;
  spentCents: number;
};

export function AddSpend({
  lines,
  year,
  month,
  today,
  targetName,
}: {
  lines: SpendLine[];
  year: number;
  month: number;
  today: string;
  targetName: string | null;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState(0);
  const [lineId, setLineId] = useState(lines[0]?.id ?? "");
  const [date, setDate] = useState(today);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const selected = lines.find((line) => line.id === lineId);

  return (
    <>
      <Button size="touch" className="w-full" onClick={() => setOpen(true)} disabled={lines.length === 0}>
        Add something you spent
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" className="max-h-[90dvh] overflow-y-auto rounded-t-3xl">
          <SheetHeader>
            <SheetTitle className="font-display text-2xl">Add spending</SheetTitle>
            <SheetDescription>Amount, what it was for, and you're done.</SheetDescription>
          </SheetHeader>
          <div className="flex flex-col gap-4 px-4 pb-6">
            <MoneyField label="Amount" cents={amount} onChange={setAmount} />
            <div className="flex flex-col gap-2">
              {(["cover", "cushion", "crush"] as Bucket[]).map((bucket) => {
                const group = lines.filter((line) => line.bucket === bucket);
                if (group.length === 0) return null;
                return (
                  <div key={bucket}>
                    <p className="mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                      {BUCKETS[bucket].title}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {group.map((line) => (
                        <button
                          key={line.id}
                          type="button"
                          onClick={() => setLineId(line.id)}
                          className={`rounded-full px-3 py-2 text-sm ${
                            lineId === line.id ? "bg-primary text-primary-foreground" : "bg-muted"
                          }`}
                        >
                          {line.name}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
            {selected?.bucket === "crush" && targetName ? (
              <p className="text-sm text-muted-foreground">This payment comes off {targetName}.</p>
            ) : null}
            {selected?.bucket === "cushion" ? (
              <p className="text-sm text-muted-foreground">This adds to the emergency fund.</p>
            ) : null}
            <div className="flex flex-col gap-2">
              <Label htmlFor="spent-on">Date</Label>
              <Input id="spent-on" type="date" value={date} onChange={(event) => setDate(event.target.value)} />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="note">Note, if you want one</Label>
              <Input id="note" value={note} placeholder="Grocery store" onChange={(event) => setNote(event.target.value)} />
            </div>
            {error ? <p className="text-sm text-destructive">{error}</p> : null}
            <Button
              size="touch"
              disabled={pending}
              onClick={async () => {
                setPending(true);
                setError("");
                const result = await addSpend({ lineId, amountCents: amount, date, note, year, month });
                setPending(false);
                const problem = resultError(result);
                if (problem) {
                  setError(problem);
                  return;
                }
                setAmount(0);
                setNote("");
                setOpen(false);
                router.refresh();
              }}
            >
              {pending ? "Saving…" : "Save"}
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}

export function UndoSpend({ id }: { id: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  return (
    <button
      type="button"
      className="text-sm text-muted-foreground underline underline-offset-2"
      disabled={pending}
      onClick={async () => {
        setPending(true);
        await deleteSpend(id);
        router.refresh();
      }}
    >
      Undo
    </button>
  );
}
