import SwiftUI

/// One Sunday: the songs, in the order they will be sung.
///
/// Every row carries its own two answers — play it, and keep it. They are
/// separate on purpose: somebody on wifi at home wants both, and somebody with
/// three bars on a bus wants only the first.
struct PlanView: View {
    let plan: Plan

    @EnvironmentObject private var state: AppState
    @EnvironmentObject private var downloads: Downloads
    @EnvironmentObject private var player: Player

    @State private var showingWords: Song?

    private var held: Int { plan.playableSongs.filter { downloads.has($0.id) }.count }
    private var complete: Bool { !plan.playableSongs.isEmpty && held == plan.playableSongs.count }

    var body: some View {
        List {
            Section {
                if complete {
                    Label("Ready to practise with no signal", systemImage: "checkmark.circle.fill")
                        .foregroundStyle(.green)
                    Button("Remove from this phone", role: .destructive) {
                        player.stop()
                        downloads.remove(plan: plan)
                    }
                } else {
                    Button {
                        Task { await downloadAll() }
                    } label: {
                        Label(
                            held > 0
                                ? "Download the rest (\(plan.playableSongs.count - held))"
                                : "Download this plan",
                            systemImage: "arrow.down.circle"
                        )
                    }
                    .disabled(!downloads.working.isEmpty)
                }
            }

            Section("Songs") {
                ForEach(Array(plan.songs.enumerated()), id: \.element.id) { index, song in
                    row(index: index, song: song)
                }
            }
        }
        .navigationTitle(plan.when)
        .navigationBarTitleDisplayMode(.inline)
        .safeAreaInset(edge: .bottom) { PlayerBar() }
        .sheet(item: $showingWords) { song in
            WordsView(song: song)
        }
    }

    private func row(index: Int, song: Song) -> some View {
        HStack(spacing: 12) {
            Text("\(index + 1)")
                .font(.footnote.monospacedDigit())
                .foregroundStyle(.tertiary)
                .frame(width: 16, alignment: .trailing)

            Button {
                if player.current?.id == song.id {
                    player.toggle()
                } else {
                    player.play(song, within: plan)
                }
            } label: {
                Image(
                    systemName: player.current?.id == song.id && player.isPlaying
                        ? "pause.circle.fill"
                        : "play.circle.fill"
                )
                .font(.title)
                .foregroundStyle(song.playable ? Color.accentColor : Color.secondary)
            }
            .buttonStyle(.plain)
            .disabled(!song.playable)

            VStack(alignment: .leading, spacing: 2) {
                Text(song.title)
                    .font(.body.weight(player.current?.id == song.id ? .semibold : .regular))
                    .lineLimit(1)
                if !song.subtitle.isEmpty {
                    Text(song.subtitle)
                        .font(.caption)
                        .foregroundStyle(.secondary)
                        .lineLimit(1)
                }
            }

            Spacer(minLength: 4)

            if !song.lyrics.isEmpty {
                Button {
                    showingWords = song
                } label: {
                    Image(systemName: "text.alignleft").foregroundStyle(.secondary)
                }
                .buttonStyle(.plain)
            }

            downloadControl(for: song)
        }
        .padding(.vertical, 2)
    }

    @ViewBuilder
    private func downloadControl(for song: Song) -> some View {
        if !song.playable {
            // A recording that lives somewhere else can't be kept here, and
            // saying so beats a button that would always fail.
            Text(song.sourceUrl == nil ? "—" : "Link")
                .font(.caption)
                .foregroundStyle(.secondary)
        } else if downloads.working.contains(song.id) {
            ProgressView()
        } else if downloads.has(song.id) {
            Button {
                if player.current?.id == song.id { player.stop() }
                downloads.remove(song.id)
            } label: {
                Image(systemName: "checkmark.circle.fill").foregroundStyle(.green)
            }
            .buttonStyle(.plain)
        } else {
            Button {
                Task { await downloads.download(song: song, church: state.church) }
            } label: {
                Image(systemName: "arrow.down.circle").foregroundStyle(Color.accentColor)
            }
            .buttonStyle(.plain)
        }
    }

    private func downloadAll() async {
        for song in plan.playableSongs where !downloads.has(song.id) {
            await downloads.download(song: song, church: state.church)
        }
    }
}

/// The words, for reading off a stand.
struct WordsView: View {
    let song: Song
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 20) {
                    ForEach(Array(song.lyrics.enumerated()), id: \.offset) { _, lines in
                        Text(lines.joined(separator: "\n"))
                            .font(.body)
                            .frame(maxWidth: .infinity, alignment: .leading)
                    }
                }
                .padding()
            }
            .navigationTitle(song.title)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button("Done") { dismiss() }
                }
            }
        }
    }
}
