import Foundation
import WebKit

/// One sign-in, both modes.
///
/// The two halves of this app reach the server by different roads. Remote is a
/// web view, so its session cookie lives in `WKWebsiteDataStore`. Songs talks
/// to the server directly, so `URLSession` looks in `HTTPCookieStorage`. Same
/// cookie, same server, two jars that never see each other — which is why
/// signing in on one side used to leave the other still asking.
///
/// So the cookie is carried across, both ways: whichever half somebody signs in
/// on, the other is signed in too. Nothing is stored anywhere new — this only
/// moves a cookie the app already holds from one of Apple's stores to the
/// other.
/// Main actor throughout: `WKWebsiteDataStore.default()` may only be touched on
/// the main thread, and a `nonisolated async` function hops straight off it —
/// which is a crash inside WebKit's own initialisation, not a warning.
@MainActor
enum Session {
    /// The name the server issues — see `SESSION_COOKIE` in `src/lib/auth/session.ts`.
    static let cookieName = "cv_session"

    private static var webStore: WKHTTPCookieStore {
        WKWebsiteDataStore.default().httpCookieStore
    }

    /// What the web view knows, handed to the native side.
    ///
    /// Called on the way into Songs: somebody has usually just signed in on the
    /// run sheet, and this is what makes that count.
    static func adoptFromWebView() async {
        for cookie in await webStore.allCookies() where cookie.name == cookieName {
            HTTPCookieStorage.shared.setCookie(cookie)
        }
    }

    /// And the other way, so signing in on Songs signs the run sheet in too.
    static func publishToWebView() async {
        for cookie in HTTPCookieStorage.shared.cookies ?? [] where cookie.name == cookieName {
            await webStore.setCookie(cookie)
        }
    }

    /// Signing out means signing out. The server has already dropped the
    /// session row by this point, so leaving a copy in the web view would only
    /// produce a remote that looks signed in and isn't.
    static func clearEverywhere() async {
        for cookie in await webStore.allCookies() where cookie.name == cookieName {
            await webStore.deleteCookie(cookie)
        }
        for cookie in HTTPCookieStorage.shared.cookies ?? [] where cookie.name == cookieName {
            HTTPCookieStorage.shared.deleteCookie(cookie)
        }
    }
}
