import SwiftUI

/// Your own record (the site's `/profile`): who you are, your record, what you can change,
/// every figure the account holds printed once, certificates, and the badge list. A guest
/// sees what this device has kept and what an account would add.
///
/// It's the root of the "You" tab. Links push `AppRoute`s (settings, your public page,
/// a certificate, the badge gallery), so it expects the shell's
/// `.navigationDestination(for: AppRoute.self)` in its stack.
///
/// Type-led, no still. On a wide column (and across an open iPhone Duo) it's two columns: who
/// you are, your record, bookmarks and what's on file on the left; what you can change,
/// certificates and badges on the right.
///
/// Privacy: the only full name shown is the signed-in person's own.
struct ProfileView: View {
    @Environment(AccountStore.self) private var account
    @Environment(ProgressStore.self) private var progress
    @Environment(CatalogStore.self) private var catalog

    @State private var authScreen: AuthFlowView.Screen?

    /// Which record the page shows. When it changes (signing in, signing out) the page goes
    /// back to the top, so the record never opens half scrolled away.
    private var authKey: String {
        switch account.state {
        case .signedIn(let me): "in-\(me.user.id.uuidString)"
        case .guest: "guest"
        case .loading: "loading"
        }
    }

    var body: some View {
        AccountPage(maxWidth: 1080, resetKey: authKey, avoidsKeyboard: false, place: .root, fold: .spread) { page in
            VStack(alignment: .leading, spacing: 0) {
                switch account.state {
                case .signedIn(let me):
                    signedIn(me, page: page)
                case .guest:
                    guest(page: page)
                case .loading:
                    loading
                        .foldLeadingPage(page.pages)
                }
            }
        }
        .navigationTitle("You")
        #if os(iOS)
        .navigationBarTitleDisplayMode(.inline)
        #endif
        .toolbar {
            ToolbarItem(placement: .primaryAction) {
                AccountSettingsLink {
                    Label("Settings", systemImage: "gearshape")
                }
            }
        }
        .authSheet(item: $authScreen)
        .refreshable {
            async let me: Void = account.refreshMe(force: true)
            async let records: Void = progress.refresh(force: true)
            _ = await (me, records)
        }
    }

    // MARK: Signed in

    @ViewBuilder
    private func signedIn(_ me: Me, page: AccountPageLayout) -> some View {
        let figures = ProfileFigures(me: me, progress: progress, catalog: catalog)
        let width = page.width

        if let pages = page.pages {
            // An open iPhone Duo: the record on the left page; what you can change, the
            // certificates and the badges on the right.
            FoldPages(pages) {
                recordColumn(me, figures, tableWide: false)
            } trailing: {
                changeAndEarnedColumn(me, wide: false)
            }
        } else if width >= 860 {
            HStack(alignment: .top, spacing: 48) {
                recordColumn(me, figures, tableWide: true)
                    .frame(maxWidth: .infinity, alignment: .leading)
                changeAndEarnedColumn(me, wide: false)
                    .frame(maxWidth: .infinity, alignment: .leading)
            }
        } else {
            ProfileMemberHead(me: me)

            ProfileRecordFrame(figures: figures)
                .padding(.top, 28)

            changeColumn(me)
                .padding(.top, 24)

            ProfileBookmarksLink()
                .padding(.top, 40)

            provisionalNote(me)

            onFile(me, figures, wide: width >= 640)
                .padding(.top, 56)

            ProfileCertificates(wide: width >= 760)
                .padding(.top, 56)

            ProfileBadgeChecklist(wide: width >= 760)
                .padding(.top, 56)

            ApplyLinkRow(topPadding: 44)
        }
    }

