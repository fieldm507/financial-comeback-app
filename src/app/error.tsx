"use client";

import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-4 px-4">
      <h1 className="font-display text-4xl font-medium">Something went sideways</h1>
      <p className="text-muted-foreground">Your numbers are still saved. Try that again.</p>
      <Button size="touch" onClick={() => reset()}>
        Try again
      </Button>
    </div>
  );
}
