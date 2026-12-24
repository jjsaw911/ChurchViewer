/**
 * A background that moves and isn't a file.
 *
 * Every other presentation program ships motion backgrounds, and the way a
 * church gets them is to buy a pack, download several gigabytes of MP4, and
 * upload the ones it likes. That works here already — a loop in the background
 * field plays. But it costs a church money it mostly doesn't have, fills a
 * bucket somebody pays for by the month, and re-downloads to the machine at the
 * projector every Sunday, over hall wifi, before anyone has sung anything.
 *
 * These are drawn instead: gradients, moved by CSS, weighing nothing. They are
 * stored in the same single column as everything else, as `motion:aurora`,
 * which keeps the one-location-string model the rest of the app relies on and
 * means a church can pick one, then replace it with a real film later without
 * anything downstream knowing the difference.
 *
 * Kept apart from the resolver next door for the same reason `colour.ts` is:
 * the picker that writes these runs in a browser, and the resolver reaches the
 * storage bucket.
 *
 * The drawing itself lives in `globals.css`, as `.cv-motion-<id>`, because the
 * projector redraws a background behind hundreds of slides in a service and a
 * class beats a style object rebuilt every time. That split means this list and
 * that stylesheet have to agree on the ids — an entry here with no rule there
 * is an invisible background — so `motion.test.ts` reads the stylesheet and
 * checks that every id in this file is drawn by it.
 */
const MOTION_PREFIX = "motion:";

export type MotionBackground = {
  id: string;
  /** What the picker calls it. */
  name: string;
  /** One line under the name, so the choice can be made without trying it. */
  note: string;
};

/**
 * Six, and all of them dark.
 *
 * That is the whole design brief. A motion background is behind words, and the
 * failure mode for the ones people buy is that they are beautiful on a laptop
 * and unreadable from the back of a hall. Every one of these sits in the same
 * brightness range as the colour presets — a near-black base with slow, soft,
 * low-contrast light over it, and no moving highlight bright enough to swallow
 * a line of a hymn as it passes under one.
 */
export const MOTION_BACKGROUNDS: MotionBackground[] = [
  {
    id: "aurora",
    name: "Aurora",
    note: "Green and blue veils drifting over deep navy. Slow enough to ignore.",
  },
  {
    id: "embers",
    name: "Embers",
    note: "A warm glow rising through near-black. Good behind a quiet song.",
  },
  {
    id: "tide",
    name: "Tide",
    note: "Deep blue with light passing across it, one way then the other.",
  },
  {
    id: "nebula",
    name: "Nebula",
    note: "Violet cloud, turning. The busiest of these, and still not busy.",
  },
  {
    id: "rays",
    name: "Rays",
    note: "Soft beams crossing charcoal. The one that reads as a stage wash.",
  },
  {
    id: "deep",
    name: "Deep",
    note: "Teal, breathing in and out. Nearly still — for a reading.",
  },
];

const BY_ID = new Map(MOTION_BACKGROUNDS.map((motion) => [motion.id, motion]));

export const isMotionBackground = (location: string) => location.startsWith(MOTION_PREFIX);

export const motionLocation = (id: string) => `${MOTION_PREFIX}${id}`;

/**
 * The design a stored background names, or null if it isn't one of these.
 *
 * Checked against the list rather than trusted, because the id it returns is
 * put into a class name in the browser. Anything this doesn't recognise —
 * junk, an injection attempt, or an id from a build that had a design this one
 * doesn't — comes back null and is drawn as nothing, which is the same way a
 * removed slide design degrades in `themes.ts`.
 */
export function motionIn(location: string | null | undefined): MotionBackground | null {
  if (!location || !isMotionBackground(location)) return null;
  return BY_ID.get(location.slice(MOTION_PREFIX.length).trim()) ?? null;
}
