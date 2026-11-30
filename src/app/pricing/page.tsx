import Link from "next/link";
import { Logo } from "@/components/logo";
import { PricingCard } from "@/components/pricing-card";
import { SiteFooter } from "@/components/site-footer";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const metadata = { title: "Pricing" };

export default function PricingPage() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-lg flex-col px-4 py-6">
      <Logo />
      <div className="mt-8">
        <PricingCard>
          <Link href="/signup" className={cn(buttonVariants({ size: "touch" }), "w-full")}>
            Start your free month
          </Link>
          <p className="text-center text-sm text-muted-foreground">
            Already have an account?{" "}
            <Link href="/login" className="underline underline-offset-2">
              Log in
            </Link>
          </p>
        </PricingCard>
        <p className="mt-4 text-sm text-muted-foreground">
          We ask for a card up front so the $9 continues automatically if you want to stay. Cancel in the billing portal before day 30 and the card is not charged. Your budget is kept either way.
        </p>
      </div>
      <div className="mt-auto pt-8">
        <SiteFooter />
      </div>
    </div>
  );
}
