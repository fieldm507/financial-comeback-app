"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Checkbox } from "@/components/ui/checkbox";
import { setAccountOpen } from "@/server/settings-actions";

export function AccountToggle({
  account,
  open,
  label,
}: {
  account: "income" | "recurring" | "personal" | "savings";
  open: boolean;
  label: string;
}) {
  const router = useRouter();
  const [checked, setChecked] = useState(open);
  const [pending, setPending] = useState(false);
  return (
    <label className="flex min-h-12 items-center gap-3">
      <Checkbox
        checked={checked}
        disabled={pending}
        onCheckedChange={async (value) => {
          const next = Boolean(value);
          setChecked(next);
          setPending(true);
          await setAccountOpen({ account, open: next });
          setPending(false);
          router.refresh();
        }}
      />
      <span>{label}</span>
    </label>
  );
}
