import SwiftUI

/// The Home tab: what to open next and how the week is going, in that order.
///
/// Runs top to bottom as one page, like the site's dashboard:
/// - the masthead (who's here and a one-line tally, or the site's claim for a guest),
/// - the one-time "Want reminder emails?" card when the account hasn't answered,
/// - the one lesson to open (the first-run loop when nothing is finished yet), or, once the
///   site's one question is answered, the five-lesson plan for that answer until it's done
///   (learnfrc.com/start, `HomeStartPlan.swift`),
/// - the weekly goal from the server's `rhythm` and `rhythmCopy`, with the seven-day strip,
/// - once the site has opened them, the live classes card (`HomeLiveClassesCard`),
/// - the next badge, the tally, the team snippet, and the newest articles.
///
/// Guests get the same page warmly: the loop, an on-device week, what an account adds, the
/// question that picks a plan. On iPad and Mac the page splits into two columns, each told
/// its own width (`pitWidth`) so a narrow side column gets compact type.
///
/// The shell wraps this in the Home tab's `NavigationStack` and registers `AppRoute`
/// destinations; every link here is a `NavigationLink(value: AppRoute)`.
struct HomeView: View {
    @Environment(AppModel.self) private var model
    @Environment(CatalogStore.self) private var catalog
    @Environment(ProgressStore.self) private var progress
    @Environment(AccountStore.self) private var account
    @Environment(ReferenceStore.self) private var reference
    @Environment(Connectivity.self) private var connectivity
    @Environment(StartPlanStore.self) private var injectedStartPlan: StartPlanStore?
    @Environment(ClassesStore.self) private var injectedClasses: ClassesStore?
    @Environment(SafetyStore.self) private var injectedSafety: SafetyStore?
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    @Environment(\.fold) private var windowFold

    private let teamSource: HomeTeamSource
    private let onSignIn: (() -> Void)?
    private let onCreateAccount: (() -> Void)?

    @State private var width: CGFloat = 0
    @State private var teamModel = HomeTeamModel()
    @State private var emailPhase = HomeEmailCardPhase.asking
    /// The answer just picked, while its plan card plays its entrance.
    @State private var arrivingGoal: String?
    private let emailSession = HomeEmailPromptSession.shared

    /// - Parameters:
    ///   - onSignIn: shows sign-in for a guest. Defaults to switching to the You tab.
    ///   - onCreateAccount: shows sign-up for a guest. Defaults to switching to the You tab.
    init(onSignIn: (() -> Void)? = nil, onCreateAccount: (() -> Void)? = nil) {
        self.init(team: .live, onSignIn: onSignIn, onCreateAccount: onCreateAccount)
    }

    /// Previews pass a fixed team instead of calling `/api/app/team`.
    init(team: HomeTeamSource, onSignIn: (() -> Void)? = nil, onCreateAccount: (() -> Void)? = nil) {
        self.teamSource = team
        self.onSignIn = onSignIn
        self.onCreateAccount = onCreateAccount
    }

    var body: some View {
        // The fold and the margins come from outside the scroll view, where the page measures
        // its room; the width is still the one the scroll view offers (see below).
        FoldReader { geometry, fold in
            let layout = HomeLayout(width: width, largeType: dynamicTypeSize.isAccessibilitySize,
                                    margins: geometry.lfPageMargins, fold: fold)
            ScrollViewReader { proxy in
                scrollView(proxy, layout: layout)
            }
        }
        // Nothing on Home takes typing, so the keyboard never insets it: on iPad a keyboard
        // inset once outlived the sign-in sheet and left a blank band under the last card.
        #if os(iOS)
        .ignoresSafeArea(.keyboard, edges: .bottom)
        #endif
        .navigationTitle("Home")
        #if os(iOS)
        .navigationBarTitleDisplayMode(.inline)
        // The wordmark replaces the title; on iPhone Duo's inner screen held upright it moves
        // from the middle of the bar, over the crease, to the leading edge.
        .toolbar(removing: windowFold.isVertical ? .title : nil)
        #endif
        .toolbar { toolbar }
        .closesShareSheetsOnNavigation()
        .task(id: teamTaskKey) { await loadTeam(force: false) }
        .task(id: startPlanTaskKey) { await loadStartPlan() }
        .task(id: classesTaskKey) { await loadClasses(force: false) }
        .onChange(of: account.userID) { old, new in
            emailPhase = .asking
            // The plan's ticks belonged to the account that was signed in.
            if old != nil, old != new { startPlan.dropAccountTicks() }
        }
    }

