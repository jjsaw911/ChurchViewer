"use client";

import { useEffect } from "react";

/**
 * Registers the small worker that lets the practice page open with no signal.
 *
 * Mounted only by the practice page, so nobody browsing the rest of the site
 * ever installs it. Failure is silent on purpose: a browser that refuses
 * service workers — private windows, older iOS, a locked-down device — should
 * give somebody a practice page that needs a connection, not an error about a
 * technology they have never heard of.
 */
export default function KeepOffline() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    void navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);

  return null;
}
