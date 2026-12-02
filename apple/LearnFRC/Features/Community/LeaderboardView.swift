import SwiftUI

/// The standings (the site's `/leaderboard`): the all-time top three in a frame beside the
/// hero, then the full board three ways (the last seven days, all time, by team), and the site
/// totals on a night band at the foot. Usernames only; your own row has the green light.
struct LeaderboardView: View {
    /// The three ways to read the board.
    enum Board: String, Hashable, CaseIterable, Sendable {
        case week, allTime, teams

        var source: LeaderboardBoard {
            switch self {
            case .week: .weekly
            case .allTime: .alltime
            case .teams: .teams
            }
        }

        var title: String {
            switch self {
            case .week: "This week"
            case .allTime: "All time"
            case .teams: "Teams"
            }
        }
    }

    enum TeamRanking: Hashable, Sendable { case total, perMember }

    @Environment(\.communityClient) private var client
    @Environment(AccountStore.self) private var account
    @Environment(AppModel.self) private var app
    @Environment(WindowNavigation.self) private var navigation: WindowNavigation?
    @Environment(\.navigationTab) private var tab
    @Environment(SafetyStore.self) private var injectedSafety: SafetyStore?

    /// The board and the team ranking picked on this copy of the page. Nil until the person
    /// picks, when the page reads what its window kept for it in this tab (the Mac builds the
    /// tab again on every switch, ARCHITECTURE 6.6) or the board it was opened on.
    @State private var pickedBoard: Board?
    @State private var pickedRanking: TeamRanking?
    @State private var sheets: [LeaderboardBoard: CommunityLoad<BoardSheet>] = [:]
    /// The tab the page appeared in, for when the environment doesn't say (a leaderboard
    /// pushed on the Mac doesn't see its stack's `\.navigationTab`).
    @State private var appearedTab: AppTab?
    private let openingBoard: Board

    init(board: Board = .week) {
        openingBoard = board
    }

    /// This page's corner of the window's memory, in the tab it sits in.
    private var kept: ScreenPlaceMemory? { ScreenPlaceMemory(.route(.leaderboard), navigation: navigation, tab: tab ?? appearedTab) }
    private static let boardThing = "leaderboard.board"
    private static let rankingThing = "leaderboard.ranking"

    private var board: Board { pickedBoard ?? kept?.value(Board.self, for: Self.boardThing) ?? openingBoard }
    private var teamRanking: TeamRanking { pickedRanking ?? kept?.value(TeamRanking.self, for: Self.rankingThing) ?? .total }

    private var boardSelection: Binding<Board> {
        Binding(get: { board }, set: { picked in
            pickedBoard = picked
            kept?.set(picked, for: Self.boardThing)
        })
    }

    private var rankingSelection: Binding<TeamRanking> {
        Binding(get: { teamRanking }, set: { picked in
            pickedRanking = picked
            kept?.set(picked, for: Self.rankingThing)
        })
    }

    private var myUsername: String? { account.profile?.username?.lowercased() }
    private var myTeam: Int? { account.profile?.teamNumber }
    private var allTime: CommunityLoad<BoardSheet> { display(.alltime) }
    private var current: CommunityLoad<BoardSheet> { display(board.source) }
    private var totals: BoardTotals? {
        allTime.value?.totals ?? current.value?.totals
    }

    /// The board as it stands, falling back to what this session already fetched, so the
    /// first frame shows the standings instead of a placeholder.
    ///
    /// Anyone the signed-in account has blocked is taken off (`SafetyStore`, the site's list).
    /// The route is public and the same for everyone, so the app hides them itself, the way
    /// learnfrc.com/leaderboard does for its reader; ranks stay as earned.
    private func display(_ source: LeaderboardBoard) -> CommunityLoad<BoardSheet> {
        var state = sheets[source] ?? CommunityLoad()
        if state.value == nil, let instant = client.instantBoard(source) {
            state.value = instant.value
            state.fetchedAt = instant.fetchedAt
        }
        if account.isSignedIn, let sheet = state.value {
            state.value = sheet.hiding((injectedSafety ?? .shared).blockedHandles)
        }
        return state
    }
    private var isLoading: Bool { sheets.values.contains(where: \.isLoading) }

