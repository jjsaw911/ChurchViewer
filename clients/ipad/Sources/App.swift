import SwiftUI
import WebKit
import UIKit

/// ChurchViewer — one app, two jobs.
///
/// **Remote** drives the display during a service: next, back, blank, jump to a
/// song. **Songs** is the same church's plans to practise from during the week —
/// the set list, downloaded, playing with no signal.
///
/// Together rather than apart because they are the same people more often than
/// not: whoever runs Sunday morning is frequently also playing in the band on
/// Thursday, and two apps meant two icons, two setups and two sign-ins for one
/// church. The mode is a button; nothing else about either job changed.
enum Mode: String {
    case remote
    case songs
}

@main
struct ChurchViewerRemoteApp: App {
    @StateObject private var settings = Settings()
    @StateObject private var practice = AppState()
    @StateObject private var downloads = Downloads()
    @StateObject private var player = Player()

    /// Which mode it opened in — remembered, because somebody who practises on
    /// Thursday opens it again on Thursday, not on Sunday.
    @AppStorage("mode") private var stored = Mode.remote.rawValue

    private var mode: Mode { Mode(rawValue: stored) ?? .remote }

    var body: some Scene {
        WindowGroup {
            Group {
                switch mode {
                case .remote:
                    RemoteView(settings: settings, toSongs: { stored = Mode.songs.rawValue })
                case .songs:
                    PracticeRoot(toRemote: { stored = Mode.remote.rawValue })
                }
            }
            .environmentObject(practice)
            .environmentObject(downloads)
            .environmentObject(player)
            // One church for both jobs. The remote asked for it first and
            // stores it under the same key, so switching modes never asks
            // again — and changing it in one place changes it in both.
            .task(id: settings.church) {
                let name = Settings.name(in: settings.church)
                if practice.church != name {
                    practice.church = name
                    practice.account = nil
                }
                player.use(church: name, downloads: downloads)
                await practice.restore()
            }
            // A service is an hour long and an operator's hands are busy;
            // the screen going to sleep mid-song is not acceptable. The same
            // is true of words on a music stand.
            .onAppear { UIApplication.shared.isIdleTimerDisabled = true }
            .onDisappear { UIApplication.shared.isIdleTimerDisabled = false }
        }
    }
}

/// Practice, inside the remote: sign in if needed, then the Sundays.
///
/// No "which church" step of its own — the remote already asked, and asking a
/// second time for the same answer is how somebody ends up with the app
/// pointed at two different churches.
private struct PracticeRoot: View {
    let toRemote: () -> Void
    @EnvironmentObject private var practice: AppState

    var body: some View {
        content
            // Whoever signed in on the run sheet is signed in here. Run on the
            // way into Songs rather than once at launch, because the usual
            // order is: open the remote, sign in there, then come looking for
            // the songs.
            .task(id: practice.church) {
                await Session.adoptFromWebView()
                if practice.account == nil { await practice.restore() }
            }
    }

    @ViewBuilder
    private var content: some View {
        if practice.church.isEmpty {
            VStack(spacing: 16) {
                Text("Which church?").font(.title2.weight(.semibold))
                Text("Set it in Remote first — the two modes share it.")
                    .foregroundStyle(.secondary)
                Button("Back to Remote", action: toRemote).buttonStyle(.borderedProminent)
            }
            .padding(40)
        } else if practice.account == nil {
            SignInView(toRemote: toRemote)
        } else {
            PlansView(toRemote: toRemote)
        }
    }
}

private struct RemoteView: View {
    @ObservedObject var settings: Settings
    let toSongs: () -> Void

    @State private var webView: WKWebView?
    /// Where the app has been sent since it opened; nil means the stored address.
    @State private var current: URL?
    @State private var reloadToken = 0
    @State private var showingSettings = false
    @State private var status = LiveStatus()
    @Environment(\.scenePhase) private var phase

    var body: some View {
        Group {
            if let url = settings.url {
                VStack(spacing: 0) {
                    RunSheetWebView(
                        url: current ?? url,
                        reloadToken: reloadToken,
                        onReady: { webView = $0 },
                        onStatus: { status = $0 }
                    )
                    ControlBar(
                        status: status,
                        onBack: { PageKeys.press("ArrowLeft", in: webView) },
                        onNext: { PageKeys.press("ArrowRight", in: webView) },
                        onPlay: { PageKeys.press("p", in: webView) },
                        onBlank: { PageKeys.press("b", in: webView) },
                        onPlans: {
                            // Somewhere to get back to. Without it, moving from
                            // last Sunday's service to this one means retyping
                            // an address into settings.
                            current = settings.plansURL
                            reloadToken += 1
                        },
                        onSettings: { showingSettings = true },
                        onSongs: toSongs
                    )
                }
                .ignoresSafeArea(.keyboard)
            } else {
                SetupView(settings: settings)
            }
        }
        .sheet(isPresented: $showingSettings) {
            SettingsView(settings: settings, onReload: { reloadToken += 1 })
        }
        // Picked up again after being put down.
        //
        // An app in the background has its connections closed under it by iOS,
        // and the page has no way to notice — so it comes back showing whatever
        // was true when it was put down, which during a service is a remote
        // quietly describing the wrong song. Loading it again asks the server
        // what is actually on the screen, which is the only thing worth
        // trusting.
        .onChange(of: phase) { _, now in
            if now == .active { reloadToken += 1 }
        }
    }
}

