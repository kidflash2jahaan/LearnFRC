import SwiftUI
import YouTubePlayerKit

/// Every lesson video, in course order (learnfrc.com/videos).
///
/// Built for someone teaching from them: no lesson text or quizzes, just each
/// department's videos in the order of the course. Every video is a poster until it's
/// pressed; pressing it opens the player with the rest of that department queued below,
/// so a mentor can put one on a projector (or AirPlay it) and play the next.
struct VideosView: View {
    @Environment(CatalogStore.self) private var catalog
    @Environment(Connectivity.self) private var connectivity
    @Environment(AppModel.self) private var model
    @Environment(WindowNavigation.self) private var navigation: WindowNavigation?
    @Environment(\.navigationTab) private var tab
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    @Environment(\.pitMetrics) private var metrics

    @State private var playing: LessonLocation?

    init() {}

    /// Departments with at least one video, in catalog order.
    private var shelves: [(department: Department, videos: [LessonLocation])] {
        var order: [UUID] = []
        var grouped: [UUID: [LessonLocation]] = [:]
        for location in catalog.videoLessons {
            let id = location.department.id
            if grouped[id] == nil { order.append(id) }
            grouped[id, default: []].append(location)
        }
        return order.compactMap { id in
            guard let videos = grouped[id], let department = videos.first?.department else { return nil }
            return (department, videos)
        }
    }

    var body: some View {
        let shelves = shelves
        let total = shelves.reduce(0) { $0 + $1.videos.count }
        LearnScrollPage(title: "Videos", refresh: { await model.refreshAll() }, place: .route(.videos)) { layout, proxy in
            if let pages = layout.pages, shelves.count > 1 {
                // iPhone Duo's inner screen held upright: the head on the leading page, the
                // departments to jump to on the trailing one.
                LearnSpread(pages: pages) {
                    masthead(total: total, shelves: shelves, proxy: proxy, chips: false)
                } trailing: {
                    jumpChips(shelves, proxy: proxy)
                        .padding(.top, 30)
                }
                .learnColumn(layout, spread: true)
                .padding(.top, metrics.pageTop)
            } else {
                masthead(total: total, shelves: shelves, proxy: proxy, chips: true)
                    .learnColumn(layout)
                    .padding(.top, metrics.pageTop)
            }

            if total == 0 {
                Group {
                    if !catalog.isLoaded {
                        LearnLoadingBlock(rows: 2)
                    } else {
                        PitEmptyState(title: "No videos yet",
                                      message: "No lesson videos are on this device yet. \(LearnFormat.checkSite).")
                    }
                }
                .learnColumn(layout)
                .padding(.top, 32)
            } else {
                ForEach(shelves, id: \.department.id) { shelf in
                    shelfSection(shelf.department, videos: shelf.videos, layout: layout)
                        .learnColumn(layout, spread: true)
                        .padding(.top, metrics.sectionGap)
                        .id(LearnAnchor.department(shelf.department.slug))
                }
            }
        }
        .sheet(item: $playing) { location in
            let queue = shelves.first { $0.department.id == location.department.id }?.videos ?? [location]
            LearnVideoPlayerSheet(start: location, queue: queue) { lessonID in
                playing = nil
                openLesson(lessonID)
            }
            .presentationBackground(LF.Palette.ground)
        }
        // A link, a search or a tab switch takes the window elsewhere: the player closes (and
        // stops) rather than playing on over a screen it doesn't belong to.
        .closesOnNavigation($playing)
    }

    /// "Open the lesson" from the player: onto this screen's own tab, the one the person was
    /// watching from, never whichever tab happens to be selected.
    private func openLesson(_ lessonID: UUID) {
        if let navigation, let tab {
            navigation.push(.lesson(lessonID), in: tab)
        } else {
            model.push(.lesson(lessonID))
        }
    }

    // MARK: Head

    /// Type-led: the h1, the lead with the count, the offline notice, and the jump chips.
    private func masthead(total: Int, shelves: [(department: Department, videos: [LessonLocation])],
                          proxy: ScrollViewProxy, chips: Bool) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("Every lesson video, in course order")
                .lfText(.h1)
                .fixedSize(horizontal: false, vertical: true)
                .frame(maxWidth: 640, alignment: .leading)
            LearnLede("\(LearnFormat.plural(total, "narrated video", "narrated videos")) so far, grouped by department, with more added every week. Each one is the video version of a lesson, so you can play them in order to teach a group.")
                .padding(.top, metrics.leadBelowH1)

