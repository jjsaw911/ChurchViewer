/**
 * Motion backgrounds: the catalogue, and the stylesheet that draws it.
 *
 * Two things can go wrong here, and neither shows up as an error. An id that
 * isn't in the catalogue must not reach a class name, because the value comes
 * out of a database column that a form wrote — and an id that *is* in the
 * catalogue must have a rule in `globals.css`, or the church picks a
 * background, saves it, and Sunday gets a black wall with no complaint from
 * anything. So one half of this file guards the input and the other reads the
 * stylesheet.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

import {
  MOTION_BACKGROUNDS,
  isMotionBackground,
  motionIn,
  motionLocation,
} from "@/lib/media/motion";

test("a stored motion background comes back as the design it names", () => {
  const found = motionIn(motionLocation("aurora"));
  assert.equal(found?.id, "aurora");
  assert.equal(found?.name, "Aurora");
});

test("anything the catalogue doesn't know is dropped rather than drawn", () => {
  // The id reaches the browser inside a class name, so nothing else may pass.
  assert.equal(motionIn("motion:sunrise"), null);
  assert.equal(motionIn("motion:"), null);
  assert.equal(motionIn("motion:aurora aurora"), null);
  assert.equal(motionIn('motion:aurora" onload="alert(1)'), null);
  assert.equal(motionIn(null), null);
});

test("a file and a colour are not motion backgrounds", () => {
  assert.equal(isMotionBackground("gcs:churches/citychurch/loop.mp4"), false);
  assert.equal(isMotionBackground("https://example.com/loop.mp4"), false);
  assert.equal(isMotionBackground("color:#101820"), false);
  assert.equal(motionIn("gcs:churches/citychurch/loop.mp4"), null);
});

test("every design in the catalogue is drawn by the stylesheet", () => {
  // Run from the repo root, which is where the npm scripts run from.
  const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8");

  for (const design of MOTION_BACKGROUNDS) {
    assert.ok(
      css.includes(`.cv-motion-${design.id} {`),
      `${design.id} is in the catalogue but has no .cv-motion-${design.id} rule`,
    );
    // The base alone is a still. Both layers are what makes it move.
    assert.ok(
      css.includes(`.cv-motion-${design.id}::before`),
      `${design.id} has no moving layer`,
    );
    assert.ok(
      css.includes(`.cv-motion-${design.id}::after`),
      `${design.id} has only one moving layer`,
    );
  }
});

test("ids are unique, so one design cannot shadow another", () => {
  const ids = MOTION_BACKGROUNDS.map((design) => design.id);
  assert.equal(new Set(ids).size, ids.length);
});
