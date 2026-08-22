"use client";

import { useState } from "react";
import SlideCanvas from "@/components/services/SlideCanvas";
import { SLIDE_THEMES } from "@/lib/services/themes";
import type { SlidePayload } from "@/lib/songs/types";

/**
 * Choosing how the words look, by looking at them.
 *
 * Every option draws itself with the real slide canvas over a real scrim, at
 * the shape of a screen — the same component the projector uses. A list of
 * names ("Bold", "Quiet") tells somebody nothing about what their church will
 * see on Sunday, and a design picked from a name is a design checked for the
 * first time in front of the room.
 *
 * The swatches are still: forty animating tiles on a settings page is a fan
 * spinning up for no reason, and the motion is not what's being chosen here.
 */

/** Words with a shape — two uneven lines, which is what most slides are. */
const SAMPLE: SlidePayload = {
  id: "sample",
  lines: ["Amazing grace,", "how sweet the sound"],
  atMs: 0,
  endMs: 0,
  label: "Chorus",
};

export default function ThemePicker({
  name,
  defaultValue,
  /**
   * Whether "follow the level above" is offered. The church's own house style
   * has nothing above it, so there it isn't.
   */
  inheritLabel,
  aspect = "16:9",
}: {
  name: string;
  defaultValue?: string | null;
  inheritLabel?: string;
  aspect?: string;
}) {
  const [picked, setPicked] = useState<string>(defaultValue ?? "");
  const [width, height] = aspect.split(":");
  const ratio = `${Number(width) || 16} / ${Number(height) || 9}`;

  const option = (value: string, title: string, note: string, preview: React.ReactNode) => {
    const on = picked === value;
    return (
      <label
        key={value || "inherit"}
        className={`cursor-pointer rounded-xl border p-1.5 transition ${
          on
            ? "border-stone-900 ring-2 ring-stone-900/20 dark:border-stone-100 dark:ring-stone-100/20"
            : "border-stone-200 hover:border-stone-400 dark:border-stone-700 dark:hover:border-stone-500"
        }`}
      >
        <input
          type="radio"
          name={name}
          value={value}
          checked={on}
          onChange={() => setPicked(value)}
          className="sr-only"
        />
        <span
          style={{ aspectRatio: ratio, containerType: "size" }}
          className="relative block w-full overflow-hidden rounded-lg bg-stone-900"
        >
          {preview}
        </span>
        <span className="mt-1 block px-0.5 text-xs font-medium">{title}</span>
        <span className="block px-0.5 text-[0.68rem] leading-tight text-stone-500">{note}</span>
      </label>
    );
  };

  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {inheritLabel
        ? option(
            "",
            "Follow along",
            inheritLabel,
            <span className="absolute inset-0 flex items-center justify-center text-center text-[0.7rem] text-white/45">
              Whatever the
              <br />
              level above uses
            </span>,
          )
        : null}

      {SLIDE_THEMES.map((theme) =>
        option(
          theme.id,
          theme.name,
          theme.note,
          <>
            {/* The scrim the design asks for, over the flat colour standing in
                for a photograph — so a light-scrim design looks light here. */}
            <span
              className="absolute inset-0"
              style={{ background: "linear-gradient(135deg,#4b5563,#1f2937)" }}
            />
            <span
              className="absolute inset-0"
              style={{ backgroundColor: `rgba(0,0,0,${theme.scrim})` }}
            />
            <span className="absolute inset-0">
              <SlideCanvas slide={SAMPLE} theme={theme} still />
            </span>
          </>,
        ),
      )}
    </div>
  );
}
