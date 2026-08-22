# Practice, for Android

The songs for the coming Sundays, downloadable, so they play with no signal.

A separate app from the remote on purpose. The remote is for whoever drives the
service; this is for whoever has to play the songs, and those are different
people. A guitarist will not install something called "Remote".

## What it is

A web view on `https://<church>.churchviewer.com/practice` and almost nothing
else. The page is the app: it lists the songs from the plans coming up, keeps
the recordings in IndexedDB, and plays them from there when the phone is
offline.

The app supplies the two things a browser tab is bad at:

- **Storage that lasts.** A phone evicts a tab's storage when it wants room.
  An installed app's storage it leaves alone.
- **An icon to come back to.** A tab among forty tabs is lost by Saturday.

## Before the app, try the page

The practice page is installable on its own — open it and use "Add to Home
Screen". That gets an icon, offline playback and no APK to sideload, on both
iPhone and Android. This app is worth building when that stops being enough:
when phones start evicting the downloads, or when sideloading is easier for a
church than explaining Add to Home Screen.

## Building

Same toolchain as `clients/android`, and the same no-Gradle approach:

```
./build.sh              # ChurchViewer-Practice.apk
./build.sh --install    # and push it onto whatever is plugged in
```

Needs the Android SDK (`ANDROID_HOME`) and a JDK.

> **Not yet built.** This was written on a machine with neither a JDK nor the
> Android SDK, so it has never been compiled, signed, or run. Treat the first
> build as the first test.
