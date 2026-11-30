"use client";

import { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import { centsToInput, dollarsToCents } from "@/lib/money";
import { cn } from "@/lib/utils";

export function MoneyField({
  cents,
  onChange,
  onBlur,
  label,
  id,
  className,
  name,
}: {
  cents: number;
  onChange: (cents: number) => void;
  onBlur?: () => void;
  label: string;
  id?: string;
  className?: string;
  name?: string;
}) {
  const [text, setText] = useState(centsToInput(cents));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) setText(centsToInput(cents));
  }, [cents, focused]);

  return (
    <Input
      id={id}
      name={name}
      aria-label={label}
      inputMode="decimal"
      autoComplete="off"
      className={cn("text-right font-medium tabular-nums", className)}
      value={text}
      onFocus={(event) => {
        setFocused(true);
        setText(centsToInput(cents));
        event.currentTarget.select();
      }}
      onChange={(event) => {
        const next = event.target.value;
        setText(next);
        const parsed = dollarsToCents(next);
        if (parsed != null) onChange(parsed);
      }}
      onBlur={() => {
        setFocused(false);
        const parsed = dollarsToCents(text);
        if (parsed == null) {
          setText(centsToInput(cents));
        } else {
          onChange(parsed);
          setText(centsToInput(parsed));
        }
        onBlur?.();
      }}
    />
  );
}
