"use client";

import { useState } from "react";
import type { SermonNotes } from "@/lib/notes/types";

/** One finished set of notes, as this browser keeps it. */
export type SavedNotes = {
  id: string;
  savedAt: string;
  details: { title: string; speaker: string; church: string; date: string };
  notes: SermonNotes;
  myNotes: string;
  transcript: string;
  listenedMs: number;
};

export function formatDate(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const [y, m, d] = value.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function metaLine(entry: SavedNotes): string {
  const { speaker, church, date } = entry.details;
  return [speaker, church, date ? formatDate(date) : ""].filter(Boolean).join(" · ");
}

/** The notes as plain text: for copying into a notes app, a text or an email. */
export function notesAsText(entry: SavedNotes): string {
  const { notes } = entry;
  const lines: string[] = [notes.title];
  const meta = metaLine(entry);
  if (meta) lines.push(meta);
  lines.push("");
  if (notes.bigIdea) lines.push(`BIG IDEA`, notes.bigIdea, "");
  if (notes.points.length) {
    lines.push("MAIN POINTS");
    notes.points.forEach((point, index) => {
      lines.push(`${index + 1}. ${point.heading}`);
      if (point.detail) lines.push(`   ${point.detail}`);
      if (point.scriptures.length) lines.push(`   (${point.scriptures.join("; ")})`);
    });
    lines.push("");
  }
  if (notes.scriptures.length) {
    lines.push("SCRIPTURE");
    for (const item of notes.scriptures) lines.push(`• ${item.reference}${item.context ? ` — ${item.context}` : ""}`);
    lines.push("");
  }
  if (notes.quotes.length) {
    lines.push("WORTH REMEMBERING");
    for (const quote of notes.quotes) lines.push(`“${quote}”`);
    lines.push("");
  }
  if (notes.takeaways.length) {
    lines.push("THIS WEEK");
    for (const item of notes.takeaways) lines.push(`• ${item}`);
    lines.push("");
  }
  if (notes.questions.length) {
    lines.push("TO THINK ABOUT");
    for (const item of notes.questions) lines.push(`• ${item}`);
    lines.push("");
  }
  if (entry.myNotes.trim()) lines.push("MY NOTES", entry.myNotes.trim(), "");
  lines.push("Made with ChurchViewer sermon notes — churchviewer.com/notes");
  return lines.join("\n");
}

function fileName(entry: SavedNotes): string {
  const base = `${entry.details.date || entry.savedAt.slice(0, 10)} ${entry.notes.title}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
  return `${base || "sermon-notes"}.txt`;
}

/** A passage link a listener can open in their own Bible app or browser. */
function passageUrl(reference: string): string {
  return `https://www.biblegateway.com/passage/?search=${encodeURIComponent(reference)}`;
}

const action =
  "rounded-lg border border-stone-300 px-3 py-2 text-sm font-medium hover:bg-stone-100 dark:border-stone-700 dark:hover:bg-stone-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring print:hidden";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3 break-inside-avoid">
      <h3 className="text-xs font-semibold tracking-[0.14em] text-amber-800 uppercase dark:text-amber-400">{title}</h3>
      {children}
    </section>
  );
}