    /// Who you are, your record, your bookmarks and every figure on file.
    private func recordColumn(_ me: Me, _ figures: ProfileFigures, tableWide: Bool) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            ProfileMemberHead(me: me)
            ProfileRecordFrame(figures: figures)
                .padding(.top, 28)
            ProfileBookmarksLink()
                .padding(.top, 40)
            provisionalNote(me)
            onFile(me, figures, wide: tableWide)
                .padding(.top, 56)
        }
    }

    /// What you can change, then what you've earned.
    private func changeAndEarnedColumn(_ me: Me, wide: Bool) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            changeColumn(me)
            ProfileCertificates(wide: wide)
                .padding(.top, 56)
            ProfileBadgeChecklist(wide: wide)
                .padding(.top, 56)
            ApplyLinkRow(topPadding: 44)
        }
    }

    /// What you can change, and under it the site admin box (admins only; it takes no room
    /// for anyone else).
    private func changeColumn(_ me: Me) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            ProfileChangeBox(me: me)
            AdminYouSection(topPadding: 24)
        }
    }

    @ViewBuilder
    private func provisionalNote(_ me: Me) -> some View {
        if me.isProvisional {
            PitNotice(kind: .offline, title: "You're offline",
                      message: "Showing what this device knows. Your name, team and badges fill in when you're back online.")
                .padding(.top, 24)
        }
    }

    private func onFile(_ me: Me, _ figures: ProfileFigures, wide: Bool) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            AccountSectionHeading(title: "Everything on file")
            AccountSubText("Every figure this account holds, printed once. Nothing here is shared with anyone unless you send them your handle.")
                .frame(maxWidth: 600, alignment: .leading)
                .padding(.top, 8)
            ProfileSpecSheet(rows: specRows(me, figures), wide: wide)
                .padding(.top, 16)
        }
    }

    private func specRows(_ me: Me, _ f: ProfileFigures) -> [ProfileSpecSheet.Row] {
        let p = me.profile
        var rows: [ProfileSpecSheet.Row] = [
            .init(label: "Total XP", value: f.xp.formatted(), note: .text(f.movingNote.map { "\($0), this catches up in a moment" } ?? "10 XP a lesson, more on a streak")),
            .init(label: "Level", value: f.level.formatted(), note: .text("\(f.toNextLevel) XP to level \(f.level + 1)")),
            .init(label: "Tier", value: f.tier, note: .text("Rookie, Contender, Veteran, All-Star, Champion")),
            // While guest lessons move in, the count isn't the account's yet (it can be just
            // the lessons on their way in), so it waits rather than print a smaller total.
            f.lessonsArePending
                ? .init(label: "Lessons passed", value: "Catching up", note: .text("\(f.movingNote ?? "Moving guest lessons in"), this catches up in a moment"))
                : .init(label: "Lessons passed", value: f.lessons.formatted(), note: .text("Every lesson you've passed, on any device")),
            .init(label: "Badges earned", value: "\(f.badgesEarned) of \(f.badgesTotal)", note: .text("The list below")),
            .init(label: "Certificates", value: f.certificates.formatted(), note: .text("One for each department you finish")),
            .init(label: "Role", value: p.roleKind.displayName, note: .route("Set in Settings", .settings)),
        ]
        if let team = p.teamNumber {
            rows.append(.init(label: "Team", value: "Team \(team)", note: .text("Printed beside your name on the leaderboard")))
        } else {
            rows.append(.init(label: "Team", value: "Not set", note: .route("Add it in Settings", .settings)))
        }
        rows.append(.init(
            label: "Member since",
            value: p.createdAt?.formatted(.dateTime.month(.wide).year()) ?? "Not recorded",
            note: .text("The day the account was made")
        ))
        if let username = p.username {
            rows.append(.init(label: "Username", value: "@\(username)", note: .web("learnfrc.com/u/\(username)", AccountLinks.publicProfile(username))))
        } else {
            rows.append(.init(label: "Username", value: "Not set", note: .route("Pick one in Settings", .settings)))
        }
        return rows
    }

    // MARK: Guest

    @ViewBuilder
    private func guest(page: AccountPageLayout) -> some View {
        let header = AccountHeader(
            title: "You're reading as a guest.",
            lede: "Nothing here needs an account. Lessons you finish are kept on this device. An account keeps them everywhere, prints your certificates and puts you on your team's page.",
            level: .h1
        )
        let tally = ProfileGuestTally(lessons: progress.completedTotal, rhythm: progress.rhythm)
        let actions = VStack(alignment: .leading, spacing: 0) {
            AccountPitchList()
            ViewThatFits(in: .horizontal) {
                HStack(spacing: 12) { guestButtons }
                VStack(alignment: .leading, spacing: 12) { guestButtons }
            }
            .padding(.top, 24)
        }

        if let pages = page.pages {
            // An open iPhone Duo: what this device kept on the left page, what an account
            // adds on the right.
            FoldPages(pages) {
                VStack(alignment: .leading, spacing: 0) {
                    header
                    tally.padding(.top, 32)
                }
            } trailing: {
                VStack(alignment: .leading, spacing: 0) {
                    actions
                    ProfileBookmarksLink()
                        .padding(.top, 44)
                    ApplyLinkRow(topPadding: 36)
                }
            }
        } else {
            header

            Group {
                if page.width >= 820 {
                    HStack(alignment: .top, spacing: 48) {
                        tally.frame(width: 360)
                        actions
                    }
                } else {
                    VStack(alignment: .leading, spacing: 36) {
                        tally
                        actions
                    }
                }
            }
            .padding(.top, 32)

            ProfileBookmarksLink()
                .padding(.top, 44)

            ApplyLinkRow(topPadding: 36)
        }
    }

    /// The one green action on the guest page is making the account.
    @ViewBuilder
    private var guestButtons: some View {
        Button("Create a free account") { authScreen = .signUp }
            .buttonStyle(.go)
        Button("Sign in") { authScreen = .signIn }
            .buttonStyle(.line)
    }

    private var loading: some View {
        VStack(alignment: .leading, spacing: 14) {
            HStack(spacing: 18) {
                SkeletonBlock(height: 64, width: 64)
                VStack(alignment: .leading, spacing: 10) {
                    SkeletonBlock(height: 28, width: 220)
                    SkeletonBlock(height: 16, width: 140)
                }
            }
            SkeletonBlock(height: 180)
                .padding(.top, 14)
            SkeletonBlock(height: 18)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Loading your progress")
    }
}

