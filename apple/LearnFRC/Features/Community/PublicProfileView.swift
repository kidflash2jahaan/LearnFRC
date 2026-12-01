import SwiftUI

/// Somebody's public profile (the site's `/u/[username]`): who they are and the share link
/// beside a frame of their figures (XP, lessons, level and tier), then the badges they've
/// earned as a list you read down. Identified by username only, never a real name, even your
/// own.
struct PublicProfileView: View {
    let username: String

    @Environment(\.communityClient) private var client
    @Environment(AccountStore.self) private var account
    @Environment(CatalogStore.self) private var catalog
    @Environment(AppModel.self) private var app
    @Environment(WindowNavigation.self) private var navigation: WindowNavigation?
    @Environment(SafetyStore.self) private var injectedSafety: SafetyStore?

    @State private var state = CommunityLoad<PublicProfile?>()
    /// Whose record `state` holds (the lowercased handle). A link to someone else can reuse
    /// this view in place, and it must never show the last person's card under the new name.
    @State private var stateHandle: String?
    /// Report and block (section 6.13): what the toolbar menu presents, owned by the page.
    @State private var reporting = false
    @State private var confirmingBlock = false
    @State private var safetyFailure: String?
    /// A guest's sign-in sheet, from "Sign in to report or block".
    @State private var authScreen: AuthFlowView.Screen?

    init(username: String) {
        self.username = username
    }

    private var handle: String { username.trimmingCharacters(in: .whitespacesAndNewlines) }
    private var handleKey: String { handle.lowercased() }

    /// `state` while it's this handle's, else a blank one.
    private var current: CommunityLoad<PublicProfile?> {
        stateHandle == handleKey ? state : CommunityLoad()
    }

    /// The record as it stands, falling back to a copy this session already fetched.
    private var display: CommunityLoad<PublicProfile?> {
        var shown = current
        if shown.value == nil, let instant = client.instantProfile(handle) {
            shown.value = .some(instant.value)
            shown.fetchedAt = instant.fetchedAt
        }
        return shown
    }
    private var isMine: Bool {
        guard let mine = account.profile?.username else { return false }
        return mine.lowercased() == handle.lowercased()
    }

    private var safety: SafetyStore { injectedSafety ?? .shared }
    /// Someone else's page, seen by a signed-in account: Report and Block are offered.
    private var offersSafety: Bool { account.isSignedIn && !isMine && !handle.isEmpty }
    /// A guest on someone's page: the same menu, with signing in as its one item (the site's
    /// "Sign in to report it or to block @x.").
    private var offersGuestSafety: Bool { !account.isSignedIn && !handle.isEmpty }
    /// Blocked by the signed-in account: the record isn't drawn, as on the site.
    private var isBlockedHere: Bool { offersSafety && safety.isBlocked(handle) }
    /// The record has loaded and there is someone by that name.
    private var hasRecord: Bool {
        if case .some(.some) = display.value { return true }
        return false
    }

    var body: some View {
        CommunityPage(refresh: { await load(force: true) }, place: .route(.profile(username))) { layout, _ in
            content(layout)
        }
        .communityNavigationTitle("@\(handle)")
        .toolbar {
            if case .some(.some(let profile)) = display.value, !isBlockedHere {
                ToolbarItem(placement: .primaryAction) {
                    ShareLink(item: profile.webURL, subject: Text("@\(profile.username) on LearnFRC"), message: Text("@\(profile.username)'s profile on LearnFRC:")) {
                        Label("Share profile", systemImage: "square.and.arrow.up")
                    }
                    .help("Share this profile")
                }
            }
            // Report and block (App Review 1.2): someone else's page, signed in.
            if offersSafety, isBlockedHere || hasRecord {
                ToolbarItem(placement: .primaryAction) {
                    ProfileSafetyMenu(
                        username: handle,
                        isBlocked: isBlockedHere,
                        report: { reporting = true },
                        block: { confirmingBlock = true },
                        unblock: { Task { await unblock() } }
                    )
                }
            }
            if offersGuestSafety, hasRecord {
                ToolbarItem(placement: .primaryAction) {
                    Menu {
                        GuestSafetyItem(username: handle) { authScreen = .signIn }
                    } label: {
                        Label("Report or block", systemImage: "ellipsis.circle")
                    }
                    .help("Sign in to report or block @\(handle)")
                }
            }
        }
        .authSheet(item: $authScreen)
        .profileSafetyPresentations(
            username: handle, surface: .profile,
            reporting: $reporting, confirmingBlock: $confirmingBlock, failure: $safetyFailure
        )
        .communityRefreshButton(isLoading: current.isLoading) { Task { await load(force: true) } }
        // Handoff only while this is the screen on show (ARCHITECTURE 6.6).
        .screenHandoff(.route(.profile(username)), url: AppConfig.webBase.appending(path: "u/\(handle)"),
                       title: "@\(handle) on LearnFRC", when: !handle.isEmpty)
        .task(id: handleKey) { await load() }
    }