    var body: some View {
        CommunityPage(refresh: { await reload() }, place: .route(.leaderboard), endsOnBand: totals != nil) { layout, _ in
            hero(layout)
                .communityColumn(layout)
                .padding(.top, layout.isWide || layout.isSpread ? 36 : 18)

            Group {
                if let pages = layout.pages {
                    // An open iPhone Duo. The heading and the tabs on the left page, beside the
                    // invite (or, for a guest, how XP works); under them the podium on the left
                    // page and the table level with it on the right. The table never sits
                    // across the fold.
                    VStack(alignment: .leading, spacing: 0) {
                        FoldPages(pages) {
                            boardTitle
                        } trailing: {
                            if let invite = inviteCard {
                                invite
                            } else {
                                xpNote
                            }
                        }
                        FoldPages(pages) {
                            boardBody(layout.leadingPage, part: .lead)
                                .frame(maxWidth: .infinity, alignment: .leading)
                            // How XP works goes under the podium when the invite took the top
                            // of the right page, so the left page isn't left empty beside a
                            // long table.
                            if inviteCard != nil {
                                xpNote
                                    .padding(.top, layout.sectionGap)
                            }
                        } trailing: {
                            boardBody(layout.trailingPage, part: .table)
                                .frame(maxWidth: .infinity, alignment: .leading)
                        }
                        .padding(.top, 32)
                    }
                } else {
                    VStack(alignment: .leading, spacing: 0) {
                        if let invite = inviteCard {
                            invite
                                .padding(.bottom, layout.sectionGap)
                        }
                        boardTitle

                        // Full column width, so its right edge lines up with the cards around it.
                        boardBody(layout, part: .all)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .padding(.top, 24)

                        xpNote
                            .padding(.top, 40)
                    }
                }
            }
            .communityColumn(layout)
            .padding(.top, layout.sectionGap)

            if let totals {
                LeaderboardTotalsBand(totals: totals, layout: layout)
                    .padding(.top, layout.sectionGap)
            }
        }
        .communityNavigationTitle("Leaderboard")
        // Handoff only while this is the screen on show (ARCHITECTURE 6.6): Community's
        // first screen sits under every profile opened from it.
        .screenHandoff(.route(.leaderboard), url: AppConfig.webBase.appending(path: "leaderboard"),
                       title: "LearnFRC leaderboard")
        .communityRefreshButton(isLoading: isLoading) { Task { await reload() } }
        .task { await load(.alltime) }
        .task(id: board) { await load(board.source) }
        // On the Mac only the selected tab's stack is built, so that's the one it's in.
        .onAppear { if tab == nil, appearedTab == nil { appearedTab = navigation?.selectedTab } }
        // Gone back from (a copy pushed in another tab): the next visit opens on this week.
        .onDisappear { kept?.forgetIfLeft(Self.boardThing, Self.rankingThing) }
    }

    /// The referral ask, for a signed-in learner with a handle.
    private var inviteCard: LeaderboardInviteCard? {
        guard let username = account.profile?.username, !(account.me?.isProvisional ?? true) else { return nil }
        return LeaderboardInviteCard(username: username, referralCount: account.me?.referralCount ?? 0)
    }

    /// The heading over the board and its three tabs.
    @ViewBuilder
    private var boardTitle: some View {
        CommunitySectionHeader(
            "The full board",
            sub: "The week that's running now, everything ever earned, or the team standing. Your own row has the green light."
        )

        PitSegmented(
            selection: boardSelection,
            options: Board.allCases.map { (value: $0, title: $0.title) },
            mode: .tabs,
            label: "Leaderboard views"
        )
        .padding(.top, 24)
    }

    // MARK: Hero

    @ViewBuilder
    private func hero(_ layout: CommunityLayout) -> some View {
        if let pages = layout.pages {
            // An open iPhone Duo: the words on the left page, the standings on the right,
            // split exactly on the fold.
            FoldPages(pages) {
                heroText(layout)
            } trailing: {
                standing.padding(.top, 12)
            }
        } else if layout.isWide {
            HStack(alignment: .top, spacing: 48) {
                heroText(layout)
                    .frame(maxWidth: .infinity, alignment: .leading)
                standing
                    .frame(width: min(432, layout.width * 0.4))
                    .padding(.top, 12)
            }
        } else {
            VStack(alignment: .leading, spacing: 40) {
                heroText(layout)
                standing
            }
        }
    }

