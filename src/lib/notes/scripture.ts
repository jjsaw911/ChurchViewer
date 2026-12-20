/**
 * Finds Bible references in a sermon transcript.
 *
 * Pure and database-free on purpose: the note taker runs it in the browser on
 * every few words of live transcript, so a congregation member sees "John 3:16"
 * appear the moment the preacher says it, with no server call and no AI. The
 * server runs the same function to hand the model a list it can check itself
 * against.
 *
 * Speech recognition writes references every way people say them — "John 3:16",
 * "John 3 16", "John chapter 3 verse 16", "first Corinthians thirteen verses
 * four through seven" — so the work here is mostly normalising those into one
 * spelling and refusing the things that only look like a reference.
 */

type Book = {
  name: string;
  chapters: number;
  /** Lower-case spellings after the number prefix ("corinthians", "cor"). */
  aliases: string[];
  /**
   * Also an everyday word or a first name ("Mark", "Acts", "Job", "Numbers").
   * For these a bare "Mark 2" is not enough — it needs a verse or the word
   * "chapter" — or "Mark 2 people" would land in someone's notes as scripture.
   */
  ambiguous?: boolean;
  /** Books that come as 1, 2 (and 3) — Samuel, Kings, John's letters. */
  numbered?: boolean;
};

const BOOKS: Book[] = [
  { name: "Genesis", chapters: 50, aliases: ["genesis", "gen"] },
  { name: "Exodus", chapters: 40, aliases: ["exodus", "exod", "ex"] },
  { name: "Leviticus", chapters: 27, aliases: ["leviticus", "lev"] },
  { name: "Numbers", chapters: 36, aliases: ["numbers", "num"], ambiguous: true },
  { name: "Deuteronomy", chapters: 34, aliases: ["deuteronomy", "deut"] },
  { name: "Joshua", chapters: 24, aliases: ["joshua", "josh"], ambiguous: true },
  { name: "Judges", chapters: 21, aliases: ["judges", "judg"], ambiguous: true },
  { name: "Ruth", chapters: 4, aliases: ["ruth"], ambiguous: true },
  { name: "Samuel", chapters: 31, aliases: ["samuel", "sam"], numbered: true },
  { name: "Kings", chapters: 25, aliases: ["kings"], numbered: true },
  { name: "Chronicles", chapters: 36, aliases: ["chronicles", "chron"], numbered: true },
  { name: "Ezra", chapters: 10, aliases: ["ezra"] },
  { name: "Nehemiah", chapters: 13, aliases: ["nehemiah", "neh"] },
  { name: "Esther", chapters: 10, aliases: ["esther"], ambiguous: true },
  { name: "Job", chapters: 42, aliases: ["job"], ambiguous: true },
  { name: "Psalm", chapters: 150, aliases: ["psalms", "psalm", "ps"] },
  { name: "Proverbs", chapters: 31, aliases: ["proverbs", "prov"] },
  { name: "Ecclesiastes", chapters: 12, aliases: ["ecclesiastes", "eccl"] },
  { name: "Song of Solomon", chapters: 8, aliases: ["song of solomon", "song of songs"] },
  { name: "Isaiah", chapters: 66, aliases: ["isaiah", "isa"] },
  { name: "Jeremiah", chapters: 52, aliases: ["jeremiah", "jer"] },
  { name: "Lamentations", chapters: 5, aliases: ["lamentations", "lam"] },
  { name: "Ezekiel", chapters: 48, aliases: ["ezekiel", "ezek"] },
  { name: "Daniel", chapters: 12, aliases: ["daniel", "dan"], ambiguous: true },
  { name: "Hosea", chapters: 14, aliases: ["hosea"] },
  { name: "Joel", chapters: 3, aliases: ["joel"], ambiguous: true },
  { name: "Amos", chapters: 9, aliases: ["amos"], ambiguous: true },
  { name: "Obadiah", chapters: 1, aliases: ["obadiah"] },
  { name: "Jonah", chapters: 4, aliases: ["jonah"], ambiguous: true },
  { name: "Micah", chapters: 7, aliases: ["micah"], ambiguous: true },
  { name: "Nahum", chapters: 3, aliases: ["nahum"] },
  { name: "Habakkuk", chapters: 3, aliases: ["habakkuk"] },
  { name: "Zephaniah", chapters: 3, aliases: ["zephaniah"] },
  { name: "Haggai", chapters: 2, aliases: ["haggai"] },
  { name: "Zechariah", chapters: 14, aliases: ["zechariah", "zech"] },
  { name: "Malachi", chapters: 4, aliases: ["malachi", "mal"] },
  { name: "Matthew", chapters: 28, aliases: ["matthew", "matt"], ambiguous: true },
  { name: "Mark", chapters: 16, aliases: ["mark"], ambiguous: true },
  { name: "Luke", chapters: 24, aliases: ["luke"], ambiguous: true },
  // "John" alone is the gospel; "1 John" is the letter — the prefix decides.
  { name: "John", chapters: 21, aliases: ["john"], ambiguous: true, numbered: true },
  { name: "Acts", chapters: 28, aliases: ["acts"], ambiguous: true },
  { name: "Romans", chapters: 16, aliases: ["romans", "rom"] },
  { name: "Corinthians", chapters: 16, aliases: ["corinthians", "cor"], numbered: true },
  { name: "Galatians", chapters: 6, aliases: ["galatians", "gal"] },
  { name: "Ephesians", chapters: 6, aliases: ["ephesians", "eph"] },
  { name: "Philippians", chapters: 4, aliases: ["philippians", "phil"] },
  { name: "Colossians", chapters: 4, aliases: ["colossians", "col"] },
  { name: "Thessalonians", chapters: 5, aliases: ["thessalonians", "thess"], numbered: true },
  { name: "Timothy", chapters: 6, aliases: ["timothy", "tim"], numbered: true },
  { name: "Titus", chapters: 3, aliases: ["titus"], ambiguous: true },
  { name: "Philemon", chapters: 1, aliases: ["philemon"] },
  { name: "Hebrews", chapters: 13, aliases: ["hebrews", "heb"] },
  { name: "James", chapters: 5, aliases: ["james"], ambiguous: true },
  { name: "Peter", chapters: 5, aliases: ["peter", "pet"], ambiguous: true, numbered: true },
  { name: "Jude", chapters: 1, aliases: ["jude"], ambiguous: true },
  { name: "Revelation", chapters: 22, aliases: ["revelation", "revelations", "rev"] },
];