    @ViewBuilder
    private func content(_ layout: CommunityLayout) -> some View {
        if isBlockedHere {
            BlockedProfileCard(username: handle)
                .foldLeadingPage(layout.pages)
                .communityColumn(layout)
                .padding(.top, 28)
        } else {
            record(display, layout)
        }
    }

    @ViewBuilder
    private func record(_ state: CommunityLoad<PublicProfile?>, _ layout: CommunityLayout) -> some View {
        switch state.value {
        case .some(.some(let profile)):
            if state.isStale {
                CommunityLoadNote(state: state) { Task { await load(force: true) } }
                    .foldLeadingPage(layout.pages)
                    .communityColumn(layout)
                    .padding(.top, 12)
            }
            PublicRecordSheet(profile: profile, isMine: isMine, layout: layout, catalogLessonCount: catalog.allLessons.count)
        case .some(.none):
            notFound(layout)
        case .none:
            if state.error != nil {
                CommunityLoadNote(state: state) { Task { await load(force: true) } }
                    .foldLeadingPage(layout.pages)
                    .communityColumn(layout)
                    .padding(.top, 28)
            } else {
                loading(layout)
            }
        }
    }

    private func notFound(_ layout: CommunityLayout) -> some View {
        // To Community's own leaderboard (its first screen), the way any link to the
        // leaderboard goes (`open`), never a second copy pushed over it.
        PitEmptyState(
            title: "No one by that name",
            message: "There's no learner called @\(handle). Usernames can change, so an old link can point at nobody. The leaderboard lists everyone who has earned XP.",
            actionTitle: "Open the leaderboard"
        ) {
            if let navigation { navigation.open(.leaderboard) } else { app.open(.leaderboard) }
        }
        .frame(maxWidth: 680, alignment: .leading)
        .foldLeadingPage(layout.pages)
        .communityColumn(layout)
        .padding(.top, 28)
    }

    private func loading(_ layout: CommunityLayout) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(spacing: 16) {
                SkeletonBlock(height: 64, width: 64)
                VStack(alignment: .leading, spacing: 10) {
                    SkeletonBlock(height: 28, width: 200)
                    SkeletonBlock(height: 14, width: 120)
                }
            }
            HStack(spacing: 8) {
                SkeletonBlock(height: 28, width: 70)
                SkeletonBlock(height: 28, width: 90)
                SkeletonBlock(height: 28, width: 110)
            }
            .padding(.top, 20)
            SkeletonBlock(height: 16).padding(.top, 20)
            SkeletonBlock(height: 140).padding(.top, 28)
        }
        .frame(maxWidth: 680, alignment: .leading)
        .foldLeadingPage(layout.pages)
        .communityColumn(layout)
        .padding(.top, 28)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Loading @\(handle)")
    }

    private func unblock() async {
        do {
            try await safety.unblock(handle)
        } catch {
            safetyFailure = APIError.from(error).message
        }
    }

    private func load(force: Bool = false) async {
        let name = handle
        let key = handleKey
        if stateHandle != key {
            // Another person: start from nothing, like TeamView does for another account.
            state = CommunityLoad()
            stateHandle = key
        }
        guard !name.isEmpty else {
            state.succeed(nil)
            return
        }
        if state.isLoading { return }
        if state.value == nil {
            var saved = client.instantProfile(name)
            if saved == nil { saved = await client.cachedProfile(name) }
            // The handle may have changed while the cache was read.
            guard stateHandle == key else { return }
            if let saved {
                state.restore(CommunityStamped(value: Optional(saved.value), fetchedAt: saved.fetchedAt))
            }
        }
        if !force, state.hasSettled, state.error == nil { return }
        state.begin()
        do {
            let profile = try await client.profile(name)
            // A reply for the person this view showed before is dropped.
            guard stateHandle == key else { return }
            state.succeed(profile)
        } catch {
            guard stateHandle == key else { return }
            if Task.isCancelled { state.isLoading = false } else { state.fail(error) }
        }
    }
}

