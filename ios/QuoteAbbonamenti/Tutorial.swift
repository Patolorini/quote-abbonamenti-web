import SwiftUI
import AVKit

/// Video "Come funziona": al primo accesso e da Impostazioni › Aiuto.
struct TutorialView: View {
    @Environment(AppStore.self) private var store
    @Environment(\.pal) private var pal
    let again: Bool
    @State private var player: AVPlayer? = Bundle.main.url(forResource: "tutorial", withExtension: "mp4").map { AVPlayer(url: $0) }
    @State private var ended = false

    var body: some View {
        let first = !again && store.data.subs.isEmpty
        VStack(spacing: 0) {
            HStack {
                Text(T("Come funziona · meno di 2 minuti")).fs(14).foregroundStyle(pal.ink2)
                Spacer()
                Button(first ? T("Salta") : T("Chiudi")) { close() }.foregroundStyle(pal.accentText)
            }.padding(.horizontal, 20).frame(minHeight: 44)
            Group {
                if let player {
                    VideoPlayer(player: player)
                        .aspectRatio(720.0 / 1280.0, contentMode: .fit)
                        .clipShape(RoundedRectangle(cornerRadius: 22, style: .continuous))
                        .shadow(color: .black.opacity(0.35), radius: 16, y: 10)
                } else {
                    Text(T("Video non disponibile")).foregroundStyle(pal.ink2)
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity).padding(.horizontal, 16).padding(.vertical, 10)
            VStack(spacing: 10) {
                Button {
                    close()
                    if first { store.tab = "abbonamenti"; store.openNewSub = true }
                } label: {
                    Text(first ? T("Aggiungi il primo abbonamento") : T("Fatto")).fs(17, .heavy)
                        .frame(maxWidth: .infinity).padding(.vertical, 15)
                        .background(pal.accent, in: RoundedRectangle(cornerRadius: 14, style: .continuous)).foregroundStyle(pal.onAccent)
                        .scaleEffect(ended ? 1.03 : 1)
                }.buttonStyle(.plain)
                Button {
                    if first { close(); store.loadSample() } else { player?.seek(to: .zero); player?.play(); ended = false }
                } label: {
                    Text(first ? T("Prova con dati di esempio") : T("Guarda di nuovo")).fs(16, .bold)
                        .frame(maxWidth: .infinity).padding(.vertical, 13)
                        .background(pal.accentSoft, in: RoundedRectangle(cornerRadius: 14, style: .continuous)).foregroundStyle(pal.accentText)
                }.buttonStyle(.plain)
            }.padding(.horizontal, 20).padding(.bottom, 12)
        }
        .frame(maxWidth: 560).frame(maxWidth: .infinity)
        .background(pal.bg.ignoresSafeArea())
        .onAppear {
            player?.isMuted = true
            if !UIAccessibility.isReduceMotionEnabled { player?.play() } // con "Riduci movimento" il video parte solo se lo si avvia
        }
        .onReceive(NotificationCenter.default.publisher(for: .AVPlayerItemDidPlayToEndTime)) { _ in
            withMotion(.easeInOut(duration: 0.4).repeatCount(3, autoreverses: true)) { ended = true }
        }
        .onDisappear { player?.pause() }
    }

    private func close() {
        player?.pause()
        withMotion(.easeOut(duration: 0.3)) {
            store.data.settings.tutorialSeen = true
            store.tutorialAgain = false
        }
    }
}
