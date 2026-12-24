import SwiftUI
import AVFoundation
import UIKit

/// ChurchViewer — Practice.
///
/// For whoever has to play the songs, not whoever runs the service. A separate
/// app from the remote for that reason alone: a guitarist learning their part
/// on a Thursday will never install something called "Remote".
@main
struct ChurchViewerPracticeApp: App {
    @StateObject private var settings = PracticeSettings()

    init() {
        // Playback, so a recording keeps going when the screen locks and the
        // phone goes on a music stand. Without this the song stops at exactly
        // the moment somebody picks their instrument up.
        try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .default)
        try? AVAudioSession.sharedInstance().setActive(true)
    }

    var body: some Scene {
        WindowGroup {
            PracticeRootView(settings: settings)
        }
    }
}

private struct PracticeRootView: View {
    @ObservedObject var settings: PracticeSettings

    @State private var reloadToken = 0
    @State private var showingSettings = false

    var body: some View {
        Group {
            if let url = settings.url {
                PracticeWebView(url: url, reloadToken: reloadToken)
                    .ignoresSafeArea(.container, edges: .bottom)
                    .overlay(alignment: .topTrailing) {
                        // Small and out of the way: this is opened once, by
                        // somebody who mistyped their church.
                        Button {
                            showingSettings = true
                        } label: {
                            Image(systemName: "gearshape")
                                .font(.system(size: 16, weight: .semibold))
                                .padding(10)
                                .background(.ultraThinMaterial, in: Circle())
                        }
                        .padding(.trailing, 12)
                        .padding(.top, 6)
                        .accessibilityLabel("Settings")
                    }
                    // Words on a stand are read for as long as somebody is
                    // playing, and nobody has a free hand to wake the phone.
                    .onAppear { UIApplication.shared.isIdleTimerDisabled = true }
                    .onDisappear { UIApplication.shared.isIdleTimerDisabled = false }
            } else {
                PracticeSetUpView(settings: settings) { reloadToken += 1 }
            }
        }
        .sheet(isPresented: $showingSettings) {
            PracticeSetUpView(settings: settings, isSheet: true) {
                reloadToken += 1
                showingSettings = false
            }
        }
    }
}
