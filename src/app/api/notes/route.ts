import { NextResponse, type NextRequest } from "next/server";
import { makeSermonNotes, NotesUnavailableError } from "@/lib/ai/notes";
import { returnNotesAllowance, takeNotesAllowance } from "@/lib/notes/limit";
import { NOTES_LIMITS, type NotesRequest } from "@/lib/notes/types";

/**
 * Transcript in, sermon notes out — free, and for anyone.
 *
 * No sign-in, because the point is that a visitor in the back row can use it.
 * Nothing is kept: the transcript is read, sent to the model once, and dropped.
 * The notes live in the listener's own browser.
 */
export const maxDuration = 90;

function clientAddress(request: NextRequest): string {
  // nginx sets X-Real-IP to the connecting address; X-Forwarded-For can be
  // written by anyone, so it is only the fallback for running without nginx.
  return (
    request.headers.get("x-real-ip") ??
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "local"
  );
}

const field = (value: unknown) =>
  typeof value === "string" ? value.trim().slice(0, NOTES_LIMITS.maxField) : undefined;

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as Partial<NotesRequest> | null;
  const transcript = typeof body?.transcript === "string" ? body.transcript.trim() : "";

  if (transcript.length < NOTES_LIMITS.minTranscript) {
    return NextResponse.json(
      { error: "There isn't enough of the service yet. Let it listen a little longer." },
      { status: 400 },
    );
  }
  if (transcript.length > NOTES_LIMITS.maxTranscript) {
    return NextResponse.json(
      { error: "That's longer than one service. Trim it to the sermon and try again." },
      { status: 413 },
    );
  }

  const address = clientAddress(request);
  const allowance = takeNotesAllowance(address);
  if (!allowance.ok) return NextResponse.json({ error: allowance.reason }, { status: 429 });

  try {
    const notes = await makeSermonNotes(
      {
        transcript,
        myNotes:
          typeof body?.myNotes === "string" ? body.myNotes.slice(0, NOTES_LIMITS.maxMyNotes) : undefined,
        title: field(body?.title),
        speaker: field(body?.speaker),
        church: field(body?.church),
        date: field(body?.date),
      },
      request.signal,
    );
    return NextResponse.json({ notes });
  } catch (error) {
    returnNotesAllowance(address);
    if (error instanceof NotesUnavailableError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("[notes]", error);
    return NextResponse.json(
      { error: "The notes couldn't be made just now. Your transcript is safe here — try again." },
      { status: 502 },
    );
  }
}
