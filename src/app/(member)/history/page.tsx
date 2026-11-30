import Link from "next/link";
import { formatMoney } from "@/lib/money";
import { formatShortMonth, zonedToday } from "@/lib/dates";
import { requireMember } from "@/lib/session";
import { loadHistory, type MonthSummary } from "@/server/history";

export const metadata = { title: "Year by year" };

export default async function HistoryPage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string }>;
}) {
  const user = await requireMember();
  const params = await searchParams;
  const today = zonedToday(user.timeZone);
  const history = await loadHistory(user.id, user.timeZone);
  const years = history.years.length > 0 ? history.years : [today.year];
  const requested = Number(params.year);
  const year = years.includes(requested) ? requested : years[years.length - 1] ?? today.year;
  const rows = history.summaries.filter((item) => item.year === year);
  const maxSpent = Math.max(1, ...rows.map((row) => row.coverSpent));

  return (
    <div className="flex flex-col gap-5">
      <div>
        <p className="text-sm text-muted-foreground">Year by year</p>
        <h1 className="font-display text-4xl font-medium tracking-tight">{year}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Spending, debt paid, and savings, kept so you can set this year beside last year.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {years.map((value) => (
          <Link
            key={value}
            href={`/history?year=${value}`}
            className={`rounded-full px-4 py-2 text-sm ${value === year ? "bg-primary text-primary-foreground" : "bg-card ring-1 ring-foreground/10"}`}
          >
            {value}
          </Link>
        ))}
      </div>
      {rows.length === 0 ? (
        <p className="rounded-3xl bg-card p-5 text-sm text-muted-foreground ring-1 ring-foreground/10">
          This page fills in as the months go by. Next year you'll be able to see a month beside the same month.
        </p>
      ) : (
        <>
          <div className="rounded-3xl bg-card p-4 ring-1 ring-foreground/10">
            <p className="text-sm text-muted-foreground">Cover spent</p>
            <div className="mt-3 flex h-32 items-end gap-2">
              {rows.map((row) => (
                <div key={`${row.year}-${row.month}`} className="flex h-full flex-1 flex-col justify-end gap-1">
                  <div
                    className="rounded-t-md bg-primary"
                    style={{ height: `${Math.max(6, (row.coverSpent / maxSpent) * 100)}%` }}
                  />
                  <span className="text-center text-[10px] text-muted-foreground">
                    {formatShortMonth(row.year, row.month).slice(0, 3)}
                  </span>
                </div>
              ))}
            </div>
          </div>
          <ul className="flex flex-col gap-3">
            {rows.map((row) => {
              const lastYear = history.summaries.find(
                (item) => item.year === row.year - 1 && item.month === row.month,
              );
              return <MonthCard key={`${row.year}-${row.month}`} row={row} previous={lastYear} />;
            })}
          </ul>
        </>
      )}
    </div>
  );
}

function MonthCard({ row, previous }: { row: MonthSummary; previous?: MonthSummary }) {
  return (
    <li className="rounded-3xl bg-card p-4 ring-1 ring-foreground/10">
      <h2 className="font-display text-2xl font-medium">{formatShortMonth(row.year, row.month)}</h2>
      <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
        <Stat label="Brought home" value={row.hasPlan ? formatMoney(row.incomeCents) : "—"} />
        <Stat label="Cover spent" value={formatMoney(row.coverSpent)} />
        <Stat label="Added to savings" value={formatMoney(row.cushionSaved)} />
        <Stat label="Debt paid" value={formatMoney(row.debtPaid)} />
        <Stat label="Still owed" value={row.debtOwed == null ? "—" : formatMoney(row.debtOwed)} />
        <Stat label="Emergency fund" value={row.emergencyFund == null ? "—" : formatMoney(row.emergencyFund)} />
      </dl>
      {previous ? (
        <div className="mt-3 border-t border-border/70 pt-3 text-sm text-muted-foreground">
          <p>Compared with {formatShortMonth(previous.year, previous.month)}</p>
          <ul className="mt-1 space-y-1">
            <li>{delta("Cover spending", row.coverSpent, previous.coverSpent, true)}</li>
            <li>{delta("Savings added", row.cushionSaved, previous.cushionSaved, false)}</li>
            <li>{delta("Debt paid", row.debtPaid, previous.debtPaid, false)}</li>
            {row.debtOwed != null && previous.debtOwed != null ? (
              <li>{delta("Balance owed", row.debtOwed, previous.debtOwed, true)}</li>
            ) : null}
          </ul>
        </div>
      ) : null}
    </li>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium tabular-nums">{value}</dd>
    </div>
  );
}

function delta(label: string, now: number, then: number, lowerIsBetter: boolean) {
  const diff = now - then;
  if (diff === 0) return `${label}: the same as last year.`;
  const less = diff < 0;
  const helpful = lowerIsBetter ? less : !less;
  const word = less ? "less" : "more";
  return `${label}: ${formatMoney(Math.abs(diff))} ${word}${helpful ? " — that's the right direction." : "."}`;
}
