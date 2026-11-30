import Link from "next/link";
import { cn } from "@/lib/utils";

export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("size-9", className)} aria-hidden>
      <rect width="32" height="32" rx="10" fill="#1E4A38" />
      <path d="M16 25V13" stroke="#F6F1E7" strokeWidth="2" strokeLinecap="round" />
      <path d="M16 17c-4-1-6-4-6-7 4 0 6 3 6 7z" fill="#E3B35A" />
      <path d="M16 15c3.2-.2 6-2.2 7-5.2-3.6.2-6 2.2-7 5.2z" fill="#F3E2BC" />
    </svg>
  );
}

export function Logo({ href = "/", className }: { href?: string; className?: string }) {
  return (
    <Link href={href} className={cn("inline-flex items-center gap-2.5", className)}>
      <Mark />
      <span className="leading-tight">
        <span className="block font-display text-lg font-medium tracking-tight">Financial Comeback</span>
        <span className="block text-xs text-muted-foreground">with Mark</span>
      </span>
    </Link>
  );
}
