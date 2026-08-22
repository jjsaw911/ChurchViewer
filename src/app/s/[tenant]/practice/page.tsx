import type { Metadata } from "next";
import KeepOffline from "@/components/practice/KeepOffline";
import PracticeList from "@/components/practice/PracticeList";
import { requireChurchAccess } from "@/lib/admin/guard";
import { practicePlans } from "@/lib/services/practice";

/**
 * The manifest is linked here rather than from the root layout, so it is the
 * practice page that a phone offers to keep — not the marketing site, which
 * would otherwise invite every visitor to install something called "Practice".
 */
export const metadata: Metadata = {
  title: "Practice",
  manifest: "/practice.webmanifest",
};

/**
 * The songs for the coming Sundays, for whoever has to play them.
 *
 * Behind the church's door like the rest of its planning: these are its own
 * recordings, and often somebody else's copyright. A musician reaches it with
 * the account the invite link already gives them.
 *
 * Rendered fresh rather than cached — a set list changes during the week, and a
 * musician practising last week's songs is the one failure this page must not
 * have.
 */
export const dynamic = "force-dynamic";

export default async function PracticePage({ params }: PageProps<"/s/[tenant]/practice">) {
  const { tenant } = await params;
  const { church } = await requireChurchAccess(tenant);

  const plans = await practicePlans(church.id);

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-8">
      <header className="space-y-1">
        <h1 className="text-3xl font-semibold">Practice</h1>
        <p className="text-sm text-stone-500">
          {church.name} &middot; the songs coming up. Download them and they&apos;ll play
          with no signal at all.
        </p>
      </header>

      <PracticeList plans={plans} />
      <KeepOffline />
    </div>
  );
}
