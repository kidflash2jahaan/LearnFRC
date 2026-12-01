import SwiftUI

// The quieter sections lower on Home: the free-account card for guests, the bookmarked
// lessons and the newest articles. The one question and its plan are in HomeStartPlan.swift.

// MARK: - Free account (guests)

/// What an account adds, said once and plainly. Reading and quizzes never need one, and the
/// card says so rather than implying otherwise.
struct HomeGuestAccountCard: View {
    /// Lessons finished on this device as a guest.
    let lessonsOnDevice: Int
    let onCreateAccount: () -> Void
    let onSignIn: () -> Void

    private var headline: String {
        lessonsOnDevice > 0 ? "Keep your place on every device" : "Reading is free. An account keeps score."
    }

    /// The three things an account adds (the site's day-one dashboard, in words).
    private var facts: [String] {
        [
            lessonsOnDevice > 0
                ? "Your \(HomeCopy.count(lessonsOnDevice, "lesson")) on this device \(lessonsOnDevice == 1 ? "moves" : "move") in, with the XP \(lessonsOnDevice == 1 ? "it's" : "they're") worth"
                : "Your progress and XP on every device",
            "A department's certificate once you clear its quizzes",
            "Your team's page and the leaderboards",
        ]
    }

    var body: some View {
        PitWell {
            Text(headline)
                .lfText(.h4)
                .fixedSize(horizontal: false, vertical: true)
            VStack(alignment: .leading, spacing: 8) {
                ForEach(facts, id: \.self) { fact in
                    HStack(alignment: .firstTextBaseline, spacing: 10) {
                        PitIcon.checkCircle.image(size: 16)
                            .accessibilityHidden(true)
                        Text(fact)
                            .fixedSize(horizontal: false, vertical: true)
                    }
                }
            }
            .padding(.top, 6)
            Text("Reading and quizzes never need one.")
                .lfText(.small)
                .fixedSize(horizontal: false, vertical: true)
                .padding(.top, 4)
            HomeFlowLayout(spacing: 16, lineSpacing: 6) {
                Button("Create a free account", action: onCreateAccount)
                    .buttonStyle(.ink)
                Button("Sign in", action: onSignIn)
                    .buttonStyle(PitTextLinkStyle(tone: .muted, arrow: nil))
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.top, 10)
        }
    }
}

// MARK: - Bookmarks

/// The lessons set aside with the bookmark, newest first: learnfrc.com/bookmarks in small.
/// The first three, then "All bookmarks" for the rest. Home only shows it once there's
/// something in it. Works the same for guests (bookmarks kept on this device).
struct HomeBookmarksShelf: View {
    /// Every bookmarked lesson, newest first (`ProgressStore.bookmarkedLessons`).
    let lessons: [LessonLocation]
    var limit = 3

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            HomeSectionHeader(title: "Bookmarks")
            PitRows {
                ForEach(Array(lessons.prefix(limit))) { location in
                    NavigationLink(value: AppRoute.lesson(location.lesson.id)) {
                        HomeShelfRow(title: location.lesson.title, meta: meta(location))
                    }
                    .buttonStyle(.row)
                    // The title first, then where it lives and how long it is.
                    .accessibilityElement(children: .combine)
                    .accessibilityLabel(Text(verbatim: location.lesson.title))
                    .accessibilityValue(Text(verbatim: spokenDetails(location)))
                    .accessibilityHint("Opens the lesson")
                }
            }
            .padding(.top, 14)

            NavigationLink(value: AppRoute.bookmarks) {
                Text("All bookmarks")
            }
            .buttonStyle(.textLink)
            .accessibilityLabel("All \(HomeCopy.count(lessons.count, "bookmark"))")
            .padding(.top, 8)
        }
    }

    /// "What FIRST and FRC Are, 25 min": the lesson's module and its length.
    private func meta(_ location: LessonLocation) -> String {
        [location.module.title, HomeCopy.minutes(location.lesson.estimatedMinutes)]
            .compactMap { $0 }
            .joined(separator: ", ")
    }

    /// What VoiceOver reads after the title: "What FIRST and FRC Are, Getting Started with
    /// FRC, 25 minutes" (module, department, length), the way the reading list reads it.
    private func spokenDetails(_ location: LessonLocation) -> String {
        var parts = [location.module.title, location.department.name]
        if location.lesson.estimatedMinutes > 0 { parts.append("\(location.lesson.estimatedMinutes) minutes") }
        return parts.joined(separator: ", ")
    }
}

