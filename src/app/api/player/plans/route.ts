import { NextResponse } from "next/server";
import { getChurchBySlug } from "@/lib/churches";
import { getSessionUser } from "@/lib/auth/session";
import { resolveAccess } from "@/lib/admin/guard";
import { practicePlans } from "@/lib/services/practice";

/**
 * The Sundays coming up and the songs in each, as JSON for the player app.
 *
 * The same data the practice page renders, from the same function, so the two
 * cannot drift into disagreeing about what is being sung on Sunday.
 *
 * API routes are not rewritten by the proxy, so the church is named in the
 * query rather than read from the path. It is checked against this person's
 * membership either way — the name in the query decides what is asked for, and
 * never what is allowed.
 */
export async function GET(request: Request) {
  const slug = new URL(request.url).searchParams.get("church")?.trim().toLowerCase() ?? "";
  if (!slug) return NextResponse.json({ error: "Which church?" }, { status: 400 });

  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const church = await getChurchBySlug(slug);
  // The same answer for a church that isn't there and one this person is not
  // in: which churches exist is not something an unauthenticated guess should
  // be able to map out.
  if (!church || !(await resolveAccess(user, church.id))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json({
    church: { slug: church.slug, name: church.name },
    plans: await practicePlans(church.id),
  });
}