    private func scrollView(_ proxy: ScrollViewProxy, layout: HomeLayout) -> some View {
        ScrollView {
            Group {
                if width > 0 {
                    page(layout, proxy: proxy)
                } else {
                    Color.clear.frame(height: 1)
                }
            }
            .padding(.leading, layout.margins.leading)
            .padding(.trailing, layout.margins.trailing)
            .padding(.top, HomeLayout.topPadding(wide: layout.isWide))
            .padding(.bottom, HomeLayout.bottomPadding(wide: layout.isWide))
            .frame(maxWidth: .infinity)
            // Report exactly the offered width, so a block that rounds a fraction of a point
            // wide can't widen the scroll view and, through the gutter (4% of this width),
            // change the layout it was measured from (the lesson's iPad freeze; see
            // `LessonPageFrame`).
            .modifier(LessonOfferedWidthModifier(maxWidth: .infinity))
            .onGeometryChange(for: CGFloat.self) { $0.size.width.rounded(.down) } action: { width = $0 }
        }
        // Comes back where it was left when the Mac builds the tab again.
        .remembersScroll(.root)
        .groundBackground()
        .refreshable { await refresh() }
    }

    // MARK: Toolbar

    @ToolbarContentBuilder private var toolbar: some ToolbarContent {
        #if os(iOS)
        ToolbarItem(placement: windowFold.isVertical ? .topBarLeading : .principal) {
            Wordmark(height: 20, label: "LearnFRC")
        }
        .sharedBackgroundVisibility(.hidden)
        .lfAxisBehavior(.horizontalOnly)
        #else
        ToolbarItem(placement: .primaryAction) {
            Button {
                Task { await refresh() }
            } label: {
                Label("Refresh", systemImage: "arrow.clockwise")
            }
            // No shortcut here: View > Refresh owns Command-R.
            .disabled(model.isRefreshingAll)
            .help("Refresh lessons and progress from learnfrc.com")
        }
        #endif
    }

    // MARK: Page

    @ViewBuilder
    private func page(_ layout: HomeLayout, proxy: ScrollViewProxy) -> some View {
        HomeStackLayout(spacing: layout.stackSpacing, avoiding: layout.bandAcross) {
            if account.isLoading {
                loadingPage
                    .frame(maxWidth: layout.pages?.leading ?? .infinity, alignment: .leading)
            } else {
                masthead(layout)
                statusNote(layout)
                if layout.isWide {
                    HomeColumnsLayout(
                        mainWidth: layout.mainWidth,
                        sideWidth: layout.sideWidth,
                        columnSpacing: layout.columnSpacing,
                        spacing: layout.stackSpacing
                    ) {
                        twoColumns(layout, proxy: proxy)
                    }
                } else {
                    singleColumn(layout, proxy: proxy)
                }
            }
        }
        // The masthead's column (the whole page, or the leading page on iPhone Duo) picks
        // compact or regular type; the two columns below each re-pick by their own width.
        .pitWidth(layout.mastheadWidth)
        .frame(width: layout.contentWidth, alignment: .topLeading)
    }

    /// iPad and Mac: the lesson and the week on the left, everything about the account and
    /// the team on the right, and the shelves (bookmarks, the start question, the articles)
    /// in whichever column is shorter, so the page ends level rather than with a long run
    /// of empty ground beside one column. On iPhone Duo's inner screen held upright the two
    /// columns are its two pages, meeting either side of the crease. Each column sets its own
    /// type size by its width (`pitWidth`); a shelf that can land in either takes the
    /// narrower one's.
    @ViewBuilder
    private func twoColumns(_ layout: HomeLayout, proxy: ScrollViewProxy) -> some View {
        let main = layout.mainWidth
        let side = layout.sideWidth
        let either = min(main, side)
        leadCard(large: main >= 600, wideSteps: main >= 640, proxy: proxy)
            .id(HomeAnchor.lead)
            .pitWidth(main)
            .homeColumn(.main)
        weekCard(wide: main >= 560)
            .pitWidth(main)
            .homeColumn(.main)
        emailCard
            .pitWidth(side)
            .homeColumn(.side)
        liveClassesCard
            .pitWidth(side)
            .homeColumn(.side)
        guestAccountCard
            .pitWidth(side)
            .homeColumn(.side)
        nextUnlockCard
            .pitWidth(side)
            .homeColumn(.side)
        tally(columns: side >= 360 ? 3 : 2)
            .pitWidth(side)
            .homeColumn(.side)
        teamCard
            .pitWidth(side)
            .homeColumn(.side)
        bookmarks
            .pitWidth(either)
            .homeColumn(.either)
        startGoals(wide: main >= 600, proxy: proxy)
            .pitWidth(either)
            .homeColumn(.either)
        articles
            .pitWidth(either)
            .homeColumn(.either)
    }

