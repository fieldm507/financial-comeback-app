import Link from "next/link";
import { Logo } from "@/components/logo";
import { PricingCard } from "@/components/pricing-card";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const STEPS = [
  {
    title: "Cover",
    text: "Bills, plus the spending you still get to do. Gas, groceries, date night, and gifts count.",
  },
  {
    title: "Cushion",
    text: "Savings, in steps. One month of expenses first. Then three. Then six.",
  },
  {
    title: "Crush",
    text: "Whatever is left goes on debt, on top of the minimums. Small balances first, then the highest interest rate.",
  },
];

const FAQ = [
  {
    q: "Do you connect to my bank?",
    a: "No. You type the few numbers that matter. No bank passwords.",
  },
  {
    q: "What if I'm not a numbers person?",
    a: "The words stay plain, the buttons are big, and each dollar gets one job.",
  },
  {
    q: "Can we use it together?",
    a: "Yes. Add your partner's name and use the monthly money meeting. Twenty minutes is enough.",
  },
  {
    q: "What happens after the free month?",
    a: "It's $9 a month. If you cancel, your numbers stay saved and the app waits until you come back.",
  },
];

export default function HomePage() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col px-4">
      <header className="flex items-center justify-between py-5">
        <Logo />
        <div className="flex items-center gap-2">
          <Link href="/login" className={cn(buttonVariants({ variant: "ghost" }), "min-h-11 px-3")}>
            Log in
          </Link>
          <Link
            href="/signup"
            className={cn(buttonVariants({ size: "touch" }), "hidden sm:inline-flex")}
          >
            Start free
          </Link>
        </div>
      </header>

      <main className="flex flex-col gap-16 pb-20">
        <section className="grid items-center gap-8 pt-4 md:grid-cols-[1.1fr_0.9fr] md:pt-10">
          <div>
            <p className="text-sm font-medium tracking-wide text-primary uppercase">
              For people climbing out of debt
            </p>
            <h1 className="mt-3 font-display text-5xl leading-[1.05] font-medium tracking-tight text-balance sm:text-6xl">
              A budget you can finish on the couch.
            </h1>
            <p className="mt-4 max-w-xl text-lg text-muted-foreground">
              Financial Comeback with Mark is a simple monthly plan. Cover the life you have. Build a cushion. Crush the debt. Most people here are on an ordinary paycheck, often doing this with a spouse, usually on a phone.
            </p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Link href="/signup" className={cn(buttonVariants({ size: "touch" }), "sm:w-auto")}>
                Start your free month
              </Link>
              <Link
                href="/pricing"
                className={cn(buttonVariants({ variant: "outline", size: "touch" }), "sm:w-auto")}
              >
                See the $9 plan
              </Link>
            </div>
            <p className="mt-3 text-sm text-muted-foreground">
              Free for 30 days, then $9 a month. A card starts the trial. You are not charged today.
            </p>
          </div>
          <ExamplePlan />
        </section>

        <section>
          <h2 className="font-display text-3xl font-medium">Three jobs for your money</h2>
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            {STEPS.map((step, index) => (
              <article key={step.title} className="rounded-2xl bg-card p-5 ring-1 ring-foreground/10">
                <p className="text-sm text-muted-foreground">0{index + 1}</p>
                <h3 className="mt-2 font-display text-3xl font-medium">{step.title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{step.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="grid gap-6 md:grid-cols-2">
          <div>
            <h2 className="font-display text-3xl font-medium">Four accounts. One payday routine.</h2>
            <p className="mt-3 text-muted-foreground">
              The paycheck lands in an income account and only leaves by transfer. Bills and extra debt payments live in a recurring account. Everyday spending has its own account. Savings holds the emergency fund.
            </p>
          </div>
          <ol className="flex flex-col gap-3">
            {[
              "Payday hits the income account.",
              "Move the bill money, including extra debt payments.",
              "Move the grocery, gas, and fun money.",
              "Move the savings. The income account should look almost empty. That's correct.",
            ].map((step, index) => (
              <li key={step} className="flex gap-3 rounded-2xl bg-card p-4 ring-1 ring-foreground/10">
                <span className="font-display text-2xl text-primary">{index + 1}</span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </section>

        <section>
          <h2 className="font-display text-3xl font-medium">The first visit is a few minutes</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {[
              ["1", "What you bring home", "A paycheck amount and how often it shows up."],
              ["2", "Bills, life, and debts", "The big ones. You can fix the rest later."],
              ["3", "Give the leftover a job", "Cushion, Crush, or both. Then you're budgeting."],
            ].map(([n, title, text]) => (
              <article key={n} className="rounded-2xl bg-card p-5 ring-1 ring-foreground/10">
                <p className="font-display text-3xl text-primary">{n}</p>
                <h3 className="mt-2 font-medium">{title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="grid items-start gap-6 md:grid-cols-[0.8fr_1.2fr]">
          <div>
            <h2 className="font-display text-3xl font-medium">Straightforward price</h2>
            <p className="mt-3 text-muted-foreground">
              No bank connection. No spreadsheet. If you stop paying, the app pauses and your numbers stay put.
            </p>
          </div>
          <PricingCard>
            <Link href="/signup" className={cn(buttonVariants({ size: "touch" }), "w-full")}>
              Start your free month
            </Link>
          </PricingCard>
        </section>

        <section>
          <h2 className="font-display text-3xl font-medium">Questions people actually ask</h2>
          <div className="mt-4 flex flex-col gap-3">
            {FAQ.map((item) => (
              <details key={item.q} className="rounded-2xl bg-card px-4 py-3 ring-1 ring-foreground/10">
                <summary className="cursor-pointer py-1 font-medium">{item.q}</summary>
                <p className="pb-2 text-sm text-muted-foreground">{item.a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>
      <footer className="border-t border-border/80 py-6 text-sm text-muted-foreground">
        Financial Comeback with Mark. Cover, Cushion, Crush.
      </footer>
    </div>
  );
}

function ExamplePlan() {
  return (
    <div className="rounded-[1.6rem] bg-primary p-3 text-primary-foreground shadow-xl">
      <div className="rounded-[1.2rem] bg-card p-5 text-card-foreground">
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Example month</p>
        <p className="mt-4 text-sm text-muted-foreground">Left to assign</p>
        <p className="font-display text-5xl font-medium tracking-tight">$0</p>
        <p className="mt-1 text-sm text-primary">Every dollar has a job.</p>
        <dl className="mt-5 flex flex-col gap-3 text-sm">
          <Row label="You bring home" value="$4,800" />
          <Row label="Cover" value="$3,640" />
          <Row label="Cushion" value="$400" />
          <Row label="Crush" value="$760" />
        </dl>
        <p className="mt-4 text-xs text-muted-foreground">Sample numbers, not yours.</p>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between border-b border-border/80 pb-2">
      <dt>{label}</dt>
      <dd className="font-medium tabular-nums">{value}</dd>
    </div>
  );
}