// MARK: - Figures

/// The numbers on the page, from the freshest source: progress (updated after every
/// completion) for XP, falling back to `/me`.
struct ProfileFigures {
    let xp: Int
    let level: Int
    let tier: String
    let xpIntoLevel: Int
    let toNextLevel: Int
    let lessons: Int
    let badgesEarned: Int
    let badgesTotal: Int
    let certificates: Int
    /// Guest lessons from this device still being moved into the account (just after sign-in).
    /// Until the server answers, `lessons` can be these alone, and XP, level and badges are
    /// behind, so the page says so rather than presenting these numbers as final.
    let movingGuestLessons: Int

    @MainActor
    init(me: Me, progress: ProgressStore, catalog: CatalogStore) {
        let xp = max(progress.xp, me.profile.xp)
        let level = XPRules.level(forXP: xp)
        self.xp = xp
        self.level = level
        self.tier = XPRules.tier(forLevel: level)
        self.xpIntoLevel = XPRules.xpIntoLevel(xp)
        self.toNextLevel = XPRules.xpToNextLevel(xp)
        self.lessons = progress.completedTotal
        self.badgesTotal = catalog.achievements.count
        self.badgesEarned = catalog.achievements.filter { progress.isEarned($0) }.count
        self.certificates = progress.certificates.count
        self.movingGuestLessons = progress.isMovingGuestLessons ? progress.movingGuestLessonIDs.count : 0
    }

    /// True while guest lessons are moving in: until the refresh after the move lands, the
    /// lessons figure can be the incoming lessons alone (the account's own aren't read yet),
    /// so screens show it as pending instead of a total smaller than the real one.
    var lessonsArePending: Bool { movingGuestLessons > 0 }

    /// "Moving 3 guest lessons in", while that's happening.
    var movingNote: String? {
        guard movingGuestLessons > 0 else { return nil }
        return movingGuestLessons == 1 ? "Moving 1 guest lesson in" : "Moving \(movingGuestLessons) guest lessons in"
    }
}

/// A row of figures (the site's stat: a figure over its label) with vertical rules between
/// them, stacked with rules between at the accessibility sizes. A figure that has its own
/// spoken words (the lessons while they catch up) reads those instead.
struct ProfileFigureRow: View {
    struct Item: Identifiable {
        let value: String
        let label: String
        /// What VoiceOver reads instead of "value, label".
        var spoken: String?
        var id: String { label }
    }

    let items: [Item]

    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        if typeSize >= .accessibility1 {
            VStack(alignment: .leading, spacing: 0) {
                ForEach(Array(items.enumerated()), id: \.element.id) { index, item in
                    if index > 0 { Rule() }
                    cell(item)
                        .padding(.vertical, 12)
                }
            }
        } else {
            HStack(alignment: .top, spacing: 0) {
                ForEach(Array(items.enumerated()), id: \.element.id) { index, item in
                    if index > 0 { Rule(.vertical) }
                    cell(item)
                        .padding(.leading, index == 0 ? 0 : 16)
                        .padding(.trailing, 16)
                }
            }
            .fixedSize(horizontal: false, vertical: true)
        }
    }

    @ViewBuilder
    private func cell(_ item: Item) -> some View {
        let figure = Figure(value: item.value, label: item.label)
            .frame(maxWidth: .infinity, alignment: .leading)
        if let spoken = item.spoken {
            figure
                .accessibilityElement(children: .ignore)
                .accessibilityLabel(spoken)
        } else {
            figure
        }
    }
}

// MARK: - Who you are

/// The top of the page: the avatar beside your name (h2) and handle, the chips (role, team,
/// when you joined) and your bio. Type-led, no card.
struct ProfileMemberHead: View {
    let me: Me

    @Environment(\.pitRegular) private var regular
    @Environment(\.dynamicTypeSize) private var typeSize

    private var p: Profile { me.profile }