    /// iPhone (and narrow windows): one column, most important first.
    @ViewBuilder
    private func singleColumn(_ layout: HomeLayout, proxy: ScrollViewProxy) -> some View {
        let width = layout.contentWidth
        emailCard
        leadCard(large: width >= 600, wideSteps: width >= 640 && !layout.largeType, proxy: proxy)
            .id(HomeAnchor.lead)
        weekCard(wide: width >= 560 && !layout.largeType)
        liveClassesCard
        bookmarks
        guestAccountCard
        if width >= 640, !layout.largeType, hasNextUnlock, isSignedIn {
            HStack(alignment: .top, spacing: layout.stackSpacing) {
                nextUnlockCard
                teamCard
            }
            .pitWidth((width - layout.stackSpacing) / 2)
            tally(columns: 3)
        } else {
            nextUnlockCard
            // The grid drops to two columns or one by itself once "departments" wouldn't fit
            // a column on one line (from XXXL on a phone).
            tally(columns: width >= 330 ? 3 : 2)
            teamCard
        }
        startGoals(wide: width >= 600 && !layout.largeType, proxy: proxy)
        articles
    }

    // MARK: State

    private var me: Me? { account.me }
    private var isSignedIn: Bool { me != nil }
    private var isGuest: Bool { account.isGuest }
    private var completed: Int { progress.completedTotal }
    private var hasNextUnlock: Bool { isSignedIn && progress.nextUnlock != nil && completed > 0 }

    private var departmentsOpen: Int {
        catalog.departments.reduce(0) { count, department in
            let p = progress.departmentProgress(department)
            return count + (p.done > 0 && p.done < p.total ? 1 : 0)
        }
    }

    private var streak: Int { progress.rhythm?.currentStreak ?? 0 }

    private var teamPhase: HomeTeamModel.Phase {
        switch teamSource {
        case .fixed(let team): .loaded(team)
        case .live: teamModel.phase
        }
    }

    private var teamTaskKey: String {
        "\(account.userID?.uuidString ?? "guest")|\(me?.profile.teamNumber ?? 0)|\(connectivity.isOnline)|\(progressStamp)"
    }

    /// Changes whenever this account's lessons change on the server: a completion, a queued
    /// one syncing, or the guest lessons a sign-in moved in (`ProgressStore.progressRevision`
    /// goes up once the move is done). The team snippet counts the same lessons, so it
    /// reloads then instead of showing the roster from before.
    private var progressStamp: String {
        "\(progress.progressRevision)|\(completed)|\(progress.pendingLessonIDs.count)"
    }

    // MARK: Start plan

    private var startPlan: StartPlanStore { injectedStartPlan ?? .shared }

    private var startAnswers: [HomeStartAnswer] {
        HomeStartAnswer.all(reference: reference, catalog: catalog)
    }

    /// The saved answer, while the site still offers it (its `readStartGoalId` drops an id it
    /// no longer knows). Before the reference data arrives, the saved one stands.
    private var startGoalID: String? {
        guard let id = startPlan.goalID else { return nil }
        return reference.startGoals.isEmpty || reference.startGoal(id: id) != nil ? id : nil
    }

    /// The plan in the lead card's place: from the moment an answer is saved until every
    /// lesson on it is done. Nil when there's no answer, the question is open again, or the
    /// plan is finished (Home goes back to the usual next lesson then).
    private var startPlanPhase: HomeStartPlanSection.Phase? {
        guard let goalID = startGoalID, !startPlan.isChanging else { return nil }
        if let plan = startPlan.plan, plan.goal.id == goalID {
            if startPlan.isFinished(plan, progress: progress) { return nil }
            return .ready(HomeStartPlanModel(plan: plan, store: startPlan, catalog: catalog, progress: progress, reference: reference))
        }
        if !startPlan.isLoading, let error = startPlan.lastError { return .failed(error.message) }
        return .loading
    }