/// One row on a Home shelf (`.rows a`): the title at 16/500, a muted line under it, and a
/// trailing arrow that nudges under a pointer.
private struct HomeShelfRow: View {
    let title: String
    var meta: String?
    var teaser: String?
    var teaserWhole = false

    var body: some View {
        HStack(alignment: .center, spacing: 14) {
            VStack(alignment: .leading, spacing: 4) {
                Text(title)
                    .font(LF.Fonts.body(16, weight: .medium, relativeTo: .callout))
                    .foregroundStyle(LF.Palette.ink)
                    .fixedSize(horizontal: false, vertical: true)
                if let teaser, !teaser.isEmpty {
                    Text(teaser)
                        .lfText(.small)
                        .lineLimit(teaserWhole ? nil : 2)
                        .fixedSize(horizontal: false, vertical: teaserWhole)
                }
                if let meta, !meta.isEmpty {
                    LabelText(meta)
                        .fixedSize(horizontal: false, vertical: true)
                }
            }
            .multilineTextAlignment(.leading)
            .frame(maxWidth: .infinity, alignment: .leading)
            PitArrow(.forward)
                .foregroundStyle(LF.Palette.muted)
        }
        .padding(.trailing, 4)
    }
}

// MARK: - Recent articles

/// The newest few articles, as rows.
struct HomeRecentArticles: View {
    let articles: [Article]

    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

    private var largeText: Bool { dynamicTypeSize >= .xxxLarge }

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            HomeSectionHeader(title: "Recent articles")
            PitRows {
                ForEach(articles) { article in
                    NavigationLink(value: AppRoute.article(article.slug)) {
                        // Two lines of teaser at the usual sizes. From XXXL two lines hold a
                        // few words and cut the third off mid-word, so the description wraps
                        // whole instead.
                        HomeShelfRow(title: article.title,
                                     meta: meta(article),
                                     teaser: largeText ? HomeCopy.teaser(article.description) : article.description,
                                     teaserWhole: largeText)
                    }
                    .buttonStyle(.row)
                    // Title first, like the lesson rows; the date and length after it.
                    .accessibilityElement(children: .combine)
                    .accessibilityLabel(Text(verbatim: article.title))
                    .accessibilityValue(Text(verbatim: spokenDetails(article)))
                    .accessibilityHint("Opens the article")
                }
            }
            .padding(.top, 14)
        }
    }

    private func meta(_ article: Article) -> String {
        [HomeCopy.articleDate(article), article.readMins > 0 ? "\(article.readMins) min read" : nil]
            .compactMap { $0 }
            .joined(separator: ", ")
    }

    /// The date and length in words, then the teaser: "October 3, 2026, 6 minute read, ...".
    private func spokenDetails(_ article: Article) -> String {
        let date = article.publishedDate?.formatted(Date.FormatStyle(date: .long, time: .omitted, timeZone: .gmt))
        return [date,
                article.readMins > 0 ? "\(article.readMins) minute read" : nil,
                article.description.isEmpty ? nil : article.description]
            .compactMap { $0 }
            .joined(separator: ", ")
    }
}

// MARK: - Previews

#Preview("Shelf, iPhone", traits: .fixedLayout(width: 393, height: 2000)) {
    NavigationStack {
        ScrollView {
            VStack(alignment: .leading, spacing: 24) {
                HomeGuestAccountCard(lessonsOnDevice: 3, onCreateAccount: {}, onSignIn: {})
                HomeBookmarksShelf(lessons: [PreviewData.location(PreviewData.codeAndTableLessonBody.id),
                                             PreviewData.location(PreviewData.budgetLessonBody.id)])
                HomeRecentArticles(articles: Array(PreviewData.articles.prefix(3)))
            }
            .padding(LF.Metrics.gutter)
            .padding(.top, 16)
        }
        .groundBackground()
    }
    .environment(\.colorScheme, .light)
}

#Preview("Shelf, iPad, dark", traits: .fixedLayout(width: 760, height: 1100)) {
    NavigationStack {
        ScrollView {
            VStack(alignment: .leading, spacing: 24) {
                HomeGuestAccountCard(lessonsOnDevice: 0, onCreateAccount: {}, onSignIn: {})
                HomeRecentArticles(articles: Array(PreviewData.articles.prefix(3)))
            }
            .padding(28)
            .pitWidth(704)
        }
        .groundBackground()
    }
    .environment(\.colorScheme, .dark)
}