    private var displayName: String {
        if let name = p.fullName?.accountTrimmed, !name.isEmpty { return name }
        if let username = p.username { return username }
        // An Apple Hide My Email address starts with random letters, not a name.
        if AccountStore.isApplePrivateRelayEmail(me.user.email) { return "You" }
        return me.user.email?.split(separator: "@").first.map(String.init) ?? "You"
    }

    private var joined: String? {
        p.createdAt.map { "Joined \($0.formatted(.dateTime.month(.abbreviated).year()))" }
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            ViewThatFits(in: .horizontal) {
                HStack(alignment: .center, spacing: 18) { avatar; nameBlock }
                VStack(alignment: .leading, spacing: 14) { avatar; nameBlock }
            }

            AccountFlowLayout(spacing: 8) {
                PitChip(p.roleKind.displayName)
                if let team = p.teamNumber { PitChip("Team \(team)") }
                if let joined, !typeSize.isAccessibilitySize { PitChip(joined) }
            }
            .padding(.top, 18)
            // A chip stays on one line, and at the accessibility sizes "Joined Oct 2026" can
            // be wider than the column, so it's printed as a line that can wrap instead.
            if let joined, typeSize.isAccessibilitySize {
                LabelText(joined)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.top, 10)
            }

            if let bio = p.bio, !bio.accountTrimmed.isEmpty {
                Text(bio)
                    .lfText(.small)
                    .fixedSize(horizontal: false, vertical: true)
                    .frame(maxWidth: 560, alignment: .leading)
                    .padding(.top, 14)
            }
        }
    }

    private var avatar: some View {
        InitialsAvatar(name: displayName, seed: p.username ?? me.user.email, imageURL: p.avatarURL, size: regular ? 80 : 64)
    }

    private var nameBlock: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(displayName)
                .lfText(.h2)
                .fixedSize(horizontal: false, vertical: true)
            Text(p.handle ?? "No username yet")
                .lfText(.small)
        }
    }
}

// MARK: - Your record

/// Level, XP and lessons in a frame, with the meter to the next level under them.
struct ProfileRecordFrame: View {
    let figures: ProfileFigures

    var body: some View {
        PitFrame(title: "Your record") {
            VStack(alignment: .leading, spacing: 20) {
                ProfileFigureRow(items: [
                    .init(value: figures.level.formatted(), label: "Level"),
                    .init(value: figures.xp.formatted(), label: "XP"),
                    figures.lessonsArePending
                        // A figure that isn't known yet: an ellipsis where the number goes,
                        // never a smaller number than the real one.
                        ? .init(value: "\u{2026}", label: "Lessons", spoken: "Lessons, catching up")
                        : .init(value: figures.lessons.formatted(), label: figures.lessons == 1 ? "Lesson" : "Lessons"),
                ])
                MeterView(
                    value: Double(figures.xpIntoLevel) / Double(XPRules.xpPerLevel),
                    label: "To level \(figures.level + 1)",
                    valueText: "\(figures.xpIntoLevel) of \(XPRules.xpPerLevel) XP"
                )
                // Just after sign-in, this device's guest lessons are on their way into the
                // account: the lessons figure waits, and XP and the level catch up in a moment.
                if let note = figures.movingNote {
                    LabelText("\(note), lessons and XP catch up in a moment")
                        .fixedSize(horizontal: false, vertical: true)
                }
            }
        }
    }
}

// MARK: - What you can change

/// The two things that are editable, sharing your page, and the one number that belongs to
/// nobody else.
struct ProfileChangeBox: View {
    let me: Me

    var body: some View {
        PitCard {
            VStack(alignment: .leading, spacing: 16) {
                // Side by side while they fit whole, stacked otherwise.
                ViewThatFits(in: .horizontal) {
                    HStack(spacing: 12) { buttons }
                    VStack(alignment: .leading, spacing: 12) { buttons }
                }
                AccountSubText("Your name, team number, role and bio live in Settings. Your real name is never on your public page.")

                if me.referralCount > 0 {
                    VStack(alignment: .leading, spacing: 12) {
                        Rule()
                        CountText(me.referralCount, unit: me.referralCount == 1 ? "teammate you brought in" : "teammates you brought in")
                    }
                }
            }
        }
    }

    @ViewBuilder
    private var buttons: some View {
        AccountSettingsLink {
            Text("Edit your profile")
        }
        .buttonStyle(.lineSmall)
        .accessibilityHint("Name, team number, role and bio.")

        if let username = me.profile.username {
            NavigationLink("Your public page", value: AppRoute.profile(username))
                .buttonStyle(.lineSmall)
                .accessibilityHint("What a teammate sees at the link you share.")

            ShareLink(
                item: AccountLinks.publicProfile(username),
                subject: Text("@\(username) on LearnFRC"),
                message: Text("My LearnFRC page")
            ) {
                Label("Share my page", systemImage: "square.and.arrow.up")
            }
            .buttonStyle(.ghostSmall)
        }
    }
}