    private var startPathSlug: String {
        if let plan = startPlan.plan, plan.goal.id == startGoalID { return plan.pathSlug }
        return startGoalID.flatMap { reference.startGoal(id: $0)?.pathSlug } ?? ""
    }

    private var startPathTitle: String {
        if let plan = startPlan.plan, plan.goal.id == startGoalID, !plan.pathTitle.isEmpty { return plan.pathTitle }
        return reference.path(slug: startPathSlug)?.title ?? ""
    }

    /// The account's handle for "You're set, maya." (Home never prints a full name).
    private var startHandle: String? {
        guard let me, !me.needsUsernameSetup, let username = me.profile.username, !username.isEmpty else { return nil }
        return username
    }

    private var startPlanTaskKey: String {
        "\(startGoalID ?? "-")|\(connectivity.isOnline)|\(catalog.isLoaded)|\(account.isLoading)"
    }

    // MARK: Live classes

    private var classes: ClassesStore { injectedClasses ?? .shared }
    private var safety: SafetyStore { injectedSafety ?? .shared }

    /// Read once the account is known (so a guest list isn't fetched and then dropped by the
    /// sign-in being restored), again for another account, and when the connection returns.
    private var classesTaskKey: String {
        "\(account.userID?.uuidString ?? "guest")|\(account.isLoading)|\(connectivity.isOnline)"
    }

    private func loadClasses(force: Bool) async {
        guard !account.isLoading else { return }
        await classes.load(userID: account.userID, force: force)
    }

    /// Nothing at all until the site says classes are open (`visible`).
    @ViewBuilder private var liveClassesCard: some View {
        if classes.isVisible, let feed = classes.feed {
            HomeLiveClassesCard(feed: feed, classes: classes.classes(hiding: safety.blockedHandles))
                .transition(.opacity)
        }
    }

    // MARK: Masthead

    /// The greeting, on the leading page on iPhone Duo and across the page everywhere else.
    @ViewBuilder
    private func masthead(_ layout: HomeLayout) -> some View {
        Group {
            if let me {
                HomeMemberMasthead(me: me, summary: memberSummary, stacked: layout.largeType)
            } else {
                HomeGuestMasthead(lessonCount: catalog.allLessons.count, departmentCount: catalog.departments.count)
            }
        }
        .frame(maxWidth: layout.pages?.leading ?? .infinity, alignment: .leading)
    }

    private var memberSummary: String {
        guard completed > 0 else {
            return "No lessons done yet. Open one and this page starts keeping score."
        }
        let running = streak > 1 ? ", \(streak) days running" : ""
        return "\(HomeCopy.count(completed, "lesson")) done, \(HomeCopy.count(departmentsOpen, "department")) open\(running)."
    }

    // MARK: Status

    @ViewBuilder
    private func statusNote(_ layout: HomeLayout) -> some View {
        let pending = progress.pendingLessonIDs.count
        let maxWidth = min(640, layout.pages?.leading ?? 640)
        if !connectivity.isOnline {
            PitNotice(
                kind: .offline,
                title: "You're offline",
                message: pending > 0
                    ? "\(HomeCopy.count(pending, "lesson")) saved here will sync when you're online."
                    : "Lessons and quizzes still work, and anything you finish syncs when you're back online."
            )
            .frame(maxWidth: maxWidth, alignment: .leading)
            .accessibilityElement(children: .combine)
        } else if pending > 0 {
            PitWell(led: .on) {
                Text("\(HomeCopy.count(pending, "lesson")) saved here, syncing with learnfrc.com.")
                    .fixedSize(horizontal: false, vertical: true)
            }
            .frame(maxWidth: maxWidth, alignment: .leading)
            .accessibilityElement(children: .combine)
        }
    }

    // MARK: Sections

    @ViewBuilder private var emailCard: some View {
        if isSignedIn, (account.emailPrompt && !emailSession.askLater) || emailPhase != .asking {
            HomeEmailChoiceCard(phase: $emailPhase)
                .transition(.opacity)
        }
    }