            if !connectivity.isOnline {
                PitNotice(kind: .offline, title: "You're offline",
                          message: "Videos need a connection. The lessons themselves are saved on this device and work offline.")
                    .frame(maxWidth: 560, alignment: .leading)
                    .padding(.top, 24)
            }

            if chips, shelves.count > 1 {
                jumpChips(shelves, proxy: proxy)
                    .padding(.top, metrics.actionsBelowLead)
            }
        }
    }

    /// A filter chip for each department, jumping to its videos (no selected state: it jumps,
    /// it doesn't filter).
    private func jumpChips(_ shelves: [(department: Department, videos: [LessonLocation])], proxy: ScrollViewProxy) -> some View {
        LearnFlowLayout(spacing: 8, lineSpacing: 8) {
            ForEach(shelves, id: \.department.id) { shelf in
                Button {
                    LF.Motion.perform(LF.Motion.accordion) {
                        proxy.scrollTo(LearnAnchor.department(shelf.department.slug), anchor: .top)
                    }
                } label: {
                    Text("\(shelf.department.name)  \(shelf.videos.count)")
                        .multilineTextAlignment(.leading)
                }
                .buttonStyle(.actionChip)
                .accessibilityLabel("Jump to \(shelf.department.name)")
                .accessibilityValue(LearnFormat.plural(shelf.videos.count, "video", "videos"))
            }
        }
    }

    // MARK: A department's videos

    private func shelfSection(_ department: Department, videos: [LessonLocation], layout: LearnLayout) -> some View {
        let columns = layout.contentWidth >= 1024 ? 3 : (layout.contentWidth >= LF.Metrics.regularColumn ? 2 : 1)
        let pages = layout.pages
        return VStack(alignment: .leading, spacing: 0) {
            // The count beside the name; under it at the accessibility sizes, where beside
            // it left the name a column too narrow for its words.
            let name = LearnWholeWords(text: department.name) { string in
                Text(string)
                    .lfText(.h3)
                    .fixedSize(horizontal: false, vertical: true)
            }
            let count = LabelText(LearnFormat.plural(videos.count, "video", "videos"))
            Group {
                if dynamicTypeSize.isAccessibilitySize {
                    VStack(alignment: .leading, spacing: 6) {
                        name
                        count
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                } else {
                    HStack(alignment: .firstTextBaseline, spacing: 16) {
                        name.frame(maxWidth: .infinity, alignment: .leading)
                        count.fixedSize()
                    }
                }
            }
            .padding(.bottom, 12)
            .frame(maxWidth: pages?.leading ?? .infinity, alignment: .leading)

            if let pages {
                // iPhone Duo's two pages: a video on each page, row by row.
                LearnSpreadRule(pages: pages)
                LearnFoldColumns(pages: pages, fill: .rows, spacing: 32) {
                    ForEach(Array(videos.enumerated()), id: \.element.id) { index, location in
                        LearnVideoTile(location: location, number: index + 1) {
                            playing = location
                        }
                    }
                }
                .padding(.top, 24)
            } else if columns == 1 && !dynamicTypeSize.isAccessibilitySize {
                // A phone: rows with a small poster, so YouTube's thumbnails (still in the old
                // look) don't each fill the screen. The accessibility sizes keep the tiles,
                // where a row would leave the words a sliver.
                Rule()
                LazyVStack(alignment: .leading, spacing: 0) {
                    ForEach(Array(videos.enumerated()), id: \.element.id) { index, location in
                        LearnVideoRow(location: location, number: index + 1) {
                            playing = location
                        }
                        Rule()
                    }
                }
            } else {
                Rule()
                LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: metrics.cardGap, alignment: .top), count: columns),
                          alignment: .leading, spacing: 32) {
                    ForEach(Array(videos.enumerated()), id: \.element.id) { index, location in
                        LearnVideoTile(location: location, number: index + 1) {
                            playing = location
                        }
                    }
                }
                .padding(.top, 24)
            }
        }
    }
}

// MARK: - A video tile

/// The poster (the press that plays it), the module it belongs to, the title, and the way
/// into the lesson.
struct LearnVideoTile: View {
    let location: LessonLocation
    let number: Int
    let play: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Button(action: play) {
                LearnVideoPoster(location: location)
            }
            .buttonStyle(LearnPosterButtonStyle())
            .accessibilityLabel("Play \(location.lesson.title)")
            .accessibilityHint("Opens the video player")

