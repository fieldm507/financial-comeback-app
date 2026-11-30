"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  ArrowDown,
  Menu,
  Receipt,
  Shield,
  Wallet,
} from "lucide-react";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { dismissMilestone } from "@/server/settings-actions";
import { formatLongDate } from "@/lib/dates";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/budget", label: "Plan", icon: Wallet },
  { href: "/spend", label: "Spend", icon: Receipt },
  { href: "/debts", label: "Debts", icon: ArrowDown },
  { href: "/fund", label: "Savings", icon: Shield },
  { href: "/more", label: "More", icon: Menu },
];

export function Shell({
  children,
  name,
  status,
  trialEndsAt,
  timeZone,
  milestones,
}: {
  children: React.ReactNode;
  name: string;
  status: string;
  trialEndsAt: string | null;
  timeZone: string;
  milestones: { id: string; title: string; detail: string }[];
}) {
  const pathname = usePathname();
  const first = milestones[0];

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-6xl">
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-border/80 bg-card/80 px-4 py-6 md:flex">
        <Logo href="/budget" />
        <nav className="mt-8 flex flex-col gap-1" aria-label="Main">
          {NAV.map((item) => (
            <NavLink key={item.href} item={item} pathname={pathname} />
          ))}
        </nav>
        <p className="mt-auto px-3 text-sm text-muted-foreground">Hi, {name}</p>
      </aside>
      <div className="min-w-0 flex-1">
        <div className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 pt-5 pb-safe-nav md:py-8 md:pb-12">
          {status === "trialing" && trialEndsAt ? (
            <p className="rounded-2xl bg-secondary px-4 py-3 text-sm">
              Free month ends {formatLongDate(new Date(trialEndsAt), timeZone)}. Then $9 a month.{" "}
              <Link href="/settings#billing" className="font-medium underline underline-offset-2">
                Manage
              </Link>
            </p>
          ) : null}
          {first ? <Celebration item={first} /> : null}
          {children}
        </div>
      </div>
      <nav
        className="nav-safe fixed inset-x-0 bottom-0 z-40 border-t border-border/80 bg-card/95 backdrop-blur md:hidden"
        aria-label="Main"
      >
        <ul className="mx-auto grid max-w-xl grid-cols-5">
          {NAV.map((item) => {
            const Icon = item.icon;
            const on = isActive(item.href, pathname);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={cn(
                    "flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium",
                    on ? "text-primary" : "text-muted-foreground",
                  )}
                >
                  <Icon className="size-5" />
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}

function NavLink({
  item,
  pathname,
}: {
  item: (typeof NAV)[number];
  pathname: string;
}) {
  const Icon = item.icon;
  const on = isActive(item.href, pathname);
  return (
    <Link
      href={item.href}
      className={cn(
        "flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium",
        on ? "bg-primary text-primary-foreground" : "hover:bg-muted",
      )}
    >
      <Icon className="size-4" />
      {item.label}
    </Link>
  );
}

function isActive(href: string, pathname: string) {
  if (href === "/more") {
    return ["/more", "/accounts", "/history", "/settings"].some((path) => pathname.startsWith(path));
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

function Celebration({ item }: { item: { id: string; title: string; detail: string } }) {
  const [hidden, setHidden] = useState(false);
  if (hidden) return null;
  return (
    <div className="rounded-2xl bg-[oklch(0.93_0.05_85)] px-4 py-4 ring-1 ring-[oklch(0.78_0.08_85)]">
      <p className="font-display text-2xl font-medium">{item.title}</p>
      <p className="mt-1 text-sm text-muted-foreground">{item.detail}</p>
      <Button
        className="mt-3"
        variant="secondary"
        onClick={async () => {
          setHidden(true);
          await dismissMilestone(item.id);
        }}
      >
        Keep going
      </Button>
    </div>
  );
}
