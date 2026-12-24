"use client";

import type { Background } from "@/lib/media/background";

/**
 * Whatever is behind the words, drawn the same way everywhere.
 *
 * A photograph, a loop, a colour, or a drawn motion background — and over the
 * first two, a scrim. That layer is not decoration: a picture is rarely dark
 * enough on its own, and a line nobody at the back can read is worse than no
 * picture at all. It is skipped for a colour and for a motion background,
 * because both of those came from a list somebody here chose the darkness of.
 * Scrimming them again would only make a set already designed to sit behind
 * words darker than it needs to be.
 *
 * Used by the projector and by every preview of it, from the same file, so that
 * what the planner shows on Thursday is what the room sees on Sunday.
 */
export default function BackgroundLayer({
  background,
  /** Previews are small and there may be forty of them on one page. */
  still = false,
  /**
   * How black the scrim is, from the design in force. A design meant for a
   * camera in the room wants less of it than one meant for a bright hall.
   */
  scrim = 0.45,
  /** A slow push, so a photograph doesn't sit on the wall looking frozen. */
  drift = false,
}: {
  background: Background | null;
  still?: boolean;
  scrim?: number;
  drift?: boolean;
}) {
  if (!background) return null;

  // A still is a thumbnail: it neither plays nor moves, whatever the design says.
  const moving = drift && !still;
  const driftStyle = moving
    ? { animation: "cv-backdrop-drift 28s ease-in-out infinite alternate" }
    : null;

  if (background.kind === "colour") {
    return (
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: background.css }}
      />
    );
  }

  if (background.kind === "motion") {
    // The id has already been checked against the catalogue by `motionIn`, so
    // there is nothing here but a class name that is known to exist.
    return (
      <div
        className={`pointer-events-none cv-motion cv-motion-${background.id} ${
          still ? "cv-motion-still" : ""
        }`}
      />
    );
  }

  return (
    <>
      {background.kind === "video" ? (
        <video
          src={background.url}
          // Silent, always: the sound out of this machine is the service's.
          muted
          loop
          // A page of previews playing forty loops at once would melt a
          // laptop, so away from the projector it is a first frame and no
          // more — enough to see which background it is.
          autoPlay={!still}
          preload={still ? "metadata" : "auto"}
          playsInline
          style={driftStyle ?? undefined}
          className={`pointer-events-none absolute inset-0 h-full w-full object-cover ${
            moving ? "cv-drift" : ""
          }`}
        />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={background.url}
          alt=""
          style={driftStyle ?? undefined}
          className={`pointer-events-none absolute inset-0 h-full w-full object-cover ${
            moving ? "cv-drift" : ""
          }`}
        />
      )}
      <div
        className="pointer-events-none absolute inset-0"
        style={{ backgroundColor: `rgba(0,0,0,${Math.max(0, Math.min(1, scrim))})` }}
      />
    </>
  );
}
