import Foundation
import SwiftUI

/// The one thing this app needs to know: which church the songs belong to.
///
/// Deliberately the same shape as the remote's `Settings`, including reading
/// back a whole address somebody pasted. A musician setting this up is doing it
/// once, from a link a worship leader sent them, and that link is usually the
/// full address rather than the name on its own.
@MainActor
final class PracticeSettings: ObservableObject {
    /// Where every church lives. One place, so nothing else has to know it.
    static let rootDomain = "churchviewer.com"

    /// The songs for the Sundays coming up.
    static let practicePath = "/practice"

    @Published var church: String {
        didSet { UserDefaults.standard.set(church, forKey: "church") }
    }

    init() {
        church = UserDefaults.standard.string(forKey: "church") ?? ""
    }

    /**
     The church's name out of anything somebody might have typed or pasted.

     `citychurch`, `citychurch.churchviewer.com`, and the full address of the
     practice page all name the same church, and all three are things people
     actually paste in.
     */
    static func name(in typed: String) -> String {
        var text = typed.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        if let range = text.range(of: "://") { text = String(text[range.upperBound...]) }
        if let slash = text.firstIndex(of: "/") { text = String(text[..<slash]) }

        let first = text.split(separator: ".").first.map(String.init) ?? ""
        return first == "www" ? "" : first
    }

    var url: URL? {
        let name = PracticeSettings.name(in: church)
        guard !name.isEmpty else { return nil }
        return URL(string: "https://\(name).\(PracticeSettings.rootDomain)\(PracticeSettings.practicePath)")
    }

    var isConfigured: Bool { url != nil }
}
