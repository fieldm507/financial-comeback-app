import { redirect } from "next/navigation";
import { AuthCard } from "@/components/auth-card";
import { LoginForm } from "@/components/auth-forms";
import { getCurrentUser } from "@/lib/session";
import { hasAccess } from "@/lib/subscription";

export const metadata = { title: "Log in" };

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) {
    if (!user.onboardingDone) redirect("/onboarding");
    redirect(hasAccess(user) ? "/budget" : "/paywall");
  }
  return (
    <AuthCard
      title="Welcome back"
      subtitle="Your plan is saved on this account, on your phone and anywhere else you log in."
    >
      <LoginForm />
    </AuthCard>
  );
}
