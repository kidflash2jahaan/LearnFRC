import SwiftUI

/// The lessons this reader saved (the site's `/bookmarks`). Type-led: an h1 and a lead that
/// say what's in the list, then the list itself, newest first, as ruled rows. On a wide column
/// a card beside it counts them by department.
///
/// Works for both kinds of reader. Signed in, it's the account's bookmarks (the same list
/// as learnfrc.com). As a guest, it's the bookmarks kept on this device, which move into
/// the account at sign-in. Tapping a row opens the lesson; Remove (or a swipe) takes it off
/// at once, the way the site does, and "Put it back" undoes the last one.
struct BookmarksView: View {
    @Environment(ProgressStore.self) private var progress
    @Environment(CatalogStore.self) private var catalog
    @Environment(AccountStore.self) private var account
    @Environment(AppModel.self) private var app

    /// The last row removed, for "Put it back".
    @State private var lastRemoved: LessonLocation?

    /// What is saved, by department, most-saved first (the site's `shelves`).
    struct Shelf: Identifiable, Hashable {
        let slug: String
        let name: String
        var count: Int
        var id: String { slug }
    }

    var body: some View {
        let saved = progress.bookmarkedLessons
        AccountPage(maxWidth: 1080, avoidsKeyboard: false, place: .route(.bookmarks), fold: .spread) { page in
            if let pages = page.pages {
                // An open iPhone Duo: the head and the department counts on the left page,
                // the list on the right.
                FoldPages(pages) {
                    VStack(alignment: .leading, spacing: 0) {
                        head(saved)
                        if !saved.isEmpty {
                            byDepartment(saved)
                                .padding(.top, 32)
                        }
                    }
                } trailing: {
                    list(saved)
                }
            } else if page.width >= 900, !saved.isEmpty {
                VStack(alignment: .leading, spacing: 0) {
                    head(saved)
                    HStack(alignment: .top, spacing: 48) {
                        list(saved)
                            .frame(maxWidth: .infinity, alignment: .leading)
                        byDepartment(saved)
                            .frame(width: 320)
                    }
                    .padding(.top, 48)
                }
            } else {
                VStack(alignment: .leading, spacing: 0) {
                    head(saved)
                    list(saved)
                        .padding(.top, 48)
                }
            }
        }
        .navigationTitle("Bookmarks")
        #if os(iOS)
        .navigationBarTitleDisplayMode(.inline)
        #endif
        .refreshable {
            await progress.refresh(force: true)
        }
        // Handoff only while this is the screen on show (ARCHITECTURE 6.6).
        .screenHandoff(.route(.bookmarks), url: AppConfig.webBase.appending(path: "bookmarks"),
                       title: "Bookmarks on LearnFRC", when: account.isSignedIn)
    }

    // MARK: Head

    private func head(_ saved: [LessonLocation]) -> some View {
        let total = saved.count
        let departments = Self.shelves(saved).count
        return VStack(alignment: .leading, spacing: 0) {
            AccountHeader(
                title: "Bookmarks",
                lede: total > 0
                    ? "\(Self.count(total, "lesson")) saved from \(Self.count(departments, "department")), newest first. Pick one up when build season leaves you ten minutes."
                    : "Tap the bookmark on any lesson while you read and it lands here, so the thing you needed in week one is still easy to find in week five.",
                level: .h1
            )

            // With nothing saved, the empty list below has the one way to the guides.
            if total > 0 {
                ViewThatFits(in: .horizontal) {
                    HStack(spacing: 12) { headButtons(total: total) }
                    VStack(alignment: .leading, spacing: 12) { headButtons(total: total) }
                }
                .padding(.top, 28)
            }

            if account.isGuest {
                AccountNote("Bookmarks are saved on this device. Sign in or make an account and they move onto it, so they follow you to learnfrc.com.")
                    .frame(maxWidth: 560, alignment: .leading)
                    .padding(.top, 24)
            }
        }
    }

    /// Side by side when both fit (`ViewThatFits` checks their full width); stacked
    /// otherwise, where a label too long for the line wraps instead of running off it. Only
    /// with bookmarks saved: the empty list has the way to the guides, so it isn't here twice.
    @ViewBuilder
    private func headButtons(total: Int) -> some View {
        if total > 0 {
            Button("Find more lessons") { app.selectedTab = .learn }
                .buttonStyle(.go)
                .fixedSize(horizontal: false, vertical: true)
        }
        if let basics = catalog.department(slug: "getting-started") {
            NavigationLink("Start with the basics", value: AppRoute.department(basics.id))
                .buttonStyle(.line)
                .fixedSize(horizontal: false, vertical: true)
        }
    }

