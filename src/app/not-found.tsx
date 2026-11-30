import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-4 px-4">
      <h1 className="font-display text-4xl font-medium">That page isn't here</h1>
      <p className="text-muted-foreground">The plan is still on the home screen of the app.</p>
      <Link href="/" className={cn(buttonVariants({ size: "touch" }), "w-fit")}>
        Back home
      </Link>
    </div>
  );
}
