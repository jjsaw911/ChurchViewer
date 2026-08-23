import type { Metadata } from "next";
import { rootUrl } from "@/lib/env";
import "./globals.css";

const DESCRIPTION =
  "Plan the running order, put the words on the wall, and hand your congregation the recording afterwards.";

/**
 * `metadataBase` comes from `rootUrl()` rather than a literal, because the
 * host differs between the VM and a checkout on `lvh.me` and a hardcoded one
 * would make every share card point at production from a laptop.
 *
 * No `opengraph-image.tsx`. `deploy.sh` builds before it restarts precisely so
 * a compile error leaves the running site alone — which also means a generated
 * image that throws at build time turns a deploy into an outage. When the card
 * wants a picture, a static `opengraph-image.png` runs no code and cannot fail.
 */
export const metadata: Metadata = {
  metadataBase: new URL(rootUrl()),
  title: {
    default: "ChurchViewer",
    template: "%s · ChurchViewer",
  },
  description: DESCRIPTION,
  openGraph: {
    type: "website",
    siteName: "ChurchViewer",
    title: "ChurchViewer",
    description: DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: "ChurchViewer",
    description: DESCRIPTION,
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col bg-stone-50 text-stone-900 dark:bg-stone-950 dark:text-stone-100">
        {children}
      </body>
    </html>
  );
}
