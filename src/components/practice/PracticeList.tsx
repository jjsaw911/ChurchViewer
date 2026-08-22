"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { deleteSong, getSong, putSong, storedIds, usedBytes } from "@/lib/practice/store";
import { formatDate, toClock } from "@/lib/format";
import type { PracticePlan, PracticeSong } from "@/lib/services/practice";

/**
 * This week's songs, to learn before Sunday.
 *
 * Two steps on purpose, and the order matters: pick the Sunday, then take it
 * with you. A single page listing every song of every upcoming service asks
 * somebody to work out which ones are theirs before they can do anything, and
 * the answer is nearly always "the next one" — so that is the thing to choose
 * first and the only thing on screen afterwards.
 *
 * Once a plan is downloaded it is a playlist: press play on the first song and
 * it works through the set the way the morning will.
 */

const audioAddress = (songId: string) => `/api/practice/${songId}/audio`;

type Status = "checking" | "stored" | "away" | "downloading" | "failed";

export default function PracticeList({ plans }: { plans: PracticePlan[] }) {
  const [status, setStatus] = useState<Record<string, Status>>({});
  const [chosen, setChosen] = useState<string | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);
  const [words, setWords] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const [used, setUsed] = useState<number | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const audio = useRef<HTMLAudioElement | null>(null);
  /** Revoked when the next song starts, or nothing ever frees the blobs. */
  const objectUrl = useRef<string | null>(null);

  const plan = plans.find((entry) => entry.serviceId === chosen) ?? null;

  const refreshUsage = useCallback(() => {
    void usedBytes().then(setUsed);
  }, []);

  useEffect(() => {
    let live = true;
    void storedIds().then((ids) => {
      if (!live) return;
      const held = new Set(ids);
      setStatus(
        Object.fromEntries(
          plans.flatMap((entry) =>
            entry.songs.map((song) => [song.id, held.has(song.id) ? "stored" : "away"] as const),
          ),
        ),
      );
    });
    refreshUsage();
    return () => {
      live = false;
    };
  }, [plans, refreshUsage]);

  useEffect(() => {
    const sync = () => setOffline(!navigator.onLine);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);

  useEffect(
    () => () => {
      if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    },
    [],
  );

  /** How much of a plan is already on this phone, for the line that says so. */
  const held = useMemo(() => {
    const counts = new Map<string, { stored: number; total: number }>();
    for (const entry of plans) {
      const playable = entry.songs.filter((song) => song.playable);
      counts.set(entry.serviceId, {
        stored: playable.filter((song) => status[song.id] === "stored").length,
        total: playable.length,
      });
    }
    return counts;
  }, [plans, status]);

  const download = async (song: PracticeSong) => {
    setStatus((current) => ({ ...current, [song.id]: "downloading" }));
    setNote(null);

    try {
      const response = await fetch(audioAddress(song.id));
      if (!response.ok) throw new Error(String(response.status));

      const blob = await response.blob();
      const kept = await putSong({
        id: song.id,
        blob,
        title: song.title,
        contentType: blob.type || "audio/mpeg",
      });

      if (!kept) throw new Error("storage");
      setStatus((current) => ({ ...current, [song.id]: "stored" }));
      refreshUsage();
    } catch {
      setStatus((current) => ({ ...current, [song.id]: "failed" }));
      setNote(
        `${song.title} didn't download. If you're on patchy signal it's worth trying again on wifi.`,
      );
    }
  };

  /** The whole set, one after another, so it can be left to get on with it. */
  const downloadPlan = async (entry: PracticePlan) => {
    for (const song of entry.songs) {
      if (song.playable && status[song.id] !== "stored") await download(song);
    }
  };

  const removePlan = async (entry: PracticePlan) => {
    stop();
    for (const song of entry.songs) {
      await deleteSong(song.id);
    }
    setStatus((current) => ({
      ...current,
      ...Object.fromEntries(entry.songs.map((song) => [song.id, "away" as Status])),
    }));
    refreshUsage();
  };

  const stop = () => {
    audio.current?.pause();
    setPlaying(null);
  };

  const start = async (song: PracticeSong) => {
    const element = audio.current;
    if (!element || !song.playable) return;

    if (objectUrl.current) {
      URL.revokeObjectURL(objectUrl.current);
      objectUrl.current = null;
    }

    // What's on the phone first, always — faster, costs nobody any data, and
    // the only thing that works with no signal.
    const stored = await getSong(song.id);
    if (stored) {
      objectUrl.current = URL.createObjectURL(stored.blob);
      element.src = objectUrl.current;
    } else {
      element.src = audioAddress(song.id);
    }

    try {
      await element.play();
      setPlaying(song.id);
      setNote(null);
    } catch {
      setPlaying(null);
      setNote(`${song.title} wouldn't play${offline ? " — and this phone is offline." : "."}`);
    }
  };

  const toggle = (song: PracticeSong) => (playing === song.id ? stop() : void start(song));

  /** The set in order: what makes it a playlist rather than a list of files. */
  const step = (by: number) => {
    if (!plan || !playing) return;
    const playable = plan.songs.filter((song) => song.playable);
    const at = playable.findIndex((song) => song.id === playing);
    const next = playable[at + by];
    if (next) void start(next);
    else stop();
  };

  if (plans.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-stone-300 p-10 text-center text-stone-600 dark:border-stone-700 dark:text-stone-400">
        Nothing planned yet. When somebody plans a service with songs in it, it&apos;ll show
        up here to practise.
      </p>
    );
  }

  const nowPlaying = plan?.songs.find((song) => song.id === playing) ?? null;

  return (
    <div className="space-y-6">
      {/* One element for the whole page: two songs at once is never what
          anybody meant, and this makes it impossible rather than unlikely. */}
      <audio ref={audio} onEnded={() => step(1)} className="hidden" />

      {offline ? (
        <p className="rounded-full bg-amber-100 px-3 py-1 text-center text-sm font-medium text-amber-900 dark:bg-amber-950/50 dark:text-amber-300">
          Offline — downloaded songs still play
        </p>
      ) : null}

      {note ? (
        <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
          {note}
        </p>
      ) : null}

      {plan === null ? (
        <PlanChooser plans={plans} held={held} used={used} onPick={setChosen} />
      ) : (
        <PlanView
          plan={plan}
          status={status}
          playing={playing}
          words={words}
          held={held.get(plan.serviceId)}
          onBack={() => {
            stop();
            setChosen(null);
          }}
          onDownload={() => void downloadPlan(plan)}
          onRemove={() => void removePlan(plan)}
          onPlay={toggle}
          onWords={(id) => setWords(words === id ? null : id)}
        />
      )}

      {nowPlaying ? (
        <div className="sticky bottom-3 flex items-center gap-3 rounded-xl border border-stone-200 bg-white/95 p-3 shadow-lg backdrop-blur dark:border-stone-700 dark:bg-stone-900/95">
          <button
            type="button"
            onClick={() => step(-1)}
            aria-label="The song before"
            className="px-2 text-lg text-stone-500"
          >
            ⏮
          </button>
          <button
            type="button"
            onClick={() => toggle(nowPlaying)}
            aria-label={`Stop ${nowPlaying.title}`}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-700 text-white"
          >
            ❚❚
          </button>
          <button
            type="button"
            onClick={() => step(1)}
            aria-label="The next song"
            className="px-2 text-lg text-stone-500"
          >
            ⏭
          </button>
          <p className="min-w-0 flex-1 truncate text-sm font-medium">{nowPlaying.title}</p>
        </div>
      ) : null}
    </div>
  );
}

