import Link from "next/link";
import ProjectorHero from "@/components/ProjectorHero";
import { env } from "@/lib/env";
import { isInChurchViewerApp } from "@/lib/in-app";
import { onWallFocusRing } from "@/components/ui/marketing";

/**
 * The front page, as three grounds: the wall, the room, the wall again.
 *
 * The hero and the closing band bleed to the full width and stand on the same
 * near-black the projector throws light at, so the masthead above and the foot
 * below meet them with no pale strip between. The argument in the middle sits
 * on the ordinary page ground, at reading width.
 */

/** The archive, which is still half of what churches come here for. */
const features = [
  {
    title: "Your own address",
    body: "Every church gets its own site — yourchurch.churchviewer.com — with its own library, series, and branding.",
  },
  {
    title: "Video and audio",
    body: "Upload the recording or paste a link. The player remembers where each listener stopped and offers to pick it back up.",
  },
  {
    title: "Findable",
    body: "Search across titles, speakers, and passages. Group messages into series so a whole study stays together.",
  },
];

export default async function LandingPage() {
  // Inside a church's own app, starting a new church is not on the menu.
  const inApp = await isInChurchViewerApp();

  return (
    <>
      <section className="cv-bleed bg-wall text-on-wall">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:gap-10 sm:px-6 sm:py-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:items-center lg:gap-14 lg:py-24">
          <div className="space-y-6">
            {/* The line that has sat unrendered in `Logo.tsx` since it was written. */}
            <h1 className="font-serif text-[2.5rem] leading-[1.05] font-normal tracking-[-0.02em] text-balance sm:text-6xl">
              Present worship. Inspire people.
            </h1>
            <p className="max-w-[46ch] text-lg text-pretty text-on-wall-muted sm:text-xl">
              Plan the running order, put the words on the wall, and hand your congregation the
              recording afterwards. No plugins, no wrestling with a website.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-2">
              {inApp ? null : (
                <Link
                  href="/register"
                  className={`rounded-lg bg-amber-700 px-6 py-3 font-semibold text-white hover:bg-amber-800 ${onWallFocusRing}`}
                >
                  Register your church
                </Link>
              )}
              <Link
                href="/login"
                className={`rounded-lg border border-wall-edge px-6 py-3 font-semibold text-on-wall hover:border-on-wall-muted ${onWallFocusRing}`}
              >
                Log in
              </Link>
            </div>
            <p className="text-sm text-on-wall-muted">
              Your site lives at{" "}
              <span className="inline-block rounded-md border border-wall-edge px-2 py-1 font-mono text-on-wall">
                yourchurch.<span className="text-on-wall-muted">{env.rootDomain}</span>
              </span>
            </p>
          </div>

          {/* Second in the DOM so the reading order is right; first on the eye at `lg`. */}
          <ProjectorHero />
        </div>
      </section>

      <section className="space-y-6 border-t border-stone-200 py-16 pt-10 sm:py-24 dark:border-stone-800">
        <h2 className="font-serif text-2xl font-semibold sm:text-3xl">
          The backgrounds are already in it
        </h2>
        <div className="max-w-[62ch] space-y-3 text-base text-muted">
          <p>
            Every other presentation program sells you the moving backgrounds separately. You buy a
            pack, download several gigabytes of video, and the machine at the projector pulls them
            down again over hall wifi on a Sunday morning before anybody has sung anything.
          </p>
          <p>
            These are drawn instead — six of them, and five designs for the words — so they weigh
            nothing, cost nothing, and work with the internet off. The one above is running now, in
            your browser, from the same code the room sees.
          </p>
        </div>
      </section>

      <section className="space-y-6 border-t border-stone-200 py-16 pt-10 sm:py-24 dark:border-stone-800">
        <h2 className="font-serif text-2xl font-semibold sm:text-3xl">The rest of the week</h2>
        <p className="max-w-[62ch] text-base text-muted">
          Sunday is the hard part, but it isn&rsquo;t all of it. The recording goes up afterwards,
          and stays findable.
        </p>
        <div className="grid gap-8 pt-2 sm:grid-cols-3">
          {features.map((feature) => (
            <div key={feature.title} className="space-y-3">
              <h3 className="text-lg font-semibold">{feature.title}</h3>
              <p className="text-base text-muted">{feature.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="cv-bleed bg-wall text-on-wall">
        <div className="mx-auto max-w-6xl space-y-6 px-4 py-16 sm:px-6 sm:py-24">
          <h2 className="font-serif text-2xl font-semibold sm:text-3xl">
            And if you can&apos;t, don&apos;t
          </h2>
          <div className="max-w-[62ch] space-y-3 text-base text-on-wall-muted">
            <p>
              Plenty of churches are one bad year from closing the doors — including the one this
              was built for. If money is tight, use it, put it on the projector on Sunday, and give
              nothing. Nothing is switched off, nothing is nagged about, and nobody is told.
            </p>
            <p>
              If it helps your church and you can&apos;t pay, that is the software doing its job.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 pt-2">
            {inApp ? null : (
              <Link
                href="/register"
                className={`rounded-lg bg-amber-700 px-6 py-3 font-semibold text-white hover:bg-amber-800 ${onWallFocusRing}`}
              >
                Register your church
              </Link>
            )}
            <Link
              href="/support"
              className={`font-medium text-on-wall-accent hover:underline ${onWallFocusRing}`}
            >
              What it costs to run
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
