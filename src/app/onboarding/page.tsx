import { redirect } from "next/navigation";
import { OnboardingWizard } from "@/components/onboarding-wizard";
import { requireUser } from "@/lib/session";
import { hasAccess } from "@/lib/subscription";

export const dynamic = "force-dynamic";
export const metadata = { title: "Get started" };

export default async function OnboardingPage() {
  const user = await requireUser();
  if (user.onboardingDone) {
    redirect(hasAccess(user) ? "/budget" : "/paywall");
  }
  return <OnboardingWizard firstName={user.name.split(" ")[0] || user.name} />;
}
