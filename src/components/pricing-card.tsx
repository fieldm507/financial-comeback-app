import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PRICE_LABEL } from "@/lib/constants";

const INCLUDED = [
  "A monthly Cover, Cushion, and Crush plan",
  "Debt payoff: small balances first, then the highest interest rate",
  "Emergency fund steps: 1 month, then 3, then 6",
  "A simple spending log on your phone",
  "The four-account payday routine",
  "Your months saved, so next year you can look back",
];

export function PricingCard({
  children,
  eyebrow = "First month free",
  detail = "A card is required to start. You are not charged today. Cancel before the free month ends and you pay nothing.",
}: {
  children: React.ReactNode;
  eyebrow?: string;
  detail?: string;
}) {
  return (
    <Card className="bg-card shadow-sm">
      <CardHeader>
        <Badge className="w-fit">{eyebrow}</Badge>
        <CardTitle className="font-display text-4xl font-medium tracking-tight">
          Then {PRICE_LABEL} a month
        </CardTitle>
        <p className="text-muted-foreground">{detail}</p>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <ul className="flex flex-col gap-2 text-sm">
          {INCLUDED.map((item) => (
            <li key={item} className="flex gap-2">
              <span className="mt-1 size-1.5 shrink-0 rounded-full bg-primary" aria-hidden />
              <span>{item}</span>
            </li>
          ))}
        </ul>
        {children}
      </CardContent>
    </Card>
  );
}
