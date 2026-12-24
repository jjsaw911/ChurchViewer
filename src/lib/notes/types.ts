/**
 * The shape of a finished set of sermon notes. Shared by the API route that
 * makes them and the browser page that shows and keeps them, so it carries no
 * imports at all.
 */
export type SermonPoint = {
  heading: string;
  detail: string;
  scriptures: string[];
};

export type SermonNotes = {
  title: string;
  /** The one sentence the sermon was about. */
  bigIdea: string;
  points: SermonPoint[];
  scriptures: { reference: string; context: string }[];
  /** Lines the preacher actually said, word for word from the transcript. */
  quotes: string[];
  takeaways: string[];
  /** For a small group or the week ahead — marked in the page as generated. */
  questions: string[];
};

export type NotesRequest = {
  transcript: string;
  myNotes?: string;
  title?: string;
  speaker?: string;
  church?: string;
  date?: string;
};

/** Limits the browser checks before sending and the server enforces after. */
export const NOTES_LIMITS = {
  /** About a minute of speech. Less than this is not a sermon yet. */
  minTranscript: 400,
  /** About two hours of speech — a long service with room to spare. */
  maxTranscript: 120_000,
  maxMyNotes: 10_000,
  maxField: 120,
} as const;
