import { openAiKey } from "@/lib/ai/openai";
import { findScriptureReferences } from "@/lib/notes/scripture";
import type { NotesRequest, SermonNotes } from "@/lib/notes/types";

const API_BASE = process.env.OPENAI_BASE_URL ?? "https://api.openai.com/v1";

/**
 * The small model, on purpose. Turning a transcript into an outline is reading
 * comprehension, not reasoning, and at about a fifth of a cent a sermon the
 * feature can stay free for anyone who walks through a church door.
 */
const NOTES_MODEL = process.env.OPENAI_NOTES_MODEL ?? "gpt-4o-mini";

const SYSTEM = [
  "You turn a transcript of a church service into sermon notes for someone who sat in the pew.",
  "The transcript came from live speech recognition, so expect mis-heard words, no punctuation,",
  "and stretches that are announcements, songs or prayer rather than the sermon. Find the sermon",
  "and write notes on it.",
  "",
  "Rules:",
  "- Say only what the preacher said. Never add theology, stories or applications of your own.",
  "- Scriptures: list only passages the preacher named. A list of references found by a program",
  "  is supplied; use it to correct mis-heard ones, but drop any that were clearly not part of",
  "  the message. Never quote verse text, and never invent a reference.",
  "- quotes: up to 4 memorable lines, copied from the transcript with only punctuation fixed.",
  "- points: the sermon's main movements in order, usually 2 to 5. A heading of a few words",
  "  and one to three sentences of what was said.",
  "- takeaways: 2 to 4 things the preacher asked people to do or believe, in plain words.",
  "- questions: 3 short questions for personal reflection or a small group, drawn from the sermon.",
  "- Plain, warm language. No markdown inside the strings.",
  "- If the transcript holds no real sermon, say so in bigIdea and leave the lists short.",
].join("\n");

const SCHEMA = {
  name: "sermon_notes",
  strict: true,
  schema: {
    type: "object",
    additionalProperties: false,
    required: ["title", "bigIdea", "points", "scriptures", "quotes", "takeaways", "questions"],
    properties: {
      title: { type: "string" },
      bigIdea: { type: "string" },
      points: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["heading", "detail", "scriptures"],
          properties: {
            heading: { type: "string" },
            detail: { type: "string" },
            scriptures: { type: "array", items: { type: "string" } },
          },
        },
      },
      scriptures: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["reference", "context"],
          properties: { reference: { type: "string" }, context: { type: "string" } },
        },
      },
      quotes: { type: "array", items: { type: "string" } },
      takeaways: { type: "array", items: { type: "string" } },
      questions: { type: "array", items: { type: "string" } },
    },
  },
} as const;

export class NotesUnavailableError extends Error {}

/** One call, one answer. No transcript is stored anywhere along the way. */
export async function makeSermonNotes(
  input: NotesRequest,
  signal?: AbortSignal,
): Promise<SermonNotes> {
  const key = await openAiKey();
  if (!key) throw new NotesUnavailableError("Sermon notes aren't switched on for this server yet.");

  const found = findScriptureReferences(input.transcript).map((ref) => ref.reference);
  const context = {
    title: input.title || null,
    speaker: input.speaker || null,
    church: input.church || null,
    date: input.date || null,
    scripturesFoundByProgram: found,
    listenersOwnNotes: input.myNotes || null,
  };

  const response = await fetch(`${API_BASE}/chat/completions`, {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    signal,
    body: JSON.stringify({
      model: NOTES_MODEL,
      temperature: 0.2,
      max_tokens: 2500,
      response_format: { type: "json_schema", json_schema: SCHEMA },
      messages: [
        { role: "system", content: SYSTEM },
        {
          role: "user",
          content:
            `Details (any may be missing): ${JSON.stringify(context)}\n\n` +
            `If the listener gave a title, use it. Otherwise write a short one.\n\n` +
            `Transcript:\n${input.transcript}`,
        },
      ],
    }),
  });

  if (!response.ok) {
    let reason = response.statusText;
    try {
      reason = ((await response.json()) as { error?: { message?: string } }).error?.message ?? reason;
    } catch {}
    throw new Error(`Notes request failed (${response.status}): ${reason}`);
  }

  const data = (await response.json()) as { choices?: { message?: { content?: string } }[] };
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error("The notes came back empty.");
  return clean(JSON.parse(content) as SermonNotes);
}

/** Trim the model's lists to what fits on a phone, and drop blanks. */
function clean(notes: SermonNotes): SermonNotes {
  const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
  const list = (values: unknown, max: number) =>
    (Array.isArray(values) ? values : []).map(text).filter(Boolean).slice(0, max);

  return {
    title: text(notes.title) || "Sermon notes",
    bigIdea: text(notes.bigIdea),
    points: (Array.isArray(notes.points) ? notes.points : [])
      .map((point) => ({
        heading: text(point?.heading),
        detail: text(point?.detail),
        scriptures: list(point?.scriptures, 6),
      }))
      .filter((point) => point.heading || point.detail)
      .slice(0, 8),
    scriptures: (Array.isArray(notes.scriptures) ? notes.scriptures : [])
      .map((entry) => ({ reference: text(entry?.reference), context: text(entry?.context) }))
      .filter((entry) => entry.reference)
      .slice(0, 20),
    quotes: list(notes.quotes, 4),
    takeaways: list(notes.takeaways, 6),
    questions: list(notes.questions, 5),
  };
}
