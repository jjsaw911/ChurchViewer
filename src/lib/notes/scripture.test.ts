/**
 * The scripture finder, against the shapes live speech recognition actually
 * writes — and against the sentences that merely look like a reference.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { findScriptureReferences, parseSpokenNumber } from "@/lib/notes/scripture";

const refs = (text: string) => findScriptureReferences(text).map((ref) => ref.reference);

test("spoken numbers become numbers", () => {
  assert.equal(parseSpokenNumber("16"), 16);
  assert.equal(parseSpokenNumber("sixteen"), 16);
  assert.equal(parseSpokenNumber("twenty three"), 23);
  assert.equal(parseSpokenNumber("one hundred and nineteen"), 119);
  assert.equal(parseSpokenNumber("banana"), null);
});

test("the common written and spoken forms all land on one spelling", () => {
  assert.deepEqual(refs("turn with me to John 3:16"), ["John 3:16"]);
  assert.deepEqual(refs("John chapter 3 verse 16 says"), ["John 3:16"]);
  assert.deepEqual(refs("john chapter three verse sixteen"), ["John 3:16"]);
  assert.deepEqual(refs("Romans 8 28 tells us"), ["Romans 8:28"]);
  assert.deepEqual(refs("Psalm 23"), ["Psalm 23"]);
});

test("numbered books take their prefix however it is said", () => {
  assert.deepEqual(refs("first Corinthians 13 verses 4 through 7"), ["1 Corinthians 13:4–7"]);
  assert.deepEqual(refs("1st John 1:9"), ["1 John 1:9"]);
  assert.deepEqual(refs("second Timothy 3:16-17"), ["2 Timothy 3:16–17"]);
  assert.deepEqual(refs("2 Kings 25:1"), ["2 Kings 25:1"]);
});

test("references are listed once, in the order first said", () => {
  assert.deepEqual(
    refs("Romans 12:2 ... and again Romans 12:2 ... back in Genesis 1:1"),
    ["Romans 12:2", "Genesis 1:1"],
  );
});

test("a bare chapter gives way to a verse in the same chapter", () => {
  assert.deepEqual(refs("open to Ephesians 2, look at Ephesians 2:8"), ["Ephesians 2:8"]);
});

test("names and everyday words are not scripture", () => {
  assert.deepEqual(refs("Mark 2 people down for the potluck"), []);
  assert.deepEqual(refs("James 4 kids came to camp"), []);
  assert.deepEqual(refs("the numbers 3 and 4"), []);
  // …but they are once a verse or the word "chapter" says so.
  assert.deepEqual(refs("Mark chapter 2"), ["Mark 2"]);
  assert.deepEqual(refs("James 4:8"), ["James 4:8"]);
});

test("chapters a book doesn't have are refused", () => {
  assert.deepEqual(refs("Jude 3"), []);
  assert.deepEqual(refs("Romans 40:1"), []);
  assert.deepEqual(refs("2 Peter 4:1"), []);
  assert.deepEqual(refs("1 Romans 3:23"), []);
});

test("a run of spoken numbers splits into chapter and verse", () => {
  assert.deepEqual(refs("john three sixteen"), ["John 3:16"]);
  assert.deepEqual(refs("psalm one hundred and nineteen verse one hundred and five"), ["Psalm 119:105"]);
  assert.deepEqual(refs("Romans twelve two"), ["Romans 12:2"]);
});
