import { prisma } from "@/lib/db";
import { cushionProgress } from "@/lib/plan";

export async function syncMilestones(userId: string, coverCents: number) {
  const [user, debts] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId } }),
    prisma.debt.findMany({ where: { userId, archivedAt: null, paidOffAt: { not: null } } }),
  ]);
  if (!user) return [];

  const wanted: { key: string; title: string; detail: string }[] = [];
  for (const debt of debts) {
    wanted.push({
      key: `debt:${debt.id}`,
      title: `${debt.name} is gone.`,
      detail: "That payment is done. Its minimum can move onto the next debt.",
    });
  }

  const progress = cushionProgress(coverCents, user.emergencyFundCents);
  if (progress.steps[0]?.reached) {
    wanted.push({
      key: "fund:1",
      title: "One month of expenses is saved.",
      detail: "That's the first Cushion. Next stop is three months.",
    });
  }
  if (progress.steps[1]?.reached) {
    wanted.push({
      key: "fund:3",
      title: "Three months are saved.",
      detail: "A lot of emergencies fit in three months. Six is the full Cushion.",
    });
  }
  if (progress.steps[2]?.reached) {
    wanted.push({
      key: "fund:6",
      title: "Six months are saved.",
      detail: "The emergency fund is built. Extra money can stay on Crush or keep growing savings.",
    });
  }

  for (const item of wanted) {
    await prisma.milestone.upsert({
      where: { userId_key: { userId, key: item.key } },
      create: { userId, ...item },
      update: {},
    });
  }

  return prisma.milestone.findMany({
    where: { userId, seen: false },
    orderBy: { createdAt: "asc" },
  });
}