// MARK: - Everything on file

/// "Everything on file": the figure, its value, and where it comes from, as the site's table
/// in a card. Three columns on wide windows; on narrow ones each row stacks its note under the
/// figure.
struct ProfileSpecSheet: View {
    struct Row: Identifiable {
        enum Note {
            case text(String)
            case route(String, AppRoute)
            case web(String, URL)
        }

        let label: String
        let value: String
        let note: Note
        var id: String { label }
    }

    let rows: [Row]
    let wide: Bool

    var body: some View {
        PitCard(padding: 0) {
            if wide {
                Grid(alignment: .leadingFirstTextBaseline, horizontalSpacing: 24, verticalSpacing: 0) {
                    // The column heads (VoiceOver reads each row as a whole instead).
                    GridRow {
                        headText("Figure")
                        headText("Value")
                        headText("Where it comes from")
                    }
                    Rule(color: LF.Palette.lineStrong)
                        .gridCellUnsizedAxes(.horizontal)
                    ForEach(Array(rows.enumerated()), id: \.element.id) { index, row in
                        GridRow {
                            labelText(row.label)
                                .padding(.vertical, 12)
                            valueText(row.value)
                                .padding(.vertical, 12)
                            note(row.note)
                                .frame(maxWidth: .infinity, alignment: .leading)
                                .padding(.vertical, 12)
                        }
                        if index < rows.count - 1 {
                            Rule()
                                .gridCellUnsizedAxes(.horizontal)
                        }
                    }
                }
                .padding(.horizontal, 20)
            } else {
                VStack(alignment: .leading, spacing: 0) {
                    ForEach(Array(rows.enumerated()), id: \.element.id) { index, row in
                        if index > 0 { Rule() }
                        VStack(alignment: .leading, spacing: 4) {
                            // Label and value on one line while both fit whole; the value under
                            // the label otherwise (the largest sizes), so neither is cut short.
                            ViewThatFits(in: .horizontal) {
                                HStack(alignment: .firstTextBaseline, spacing: 12) {
                                    labelText(row.label)
                                        .fixedSize()
                                    Spacer(minLength: 8)
                                    valueText(row.value)
                                        .fixedSize()
                                }
                                VStack(alignment: .leading, spacing: 2) {
                                    labelText(row.label)
                                        .fixedSize(horizontal: false, vertical: true)
                                    valueText(row.value, wraps: true)
                                }
                            }
                            note(row.note)
                        }
                        .padding(.vertical, 12)
                        .accessibilityElement(children: .combine)
                    }
                }
                .padding(.horizontal, 20)
            }
        }
    }

    private func headText(_ text: String) -> some View {
        LabelText(text)
            .padding(.top, 14)
            .padding(.bottom, 10)
            .accessibilityHidden(true)
    }

    private func labelText(_ label: String) -> some View {
        Text(label)
            .font(LF.Fonts.body(15, relativeTo: .subheadline))
            .foregroundStyle(LF.Palette.ink)
    }

    private func valueText(_ value: String, wraps: Bool = false) -> some View {
        Text(value)
            .font(LF.Fonts.body(15, weight: .medium, relativeTo: .subheadline))
            .monospacedDigit()
            .foregroundStyle(LF.Palette.ink)
            .lineLimit(wraps ? nil : 1)
            .minimumScaleFactor(wraps ? 1 : 0.8)
            .fixedSize(horizontal: false, vertical: wraps)
    }

    @ViewBuilder
    private func note(_ note: Row.Note) -> some View {
        switch note {
        case .text(let text):
            Text(text)
                .lfText(.small)
                .fixedSize(horizontal: false, vertical: true)
        case .route(let text, let route):
            if route == .settings {
                AccountSettingsLink(text)
                    .buttonStyle(AccountTextButtonStyle(size: 14))
            } else {
                NavigationLink(text, value: route)
                    .buttonStyle(AccountTextButtonStyle(size: 14))
            }
        case .web(let text, let url):
            Link(text, destination: url)
                .buttonStyle(AccountTextButtonStyle(size: 14))
        }
    }
}

// MARK: - Certificates

/// The departments finished (each opens its certificate), or, with none yet, the ones
/// closest to done.
struct ProfileCertificates: View {
    let wide: Bool

    @Environment(ProgressStore.self) private var progress
    @Environment(CatalogStore.self) private var catalog

