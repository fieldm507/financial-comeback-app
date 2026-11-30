import { prisma } from "@/lib/db";
import { routeExtraToCushion } from "@/lib/path";

export async function applyMinimumsOnly(userId: string, year: number, month: number) {
  const monthRecord = await prisma.budgetMonth.findUnique({
    where: { userId_year_month: { userId, year, month } },
    include: { lines: true },
  });
  if (!monthRecord) return 0;
  const routed = routeExtraToCushion(monthRecord.lines);
  if (routed.movedCents === 0) return 0;

  await prisma.$transaction(async (tx) => {
    for (const line of routed.lines) {
      const original = monthRecord.lines.find((item) => item.id === line.id);
      if (!original || original.plannedCents === line.plannedCents) continue;
      await tx.budgetLine.update({
        where: { id: line.id },
        data: { plannedCents: line.plannedCents },
      });
    }
    if (routed.needsCushionLine) {
      const max = monthRecord.lines.reduce((highest, line) => Math.max(highest, line.sortOrder), 0);
      await tx.budgetLine.create({
        data: {
          monthId: monthRecord.id,
          userId,
          bucket: "cushion",
          group: "savings",
          name: "Emergency fund",
          plannedCents: routed.movedCents,
          sortOrder: max + 1,
        },
      });
    }
  });
  return routed.movedCents;
}
