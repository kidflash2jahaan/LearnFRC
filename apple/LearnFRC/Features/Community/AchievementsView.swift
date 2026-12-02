import SwiftUI

/// Every badge and every certificate, on one page.
///
/// Badge state is marked twice, never by colour alone: an earned badge has a `go` icon box,
/// a solid edge and prints the date; a locked one has a `sunk` icon box, a dashed edge and
/// prints how far there is to go (lesson and department badges) or "Not yet". Streak badges
/// never show a countdown: a streak can go down, and "2 more days" turns a missed Tuesday into
/// a loss.
struct AchievementsView: View {
    @Environment(CatalogStore.self) private var catalog
    @Environment(ProgressStore.self) private var progress
    @Environment(AccountStore.self) private var account
    @Environment(AppModel.self) private var app
    @Environment(\.dynamicTypeSize) private var typeSize

    private var badges: [Achievement] { catalog.achievements.sorted { $0.sortOrder < $1.sortOrder } }
    private var earnedCount: Int { badges.filter { progress.isEarned($0) }.count }

    var body: some View {
        CommunityPage(refresh: { await app.refreshAll() }, place: .route(.achievements)) { layout, _ in
            VStack(alignment: .leading, spacing: 0) {
                if let pages = layout.pages {
                    // An open iPhone Duo: the heading on the left page, the next badge on the
                    // right; below, one card a page on each row.
                    FoldPages(pages) {
                        VStack(alignment: .leading, spacing: 0) {
                            masthead
                            guestNote
                        }
                    } trailing: {
                        if let next = progress.nextUnlock {
                            AchievementsNextUnlockCard(next: next)
                                .padding(.top, 12)
                        }
                    }
                    .padding(.top, 36)
                } else {
                    masthead
                        .padding(.top, layout.isWide ? 36 : 18)

                    guestNote

                    if let next = progress.nextUnlock {
                        AchievementsNextUnlockCard(next: next)
                            .frame(maxWidth: 560, alignment: .leading)
                            .padding(.top, 32)
                    }
                }

                badgeGrid(layout)
                    .padding(.top, 40)

                certificates(layout)
                    .padding(.top, layout.sectionGap)
            }
            .communityColumn(layout)
        }
        .communityNavigationTitle("Badges")
    }

    @ViewBuilder
    private var guestNote: some View {
        if account.isGuest {
            PitWell {
                Text("Badges are kept on an account. The lessons you finish on this device still count toward them, and they move into your account when you sign in.")
                    .fixedSize(horizontal: false, vertical: true)
                Button("Sign in or create an account") { app.selectedTab = .profile }
                    .buttonStyle(.lineSmall)
                    .padding(.top, 6)
            }
            .frame(maxWidth: 740, alignment: .leading)
            .padding(.top, 28)
        }
    }

    // MARK: Heading

    private var masthead: some View {
        CommunitySectionHeader(
            "Badges",
            sub: account.isGuest
                ? "Each one is earned by finishing lessons and passing their quizzes. Here's every badge and what it asks for."
                : "Each one is earned by finishing lessons and passing their quizzes, not by time spent on the page. Here's every badge, what it asks for, and how far you are.",
            level: .h1
        ) {
            if !badges.isEmpty {
                CountText("\(earnedCount)", unit: "of \(badges.count) earned", size: 30)
                    .accessibilityLabel("\(earnedCount) of \(badges.count) badges earned")
            }
        }
    }

    // MARK: Badges

    @ViewBuilder
    private func badgeGrid(_ layout: CommunityLayout) -> some View {
        if badges.isEmpty {
            if catalog.isLoaded {
                PitEmptyState(
                    title: "No badges yet",
                    message: "The badge list hasn't loaded. \(CommunityCopy.refreshHint) when you're online."
                )
                .frame(maxWidth: 740, alignment: .leading)
            } else {
                LazyVGrid(columns: columns(layout), alignment: .leading, spacing: layout.metrics.cardGap) {
                    ForEach(0..<6, id: \.self) { _ in SkeletonBlock(height: 168) }
                }
                .accessibilityElement(children: .ignore)
                .accessibilityLabel("Loading badges")
            }
        } else {
            LazyVGrid(columns: columns(layout), alignment: .leading, spacing: layout.metrics.cardGap) {
                ForEach(badges) { badge in
                    CommunityBadgeCard(
                        achievement: badge,
                        earnedAt: progress.earnedDate(badge),
                        isEarned: progress.isEarned(badge),
                        progress: progress.progress(toward: badge)
                    )
                }
            }
        }
    }