    var body: some View {
        let certificates = progress.certificates
        VStack(alignment: .leading, spacing: 0) {
            AccountSectionHeading(
                title: "Certificates",
                note: certificates.isEmpty ? nil : "\(certificates.count) earned"
            )
            if certificates.isEmpty {
                let rows = started
                PitEmptyState(
                    title: "No certificates yet",
                    message: rows.isEmpty
                        ? "Finish every lesson in a department and it prints a certificate with your name on it. Pass a lesson's quiz and its department shows up here."
                        : "Finish every lesson in a department and it prints a certificate with your name on it. These are the closest."
                )
                .padding(.top, 16)
                if !rows.isEmpty {
                    LazyVGrid(columns: closestColumns, alignment: .leading, spacing: 16) {
                        ForEach(rows) { row in
                            startedCard(row)
                        }
                    }
                    .padding(.top, 16)
                }
            } else {
                AccountSubText("One for every department you've finished. Open one to save it or share it.")
                    .padding(.top, 8)
                PitRows {
                    ForEach(certificates) { department in
                        certificateRow(department)
                    }
                }
                .padding(.top, 16)
            }
        }
    }

    private func certificateRow(_ department: Department) -> some View {
        NavigationLink(value: AppRoute.certificate(department.id)) {
            HStack(spacing: 14) {
                DeptPictogram(slug: department.slug, size: 44)
                VStack(alignment: .leading, spacing: 3) {
                    Text(department.name)
                        .font(LF.Fonts.body(16, weight: .medium, relativeTo: .callout))
                        .foregroundStyle(LF.Palette.ink)
                        .multilineTextAlignment(.leading)
                        .fixedSize(horizontal: false, vertical: true)
                    if let date = progress.completionDate(of: department) {
                        LabelText("Finished \(date.formatted(.dateTime.month(.abbreviated).day().year()))")
                    }
                }
                Spacer(minLength: 8)
                PitArrow()
                    .foregroundStyle(LF.Palette.muted)
            }
        }
        .buttonStyle(.row)
        .accessibilityHint("Opens the certificate")
    }

    /// A department with some lessons passed, for the "closest to done" cards.
    private struct Started: Identifiable {
        let department: Department
        let done: Int
        let total: Int
        var id: UUID { department.id }
        var fraction: Double { total > 0 ? Double(done) / Double(total) : 0 }
    }

    private var started: [Started] {
        var rows: [Started] = []
        for department in catalog.departments {
            let counts = progress.departmentProgress(department)
            if counts.done > 0, counts.total > 0 {
                rows.append(Started(department: department, done: counts.done, total: counts.total))
            }
        }
        rows.sort { $0.fraction > $1.fraction }
        return Array(rows.prefix(3))
    }

    private var closestColumns: [GridItem] {
        wide
            ? Array(repeating: GridItem(.flexible(), spacing: 16, alignment: .top), count: 3)
            : [GridItem(.flexible())]
    }

    private func startedCard(_ row: Started) -> some View {
        NavigationLink(value: AppRoute.department(row.department.id)) {
            PitCard(linked: true) {
                VStack(alignment: .leading, spacing: 12) {
                    // Two lines keep the three cards level on a wide window; one card per row
                    // on a phone shows the whole name at any text size.
                    Text(row.department.name)
                        .font(LF.Fonts.body(16, weight: .medium, relativeTo: .callout))
                        .foregroundStyle(LF.Palette.ink)
                        .multilineTextAlignment(.leading)
                        .lineLimit(wide ? 2 : nil)
                        .fixedSize(horizontal: false, vertical: !wide)
                    MeterView(value: row.fraction, valueText: "\(row.done) of \(row.total)", style: .slim)
                }
            }
        }
        .buttonStyle(.tile)
        .accessibilityLabel("\(row.department.name), \(row.done) of \(row.total) lessons")
    }
}

// MARK: - Badges

/// Badges as a list you read down: each one's LED is lit or off AND its line says which, so
/// the state never rests on colour. Unearned lesson badges show how close they are.
struct ProfileBadgeChecklist: View {
    let wide: Bool

    @Environment(ProgressStore.self) private var progress
    @Environment(CatalogStore.self) private var catalog

    var body: some View {
        let badges = catalog.achievements.sorted { $0.sortOrder < $1.sortOrder }
        let earned = badges.filter { progress.isEarned($0) }.count
        VStack(alignment: .leading, spacing: 0) {
            AccountSectionHeading(title: "Badges")
            AccountSubText(earned > 0
                ? "\(earned) of \(badges.count) earned."
                : "None earned yet. Every one of them comes out of lessons you were going to read anyway.")
                .padding(.top, 8)

            if badges.isEmpty {
                AccountSubText("The badge list is empty right now. It fills back in when the next season's set is published.")
                    .padding(.top, 14)
            } else {
                LazyVGrid(
                    columns: accountColumns(wide ? 2 : 1, spacing: 32),
                    alignment: .leading,
                    spacing: 0
                ) {
                    ForEach(badges) { badge in
                        badgeRow(badge)
                            .padding(.vertical, 14)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .overlay(alignment: .top) { Rule() }
                    }
                }
                .padding(.top, 16)

                NavigationLink("See every badge", value: AppRoute.achievements)
                    .buttonStyle(.textLinkGo)
                    .padding(.top, 8)
            }
        }
    }

