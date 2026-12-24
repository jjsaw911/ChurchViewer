/**
 * How the words are drawn, as a small set of designs somebody picks by eye.
 *
 * Backgrounds already layer — the church's, then the service's, then the
 * activity's — and a design layers the same way for the same reason: a church
 * sets its house style once, a Christmas service departs from it, and the one
 * slide that carries a reading can depart again. `resolveTheme` walks that
 * chain from the most specific to the least.
 *
 * Every measurement is a percentage of the screen's width (`cqw`), never a
 * pixel, because the projector and the thumbnail beside the plan have to be the
 * same picture at two sizes. A design that only holds together at one of them
 * makes the preview a liar.
 *
 * Fonts are system stacks on purpose. The machine at the projector is often the
 * oldest one in the building and is sometimes off the network by Sunday
 * morning; a design that waits on a web font is a design that shows the room a
 * blank wall while it waits.
 *
 * Pure and database-free, like `tenant.ts` — the presenter, the previews and
 * the picker all read it.
 */

export type SlideMotion = "none" | "fade" | "rise";

export type SlideTheme = {
  id: string;
  /** What the picker calls it. */
  name: string;
  /** One line under the name, so the choice can be made without trying it. */
  note: string;
  font: string;
  /** Line size, as a percentage of the screen's width. */
  sizeCqw: number;
  weight: number;
  lineHeight: number;
  letterSpacing: string;
  upper: boolean;
  colour: string;
  /** Centred on the screen, or sat low so a face behind stays visible. */
  place: "centre" | "lower";
  /** How black the scrim over a photograph is, 0 to 1. */
  scrim: number;
  textShadow: string;
  /** How a line arrives when the slide changes. */
  motion: SlideMotion;
  /** A slow push on the picture behind, so a still doesn't look frozen. */
  drift: boolean;
  labelColour: string;
};

const SANS = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
const SERIF = 'ui-serif, Georgia, Cambria, "Times New Roman", Times, serif';
const CONDENSED =
  '"Arial Narrow", "Helvetica Neue Condensed", "Liberation Sans Narrow", ui-sans-serif, system-ui, sans-serif';

/**
 * `classic` is first and is the default, and it is deliberately the look the
 * projector already had. Adding designs to this app should not silently
 * redesign every service already planned in it.
 */
export const SLIDE_THEMES: SlideTheme[] = [
  {
    id: "classic",
    name: "Classic",
    note: "Centred white text. What the screen has always shown.",
    font: SANS,
    sizeCqw: 4.6,
    weight: 600,
    lineHeight: 1.15,
    letterSpacing: "0",
    upper: false,
    colour: "#ffffff",
    place: "centre",
    scrim: 0.45,
    textShadow: "0 0.2cqw 0.6cqw rgba(0,0,0,0.45)",
    motion: "fade",
    drift: false,
    labelColour: "rgba(255,255,255,0.4)",
  },
  {
    id: "bold",
    name: "Bold",
    note: "Heavy capitals, tight and loud. Reads from the back of a hall.",
    font: CONDENSED,
    sizeCqw: 5.6,
    weight: 800,
    lineHeight: 1.02,
    letterSpacing: "0.01em",
    upper: true,
    colour: "#ffffff",
    place: "centre",
    scrim: 0.58,
    textShadow: "0 0.3cqw 0.9cqw rgba(0,0,0,0.6)",
    motion: "rise",
    drift: true,
    labelColour: "rgba(255,255,255,0.5)",
  },
  {
    id: "quiet",
    name: "Quiet",
    note: "Serif, light, room to breathe. For reflective moments.",
    font: SERIF,
    sizeCqw: 4.0,
    weight: 400,
    lineHeight: 1.45,
    letterSpacing: "0.01em",
    upper: false,
    colour: "#f6f2ea",
    place: "centre",
    scrim: 0.35,
    textShadow: "0 0.2cqw 0.7cqw rgba(0,0,0,0.4)",
    motion: "fade",
    drift: true,
    labelColour: "rgba(246,242,234,0.35)",
  },
  {
    id: "modern",
    name: "Modern",
    note: "Sat low and to the left, so whoever is on camera stays visible.",
    font: SANS,
    sizeCqw: 4.2,
    weight: 500,
    lineHeight: 1.25,
    letterSpacing: "-0.01em",
    upper: false,
    colour: "#ffffff",
    place: "lower",
    scrim: 0.3,
    textShadow: "0 0.25cqw 0.8cqw rgba(0,0,0,0.55)",
    motion: "rise",
    drift: false,
    labelColour: "rgba(255,255,255,0.45)",
  },
  {
    id: "hymn",
    name: "Hymn",
    note: "Smaller serif that fits a long verse without splitting it.",
    font: SERIF,
    sizeCqw: 3.4,
    weight: 500,
    lineHeight: 1.35,
    letterSpacing: "0",
    upper: false,
    colour: "#ffffff",
    place: "centre",
    scrim: 0.5,
    textShadow: "0 0.2cqw 0.6cqw rgba(0,0,0,0.5)",
    motion: "none",
    drift: false,
    labelColour: "rgba(255,255,255,0.4)",
  },
];

export const DEFAULT_THEME_ID = "classic";

const BY_ID = new Map(SLIDE_THEMES.map((theme) => [theme.id, theme]));

/** A stored id back to the design it names, falling back rather than throwing. */
export function themeById(id: string | null | undefined): SlideTheme {
  return (id ? BY_ID.get(id) : undefined) ?? BY_ID.get(DEFAULT_THEME_ID)!;
}

/** True for an id this build knows how to draw. */
export function isThemeId(id: string | null | undefined): boolean {
  return Boolean(id && BY_ID.has(id));
}

/**
 * The design in force, most specific first.
 *
 * Pass the chain in that order — the slide's own, then its activity's, then the
 * song's, the service's, and the church's. Empty levels are skipped, which is
 * what "leave it alone and follow the service" means in the picker. An id from
 * a build that knew a design this one doesn't is skipped too, so a removed
 * design degrades to the level above rather than to nothing.
 */
export function resolveTheme(...chain: (string | null | undefined)[]): SlideTheme {
  for (const id of chain) {
    if (id && BY_ID.has(id)) return BY_ID.get(id)!;
  }
  return themeById(DEFAULT_THEME_ID);
}

/**
 * A slide's own design where it has a usable one, and what it inherits
 * otherwise.
 *
 * Separate from `resolveTheme` because by the time a slide is drawn the rest of
 * the chain has already been settled into one design; falling back to the
 * default here would throw that away and redraw an inherited look as Classic.
 */
export function themeForSlide(
  slideThemeId: string | null | undefined,
  inherited: SlideTheme,
): SlideTheme {
  return isThemeId(slideThemeId) ? themeById(slideThemeId) : inherited;
}

/** What a form should store: a known id, or null for "follow the level above". */
export function pinnedTheme(input: string | null | undefined): string | null {
  return isThemeId(input) ? input! : null;
}