            // The module's whole name: two lines cut it off at the larger text sizes.
            LearnWholeWordLabel(text: "\(number). \(location.module.title)")
                .padding(.top, 14)
            LearnWholeWords(text: location.lesson.title) { string in
                Text(string)
                    .lfText(.h4)
                    .fixedSize(horizontal: false, vertical: true)
            }
            .padding(.top, 6)
            NavigationLink(value: AppRoute.lesson(location.lesson.id)) {
                Text("Open the lesson")
            }
            .buttonStyle(.textLinkGo)
            .accessibilityLabel("Open the lesson: \(location.lesson.title)")
        }
    }
}

/// A video as a row on a phone: a small poster (the press that plays it) beside the module,
/// the title and the way into the lesson.
struct LearnVideoRow: View {
    let location: LessonLocation
    let number: Int
    let play: () -> Void

    var body: some View {
        HStack(alignment: .top, spacing: 14) {
            Button(action: play) {
                RemotePoster(url: location.lesson.thumbnailURL, ratio: 16 / 9, radius: LF.Radius.m)
                    .overlay(alignment: .bottomLeading) {
                        Image(systemName: "play.fill")
                            .font(.system(size: 11, weight: .semibold))
                            .foregroundStyle(LF.Palette.onInk)
                            .frame(width: 26, height: 26)
                            .background(LF.Palette.ink, in: Circle())
                            .padding(6)
                    }
                    .accessibilityHidden(true)
            }
            .buttonStyle(LearnPosterButtonStyle())
            .frame(width: 136)
            .accessibilityLabel("Play \(location.lesson.title)")
            .accessibilityHint("Opens the video player")

            VStack(alignment: .leading, spacing: 4) {
                LearnWholeWordLabel(text: "\(number). \(location.module.title.undashed)")
                LearnWholeWords(text: location.lesson.title.undashed) { string in
                    Text(string)
                        .font(LF.Fonts.body(16, weight: .medium, relativeTo: .callout))
                        .foregroundStyle(LF.Palette.ink)
                        .fixedSize(horizontal: false, vertical: true)
                }
                NavigationLink(value: AppRoute.lesson(location.lesson.id)) {
                    Text("Open the lesson")
                }
                .buttonStyle(.textLinkGo)
                .accessibilityLabel("Open the lesson: \(location.lesson.title)")
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .padding(.vertical, 14)
    }
}

/// A 16:9 poster from YouTube's thumbnail (it carries its own title, so no centre badge),
/// on `photoWell` while it loads or when there's no connection, with the ink "Watch" chip in
/// the bottom-leading corner.
struct LearnVideoPoster: View {
    let location: LessonLocation

    var body: some View {
        RemotePoster(url: location.lesson.thumbnailURL, ratio: 16 / 9)
            .overlay(alignment: .bottomLeading) {
                PitChip("Watch", tone: .ink, systemImage: "play.fill")
                    .padding(12)
            }
            .accessibilityHidden(true)
    }
}

/// A poster as the button: the 0.985 press of a tile and the keyboard focus ring.
private struct LearnPosterButtonStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        LearnPosterButton(configuration: configuration)
    }
}

private struct LearnPosterButton: View {
    let configuration: ButtonStyleConfiguration
    @Environment(\.isFocused) private var isFocused
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        configuration.label
            .scaleEffect(configuration.isPressed && !reduceMotion ? 0.985 : 1)
            .overlay {
                if isFocused {
                    RoundedRectangle(cornerRadius: LF.Radius.l + 2, style: .continuous)
                        .strokeBorder(LF.Palette.goInk, lineWidth: 2)
                        .padding(-4)
                }
            }
            .contentShape(RoundedRectangle(cornerRadius: LF.Radius.l, style: .continuous))
            #if os(macOS)
            .pointerStyle(.link)
            #else
            .hoverEffectDisabled()
            #endif
            .focusEffectDisabled()
            .animation(reduceMotion ? nil : LF.Motion.press, value: configuration.isPressed)
    }
}

// MARK: - The player

/// The player, with the rest of the department's videos queued under it. Nothing plays
/// until someone pressed a poster; playback stops when the sheet closes, however it closes
/// (Done, Escape, a swipe, or the window navigating elsewhere).
struct LearnVideoPlayerSheet: View {
    let queue: [LessonLocation]
    let onOpenLesson: (UUID) -> Void

    @State private var current: LessonLocation
    @StateObject private var player: YouTubePlayer
    @Environment(\.dismiss) private var dismiss

