import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ChurchNotes from "@/components/notes/ChurchNotes";
import NotesIntro from "@/components/notes/NotesIntro";
import { getChurchBySlug } from "@/lib/churches";

export async function generateMetadata({ params }: PageProps<"/s/[tenant]/notes">): Promise<Metadata> {
  const { tenant } = await params;
  const church = await getChurchBySlug(tenant);
  return { title: church ? `Sermon notes — ${church.name}` : "Sermon notes" };
}

/**
 * The same note taker, with the church already filled in — the address a
 * church puts on its screen or in its bulletin. Open to anyone in the room,
 * members or not; the layout lets this one path through its door.
 */
export default async function ChurchNotesPage({ params }: PageProps<"/s/[tenant]/notes">) {
  const { tenant } = await params;
  const church = await getChurchBySlug(tenant);
  if (!church) notFound();

  return (
    <div className="space-y-8">
      <NotesIntro church={church.name} />
      <ChurchNotes church={church.name} />
    </div>
  );
}
