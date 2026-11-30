import assert from "node:assert/strict";
import test from "node:test";
import { addMonths, monthBounds, monthIndex } from "./dates.ts";
import { dollarsToCents, formatMoney } from "./money.ts";
import { cushionProgress, monthlyIncomeFromPaycheck, perPaycheckCents } from "./plan.ts";

test("biweekly paycheck math stays in whole cents", () => {
  assert.equal(perPaycheckCents(260_000, "biweekly"), 120_000);
  assert.equal(monthlyIncomeFromPaycheck(120_000, "biweekly"), 260_000);
  assert.equal(perPaycheckCents(120_000, "weekly"), 27_692);
});

test("month math crosses the new year", () => {
  assert.equal(monthIndex(2026, 11), 2026 * 12 + 10);
  assert.deepEqual(addMonths(2026, 11, 2), { year: 2027, month: 1 });
  assert.deepEqual(monthBounds(2026, 2), { start: "2026-02-01", end: "2026-02-28" });
  assert.deepEqual(monthBounds(2024, 2), { start: "2024-02-01", end: "2024-02-29" });
});

test("money parsing keeps cents", () => {
  assert.equal(dollarsToCents("48.50"), 4850);
  assert.equal(dollarsToCents("$1,200"), 120000);
  assert.equal(dollarsToCents(""), 0);
  assert.equal(dollarsToCents("12.345"), null);
  assert.equal(formatMoney(4850), "$48.50");
  assert.equal(formatMoney(-200), "-$2.00");
});

test("emergency fund steps highlight the one still ahead", () => {
  const early = cushionProgress(320_000, 100_000);
  assert.equal(early.current?.months, 1);
  assert.equal(early.complete, false);

  const mid = cushionProgress(320_000, 320_000);
  assert.equal(mid.steps[0].reached, true);
  assert.equal(mid.current?.months, 3);

  const done = cushionProgress(320_000, 320_000 * 6);
  assert.equal(done.complete, true);
  assert.equal(done.current, null);
});