// MARK: - The profile

struct PublicRecordSheet: View {
    let profile: PublicProfile
    var isMine: Bool
    let layout: CommunityLayout
    var catalogLessonCount: Int

    @Environment(CatalogStore.self) private var catalog
    @Environment(AppModel.self) private var app
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            if let pages = layout.pages {
                // An open iPhone Duo: who they are on the left page, their figures on the
                // right; then the badge heading on the left and the list on the right.
                FoldPages(pages) {
                    identity(layout.leadingPage)
                } trailing: {
                    PublicRecordFrame(profile: profile, isMine: isMine)
                        .padding(.top, 12)
                }
                .communityColumn(layout)
                .padding(.top, 36)

                FoldPages(pages) {
                    VStack(alignment: .leading, spacing: 0) {
                        badgesHeader
                        badgesFooter
                    }
                } trailing: {
                    badgesList(layout.trailingPage, top: 0)
                }
                .communityColumn(layout)
                .padding(.top, layout.sectionGap)
            } else {
                Group {
                    if layout.isWide {
                        HStack(alignment: .top, spacing: 48) {
                            identity(layout).frame(maxWidth: .infinity, alignment: .leading)
                            PublicRecordFrame(profile: profile, isMine: isMine)
                                .frame(width: min(420, layout.width * 0.4))
                                .padding(.top, 12)
                        }
                    } else {
                        VStack(alignment: .leading, spacing: 36) {
                            identity(layout)
                            PublicRecordFrame(profile: profile, isMine: isMine)
                                .frame(maxWidth: 560, alignment: .leading)
                        }
                    }
                }
                .communityColumn(layout)
                .padding(.top, layout.isWide ? 36 : 18)

                badges
                    .communityColumn(layout)
                    .padding(.top, layout.sectionGap)
            }
        }
    }

    // MARK: Who

    private func identity(_ layout: CommunityLayout) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            ViewThatFits(in: .horizontal) {
                HStack(alignment: .center, spacing: 18) {
                    avatar(layout)
                    names
                }
                VStack(alignment: .leading, spacing: 14) {
                    avatar(layout)
                    names
                }
            }
            CommunityFlowLayout(spacing: 8, lineSpacing: 8) {
                if isMine { PitChip("You", tone: .ink) }
                PitChip(profile.roleKind.displayName)
                if let team = profile.teamNumber { PitChip("Team \(team)") }
                if let joined = profile.createdAt, !typeSize.isAccessibilitySize {
                    PitChip("Joined \(CommunityFormat.monthYear(joined))")
                }
            }
            .padding(.top, 20)
            // A chip stays on one line; at the accessibility sizes the date is wider than the
            // column, so it's printed as a line that can wrap instead.
            if let joined = profile.createdAt, typeSize.isAccessibilitySize {
                LabelText("Joined \(CommunityFormat.monthYear(joined))")
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.top, 10)
            }
            if let bio = profile.bio?.trimmingCharacters(in: .whitespacesAndNewlines), !bio.isEmpty {
                Text(bio)
                    .lfText(.lead)
                    .frame(maxWidth: 560, alignment: .leading)
                    .fixedSize(horizontal: false, vertical: true)
                    .textSelection(.enabled)
                    .padding(.top, 20)
            }
            ViewThatFits(in: .horizontal) {
                HStack(spacing: 14) { shareRow }
                VStack(alignment: .leading, spacing: 10) { shareRow }
            }
            .padding(.top, 24)
        }
    }

    private func avatar(_ layout: CommunityLayout) -> some View {
        CommunityAvatar(name: profile.username, imageURL: profile.avatarURL, isYou: isMine, size: layout.metrics.regular ? 80 : 64)
    }

    /// The handle is the name: it's all a public profile carries.
    private var names: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(profile.username)
                .lfText(.h2)
                .lineLimit(2)
                .minimumScaleFactor(0.6)
            Text("@\(profile.username)")
                .lfText(.small)
                .lineLimit(1)
                .minimumScaleFactor(0.7)
        }
    }

    @ViewBuilder
    private var shareRow: some View {
        ShareLink(item: profile.webURL, subject: Text("@\(profile.username) on LearnFRC"), message: Text("@\(profile.username)'s profile on LearnFRC:")) {
            Label(isMine ? "Share my profile" : "Share profile", systemImage: "square.and.arrow.up")
        }
        .buttonStyle(.lineSmall)
        Text(CommunityInviteLink.display(profile.webURL))
            .lfText(.small)
            .textSelection(.enabled)
            .fixedSize(horizontal: false, vertical: true)
        if isMine {
            AccountSettingsLink("Edit profile")
                .buttonStyle(.lineSmall)
        }
    }

    // MARK: Badges

    private var badges: some View {
        VStack(alignment: .leading, spacing: 0) {
            badgesHeader
            badgesList(layout, top: 24)
            badgesFooter
        }
    }

    private var badgesHeader: some View {
        CommunitySectionHeader("Badges earned", sub: "Each one is earned with a quiz, not by time spent on the page.", level: .h3) {
            if !profile.achievements.isEmpty {
                CountText(profile.achievements.count, unit: profile.achievements.count == 1 ? "badge" : "badges", size: 30)
            }
        }
    }

    @ViewBuilder
    private func badgesList(_ layout: CommunityLayout, top: CGFloat) -> some View {
        if profile.achievements.isEmpty {
            PitEmptyState(
                title: "No badges yet",
                message: isMine
                    ? "Your first badge lands with your first finished lesson. Every lesson is open, and none needs an account to read."
                    : "The first badges land after a handful of lessons. The lessons are open to you too, with no account needed to read them.",
                actionTitle: "Open the guides"
            ) {
                app.selectedTab = .learn
            }
            .frame(maxWidth: 740, alignment: .leading)
            .padding(.top, top)
        } else {
            VStack(alignment: .leading, spacing: 0) {
                Rule()
                ForEach(profile.achievements) { badge in
                    badgeRow(badge, layout: layout)
                    Rule()
                }
            }
            .padding(.top, top)
        }
    }

    private var badgesFooter: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("Everything on this page came out of \(lessonTotal) free lessons. No account is needed to read them.")
                .lfText(.small)
                .fixedSize(horizontal: false, vertical: true)
                .padding(.top, 28)
            if !profile.achievements.isEmpty {
                Button("Open the guides") { app.selectedTab = .learn }
                    .buttonStyle(.lineSmall)
                    .padding(.top, 12)
            }
        }
    }

    private var lessonTotal: String {
        catalogLessonCount > 0 ? catalogLessonCount.formatted() : "hundreds of"
    }

    private func badgeRow(_ badge: PublicAchievement, layout: CommunityLayout) -> some View {
        let description = catalog.achievement(slug: badge.slug)?.description ?? ""
        return HStack(alignment: .firstTextBaseline, spacing: 16) {
            LED(true)
                .alignmentGuide(.firstTextBaseline) { d in d[VerticalAlignment.center] + 5 }
            Group {
                if layout.isRegular && !typeSize.isAccessibilitySize {
                    HStack(alignment: .firstTextBaseline, spacing: 24) {
                        badgeName(badge).frame(width: min(288, layout.width * 0.34), alignment: .leading)
                        badgeDescription(description)
                            .frame(maxWidth: .infinity, alignment: .leading)
                    }
                } else {
                    VStack(alignment: .leading, spacing: 4) {
                        badgeName(badge)
                        if !description.isEmpty {
                            badgeDescription(description)
                        }
                    }
                }
            }
        }
        .padding(.vertical, 16)
        .accessibilityElement(children: .combine)
    }

    private func badgeName(_ badge: PublicAchievement) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(badge.name)
                .font(LF.Fonts.body(16, weight: .medium, relativeTo: .callout))
                .foregroundStyle(LF.Palette.ink)
                .fixedSize(horizontal: false, vertical: true)
            if let earned = badge.earnedAt {
                LabelText("Earned \(CommunityFormat.shortDate(earned))")
            }
        }
    }

    private func badgeDescription(_ text: String) -> some View {
        Text(text)
            .lfText(.small)
            .fixedSize(horizontal: false, vertical: true)
    }
}

