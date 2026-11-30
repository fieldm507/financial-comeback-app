"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { resultError } from "@/lib/result";
import { completePathStep, sendLeftToCrush } from "@/server/path-actions";

export function PathConfirm({
  step,
  label,
  disabled,
}: {
  step: number;
  label: string;
  disabled?: boolean;
}) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  return (
    <form
      onSubmit={async (event) => {
        event.preventDefault();
        setPending(true);
        setError("");
        const result = await completePathStep(step);
        const problem = resultError(result);
        if (problem) {
          setError(problem);
          setPending(false);
          return;
        }
        router.refresh();
      }}
    >
      <Button type="submit" size="touch" className="w-full" disabled={disabled || pending}>
        {pending ? "Saving…" : label}
      </Button>
      {error ? <p className="mt-2 text-sm text-destructive">{error}</p> : null}
    </form>
  );
}

export function SendToCrush({ label }: { label: string }) {
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  return (
    <form
      onSubmit={async (event) => {
        event.preventDefault();
        setPending(true);
        setError("");
        const result = await sendLeftToCrush();
        const problem = resultError(result);
        if (problem) {
          setError(problem);
          setPending(false);
        }
      }}
    >
      <Button type="submit" size="touch" variant="outline" className="w-full" disabled={pending}>
        {pending ? "Moving…" : label}
      </Button>
      {error ? <p className="mt-2 text-sm text-destructive">{error}</p> : null}
    </form>
  );
}
