import { colourCss } from "@/lib/media/colour";
import { kindFor } from "@/lib/media/kind";
import { motionIn } from "@/lib/media/motion";
import { playbackUrl } from "@/lib/storage";

/**
 * What goes behind the words, resolved into something a browser can draw.
 *
 * Four kinds, because churches have four answers. A photograph, which is what
 * most of them upload. A loop — the moving backgrounds every other presentation
 * program has, and the reason people ask whether this one is "real" software.
 * A colour, for the ones who tried a photograph, found they couldn't read the
 * words from the back, and want a deep blue and nothing else. And a drawn
 * motion background, which is the loop for a church that hasn't got one and
 * shouldn't have to buy a pack of them to stop the wall looking dead.
 *
 * The colour and motion forms live next door in `colour.ts` and `motion.ts`,
 * because the picker that writes them runs in a browser and this file reaches
 * the storage bucket.
 */
export type Background =
  | { kind: "image"; url: string }
  | { kind: "video"; url: string }
  | { kind: "colour"; css: string }
  | { kind: "motion"; id: string };

/**
 * Turn a stored location into the background itself.
 *
 * Signing a bucket URL costs a round trip, so a colour and a motion background
 * are both answered without one — which is most of the reason a church that
 * only wants a colour should be able to say so rather than uploading a picture
 * of one, and the reason a drawn background costs nothing on a Sunday.
 */
export async function resolveBackground(
  location: string | null | undefined,
): Promise<Background | null> {
  if (!location) return null;

  const css = colourCss(location);
  if (css) return { kind: "colour", css };

  const motion = motionIn(location);
  if (motion) return { kind: "motion", id: motion.id };

  const url = await playbackUrl(location);
  if (!url) return null;

  // The name is all there is to go on; there is no content type stored beside
  // it. That is exactly the case `kindFor` exists for.
  return { kind: kindFor("", location) === "video" ? "video" : "image", url };
}

export { colourCss, colourLocation, coloursIn, isColourBackground } from "@/lib/media/colour";
export {
  MOTION_BACKGROUNDS,
  isMotionBackground,
  motionIn,
  motionLocation,
  type MotionBackground,
} from "@/lib/media/motion";
