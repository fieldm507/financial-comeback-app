import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "fc_session";

function secret() {
  const value = process.env.SESSION_SECRET;
  if (!value) {
    throw new Error("SESSION_SECRET is not set");
  }
  return new TextEncoder().encode(value);
}

export async function signSession(userId: string) {
  return new SignJWT({ uid: userId })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(secret());
}

export async function verifySession(token: string) {
  try {
    const { payload } = await jwtVerify(token, secret());
    if (typeof payload.uid !== "string" || !payload.uid) return null;
    return { uid: payload.uid };
  } catch {
    return null;
  }
}
