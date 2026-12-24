import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { songs } from "@/db/schema";
import { hasChurchAccess } from "@/lib/admin/guard";
import { playbackUrl } from "@/lib/storage";

/**
 * A song's recording, on the church's own address.
 *
 * The bucket URL is signed and expires within the hour, which is the wrong
 * shape for a practice pack: somebody downloads on Thursday and plays it in a
 * car park on Saturday. This address never changes, so what a phone stored is
 * still what it asks for.
 *
 * It is also same-origin, which is what makes `fetch` work at all — reading the
 * bytes into a blob to keep them is a cross-origin read, and the bucket is
 * under no obligation to allow it.
 *
 * API routes are not rewritten by the proxy, so there is no tenant in the path
 * to trust. Access is decided from the song's own church instead, which is the
 * safer direction anyway: the id names the church, and nobody can name a
 * different one by changing the host.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ songId: string }> },
) {
  const { songId } = await params;

  const [song] = await db
    .select({
      churchId: songs.churchId,
      audioSrc: songs.audioSrc,
      title: songs.title,
    })
    .from(songs)
    .where(eq(songs.id, songId))
    .limit(1);

  // The same answer for a song that doesn't exist and one this person may not
  // have: which songs a church has is itself worth not confirming.
  if (!song || !(await hasChurchAccess(song.churchId))) {
    return new Response("Not found", { status: 404 });
  }

  const source = await playbackUrl(song.audioSrc);
  if (!source) return new Response("No recording", { status: 404 });

  // Range requests carried through, so scrubbing works and a phone can resume
  // a download it dropped halfway.
  const range = request.headers.get("range");
  const upstream = await fetch(source, { headers: range ? { range } : {} });

  if (!upstream.ok && upstream.status !== 206) {
    return new Response("That recording could not be fetched", { status: 502 });
  }

  const headers = new Headers();
  for (const header of ["content-type", "content-length", "content-range", "accept-ranges"]) {
    const value = upstream.headers.get(header);
    if (value) headers.set(header, value);
  }
  headers.set("content-type", headers.get("content-type") ?? "audio/mpeg");
  // Private: this is one church's material, and a shared cache in front of the
  // app must not hand it to the next person who asks.
  headers.set("cache-control", "private, max-age=3600");

  return new Response(upstream.body, { status: upstream.status, headers });
}
