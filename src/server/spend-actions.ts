"use server";

import { prisma } from "@/lib/db";
import { monthBounds, monthFromIso } from "@/lib/dates";
import { requireMember } from "@/lib/session";
import { cleanCents, cleanDate } from "@/lib/validators";
import { changeEmergencyFund, recordDebtChange, refreshMoney, snowballTarget, undoTransaction } from "@/server/ledger";
import { ensureMonth } from "@/server/month";

export async function addSpend(input: {
  lineId: string;
  amountCents: number;
  date: string;
  note: string;
  year: number;
  month: number;
}) {
  const user = await requireMember();
  const amount = cleanCents(input.amountCents);
  if ("error" in amount || amount.cents <= 0) return { error: "Enter how much it was." };
  const date = cleanDate(input.date);
  if ("error" in date) return date;
  const bounds = monthBounds(input.year, input.month);
  if (date.date < bounds.start || date.date > bounds.end) {
    return { error: "That date isn't in this month. Switch months, then add it." };
  }
  const when = monthFromIso(date.date);
  const ensured = await ensureMonth(user.id, when.year, when.month);
  const line = ensured.month.lines.find((item) => item.id === input.lineId);
  if (!line) return { error: "Pick a category from this month's plan." };
  const note = input.note.trim().slice(0, 140);

  if (line.bucket === "cushion") {
    const result = await changeEmergencyFund({
      userId: user.id,
      signedAmountCents: amount.cents,
      date: date.date,
      lineId: line.id,
      categoryName: line.name,
      note,
    });
    if ("error" in result) return result;
    refreshMoney();
    return { ok: true as const, message: "Added to the emergency fund." };
  }

  if (line.debtId || line.bucket === "crush") {
    const debt = line.debtId
      ? await prisma.debt.findFirst({
          where: { id: line.debtId, userId: user.id, archivedAt: null },
        })
      : await snowballTarget(user.id);
    if (!debt || debt.balanceCents <= 0) {
      return { error: "Add a debt first, or log this under Cover." };
    }
    const pay = Math.min(amount.cents, debt.balanceCents);
    const result = await recordDebtChange({
      userId: user.id,
      debtId: debt.id,
      signedAmountCents: pay,
      date: date.date,
      bucket: line.bucket,
      categoryName: line.name,
      lineId: line.id,
      note,
    });
    if ("error" in result) return result;
    refreshMoney();
    if (pay < amount.cents) {
      return {
        ok: true as const,
        message: `${debt.name} is paid off. I only counted what was left.`,
      };
    }
    return {
      ok: true as const,
      message: result.paidOff ? `${debt.name} is paid off.` : `Logged against ${debt.name}.`,
    };
  }

  await prisma.transaction.create({
    data: {
      userId: user.id,
      lineId: line.id,
      bucket: line.bucket,
      categoryName: line.name,
      amountCents: amount.cents,
      date: date.date,
      note,
    },
  });
  refreshMoney();
  return { ok: true as const, message: "Added." };
}

export async function deleteSpend(id: string) {
  const user = await requireMember();
  const result = await undoTransaction(user.id, id);
  if ("error" in result) return result;
  refreshMoney();
  return { ok: true as const };
}
