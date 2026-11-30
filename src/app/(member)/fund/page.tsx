import { FundTools } from "@/components/fund-tools";
import { Progress } from "@/components/ui/progress";
import { zonedToday } from "@/lib/dates";
import { formatMoney, sum } from "@/lib/money";
import { cushionProgress } from "@/lib/plan";
import { requireMember } from "@/lib/session";
import { ensureMonth } from "@/server/month";

export const metadata = { title: "Emergency fund" };

export default async function FundPage() {
  const user = await requireMember();
  const today = zonedToday(user.timeZone);
  const month = await ensureMonth(user.id, today.year, today.month);
  const cover = sum(month.month.lines.filter((line) => line.bucket === "cover").map((line) => line.plannedCents));
  const progress = cushionProgress(cover, user.emergencyFundCents);
  const target = progress.complete ? progress.steps[2].targetCents : progress.current?.targetCents ?? 0;
  const pct = target === 0 ? 0 : Math.min(100, Math.round((user.emergencyFundCents / target) * 100));
  const stepNumber = progress.complete ? 3 : progress.steps.findIndex((step) => step.months === progress.current?.months) + 1;

  return (
    <div className="flex flex-col gap-5">
      <section className="rounded-3xl bg-card p-5 ring-1 ring-foreground/10">
        <p className="text-sm text-muted-foreground">
          {cover <= 0 ? "Emergency fund" : progress.complete ? "Cushion complete" : `Step ${stepNumber} of 3`}
        </p>
        <h1 className="mt-1 font-display text-4xl font-medium tracking-tight">
          {cover <= 0
            ? "Add your bills first"
            : progress.complete
              ? "Six months are saved"
              : `Building ${progress.current?.months} month${progress.current?.months === 1 ? "" : "s"}`}
        </h1>
        <p className="mt-3 font-display text-5xl font-medium">{formatMoney(user.emergencyFundCents)}</p>
        {cover > 0 ? (
          <>
            <Progress className="mt-4" value={pct} />
            <p className="mt-2 text-sm text-muted-foreground">
              {formatMoney(user.emergencyFundCents)} of {formatMoney(target)} for this step. One month of expenses is your Cover: {formatMoney(cover)}.
            </p>
          </>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">
            Add your Cover items in the plan so we know what one month of expenses is.
          </p>
        )}
      </section>

      <ol className="flex flex-col gap-2">
        {progress.steps.map((step) => {
          const current = progress.current?.months === step.months;
          return (
            <li
              key={step.months}
              className={`rounded-2xl px-4 py-3 ring-1 ${
                current ? "bg-card ring-primary" : "bg-card/70 ring-foreground/10"
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <p className="font-medium">
                  {step.months} month{step.months === 1 ? "" : "s"}
                  {current ? " · you're here" : step.reached ? " · done" : ""}
                </p>
                <p className="tabular-nums">{formatMoney(step.targetCents)}</p>
              </div>
            </li>
          );
        })}
      </ol>
      <FundTools today={today.iso} />
    </div>
  );
}
