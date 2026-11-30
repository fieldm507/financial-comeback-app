import assert from "node:assert/strict";
import test from "node:test";
import { monthlyInterest, projectPayoff, sortForSnowball } from "./payoff.ts";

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

test("smallest debt gets the extra, then its minimum rolls", () => {
  const result = projectPayoff(
    [
      { id: "a", name: "Store", balanceCents: 20_000, aprBps: 0, minimumCents: 5_000 },
      { id: "b", name: "Car", balanceCents: 50_000, aprBps: 0, minimumCents: 5_000 },
    ],
    5_000,
  );
  assert.equal(result.perDebt[0].id, "a");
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

test("equal balances put the higher APR first", () => {
  const ordered = sortForSnowball([
    { id: "low", name: "Low", balanceCents: 50_000, aprBps: 1000, minimumCents: 0 },
    { id: "high", name: "High", balanceCents: 50_000, aprBps: 2000, minimumCents: 0 },
  ]);
  assert.deepEqual(
    ordered.map((debt) => debt.id),
    ["high", "low"],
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
