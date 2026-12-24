/**
 * The two strings the apex host's forms share.
 *
 * Six auth forms had carried a byte-identical `field` constant each, copied
 * rather than imported, and every one of them ended in `focus:outline-none`
 * with nothing but a one-pixel border recolour to replace it. That measures
 * about 2.1:1 against a white field, where WCAG asks 3:1 of a focus
 * indicator — and under Tailwind v4 `outline-none` compiles to
 * `outline-style: none`, so somebody running Windows in High Contrast got no
 * indicator at all. v4 ships `outline-hidden` for the rare case where that is
 * genuinely wanted; this is not that case.
 *
 * Scoped to the marketing host on purpose. The admin has sixteen more copies
 * of that constant and eighty-odd button strings, all with the same fault and
 * several of them worse. They are not this file's business yet — but this is
 * where they should land when somebody does that pass, rather than a
 * seventeenth private copy.
 */

/** Never `focus:outline-none`. In v4 that removes the outline entirely. */
export const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/**
 * The same ring, for anything standing on the wall.
 *
 * `ring` is amber-700 in light mode, which is 3.3:1 on #0e1117 and fails; the
 * wall's own accent is amber-500 and clears it. A dark band needs its own
 * indicator, not the body's.
 */
export const onWallFocusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-on-wall-accent";

/** A text input on a stone ground. Geometry unchanged from the six it replaces. */
export const field =
  `w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-base dark:border-stone-700 dark:bg-stone-900 ${focusRing}`;
