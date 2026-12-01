import SwiftUI

/// learnfrc.com/classes in the app: the live classes FRC students teach, Live now and then
/// Upcoming by day. A list only. Every class opens on learnfrc.com in Safari, where signing
/// up, the age step, the parent OK, the recording notice and the class itself all happen; the
/// app shows no video and never asks for the camera or the microphone.
///
/// Everything comes from `GET /api/app/classes` (`ClassesStore`), the same listing the site
/// renders. Signed out, rows say "Taught by an FRC student" and name nobody; signed in, they
/// name the teacher and the site leaves off classes by anyone blocked either way. Each row has
/// Report this class and Block @teacher (App Review 1.2: the title and description are the
/// teacher's words), through the existing `/api/app/reports` and `/api/app/blocks`.
struct ClassesListView: View {
    @Environment(ClassesStore.self) private var injected: ClassesStore?
    @Environment(SafetyStore.self) private var injectedSafety: SafetyStore?
    @Environment(AccountStore.self) private var account
    @Environment(\.scenePhase) private var scenePhase

    /// The class being reported, and its teacher.
    @State private var reporting: ClassReportTarget?
    /// The block confirmation, and the class whose teacher it's about. The target outlives the
    /// dialog (which clears `confirmingBlock` as it closes, before its action's task runs).
    @State private var confirmingBlock = false
    @State private var blockTarget: ClassReportTarget?
    /// Block and report: the block waits until the report sheet closes.
    @State private var blockAfterReport: String?
    @State private var failure: String?
    @State private var authScreen: AuthFlowView.Screen?

    @Environment(\.pitMetrics) private var metrics

    private var store: ClassesStore { injected ?? .shared }
    private var safety: SafetyStore { injectedSafety ?? .shared }

    var body: some View {
        LearnScrollPage(title: "Live classes", refresh: { await reload(force: true) }, place: .route(.classes)) { layout, proxy in
            masthead(layout.column, proxy: proxy)
                .learnColumn(layout)
                .padding(.top, metrics.pageTop)
            content(layout)
                .learnColumn(layout)
                .padding(.top, metrics.sectionGap)
        }
        .toolbar { toolbar }
        .learnHandoff(store.isVisible ? ClassesFeed.webURL : nil, place: .route(.classes))
        .task(id: account.isLoading ? nil : (account.userID?.uuidString ?? "guest")) {
            await reload(force: false)
        }
        .onChange(of: scenePhase) { _, phase in
            if phase == .active { Task { await reload(force: false) } }
        }
        // A block or an unblock anywhere (Settings, a profile, a row here) changes what the
        // site lists for this account.
        .onChange(of: safety.revision) { _, _ in
            Task { await reload(force: true) }
        }
        .sheet(item: $reporting, onDismiss: {
            guard let teacher = blockAfterReport else { return }
            blockAfterReport = nil
            Task { await block(teacher) }
        }) { target in
            ReportSheet(username: target.teacher, surface: .classesList, reportedClass: target.reportedClass)
        }
        .closesOnNavigation($reporting)
        .blockConfirmation(isPresented: $confirmingBlock, username: blockTarget?.teacher ?? "", hidesClasses: true) { thenReport in
            guard let target = blockTarget else { return }
            if thenReport {
                blockAfterReport = target.teacher
                reporting = target
            } else {
                await block(target.teacher)
            }
        }
        .alert("Couldn't do that", isPresented: Binding(get: { failure != nil }, set: { if !$0 { failure = nil } })) {
            Button("OK", role: .cancel) { failure = nil }
        } message: {
            Text(failure ?? "")
        }
        .authSheet(item: $authScreen)
    }

    // MARK: Loading

    private func reload(force: Bool) async {
        guard !account.isLoading else { return }
        await store.load(userID: account.userID, force: force)
    }

    private func block(_ teacher: String) async {
        do {
            try await safety.block(teacher)
            Haptics.success()
        } catch {
            failure = APIError.from(error).message
        }
    }

    private func unblock(_ teacher: String) async {
        do {
            try await safety.unblock(teacher)
        } catch {
            failure = APIError.from(error).message
        }
    }

    // MARK: Toolbar

    @ToolbarContentBuilder private var toolbar: some ToolbarContent {
        if store.isVisible {
            ToolbarItem(placement: .primaryAction) {
                ShareLink(item: ClassesFeed.webURL, subject: Text("Live classes on LearnFRC")) {
                    Label("Share", systemImage: "square.and.arrow.up")
                }
            }
        }
        #if os(macOS)
        ToolbarItem {
            Button {
                Task { await reload(force: true) }
            } label: {
                Label("Refresh", systemImage: "arrow.clockwise")
            }
            .disabled(store.isLoading)
            .help("Check learnfrc.com for classes")
        }
        #endif
    }

    // MARK: Hero

