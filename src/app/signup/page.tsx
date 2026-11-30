import { redirect } from "next/navigation";
import { AuthCard } from "@/components/auth-card";
import { SignupForm } from "@/components/auth-forms";
import { getCurrentUser } from "@/lib/session";
import { hasAccess } from "@/lib/subscription";

export const metadata = { title: "Create account" };

export default async function SignupPage() {
  const user = await getCurrentUser();
  if (user) {
    if (!user.onboardingDone) redirect("/onboarding");
    redirect(hasAccess(user) ? "/budget" : "/paywall");
  }
  return (
    <AuthCard
      title="Start your comeback"
      subtitle="Make an account, then we'll build a working budget in a few minutes. Anyone with the link can sign up."
    >
      <SignupForm />
    </AuthCard>
  );
}