    // MARK: The list

    @ViewBuilder
    private func list(_ saved: [LessonLocation]) -> some View {
        if saved.isEmpty && !progress.bookmarkOrder.isEmpty && !catalog.isLoaded {
            // Bookmarks on file, the catalog still loading: hold their places.
            VStack(alignment: .leading, spacing: 14) {
                SkeletonBlock(height: 28, width: 200)
                ForEach(0..<min(4, progress.bookmarkOrder.count), id: \.self) { _ in
                    SkeletonBlock(height: 64)
                }
            }
            .accessibilityElement(children: .ignore)
            .accessibilityLabel("Loading your bookmarks")
        } else if saved.isEmpty {
            VStack(alignment: .leading, spacing: 16) {
                if let lastRemoved {
                    removedWell(lastRemoved)
                }
                PitEmptyState(
                    title: "No bookmarks yet",
                    message: "Bookmark a lesson from its page and it shows up here.",
                    actionTitle: "Browse the guides"
                ) {
                    app.selectedTab = .learn
                }
            }
        } else {
            VStack(alignment: .leading, spacing: 0) {
                AccountSectionHeading(title: "Your bookmarks", note: "Newest first")

                if let lastRemoved {
                    removedWell(lastRemoved)
                        .padding(.top, 16)
                }

                PitRows {
                    ForEach(saved) { location in
                        BookmarkEntry(location: location, savedAt: progress.bookmarkedAt(location.lesson.id)) {
                            remove(location)
                        }
                    }
                }
                .modifier(BookmarkSwipeContainer())
                // A swiped row slides under the list's edge, not over it.
                .clipped()
                .padding(.top, 16)

                AccountSubText("Run out of things to read? The guides have \(departmentsPhrase(saved)) departments, and the bookmark is on every lesson in them.")
                    .frame(maxWidth: 560, alignment: .leading)
                    .padding(.top, 28)
                Button("Browse the guides") { app.selectedTab = .learn }
                    .buttonStyle(.textLinkGo)
            }
        }
    }

    /// "Removed Swerve basics." with Put it back, after a row is taken off.
    private func removedWell(_ location: LessonLocation) -> some View {
        PitWell {
            ViewThatFits(in: .horizontal) {
                HStack(alignment: .center, spacing: 10) {
                    removedText(location)
                    putBackButton(location).fixedSize()
                }
                VStack(alignment: .leading, spacing: 0) {
                    removedText(location)
                    putBackButton(location)
                }
            }
        }
    }

    private func removedText(_ location: LessonLocation) -> some View {
        Text("Removed \(location.lesson.title).")
            .fixedSize(horizontal: false, vertical: true)
    }

    private func putBackButton(_ location: LessonLocation) -> some View {
        Button("Put it back") { putBack(location) }
            .buttonStyle(PitTextLinkStyle(tone: .go, small: true, arrow: nil))
            .accessibilityLabel("Put \(location.lesson.title) back in your bookmarks")
    }

    private func byDepartment(_ saved: [LessonLocation]) -> some View {
        let minutes = saved.reduce(0) { $0 + max(0, $1.lesson.estimatedMinutes) }
        return BookmarksByDepartment(shelves: Self.shelves(saved), readMinutes: minutes, total: saved.count)
    }

    // MARK: Actions

    private func remove(_ location: LessonLocation) {
        lastRemoved = location
        accountAnnounce("Removed \(location.lesson.title) from your bookmarks.")
        Task {
            guard progress.isBookmarked(location.id) else { return }
            await progress.toggleBookmark(location.id)
        }
    }

    private func putBack(_ location: LessonLocation) {
        lastRemoved = nil
        accountAnnounce("\(location.lesson.title) is back in your bookmarks.")
        Task {
            guard !progress.isBookmarked(location.id) else { return }
            await progress.toggleBookmark(location.id)
        }
    }

    // MARK: Figures