    /// The words, with the wide dark field at 4:3 on the right five columns from 1024pt (none
    /// on a narrower page).
    @ViewBuilder
    private func masthead(_ layout: LearnLayout, proxy: ScrollViewProxy) -> some View {
        let words = heroWords(layout, proxy: proxy)
        if layout.isSplit {
            let gap = metrics.cardGap
            HStack(alignment: .center, spacing: gap) {
                words.frame(width: layout.split(7, gap: gap), alignment: .leading)
                StillView(.fieldWide, ratio: 4 / 3)
                    .frame(width: layout.split(5, gap: gap))
            }
        } else {
            words
        }
    }

    private func heroWords(_ layout: LearnLayout, proxy: ScrollViewProxy) -> some View {
        let wide = layout.contentWidth >= LF.Metrics.regularColumn
        let feed = store.feed
        let hasUpcoming = store.classes(hiding: safety.blockedHandles).contains { !$0.isLive }
        return VStack(alignment: .leading, spacing: 0) {
            Text(ClassesCopy.listHeading)
                .lfText(.h1)
                .fixedSize(horizontal: false, vertical: true)
                .frame(maxWidth: 560, alignment: .leading)
            LearnLede(ClassesCopy.lede)
                .padding(.top, metrics.leadBelowH1)
            Text(ClassesCopy.onTheWeb)
                .lfText(.small)
                .fixedSize(horizontal: false, vertical: true)
                .learnMeasure(56)
                .padding(.top, 12)

            if let feed, !feed.visible {
                // The status note: classes aren't open, with the way to teach once they are.
                PitWell {
                    Text(ClassesCopy.hidden)
                        .fixedSize(horizontal: false, vertical: true)
                    if let teach = feed.teachURL {
                        Button("Apply to teach") { openClassesPageInSafari(teach) }
                            .buttonStyle(.inkSmall)
                            .accessibilityHint("Opens learnfrc.com in Safari")
                            .padding(.top, 6)
                    }
                }
                .frame(maxWidth: 544, alignment: .leading)
                .padding(.top, 28)
            } else if feed != nil {
                let buttons = Group {
                    if hasUpcoming {
                        Button {
                            LF.Motion.perform(LF.Motion.accordion) {
                                proxy.scrollTo(ClassesAnchor.upcoming, anchor: .top)
                            }
                        } label: {
                            HStack(spacing: 10) {
                                Text("See upcoming classes")
                                PitArrow(.forward, size: 18)
                            }
                        }
                        .buttonStyle(PitButtonStyle(.go, fullWidth: !wide))
                    }
                    if let teach = feed?.teachURL {
                        Button("Apply to teach") { openClassesPageInSafari(teach) }
                            .buttonStyle(PitButtonStyle(.line, fullWidth: !wide))
                            .accessibilityHint("Opens learnfrc.com in Safari")
                    }
                }
                ViewThatFits(in: .horizontal) {
                    if wide {
                        HStack(spacing: 12) { buttons }
                    }
                    VStack(alignment: .leading, spacing: 12) { buttons }
                }
                .padding(.top, metrics.actionsBelowLead)
            }
        }
    }

    // MARK: Content

    @ViewBuilder
    private func content(_ layout: LearnLayout) -> some View {
        if let feed = store.feed {
            if feed.visible {
                list(feed, layout: layout)
            }
        } else if store.isLoading || store.lastError == nil {
            ClassesLoadingBlock()
        } else {
            LearnNotice(
                title: "Classes didn't load",
                message: "Couldn't load the classes. \(store.lastError?.message ?? "")",
                kind: .error
            ) {
                Button("Try again") {
                    Task { await reload(force: true) }
                }
                .buttonStyle(.lineSmall)
            }
        }
    }

    @ViewBuilder
    private func list(_ feed: ClassesFeed, layout: LearnLayout) -> some View {
        let rows = store.classes(hiding: safety.blockedHandles)
        let live = rows.filter(\.isLive)
        let groups = ClassDay.group(rows.filter { !$0.isLive })
        VStack(alignment: .leading, spacing: 0) {
            if rows.isEmpty {
                PitEmptyState(title: "No classes yet", message: ClassesCopy.empty)
                    .frame(maxWidth: 640, alignment: .leading)
            }

            if !live.isEmpty {
                VStack(alignment: .leading, spacing: 0) {
                    HStack(alignment: .center, spacing: 16) {
                        LED(true, pulse: true)
                        Text("Live now")
                            .lfText(.h2)
                            .fixedSize(horizontal: false, vertical: true)
                        Spacer(minLength: 12)
                        LabelText(LearnFormat.plural(live.count, "class", "classes") + " running")
                            .fixedSize()
                    }
                    .accessibilityElement(children: .combine)
                    .accessibilityAddTraits(.isHeader)
                    rowList(live)
                        .padding(.top, metrics.headingToContent)
                }
                .padding(.bottom, metrics.sectionGap)
            }

            if !groups.isEmpty {
                LearnSectionHeader(title: "Upcoming classes",
                                   lead: "Grouped by day. Every time on this page is in your own time zone.")
                    .id(ClassesAnchor.upcoming)
                VStack(alignment: .leading, spacing: 48) {
                    ForEach(groups) { group in
                        VStack(alignment: .leading, spacing: 0) {
                            Text(ClassesCopy.day(group.day))
                                .font(LF.Fonts.body(15, weight: .medium, relativeTo: .subheadline))
                                .foregroundStyle(LF.Palette.ink)
                                .padding(.bottom, 12)
                                .accessibilityAddTraits(.isHeader)
                            rowList(group.rows)
                        }
                    }
                }
                .padding(.top, metrics.headingToContent)
            }

            if feed.teachURL != nil {
                teachCard(feed)
                    .padding(.top, rows.isEmpty ? 24 : metrics.sectionGap)
            }
        }
    }

