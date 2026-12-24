import Foundation

/// Talking to the church's own address.
///
/// Sessions are cookies, the same ones the website uses — `URLSession` keeps
/// them in the shared cookie store, so signing in once is all the app ever does
/// about credentials. It never holds a password after the request that used it,
/// and never invents a token scheme of its own.
enum Api {
    static let rootDomain = "churchviewer.com"

    enum Failure: LocalizedError {
        case notSignedIn
        case message(String)
        case offline
        /// The church's site answered, but knows nothing about the player.
        case serverTooOld

        var errorDescription: String? {
            switch self {
            case .notSignedIn: "Signed out — sign in again."
            case .offline: "No connection."
            case .serverTooOld:
                "This church's site hasn't been updated for the player yet, so there's "
                    + "nothing here to sign in to. Whoever looks after it needs to deploy "
                    + "the latest version."
            case .message(let text): text
            }
        }
    }

    static func base(_ church: String) -> URL? {
        URL(string: "https://\(church).\(rootDomain)")
    }

    /// The recording, at an address that does not expire — see the route's own
    /// note on why this is proxied rather than pointing at the bucket.
    static func audioURL(church: String, songId: String) -> URL? {
        base(church)?.appending(path: "/api/practice/\(songId)/audio")
    }

    private static func decodedError(_ data: Data) -> String? {
        struct Problem: Codable { let error: String? }
        return try? JSONDecoder().decode(Problem.self, from: data).error
    }

    /// `signingIn` changes what a 401 means. Everywhere else it is a session
    /// that has run out and the app should ask again; on the sign-in request
    /// itself it is simply the wrong password, and telling somebody they have
    /// been "signed out" while they are trying to sign in is nonsense.
    private static func send(_ request: URLRequest, signingIn: Bool = false) async throws -> Data {
        let (data, response): (Data, URLResponse)
        do {
            (data, response) = try await URLSession.shared.data(for: request)
        } catch {
            throw Failure.offline
        }

        guard let http = response as? HTTPURLResponse else { throw Failure.message("No answer.") }
        if http.statusCode == 401 {
            if signingIn {
                throw Failure.message(decodedError(data) ?? "That email and password don't match.")
            }
            throw Failure.notSignedIn
        }

        // A 404 from a site that is plainly there means the routes are missing,
        // not that the password was wrong. Saying "that didn't work" to somebody
        // typing a correct password sends them round in circles — as it did.
        if http.statusCode == 404 { throw Failure.serverTooOld }

        guard (200..<300).contains(http.statusCode) else {
            throw Failure.message(decodedError(data) ?? "That didn't work.")
        }

        // The routes answer JSON. HTML here is a page where an answer should be,
        // which is the same story: this site doesn't have the player.
        let kind = http.value(forHTTPHeaderField: "Content-Type") ?? ""
        guard kind.contains("json") else { throw Failure.serverTooOld }

        return data
    }

    static func signIn(church: String, email: String, password: String) async throws -> Account {
        guard let url = base(church)?.appending(path: "/api/player/session") else {
            throw Failure.message("That church name doesn't look right.")
        }

        var request = URLRequest(url: url)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try JSONEncoder().encode(["email": email, "password": password])

        return try JSONDecoder().decode(
            Account.self,
            from: try await send(request, signingIn: true)
        )
    }

    /// Whoever is already signed in on this device, or nothing.
    static func account(church: String) async throws -> Account {
        guard let url = base(church)?.appending(path: "/api/player/session") else {
            throw Failure.notSignedIn
        }
        return try JSONDecoder().decode(Account.self, from: try await send(URLRequest(url: url)))
    }

    static func signOut(church: String) async {
        guard let url = base(church)?.appending(path: "/api/player/session") else { return }
        var request = URLRequest(url: url)
        request.httpMethod = "DELETE"
        _ = try? await send(request)
    }

    static func plans(church: String) async throws -> PlansResponse {
        guard
            var parts = URLComponents(
                url: base(church)?.appending(path: "/api/player/plans") ?? URL(filePath: "/"),
                resolvingAgainstBaseURL: false
            )
        else { throw Failure.message("That church name doesn't look right.") }

        parts.queryItems = [URLQueryItem(name: "church", value: church)]
        guard let url = parts.url else { throw Failure.message("That church name doesn't look right.") }

        return try JSONDecoder().decode(PlansResponse.self, from: try await send(URLRequest(url: url)))
    }
}
