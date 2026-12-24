import SwiftUI

/// ChurchViewer Player.
///
/// For whoever has to play the songs. Link the church once, sign in once, then
/// it is the Sundays coming up and the songs on each — download a set and it
/// plays with no signal at all.
@main
struct ChurchViewerPlayerApp: App {
    @StateObject private var state = AppState()
    @StateObject private var downloads = Downloads()
    @StateObject private var player = Player()

    var body: some Scene {
        WindowGroup {
            RootView()
                .environmentObject(state)
                .environmentObject(downloads)
                .environmentObject(player)
                .task {
                    player.use(church: state.church, downloads: downloads)
                    await state.restore()
                }
        }
    }
}

/// Where the app is: which church, who is signed in, and what they are singing.
@MainActor
final class AppState: ObservableObject {
    @Published var church: String {
        didSet { UserDefaults.standard.set(church, forKey: "church") }
    }
    @Published var account: Account?
    @Published var plans: [Plan] = []
    @Published var loading = false
    @Published var problem: String?

    init() {
        church = UserDefaults.standard.string(forKey: "church") ?? ""
    }

    var hasChurch: Bool { !church.isEmpty }

    /// The church's name out of anything somebody might paste — a name, a host,
    /// or the whole link a worship leader sent them.
    ///
    /// A typed name is put through the same rule the server used when it made
    /// the address, so "City Church" and "city-church" reach the same place.
    /// Without that a space survives into a hostname, and the request fails
    /// with something that reads like the church not existing.
    static func name(in typed: String) -> String {
        var text = typed.trimmingCharacters(in: .whitespacesAndNewlines)
        if let range = text.range(of: "://") { text = String(text[range.upperBound...]) }
        if let slash = text.firstIndex(of: "/") { text = String(text[..<slash]) }

        // A host was pasted: its first label is already an address, so it is
        // taken as it stands rather than re-slugified.
        if text.contains(".") {
            let first = text.lowercased().split(separator: ".").first.map(String.init) ?? ""
            return first == "www" ? "" : first
        }

        return slug(text)
    }

    /// The same shape as `slugify` in `src/lib/tenant.ts`.
    static func slug(_ input: String) -> String {
        let lowered = input.folding(options: .diacriticInsensitive, locale: .current).lowercased()
        let allowed = Set("abcdefghijklmnopqrstuvwxyz0123456789")

        var out = ""
        var pendingDash = false
        for character in lowered {
            if allowed.contains(character) {
                if pendingDash && !out.isEmpty { out.append("-") }
                pendingDash = false
                out.append(character)
            } else {
                pendingDash = true
            }
        }
        return String(out.prefix(40))
    }

    /// Opening where it was left: the session cookie usually outlives the app
    /// being closed, so most mornings this skips straight past signing in.
    func restore() async {
        guard hasChurch else { return }
        account = try? await Api.account(church: church)
        if account != nil { await load() }
    }

    func signIn(email: String, password: String) async {
        loading = true
        problem = nil
        defer { loading = false }

        do {
            account = try await Api.signIn(church: church, email: email, password: password)
            await load()
        } catch {
            problem = error.localizedDescription
        }
    }

    func signOut() async {
        await Api.signOut(church: church)
        account = nil
        plans = []
    }

    func load() async {
        loading = true
        problem = nil
        defer { loading = false }

        do {
            plans = try await Api.plans(church: church).plans
        } catch Api.Failure.notSignedIn {
            account = nil
        } catch {
            // A phone with no signal keeps whatever it last knew rather than
            // showing an empty list, which reads as "no songs this week".
            if plans.isEmpty { problem = error.localizedDescription }
        }
    }
}

private struct RootView: View {
    @EnvironmentObject private var state: AppState

    var body: some View {
        if !state.hasChurch {
            LinkChurchView()
        } else if state.account == nil {
            SignInView()
        } else {
            PlansView()
        }
    }
}