// MARK: - The figures

/// The frame beside a profile: XP, lessons and level as figures, the tier under the level,
/// and how far there is to the next level. No rank: a public profile doesn't carry one.
struct PublicRecordFrame: View {
    let profile: PublicProfile
    var isMine: Bool

    @Environment(\.dynamicTypeSize) private var typeSize

    private var intoLevel: Int { XPRules.xpIntoLevel(profile.xp) }
    private var toNext: Int { XPRules.xpToNextLevel(profile.xp) }

    var body: some View {
        PitFrame(title: isMine ? "Your progress" : "Progress", note: "Level \(profile.level)") {
            VStack(alignment: .leading, spacing: 0) {
                figures
                Rule().padding(.vertical, 18)
                MeterView(
                    value: Double(intoLevel) / Double(XPRules.xpPerLevel),
                    label: "To level \(profile.level + 1)",
                    valueText: "\(toNext) XP to go"
                )
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(profile.xp.formatted()) XP, \(CommunityFormat.count(profile.lessonCount, "lesson")), level \(profile.level), \(profile.tier), \(toNext) XP to level \(profile.level + 1)")
    }

    @ViewBuilder
    private var figures: some View {
        if typeSize >= .accessibility1 {
            VStack(alignment: .leading, spacing: 0) {
                xpFigure
                Rule().padding(.vertical, 14)
                lessonsFigure
                Rule().padding(.vertical, 14)
                levelFigure
            }
        } else {
            HStack(alignment: .top, spacing: 0) {
                xpFigure.frame(maxWidth: .infinity, alignment: .leading)
                Rule(.vertical).padding(.horizontal, 14)
                lessonsFigure.frame(maxWidth: .infinity, alignment: .leading)
                Rule(.vertical).padding(.horizontal, 14)
                levelFigure.frame(maxWidth: .infinity, alignment: .leading)
            }
            .fixedSize(horizontal: false, vertical: true)
        }
    }

    private var xpFigure: some View {
        Figure(value: profile.xp.formatted(), label: "XP", size: .l)
    }

    private var lessonsFigure: some View {
        Figure(value: profile.lessonCount.formatted(), label: profile.lessonCount == 1 ? "Lesson" : "Lessons", size: .l)
    }

    private var levelFigure: some View {
        VStack(alignment: .leading, spacing: 4) {
            Figure(value: "\(profile.level)", label: "Level", size: .l)
            LabelText(profile.tier, color: LF.Palette.ink)
                .fixedSize(horizontal: false, vertical: true)
        }
    }
}

// MARK: - Previews

#Preview("Profile, iPhone", traits: .fixedLayout(width: 393, height: 1500)) {
    CommunityPreviewHost { PublicProfileView(username: "kai_cad") }
    .environment(\.colorScheme, .light)
}

#Preview("Profile, iPhone, dark, mine", traits: .fixedLayout(width: 393, height: 852)) {
    CommunityPreviewHost { PublicProfileView(username: "maya_builds") }
        .environment(\.colorScheme, .dark)
}

#Preview("Profile, iPad", traits: .fixedLayout(width: 1180, height: 1300)) {
    CommunityPreviewHost { PublicProfileView(username: "kai_cad") }
    .environment(\.colorScheme, .light)
}

#Preview("Profile, iPad, dark, new", traits: .fixedLayout(width: 834, height: 1100)) {
    CommunityPreviewHost { PublicProfileView(username: "rookie_rae") }
        .environment(\.colorScheme, .dark)
}

#Preview("Profile, nobody", traits: .fixedLayout(width: 393, height: 852)) {
    CommunityPreviewHost { PublicProfileView(username: "not_a_person") }
    .environment(\.colorScheme, .light)
}

#Preview("Profile, iPhone, AX3", traits: .fixedLayout(width: 393, height: 2000)) {
    CommunityPreviewHost { PublicProfileView(username: "kai_cad") }
        .environment(\.colorScheme, .light)
        .environment(\.dynamicTypeSize, .accessibility3)
}

#Preview("Profile, iPhone Duo open", traits: .fixedLayout(width: DuoPreview.innerContent.width, height: 1600)) {
    CommunityPreviewHost { PublicProfileView(username: "kai_cad") }
        .previewFold(.previewBook)
        .environment(\.colorScheme, .light)
}