    private func heroText(_ layout: CommunityLayout) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("Every lesson you finish moves you up this page.")
                .lfText(.h1)
                .frame(maxWidth: 560, alignment: .leading)
                .fixedSize(horizontal: false, vertical: true)
            CommunityLede("Every 100 XP is a level. There's a board for the last 7 days, one for all time, and one for teams. Reading stays free either way.")
                .padding(.top, layout.metrics.leadBelowH1)
            ViewThatFits(in: .horizontal) {
                HStack(spacing: 12) { heroButtons }
                VStack(alignment: .leading, spacing: 12) { heroButtons }
            }
            .padding(.top, layout.metrics.actionsBelowLead)
        }
    }

    @ViewBuilder
    private var heroButtons: some View {
        Button {
            app.selectedTab = .learn
        } label: {
            HStack(spacing: 10) {
                Text("Open the guides")
                PitArrow(.forward, size: 18)
            }
        }
        .buttonStyle(.go)
        if account.isGuest {
            Button("Create a free account") { app.selectedTab = .profile }
                .buttonStyle(.line)
        }
    }

    @ViewBuilder
    private var standing: some View {
        if let sheet = allTime.value {
            if sheet.learners.isEmpty {
                PitEmptyState(
                    title: "Nobody is on the board yet",
                    message: "Finish one lesson and pass its quiz, and your name goes at the top.",
                    actionTitle: "Read lesson one"
                ) {
                    app.selectedTab = .learn
                }
            } else {
                LeaderboardChampionPanel(top: Array(sheet.learners.prefix(3)), myUsername: myUsername)
            }
        } else if allTime.error != nil {
            CommunityLoadNote(state: allTime) { Task { await load(.alltime, force: true) } }
        } else {
            PitFrame(title: "All time", note: "Top three") {
                VStack(alignment: .leading, spacing: 18) {
                    ForEach(0..<3, id: \.self) { _ in
                        HStack(spacing: 12) {
                            SkeletonBlock(height: 44, width: 44)
                            VStack(alignment: .leading, spacing: 6) {
                                SkeletonBlock(height: 16, width: 140)
                                SkeletonBlock(height: 10, width: 90)
                            }
                        }
                    }
                }
            }
            .accessibilityElement(children: .ignore)
            .accessibilityLabel("Loading the standings")
        }
    }

    // MARK: Board

    /// The board, or the part of it for one page of a spread: the lead (the podium, or the
    /// team ranking's controls, and every loading and error state) or the table.
    @ViewBuilder
    private func boardBody(_ layout: CommunityLayout, part: LeaderboardBoardPart) -> some View {
        let state = current
        VStack(alignment: .leading, spacing: 18) {
            if state.isStale, part != .table {
                CommunityLoadNote(state: state) { Task { await load(board.source, force: true) } }
            }
            if let sheet = state.value {
                switch board {
                case .teams:
                    LeaderboardTeamBoard(sheet: sheet, ranking: rankingSelection, myTeam: myTeam, isSignedIn: account.isSignedIn, layout: layout, part: part)
                case .week, .allTime:
                    LeaderboardLearnerBoard(sheet: sheet, isWeekly: board == .week, myUsername: myUsername, layout: layout, part: part)
                }
            } else if part == .table {
                EmptyView()
            } else if state.error != nil {
                CommunityLoadNote(state: state) { Task { await load(board.source, force: true) } }
            } else {
                VStack(alignment: .leading, spacing: 14) {
                    ForEach(0..<6, id: \.self) { index in
                        SkeletonBlock(height: 22, width: index == 0 ? 200 : nil)
                    }
                }
                .accessibilityElement(children: .ignore)
                .accessibilityLabel("Loading the board")
            }
        }
    }

    /// How XP works, in a well under the board.
    private var xpNote: some View {
        PitWell {
            Text("How XP works")
                .font(LF.Fonts.body(15, weight: .semibold, relativeTo: .subheadline))
                .accessibilityAddTraits(.isHeader)
            Text("Finish a lesson and pass its quiz to earn XP, plus 25 for each teammate who joins through your link. Nothing on this board is for sale. Start with whichever department your team is worst at.")
                .fixedSize(horizontal: false, vertical: true)
            Button("Pick a department") { app.selectedTab = .learn }
                .buttonStyle(.lineSmall)
                .padding(.top, 6)
        }
        .frame(maxWidth: 740, alignment: .leading)
    }

    // MARK: Loading

    private func load(_ source: LeaderboardBoard, force: Bool = false) async {
        if sheets[source]?.isLoading == true { return }
        if sheets[source]?.value == nil {
            if let instant = client.instantBoard(source) {
                sheets[source, default: CommunityLoad()].restore(instant)
            } else {
                let saved = await client.cachedBoard(source)
                sheets[source, default: CommunityLoad()].restore(saved)
            }
        }
        if !force, let state = sheets[source], state.error == nil,
           let fetchedAt = state.fetchedAt, Date.now.timeIntervalSince(fetchedAt) < 60 {
            return
        }
        sheets[source, default: CommunityLoad()].begin()
        do {
            let sheet = try await client.board(source)
            sheets[source, default: CommunityLoad()].succeed(sheet)
        } catch {
            if Task.isCancelled {
                sheets[source]?.isLoading = false
            } else {
                sheets[source, default: CommunityLoad()].fail(error)
            }
        }
    }

    private func reload() async {
        async let standings: Void = load(.alltime, force: true)
        if board.source != .alltime {
            await load(board.source, force: true)
        }
        await standings
    }
}

// MARK: - The all-time top three

/// The all-time top three beside the hero (the site's champion panel): three rows, each bar
/// measured against first place so the gap reads at a glance, each with its own figure.
struct LeaderboardChampionPanel: View {
    let top: [BoardLearner]
    var myUsername: String?

    var body: some View {
        let leader = max(1, top.first?.xp ?? 1)
        PitFrame(title: "All time", note: "Top three") {
            VStack(alignment: .leading, spacing: 0) {
                ForEach(Array(top.enumerated()), id: \.element.id) { index, entry in
                    if index > 0 { Rule().padding(.vertical, 16) }
                    CommunityProfileLink(username: entry.username) {
                        row(entry, fraction: Double(entry.xp) / Double(leader))
                    }
                }
            }
        } footer: {
            Text("Bars are measured against first place.")
                .lfText(.small)
                .fixedSize(horizontal: false, vertical: true)
        }
    }