    @ViewBuilder
    private func leadCard(large: Bool, wideSteps: Bool, proxy: ScrollViewProxy) -> some View {
        if startPlan.isChanging, !startAnswers.isEmpty {
            // "Change the route": the question comes back where the plan was.
            startPicker(wide: large, selectedID: startPlan.goalID, proxy: proxy)
                .transition(.homeLeave)
        } else if let phase = startPlanPhase {
            HomeStartPlanSection(
                phase: phase,
                pathSlug: startPathSlug,
                pathTitle: startPathTitle,
                handle: startHandle,
                wide: large,
                arriving: arrivingGoal != nil && arrivingGoal == startGoalID,
                onChange: { changeStartGoal(proxy) },
                onRetry: { retryStartPlan() }
            )
        } else if !catalog.isLoaded {
            HomeCatalogPlaceholder(loading: catalog.isRefreshing || catalog.lastError == nil) {
                let model = self.model
                Task { await model.refreshAll() }
            }
        } else if completed == 0 {
            HomeFirstRunCard(location: progress.continueLesson, isGuest: !isSignedIn, wide: wideSteps)
        } else if let location = progress.continueLesson {
            let tally = progress.departmentProgress(location.department)
            HomeContinueCard(
                location: location,
                departmentDone: tally.done,
                departmentTotal: tally.total,
                fresh: false,
                large: large
            )
        } else {
            HomeAllDoneCard(lessonCount: catalog.allLessons.count, departmentCount: catalog.departments.count)
        }
    }

    @ViewBuilder
    private func weekCard(wide: Bool) -> some View {
        if let rhythm = progress.rhythm, let copy = progress.rhythmCopy {
            HomeWeekCard(rhythm: rhythm, copy: copy, onDevice: progress.rhythmIsOnDevice, wide: wide)
        } else if isSignedIn {
            HomeWeekPlaceholder(loading: progress.isRefreshing || (connectivity.isOnline && progress.lastError == nil))
        }
    }

    @ViewBuilder private var nextUnlockCard: some View {
        if hasNextUnlock, let unlock = progress.nextUnlock {
            HomeNextUnlockCard(unlock: unlock)
        }
    }

    /// Hidden until there's something to count: a new account isn't greeted by six zeros.
    @ViewBuilder
    private func tally(columns: Int) -> some View {
        if isSignedIn, completed > 0 {
            HomeTally(
                xp: progress.xp,
                level: progress.level,
                streak: streak,
                lessons: completed,
                departmentsOpen: departmentsOpen,
                departmentsDone: progress.certificates.count,
                badgesEarned: progress.earnedAchievements.count,
                badgesTotal: catalog.achievements.count,
                movingGuestLessons: progress.isMovingGuestLessons ? progress.movingGuestLessonIDs.count : 0,
                columns: columns
            )
        }
    }

    @ViewBuilder private var teamCard: some View {
        if let me, !me.needsUsernameSetup {
            if let number = me.profile.teamNumber {
                HomeTeamCard(teamNumber: number, phase: teamPhase)
            } else if !me.isProvisional {
                HomeTeamNudge()
            }
        }
    }

    @ViewBuilder private var guestAccountCard: some View {
        if isGuest {
            HomeGuestAccountCard(
                lessonsOnDevice: completed,
                onCreateAccount: { (onCreateAccount ?? showAccountTab)() },
                onSignIn: { (onSignIn ?? showAccountTab)() }
            )
        }
    }

    /// The one question, for anyone with nothing finished and no answer saved yet: the whole
    /// question, or the one-line card once it's been put away with "Skip for now". Once
    /// answered, the plan takes the lead card's place instead (`leadCard`).
    @ViewBuilder
    private func startGoals(wide: Bool, proxy: ScrollViewProxy) -> some View {
        if completed == 0, startGoalID == nil, !startPlan.isChanging, !startAnswers.isEmpty {
            if startPlan.isSkipped {
                HomeStartPrompt { startPlan.unskip() }
            } else {
                startPicker(wide: wide, selectedID: nil, proxy: proxy)
                    .transition(.homeLeave)
            }
        }
    }

    private func startPicker(wide: Bool, selectedID: String?, proxy: ScrollViewProxy) -> some View {
        HomeStartPicker(
            answers: startAnswers,
            lessonCount: catalog.allLessons.count,
            departmentCount: catalog.departments.count,
            selectedID: selectedID,
            wide: wide,
            onChoose: { chooseStartGoal($0, proxy: proxy) },
            onBrowse: { browseGuides() },
            onSkip: { skipStartQuestion() }
        )
    }

