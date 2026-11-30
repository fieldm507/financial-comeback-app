import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="flex flex-col gap-2 border-t border-border/80 py-6 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
      <span>Financial Comeback with Mark. Cover, Cushion, Crush.</span>
      <nav className="flex gap-4">
        <Link href="/terms" className="underline-offset-2 hover:underline">
          Terms of Service
        </Link>
        <Link href="/privacy" className="underline-offset-2 hover:underline">
          Privacy Policy
        </Link>
      </nav>
    </footer>
  );
}