    private func row(_ entry: BoardLearner, fraction: Double) -> some View {
        let isYou = entry.username?.lowercased() == myUsername && myUsername != nil
        return VStack(alignment: .leading, spacing: 12) {
            // The whole name and team line, always: beside the figure when they fit, with
            // the figure moved under them when they don't (a phone, a long handle), and at
            // the largest text sizes under the rank and avatar, so the name gets the full
            // width instead of breaking mid-word. The figure never breaks.
            ViewThatFits(in: .horizontal) {
                HStack(spacing: 12) {
                    rank(entry)
                    CommunityAvatar(name: entry.displayName, imageURL: entry.avatarURL, isYou: isYou, size: 44)
                    nameBlock(entry, isYou: isYou)
                        .fixedSize()
                    Spacer(minLength: 10)
                    CountText(entry.xp, unit: "XP")
                        .fixedSize()
                }
                HStack(alignment: .top, spacing: 12) {
                    rank(entry)
                        .padding(.top, 10)
                    CommunityAvatar(name: entry.displayName, imageURL: entry.avatarURL, isYou: isYou, size: 44)
                    VStack(alignment: .leading, spacing: 6) {
                        nameBlock(entry, isYou: isYou)
                            .fixedSize()
                        CountText(entry.xp, unit: "XP")
                            .fixedSize()
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
                VStack(alignment: .leading, spacing: 8) {
                    HStack(spacing: 12) {
                        rank(entry)
                        CommunityAvatar(name: entry.displayName, imageURL: entry.avatarURL, isYou: isYou, size: 44)
                    }
                    nameBlock(entry, isYou: isYou)
                    CountText(entry.xp, unit: "XP")
                        .lineLimit(1)
                        .minimumScaleFactor(0.6)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            MeterBar(fraction: fraction, style: .slim)
        }
        .contentShape(Rectangle())
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Rank \(entry.rank), \(entry.displayName)\(isYou ? ", you" : ""), \(entry.memberLine), \(entry.xp.formatted()) XP")
    }

    private func rank(_ entry: BoardLearner) -> some View {
        Text(verbatim: "\(entry.rank)")
            .lfText(.figure, color: LF.Palette.muted)
            .frame(minWidth: 16, alignment: .leading)
    }

    private func nameBlock(_ entry: BoardLearner, isYou: Bool) -> some View {
        VStack(alignment: .leading, spacing: 3) {
            HStack(spacing: 8) {
                Text(entry.displayName)
                    .font(LF.Fonts.body(17, weight: .medium, relativeTo: .body))
                    .foregroundStyle(LF.Palette.ink)
                    .lineLimit(1)
                    .minimumScaleFactor(0.5)
                if isYou { PitChip("You", tone: .ink) }
            }
            Text(entry.memberLine)
                .lfText(.small)
                .fixedSize(horizontal: false, vertical: true)
        }
    }
}

/// Wraps a label in a link to someone's public profile when they have a username. For a
/// signed-in viewer it also carries Report and Block for that person (a context menu and
/// accessibility actions, `profileSafety`), so every row that names someone offers them.
struct CommunityProfileLink<Label: View>: View {
    let username: String?
    var style: Style = .plain
    var surface: ReportSurface = .leaderboard
    @ViewBuilder var label: Label

    enum Style { case plain, row }

    init(username: String?, style: Style = .plain, surface: ReportSurface = .leaderboard, @ViewBuilder label: () -> Label) {
        self.username = username
        self.style = style
        self.surface = surface
        self.label = label()
    }

    var body: some View {
        link
            .profileSafety(username: username, surface: surface)
    }

    @ViewBuilder
    private var link: some View {
        if let username {
            switch style {
            case .plain:
                NavigationLink(value: AppRoute.profile(username)) { label }
                    .buttonStyle(.plain)
                    .accessibilityHint("Opens their profile")
            case .row:
                NavigationLink(value: AppRoute.profile(username)) { label }
                    .buttonStyle(.row)
                    .accessibilityHint("Opens their profile")
            }
        } else if style == .row {
            label.communityStaticRow()
        } else {
            label
        }
    }
}

// MARK: - The totals band

/// The page's one night band, last on the page: the site's totals, big enough to read
/// across the shop.
struct LeaderboardTotalsBand: View {
    let totals: BoardTotals
    let layout: CommunityLayout

    var body: some View {
        NightBand {
            Group {
                if let pages = layout.pages {
                    // An open iPhone Duo: the words on the left page, the figures on the right.
                    FoldPages(pages) {
                        heading
                    } trailing: {
                        figures
                    }
                } else if layout.isWide {
                    HStack(alignment: .bottom, spacing: 48) {
                        heading.frame(maxWidth: .infinity, alignment: .leading)
                        figures.frame(maxWidth: 480)
                    }
                } else {
                    VStack(alignment: .leading, spacing: 32) {
                        heading
                        figures
                    }
                }
            }
            .communityColumn(layout)
        }
        .clipped()
    }

    private var heading: some View {
        VStack(alignment: .leading, spacing: 16) {
            Text("Nobody was paid to be here")
                .lfText(.h2)
                .fixedSize(horizontal: false, vertical: true)
            Text("No marketing budget and no sales calls. Every account on this board found the site, then dragged their team onto it.")
                .lfText(.lead)
                .frame(maxWidth: 480, alignment: .leading)
                .fixedSize(horizontal: false, vertical: true)
        }
    }

    private var figures: some View {
        VStack(alignment: .leading, spacing: 0) {
            Rule()
            FigureStrip(figures: [
                FigureStrip.Item(value: totals.learners.formatted(),
                                 label: totals.learners == 1 ? "Learner who has earned XP" : "Learners who have earned XP"),
                FigureStrip.Item(value: totals.totalXp.formatted(), label: "XP earned"),
            ], size: .xl)
            // The first figure lines up with the heading above it.
            .padding(.horizontal, -16)
        }
    }
}

// MARK: - The invite card

/// The thin referral ask: one line, one link. The full invite (with a QR) lives on the team page.
struct LeaderboardInviteCard: View {
    let username: String
    let referralCount: Int

    private var link: URL { CommunityInviteLink.signup(ref: username, via: "leaderboard") }

    var body: some View {
        PitCard {
            ViewThatFits(in: .horizontal) {
                HStack(alignment: .top, spacing: 24) {
                    title
                    Spacer(minLength: 0)
                    joined
                }
                VStack(alignment: .leading, spacing: 14) {
                    title
                    joined
                }
            }
            CommunitySub("Send this to someone on your team. They get every lesson on LearnFRC, free, and you both get +25 XP once they confirm their email.")
                .padding(.top, 12)
            CommunityCopyLink(url: link, label: "Referral link")
                .frame(maxWidth: 560, alignment: .leading)
                .padding(.top, 20)
            ShareLink(
                item: link,
                subject: Text("Join me on LearnFRC"),
                message: Text("Learn every part of FRC, free. Join me on LearnFRC:")
            ) {
                Label("Share it", systemImage: "square.and.arrow.up")
            }
            .buttonStyle(.lineSmall)
            .padding(.top, 14)
        }
    }

    private var title: some View {
        Text("A board is better with your team on it")
            .lfText(.h3)
            .fixedSize(horizontal: false, vertical: true)
    }

    @ViewBuilder
    private var joined: some View {
        if referralCount > 0 {
            Figure(value: referralCount.formatted(), label: "Joined through your link")
                .accessibilityLabel("\(referralCount) joined through your link")
        }
    }
}

// MARK: - Learner boards

/// Which part of a board to draw: all of it, or one page's share of a spread on an open
/// iPhone Duo (the lead on the left page, the table on the right).
enum LeaderboardBoardPart: Hashable, Sendable {
    case all
    /// What comes before the table: the podium, or the team ranking's controls and line.
    case lead
    /// The table alone.
    case table
}

/// The weekly or all-time board: the top three in one frame, then ranks four and down as a
/// boxed table.
struct LeaderboardLearnerBoard: View {
    let sheet: BoardSheet
    let isWeekly: Bool
    var myUsername: String?
    let layout: CommunityLayout
    var part: LeaderboardBoardPart = .all

    @Environment(AppModel.self) private var app
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    @Environment(\.pitMetrics) private var metrics
    @ScaledMetric(relativeTo: .subheadline) private var unit: CGFloat = 1

    private func isYou(_ entry: BoardLearner) -> Bool {
        guard let myUsername, let name = entry.username?.lowercased() else { return false }
        return name == myUsername
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            if sheet.learners.isEmpty {
                if part != .table {
                    PitEmptyState(
                        title: isWeekly ? "Nobody has earned XP this week yet" : "No learners on the board yet",
                        message: isWeekly
                            ? "Finish one lesson and the top of this board is yours."
                            : "Finish a lesson to be the first.",
                        actionTitle: "Read lesson one"
                    ) {
                        app.selectedTab = .learn
                    }
                    .frame(maxWidth: 740, alignment: .leading)
                }
            } else {
                if part != .table {
                    Text(isWeekly
                        ? "Ranked by XP earned in the last 7 days, so a week of work beats a year of it."
                        : "Ranked by every point of XP earned since the account was made.")
                        .lfText(.small)
                        .fixedSize(horizontal: false, vertical: true)
                    podium
                        .padding(.top, 20)
                }
                let rest = Array(sheet.learners.dropFirst(3))
                if !rest.isEmpty, part != .lead {
                    table(rest)
                        .padding(.top, part == .table ? 0 : 32)
                }
            }
        }
    }

    // MARK: Podium

    /// The top three in one frame, in rank order left to right: nobody stands higher, and
    /// VoiceOver reads them in the order they sit. On a phone (and at the largest text sizes)
    /// they stack as single rows.
    private var podium: some View {
        let top = Array(sheet.learners.prefix(3))
        let side = layout.isRegular && !dynamicTypeSize.isAccessibilitySize
        return PitFrame(title: "Top three", note: isWeekly ? "This week" : "All time") {
            Group {
                if side {
                    HStack(alignment: .top, spacing: 0) {
                        ForEach(Array(top.enumerated()), id: \.element.id) { index, entry in
                            if index > 0 { Rule(.vertical) }
                            podiumCell(entry)
                        }
                    }
                    .fixedSize(horizontal: false, vertical: true)
                } else {
                    VStack(alignment: .leading, spacing: 0) {
                        ForEach(Array(top.enumerated()), id: \.element.id) { index, entry in
                            if index > 0 { Rule() }
                            podiumRow(entry)
                        }
                    }
                }
            }
            // The cells run to the frame's edges, so the rules between them meet its bar.
            .padding(-metrics.frameBody)
        }
    }

    private func podiumCell(_ entry: BoardLearner) -> some View {
        let you = isYou(entry)
        return CommunityProfileLink(username: entry.username) {
            VStack(alignment: .leading, spacing: 0) {
                HStack(alignment: .firstTextBaseline, spacing: 8) {
                    Text(verbatim: "\(entry.rank)")
                        .lfText(.figureL, color: LF.Palette.muted)
                    Spacer(minLength: 0)
                    if you { PitChip("You", tone: .ink) }
                }
                HStack(spacing: 12) {
                    CommunityAvatar(name: entry.displayName, imageURL: entry.avatarURL, isYou: you, size: 48)
                    VStack(alignment: .leading, spacing: 2) {
                        // A username is one word: full size whenever it fits, and only a name
                        // too long for the cell shrinks rather than breaking. The member line
                        // under it truncates instead.
                        ViewThatFits(in: .horizontal) {
                            podiumCellName(entry)
                                .fixedSize()
                            podiumCellName(entry)
                                .minimumScaleFactor(0.5)
                        }
                        Text(entry.memberLine)
                            .lfText(.small)
                            .lineLimit(1)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .layoutPriority(1)
                }
                .padding(.top, 20)
                CountText(entry.xp, unit: "XP", size: 30)
                    .padding(.top, 24)
                Text(statsLine(entry))
                    .lfText(.label)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.top, 8)
            }
            .padding(metrics.cardPadding)
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            .contentShape(Rectangle())
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(accessibilityText(entry, you: you, leader: entry.rank == 1))
        }
    }

    private func podiumCellName(_ entry: BoardLearner) -> some View {
        Text(entry.displayName)
            .font(LF.Fonts.body(17, weight: .medium, relativeTo: .body))
            .foregroundStyle(LF.Palette.ink)
            .lineLimit(1)
    }

    private func podiumRow(_ entry: BoardLearner) -> some View {
        let you = isYou(entry)
        return CommunityProfileLink(username: entry.username) {
            ViewThatFits(in: .horizontal) {
                HStack(spacing: 12) {
                    podiumRank(entry)
                    CommunityAvatar(name: entry.displayName, imageURL: entry.avatarURL, isYou: you, size: 40)
                    podiumName(entry, you: you)
                        .fixedSize()
                    Spacer(minLength: 8)
                    CountText(entry.xp, unit: "XP")
                        .fixedSize()
                }
                VStack(alignment: .leading, spacing: 8) {
                    HStack(spacing: 12) {
                        podiumRank(entry)
                        CommunityAvatar(name: entry.displayName, imageURL: entry.avatarURL, isYou: you, size: 40)
                    }
                    podiumName(entry, you: you)
                    CountText(entry.xp, unit: "XP")
                        .lineLimit(1)
                        .minimumScaleFactor(0.6)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .padding(.horizontal, 20)
            .padding(.vertical, 16)
            .frame(maxWidth: .infinity, alignment: .leading)
            .contentShape(Rectangle())
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(accessibilityText(entry, you: you, leader: entry.rank == 1))
        }
    }

    private func podiumRank(_ entry: BoardLearner) -> some View {
        Text(verbatim: "\(entry.rank)")
            .lfText(.figure, color: LF.Palette.muted)
            .frame(minWidth: 16, alignment: .leading)
    }

    private func podiumName(_ entry: BoardLearner, you: Bool) -> some View {
        VStack(alignment: .leading, spacing: 3) {
            HStack(spacing: 8) {
                Text(entry.displayName)
                    .font(LF.Fonts.body(17, weight: .medium, relativeTo: .body))
                    .foregroundStyle(LF.Palette.ink)
                    .lineLimit(1)
                    .minimumScaleFactor(0.5)
                if you { PitChip("You", tone: .ink) }
            }
            Text(entry.memberLine)
                .lfText(.small)
                .fixedSize(horizontal: false, vertical: true)
        }
    }

    private func statsLine(_ entry: BoardLearner) -> String {
        "Level \(entry.level), \(CommunityFormat.count(entry.lessons, "lesson"))"
    }

    // MARK: Table

    private func table(_ rows: [BoardLearner]) -> some View {
        let ax = CommunityTableStyle.stacks(dynamicTypeSize, layout)
        return CommunityTableBox(caption: isWeekly ? "Ranks 4 and down, this week" : "Ranks 4 and down, all time") {
            if ax {
                Rule(color: LF.Palette.lineStrong)
            } else {
                CommunityTableHeader {
                    Text("Rank").frame(width: 34 * unit, alignment: .leading)
                    Text("Learner").frame(maxWidth: .infinity, alignment: .leading)
                    if layout.isRegular { Text("Level").frame(width: 48 * unit, alignment: .trailing) }
                    if layout.isFull { Text("Lessons").frame(width: 64 * unit, alignment: .trailing) }
                    Text("XP").frame(width: 64 * unit, alignment: .trailing)
                }
            }
            ForEach(Array(rows.enumerated()), id: \.element.id) { index, entry in
                if index > 0 { Rule() }
                CommunityProfileLink(username: entry.username, style: .row) {
                    if ax { stackedRow(entry) } else { tableRow(entry) }
                }
                .communityOwnRow(isYou(entry))
            }
        }
    }

    private func tableRow(_ entry: BoardLearner) -> some View {
        let you = isYou(entry)
        return HStack(spacing: 12) {
            Text(verbatim: "\(entry.rank)")
                .font(LF.Fonts.body(15, relativeTo: .subheadline).monospacedDigit())
                .foregroundStyle(LF.Palette.ink)
                .frame(width: 34 * unit, alignment: .leading)
            CommunityAvatar(name: entry.displayName, imageURL: entry.avatarURL, isYou: you, size: 36)
            VStack(alignment: .leading, spacing: 2) {
                CommunityRowName(name: entry.displayName, isYou: you)
                Text(entry.memberLine)
                    .lfText(.small)
                    .lineLimit(1)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            if layout.isRegular { CommunityFigureCell("\(entry.level)", width: 48) }
            if layout.isFull { CommunityFigureCell("\(entry.lessons)", width: 64) }
            CommunityFigureCell(entry.xp.formatted(), width: 64, bold: true)
        }
        .padding(.horizontal, CommunityTableStyle.inset)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(accessibilityText(entry, you: you, leader: false))
    }

    private func stackedRow(_ entry: BoardLearner) -> some View {
        let you = isYou(entry)
        return VStack(alignment: .leading, spacing: 6) {
            HStack(alignment: .firstTextBaseline, spacing: 8) {
                if you { LED(true, size: .small) }
                // Two lines at most: a username too long for a line shrinks instead of breaking.
                Text(verbatim: "\(entry.rank). \(entry.displayName)")
                    .font(LF.Fonts.body(16, weight: .medium, relativeTo: .callout))
                    .foregroundStyle(LF.Palette.ink)
                    .lineLimit(2)
                    .minimumScaleFactor(0.5)
                    .fixedSize(horizontal: false, vertical: true)
            }
            if you { PitChip("You", tone: .ink) }
            Text(entry.memberLine)
                .lfText(.small)
                .fixedSize(horizontal: false, vertical: true)
            Text(CommunityFormat.facts("\(entry.xp.formatted()) XP", "level \(entry.level)", CommunityFormat.count(entry.lessons, "lesson")))
                .lfText(.label, color: LF.Palette.ink)
                .fixedSize(horizontal: false, vertical: true)
        }
        .padding(.horizontal, CommunityTableStyle.inset)
        .padding(.vertical, 2)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(accessibilityText(entry, you: you, leader: false))
    }

    private func accessibilityText(_ entry: BoardLearner, you: Bool, leader: Bool) -> String {
        var parts = ["Rank \(entry.rank)\(leader ? ", leader" : "")", entry.displayName]
        if you { parts.append("you") }
        parts.append(entry.memberLine)
        parts.append("\(entry.xp.formatted()) XP")
        parts.append("level \(entry.level)")
        parts.append(CommunityFormat.count(entry.lessons, "lesson"))
        return parts.joined(separator: ", ")
    }
}

// MARK: - Team board

/// Teams by combined XP, or by XP per member (teams of `minMembers` or more).
struct LeaderboardTeamBoard: View {
    let sheet: BoardSheet
    @Binding var ranking: LeaderboardView.TeamRanking
    var myTeam: Int?
    var isSignedIn: Bool
    let layout: CommunityLayout
    var part: LeaderboardBoardPart = .all

    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    @ScaledMetric(relativeTo: .subheadline) private var unit: CGFloat = 1

    private var perMember: Bool { ranking == .perMember }

    var body: some View {
        if sheet.teams.isEmpty {
            if part != .table {
                PitEmptyState(
                    title: "No teams on the board yet",
                    message: "Put your team number in settings and yours is the first."
                ) {
                    if isSignedIn {
                        AccountSettingsLink("Add your team number")
                    }
                }
                .frame(maxWidth: 740, alignment: .leading)
            }
        } else {
            VStack(alignment: .leading, spacing: 0) {
                if part != .table {
                    PitSegmented(
                        selection: $ranking,
                        options: [(value: .total, title: "Total"), (value: .perMember, title: "Per member")],
                        mode: .radio,
                        label: "Team ranking method"
                    )
                    Text(perMember
                        ? "Ranked by XP per member, so a team of 10 can beat a team of 100. Teams under \(sheet.minMembers) members are left off: below that, one person's score is the whole ranking."
                        : "Ranked by the combined XP of everyone signed up with that team number.")
                        .lfText(.small)
                        .fixedSize(horizontal: false, vertical: true)
                        .padding(.top, 16)
                }
                if part != .lead {
                    let rows = perMember ? sheet.teamsPerMember : sheet.teams
                    if rows.isEmpty {
                        PitEmptyState(
                            title: "Nothing to rank yet",
                            message: "No team has \(sheet.minMembers) or more members signed up yet. Get your teammates to add your team number in settings and yours shows up here."
                        )
                        .frame(maxWidth: 740, alignment: .leading)
                        .padding(.top, part == .table ? 0 : 22)
                    } else {
                        table(rows)
                            .padding(.top, part == .table ? 0 : 24)
                    }
                }
            }
        }
    }

    private func table(_ rows: [BoardTeam]) -> some View {
        let ax = CommunityTableStyle.stacks(dynamicTypeSize, layout)
        return CommunityTableBox(caption: perMember ? "Teams by XP per member" : "Teams by total XP") {
            if ax {
                Rule(color: LF.Palette.lineStrong)
            } else {
                CommunityTableHeader {
                    Text("Rank").frame(width: 34 * unit, alignment: .leading)
                    Text("Team").frame(maxWidth: .infinity, alignment: .leading)
                    if layout.isRegular { Text("Members").frame(width: 72 * unit, alignment: .trailing) }
                    Text(perMember ? "XP per member" : "Total XP").frame(width: 104 * unit, alignment: .trailing)
                }
            }
            ForEach(Array(rows.enumerated()), id: \.element.id) { index, team in
                let mine = team.teamNumber == myTeam
                if index > 0 { Rule() }
                Group {
                    if mine {
                        NavigationLink(value: AppRoute.team) { row(team, mine: true, ax: ax) }
                            .buttonStyle(.row)
                            .accessibilityHint("Opens your team")
                    } else {
                        row(team, mine: false, ax: ax)
                            .communityStaticRow()
                    }
                }
                .communityOwnRow(mine)
            }
        }
    }

    @ViewBuilder
    private func row(_ team: BoardTeam, mine: Bool, ax: Bool) -> some View {
        let figure = perMember ? team.avgXp : team.xp
        let other = perMember ? "\(team.xp.formatted()) XP total" : "\(team.avgXp.formatted()) XP per member"
        Group {
            if ax {
                VStack(alignment: .leading, spacing: 6) {
                    HStack(alignment: .firstTextBaseline, spacing: 8) {
                        if mine { LED(true, size: .small) }
                        Text(verbatim: "\(team.rank). Team \(team.teamNumber)")
                            .font(LF.Fonts.body(16, weight: .medium, relativeTo: .callout))
                            .fixedSize(horizontal: false, vertical: true)
                    }
                    if mine { PitChip("Yours", tone: .ink) }
                    Text(CommunityFormat.facts("\(figure.formatted()) \(perMember ? "XP per member" : "XP total")", CommunityFormat.count(team.members, "member")))
                        .lfText(.label, color: LF.Palette.ink)
                        .fixedSize(horizontal: false, vertical: true)
                    Text(other)
                        .lfText(.small)
                        .fixedSize(horizontal: false, vertical: true)
                }
                .padding(.vertical, 2)
            } else {
                HStack(spacing: 12) {
                    Text(verbatim: "\(team.rank)")
                        .font(LF.Fonts.body(15, relativeTo: .subheadline).monospacedDigit())
                        .frame(width: 34 * unit, alignment: .leading)
                    VStack(alignment: .leading, spacing: 2) {
                        CommunityRowName(name: "Team \(team.teamNumber)", isYou: mine, chip: "Yours")
                        Text(other)
                            .lfText(.small)
                            .lineLimit(1)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    if layout.isRegular { CommunityFigureCell("\(team.members)", width: 72) }
                    CommunityFigureCell(figure.formatted(), width: 104, bold: true)
                }
            }
        }
        .foregroundStyle(LF.Palette.ink)
        .padding(.horizontal, CommunityTableStyle.inset)
        .frame(minHeight: LF.Metrics.tap)
        .accessibilityElement(children: .ignore)
        // Verbatim: a team number is a name, so it's "Team 7002", never "Team 7,002".
        .accessibilityLabel(Text(verbatim: "Rank \(team.rank), Team \(team.teamNumber)\(mine ? ", yours" : ""), \(figure.formatted()) \(perMember ? "XP per member" : "XP total"), \(CommunityFormat.count(team.members, "member"))"))
    }
}

// MARK: - Previews

#Preview("Leaderboard, iPhone", traits: .fixedLayout(width: 393, height: 1500)) {
    CommunityPreviewHost { LeaderboardView() }
    .environment(\.colorScheme, .light)
}

#Preview("Leaderboard, iPhone, dark", traits: .fixedLayout(width: 393, height: 852)) {
    CommunityPreviewHost { LeaderboardView(board: .teams) }
        .environment(\.colorScheme, .dark)
}

#Preview("Leaderboard, iPhone, AX3", traits: .fixedLayout(width: 393, height: 1800)) {
    CommunityPreviewHost { LeaderboardView() }
        .environment(\.colorScheme, .light)
        .environment(\.dynamicTypeSize, .accessibility3)
}

#Preview("Leaderboard, iPad", traits: .fixedLayout(width: 1180, height: 1500)) {
    CommunityPreviewHost { LeaderboardView() }
    .environment(\.colorScheme, .light)
}

#Preview("Leaderboard, iPad, dark", traits: .fixedLayout(width: 834, height: 1400)) {
    CommunityPreviewHost { LeaderboardView(board: .allTime) }
        .environment(\.colorScheme, .dark)
}

#Preview("Leaderboard, guest, empty", traits: .fixedLayout(width: 393, height: 852)) {
    CommunityPreviewHost(model: .preview(signedIn: false), client: .previewing(boards: PreviewCommunity.emptyBoards)) {
        LeaderboardView()
    }
    .environment(\.colorScheme, .light)
}

#Preview("Leaderboard, offline with a saved copy", traits: .fixedLayout(width: 393, height: 852)) {
    CommunityPreviewHost(client: .previewing(failing: true, cached: true)) { LeaderboardView() }
    .environment(\.colorScheme, .light)
}

#Preview("Leaderboard, iPhone Duo open", traits: .fixedLayout(width: DuoPreview.innerContent.width, height: 2400)) {
    CommunityPreviewHost { LeaderboardView() }
        .previewFold(.previewBook)
        .environment(\.colorScheme, .light)
}

#Preview("Leaderboard, iPhone Duo open, teams, dark", traits: .fixedLayout(width: DuoPreview.innerContent.width, height: 1800)) {
    CommunityPreviewHost { LeaderboardView(board: .teams) }
        .previewFold(.previewFlat)
        .environment(\.colorScheme, .dark)
}
