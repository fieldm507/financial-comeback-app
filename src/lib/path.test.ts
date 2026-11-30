import assert from "node:assert/strict";
import test from "node:test";
import {
  activeStep,
  canViewStep,
  fullMonthHasPassed,
  minimumsOnlyPhase,
  oneMonthLater,
  routeExtraToCushion,
  savingsEta,
  step1Ready,
  step2Ready,
  step3OfferReady,
  step4Ready,
} from "./path.ts";

test("the path unlocks one step at a time and lets you look back", () => {
  assert.equal(activeStep(0), 1);
  assert.equal(activeStep(2), 3);
  assert.equal(activeStep(4), 5);
  assert.equal(activeStep(5), 5);
  assert.equal(canViewStep(1, 0), true);
  assert.equal(canViewStep(2, 0), false);
  assert.equal(canViewStep(3, 2), true);
  assert.equal(canViewStep(4, 2), false);
});

test("four accounts have to be open before step 1 is done", () => {
  assert.equal(step1Ready(3), false);
  assert.equal(step1Ready(4), true);
});

test("the budget step is done when every dollar has a job", () => {
  assert.equal(step2Ready(0, 0), false);
  assert.equal(step2Ready(400_000, 12_000), false);
  assert.equal(step2Ready(400_000, 0), true);
});

test("a full month is measured from the day step 3 started", () => {
  assert.equal(oneMonthLater("2026-01-31"), "2026-02-28");
  assert.equal(oneMonthLater("2024-01-31"), "2024-02-29");
  assert.equal(fullMonthHasPassed("2026-01-15", "2026-02-14"), false);
  assert.equal(fullMonthHasPassed("2026-01-15", "2026-02-15"), true);
  assert.equal(fullMonthHasPassed("", "2026-02-15"), false);
});

test("the on-budget offer waits for a clean month, and self-confirm stays separate", () => {
  assert.equal(
    step3OfferReady({ startedOn: "2026-01-01", today: "2026-02-01", overspentCategories: 0 }),
    true,
  );
  assert.equal(
    step3OfferReady({ startedOn: "2026-01-01", today: "2026-02-01", overspentCategories: 1 }),
    false,
  );
  assert.equal(
    step3OfferReady({ startedOn: "2026-10-01", today: "2026-10-20", overspentCategories: 0 }),
    false,
  );
});

test("one month of Cover is the step 4 target", () => {
  assert.equal(step4Ready(100_000, 240_000), false);
  assert.equal(step4Ready(240_000, 240_000), true);
  assert.equal(step4Ready(300_000, 0), false);
});

test("the savings date comes from the monthly Cushion amount", () => {
  const early = savingsEta({
    savedCents: 30_000,
    targetCents: 242_500,
    monthlyCents: 10_000,
    year: 2026,
    month: 11,
  });
  assert.equal(early.reached, false);
  assert.equal(early.leftCents, 212_500);
  assert.equal(early.months, 22);
  assert.deepEqual({ year: early.year, month: early.month }, { year: 2028, month: 8 });

  const there = savingsEta({
    savedCents: 250_000,
    targetCents: 242_500,
    monthlyCents: 10_000,
    year: 2026,
    month: 11,
  });
  assert.equal(there.reached, true);
  assert.equal(there.leftCents, 0);

  const unknown = savingsEta({
    savedCents: 0,
    targetCents: 100_000,
    monthlyCents: 0,
    year: 2026,
    month: 11,
  });
  assert.equal(unknown.months, null);
});

test("steps 3 and 4 send Crush dollars to Cushion", () => {
  assert.equal(minimumsOnlyPhase(2), true);
  assert.equal(minimumsOnlyPhase(3), true);
  assert.equal(minimumsOnlyPhase(4), false);

  const routed = routeExtraToCushion([
    { id: "bills", bucket: "cover", plannedCents: 200_000 },
    { id: "save", bucket: "cushion", plannedCents: 10_000 },
    { id: "extra", bucket: "crush", plannedCents: 40_000 },
    { id: "more", bucket: "crush", plannedCents: 5_000 },
  ]);
  assert.equal(routed.movedCents, 45_000);
  assert.equal(routed.lines.find((line) => line.id === "save")?.plannedCents, 55_000);
  assert.equal(routed.lines.find((line) => line.id === "extra")?.plannedCents, 0);
  assert.equal(routed.needsCushionLine, false);

  const missing = routeExtraToCushion([{ id: "extra", bucket: "crush", plannedCents: 2_000 }]);
  assert.equal(missing.needsCushionLine, true);
  assert.equal(missing.lines[0].plannedCents, 0);
});
