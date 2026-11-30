import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckoutButton } from "@/components/checkout-button";
import { Logo } from "@/components/logo";
import { PricingCard } from "@/components/pricing-card";
import { prisma } from "@/lib/db";
import { zonedToday } from "@/lib/dates";
import { formatMoney, sum } from "@/lib/money";
import { requireUser } from "@/lib/session";
import { accessMessage, hasAccess } from "@/lib/subscription";
import { stripeConfigured } from "@/lib/stripe";
import { logout } from "@/server/auth-actions";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";
export const metadata = { title: "Continue" };

export default async function PaywallPage() {
  const user = await requireUser();
  if (!user.onboardingDone) redirect("/onboarding");
  if (hasAccess(user)) redirect("/budget");
  const today = zonedToday(user.timeZone);
  const month = await prisma.budgetMonth.findFirst({
    where: { userId: user.id },
    orderBy: [{ year: "desc" }, { month: "desc" }],
    include: { lines: true },
  });
  const debts = await prisma.debt.findMany({
    where: { userId: user.id, archivedAt: null, paidOffAt: null },
  });
  const owed = sum(debts.map((debt) => debt.balanceCents));
  const demo = !stripeConfigured();

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-lg flex-col gap-5 px-4 py-6">
      <Logo href="/" />
      <div>
        <h1 className="font-display text-4xl font-medium tracking-tight">Your budget is still here.</h1>
        <p className="mt-2 text-muted-foreground">{accessMessage(user)}</p>
      </div>
      <section className="rounded-3xl bg-card p-4 ring-1 ring-foreground/10">
        <p className="text-sm font-medium">Saved for you</p>
        <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
          <li>
            {month
              ? `Latest plan brings home ${formatMoney(month.incomeCents)}.`
              : "Your setup is saved."}
          </li>
          <li>
            {debts.length > 0
              ? `${debts.length} debt${debts.length === 1 ? "" : "s"} still on the list, ${formatMoney(owed)} to go.`
              : "No open debts on the list."}
          </li>
          <li>Emergency fund: {formatMoney(user.emergencyFundCents)}.</li>
        </ul>
        <p className="mt-2 text-xs text-muted-foreground">As of {today.iso}. Nothing was deleted.</p>
      </section>
      <PricingCard
        eyebrow={user.trialEndsAt ? "Welcome back" : "First month free"}
        detail={
          user.trialEndsAt
            ? "The free month is already used. Continuing is $9 today, then each month. Cancel anytime."
            : "A card is required to start. You are not charged today. Cancel before the free month ends and you pay nothing."
        }
      >
        <CheckoutButton
          label={user.trialEndsAt ? `Continue for $9 a month` : "Start my free month"}
          note={
            demo
              ? "Practice billing is on, so this won't charge a card. Add Stripe keys before real customers use it."
              : user.trialEndsAt
                ? "Your card is charged $9 today, then each month. Cancel anytime in the billing portal."
                : "A card is required. You won't be charged today. After 30 days it's $9 a month unless you cancel."
          }
        />
      </PricingCard>
      <div className="flex items-center justify-between text-sm">
        <Link href="/settings#billing" className="underline underline-offset-2">
          Billing settings
        </Link>
        <form action={logout}>
          <Button type="submit" variant="ghost">
            Log out
          </Button>
        </form>
      </div>
    </div>
  );
}