    private func badgeRow(_ badge: Achievement) -> some View {
        let isEarned = progress.isEarned(badge)
        // Only lesson-count badges show how close they are (the site's `isNudgeableCriteria`):
        // a streak badge never dangles, and a finished count never sits under "not yet".
        let toward = (isEarned || !badge.criteria.isNudgeable) ? nil : progress.progress(toward: badge)
        return HStack(alignment: .top, spacing: 14) {
            LED(isEarned)
                .padding(.top, 5)
            VStack(alignment: .leading, spacing: 4) {
                Text(badge.name)
                    .font(LF.Fonts.body(16, weight: .medium, relativeTo: .callout))
                    .foregroundStyle(LF.Palette.ink)
                    .fixedSize(horizontal: false, vertical: true)
                LabelText(statusLine(badge, earned: isEarned))
                Text(badge.description)
                    .lfText(.small)
                    .fixedSize(horizontal: false, vertical: true)
                if let toward, toward.target > 1, toward.current > 0, toward.remaining > 0 {
                    MeterView(value: toward.fraction, valueText: "\(toward.current) of \(toward.target)", style: .slim)
                        .frame(maxWidth: 260)
                        .padding(.top, 4)
                }
            }
        }
        .accessibilityElement(children: .combine)
    }

    private func statusLine(_ badge: Achievement, earned: Bool) -> String {
        guard earned else { return "Not yet" }
        if let date = progress.earnedDate(badge) {
            return "Earned \(date.formatted(.dateTime.month(.abbreviated).day().year()))"
        }
        return "Earned"
    }
}

// MARK: - Bookmarks

/// The way into the reading list (the site's `/bookmarks`): a ruled row with how many
/// lessons are saved. Guests get the same row; their bookmarks live on this device.
struct ProfileBookmarksLink: View {
    @Environment(ProgressStore.self) private var progress
    @Environment(AccountStore.self) private var account
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        let count = progress.bookmarkedLessons.count
        PitRows {
            NavigationLink(value: AppRoute.bookmarks) {
                Group {
                    if typeSize.isAccessibilitySize {
                        // The words get the whole width; the count and arrow go under them.
                        VStack(alignment: .leading, spacing: 10) {
                            words(count)
                            HStack(alignment: .center, spacing: 14) {
                                CountText(count, unit: "saved")
                                    .fixedSize()
                                Spacer(minLength: 8)
                                arrow
                            }
                        }
                    } else {
                        HStack(alignment: .center, spacing: 14) {
                            words(count)
                                .frame(maxWidth: .infinity, alignment: .leading)
                            CountText(count, unit: "saved")
                                .fixedSize()
                            arrow
                        }
                    }
                }
                .padding(.vertical, 4)
            }
            .buttonStyle(.row)
            .accessibilityLabel(Text(verbatim: "Bookmarks, \(count) saved"))
            .accessibilityHint("Opens the lessons you saved")
        }
    }

    private func words(_ count: Int) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text("Bookmarks")
                .lfText(.h4)
            Text(detail(count))
                .lfText(.small)
                .multilineTextAlignment(.leading)
                .fixedSize(horizontal: false, vertical: true)
            if account.isGuest {
                LabelText("Saved on this device")
            }
        }
    }

    private var arrow: some View {
        PitArrow()
            .foregroundStyle(LF.Palette.muted)
    }

    private func detail(_ count: Int) -> String {
        switch count {
        case 0: "Nothing saved yet. Every lesson has a bookmark on it."
        case 1: "1 lesson saved, ready to pick up any time."
        default: "\(count) lessons saved, ready to pick up any time."
        }
    }
}

// MARK: - Guest tally

/// What this device has kept for a guest.
struct ProfileGuestTally: View {
    let lessons: Int
    let rhythm: Rhythm?

