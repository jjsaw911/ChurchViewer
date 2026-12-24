import { NextResponse } from "next/server";
import { findUserByEmail, normalizeEmail } from "@/lib/auth/accounts";
import { verifyPassword } from "@/lib/auth/password";
import { getSessionUser, issueSession, revokeCurrentSession } from "@/lib/auth/session";

/**
 * Signing in from the player app.
 *
 * The app is native, so it cannot post the sign-in form the browser uses. It
 * gets the same session all the same: `issueSession` writes the same row and
 * returns the same cookie, which `URLSession` then carries on every later
 * request without the app ever holding a password or a token of its own.
 *
 * Two things are deliberate. The cookie is set on the response rather than
 * through `cookies()`, because a hand-built `NextResponse` does not reliably
 * carry writes made that way. And the failure message is the same whether the
 * address has no account or the password is wrong — an app that says "no such
 * account" tells anybody who asks which of a church's addresses are real.
 */
export async function POST(request: Request) {
  let email = "";
  let password = "";

  try {
    const body = await request.json();
    email = normalizeEmail(String(body?.email ?? ""));
    password = String(body?.password ?? "");
  } catch {
    return NextResponse.json({ error: "Send an email and a password." }, { status: 400 });
  }

  const wrong = NextResponse.json(
    { error: "That email and password don't match." },
    { status: 401 },
  );

  if (!email || !password) return wrong;

  const user = await findUserByEmail(email);
  if (!user?.passwordHash) return wrong;
  if (!(await verifyPassword(password, user.passwordHash))) return wrong;

  const cookie = await issueSession(user.id);
  const response = NextResponse.json({ name: user.name, email: user.email });
  response.cookies.set(cookie.name, cookie.value, cookie.options);
  return response;
}

/** Who this is, if anyone — so the app can open where it left off. */
export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  return NextResponse.json({ name: user.name, email: user.email });
}

/** Signing out. The row goes, not just the cookie. */
export async function DELETE() {
  const name = await revokeCurrentSession();
  const response = NextResponse.json({ ok: true });
  response.cookies.set(name, "", { path: "/", expires: new Date(0) });
  return response;
}
