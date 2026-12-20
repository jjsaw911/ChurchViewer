import type { Metadata } from "next";
import ChurchNotes from "@/components/notes/ChurchNotes";
import NotesIntro from "@/components/notes/NotesIntro";

export const metadata: Metadata = {
  title: "Free sermon notes — ChurchViewer",
  description:
    "Take notes during your church service. Your phone listens, writes down what's said, and turns it into sermon notes with the main points, scriptures and takeaways. Free, no account.",
};

/**
 * Free for anyone, on the apex — no church account and no sign-in. A visitor
 * who has never heard of ChurchViewer can open this in the pew.
 */
export default function NotesPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <NotesIntro />
      <ChurchNotes />
    </div>
  );
}