    var body: some View {
        PitFrame(title: "On this device") {
            VStack(alignment: .leading, spacing: 16) {
                ProfileFigureRow(items: items)
                Text(lessons > 0 ? "Sign up and these move onto your account." : "Pass a quiz and it's counted here.")
                    .lfText(.small)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
    }

    private var items: [ProfileFigureRow.Item] {
        var items: [ProfileFigureRow.Item] = [
            .init(value: lessons.formatted(), label: lessons == 1 ? "Lesson passed" : "Lessons passed"),
        ]
        if let rhythm {
            items.append(.init(value: "\(rhythm.windowCount) of \(rhythm.goal)", label: Self.sentenceCase(rhythm.windowLabel)))
        }
        return items
    }

    /// "this week" as a label: "This week".
    private static func sentenceCase(_ text: String) -> String {
        guard let first = text.first else { return text }
        return first.uppercased() + text.dropFirst()
    }
}

// MARK: - Flow layout

/// Lays children out left to right, wrapping onto new lines (tags, figures). A child wider
/// than the whole line is offered the line's width, so it never runs past the edge.
struct AccountFlowLayout: Layout {
    var spacing: CGFloat = 8
    var lineSpacing: CGFloat = 8

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let width = proposal.width ?? .infinity
        let rows = arrange(subviews, width: width)
        let height = rows.reduce(0) { $0 + $1.height } + CGFloat(max(0, rows.count - 1)) * lineSpacing
        let used = rows.map(\.width).max() ?? 0
        return CGSize(width: proposal.width ?? used, height: height)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        var y = bounds.minY
        for row in arrange(subviews, width: bounds.width) {
            var x = bounds.minX
            for index in row.indices {
                let size = fittedSize(of: subviews[index], width: bounds.width)
                subviews[index].place(at: CGPoint(x: x, y: y), proposal: ProposedViewSize(size))
                x += size.width + spacing
            }
            y += row.height + lineSpacing
        }
    }

    /// The child's own size, or its size at the line's width when it wouldn't fit on a line alone.
    private func fittedSize(of subview: LayoutSubview, width: CGFloat) -> CGSize {
        let ideal = subview.sizeThatFits(.unspecified)
        guard ideal.width > width, width.isFinite else { return ideal }
        return subview.sizeThatFits(ProposedViewSize(width: width, height: nil))
    }

    private struct Row {
        var indices: [Int] = []
        var width: CGFloat = 0
        var height: CGFloat = 0
    }

    private func arrange(_ subviews: Subviews, width: CGFloat) -> [Row] {
        var rows: [Row] = []
        var current = Row()
        for index in subviews.indices {
            let size = fittedSize(of: subviews[index], width: width)
            let needed = current.indices.isEmpty ? size.width : current.width + spacing + size.width
            if needed > width, !current.indices.isEmpty {
                rows.append(current)
                current = Row()
            }
            current.width = current.indices.isEmpty ? size.width : current.width + spacing + size.width
            current.height = max(current.height, size.height)
            current.indices.append(index)
        }
        if !current.indices.isEmpty { rows.append(current) }
        return rows
    }
}

// MARK: - Previews

private struct ProfilePreviewHost: View {
    var body: some View {
        NavigationStack {
            ProfileView()
                .navigationDestination(for: AppRoute.self) { route in
                    Text(String(describing: route))
                }
        }
    }
}

#Preview("Profile, iPhone", traits: .fixedLayout(width: 393, height: 2900)) {
    ProfilePreviewHost()
        .appEnvironment(.preview(phase: .goalMet))
}

#Preview("Profile, iPhone, dark", traits: .fixedLayout(width: 393, height: 2900)) {
    ProfilePreviewHost()
        .appEnvironment(.preview(phase: .goalMet))
        .environment(\.colorScheme, .dark)
}

#Preview("Profile, iPad", traits: .fixedLayout(width: 1024, height: 2200)) {
    ProfilePreviewHost()
        .appEnvironment(.preview(phase: .goalMet))
}

#Preview("Profile, iPad, dark", traits: .fixedLayout(width: 1024, height: 2200)) {
    ProfilePreviewHost()
        .appEnvironment(.preview(phase: .goalMet))
        .environment(\.colorScheme, .dark)
}

#Preview("Profile, guest", traits: .fixedLayout(width: 393, height: 1200)) {
    ProfilePreviewHost()
        .appEnvironment(.preview(signedIn: false))
}

#Preview("Profile, guest, iPad, dark", traits: .fixedLayout(width: 1024, height: 900)) {
    ProfilePreviewHost()
        .appEnvironment(.preview(signedIn: false))
        .environment(\.colorScheme, .dark)
}

#Preview("Profile, iPhone Duo open", traits: .fixedLayout(width: DuoPreview.innerContent.width, height: 2400)) {
    ProfilePreviewHost()
        .appEnvironment(.preview(phase: .goalMet))
        .previewFold(.previewBook)
}

#Preview("Profile, iPhone Duo open, guest, dark", traits: .fixedLayout(width: DuoPreview.innerContent.width, height: 1100)) {
    ProfilePreviewHost()
        .appEnvironment(.preview(signedIn: false))
        .previewFold(.previewFlat)
        .environment(\.colorScheme, .dark)
}