    /// Two across on a phone, three on a regular column, four at 1024pt and up; one per row
    /// on a phone at the accessibility sizes, where half the width breaks a badge's name
    /// mid-word. On an open iPhone Duo, one card a page.
    private func columns(_ layout: CommunityLayout) -> [GridItem] {
        if let pages = layout.pages {
            return Self.pageColumns(pages)
        }
        let gap = layout.metrics.cardGap
        if typeSize.isAccessibilitySize && !layout.isRegular {
            return [GridItem(.flexible(), spacing: gap, alignment: .top)]
        }
        let count = layout.columnWidth >= 1024 ? 4 : (layout.columnWidth >= LF.Metrics.regularColumn ? 3 : 2)
        return Array(repeating: GridItem(.flexible(), spacing: gap, alignment: .top), count: count)
    }

    /// A grid column for each page of a spread, with the fold's band between them.
    static func pageColumns(_ pages: FoldColumns) -> [GridItem] {
        [
            GridItem(.fixed(pages.leading), spacing: pages.gap, alignment: .top),
            GridItem(.fixed(pages.trailing), spacing: 0, alignment: .top),
        ]
    }

    // MARK: Certificates

    private struct DepartmentCount: Identifiable {
        let department: Department
        let done: Int
        let total: Int
        var id: UUID { department.id }
        var fraction: Double { total > 0 ? Double(done) / Double(total) : 0 }
        var isFinished: Bool { total > 0 && done >= total }
    }

    private func certificates(_ layout: CommunityLayout) -> some View {
        let departments = catalog.departments
            .filter { $0.lessonCount > 0 }
            .map { department -> DepartmentCount in
                let counts = progress.departmentProgress(department)
                return DepartmentCount(department: department, done: counts.done, total: counts.total)
            }
            .sorted { a, b in
                if a.fraction != b.fraction { return a.fraction > b.fraction }
                return a.department.sortOrder < b.department.sortOrder
            }
        let finished = departments.filter(\.isFinished).count
        let columns = layout.pages.map(Self.pageColumns)
            ?? [GridItem(.adaptive(minimum: layout.isRegular ? 260 : 300, maximum: 420), spacing: layout.metrics.cardGap, alignment: .top)]
        return VStack(alignment: .leading, spacing: layout.metrics.headingToContent) {
            CommunitySectionHeader("Certificates", sub: "One per department, not per lesson. Finish every lesson in a department and its certificate carries your name.") {
                if !departments.isEmpty {
                    CountText("\(finished)", unit: "of \(departments.count) finished", size: 20)
                }
            }
            .foldLeadingPage(layout.pages)
            LazyVGrid(columns: columns, alignment: .leading, spacing: layout.metrics.cardGap) {
                ForEach(departments) { item in
                    NavigationLink(value: AppRoute.certificate(item.department.id)) {
                        CommunityCertificateTile(
                            department: item.department, done: item.done, total: item.total,
                            finishedAt: item.isFinished ? progress.completionDate(of: item.department) : nil
                        )
                    }
                    .buttonStyle(.tile)
                }
            }
        }
    }
}

// MARK: - A badge

struct CommunityBadgeCard: View {
    let achievement: Achievement
    var earnedAt: Date?
    var isEarned: Bool
    var progress: BadgeProgress?

    @Environment(\.pitMetrics) private var metrics

    /// Only for a locked badge that's actually started, and never for a streak.
    private var meter: BadgeProgress? {
        guard !isEarned, achievement.criteria.kind != .streak, let progress,
              progress.target > 0, progress.current > 0 else { return nil }
        return progress
    }

    private var status: String {
        if isEarned { return earnedAt.map { "Earned \(CommunityFormat.shortDate($0))" } ?? "Earned" }
        if let meter { return "\(meter.current) of \(meter.target)" }
        return "Not yet"
    }

    private var remaining: String? {
        guard let meter else { return nil }
        let unit = meter.remaining == 1 && meter.unit.hasSuffix("s") ? String(meter.unit.dropLast()) : meter.unit
        return "\(meter.remaining) more \(unit)"
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Image(systemName: achievement.systemImage)
                .font(.system(size: 20, weight: .medium))
                .foregroundStyle(isEarned ? LF.Palette.onGo : LF.Palette.muted)
                .frame(width: 44, height: 44)
                .background(isEarned ? LF.Palette.go : LF.Palette.sunk,
                            in: RoundedRectangle(cornerRadius: LF.Radius.s, style: .continuous))
                .accessibilityHidden(true)
            Text(achievement.name)
                .lfText(.h4)
                .fixedSize(horizontal: false, vertical: true)
                .padding(.top, 16)
            Text(achievement.description)
                .lfText(.small)
                .fixedSize(horizontal: false, vertical: true)
                .padding(.top, 6)
            Spacer(minLength: 14)
            LabelText(status, color: isEarned || meter != nil ? LF.Palette.ink : nil)
                .fixedSize(horizontal: false, vertical: true)
            if let meter {
                MeterBar(fraction: max(0.04, meter.fraction), style: .slim)
                    .padding(.top, 8)
            }
        }
        .padding(metrics.cardPadding)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        // Earned and locked share the box: "Not yet", the grey tile and the meter carry the
        // state, so a guest's grid reads as a set to work through, not an unfinished page.
        .background { PitBoxBackground(radius: LF.Radius.l) }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(accessibilityText)
    }

    private var accessibilityText: String {
        var parts = [achievement.name]
        if isEarned {
            parts.append(earnedAt.map { "earned \($0.formatted(date: .long, time: .omitted))" } ?? "earned")
        } else if let meter, let remaining {
            parts.append("not yet, \(meter.current) of \(meter.target), \(remaining)")
        } else {
            parts.append("not yet")
        }
        parts.append(achievement.description)
        return parts.joined(separator: ". ")
    }
}