/** Chapter counts where a numbered book's halves differ (2 Kings has 25, 1 Kings 22…). */
const NUMBERED_CHAPTERS: Record<string, number[]> = {
  Samuel: [31, 24],
  Kings: [22, 25],
  Chronicles: [29, 36],
  John: [5, 1, 1],
  Corinthians: [16, 13],
  Thessalonians: [5, 3],
  Timothy: [6, 4],
  Peter: [5, 3],
};

const SMALL: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8,
  nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15,
  sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
};
const TENS: Record<string, number> = {
  twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
};

const ONES = "one|two|three|four|five|six|seven|eight|nine";
const TEENS = "ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen";
const TENS_ALT = "twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety";
/**
 * A number as digits, or spoken the way a number is actually built — "one
 * hundred and nineteen", "twenty three", "sixteen". Built, not just any run of
 * number words, so "John three sixteen" stays chapter 3 and verse 16 rather
 * than becoming chapter nineteen.
 */
const SPOKEN = `(?:(?:one|a)\\s+hundred(?:\\s+and)?(?:\\s+|$))?(?:(?:${TENS_ALT})(?:[\\s-]+(?:${ONES}))?|${TEENS}|${ONES})`;
const NUM = `(?:\\d{1,3}\\b|(?:${SPOKEN})\\b|(?:one|a)\\s+hundred\\b)`;

/** "one hundred and nineteen" → 119. Digits pass straight through. */
export function parseSpokenNumber(raw: string): number | null {
  const text = raw.trim().toLowerCase();
  if (/^\d+$/.test(text)) return Number(text);
  const words = text.split(/[\s-]+/).filter((word) => word && word !== "and");
  if (words.length === 0) return null;
  let total = 0;
  let current = 0;
  for (const word of words) {
    if (word === "a") current += 1;
    else if (word in SMALL) current += SMALL[word];
    else if (word in TENS) current += TENS[word];
    else if (word === "hundred") current = (current || 1) * 100;
    else return null;
  }
  total += current;
  return total;
}

