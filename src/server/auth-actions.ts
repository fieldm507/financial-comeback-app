"use server";

import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { clearSession, getCurrentUser, setSession } from "@/lib/session";
import { stripeConfigured } from "@/lib/stripe";
import { cleanEmail, cleanName, cleanPassword } from "@/lib/validators";

export async function signup(input: {
  name: string;
  email: string;
  password: string;
  confirm: string;
  timeZone: string;
}) {
  const name = cleanName(input.name, "name");
  if ("error" in name) return name;
  const email = cleanEmail(input.email);
  if ("error" in email) return email;
  const password = cleanPassword(input.password);
  if ("error" in password) return password;
  if (input.password !== input.confirm) {
    return { error: "Those passwords don't match." };
  }

  const existing = await getCurrentUser();
  if (existing) redirect("/budget");

  try {
    const user = await prisma.user.create({
      data: {
        name: name.name,
        email: email.email,
        passwordHash: await bcrypt.hash(password.password, 10),
        timeZone: input.timeZone || "America/Chicago",
        billingMode: stripeConfigured() ? "stripe" : "demo",
      },
    });
    await setSession(user.id);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { error: "That email already has an account. Log in instead." };
    }
    console.error(error);
    return { error: "We couldn't create the account. Please try again." };
  }
  redirect("/onboarding");
}

export async function login(input: { email: string; password: string }) {
  const email = cleanEmail(input.email);
  if ("error" in email) return { error: "That email and password don't match." };
  const user = await prisma.user.findUnique({ where: { email: email.email } });
  if (!user) {
    await bcrypt.hash(input.password, 10);
    return { error: "That email and password don't match." };
  }
  const ok = await bcrypt.compare(input.password, user.passwordHash);
  if (!ok) return { error: "That email and password don't match." };
  await setSession(user.id);
  if (!user.onboardingDone) redirect("/onboarding");
  redirect("/budget");
}

export async function logout() {
  await clearSession();
  redirect("/");
}
