import SwiftUI

/// Signing in, with the account the church already gave them.
struct SignInView: View {
    /// Back to driving the service. Practice is the mode you can always leave.
    let toRemote: () -> Void
    @EnvironmentObject private var state: AppState

    @State private var email = ""
    @State private var password = ""
    @FocusState private var focus: Field?

    private enum Field { case email, password }

    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            Text("Sign in")
                .font(.largeTitle.weight(.semibold))

            Text("\(state.church).\(Api.rootDomain)")
                .foregroundStyle(.secondary)

            TextField("Email", text: $email)
                .textFieldStyle(.roundedBorder)
                .textContentType(.emailAddress)
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled()
                .keyboardType(.emailAddress)
                .focused($focus, equals: .email)
                .onSubmit { focus = .password }

            SecureField("Password", text: $password)
                .textFieldStyle(.roundedBorder)
                .textContentType(.password)
                .focused($focus, equals: .password)
                .onSubmit(go)

            if let problem = state.problem {
                Text(problem)
                    .font(.footnote)
                    .foregroundStyle(.red)
            }

            Button(action: go) {
                if state.loading {
                    ProgressView().frame(maxWidth: .infinity).padding(.vertical, 8)
                } else {
                    Text("Sign in").frame(maxWidth: .infinity).padding(.vertical, 8)
                }
            }
            .buttonStyle(.borderedProminent)
            .disabled(state.loading || email.isEmpty || password.isEmpty)

            Button("Back to Remote", action: toRemote)
                .font(.footnote)

            Spacer()
        }
        .padding(24)
        .onAppear { focus = .email }
    }

    private func go() {
        Task { await state.signIn(email: email, password: password) }
    }
}