/// The buttons, along the bottom where a thumb already is.
///
/// Native rather than part of the page: they must be reachable while the list
/// above is being scrolled, they must not move when it does, and they have to
/// be hittable without looking — this gets used one-handed, in a dark room, by
/// somebody also watching a band.
///
/// Six of the same button. Same size, same shape, same colour, and a symbol
/// rather than a word — the ones every phone already uses, so the bar reads at
/// a glance and in any language. What changes with state is the symbol itself:
/// play becomes pause while a song runs, and the crossed-out eye fills in while
/// the screen is blank. A row of competing colours is unreadable at a glance,
/// and a glance is all this gets.
private struct ControlBar: View {
    let status: LiveStatus
    let onBack: () -> Void
    let onNext: () -> Void
    let onPlay: () -> Void
    let onBlank: () -> Void
    let onPlans: () -> Void
    let onSettings: () -> Void
    /// Out of the service and into the week: the songs, to practise.
    let onSongs: () -> Void

    @Environment(\.horizontalSizeClass) private var width

    private var narrow: Bool { width == .compact }
    private var height: CGFloat { 64 }

    var body: some View {
        HStack(spacing: 8) {
            key("list.bullet", "Plans", action: onPlans)
            key("gearshape", "Settings", action: onSettings)
            key("chevron.left", "Back", action: onBack)
            key("chevron.right", "Next", action: onNext)

            key(
                status.playing ? "pause.fill" : "play.fill",
                status.playing ? "Pause" : "Play",
                action: onPlay
            )
            .opacity(status.canPlay ? 1 : 0.35)
            .disabled(!status.canPlay)

            key(
                status.blank ? "eye.slash.fill" : "eye.slash",
                status.blank ? "Blanked" : "Blank",
                action: onBlank
            )

            key("music.note.list", "Songs", action: onSongs)
        }
        .padding(.horizontal, narrow ? 8 : 16)
        .padding(.vertical, 10)
        .background(.bar)
        .animation(.easeOut(duration: 0.15), value: status)
    }

    /// One button. There is only one kind.
    private func key(
        _ symbol: String,
        _ label: String,
        action: @escaping () -> Void
    ) -> some View {
        Button(action: action) {
            VStack(spacing: 3) {
                Image(systemName: symbol)
                    .font(.system(size: 22, weight: .semibold))
                // The word under the symbol rather than instead of it: the
                // symbol is what gets recognised, the word is what settles it
                // the first time somebody uses this.
                Text(label)
                    .font(.system(size: 11, weight: .medium))
                    .lineLimit(1)
                    .minimumScaleFactor(0.8)
            }
            .foregroundStyle(.primary)
            .frame(maxWidth: .infinity, minHeight: height)
            .background(
                RoundedRectangle(cornerRadius: 14, style: .continuous)
                    .fill(Color.secondary.opacity(0.14))
            )
        }
        .buttonStyle(.plain)
        .accessibilityLabel(label)
    }
}

/// What the iPad shows before anybody has told it which service it's driving.
private struct SetupView: View {
    @ObservedObject var settings: Settings
    @State private var typed = ""

    var body: some View {
        VStack(spacing: 20) {
            Image(systemName: "slider.horizontal.3")
                .font(.system(size: 52))
                .foregroundStyle(.secondary)

            Text("ChurchViewer Remote").font(.largeTitle.weight(.semibold))

            Text(
                "Your church's name. It opens on the list of plans, and you'll be asked "
                + "to sign in once."
            )
            .font(.body)
            .foregroundStyle(.secondary)
            .multilineTextAlignment(.center)
            .frame(maxWidth: 520)

            // The name and nothing else. The rest of the address is the same
            // for every church, so it's printed rather than typed.
            HStack(spacing: 6) {
                TextField("yourchurch", text: $typed)
                    .textFieldStyle(.roundedBorder)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
                    .keyboardType(.asciiCapable)
                    .submitLabel(.go)
                    .onSubmit(connect)

                Text(".\(Settings.rootDomain)")
                    .font(.body)
                    .foregroundStyle(.secondary)
            }
            .frame(maxWidth: 520)

            Button("Connect", action: connect)
                .buttonStyle(.borderedProminent)
                .controlSize(.large)
                .disabled(Settings.name(in: typed).isEmpty)
        }
        .padding(40)
    }

    private func connect() {
        let name = Settings.name(in: typed)
        if !name.isEmpty { settings.church = name }
    }
}