    static func shelves(_ saved: [LessonLocation]) -> [Shelf] {
        var order: [String] = []
        var bySlug: [String: Shelf] = [:]
        for location in saved {
            let slug = location.department.slug
            if bySlug[slug] == nil {
                order.append(slug)
                bySlug[slug] = Shelf(slug: slug, name: location.department.name, count: 0)
            }
            bySlug[slug]?.count += 1
        }
        // Most-saved first; ties keep the newest-first order they were met in.
        return order.compactMap { bySlug[$0] }
            .enumerated()
            .sorted { $0.element.count != $1.element.count ? $0.element.count > $1.element.count : $0.offset < $1.offset }
            .map(\.element)
    }

    /// "1 lesson", "3 lessons" (the site's `pluralize`).
    static func count(_ value: Int, _ noun: String) -> String {
        "\(value) \(value == 1 ? noun : noun + "s")"
    }

    /// "all eleven" when the list already draws on every department, else "eleven".
    private func departmentsPhrase(_ saved: [LessonLocation]) -> String {
        let total = catalog.departments.isEmpty ? 11 : catalog.departments.count
        let formatter = NumberFormatter()
        formatter.numberStyle = .spellOut
        formatter.locale = Locale(identifier: "en_US")
        let words = formatter.string(from: NSNumber(value: total)) ?? "\(total)"
        return Self.shelves(saved).count == total ? "all \(words)" : words
    }
}

// MARK: - By department

/// The card beside the list (the site's `ShelfIndex`): each department and how many of its
/// lessons are saved, then the two totals under a rule. No leader dots.
struct BookmarksByDepartment: View {
    let shelves: [BookmarksView.Shelf]
    let readMinutes: Int
    let total: Int

    var body: some View {
        PitCard {
            Text("By department")
                .lfText(.h4)

            VStack(alignment: .leading, spacing: 0) {
                ForEach(Array(shelves.enumerated()), id: \.element.id) { index, shelf in
                    if index > 0 { Rule() }
                    HStack(alignment: .firstTextBaseline, spacing: 12) {
                        Text(shelf.name)
                            .font(LF.Fonts.body(15, relativeTo: .subheadline))
                            .foregroundStyle(LF.Palette.ink)
                            .fixedSize(horizontal: false, vertical: true)
                            .frame(maxWidth: .infinity, alignment: .leading)
                        Text(verbatim: "\(shelf.count)")
                            .font(LF.Fonts.body(15, weight: .medium, relativeTo: .subheadline))
                            .monospacedDigit()
                            .foregroundStyle(LF.Palette.ink)
                            .fixedSize()
                    }
                    .padding(.vertical, 10)
                    .accessibilityElement(children: .ignore)
                    .accessibilityLabel(Text(verbatim: "\(shelf.name), \(BookmarksView.count(shelf.count, "lesson"))"))
                }
            }
            .padding(.top, 12)

            VStack(alignment: .leading, spacing: 14) {
                Rule()
                HStack(alignment: .firstTextBaseline, spacing: 24) {
                    CountText(total, unit: "saved")
                    if readMinutes > 0 {
                        CountText(readMinutes, unit: "min to read")
                    }
                }
            }
            .padding(.top, 6)
        }
    }
}

// MARK: - A row

/// One saved lesson as a row: the title (the whole row opens the lesson), the department
/// and module, when it was saved and how long it reads, and Remove. A ruled row, not a card.
private struct BookmarkEntry: View {
    let location: LessonLocation
    /// When it went in (accounts only; a guest's bookmarks have no date).
    let savedAt: Date?
    var onRemove: () -> Void

    private var lesson: LessonSummary { location.lesson }

    /// The second label, like the site's: "Saved 3 days ago, 25 min".
    private var whenLine: String? {
        var parts: [String] = []
        if let savedAt {
            let saved = BookmarkEntry.savedAgo(savedAt)
            parts.append(saved.prefix(1).uppercased() + saved.dropFirst())
        }
        if lesson.estimatedMinutes > 0 { parts.append("\(lesson.estimatedMinutes) min") }
        return parts.isEmpty ? nil : parts.joined(separator: ", ")
    }

