# The remote — the iPad

Held by whoever is running the service. It drives the display; it never puts
anything on the projector itself.

**A first version exists.** SwiftUI, one screen, no committed Xcode project.

## Building it

```sh
brew install xcodegen   # once
./build.sh              # builds, installs on an iPad simulator, launches it
./build.sh --device     # generates the project and opens it for a real iPad
```

The project is generated from `project.yml` rather than committed: an
`.xcodeproj` is a large plist only one person can merge, and this way the whole
build is a file you can read.

Onto a real iPad: `./build.sh --device` opens the project, then pick your team
under Signing & Capabilities and press Run. Signing needs an Apple account, so
it can't be done from a script.

## Using it

First run asks for your church's name — `citychurch`, not an address. The rest
of it is the same for every church, so it's printed beside the field rather
than typed. That opens the list of plans; you sign in once inside the app and
it stays signed in.

Along the bottom: **Back**, **Next**, **Blank**, and settings. Next is the
biggest target on purpose — it's pressed ten times as often as Back, this gets
used one-handed in a dark room, and pressing the wrong one mid-verse is the
mistake worth designing against.

The screen won't sleep while the app is open.

## How it works

The page inside is the same run sheet the operator uses in a browser. The native
buttons press that page's own keys — the run sheet already listens for arrows
and `B`, and everything behind them lives there: what "next" means at the end of
a song, how the change reaches the projector, who's allowed to do it. Sending a
key borrows all of it rather than writing a second copy that can disagree with
the first.

From there it's the server's live channel to the display, which is why the iPad
and the Mac need nothing of each other but a network.

## What it still needs

- **The local path.** Today it goes iPad → server → Mac. The design calls for
  iPad → Mac directly over the local network, so a service survives the wifi
  losing the internet. That needs the display to serve its socket first.
- **A connection light.** An operator pressing Next and seeing nothing happen
  needs to know within a second whether the problem is the network.
- **A touch-first layout.** Right now the list is the web page as it renders on
  a tablet. Fine, not tuned: rows could be taller and the slide list could be a
  grid of big tiles.

## The bundle identifier is the app's identity — don't lose it

`Local.xcconfig` carries `CV_BUNDLE_ID` and `CV_TEAM`, and it is **not in git**.
That is right for the team id, which names one developer's account. It is
dangerous for the bundle id, which is the app's public identity: lose the file
and `build.sh` quietly recreates it from the default in this repo. If that
default is not what App Store Connect knows the app by, the next upload makes a
*second* app record rather than a new build of the existing one.

This has already happened once, on 2026-08-21: the working copy was wiped, the
file went with it, and the next build wrote the default back.

Before archiving for TestFlight, check the value against App Store Connect →
your app → App Information → Bundle ID:

```
cat clients/ipad/Local.xcconfig
```

And note that an archive signed "Apple Development" cannot be uploaded — App
Store Connect wants an "Apple Distribution" identity.