/** Which Sunday. Nearly always the next one, so it is first and it is obvious. */
function PlanChooser({
  plans,
  held,
  used,
  onPick,
}: {
  plans: PracticePlan[];
  held: Map<string, { stored: number; total: number }>;
  used: number | null;
  onPick: (serviceId: string) => void;
}) {
  return (
    <div className="space-y-3">
      <h2 className="font-semibold">Pick a Sunday</h2>

      <ul className="space-y-2">
        {plans.map((plan) => {
          const count = held.get(plan.serviceId);
          const ready = count && count.total > 0 && count.stored === count.total;

          return (
            <li key={plan.serviceId}>
              <button
                type="button"
                onClick={() => onPick(plan.serviceId)}
                className="flex w-full items-center gap-3 rounded-xl border border-stone-200 p-4 text-left hover:border-stone-400 dark:border-stone-800 dark:hover:border-stone-600"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{formatDate(plan.heldOn)}</p>
                  <p className="truncate text-sm text-stone-500">
                    {plan.title} &middot; {plan.songs.length} song
                    {plan.songs.length === 1 ? "" : "s"}
                  </p>
                </div>

                {ready ? (
                  <span className="shrink-0 text-sm font-medium text-green-700 dark:text-green-500">
                    On this phone ✓
                  </span>
                ) : count && count.stored > 0 ? (
                  <span className="shrink-0 text-sm text-stone-500">
                    {count.stored} of {count.total}
                  </span>
                ) : null}
                <span className="shrink-0 text-stone-400">›</span>
              </button>
            </li>
          );
        })}
      </ul>

      {used !== null ? (
        <p className="text-sm text-stone-500">
          {(used / 1024 / 1024).toFixed(0)} MB kept on this device
        </p>
      ) : null}
    </div>
  );
}

