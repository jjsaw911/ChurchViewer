import Link from "next/link";

/**
 * Not found, for somebody who came here to practise.
 *
 * The app-wide version offers the Library, which is the archive of recorded
 * messages — the right place for somebody who followed an old link to a sermon,
 * and quite the wrong place for a guitarist looking for Sunday's songs. They
 * would arrive at last year's talks with no way back.
 */
export default function PracticeNotFound() {
  return (
    <div className="mx-auto max-w-lg space-y-4 px-4 py-16 text-center">
      <h1 className="text-3xl font-semibold">We couldn&rsquo;t find that</h1>
      <p className="text-stone-600 dark:text-stone-400">
        That Sunday may have been re-planned, or the link may be out of date.
      </p>
      <Link
        href="/practice"
        className="inline-block rounded-lg bg-amber-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-amber-800"
      >
        Back to the songs
      </Link>
    </div>
  );
}
