const DAY = 24 * 60 * 60 * 1000;

export function hasAccess(user: {
  subscriptionStatus: string;
  trialEndsAt: Date | null;
  currentPeriodEnd: Date | null;
}) {
  const now = Date.now();
  if (user.subscriptionStatus === "trialing") {
    if (user.trialEndsAt && user.trialEndsAt.getTime() < now) return false;
    return true;
  }
  if (user.subscriptionStatus === "active") {
    if (user.currentPeriodEnd && user.currentPeriodEnd.getTime() + DAY < now) return false;
    return true;
  }
  return false;
}

export function accessMessage(user: {
  subscriptionStatus: string;
  billingMode: string;
}) {
  if (user.subscriptionStatus === "past_due") {
    return "The payment didn't go through. Update the card and your budget will be right where you left it.";
  }
  if (user.subscriptionStatus === "canceled") {
    return "The subscription is canceled. Your numbers are saved, and the app is paused until you start it again.";
  }
  if (user.subscriptionStatus === "none") {
    return "The plan is saved. Start the free month when you're ready. You won't be charged today.";
  }
  return "The free month has ended. Your numbers are saved, and the app is paused until you continue.";
}
