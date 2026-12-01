"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { TRIAL_DAYS } from "@/lib/constants";
import {
  createCheckoutSession,
  createPortalSession,
  refreshSubscription,
  stripeConfigured,
} from "@/lib/stripe";

export async function startCheckout() {
  const user = await requireUser();
  if (!user.onboardingDone) redirect("/onboarding");

  if (!stripeConfigured()) {
    const end = new Date(Date.now() + TRIAL_DAYS * 24 * 60 * 60 * 1000);
    const usedTrial = user.trialEndsAt != null;
    await prisma.user.update({
      where: { id: user.id },
      data: usedTrial
        ? { subscriptionStatus: "active", currentPeriodEnd: end, billingMode: "demo" }
        : {
            subscriptionStatus: "trialing",
            trialEndsAt: end,
            currentPeriodEnd: end,
            billingMode: "demo",
          },
    });
    redirect("/path");
  }

  // redirect() works by throwing, so it must stay outside the try/catch.
  let url: string;
  try {
    url = await createCheckoutSession(user);
  } catch (error) {
    console.error(error);
    return { error: "Stripe couldn't start checkout. Check the price and secret key, then try again." };
  }
  redirect(url);
}

export async function openBillingPortal() {
  const user = await requireUser();
  if (!stripeConfigured() || user.billingMode === "demo") {
    redirect("/settings#billing");
  }
  if (!user.stripeCustomerId) {
    return { error: "Start the free month first, then you can manage the subscription." };
  }
  let url: string;
  try {
    url = await createPortalSession(user.stripeCustomerId);
  } catch (error) {
    console.error(error);
    return {
      error:
        "The billing portal isn't ready. In Stripe, turn on the customer portal and allow cancellation.",
    };
  }
  redirect(url);
}

export async function cancelDemoSubscription() {
  const user = await requireUser();
  if (stripeConfigured() && user.billingMode === "stripe") {
    return openBillingPortal();
  }
  await prisma.user.update({
    where: { id: user.id },
    data: { subscriptionStatus: "canceled" },
  });
  redirect("/paywall");
}

export async function refreshBilling() {
  const user = await requireUser();
  if (!stripeConfigured() || !user.stripeCustomerId) {
    return { ok: true as const, message: "Nothing to refresh yet." };
  }
  try {
    await refreshSubscription(user);
  } catch (error) {
    console.error(error);
    return { error: "Stripe didn't answer. Try again in a moment." };
  }
  return { ok: true as const, message: "Subscription status updated." };
}
