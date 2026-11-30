import { SettingsScreen } from "@/components/settings-screen";
import type { PayFrequency } from "@/lib/constants";
import { isPayFrequency } from "@/lib/constants";
import { requireUser } from "@/lib/session";
import { stripeConfigured } from "@/lib/stripe";

export const dynamic = "force-dynamic";
export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await requireUser();
  const frequency: PayFrequency = isPayFrequency(user.payFrequency) ? user.payFrequency : "biweekly";
  return (
    <div className="mx-auto min-h-dvh w-full max-w-xl px-4 py-6">
      <SettingsScreen
        user={{
          name: user.name,
          email: user.email,
          partnerName: user.partnerName,
          payFrequency: frequency,
          paycheckCents: user.paycheckCents,
          smallDebtThresholdCents: user.smallDebtThresholdCents,
          timeZone: user.timeZone,
          subscriptionStatus: user.subscriptionStatus,
          trialEndsAt: user.trialEndsAt?.toISOString() ?? null,
          currentPeriodEnd: user.currentPeriodEnd?.toISOString() ?? null,
          billingMode: user.billingMode,
          stripeReady: stripeConfigured(),
        }}
      />
    </div>
  );
}