    private func rowList(_ rows: [LiveClass]) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Rule()
            ForEach(rows) { item in
                ClassRow(item: item, safety: rowSafety(item))
                Rule()
            }
        }
    }

    private func teachCard(_ feed: ClassesFeed) -> some View {
        PitCard {
            Text("Teach a class")
                .lfText(.h3)
                .fixedSize(horizontal: false, vertical: true)
            Text("Finished a full FRC season and know a lesson well enough to teach it? Apply to teach a live class on learnfrc.com.")
                .lfText(.small)
                .fixedSize(horizontal: false, vertical: true)
                .learnMeasure(64)
                .padding(.top, 10)
            if let teach = feed.teachURL {
                Button("Teach a class") { openClassesPageInSafari(teach) }
                    .buttonStyle(.inkSmall)
                    .accessibilityHint("Opens learnfrc.com in Safari")
                    .padding(.top, 18)
            }
        }
        .frame(maxWidth: 720, alignment: .leading)
    }

    // MARK: Report and block

    private func rowSafety(_ item: LiveClass) -> ClassRowSafety? {
        if account.isGuest {
            return ClassRowSafety(kind: .guest, signIn: { authScreen = .signIn })
        }
        guard let teacher = safetyTarget(item.teacherUsername, account: account) else { return nil }
        let target = ClassReportTarget(item: item, teacher: teacher)
        return ClassRowSafety(
            kind: .member(teacher: teacher, isBlocked: safety.isBlocked(teacher)),
            report: { reporting = target },
            block: {
                blockTarget = target
                confirmingBlock = true
            },
            unblock: { Task { await unblock(teacher) } }
        )
    }
}

/// A class and the teacher a report about it is filed against.
struct ClassReportTarget: Identifiable, Hashable {
    let reportedClass: ReportedClass
    let teacher: String

    var id: UUID { reportedClass.id }

    init(item: LiveClass, teacher: String) {
        self.reportedClass = ReportedClass(item)
        self.teacher = teacher
    }
}

/// Upcoming classes that start on one day, in the device's time zone.
struct ClassDay: Identifiable {
    let day: Date
    let rows: [LiveClass]

    var id: Date { day }

    /// `rows` by the day they start, earliest first.
    static func group(_ rows: [LiveClass], calendar: Calendar = .current) -> [ClassDay] {
        let grouped = Dictionary(grouping: rows) { calendar.startOfDay(for: $0.startsAt) }
        return grouped.keys.sorted().map { day in
            ClassDay(day: day, rows: (grouped[day] ?? []).sorted { $0.startsAt < $1.startsAt })
        }
    }
}

/// In-page jumps on the classes list.
enum ClassesAnchor: Hashable {
    case upcoming
}

/// Skeleton rows while the first answer is on its way.
private struct ClassesLoadingBlock: View {
    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            SkeletonBlock(height: 28, width: 220)
            ForEach(0..<3, id: \.self) { _ in
                SkeletonBlock(height: 88)
                    .padding(.top, 6)
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Loading live classes")
    }
}

// MARK: - Previews

#Preview("Classes, signed in", traits: .fixedLayout(width: 393, height: 2000)) {
    NavigationStack { ClassesListView() }
        .environment(ClassesStore.preview(.preview(signedIn: true)))
        .environment(SafetyStore.preview())
        .appEnvironment(.preview)
}

#Preview("Classes, guest, dark", traits: .fixedLayout(width: 393, height: 2000)) {
    NavigationStack { ClassesListView() }
        .environment(ClassesStore.preview(.preview(signedIn: false)))
        .environment(SafetyStore.preview())
        .appEnvironment(.preview(signedIn: false))
        .environment(\.colorScheme, .dark)
}

#Preview("Classes, none yet, iPad", traits: .fixedLayout(width: 1024, height: 900)) {
    NavigationStack { ClassesListView() }
        .environment(ClassesStore.preview(ClassesFeed(visible: true, classes: [], liveNow: 0, teachURL: AppConfig.webBase.appending(path: "apply/teach"), version: "1")))
        .environment(SafetyStore.preview())
        .appEnvironment(.preview)
}

#Preview("Classes, iPad", traits: .fixedLayout(width: 1180, height: 1600)) {
    NavigationStack { ClassesListView() }
        .environment(ClassesStore.preview(.preview(signedIn: true)))
        .environment(SafetyStore.preview())
        .appEnvironment(.preview)
}
