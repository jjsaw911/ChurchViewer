import { and, asc, eq, gte, inArray } from "drizzle-orm";
import { db } from "@/db/client";
import { serviceItems, services, songs } from "@/db/schema";
import { todayForServices } from "@/lib/services/timeline";
import type { SlidePayload } from "@/lib/songs/types";

/**
 * What a musician needs before Sunday: the songs, in the order they're in.
 *
 * Deliberately not the run sheet. Somebody learning their part doesn't care
 * about the notices or how long the sermon runs — they care which songs, in
 * what key, and what the words are. Everything here is shaped for that and for
 * being carried around on a phone with no signal.
 *
 * The recording is addressed by song id rather than by a signed bucket URL.
 * Signed URLs expire within the hour, and a practice pack downloaded on
 * Thursday has to still play on Saturday night in a car park with no bars.
 */

export type PracticeSong = {
  id: string;
  slug: string;
  title: string;
  author: string;
  /** The key the pipeline worked out from the recording — "G", "Em", or null. */
  musicalKey: string | null;
  durationSeconds: number;
  /** Whether there's a recording this app can actually play and store. */
  playable: boolean;
  /** A link off elsewhere (usually YouTube) when there's no file to hold. */
  sourceUrl: string | null;
  /** The words, as they'll be on the screen. */
  lyrics: string[][];
};

export type PracticePlan = {
  serviceId: string;
  slug: string;
  title: string;
  heldOn: string;
  startsAt: string;
  songs: PracticeSong[];
};

const lyricsFrom = (slides: SlidePayload[] | null): string[][] =>
  (slides ?? []).map((slide) => slide.lines).filter((lines) => lines.length > 0);

/**
 * The services worth practising for: the one coming (today counts — a Sunday
 * morning is still something to warm up to) and the few after it.
 *
 * A service with no songs in it is dropped rather than shown empty; a plan
 * that's only notices is not something anybody needs on a phone.
 */
export async function practicePlans(churchId: string, limit = 4): Promise<PracticePlan[]> {
  const today = todayForServices();

  const upcoming = await db
    .select({
      id: services.id,
      slug: services.slug,
      title: services.title,
      heldOn: services.heldOn,
      startsAt: services.startsAt,
    })
    .from(services)
    .where(and(eq(services.churchId, churchId), gte(services.heldOn, today)))
    .orderBy(asc(services.heldOn))
    .limit(limit);

  if (upcoming.length === 0) return [];

  const ids = upcoming.map((service) => service.id);

  const rows = await db
    .select({
      serviceId: serviceItems.serviceId,
      position: serviceItems.position,
      songId: songs.id,
      slug: songs.slug,
      title: songs.title,
      author: songs.author,
      musicalKey: songs.musicalKey,
      durationSeconds: songs.durationSeconds,
      audioSrc: songs.audioSrc,
      sourceUrl: songs.sourceUrl,
      slides: songs.slides,
    })
    .from(serviceItems)
    .innerJoin(songs, eq(songs.id, serviceItems.songId))
    .where(inArray(serviceItems.serviceId, ids))
    .orderBy(asc(serviceItems.position));

  return upcoming
    .map((service) => ({
      serviceId: service.id,
      slug: service.slug,
      title: service.title,
      heldOn: service.heldOn,
      startsAt: service.startsAt,
      songs: rows
        .filter((row) => row.serviceId === service.id)
        .map(
          (row): PracticeSong => ({
            id: row.songId,
            slug: row.slug,
            title: row.title,
            author: row.author,
            musicalKey: row.musicalKey,
            durationSeconds: row.durationSeconds,
            playable: Boolean(row.audioSrc),
            sourceUrl: row.sourceUrl,
            lyrics: lyricsFrom(row.slides),
          }),
        ),
    }))
    .filter((plan) => plan.songs.length > 0);
}
