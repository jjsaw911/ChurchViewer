import SwiftUI
import WebKit

/// The practice page, in the app.
///
/// The page is the app — it lists the songs, downloads them and plays them.
/// This supplies the things a Safari tab is bad at, and for practice they are
/// the whole point:
///
///   - **`limitsNavigationsToAppBoundDomains`.** Without it a web view gets no
///     service worker, and with no service worker the page will not open
///     without a signal — which is the one thing the app exists for. It is why
///     `WKAppBoundDomains` is in the Info.plist.
///   - **Storage that lasts.** An installed app's storage is not evicted the
///     way a website's is after a stretch of not being opened.
///
/// A consequence worth knowing: an app-bound web view may only navigate within
/// the listed domains. Anything else — a recording hosted elsewhere — is handed
/// to Safari rather than opened here.
struct PracticeWebView: UIViewRepresentable {
    let url: URL
    let reloadToken: Int

    func makeUIView(context: Context) -> WKWebView {
        let configuration = WKWebViewConfiguration()
        configuration.websiteDataStore = .default()
        // Names this app in the user agent, so the site can leave out what
        // makes no sense in here — "register your church" to somebody who is
        // holding one church's app. Nothing about access hangs off it.
        configuration.applicationNameForUserAgent = "ChurchViewerPractice"
        configuration.allowsInlineMediaPlayback = true
        // Pressing play is already a gesture; this stops the web view
        // second-guessing one it has decided doesn't count.
        configuration.mediaTypesRequiringUserActionForPlayback = []
        configuration.limitsNavigationsToAppBoundDomains = true

        let view = WKWebView(frame: .zero, configuration: configuration)
        view.navigationDelegate = context.coordinator
        view.allowsBackForwardNavigationGestures = true
        view.load(URLRequest(url: url))
        return view
    }

    func updateUIView(_ view: WKWebView, context: Context) {
        if context.coordinator.reloadToken != reloadToken {
            context.coordinator.reloadToken = reloadToken
            view.load(URLRequest(url: url))
            return
        }

        if context.coordinator.loadedURL != url {
            context.coordinator.loadedURL = url
            view.load(URLRequest(url: url))
        }
    }

    func makeCoordinator() -> Coordinator { Coordinator(url: url, reloadToken: reloadToken) }

    final class Coordinator: NSObject, WKNavigationDelegate {
        var loadedURL: URL
        var reloadToken: Int

        init(url: URL, reloadToken: Int) {
            self.loadedURL = url
            self.reloadToken = reloadToken
        }

        /// Anything off the church's own site opens in Safari. An app-bound web
        /// view would refuse it anyway; this makes the refusal useful.
        func webView(
            _ webView: WKWebView,
            decidePolicyFor action: WKNavigationAction,
            decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
        ) {
            guard
                let target = action.request.url,
                let host = target.host,
                host.hasSuffix(PracticeSettings.rootDomain)
            else {
                if let target = action.request.url, action.navigationType == .linkActivated {
                    UIApplication.shared.open(target)
                }
                decisionHandler(.cancel)
                return
            }
            decisionHandler(.allow)
        }
    }
}
