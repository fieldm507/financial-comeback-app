import assert from "node:assert/strict";
import test from "node:test";
import { monthlyInterest, projectPayoff, sortPayoffOrder } from "./payoff.ts";

const THRESHOLD = 200_000;

test("one interest-free debt pays off on minimums", () => {
  const result = projectPayoff(
    [{ id: "a", name: "Card", balanceCents: 100_000, aprBps: 0, minimumCents: 10_000 }],
    0,
  );
  assert.equal(result.months, 10);
  assert.equal(result.stalled, false);
  assert.equal(result.perDebt[0].payoffMonthIndex, 10);
});

test("crush shortens the payoff", () => {
  const result = projectPayoff(
    [{ id: "a", name: "Card", balanceCents: 100_000, aprBps: 0, minimumCents: 10_000 }],
    10_000,
  );
  assert.equal(result.months, 5);
});

test("small debts get the extra smallest first, then the minimum rolls", () => {
  const result = projectPayoff(
    [
      { id: "a", name: "Store", balanceCents: 20_000, aprBps: 0, minimumCents: 5_000 },
      { id: "b", name: "Car", balanceCents: 50_000, aprBps: 0, minimumCents: 5_000 },
    ],
    5_000,
    THRESHOLD,
  );
  assert.equal(result.perDebt[0].id, "a");
  assert.equal(result.perDebt[0].small, true);
  assert.equal(result.perDebt[0].payoffMonthIndex, 2);
  assert.equal(result.perDebt[1].payoffMonthIndex, 5);
  assert.equal(result.months, 5);
});

test("leftover minimum rolls to the next debt in the same month", () => {
  const result = projectPayoff(
    [
      { id: "a", name: "Tiny", balanceCents: 3_000, aprBps: 0, minimumCents: 5_000 },
      { id: "b", name: "Next", balanceCents: 10_000, aprBps: 0, minimumCents: 1_000 },
    ],
    0,
  );
  assert.equal(result.perDebt[0].payoffMonthIndex, 1);
  assert.equal(result.months, 3);
});

test("two small debts with the same balance put the higher APR first", () => {
  const ordered = sortPayoffOrder(
    [
      { id: "low", name: "Low", balanceCents: 50_000, aprBps: 1000, minimumCents: 0 },
      { id: "high", name: "High", balanceCents: 50_000, aprBps: 2000, minimumCents: 0 },
    ],
    THRESHOLD,
  );
  assert.deepEqual(
    ordered.map((debt) => debt.id),
    ["high", "low"],
  );
});

test("a small debt comes before a larger higher-rate debt", () => {
  const ordered = sortPayoffOrder(
    [
      { id: "big", name: "Visa", balanceCents: 800_000, aprBps: 2499, minimumCents: 15_000 },
      { id: "small", name: "Store", balanceCents: 40_000, aprBps: 0, minimumCents: 2_500 },
    ],
    THRESHOLD,
  );
  assert.deepEqual(
    ordered.map((debt) => debt.id),
    ["small", "big"],
  );
});

test("after the small debts, highest APR goes before a smaller low-rate balance", () => {
  const ordered = sortPayoffOrder(
    [
      { id: "small", name: "Store", balanceCents: 50_000, aprBps: 1000, minimumCents: 0 },
      { id: "low", name: "Car", balanceCents: 400_000, aprBps: 650, minimumCents: 0 },
      { id: "high", name: "Card", balanceCents: 900_000, aprBps: 2199, minimumCents: 0 },
    ],
    THRESHOLD,
  );
  assert.deepEqual(
    ordered.map((debt) => debt.id),
    ["small", "high", "low"],
  );
});

test("extra skips a smaller large debt and attacks the higher APR", () => {
  const result = projectPayoff(
    [
      { id: "small", name: "Store", balanceCents: 10_000, aprBps: 0, minimumCents: 0 },
      { id: "low", name: "Car", balanceCents: 40_000, aprBps: 100, minimumCents: 0 },
      { id: "high", name: "Card", balanceCents: 300_000, aprBps: 2500, minimumCents: 0 },
    ],
    10_000,
    20_000,
  );
  const byId = Object.fromEntries(result.perDebt.map((debt) => [debt.id, debt]));
  assert.equal(byId.small.order, 1);
  assert.equal(byId.small.payoffMonthIndex, 1);
  assert.equal(byId.high.order, 2);
  assert.equal(byId.low.order, 3);
  assert.ok((byId.high.payoffMonthIndex ?? 999) < (byId.low.payoffMonthIndex ?? 0));
});

test("a paid-off small minimum rolls onto the highest APR, not the next smallest balance", () => {
  const result = projectPayoff(
    [
      { id: "small", name: "Tiny", balanceCents: 3_000, aprBps: 0, minimumCents: 5_000 },
      { id: "low", name: "Car", balanceCents: 20_000, aprBps: 500, minimumCents: 1_000 },
      { id: "high", name: "Card", balanceCents: 80_000, aprBps: 2000, minimumCents: 1_000 },
    ],
    5_000,
    5_000,
  );
  const byId = Object.fromEntries(result.perDebt.map((debt) => [debt.id, debt]));
  assert.deepEqual(
    result.perDebt.map((debt) => debt.id),
    ["small", "high", "low"],
  );
  assert.equal(byId.small.payoffMonthIndex, 1);
  assert.ok((byId.high.payoffMonthIndex ?? 999) < (byId.low.payoffMonthIndex ?? 0));
  assert.ok(byId.high.interestCents < byId.low.interestCents || byId.high.payoffMonthIndex !== byId.low.payoffMonthIndex);
});

test("raising the cutoff turns a mid-size debt into a small one", () => {
  const debts = [
    { id: "mid", name: "Loan", balanceCents: 250_000, aprBps: 400, minimumCents: 0 },
    { id: "high", name: "Card", balanceCents: 600_000, aprBps: 2000, minimumCents: 0 },
  ];
  assert.deepEqual(
    sortPayoffOrder(debts, 200_000).map((debt) => debt.id),
    ["high", "mid"],
  );
  assert.deepEqual(
    sortPayoffOrder(debts, 300_000).map((debt) => debt.id),
    ["mid", "high"],
  );
});

test("a payment that only covers interest is stalled", () => {
  assert.equal(monthlyInterest(100_000, 1200), 1_000);
  const result = projectPayoff(
    [{ id: "a", name: "Card", balanceCents: 100_000, aprBps: 1200, minimumCents: 1_000 }],
    0,
  );
  assert.equal(result.stalled, true);
  assert.equal(result.months, null);
});

test("no debts is already done", () => {
  const result = projectPayoff([], 5_000);
  assert.equal(result.months, 0);
  assert.equal(result.stalled, false);
});
