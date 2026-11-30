"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { setMeetingDone } from "@/server/plan-actions";

export function MeetingCard({
  year,
  month,
  done,
  partnerName,
}: {
  year: number;
  month: number;
  done: boolean;
  partnerName: string;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const who = partnerName ? `you and ${partnerName}` : "you";
  return (
    <section className="rounded-3xl bg-card p-4 ring-1 ring-foreground/10">
      <h2 className="font-display text-2xl font-medium">Monthly money meeting</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Put 20 minutes on the calendar for {who}. If you share money with someone, do it together. If you don't, take yourself for a walk and ask the same three questions.
      </p>
      <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm">
        <li>What did we spend that surprised us?</li>
        <li>Does Cover, Cushion, or Crush need a new number?</li>
        <li>What worked?</li>
      </ol>
      <Button
        className="mt-4"
        size="touch"
        variant={done ? "secondary" : "default"}
        disabled={pending}
        onClick={async () => {
          setPending(true);
          await setMeetingDone({ year, month, done: !done });
          router.refresh();
          setPending(false);
        }}
      >
        {done ? "We did this. Undo" : "We did this"}
      </Button>
    </section>
  );
}
