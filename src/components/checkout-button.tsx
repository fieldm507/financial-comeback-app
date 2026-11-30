"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { startCheckout } from "@/server/billing-actions";

export function CheckoutButton({
  label,
  pendingLabel = "Starting…",
  note,
}: {
  label: string;
  pendingLabel?: string;
  note?: string;
}) {
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  return (
    <form
      onSubmit={async (event) => {
        event.preventDefault();
        setPending(true);
        setError("");
        const result = await startCheckout();
        if (result?.error) {
          setError(result.error);
          setPending(false);
        }
      }}
    >
      <Button type="submit" size="touch" className="w-full" disabled={pending}>
        {pending ? pendingLabel : label}
      </Button>
      {note ? <p className="mt-3 text-center text-sm text-muted-foreground">{note}</p> : null}
      {error ? (
        <p className="mt-3 text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}