    /// The lessons set aside with the bookmark, once there are any.
    @ViewBuilder private var bookmarks: some View {
        let saved = progress.bookmarkedLessons
        if !saved.isEmpty {
            HomeBookmarksShelf(lessons: saved)
        }
    }

    @ViewBuilder private var articles: some View {
        let recent = Array(catalog.articles.prefix(3))
        if !recent.isEmpty {
            HomeRecentArticles(articles: recent)
        }
    }

    private var loadingPage: some View {
        VStack(alignment: .leading, spacing: 24) {
            HStack(alignment: .center, spacing: 14) {
                SkeletonBlock(height: 48, width: 48)
                VStack(alignment: .leading, spacing: 12) {
                    SkeletonBlock(height: 36, width: 240)
                    SkeletonBlock(height: 16, width: 280)
                }
            }
            HomeCatalogPlaceholder(loading: true)
            HomeWeekPlaceholder(loading: true)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Loading your progress")
    }

    // MARK: Actions

    private func showAccountTab() {
        model.selectedTab = .profile
    }

    /// Saves the answer for a year and shows its plan where the lead card was. The moment
    /// (spec 2.7): the question slides out over 200ms (`homeLeave`) and the plan card springs
    /// in with its steps (`HomeStartPlanSection.arriving`); under Reduce Motion it simply swaps.
    private func chooseStartGoal(_ goal: StartGoal, proxy: ScrollViewProxy) {
        Haptics.select()
        let store = startPlan
        let signedIn = isSignedIn
        arrivingGoal = goal.id
        // Saved now, so the question leaves and the plan takes the lead card's place in this
        // update; the page goes up to it once it's laid out, then the plan fills in below its
        // top edge, so the scroll stays put.
        LF.Motion.perform(.homeLeave) {
            store.answer(goal.id)
        }
        Task { @MainActor in
            try? await Task.sleep(for: .milliseconds(60))
            LF.Motion.perform(LF.Motion.accordion) {
                proxy.scrollTo(HomeAnchor.lead, anchor: .top)
            }
            // Home's own load usually has it already (the answer changed its task key); this
            // covers answering the same goal again after a plan that didn't come back.
            await store.loadPlanIfNeeded(signedIn: signedIn)
            // The entrance has played by now; a card built again later just sits there.
            try? await Task.sleep(for: .seconds(2))
            if arrivingGoal == goal.id { arrivingGoal = nil }
        }
    }

    private func changeStartGoal(_ proxy: ScrollViewProxy) {
        startPlan.beginChange()
        LF.Motion.perform(LF.Motion.accordion) {
            proxy.scrollTo(HomeAnchor.lead, anchor: .top)
        }
    }

    /// "Skip for now": back to the plan when changing an answer, else the question folds up.
    private func skipStartQuestion() {
        if startPlan.isChanging {
            startPlan.endChange()
        } else {
            startPlan.skip()
        }
    }

    private func retryStartPlan() {
        let store = startPlan
        let signedIn = isSignedIn
        Task { await store.retry(signedIn: signedIn) }
    }

    /// "Browse all N departments": the Guides tab, at its department wall.
    private func browseGuides() {
        model.popToRoot(.learn)
        model.selectedTab = .learn
    }

    private func loadStartPlan() async {
        guard !account.isLoading else { return }
        startPlan.expireIfNeeded()
        let known = catalog.isLoaded ? Set(catalog.allLessons.map(\.id)) : nil
        await startPlan.loadPlanIfNeeded(signedIn: isSignedIn, knownLessons: known)
    }

    private func refresh() async {
        let model = self.model
        let startPlan = self.startPlan
        let signedIn = isSignedIn
        async let everything: Void = model.refreshAll()
        // The plan's rows never reshuffle (finished lessons stay as ticked rows), so asking
        // again only brings the site's ticks and any change to the route.
        async let plan: Void = startPlan.retry(signedIn: signedIn)
        async let liveClasses: Void = loadClasses(force: true)
        await loadTeam(force: true)
        await everything
        await plan
        await liveClasses
    }

    private func loadTeam(force: Bool) async {
        guard case .live = teamSource, let me else { return }
        await teamModel.load(teamNumber: me.profile.teamNumber, online: connectivity.isOnline, force: force, stamp: progressStamp)
    }
}

/// In-page jumps on Home.
enum HomeAnchor: Hashable {
    /// The lead card: the plan, the question while it's being changed, or the next lesson.
    case lead
}

// MARK: - Masthead pieces

/// The signed-in masthead: the account's handle, never anyone's full name on Home.
private struct HomeMemberMasthead: View {
    let me: Me
    let summary: String
    /// Accessibility text sizes: the avatar sits above the greeting instead of beside it.
    var stacked = false