/** One Sunday: take it with you, then work through it. */
function PlanView({
  plan,
  status,
  playing,
  words,
  held,
  onBack,
  onDownload,
  onRemove,
  onPlay,
  onWords,
}: {
  plan: PracticePlan;
  status: Record<string, Status>;
  playing: string | null;
  words: string | null;
  held: { stored: number; total: number } | undefined;
  onBack: () => void;
  onDownload: () => void;
  onRemove: () => void;
  onPlay: (song: PracticeSong) => void;
  onWords: (songId: string) => void;
}) {
  const busy = plan.songs.some((song) => status[song.id] === "downloading");
  const ready = held && held.total > 0 && held.stored === held.total;

  return (
    <div className="space-y-4">
      <button type="button" onClick={onBack} className="text-sm text-stone-500 hover:underline">
        ‹ All Sundays
      </button>

      <div className="space-y-3">
        <div>
          <h2 className="text-xl font-semibold">{formatDate(plan.heldOn)}</h2>
          <p className="text-sm text-stone-500">
            {plan.title} &middot; {plan.songs.length} song
            {plan.songs.length === 1 ? "" : "s"}
          </p>
        </div>

        {/* The whole point of the page, so it is a whole-width button and not
            something to hunt for once per song. */}
        {ready ? (
          <div className="flex items-center gap-3">
            <p className="flex-1 text-sm font-medium text-green-700 dark:text-green-500">
              Ready to practise with no signal
            </p>
            <button
              type="button"
              onClick={onRemove}
              className="text-sm text-stone-500 hover:underline"
            >
              Remove from this phone
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onDownload}
            disabled={busy}
            className="w-full rounded-lg bg-amber-700 px-4 py-3 font-semibold text-white hover:bg-amber-800 disabled:opacity-60"
          >
            {busy
              ? `Downloading… ${held?.stored ?? 0} of ${held?.total ?? 0}`
              : held && held.stored > 0
                ? `Download the rest (${held.total - held.stored})`
                : "Download this plan"}
          </button>
        )}
      </div>

      <ol className="space-y-2">
        {plan.songs.map((song, index) => {
          const state = status[song.id] ?? "checking";
          const open = words === song.id;

          return (
            <li
              key={song.id}
              className={`rounded-xl border p-3 ${
                playing === song.id
                  ? "border-amber-500 bg-amber-50/60 dark:bg-amber-950/20"
                  : "border-stone-200 dark:border-stone-800"
              }`}
            >
              <div className="flex flex-wrap items-center gap-3">
                <span className="w-4 shrink-0 text-sm text-stone-400 tabular-nums">
                  {index + 1}
                </span>

                <button
                  type="button"
                  onClick={() => onPlay(song)}
                  disabled={!song.playable}
                  aria-label={playing === song.id ? `Stop ${song.title}` : `Play ${song.title}`}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-amber-700 text-lg text-white hover:bg-amber-800 disabled:opacity-30"
                >
                  {playing === song.id ? "❚❚" : "▶"}
                </button>

                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{song.title}</p>
                  <p className="truncate text-sm text-stone-500">
                    {[
                      song.author || null,
                      song.musicalKey ? `Key of ${song.musicalKey}` : null,
                      song.durationSeconds ? toClock(song.durationSeconds) : null,
                    ]
                      .filter(Boolean)
                      .join(" · ") || "—"}
                  </p>
                </div>

                {song.lyrics.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => onWords(song.id)}
                    className="text-sm text-stone-500 hover:underline"
                  >
                    {open ? "Hide words" : "Words"}
                  </button>
                ) : null}

                {!song.playable ? (
                  <span
                    className="text-sm text-stone-500"
                    title={
                      song.sourceUrl
                        ? "The only recording is a link elsewhere, so it can't be kept on this phone"
                        : undefined
                    }
                  >
                    {song.sourceUrl ? "Link only" : "No recording"}
                  </span>
                ) : state === "stored" ? (
                  <span
                    className="text-sm text-green-700 dark:text-green-500"
                    title="On this phone"
                  >
                    ✓
                  </span>
                ) : state === "downloading" ? (
                  <span className="text-sm text-stone-500">…</span>
                ) : null}
              </div>

              {open ? (
                <div className="mt-3 space-y-3 border-t border-stone-200 pt-3 dark:border-stone-800">
                  {song.lyrics.map((lines, at) => (
                    <p key={at} className="text-sm leading-relaxed whitespace-pre-line">
                      {lines.join("\n")}
                    </p>
                  ))}
                </div>
              ) : null}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
