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

    func file(for songId: String) -> URL {
        folder.appending(path: "\(songId).audio")
    }

    func has(_ songId: String) -> Bool { held.contains(songId) }

    private func rescan() {
        let names = (try? FileManager.default.contentsOfDirectory(atPath: folder.path())) ?? []
        held = Set(names.compactMap { name in
            name.hasSuffix(".audio") ? String(name.dropLast(".audio".count)) : nil
        })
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

            let destination = file(for: song.id)
            try? FileManager.default.removeItem(at: destination)
            try FileManager.default.moveItem(at: temporary, to: destination)
            held.insert(song.id)
        } catch {
            // Left absent rather than half-written: the row goes back to
            // offering a download, which is the truth.
            try? FileManager.default.removeItem(at: file(for: song.id))
        }
    }

    func remove(_ songId: String) {
        try? FileManager.default.removeItem(at: file(for: songId))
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
