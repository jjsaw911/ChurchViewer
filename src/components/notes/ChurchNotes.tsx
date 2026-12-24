"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { findScriptureReferences } from "@/lib/notes/scripture";
import { NOTES_LIMITS, type SermonNotes } from "@/lib/notes/types";
import NotesView, { type SavedNotes, formatDate, notesAsText } from "@/components/notes/NotesView";

/**
 * The note taker: listens to the service, writes it down as it goes, and turns
 * it into sermon notes at the end.
 *
 * The listening is the browser's own speech recognition — the same thing the
 * microphone key on a phone's keyboard uses — so it costs nothing per minute
 * and no recording is ever uploaded here. Only the words go to the server, once,
 * when the listener asks for notes, and the server keeps none of it.
 *
 * Everything the listener has is kept in this browser as they go: the draft
 * survives a refresh or a dead battery, and finished notes stay in a list on
 * the same page. No account, because the visitor in the back row is exactly
 * who this is for.
 */

type Phase = "idle" | "listening" | "paused";

type Details = { title: string; speaker: string; church: string; date: string };

type Draft = {
  transcript: string;
  myNotes: string;
  details: Details;
  /** Milliseconds of listening, so the clock survives a pause or a refresh. */
  listenedMs: number;
};

const DRAFT_KEY = "cv-notes-draft";
const HISTORY_KEY = "cv-notes-history";
const HISTORY_MAX = 50;

/* The Web Speech API is not in TypeScript's DOM types yet; this is the part used. */
type RecognitionResult = { isFinal: boolean; 0: { transcript: string } };
type RecognitionEvent = { resultIndex: number; results: ArrayLike<RecognitionResult> };
type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
};
type RecognitionCtor = new () => Recognition;

function recognitionCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function today(): string {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function clock(ms: number): string {
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`;
}

const input =
  "w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-base dark:border-stone-700 dark:bg-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
const primary =
  "rounded-lg bg-amber-700 px-5 py-3 font-semibold text-white hover:bg-amber-800 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
const secondary =
  "rounded-lg border border-stone-300 px-4 py-2.5 font-medium hover:bg-stone-100 disabled:opacity-50 dark:border-stone-700 dark:hover:bg-stone-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

export default function ChurchNotes({ church = "" }: { church?: string }) {
  const emptyDraft = useMemo<Draft>(
    () => ({ transcript: "", myNotes: "", details: { title: "", speaker: "", church, date: today() }, listenedMs: 0 }),
    [church],
  );

  const [ready, setReady] = useState(false);
  const [supported, setSupported] = useState(true);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [interim, setInterim] = useState("");
  const [phase, setPhase] = useState<Phase>("idle");
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState<SavedNotes[]>([]);
  const [open, setOpen] = useState<SavedNotes | null>(null);
  const [now, setNow] = useState(() => Date.now());
  /** When the current stretch of listening began — state, because the clock renders it. */
  const [since, setSince] = useState<number | null>(null);

  const recognition = useRef<Recognition | null>(null);
  const wanted = useRef(false);
  const startedAt = useRef<number | null>(null);
  const wakeLock = useRef<{ release(): Promise<void> } | null>(null);
  const transcriptBox = useRef<HTMLTextAreaElement | null>(null);

  // Load what this browser already has. After mount, so the server render and
  // the first client render agree.
  useEffect(() => {
    const saved = readJson<Draft | null>(DRAFT_KEY, null);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reading localStorage has to wait for the browser
    if (saved) setDraft({ ...emptyDraft, ...saved, details: { ...emptyDraft.details, ...saved.details } });
    setHistory(readJson<SavedNotes[]>(HISTORY_KEY, []));
    setSupported(Boolean(recognitionCtor()));
    setReady(true);
  }, [emptyDraft]);

  useEffect(() => {
    if (ready) localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  }, [draft, ready]);

  // The clock only needs to move while listening.
  useEffect(() => {
    if (phase !== "listening") return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [phase]);

  // Keep the newest words in view as they arrive.
  useEffect(() => {
    const box = transcriptBox.current;
    if (box && phase === "listening") box.scrollTop = box.scrollHeight;
  }, [draft.transcript, interim, phase]);

  const holdScreenOn = useCallback(async () => {
    try {
      const nav = navigator as unknown as { wakeLock?: { request(type: "screen"): Promise<{ release(): Promise<void> }> } };
      wakeLock.current = (await nav.wakeLock?.request("screen")) ?? null;
    } catch {
      wakeLock.current = null;
    }
  }, []);

  const releaseScreen = useCallback(() => {
    void wakeLock.current?.release().catch(() => {});
    wakeLock.current = null;
  }, []);

  const bankTime = useCallback(() => {
    if (startedAt.current !== null) {
      const elapsed = Date.now() - startedAt.current;
      startedAt.current = null;
      setSince(null);
      setDraft((current) => ({ ...current, listenedMs: current.listenedMs + elapsed }));
    }
  }, []);

  const startRecognition = useCallback(() => {
    const Ctor = recognitionCtor();
    if (!Ctor) return;
    const rec = new Ctor();
    rec.lang = navigator.language || "en-US";
    rec.continuous = true;
    rec.interimResults = true;

    rec.onresult = (event) => {
      let finals = "";
      let pending = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) finals += result[0].transcript;
        else pending += result[0].transcript;
      }
      if (finals.trim()) {
        setDraft((current) => ({
          ...current,
          transcript: `${current.transcript}${current.transcript && !/\s$/.test(current.transcript) ? " " : ""}${finals.trim()}`,
        }));
      }
      setInterim(pending.trim());
    };

    rec.onerror = (event) => {
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        wanted.current = false;
        setProblem("The microphone is blocked. Allow it for this site in your browser's settings, then press Start again.");
      } else if (event.error === "audio-capture") {
        wanted.current = false;
        setProblem("No microphone was found on this device.");
      }
      // "no-speech" and "network" blips are normal in a long service; onend restarts.
    };

    // Browsers stop listening after a pause or a minute or so. While the
    // listener still wants it on, start again — this is what lets one press
    // last a whole service.
    rec.onend = () => {
      setInterim("");
      if (wanted.current) {
        // The same recogniser can be started again once it has ended.
        setTimeout(() => {
          if (!wanted.current) return;
          try {
            rec.start();
          } catch {
            // Started again already by something else; harmless.
          }
        }, 250);
      } else {
        bankTime();
        setPhase((current) => (current === "listening" ? "paused" : current));
        releaseScreen();
      }
    };

    recognition.current = rec;
    try {
      rec.start();
    } catch {
      // Already started; harmless.
    }
  }, [bankTime, releaseScreen]);

  const start = useCallback(() => {
    setProblem(null);
    setOpen(null);
    wanted.current = true;
    const startedNow = Date.now();
    startedAt.current = startedNow;
    setSince(startedNow);
    setNow(startedNow);
    setPhase("listening");
    void holdScreenOn();
    startRecognition();
  }, [holdScreenOn, startRecognition]);

  const pause = useCallback(() => {
    wanted.current = false;
    recognition.current?.stop();
    bankTime();
    setPhase("paused");
    releaseScreen();
  }, [bankTime, releaseScreen]);

  // The wake lock is dropped whenever the page is hidden; take it back.
  useEffect(() => {
    const back = () => {
      if (document.visibilityState === "visible" && wanted.current) void holdScreenOn();
    };
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, [holdScreenOn]);

  useEffect(
    () => () => {
      wanted.current = false;
      recognition.current?.abort();
    },
    [],
  );

  const listened = draft.listenedMs + (phase === "listening" && since ? Math.max(0, now - since) : 0);
  const words = draft.transcript.trim() ? draft.transcript.trim().split(/\s+/).length : 0;
  const scriptures = useMemo(
    () => findScriptureReferences(`${draft.transcript} ${interim} ${draft.myNotes}`),
    [draft.transcript, interim, draft.myNotes],
  );
  const enough = draft.transcript.trim().length >= NOTES_LIMITS.minTranscript;

  const setDetail = (key: keyof Details, value: string) =>
    setDraft((current) => ({ ...current, details: { ...current.details, [key]: value } }));

  const keep = (entry: SavedNotes) => {
    const next = [entry, ...history.filter((item) => item.id !== entry.id)].slice(0, HISTORY_MAX);
    setHistory(next);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  };

  const forget = (id: string) => {
    const next = history.filter((item) => item.id !== id);
    setHistory(next);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
    if (open?.id === id) setOpen(null);
  };

  const makeNotes = async () => {
    if (phase === "listening") pause();
    setBusy(true);
    setProblem(null);
    try {
      const response = await fetch("/api/notes", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ transcript: draft.transcript, myNotes: draft.myNotes, ...draft.details }),
      });
      const body = (await response.json().catch(() => ({}))) as { notes?: SermonNotes; error?: string };
      if (!response.ok || !body.notes) {
        setProblem(body.error ?? "The notes couldn't be made just now. Your transcript is safe here — try again.");
        return;
      }
      const entry: SavedNotes = {
        id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`,
        savedAt: new Date().toISOString(),
        details: draft.details,
        notes: body.notes,
        myNotes: draft.myNotes,
        transcript: draft.transcript,
        listenedMs: draft.listenedMs,
      };
      keep(entry);
      setOpen(entry);
      setDraft(emptyDraft);
      setPhase("idle");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setProblem("You seem to be offline. Your transcript is safe here — try again when you're connected.");
    } finally {
      setBusy(false);
    }
  };

  const startOver = () => {
    if (draft.transcript.trim() && !window.confirm("Clear this transcript and your notes and start over?")) return;
    wanted.current = false;
    recognition.current?.abort();
    startedAt.current = null;
    setSince(null);
    setPhase("idle");
    setInterim("");
    setDraft(emptyDraft);
    releaseScreen();
  };

  if (open) {
    return (
      <div className="space-y-6">
        <NotesView entry={open} onClose={() => setOpen(null)} onDelete={() => forget(open.id)} />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* The controls, kept together and big enough to hit without looking. */}
      <section className="space-y-5 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6 dark:border-stone-800 dark:bg-stone-900">
        <div className="flex flex-wrap items-center gap-3">
          {phase === "listening" ? (
            <button type="button" onClick={pause} className={primary}>
              Pause
            </button>
          ) : (
            <button type="button" onClick={start} disabled={!supported || busy} className={primary}>
              {phase === "paused" || draft.transcript ? "Keep listening" : "Start taking notes"}
            </button>
          )}
          <button type="button" onClick={makeNotes} disabled={!enough || busy} className={secondary}>
            {busy ? "Writing your notes…" : "Make my notes"}
          </button>
          {draft.transcript || draft.myNotes ? (
            <button type="button" onClick={startOver} disabled={busy} className="px-2 py-2.5 text-sm text-stone-500 underline-offset-2 hover:underline">
              Start over
            </button>
          ) : null}

          <div className="ml-auto flex items-center gap-3 text-sm text-stone-500" aria-live="polite">
            {phase === "listening" ? (
              <span className="flex items-center gap-2 font-medium text-red-700 dark:text-red-400">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-60" />
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-red-600" />
                </span>
                Listening
              </span>
            ) : phase === "paused" ? (
              <span className="font-medium">Paused</span>
            ) : null}
            <span className="tabular-nums">{clock(listened)}</span>
            <span>{words.toLocaleString()} words</span>
          </div>
        </div>

        {!supported && ready ? (
          <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
            This browser can&apos;t listen. Open this page in Chrome, Edge or Safari to take notes
            live — or paste a transcript into the box below.
          </p>
        ) : null}
        {problem ? (
          <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-900 dark:bg-red-950/50 dark:text-red-200">
            {problem}
          </p>
        ) : null}
        {phase === "listening" ? (
          <p className="text-sm text-stone-500">
            Keep this page open with the screen on and the phone face up — your words are saved
            on this device as they come in.
          </p>
        ) : !enough && draft.transcript ? (
          <p className="text-sm text-stone-500">Let it listen a little longer before making notes.</p>
        ) : null}
      </section>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <section className="space-y-3">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-lg font-semibold">What&apos;s being said</h2>
            {phase !== "listening" ? <span className="text-sm text-stone-500">You can fix any words here</span> : null}
          </div>
          <div className="relative">
            <textarea
              ref={transcriptBox}
              value={phase === "listening" && interim ? `${draft.transcript} ${interim}` : draft.transcript}
              readOnly={phase === "listening"}
              onChange={(event) => setDraft((current) => ({ ...current, transcript: event.target.value }))}
              placeholder={
                supported
                  ? "Press Start when the service begins. The words show up here as they're spoken."
                  : "Paste a transcript of the service here."
              }
              rows={14}
              className={`${input} min-h-[18rem] resize-y font-serif text-[1.05rem] leading-relaxed`}
              aria-label="Transcript of the service"
            />
          </div>
        </section>

        <aside className="space-y-6">
          <section className="space-y-3">
            <h2 className="text-lg font-semibold">My notes</h2>
            <textarea
              value={draft.myNotes}
              onChange={(event) => setDraft((current) => ({ ...current, myNotes: event.target.value }))}
              placeholder="Anything you want to remember — a thought, a prayer, something to look up."
              rows={5}
              className={input}
              aria-label="Your own notes"
            />
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold">Scripture mentioned</h2>
            {scriptures.length ? (
              <ul className="flex flex-wrap gap-2">
                {scriptures.map((ref) => (
                  <li
                    key={ref.reference}
                    className="rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-sm font-medium text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
                  >
                    {ref.reference}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-stone-500">Verses show up here the moment they&apos;re read.</p>
            )}
          </section>

          <details className="group rounded-xl border border-stone-200 p-4 dark:border-stone-800" open={Boolean(church)}>
            <summary className="cursor-pointer text-sm font-semibold">Service details (optional)</summary>
            <div className="mt-4 grid gap-3">
              <label className="grid gap-1 text-sm">
                <span className="text-stone-600 dark:text-stone-400">Sermon title</span>
                <input value={draft.details.title} onChange={(e) => setDetail("title", e.target.value)} maxLength={NOTES_LIMITS.maxField} className={input} />
              </label>
              <label className="grid gap-1 text-sm">
                <span className="text-stone-600 dark:text-stone-400">Speaker</span>
                <input value={draft.details.speaker} onChange={(e) => setDetail("speaker", e.target.value)} maxLength={NOTES_LIMITS.maxField} className={input} />
              </label>
              <label className="grid gap-1 text-sm">
                <span className="text-stone-600 dark:text-stone-400">Church</span>
                <input value={draft.details.church} onChange={(e) => setDetail("church", e.target.value)} maxLength={NOTES_LIMITS.maxField} className={input} />
              </label>
              <label className="grid gap-1 text-sm">
                <span className="text-stone-600 dark:text-stone-400">Date</span>
                <input type="date" value={draft.details.date} onChange={(e) => setDetail("date", e.target.value)} className={input} />
              </label>
            </div>
          </details>
        </aside>
      </div>

      {history.length ? (
        <section className="space-y-3 border-t border-stone-200 pt-8 dark:border-stone-800">
          <h2 className="text-lg font-semibold">Your saved notes</h2>
          <p className="text-sm text-stone-500">Kept on this device only.</p>
          <ul className="divide-y divide-stone-200 rounded-xl border border-stone-200 dark:divide-stone-800 dark:border-stone-800">
            {history.map((item) => (
              <li key={item.id} className="flex items-center gap-3 px-4 py-3">
                <button type="button" onClick={() => setOpen(item)} className="min-w-0 flex-1 text-left">
                  <span className="block truncate font-medium hover:underline">{item.notes.title}</span>
                  <span className="block truncate text-sm text-stone-500">
                    {[item.details.date ? formatDate(item.details.date) : "", item.details.church, item.details.speaker].filter(Boolean).join(" · ")}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => navigator.clipboard?.writeText(notesAsText(item))}
                  className="text-sm text-stone-500 hover:underline"
                >
                  Copy
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
