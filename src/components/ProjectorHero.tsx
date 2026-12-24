"use client";

import { useEffect, useState } from "react";
import BackgroundLayer from "@/components/services/BackgroundLayer";
import SlideCanvas from "@/components/services/SlideCanvas";
import { SLIDE_THEMES, themeById } from "@/lib/services/themes";
// From `motion.ts` and not `background.ts`, which re-exports this and would
// pull the storage client toward a browser bundle to do it.
import { MOTION_BACKGROUNDS } from "@/lib/media/motion";
import type { SlidePayload } from "@/lib/songs/types";

/**
 * The landing page's proof: a working projector, not a picture of one.
 *
 * This is the same `BackgroundLayer` and the same `SlideCanvas` the room sees
 * on a Sunday, imported unchanged and given three slides. Nothing here is a
 * mock-up or a screenshot, so it cannot drift away from the product the way a
 * captured image does — if the wall changes, this changes with it. If either
 * component ever needs a new prop to make this work, this is what is wrong,
 * not the component.
 *
 * The slides advance rather than the background, and that is the whole trick.
 * The motion backgrounds are briefed to be slow enough to ignore — thirty to
 * fifty seconds a cycle — which is right on a wall behind a hymn and useless
 * as evidence to somebody who looks at a page for eight seconds. A slide
 * changing is what a projector visibly does.
 */
const DEMO: SlidePayload[] = [
  { id: "d1", label: "Welcome", lines: ["Good morning,", "and welcome"], atMs: 0, endMs: 0 },
  {
    id: "d2",
    label: "Reading",
    lines: ["The Lord is my shepherd;", "I shall not want."],
    atMs: 0,
    endMs: 0,
  },
  { id: "d3", label: "Notices", lines: ["Coffee afterwards,", "in the hall"], atMs: 0, endMs: 0 },
];

const EVERY_MS = 5200;

/** Three of each, so this is a demonstration and not a catalogue. */
const DESIGNS = ["classic", "quiet", "bold"];
const BACKDROPS = ["rays", "aurora", "embers"];

const chip = (on: boolean) =>
  `rounded-full px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-on-wall-accent ${
    on
      ? "border border-on-wall-accent bg-white/5 text-on-wall"
      : "border border-wall-edge text-on-wall-muted hover:border-on-wall-muted"
  }`;

export default function ProjectorHero() {
  const [at, setAt] = useState(0);
  // Georgia at 400 and the wash that reads as a stage light: the two that
  // survive being the largest thing on a high-resolution page.
  const [design, setDesign] = useState("quiet");
  const [backdrop, setBackdrop] = useState("rays");

  useEffect(() => {
    // A visitor who has asked for less motion gets a still projector. The
    // stylesheet can stop the arrival animation but not a state change, so
    // this has to be asked in JavaScript.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const timer = setInterval(() => {
      // Nothing to prove to a tab nobody is looking at.
      if (document.visibilityState !== "visible") return;
      setAt((current) => (current + 1) % DEMO.length);
    }, EVERY_MS);

    return () => clearInterval(timer);
  }, []);

  const designs = SLIDE_THEMES.filter((theme) => DESIGNS.includes(theme.id));
  const backdrops = MOTION_BACKGROUNDS.filter((option) => BACKDROPS.includes(option.id));

  return (
    <div className="space-y-4">
      {/*
        Inset and bordered rather than flush: two near-blacks meeting edge to
        edge read as a seam in the page, where a bordered box reads as a screen
        in a room.
      */}
      <div className="cv-stage relative aspect-video w-full overflow-hidden rounded-xl border border-wall-edge">
        <BackgroundLayer background={{ kind: "motion", id: backdrop }} />
        <div className="absolute inset-0">
          <SlideCanvas slide={DEMO[at]} theme={themeById(design)} />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-on-wall-muted">Design</span>
        {designs.map((theme) => (
          <button
            key={theme.id}
            type="button"
            title={theme.note}
            aria-pressed={design === theme.id}
            onClick={() => setDesign(theme.id)}
            className={chip(design === theme.id)}
          >
            {theme.name}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-on-wall-muted">Background</span>
        {backdrops.map((option) => (
          <button
            key={option.id}
            type="button"
            title={option.note}
            aria-pressed={backdrop === option.id}
            onClick={() => setBackdrop(option.id)}
            className={chip(backdrop === option.id)}
          >
            {option.name}
          </button>
        ))}
      </div>

      <p className="text-sm text-on-wall-muted">
        Five designs and six moving backgrounds ship with every church — drawn rather than
        downloaded, so there is nothing to buy and nothing to fetch on a Sunday.
      </p>
    </div>
  );
}
