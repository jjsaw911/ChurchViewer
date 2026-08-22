# Practice, for iPhone

The songs for the Sundays coming up, downloaded, so they play with no signal.

A separate app from the remote on purpose. The remote is for whoever drives the
service; this is for whoever has to play the songs, and those are different
people. A guitarist learning their part on a Thursday will never install
something called "Remote".

## What it is

A web view on `https://<church>.churchviewer.com/practice` and very little
else. The page is the app — it lists the songs, downloads them, and plays them.

Three things here that a Safari tab cannot do, and they are the reasons the app
exists at all:

- **`WKAppBoundDomains` + `limitsNavigationsToAppBoundDomains`.** A web view
  gets no service worker unless it is app-bound. No service worker means the
  page will not open without a signal — which is the entire point. One entry
  (`churchviewer.com`) covers every church's subdomain.
- **Background audio.** `UIBackgroundModes: audio` and an `AVAudioSession` set
  to `.playback`, so the recording keeps going when the screen locks. Otherwise
  the song stops at the exact moment somebody picks their instrument up.
- **Storage that lasts.** An installed app's storage is not evicted the way a
  website's is after a stretch of not being opened.

The trade-off of being app-bound: the web view may only navigate within
`churchviewer.com`. Anything else — a recording hosted elsewhere — is handed to
Safari instead.

## Building

```
./build.sh                          # simulator: build, install, launch
./build.sh --device --team ABCDE12345
```

Needs Xcode and `brew install xcodegen`. Signing works exactly as the remote's
does — `Local.xcconfig`, written by the script, kept out of git.

## What has actually been tested

Built and run on an iPhone 17 Pro simulator: it builds clean, launches, takes a
church name (typed or a pasted link), and loads that church's real address over
HTTPS.

**Not yet tested:** the practice page itself, offline behaviour, downloads, or
background audio — none of which can be exercised until `/practice` is
deployed. At the time of writing it existed only on one laptop, so the app
correctly loaded the live site and got its 404.
