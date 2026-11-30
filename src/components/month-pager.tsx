import Link from "next/link";
import { addMonths, formatMonth, monthKey } from "@/lib/dates";

export function MonthPager({
  year,
  month,
  basePath,
}: {
  year: number;
  month: number;
  basePath: string;
}) {
  const prev = addMonths(year, month, -1);
  const next = addMonths(year, month, 1);
  const href = (value: { year: number; month: number }) =>
    `${basePath}?month=${monthKey(value.year, value.month)}`;
  return (
    <div className="flex items-center justify-between gap-3">
      <Link
        href={href(prev)}
        aria-label="Previous month"
        className="flex size-11 items-center justify-center rounded-full bg-card text-xl ring-1 ring-foreground/10"
      >
        ‹
      </Link>
      <h1 className="font-display text-3xl font-medium tracking-tight">{formatMonth(year, month)}</h1>
      <Link
        href={href(next)}
        aria-label="Next month"
        className="flex size-11 items-center justify-center rounded-full bg-card text-xl ring-1 ring-foreground/10"
      >
        ›
      </Link>
    </div>
  );
}
