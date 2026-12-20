/** The few lines above the note taker, on the apex and on a church's own address. */
export default function NotesIntro({ church }: { church?: string }) {
  return (
    <header className="max-w-3xl space-y-3">
      <p className="text-sm font-semibold tracking-[0.14em] text-amber-800 uppercase dark:text-amber-400">
        {church ? `${church} · sermon notes` : "Free for everyone"}
      </p>
      <h1 className="font-serif text-4xl leading-tight tracking-tight text-balance sm:text-5xl">
        Listen now. Keep the notes.
      </h1>
      <p className="text-lg text-pretty text-stone-600 dark:text-stone-400">
        Press start when the service begins and put your phone down. It writes down what&apos;s
        said, catches every verse as it&apos;s read, and turns it into notes you can keep: the big
        idea, the main points, the scriptures and what to do this week.
      </p>
      <p className="text-sm text-stone-500">
        No account. No recording is kept — your phone does the listening, and your notes stay on
        this device.
      </p>
    </header>
  );
}
