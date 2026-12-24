import Foundation
import AVFoundation
import MediaPlayer

/// Playing a set, in order.
///
/// A plan is a playlist, not a pile of files: pressing play on the first song
/// works through the morning the way the morning will. That is why this holds
/// the queue rather than each row holding its own player.
///
/// It plays what is on the phone whenever there is a copy — faster, costs
/// nobody any data, and the only thing that works with no signal at all.
@MainActor
final class Player: NSObject, ObservableObject {
    @Published private(set) var current: Song?
    @Published private(set) var isPlaying = false
    @Published private(set) var progress: Double = 0
    @Published private(set) var duration: Double = 0
    /// Set when a song failed to start, for whoever is staring at a silent phone.
    @Published var problem: String?

    private var player: AVPlayer?
    private var queue: [Song] = []
    private var church = ""
    private var downloads: Downloads?
    private var ticker: Any?

    override init() {
        super.init()
        // Playback, so a recording keeps going when the screen locks and the
        // phone goes on a music stand — the moment somebody picks an
        // instrument up is exactly when a paused song is useless.
        try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .default)
        try? AVAudioSession.sharedInstance().setActive(true)
        wireRemoteControls()
    }

    func use(church: String, downloads: Downloads) {
        self.church = church
        self.downloads = downloads
    }

    /// Start a set at one song. Everything after it is queued behind.
    func play(_ song: Song, within plan: Plan) {
        queue = plan.playableSongs
        start(song)
    }

    private func start(_ song: Song) {
        guard let source = source(for: song) else { return }

        stopTicking()
        player = AVPlayer(playerItem: playerItem(for: source))
        current = song
        duration = Double(song.durationSeconds)
        progress = 0
        problem = nil

        guard let item = player?.currentItem else { return }

        NotificationCenter.default.addObserver(
            self,
            selector: #selector(reachedEnd),
            name: .AVPlayerItemDidPlayToEndTime,
            object: item
        )
        // A song that fails to load should say so. Silence looks identical to
        // a song that is simply quiet, and somebody will sit waiting for it.
        NotificationCenter.default.addObserver(
            self,
            selector: #selector(failedToPlay),
            name: .AVPlayerItemFailedToPlayToEndTime,
            object: item
        )

        player?.play()
        isPlaying = true
        startTicking()
        describeToTheSystem()
    }

    /**
     One song, ready to play.

     A file off the phone needs nothing. A stream needs the session cookie
     handed to it by name: `AVURLAsset` does not read `HTTPCookieStorage` the
     way `URLSession` does, so without this the recording is fetched with no
     session at all, the server answers 404 to a request it cannot place, and
     the song simply never starts.
     */
    private func playerItem(for source: URL) -> AVPlayerItem {
        guard !source.isFileURL else { return AVPlayerItem(url: source) }

        let cookies = HTTPCookieStorage.shared.cookies(for: source) ?? []
        let asset = AVURLAsset(url: source, options: [AVURLAssetHTTPCookiesKey: cookies])
        return AVPlayerItem(asset: asset)
    }

    /// The copy on the phone if there is one, the church's address if not.
    private func source(for song: Song) -> URL? {
        if let downloads, let local = downloads.file(for: song.id) { return local }
        return Api.audioURL(church: church, songId: song.id)
    }

    func toggle() {
        guard let player else { return }
        if isPlaying {
            player.pause()
        } else {
            player.play()
        }
        isPlaying.toggle()
        describeToTheSystem()
    }

    func stop() {
        player?.pause()
        player = nil
        current = nil
        isPlaying = false
        stopTicking()
        MPNowPlayingInfoCenter.default().nowPlayingInfo = nil
    }

    /// Forward and back through the set. Back within the first few seconds of a
    /// song means the song before; later it means the top of this one, which is
    /// what every music player does and what a hand reaches for mid-verse.
    func forward() { step(1) }

    func back() {
        if progress > 3 {
            seek(to: 0)
            return
        }
        step(-1)
    }

    private func step(_ by: Int) {
        guard let current, let at = queue.firstIndex(of: current) else { return }
        let next = queue.index(at, offsetBy: by)
        if queue.indices.contains(next) {
            start(queue[next])
        } else {
            stop()
        }
    }

    func seek(to seconds: Double) {
        player?.seek(to: CMTime(seconds: seconds, preferredTimescale: 600))
        progress = seconds
        describeToTheSystem()
    }

    @objc private func reachedEnd() { step(1) }

    @objc private func failedToPlay() {
        isPlaying = false
        problem = "That recording wouldn't play. If it isn't downloaded yet, try downloading it."
    }

    private func startTicking() {
        ticker = player?.addPeriodicTimeObserver(
            forInterval: CMTime(seconds: 0.5, preferredTimescale: 600),
            queue: .main
        ) { [weak self] time in
            MainActor.assumeIsolated {
                guard let self else { return }
                self.progress = time.seconds
                if let known = self.player?.currentItem?.duration.seconds, known.isFinite, known > 0 {
                    self.duration = known
                }
            }
        }
    }

    private func stopTicking() {
        if let ticker { player?.removeTimeObserver(ticker) }
        ticker = nil
        NotificationCenter.default.removeObserver(self, name: .AVPlayerItemDidPlayToEndTime, object: nil)
    }

    /// The lock screen, the Control Centre and a car's steering wheel all drive
    /// the same three buttons. Practising means putting the phone down, so
    /// these are not a nicety.
    private func wireRemoteControls() {
        let centre = MPRemoteCommandCenter.shared()

        centre.playCommand.addTarget { [weak self] _ in
            MainActor.assumeIsolated { if self?.isPlaying == false { self?.toggle() } }
            return .success
        }
        centre.pauseCommand.addTarget { [weak self] _ in
            MainActor.assumeIsolated { if self?.isPlaying == true { self?.toggle() } }
            return .success
        }
        centre.togglePlayPauseCommand.addTarget { [weak self] _ in
            MainActor.assumeIsolated { self?.toggle() }
            return .success
        }
        centre.nextTrackCommand.addTarget { [weak self] _ in
            MainActor.assumeIsolated { self?.forward() }
            return .success
        }
        centre.previousTrackCommand.addTarget { [weak self] _ in
            MainActor.assumeIsolated { self?.back() }
            return .success
        }
    }

    private func describeToTheSystem() {
        guard let current else { return }
        MPNowPlayingInfoCenter.default().nowPlayingInfo = [
            MPMediaItemPropertyTitle: current.title,
            MPMediaItemPropertyArtist: current.author.isEmpty ? "Practice" : current.author,
            MPMediaItemPropertyPlaybackDuration: duration,
            MPNowPlayingInfoPropertyElapsedPlaybackTime: progress,
            MPNowPlayingInfoPropertyPlaybackRate: isPlaying ? 1.0 : 0.0,
        ]
    }
}
