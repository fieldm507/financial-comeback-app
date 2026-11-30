/**
 * Before an account is deleted, every live Stripe subscription it has is
 * canceled right away (not at period end, no proration credit). If that
 * can't be confirmed, the account is kept so nobody is billed for an
 * account that no longer exists.
 */

export const DELETE_BILLING_ERROR =
  "We couldn't cancel your subscription, so your account wasn't deleted. Please try again in a moment, or email mark@financialcomeback.app and we'll take care of it.";

/** Statuses Stripe will never bill again. */
const FINISHED = new Set(["canceled", "incomplete_expired"]);

type Sub = { id: string; status: string };

/** The small slice of the Stripe client this needs, so tests can fake it. */
export type SubscriptionCanceler = {
  subscriptions: {
    list(params: { customer: string; status: "all"; limit: number }): Promise<{ data: Sub[] }>;
    retrieve(id: string): Promise<Sub>;
    cancel(id: string, params: { prorate: boolean; invoice_now: boolean }): Promise<Sub>;
  };
};

export type DeletionBillingUser = {
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  subscriptionStatus: string;
};

function isMissing(error: unknown) {
  return Boolean(
    error && typeof error === "object" && "code" in error && error.code === "resource_missing",
  );
}

/** Does the app believe this user has a subscription Stripe could still bill? */
export function mayHaveLiveSubscription(user: DeletionBillingUser) {
  return Boolean(user.stripeSubscriptionId) && !FINISHED.has(user.subscriptionStatus);
}

async function cancelOne(stripe: SubscriptionCanceler, id: string) {
  try {
    await stripe.subscriptions.cancel(id, { prorate: false, invoice_now: false });
    return true;
  } catch (error) {
    if (isMissing(error)) return true;
    // Already canceled elsewhere (portal, dashboard, a webhook race) counts as done.
    try {
      const current = await stripe.subscriptions.retrieve(id);
      if (FINISHED.has(current.status)) return true;
    } catch (lookup) {
      if (isMissing(lookup)) return true;
    }
    console.error("Stripe cancel before account deletion failed", error);
    return false;
  }
}

/**
 * Returns { ok: true } when it is safe to delete the account, or { error }
 * when a subscription might still be billing.
 */
export async function cancelSubscriptionsForDeletion(
  user: DeletionBillingUser,
  stripe: SubscriptionCanceler | null,
): Promise<{ ok: true } | { error: string }> {
  if (!stripe) {
    // No Stripe key: fine only if there's nothing to cancel.
    return mayHaveLiveSubscription(user) ? { error: DELETE_BILLING_ERROR } : { ok: true };
  }

  const ids = new Set<string>();
  if (user.stripeSubscriptionId && mayHaveLiveSubscription(user)) {
    ids.add(user.stripeSubscriptionId);
  }
  if (user.stripeCustomerId) {
    // Catch a subscription the app never heard about (for example, a missed webhook).
    try {
      const list = await stripe.subscriptions.list({
        customer: user.stripeCustomerId,
        status: "all",
        limit: 100,
      });
      for (const sub of list.data) {
        if (!FINISHED.has(sub.status)) ids.add(sub.id);
      }
    } catch (error) {
      if (!isMissing(error)) {
        console.error("Stripe subscription lookup before account deletion failed", error);
        return { error: DELETE_BILLING_ERROR };
      }
    }
  }

  for (const id of ids) {
    if (!(await cancelOne(stripe, id))) return { error: DELETE_BILLING_ERROR };
  }
  return { ok: true };
}
