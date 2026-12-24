import SwiftUI

/// Back, play, forward — wherever you are in the app.
///
/// The same three the lock screen offers, because they are the three a hand
/// reaches for without looking. It hides itself when nothing is playing rather
/// than sitting there empty.
struct PlayerBar: View {
    @EnvironmentObject private var player: Player

    var body: some View {
        if let song = player.current {
            VStack(spacing: 6) {
                if let problem = player.problem {
                    Text(problem)
                        .font(.caption)
                        .foregroundStyle(.red)
                        .frame(maxWidth: .infinity, alignment: .leading)
                }

                ProgressView(value: min(player.progress, max(player.duration, 1)),
                             total: max(player.duration, 1))
                    .progressViewStyle(.linear)

                HStack(spacing: 18) {
                    VStack(alignment: .leading, spacing: 1) {
                        Text(song.title).font(.subheadline.weight(.semibold)).lineLimit(1)
                        Text(clock(player.progress) + " / " + clock(player.duration))
                            .font(.caption.monospacedDigit())
                            .foregroundStyle(.secondary)
                    }

                    Spacer(minLength: 0)

                    Button { player.back() } label: {
                        Image(systemName: "backward.fill").font(.title3)
                    }
                    .accessibilityLabel("The song before")

                    Button { player.toggle() } label: {
                        Image(systemName: player.isPlaying ? "pause.fill" : "play.fill")
                            .font(.title2)
                    }
                    .accessibilityLabel(player.isPlaying ? "Pause" : "Play")

                    Button { player.forward() } label: {
                        Image(systemName: "forward.fill").font(.title3)
                    }
                    .accessibilityLabel("The next song")

                    Button { player.stop() } label: {
                        Image(systemName: "xmark").font(.footnote)
                    }
                    .accessibilityLabel("Stop")
                }
                .buttonStyle(.plain)
            }
            .padding(.horizontal, 16)
            .padding(.vertical, 10)
            .background(.bar)
        }
    }

    private func clock(_ seconds: Double) -> String {
        guard seconds.isFinite, seconds >= 0 else { return "0:00" }
        let whole = Int(seconds)
        return String(format: "%d:%02d", whole / 60, whole % 60)
    }
}
