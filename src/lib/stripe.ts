import Stripe from "stripe";
import { prisma } from "@/lib/db";
import { TRIAL_DAYS } from "@/lib/constants";

export function stripeConfigured() {
  return Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_PRICE_ID);
}

/** Checkout and the billing portal always return to APP_URL. */
export function appUrl() {
  const value = process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL || "http://127.0.0.1:43123";
  return value.replace(/\/$/, "");
}

export function getStripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY is not set");
  return new Stripe(key);
}

function customerId(customer: Stripe.Subscription["customer"]) {
  return typeof customer === "string" ? customer : customer.id;
}

function periodEnd(sub: Stripe.Subscription) {
  const fromItem = sub.items?.data?.[0]?.current_period_end;
  const legacy = (sub as Stripe.Subscription & { current_period_end?: number }).current_period_end;
  const unix = fromItem ?? legacy;
  return unix ? new Date(unix * 1000) : null;
}

export async function applySubscription(sub: Stripe.Subscription, fallbackUserId?: string | null) {
  const metaUserId = sub.metadata?.userId || fallbackUserId || null;
  let user = metaUserId
    ? await prisma.user.findUnique({ where: { id: metaUserId } })
    : null;
  if (!user) {
    user = await prisma.user.findFirst({
      where: { stripeCustomerId: customerId(sub.customer) },
    });
  }
  if (!user) return null;
  return prisma.user.update({
    where: { id: user.id },
    data: {
      stripeCustomerId: customerId(sub.customer),
      stripeSubscriptionId: sub.id,
      subscriptionStatus: sub.status,
      trialEndsAt: sub.trial_end ? new Date(sub.trial_end * 1000) : user.trialEndsAt,
      currentPeriodEnd: periodEnd(sub),
      billingMode: "stripe",
    },
  });
}

export async function createCheckoutSession(user: {
  id: string;
  email: string;
  name: string;
  stripeCustomerId: string | null;
  trialEndsAt: Date | null;
}) {
  const price = process.env.STRIPE_PRICE_ID;
  if (!price) throw new Error("STRIPE_PRICE_ID is not set");
  const stripe = getStripe();
  let customer = user.stripeCustomerId;
  if (!customer) {
    const created = await stripe.customers.create({
      email: user.email,
      name: user.name,
      metadata: { userId: user.id },
    });
    customer = created.id;
    await prisma.user.update({
      where: { id: user.id },
      data: { stripeCustomerId: customer, billingMode: "stripe" },
    });
  }

  const includeTrial = user.trialEndsAt == null;
  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    customer,
    client_reference_id: user.id,
    line_items: [{ price, quantity: 1 }],
    subscription_data: {
      metadata: { userId: user.id },
      ...(includeTrial ? { trial_period_days: TRIAL_DAYS } : {}),
    },
    payment_method_collection: "always",
    // Stripe turns Managed Payments (Stripe as merchant of record) on by default
    // for new accounts, and it rejects products without a tax code. Keep standard
    // Checkout unless STRIPE_MANAGED_PAYMENTS=true is set on purpose.
    managed_payments: { enabled: process.env.STRIPE_MANAGED_PAYMENTS === "true" },
    allow_promotion_codes: true,
    success_url: `${appUrl()}/path?checkout=success`,
    cancel_url: `${appUrl()}/paywall?checkout=cancel`,
  });
  if (!session.url) throw new Error("Stripe did not return a checkout link");
  return session.url;
}

export async function createPortalSession(customer: string) {
  const stripe = getStripe();
  const session = await stripe.billingPortal.sessions.create({
    customer,
    return_url: `${appUrl()}/settings`,
  });
  return session.url;
}

export async function refreshSubscription(user: {
  id: string;
  stripeCustomerId: string | null;
}) {
  if (!stripeConfigured() || !user.stripeCustomerId) return null;
  const stripe = getStripe();
  const list = await stripe.subscriptions.list({
    customer: user.stripeCustomerId,
    status: "all",
    limit: 5,
  });
  const preferred =
    list.data.find((item) => item.status === "active" || item.status === "trialing") ??
    list.data[0];
  if (!preferred) return null;
  return applySubscription(preferred, user.id);
}
