import assert from "node:assert/strict";
import test from "node:test";
import {
  DELETE_BILLING_ERROR,
  cancelSubscriptionsForDeletion,
  type SubscriptionCanceler,
} from "./account-deletion.ts";

function fakeStripe(opts: {
  list?: { id: string; status: string }[];
  cancel?: (id: string) => { id: string; status: string };
  retrieve?: (id: string) => { id: string; status: string };
  listError?: unknown;
}) {
  const canceled: { id: string; params: unknown }[] = [];
  const stripe: SubscriptionCanceler = {
    subscriptions: {
      async list() {
        if (opts.listError) throw opts.listError;
        return { data: opts.list ?? [] };
      },
      async retrieve(id) {
        if (!opts.retrieve) throw new Error("no retrieve");
        return opts.retrieve(id);
      },
      async cancel(id, params) {
        canceled.push({ id, params });
        if (opts.cancel) return opts.cancel(id);
        return { id, status: "canceled" };
      },
    },
  };
  return { stripe, canceled };
}

const missing = Object.assign(new Error("No such subscription"), { code: "resource_missing" });

const subscribed = {
  stripeCustomerId: "cus_1",
  stripeSubscriptionId: "sub_1",
  subscriptionStatus: "trialing",
};

test("cancels a live subscription immediately with no proration", async () => {
  const { stripe, canceled } = fakeStripe({ list: [{ id: "sub_1", status: "trialing" }] });
  assert.deepEqual(await cancelSubscriptionsForDeletion(subscribed, stripe), { ok: true });
  assert.deepEqual(canceled, [{ id: "sub_1", params: { prorate: false, invoice_now: false } }]);
});

test("also cancels a subscription the app never recorded", async () => {
  const { stripe, canceled } = fakeStripe({ list: [{ id: "sub_9", status: "active" }] });
  const user = { stripeCustomerId: "cus_1", stripeSubscriptionId: null, subscriptionStatus: "none" };
  assert.deepEqual(await cancelSubscriptionsForDeletion(user, stripe), { ok: true });
  assert.deepEqual(canceled.map((c) => c.id), ["sub_9"]);
});

test("users with no subscription can delete without Stripe", async () => {
  const user = { stripeCustomerId: null, stripeSubscriptionId: null, subscriptionStatus: "none" };
  assert.deepEqual(await cancelSubscriptionsForDeletion(user, null), { ok: true });
});

test("already-canceled subscriptions are left alone", async () => {
  const { stripe, canceled } = fakeStripe({ list: [{ id: "sub_1", status: "canceled" }] });
  const user = { ...subscribed, subscriptionStatus: "canceled" };
  assert.deepEqual(await cancelSubscriptionsForDeletion(user, stripe), { ok: true });
  assert.equal(canceled.length, 0);
  assert.deepEqual(await cancelSubscriptionsForDeletion(user, null), { ok: true });
});

test("missing Stripe key blocks deletion when a subscription exists", async () => {
  assert.deepEqual(await cancelSubscriptionsForDeletion(subscribed, null), {
    error: DELETE_BILLING_ERROR,
  });
});

test("a subscription Stripe no longer has counts as canceled", async () => {
  const { stripe } = fakeStripe({
    cancel: () => {
      throw missing;
    },
  });
  assert.deepEqual(await cancelSubscriptionsForDeletion(subscribed, stripe), { ok: true });
});

test("a cancel that fails but is already canceled counts as done", async () => {
  const { stripe } = fakeStripe({
    cancel: () => {
      throw new Error("already canceled");
    },
    retrieve: (id) => ({ id, status: "canceled" }),
  });
  assert.deepEqual(await cancelSubscriptionsForDeletion(subscribed, stripe), { ok: true });
});

test("a real Stripe failure blocks deletion", async () => {
  const { stripe } = fakeStripe({
    cancel: () => {
      throw new Error("network down");
    },
    retrieve: (id) => ({ id, status: "active" }),
  });
  assert.deepEqual(await cancelSubscriptionsForDeletion(subscribed, stripe), {
    error: DELETE_BILLING_ERROR,
  });
});

test("a failed subscription lookup blocks deletion", async () => {
  const { stripe } = fakeStripe({ listError: new Error("timeout") });
  assert.deepEqual(await cancelSubscriptionsForDeletion(subscribed, stripe), {
    error: DELETE_BILLING_ERROR,
  });
});
