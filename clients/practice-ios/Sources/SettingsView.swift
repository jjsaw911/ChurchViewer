import SwiftUI

/// Which church, asked in the words somebody would use.
///
/// Not "tenant", not "URL" — the name their church already goes by. A musician
/// setting this up has been sent a link by a worship leader, so pasting the
/// whole address works too; `PracticeSettings.name(in:)` takes the church out
/// of whatever arrives.
struct PracticeSetUpView: View {
    @ObservedObject var settings: PracticeSettings
    var isSheet: Bool = false
    var onDone: () -> Void

    @State private var typed: String = ""
    @FocusState private var focused: Bool

    private var resolved: String { PracticeSettings.name(in: typed) }

    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            Text("Which church?")
                .font(.title2.weight(.semibold))

            Text("The name your church uses — or paste the link you were sent.")
                .font(.subheadline)
                .foregroundStyle(.secondary)

            TextField("yourchurch", text: $typed)
                .textFieldStyle(.roundedBorder)
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled()
                .keyboardType(.URL)
                .focused($focused)
                .onSubmit(save)

            if !resolved.isEmpty {
                Text("Opens \(resolved).\(PracticeSettings.rootDomain)/practice")
                    .font(.footnote)
                    .foregroundStyle(.secondary)
            }

            Button(action: save) {
                Text("Open the songs")
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 10)
            }
            .buttonStyle(.borderedProminent)
            .disabled(resolved.isEmpty)

            Spacer()
        }
        .padding(24)
        .onAppear {
            typed = settings.church
            focused = true
        }
    }

    private func save() {
        guard !resolved.isEmpty else { return }
        settings.church = resolved
        onDone()
    }
}
