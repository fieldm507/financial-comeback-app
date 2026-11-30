"use server";

import { zonedToday } from "@/lib/dates";
import { requireMember } from "@/lib/session";
import { cleanCents, cleanDate } from "@/lib/validators";
import { changeEmergencyFund, refreshMoney } from "@/server/ledger";
import { ensureMonth } from "@/server/month";

async function cushionLine(userId: string, date: string) {
  const year = Number(date.slice(0, 4));
  const month = Number(date.slice(5, 7));
  const ensured = await ensureMonth(userId, year, month);
  return (
    ensured.month.lines.find((line) => line.bucket === "cushion") ??
    (await (async () => {
      const { prisma } = await import("@/lib/db");
      return prisma.budgetLine.create({
        data: {
          monthId: ensured.month.id,
          userId,
          bucket: "cushion",
          group: "savings",
          name: "Emergency fund",
          plannedCents: 0,
          sortOrder: 50,
        },
      });
    })())
  );
}

export async function addToFund(input: { amountCents: number; date: string; note: string }) {
  const user = await requireMember();
  const amount = cleanCents(input.amountCents);
  if ("error" in amount || amount.cents <= 0) return { error: "Enter how much you moved to savings." };
  const date = cleanDate(input.date || zonedToday(user.timeZone).iso);
  if ("error" in date) return date;
  const line = await cushionLine(user.id, date.date);
  const result = await changeEmergencyFund({
    userId: user.id,
    signedAmountCents: amount.cents,
    date: date.date,
    lineId: line.id,
    categoryName: line.name,
    note: input.note.trim().slice(0, 140),
  });
  if ("error" in result) return result;
  refreshMoney();
  return { ok: true as const, message: "The emergency fund went up." };
}

export async function useFromFund(input: { amountCents: number; date: string; note: string }) {
  const user = await requireMember();
  const amount = cleanCents(input.amountCents);
  if ("error" in amount || amount.cents <= 0) return { error: "Enter how much you had to use." };
  const date = cleanDate(input.date || zonedToday(user.timeZone).iso);
  if ("error" in date) return date;
  const line = await cushionLine(user.id, date.date);
  const result = await changeEmergencyFund({
    userId: user.id,
    signedAmountCents: -amount.cents,
    date: date.date,
    lineId: line.id,
    categoryName: line.name,
    note: input.note.trim().slice(0, 140) || "Used from savings",
  });
  if ("error" in result) return result;
  refreshMoney();
  return { ok: true as const, message: "That's what an emergency fund is for. The balance is updated." };
}