const PREFIX = "(?:(1|2|3|i{1,3}|first|second|third|1st|2nd|3rd)\\s+)";
const PREFIX_VALUE: Record<string, number> = {
  "1": 1, i: 1, first: 1, "1st": 1,
  "2": 2, ii: 2, second: 2, "2nd": 2,
  "3": 3, iii: 3, third: 3, "3rd": 3,
};

const ALIASES = BOOKS.flatMap((book) => book.aliases.map((alias) => ({ alias, book })))
  // Longest first, so "song of songs" wins over anything shorter it contains.
  .sort((a, b) => b.alias.length - a.alias.length);

const BOOK_ALT = ALIASES.map(({ alias }) => alias.replace(/ /g, "\\s+")).join("|");

/**
 * book, then chapter, then optionally a verse and a range end.
 *
 *   John 3:16 · John 3 16 · John chapter 3 verse 16 · John 3, verses 16 to 18
 *   1 Cor 13:4-7 · first Corinthians thirteen verses four through seven
 */
const REFERENCE = new RegExp(
  `\\b${PREFIX}?(${BOOK_ALT})\\.?\\s+(chapter\\s+)?(${NUM})` +
    `(?:\\s*(?::|\\.|,?\\s+(?:verses?|vs?\\.?)\\s+|\\s+)(${NUM}))?` +
    `(?:\\s*(?:-|–|—|\\bthrough\\b|\\bthru\\b|\\bto\\b)\\s*(${NUM}))?`,
  "gi",
);

export type ScriptureRef = {
  /** The reference spelled one way: "1 Corinthians 13:4–7". */
  reference: string;
  book: string;
  chapter: number;
  verse?: number;
  verseEnd?: number;
  /** Where it first appears in the text, for ordering. */
  index: number;
};

function chaptersFor(book: Book, prefix: number | null): number {
  const counts = NUMBERED_CHAPTERS[book.name];
  if (prefix && counts) return counts[prefix - 1] ?? 0;
  return book.chapters;
}

/**
 * Every distinct reference in `text`, in the order first said. The same verse
 * read three times is one entry.
 */
export function findScriptureReferences(text: string): ScriptureRef[] {
  const found = new Map<string, ScriptureRef>();

  for (const match of text.matchAll(REFERENCE)) {
    const [, rawPrefix, rawBook, chapterWord, rawChapter, rawVerse, rawEnd] = match;
    const alias = rawBook.toLowerCase().replace(/\s+/g, " ");
    const book = ALIASES.find((entry) => entry.alias === alias)?.book;
    if (!book) continue;

    const prefix = rawPrefix ? PREFIX_VALUE[rawPrefix.toLowerCase()] ?? null : null;
    // "1 Romans" is not a book; "John" with no number is the gospel.
    if (prefix && !book.numbered) continue;
    if (!prefix && book.numbered && book.name !== "John") continue;

    const chapter = parseSpokenNumber(rawChapter);
    if (chapter === null || chapter < 1 || chapter > chaptersFor(book, prefix)) continue;

    let verse = rawVerse ? parseSpokenNumber(rawVerse) : null;
    let verseEnd = rawEnd ? parseSpokenNumber(rawEnd) : null;
    if (verse !== null && (verse < 1 || verse > 176)) verse = null;
    if (verseEnd !== null && (verse === null || verseEnd <= verse || verseEnd > 176)) verseEnd = null;

    // "Mark 2" in the middle of a sentence is usually not scripture.
    if (book.ambiguous && !prefix && verse === null && !chapterWord) continue;

    const name =
      (prefix ? `${prefix} ` : "") +
      book.name;
    const reference =
      `${name} ${chapter}` +
      (verse !== null ? `:${verse}` : "") +
      (verseEnd !== null ? `–${verseEnd}` : "");

    if (!found.has(reference)) {
      found.set(reference, {
        reference,
        book: name,
        chapter,
        ...(verse !== null ? { verse } : {}),
        ...(verseEnd !== null ? { verseEnd } : {}),
        index: match.index ?? 0,
      });
    }
  }

  // A bare chapter is redundant once a verse in it has been named too.
  const all = [...found.values()];
  return all
    .filter(
      (ref) =>
        ref.verse !== undefined ||
        !all.some((other) => other !== ref && other.book === ref.book && other.chapter === ref.chapter && other.verse !== undefined),
    )
    .sort((a, b) => a.index - b.index);
}
