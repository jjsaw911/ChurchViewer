# ChurchViewer Player

The songs for the Sundays coming up, on a musician's own phone, playing with no
signal at all.

Native, not a web view — unlike the remote and the practice shell. It signs in
against the church's own address, fetches the plans as JSON, keeps the
recordings as files, and plays them with the transport controls a phone already
has: on screen, on the lock screen, and on a car stereo.

## The shape of it

1. **Which church** — a name, or the link a worship leader sent. Typed names go
   through the same slug rule the server used when it made the address, so
   "City Church" and `city-church` reach the same place.
2. **Sign in** — the account the church already gave them. The session is the
   same cookie the website uses; the app never keeps a password or invents a
   token of its own.
3. **The Sundays coming up** — a list of dates, with how much of each is
   already on the phone.
4. **One Sunday** — the songs in the order they'll be sung. Play any of them,
   or download them one at a time or as a set.
5. **Playing** — a plan is a playlist. Back, play and forward work on screen and
   from the lock screen, and the recording keeps going when the screen sleeps.

## What it talks to

| | |
|---|---|
| `POST /api/player/session` | Sign in. Sets the ordinary session cookie |
| `GET /api/player/session` | Who is signed in, so the app opens where it left off |
| `DELETE /api/player/session` | Sign out — the session row goes, not just the cookie |
| `GET /api/player/plans?church=…` | The Sundays and their songs |
| `GET /api/practice/{songId}/audio` | One recording, at an address that doesn't expire |

Every one of them decides access from the session and the church's own
membership. The church named in a query says what is being asked for, never
what is allowed.

## Where the recordings go

Files in Application Support, named by song id — not in Caches, which iOS
empties when it wants room, and not keyed by URL, because a signed bucket URL
expires long before Sunday. Excluded from iCloud backup: they are
re-downloadable copies of the church's own files.

## Building

```
./build.sh                          # simulator: build, install, launch
./build.sh --device --team ABCDE12345
```

Needs Xcode and `brew install xcodegen`.

## What has actually been tested

Built and run on an iPhone 17 Pro simulator. Verified: it builds clean,
launches, takes a church name and slugifies it the way the server does, moves
on to sign-in, and fails gracefully with a readable message when sign-in does
not succeed.

**Not yet tested:** signing in successfully, the plans list, downloads, or
playback. None of it can be exercised until `/api/player/*` is deployed — at
the time of writing those routes existed only on one laptop.
