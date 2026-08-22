import Link from "next/link";

/**
 * Not found, anywhere in the app.
 *
 * Every section falls through to this one, so it can't assume what was being
 * looked for. It used to say a recording had moved and offer the Library, which
 * reads as a wrong turn to anybody who was planning a service or learning a
 * song — sections that have their own version of this page where the answer is
 * more specific than "go home".
 */
export default function NotFound() {
  return (
    <div className="mx-auto max-w-lg space-y-4 py-16 text-center">
      <h1 className="text-3xl font-semibold">We couldn&rsquo;t find that</h1>
      <p className="text-stone-600 dark:text-stone-400">
        It may have moved, or the link may be out of date.
      </p>
      <Link
        // "/" is the church's Library on a church address and the front page on
        // the main site. Naming either one here would be wrong on the other.
        href="/"
        className="inline-block rounded-lg bg-amber-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-amber-800"
      >
        Back to the start
      </Link>
    </div>
  );
}