export default function NotesView({
  entry,
  onClose,
  onDelete,
}: {
  entry: SavedNotes;
  onClose: () => void;
  onDelete: () => void;
}) {
  const { notes } = entry;
  const [copied, setCopied] = useState(false);
  const canShare = typeof navigator !== "undefined" && "share" in navigator;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(notesAsText(entry));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard refused (an old browser or no permission); Download still works.
    }
  };

  const download = () => {
    const blob = new Blob([notesAsText(entry)], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName(entry);
    link.click();
    URL.revokeObjectURL(url);
  };

  const share = async () => {
    try {
      await navigator.share({ title: notes.title, text: notesAsText(entry) });
    } catch {
      // Cancelled — nothing to do.
    }
  };

  return (
    <article className="mx-auto max-w-3xl space-y-8">
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <button type="button" onClick={onClose} className="mr-auto text-sm font-medium text-stone-600 hover:underline dark:text-stone-400">
          ← Back to note taker
        </button>
        <button type="button" onClick={copy} className={action}>
          {copied ? "Copied" : "Copy"}
        </button>
        {canShare ? (
          <button type="button" onClick={share} className={action}>
            Share
          </button>
        ) : null}
        <button type="button" onClick={download} className={action}>
          Download
        </button>
        <button type="button" onClick={() => window.print()} className={action}>
          Print
        </button>
      </div>

      <header className="space-y-3 border-b border-stone-200 pb-6 dark:border-stone-800">
        <p className="text-sm font-medium text-stone-500">Sermon notes</p>
        <h2 className="font-serif text-3xl leading-tight font-semibold text-balance sm:text-4xl">{notes.title}</h2>
        {metaLine(entry) ? <p className="text-stone-600 dark:text-stone-400">{metaLine(entry)}</p> : null}
      </header>

      {notes.bigIdea ? (
        <section className="rounded-2xl bg-amber-50 px-5 py-5 sm:px-6 dark:bg-amber-950/30">
          <h3 className="text-xs font-semibold tracking-[0.14em] text-amber-800 uppercase dark:text-amber-400">The big idea</h3>
          <p className="mt-2 font-serif text-xl leading-snug text-pretty sm:text-2xl">{notes.bigIdea}</p>
        </section>
      ) : null}

      {notes.points.length ? (
        <Section title="Main points">
          <ol className="space-y-5">
            {notes.points.map((point, index) => (
              <li key={index} className="grid grid-cols-[2rem_minmax(0,1fr)] gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-stone-900 text-sm font-semibold text-white dark:bg-stone-100 dark:text-stone-900">
                  {index + 1}
                </span>
                <div className="space-y-1.5">
                  <p className="text-lg font-semibold">{point.heading}</p>
                  {point.detail ? <p className="leading-relaxed text-stone-700 dark:text-stone-300">{point.detail}</p> : null}
                  {point.scriptures.length ? (
                    <p className="text-sm font-medium text-amber-800 dark:text-amber-400">{point.scriptures.join(" · ")}</p>
                  ) : null}
                </div>
              </li>
            ))}
          </ol>
        </Section>
      ) : null}

      {notes.scriptures.length ? (
        <Section title="Scripture">
          <ul className="space-y-2">
            {notes.scriptures.map((item) => (
              <li key={item.reference} className="leading-relaxed">
                <a
                  href={passageUrl(item.reference)}
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-amber-800 underline-offset-2 hover:underline dark:text-amber-400"
                >
                  {item.reference}
                </a>
                {item.context ? <span className="text-stone-700 dark:text-stone-300"> — {item.context}</span> : null}
              </li>
            ))}
          </ul>
        </Section>
      ) : null}

      {notes.quotes.length ? (
        <Section title="Worth remembering">
          <div className="space-y-3">
            {notes.quotes.map((quote, index) => (
              <blockquote key={index} className="border-l-4 border-amber-400 pl-4 font-serif text-lg italic">
                “{quote}”
              </blockquote>
            ))}
          </div>
        </Section>
      ) : null}

      {notes.takeaways.length ? (
        <Section title="This week">
          <ul className="list-disc space-y-1.5 pl-5 leading-relaxed">
            {notes.takeaways.map((item, index) => (
              <li key={index}>{item}</li>
            ))}
          </ul>
        </Section>
      ) : null}

      {notes.questions.length ? (
        <Section title="To think about">
          <ul className="list-disc space-y-1.5 pl-5 leading-relaxed">
            {notes.questions.map((item, index) => (
              <li key={index}>{item}</li>
            ))}
          </ul>
        </Section>
      ) : null}

      {entry.myNotes.trim() ? (
        <Section title="My notes">
          <p className="whitespace-pre-wrap leading-relaxed">{entry.myNotes.trim()}</p>
        </Section>
      ) : null}

      <details className="rounded-xl border border-stone-200 p-4 print:hidden dark:border-stone-800">
        <summary className="cursor-pointer text-sm font-semibold">Full transcript</summary>
        <p className="mt-3 font-serif leading-relaxed whitespace-pre-wrap text-stone-700 dark:text-stone-300">{entry.transcript}</p>
      </details>

      <div className="flex items-center justify-between gap-4 border-t border-stone-200 pt-4 text-sm text-stone-500 print:hidden dark:border-stone-800">
        <span>Written by AI from what was said. Check anything important against your Bible.</span>
        <button
          type="button"
          onClick={() => {
            if (window.confirm("Delete these notes from this device?")) onDelete();
          }}
          className="shrink-0 hover:underline"
        >
          Delete
        </button>
      </div>
    </article>
  );
}