    @ScaledMetric(relativeTo: .title) private var avatarSize: CGFloat = 48

    private var handle: String { me.profile.username ?? "there" }

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Group {
                if stacked {
                    VStack(alignment: .leading, spacing: 12) {
                        avatar
                        greeting
                    }
                } else {
                    HStack(alignment: .center, spacing: 16) {
                        avatar
                        greeting
                    }
                }
            }
            Text(summary)
                .lfText(.lead)
                .fixedSize(horizontal: false, vertical: true)
                .frame(maxWidth: 560, alignment: .leading)
                .padding(.top, 16)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private var avatar: some View {
        InitialsAvatar(
            name: me.profile.username ?? "?",
            seed: me.user.id.uuidString.lowercased(),
            imageURL: me.profile.avatarURL,
            size: min(avatarSize, 96)
        )
    }

    private var greeting: some View {
        Text("Hey, \(handle)")
            .lfText(.h1)
            .fixedSize(horizontal: false, vertical: true)
    }
}

/// The guest masthead: the site's homepage claim and its counts, from the catalog.
private struct HomeGuestMasthead: View {
    let lessonCount: Int
    let departmentCount: Int

    private var lead: String {
        guard lessonCount > 0, departmentCount > 0 else {
            return "Every department, from wiring to the Impact Award, free to read."
        }
        return "\(HomeCopy.count(lessonCount, "lesson")) in \(HomeCopy.count(departmentCount, "department")), free to read."
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("Free lessons for every job on an FRC team")
                .lfText(.h1)
                .fixedSize(horizontal: false, vertical: true)
                .frame(maxWidth: 760, alignment: .leading)
            Text(lead)
                .lfText(.lead)
                .fixedSize(horizontal: false, vertical: true)
                .frame(maxWidth: 560, alignment: .leading)
                .padding(.top, 16)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

/// Stands in for the lesson card while the catalog loads, or says it didn't.
private struct HomeCatalogPlaceholder: View {
    var loading: Bool
    var onRetry: () -> Void = {}

    var body: some View {
        if loading {
            PitCard {
                VStack(alignment: .leading, spacing: 12) {
                    SkeletonBlock(height: 13, width: 90)
                    SkeletonBlock(height: 26)
                    SkeletonBlock(height: 26, width: 210)
                    SkeletonBlock(height: 6, width: 230)
                        .padding(.top, 8)
                }
                .accessibilityElement(children: .ignore)
                .accessibilityLabel("Loading the guides")
            }
        } else {
            PitNotice(kind: .error,
                      title: "The guides didn't load",
                      message: "Nothing you've finished is affected.") {
                Button("Try again", action: onRetry)
            }
        }
    }
}

// MARK: - Previews

private struct HomePreviewHost: View {
    let model: AppModel
    var team: Team? = PreviewData.team

    var body: some View {
        NavigationStack {
            HomeView(team: .fixed(team))
                .navigationDestination(for: AppRoute.self) { route in
                    Text(String(describing: route))
                        .lfText(.body)
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                        .groundBackground()
                }
        }
        .appEnvironment(model)
    }
}

#Preview("Signed in, iPhone", traits: .fixedLayout(width: 393, height: 2600)) {
    HomePreviewHost(model: .preview(phase: .building))
        .environment(\.colorScheme, .light)
}

#Preview("Signed in, iPhone, dark", traits: .fixedLayout(width: 393, height: 2600)) {
    HomePreviewHost(model: .preview(phase: .goalMet))
        .environment(\.colorScheme, .dark)
}

#Preview("Email question, iPhone", traits: .fixedLayout(width: 393, height: 1400)) {
    HomePreviewHost(model: .preview(phase: .returning, me: PreviewData.meWithEmailPrompt))
        .environment(\.colorScheme, .light)
}

#Preview("New account, iPhone", traits: .fixedLayout(width: 393, height: 2600)) {
    HomePreviewHost(model: .preview(phase: .new))
        .environment(\.colorScheme, .light)
}

