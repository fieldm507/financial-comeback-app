import { Shell } from "@/components/shell";
import { sum } from "@/lib/money";
import { zonedToday } from "@/lib/dates";
import { requireMember } from "@/lib/session";
import { syncMilestones } from "@/server/milestones";
import { ensureMonth } from "@/server/month";

export const dynamic = "force-dynamic";

export default async function MemberLayout({ children }: { children: React.ReactNode }) {
  const user = await requireMember();
  const today = zonedToday(user.timeZone);
  const current = await ensureMonth(user.id, today.year, today.month);
  const cover = sum(
    current.month.lines.filter((line) => line.bucket === "cover").map((line) => line.plannedCents),
  );
  const milestones = await syncMilestones(user.id, cover);

  return (
    <Shell
      name={user.name.split(" ")[0] || user.name}
      status={user.subscriptionStatus}
      trialEndsAt={user.trialEndsAt?.toISOString() ?? null}
      timeZone={user.timeZone}
      milestones={milestones.map((item) => ({
        id: item.id,
        title: item.title,
        detail: item.detail,
      }))}
    >
      {children}
    </Shell>
  );
}