    /// The site's `savedAgo` (`bookmark-card.tsx`), word for word.
    static func savedAgo(_ date: Date, now: Date = .now) -> String {
        let day: TimeInterval = 86_400
        let diff = now.timeIntervalSince(date)
        if diff < day { return "saved today" }
        if diff < 2 * day { return "saved yesterday" }
        let days = Int(diff / day)
        if days < 7 { return "saved \(days) days ago" }
        let weeks = days / 7
        if weeks < 5 { return "saved \(weeks)w ago" }
        let months = days / 30
        if months < 12 { return "saved \(months)mo ago" }
        return "saved \(days / 365)y ago"
    }

    /// The same, in words VoiceOver reads well ("saved 3 weeks ago", not "3w").
    private var spokenSaved: String? {
        guard let savedAt else { return nil }
        let days = Int(Date.now.timeIntervalSince(savedAt) / 86_400)
        if days < 7 { return BookmarkEntry.savedAgo(savedAt) }
        let weeks = days / 7
        if weeks < 5 { return weeks == 1 ? "saved 1 week ago" : "saved \(weeks) weeks ago" }
        let months = days / 30
        if months < 12 { return months == 1 ? "saved 1 month ago" : "saved \(months) months ago" }
        let years = days / 365
        return years == 1 ? "saved 1 year ago" : "saved \(years) years ago"
    }

    private var spokenValue: String {
        var parts = [location.department.name]
        if let spokenSaved { parts.append(spokenSaved) }
        if lesson.estimatedMinutes > 0 { parts.append("\(lesson.estimatedMinutes) minutes") }
        return parts.joined(separator: ", ")
    }

    var body: some View {
        HStack(alignment: .center, spacing: 8) {
            link
            removeButton
        }
        .swipeActions(edge: .trailing, allowsFullSwipe: true) {
            Button(role: .destructive, action: onRemove) {
                Label("Remove", systemImage: "bookmark.slash")
            }
        }
    }

    private var link: some View {
        NavigationLink(value: AppRoute.lesson(lesson.id)) {
            VStack(alignment: .leading, spacing: 4) {
                Text(lesson.title)
                    .font(LF.Fonts.body(16, weight: .medium, relativeTo: .callout))
                    .foregroundStyle(LF.Palette.ink)
                    .multilineTextAlignment(.leading)
                    .fixedSize(horizontal: false, vertical: true)
                LabelText("\(location.department.name), \(location.module.title)")
                    .multilineTextAlignment(.leading)
                    .fixedSize(horizontal: false, vertical: true)
                if let whenLine {
                    LabelText(whenLine)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .contentShape(Rectangle())
        }
        .buttonStyle(.row)
        .accessibilityLabel(Text(verbatim: lesson.title))
        .accessibilityValue(Text(verbatim: spokenValue))
        .accessibilityHint("Opens the lesson")
        .accessibilityAction(named: "Remove bookmark", onRemove)
    }

    private var removeButton: some View {
        Button(action: onRemove) {
            Image(systemName: "bookmark.slash")
        }
        .buttonStyle(.iconGhost)
        .accessibilityLabel(Text(verbatim: "Remove \(lesson.title) from your bookmarks"))
    }
}

/// Lets each row swipe to Remove (iOS and macOS 27; the Remove button works everywhere).
private struct BookmarkSwipeContainer: ViewModifier {
    func body(content: Content) -> some View {
        if #available(iOS 27, macOS 27, *) {
            content.swipeActionsContainer()
        } else {
            content
        }
    }
}

// MARK: - Previews

private struct BookmarksPreviewHost: View {
    var body: some View {
        NavigationStack {
            BookmarksView()
                .navigationDestination(for: AppRoute.self) { route in
                    Text(String(describing: route))
                }
        }
    }
}

#Preview("Bookmarks, iPhone", traits: .fixedLayout(width: 393, height: 1700)) {
    BookmarksPreviewHost()
        .appEnvironment(.preview(phase: .goalMet))
}

#Preview("Bookmarks, small iPhone, dark", traits: .fixedLayout(width: 375, height: 1700)) {
    BookmarksPreviewHost()
        .appEnvironment(.preview(phase: .goalMet))
        .environment(\.colorScheme, .dark)
}

#Preview("Bookmarks, iPad", traits: .fixedLayout(width: 1024, height: 1300)) {
    BookmarksPreviewHost()
        .appEnvironment(.preview(phase: .goalMet))
}

#Preview("Bookmarks, guest, empty", traits: .fixedLayout(width: 393, height: 1300)) {
    BookmarksPreviewHost()
        .appEnvironment(.preview(signedIn: false))
}