    init(start: LessonLocation, queue: [LessonLocation], onOpenLesson: @escaping (UUID) -> Void) {
        self.queue = queue
        self.onOpenLesson = onOpenLesson
        _current = State(initialValue: start)
        _player = StateObject(wrappedValue: YouTubePlayer(
            source: .video(id: start.lesson.youtubeID ?? ""),
            parameters: .init(autoPlay: true, showFullscreenButton: true, restrictRelatedVideosToSameChannel: true)
        ))
    }

    private var index: Int { queue.firstIndex { $0.id == current.id } ?? 0 }
    private var next: LessonLocation? { index + 1 < queue.count ? queue[index + 1] : nil }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 0) {
                    YouTubePlayerView(player) { state in
                        switch state {
                        case .idle:
                            ZStack {
                                LF.Palette.photoWell
                                ProgressView()
                                    .tint(.white)
                            }
                        case .ready:
                            EmptyView()
                        case .error:
                            ZStack {
                                LF.Palette.photoWell
                                Text("This video won't play here. Open it on YouTube or try again with a connection.")
                                    .font(LF.Fonts.body(15, relativeTo: .subheadline))
                                    .foregroundStyle(LF.Palette.nightText)
                                    .multilineTextAlignment(.center)
                                    .padding()
                            }
                        }
                    }
                    .aspectRatio(16 / 9, contentMode: .fit)
                    .background(LF.Palette.photoWell)
                    .clipShape(RoundedRectangle(cornerRadius: LF.Radius.l, style: .continuous))

                    LabelText("\(index + 1) of \(queue.count), \(current.department.name)")
                        .padding(.top, 24)
                    LearnWholeWords(text: current.lesson.title) { string in
                        Text(string)
                            .lfText(.h2)
                            .fixedSize(horizontal: false, vertical: true)
                    }
                    .padding(.top, 8)
                    Text(current.module.title)
                        .lfText(.small)
                        .fixedSize(horizontal: false, vertical: true)
                        .padding(.top, 6)

                    ViewThatFits(in: .horizontal) {
                        HStack(spacing: 12) { actions }
                        VStack(alignment: .leading, spacing: 12) { actions }
                    }
                    .padding(.top, 24)

                    if queue.count > 1 {
                        Text("In \(current.department.name)")
                            .lfText(.h4)
                            .fixedSize(horizontal: false, vertical: true)
                            .padding(.top, 40)
                        PitRows {
                            ForEach(Array(queue.enumerated()), id: \.element.id) { offset, location in
                                queueRow(location, number: offset + 1)
                            }
                        }
                        .padding(.top, 14)
                    }
                }
                .frame(maxWidth: 820, alignment: .leading)
                .padding(LF.Metrics.gutter)
                .frame(maxWidth: .infinity)
            }
            .groundBackground()
            .navigationTitle("Videos")
            #if os(iOS)
            .toolbarTitleDisplayMode(.inline)
            #endif
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("Done") { dismiss() }
                        .keyboardShortcut(.cancelAction)
                }
            }
        }
        #if os(macOS)
        .frame(minWidth: 680, idealWidth: 860, minHeight: 620, idealHeight: 820)
        #endif
        .onDisappear {
            // Nothing plays out of sight. The task keeps the player alive until it has stopped.
            let player = player
            Task { try? await player.stop() }
        }
    }

    @ViewBuilder
    private var actions: some View {
        Button("Open the lesson") { onOpenLesson(current.lesson.id) }
            .buttonStyle(.ink)
        if let next {
            Button("Play next") { play(next) }
                .buttonStyle(.line)
                .accessibilityHint(next.lesson.title)
        }
    }

    private func queueRow(_ location: LessonLocation, number: Int) -> some View {
        let isCurrent = location.id == current.id
        return Button {
            play(location)
        } label: {
            LearnQueueRowLabel(location: location, isCurrent: isCurrent)
        }
        .buttonStyle(.row)
        .disabled(isCurrent)
        .accessibilityLabel("\(number). \(location.lesson.title)")
        .accessibilityValue(isCurrent ? "Playing" : "")
        .accessibilityHint(isCurrent ? "" : "Plays this video")
    }

    private func play(_ location: LessonLocation) {
        guard let id = location.lesson.youtubeID else { return }
        Haptics.select()
        current = location
        Task {
            try? await player.load(source: .video(id: id))
        }
    }
}

