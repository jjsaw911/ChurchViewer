import Foundation

/// One song on a plan, exactly as `/api/player/plans` sends it.
///
/// The field names match the server's on purpose — a hand-written mapping
/// between two names for the same thing is a bug waiting for the day somebody
/// renames one of them.
struct Song: Codable, Identifiable, Hashable {
    let id: String
    let slug: String
    let title: String
    let author: String
    let musicalKey: String?
    let durationSeconds: Int
    /// False when there is no recording this app can hold — a link elsewhere.
    let playable: Bool
    let sourceUrl: String?
    /// The words, a slide at a time, each slide a run of lines.
    let lyrics: [[String]]

    /// "Key of G · 4:37", or as much of it as is known.
    var subtitle: String {
        var parts: [String] = []
        if !author.isEmpty { parts.append(author) }
        if let key = musicalKey, !key.isEmpty { parts.append("Key of \(key)") }
        if durationSeconds > 0 {
            parts.append(String(format: "%d:%02d", durationSeconds / 60, durationSeconds % 60))
        }
        return parts.joined(separator: " · ")
    }
}

/// One Sunday, and what is being sung on it.
struct Plan: Codable, Identifiable, Hashable {
    let serviceId: String
    let slug: String
    let title: String
    /// `2026-08-23`, as services are dated — UTC, never a local timestamp.
    let heldOn: String
    let startsAt: String
    let songs: [Song]

    var id: String { serviceId }

    /// The date as somebody would say it. Parsed as UTC so it cannot slip a day.
    var when: String {
        let parser = DateFormatter()
        parser.dateFormat = "yyyy-MM-dd"
        parser.timeZone = TimeZone(identifier: "UTC")
        guard let date = parser.date(from: heldOn) else { return heldOn }

        let out = DateFormatter()
        out.dateStyle = .full
        out.timeZone = TimeZone(identifier: "UTC")
        return out.string(from: date)
    }

    var playableSongs: [Song] { songs.filter(\.playable) }
}

struct PlansResponse: Codable {
    struct Church: Codable {
        let slug: String
        let name: String
    }
    let church: Church
    let plans: [Plan]
}

struct Account: Codable {
    let name: String
    let email: String
}