/// The nearest lesson-count badge, as the server picked it (never a streak badge).
struct AchievementsNextUnlockCard: View {
    let next: NextUnlock

    private var unit: String {
        next.progress.remaining == 1 && next.progress.unit.hasSuffix("s") ? String(next.progress.unit.dropLast()) : next.progress.unit
    }

    var body: some View {
        PitCard {
            LabelText("Next badge")
            Text(next.name)
                .font(LF.Fonts.body(17, weight: .medium, relativeTo: .body))
                .foregroundStyle(LF.Palette.ink)
                .fixedSize(horizontal: false, vertical: true)
                .padding(.top, 6)
            Text("\(next.progress.remaining) more \(unit). \(next.description)")
                .lfText(.small)
                .fixedSize(horizontal: false, vertical: true)
                .padding(.top, 4)
            MeterView(
                value: next.progress.fraction,
                label: "Progress",
                valueText: "\(next.progress.current) of \(next.progress.target)"
            )
            .padding(.top, 18)
        }
        .accessibilityElement(children: .combine)
    }
}

/// One department's certificate in the gallery: finished with the date, or how far along.
struct CommunityCertificateTile: View {
    let department: Department
    let done: Int
    let total: Int
    var finishedAt: Date?

    private var isFinished: Bool { total > 0 && done >= total }

    var body: some View {
        PitCard(linked: true, arrow: true) {
            DeptPictogram(slug: department.slug, size: 44)
            Text(department.name)
                .lfText(.h4)
                .multilineTextAlignment(.leading)
                .fixedSize(horizontal: false, vertical: true)
                .padding(.top, 16)
            Group {
                if isFinished {
                    DoneMark(title: finishedAt.map { "Finished \(CommunityFormat.shortDate($0))" } ?? "Finished")
                } else {
                    MeterView(
                        value: total > 0 ? Double(done) / Double(total) : 0,
                        label: done == 0 ? "Not started" : "Lessons finished",
                        valueText: "\(done) of \(total)",
                        style: .slim
                    )
                }
            }
            .padding(.top, 16)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(isFinished
            ? "\(department.name) certificate, finished"
            : "\(department.name) certificate, \(done) of \(total) lessons finished")
        .accessibilityHint("Opens the certificate")
    }
}

// MARK: - Previews

#Preview("Badges, iPhone", traits: .fixedLayout(width: 393, height: 1500)) {
    CommunityPreviewHost(model: .preview(phase: .goalMet)) { AchievementsView() }
    .environment(\.colorScheme, .light)
}

#Preview("Badges, iPhone, dark, guest", traits: .fixedLayout(width: 393, height: 852)) {
    CommunityPreviewHost(model: .preview(signedIn: false)) { AchievementsView() }
        .environment(\.colorScheme, .dark)
}

#Preview("Badges, iPhone, AX3", traits: .fixedLayout(width: 393, height: 2400)) {
    CommunityPreviewHost(model: .preview(phase: .building)) { AchievementsView() }
        .environment(\.colorScheme, .light)
        .environment(\.dynamicTypeSize, .accessibility3)
}

#Preview("Badges, iPad", traits: .fixedLayout(width: 1180, height: 1300)) {
    CommunityPreviewHost(model: .preview(phase: .building)) { AchievementsView() }
    .environment(\.colorScheme, .light)
}

#Preview("Badges, iPad, dark", traits: .fixedLayout(width: 834, height: 1300)) {
    CommunityPreviewHost(model: .preview(phase: .goalMet)) { AchievementsView() }
        .environment(\.colorScheme, .dark)
}

#Preview("Badges, iPhone Duo open", traits: .fixedLayout(width: DuoPreview.innerContent.width, height: 1800)) {
    CommunityPreviewHost(model: .preview(phase: .building)) { AchievementsView() }
        .previewFold(.previewBook)
        .environment(\.colorScheme, .light)
}