/// One line of the player's queue: an LED lit on the one playing, the title and the module,
/// and the word "Playing" on the current one, so the state never rests on the light alone.
private struct LearnQueueRowLabel: View {
    let location: LessonLocation
    let isCurrent: Bool

    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

    private var titles: some View {
        VStack(alignment: .leading, spacing: 2) {
            LearnWholeWords(text: location.lesson.title) { string in
                Text(string)
                    .font(LF.Fonts.body(16, weight: isCurrent ? .semibold : .medium, relativeTo: .callout))
                    .lineHeight(.multiple(factor: 1.35))
                    .foregroundStyle(LF.Palette.ink)
                    .multilineTextAlignment(.leading)
                    .fixedSize(horizontal: false, vertical: true)
            }
            // The module's whole name: one line cut it short at the larger text sizes.
            LearnWholeWordLabel(text: location.module.title)
            if isCurrent && dynamicTypeSize.isAccessibilitySize {
                LabelText("Playing", color: LF.Palette.goInk)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: 12) {
            LED(isCurrent)
                .alignmentGuide(.firstTextBaseline) { d in d[VerticalAlignment.center] + 5 }
            titles
            if isCurrent && !dynamicTypeSize.isAccessibilitySize {
                LabelText("Playing", color: LF.Palette.goInk)
                    .fixedSize()
            }
        }
        .padding(.horizontal, 4)
    }
}

// MARK: - Flow layout

/// Chips that wrap onto as many lines as they need.
struct LearnFlowLayout: Layout {
    var spacing: CGFloat = 8
    var lineSpacing: CGFloat = 8

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let width = proposal.width ?? .infinity
        let lines = arrange(subviews, width: width)
        let height = lines.reduce(0) { $0 + $1.height } + lineSpacing * CGFloat(max(0, lines.count - 1))
        let used = lines.map(\.width).max() ?? 0
        return CGSize(width: proposal.width ?? used, height: height)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        var y = bounds.minY
        for line in arrange(subviews, width: bounds.width) {
            var x = bounds.minX
            for (index, size) in line.items {
                subviews[index].place(at: CGPoint(x: x, y: y), anchor: .topLeading, proposal: ProposedViewSize(size))
                x += size.width + spacing
            }
            y += line.height + lineSpacing
        }
    }

    private struct Line {
        var items: [(Int, CGSize)] = []
        var width: CGFloat = 0
        var height: CGFloat = 0
    }

    private func arrange(_ subviews: Subviews, width: CGFloat) -> [Line] {
        var lines: [Line] = []
        var line = Line()
        for (index, subview) in subviews.enumerated() {
            var size = subview.sizeThatFits(.unspecified)
            if size.width > width {
                // Too wide for a line of its own: measured at the line's width, the way it's
                // placed (a chip that steps its text size down to fit, see `LearnFittingTag`).
                size = subview.sizeThatFits(ProposedViewSize(width: width, height: nil))
                size.width = min(size.width, width)
            }
            let needed = line.items.isEmpty ? size.width : line.width + spacing + size.width
            if needed > width, !line.items.isEmpty {
                lines.append(line)
                line = Line()
            }
            line.width = line.items.isEmpty ? size.width : line.width + spacing + size.width
            line.height = max(line.height, size.height)
            line.items.append((index, size))
        }
        if !line.items.isEmpty { lines.append(line) }
        return lines
    }
}

// MARK: - Previews

#Preview("Videos, iPhone", traits: .fixedLayout(width: 393, height: 2200)) {
    NavigationStack { VideosView() }
        .appEnvironment(.preview)
}

#Preview("Videos, iPhone, offline, dark", traits: .fixedLayout(width: 393, height: 1700)) {
    NavigationStack { VideosView() }
        .appEnvironment(.preview(online: false))
        .environment(\.colorScheme, .dark)
}

#Preview("Videos, iPad", traits: .fixedLayout(width: 1180, height: 1300)) {
    NavigationStack { VideosView() }
        .appEnvironment(.preview)
}

#Preview("Videos, iPad, dark", traits: .fixedLayout(width: 834, height: 1200)) {
    NavigationStack { VideosView() }
        .appEnvironment(.preview)
        .environment(\.colorScheme, .dark)
}

#if DEBUG
#Preview("Videos, Duo book, whole page", traits: .fixedLayout(width: 867, height: 2400)) {
    NavigationStack { VideosView() }
        .appEnvironment(.preview)
        .previewFold(.previewFlat)
}
#endif
