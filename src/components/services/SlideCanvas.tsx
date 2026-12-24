"use client";

import type { SlidePayload } from "@/lib/songs/types";
import { themeById, type SlideTheme } from "@/lib/services/themes";

/**
 * The words on a slide, at the same size relative to the screen wherever they
 * are drawn.
 *
 * Every measurement here is a percentage of the box it sits in — `cqw` is one
 * hundredth of the container's width — so the projector and the little preview
 * beside the plan are the same picture at two sizes. That matters for one
 * reason: a line that wraps on the wall has to wrap in the preview, or the
 * preview is worse than useless. It says "that fits" on Thursday and the room
 * reads two thirds of a sentence on Sunday.
 *
 * The container itself declares `container-type: size`, which is what these
 * units are measured against.
 *
 * How it's drawn comes from the design in force — see `themes.ts`. The design
 * is resolved by the caller, because the chain it comes down (slide, activity,
 * service, church) is the caller's business, not this file's.
 */
export default function SlideCanvas({
  slide,
  theme = themeById(null),
  /** Previews are small and there may be forty of them on one page. */
  still = false,
}: {
  slide: SlidePayload;
  theme?: SlideTheme;
  still?: boolean;
}) {
  const moving = !still && theme.motion !== "none";

  return (
    <div
      // Keyed on the slide so a change replays the arrival rather than swapping
      // the words underneath an animation that has already finished.
      key={slide.id}
      className={`flex h-full w-full flex-col text-center ${
        theme.place === "lower"
          ? "items-start justify-end text-left"
          : "items-center justify-center"
      }`}
      style={{
        gap: "3cqh",
        paddingInline: "6cqw",
        paddingBlockEnd: theme.place === "lower" ? "8cqh" : undefined,
        fontFamily: theme.font,
      }}
    >
      {slide.label ? (
        <p
          className="font-semibold uppercase"
          style={{
            fontSize: "1.5cqw",
            letterSpacing: "0.3em",
            color: theme.labelColour,
          }}
        >
          {slide.label}
        </p>
      ) : null}

      {slide.lines.map((line, index) => (
        <p
          key={index}
          className="text-balance"
          style={{
            fontSize: `${theme.sizeCqw}cqw`,
            lineHeight: theme.lineHeight,
            fontWeight: theme.weight,
            letterSpacing: theme.letterSpacing,
            color: theme.colour,
            textShadow: theme.textShadow,
            textTransform: theme.upper ? "uppercase" : undefined,
            // Lines arrive one after another rather than all at once, which is
            // what makes a slide change read as a change and not a flicker.
            // Capped so a long verse never leaves the room waiting on the words
            // it is already meant to be singing.
            ...(moving
              ? {
                  animation: `${
                    theme.motion === "rise" ? "cv-slide-rise" : "cv-slide-fade"
                  } 420ms both`,
                  animationDelay: `${Math.min(index * 70, 420)}ms`,
                }
              : null),
          }}
        >
          {line}
        </p>
      ))}
    </div>
  );
}
