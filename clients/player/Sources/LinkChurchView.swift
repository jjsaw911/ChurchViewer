import SwiftUI

/// Which church. Asked once, in the words somebody would actually use.
struct LinkChurchView: View {
    @EnvironmentObject private var state: AppState
    @EnvironmentObject private var player: Player
    @EnvironmentObject private var downloads: Downloads

    @State private var typed = ""
    @FocusState private var focused: Bool

    private var resolved: String { AppState.name(in: typed) }

    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            Text("Which church?")
                .font(.largeTitle.weight(.semibold))

            Text("The name your church uses — or paste the link you were sent.")
                .foregroundStyle(.secondary)

            TextField("yourchurch", text: $typed)
                .textFieldStyle(.roundedBorder)
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled()
                .keyboardType(.URL)
                .focused($focused)
                .onSubmit(link)

            if !resolved.isEmpty {
                Text("\(resolved).\(Api.rootDomain)")
                    .font(.footnote)
                    .foregroundStyle(.secondary)
            }

            Button(action: link) {
                Text("Continue").frame(maxWidth: .infinity).padding(.vertical, 8)
            }
            .buttonStyle(.borderedProminent)
            .disabled(resolved.isEmpty)

            Spacer()
        }
        .padding(24)
        .onAppear { focused = true }
    }

    private func link() {
        guard !resolved.isEmpty else { return }
        state.church = resolved
        player.use(church: resolved, downloads: downloads)
        Task { await state.restore() }
    }
}
