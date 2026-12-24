import Foundation

/// Recordings kept on the phone.
///
/// Files in Application Support, named by song id — not by URL, and not in
/// Caches. The id is the thing that doesn't change when a signed bucket URL
/// expires, and Caches is a directory iOS empties whenever it wants room, which
/// is the one thing a practice download must survive.
@MainActor
final class Downloads: ObservableObject {
    /// Song ids currently on this device, so a list can be drawn without
    /// asking the file system once per row.
    @Published private(set) var held: Set<String> = []
    /// Song ids being fetched right now.
    @Published private(set) var working: Set<String> = []

    private let folder: URL

    init() {
        let support = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        folder = support.appending(path: "Recordings", directoryHint: .isDirectory)
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)

        // Excluded from iCloud backup: these are re-downloadable copies of the
        // church's own files, and nobody wants a worship set in their backup.
        var flagged = folder
        var values = URLResourceValues()
        values.isExcludedFromBackup = true
        try? flagged.setResourceValues(values)

        rescan()
    }

    /**
     Where a song's recording is, if it is here.

     The extension matters and is not decoration: AVFoundation picks its
     decoder from it, and a perfectly good MP3 saved as `.audio` is one it
     refuses to open. So the name carries the type the server sent, and finding
     a song again means looking for `<id>.<anything>`.
     */
    func file(for songId: String) -> URL? {
        let names = (try? FileManager.default.contentsOfDirectory(atPath: folder.path())) ?? []
        guard let name = names.first(where: { $0.hasPrefix("\(songId).") }) else { return nil }
        return folder.appending(path: name)
    }

    /// The usual suspects, and mp3 when the server doesn't say.
    private func fileExtension(for mime: String?) -> String {
        switch (mime ?? "").split(separator: ";").first?.trimmingCharacters(in: .whitespaces) {
        case "audio/mp4", "audio/x-m4a", "audio/aac": "m4a"
        case "audio/wav", "audio/x-wav": "wav"
        case "audio/ogg": "ogg"
        default: "mp3"
        }
    }

    func has(_ songId: String) -> Bool { held.contains(songId) }

    private func rescan() {
        // Anything saved by an older build under the meaningless `.audio` name
        // is renamed rather than re-downloaded. It was always a real recording;
        // only the name stopped it playing.
        let existing = (try? FileManager.default.contentsOfDirectory(atPath: folder.path())) ?? []
        for name in existing where name.hasSuffix(".audio") {
            let id = String(name.dropLast(".audio".count))
            try? FileManager.default.moveItem(
                at: folder.appending(path: name),
                to: folder.appending(path: "\(id).mp3")
            )
        }

        let names = (try? FileManager.default.contentsOfDirectory(atPath: folder.path())) ?? []
        held = Set(names.compactMap { $0.split(separator: ".").first.map(String.init) })
    }

    /// Fetch one recording and keep it. Already-held songs cost nothing.
    func download(song: Song, church: String) async {
        guard song.playable, !held.contains(song.id), !working.contains(song.id) else { return }
        guard let url = Api.audioURL(church: church, songId: song.id) else { return }

        working.insert(song.id)
        defer { working.remove(song.id) }

        do {
            let (temporary, response) = try await URLSession.shared.download(from: url)
            guard
                let http = response as? HTTPURLResponse,
                (200..<300).contains(http.statusCode)
            else { return }

            let destination = folder.appending(
                path: "\(song.id).\(fileExtension(for: http.value(forHTTPHeaderField: "Content-Type")))"
            )
            if let stale = file(for: song.id) { try? FileManager.default.removeItem(at: stale) }
            try FileManager.default.moveItem(at: temporary, to: destination)
            held.insert(song.id)
        } catch {
            // Left absent rather than half-written: the row goes back to
            // offering a download, which is the truth.
            if let half = file(for: song.id) { try? FileManager.default.removeItem(at: half) }
        }
    }

    func remove(_ songId: String) {
        if let there = file(for: songId) { try? FileManager.default.removeItem(at: there) }
        held.remove(songId)
    }

    func remove(plan: Plan) {
        for song in plan.songs { remove(song.id) }
    }

    /// Roughly how much room the recordings take, for the line that says so.
    var bytes: Int64 {
        let names = (try? FileManager.default.contentsOfDirectory(atPath: folder.path())) ?? []
        return names.reduce(into: Int64(0)) { total, name in
            let path = folder.appending(path: name).path()
            let size = (try? FileManager.default.attributesOfItem(atPath: path)[.size]) as? Int64
            total += size ?? 0
        }
    }
}
