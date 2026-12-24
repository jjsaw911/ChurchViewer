import SwiftUI

/// The Sundays coming up. Pick one and it is that morning's songs, and nothing
/// else — which is the whole reason to choose a date first.
struct PlansView: View {
    let toRemote: () -> Void
    @EnvironmentObject private var state: AppState
    @EnvironmentObject private var downloads: Downloads
    @EnvironmentObject private var player: Player

    var body: some View {
        NavigationStack {
            Group {
                if state.plans.isEmpty {
                    ContentUnavailableView(
                        "Nothing planned yet",
                        systemImage: "calendar",
                        description: Text(
                            "When somebody plans a service with songs in it, it'll show up here."
                        )
                    )
                } else {
                    List(state.plans) { plan in
                        NavigationLink(value: plan) {
                            row(for: plan)
                        }
                    }
                    .listStyle(.insetGrouped)
                }
            }
            .navigationTitle("Practice")
            .navigationDestination(for: Plan.self) { PlanView(plan: $0) }
            .refreshable { await state.load() }
            .safeAreaInset(edge: .bottom) { PlayerBar() }
            .toolbar {
                // The way back to the service, in the same corner both modes
                // put it — this is a switch, not a menu buried in settings.
                ToolbarItem(placement: .topBarLeading) {
                    Button(action: toRemote) {
                        Label("Remote", systemImage: "slider.horizontal.3")
                    }
                }

                ToolbarItem(placement: .topBarTrailing) {
                    Menu {
                        if let account = state.account {
                            Text(account.email)
                        }
                        Button("Refresh") { Task { await state.load() } }
                        Button("Sign out", role: .destructive) {
                            Task {
                                player.stop()
                                await state.signOut()
                            }
                        }
                    } label: {
                        Image(systemName: "person.crop.circle")
                    }
                }
            }
        }
    }

    private func row(for plan: Plan) -> some View {
        let held = plan.playableSongs.filter { downloads.has($0.id) }.count
        let total = plan.playableSongs.count

        return VStack(alignment: .leading, spacing: 3) {
            Text(plan.when).font(.headline)
            HStack(spacing: 6) {
                Text("\(plan.title) · \(plan.songs.count) song\(plan.songs.count == 1 ? "" : "s")")
                    .font(.subheadline)
                    .foregroundStyle(.secondary)

                if total > 0 && held == total {
                    Label("On this phone", systemImage: "checkmark.circle.fill")
                        .labelStyle(.iconOnly)
                        .foregroundStyle(.green)
                } else if held > 0 {
                    Text("· \(held)/\(total)")
                        .font(.subheadline)
                        .foregroundStyle(.secondary)
                }
            }
        }
        .padding(.vertical, 2)
    }
}