#Preview("Guest, iPhone", traits: .fixedLayout(width: 393, height: 2600)) {
    HomePreviewHost(model: .preview(signedIn: false, phase: .new))
        .environment(\.colorScheme, .light)
}

#Preview("Guest, start plan, iPhone", traits: .fixedLayout(width: 393, height: 2600)) {
    HomePreviewHost(model: .preview(signedIn: false, phase: .new))
        .environment(StartPlanStore.preview(goal: "code", plan: HomeStartPreviewData.plan))
        .environment(\.colorScheme, .light)
}

#Preview("New account, start plan, iPad", traits: .fixedLayout(width: 1180, height: 1700)) {
    HomePreviewHost(model: .preview(phase: .new))
        .environment(StartPlanStore.preview(goal: "code", plan: HomeStartPreviewData.plan))
        .environment(\.colorScheme, .light)
}

#Preview("Guest, changing the answer, iPhone", traits: .fixedLayout(width: 393, height: 2600)) {
    HomePreviewHost(model: .preview(signedIn: false, phase: .new))
        .environment(StartPlanStore.preview(goal: "code", plan: HomeStartPreviewData.plan, changing: true))
        .environment(\.colorScheme, .dark)
}

#Preview("Guest, question skipped, iPhone", traits: .fixedLayout(width: 393, height: 2600)) {
    HomePreviewHost(model: .preview(signedIn: false, phase: .new))
        .environment(StartPlanStore.preview(skipped: true))
        .environment(\.colorScheme, .light)
}

#Preview("Guest, iPhone, dark", traits: .fixedLayout(width: 393, height: 2600)) {
    HomePreviewHost(model: .preview(signedIn: false, phase: .building))
        .environment(\.colorScheme, .dark)
}

#Preview("Offline, saved to sync, iPhone", traits: .fixedLayout(width: 393, height: 1200)) {
    HomePreviewHost(model: .preview(phase: .building, pendingLessonIDs: [PreviewData.lesson.id], online: false))
        .environment(\.colorScheme, .light)
}

#Preview("Signed in, iPad", traits: .fixedLayout(width: 1180, height: 1500)) {
    HomePreviewHost(model: .preview(phase: .building, me: PreviewData.meWithEmailPrompt))
        .environment(\.colorScheme, .light)
}

#Preview("Signed in, iPad, dark", traits: .fixedLayout(width: 1180, height: 1500)) {
    HomePreviewHost(model: .preview(phase: .goalMet))
        .environment(\.colorScheme, .dark)
}

#Preview("Signed in, iPad portrait", traits: .fixedLayout(width: 820, height: 2000)) {
    HomePreviewHost(model: .preview(phase: .resting))
        .environment(\.colorScheme, .light)
}

#Preview("Guest, iPad", traits: .fixedLayout(width: 1180, height: 1500)) {
    HomePreviewHost(model: .preview(signedIn: false, phase: .firstLesson))
        .environment(\.colorScheme, .light)
}

#Preview("Guest, iPad, dark", traits: .fixedLayout(width: 1180, height: 1500)) {
    HomePreviewHost(model: .preview(signedIn: false, phase: .new))
        .environment(\.colorScheme, .dark)
}

#Preview("Large type, iPhone", traits: .fixedLayout(width: 393, height: 3600)) {
    HomePreviewHost(model: .preview(phase: .building))
        .dynamicTypeSize(.accessibility2)
        .environment(\.colorScheme, .light)
}

#if DEBUG
#Preview("Signed in, Duo book", traits: .fixedLayout(width: 867, height: 1800)) {
    HomePreviewHost(model: .preview(phase: .building))
        .previewFold(.previewBook)
        .environment(\.colorScheme, .light)
}

#Preview("Guest, Duo book, large type", traits: .fixedLayout(width: 867, height: 3000)) {
    HomePreviewHost(model: .preview(signedIn: false, phase: .new))
        .previewFold(.previewFlat)
        .dynamicTypeSize(.accessibility3)
}

#Preview("Signed in, Duo laptop", traits: .duoLaptop) {
    HomePreviewHost(model: .preview(phase: .building))
        .previewFold(.previewLaptop)
}

#Preview("Signed in, Duo cover", traits: .fixedLayout(width: 382, height: 1400)) {
    HomePreviewHost(model: .preview(phase: .building))
        .previewFold(.previewClosed)
}
#endif
