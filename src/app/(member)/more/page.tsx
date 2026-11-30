import Link from "next/link";

export const metadata = { title: "More" };

const LINKS = [
  {
    href: "/path",
    title: "Your Comeback Path",
    text: "The step you're on, and the ones you've already finished.",
  },
  {
    href: "/fund",
    title: "Emergency fund",
    text: "The longer view: one month, then three, then six.",
  },
  {
    href: "/accounts",
    title: "Payday transfers",
    text: "The four accounts, and how much to move each paycheck.",
  },
  {
    href: "/history",
    title: "Year by year",
    text: "Spending, debt paid, and savings, lined up across years.",
  },
  {
    href: "/settings",
    title: "Settings and billing",
    text: "Your name, paycheck, password, and the $9 subscription.",
  },
  {
    href: "/terms",
    title: "Terms of Service",
    text: "The rules for using the app and the subscription.",
  },
  {
    href: "/privacy",
    title: "Privacy Policy",
    text: "What the app stores, who sees it, and how to delete it.",
  },
];

export default function MorePage() {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-4xl font-medium tracking-tight">More</h1>
      <ul className="flex flex-col gap-3">
        {LINKS.map((link) => (
          <li key={link.href}>
            <Link href={link.href} className="block rounded-3xl bg-card p-4 ring-1 ring-foreground/10">
              <span className="font-medium">{link.title}</span>
              <span className="mt-1 block text-sm text-muted-foreground">{link.text}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
