import { headers } from "next/headers";

/**
 * Whether this page is being drawn inside one of the church's own apps.
 *
 * The apps set their name in the user agent (`applicationNameForUserAgent` on
 * iOS), which is the only signal a web view reliably carries. It is used for
 * one thing: leaving out what makes no sense in there. Somebody holding the
 * remote already belongs to a church — offering them "register your church" is
 * an invitation to start a second one by accident, and it takes up room on a
 * phone that has none to spare.
 *
 * Deliberately not used for anything that matters. A user agent is trivially
 * forged, so nothing about access or safety may hang off it — this only decides
 * whether a link is drawn.
 */
export async function isInChurchViewerApp(): Promise<boolean> {
  const agent = (await headers()).get("user-agent") ?? "";
  return agent.includes("ChurchViewerRemote") || agent.includes("ChurchViewerPlayer");
}
