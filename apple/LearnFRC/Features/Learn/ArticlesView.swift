import SwiftUI

/// The article library (learnfrc.com/blog): the six to read first, then every article on
/// the desk that owns it, with a search across titles, descriptions and keywords.
struct ArticlesView: View {
    @Environment(CatalogStore.self) private var catalog
    @Environment(AppModel.self) private var model
    @Environment(WindowNavigation.self) private var navigation: WindowNavigation?
    @Environment(\.navigationTab) private var tab
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    @Environment(\.pitMetrics) private var metrics

    @State private var query = ""
    @State private var didRestore = false
    /// The tab the library appeared in, for when the environment doesn't say (a screen pushed
    /// on the Mac doesn't see its stack's `\.navigationTab`).
    @State private var appearedTab: AppTab?

    init() {}

    /// The search words wait in the window's memory while the library is in its tab's stack:
    /// the Mac builds the tab again on every switch (ARCHITECTURE 6.6), and the library should
    /// come back narrowed the way it was left.
    private var kept: ScreenPlaceMemory? { memory(in: tab ?? appearedTab) }

    private func memory(in tab: AppTab?) -> ScreenPlaceMemory? {
        ScreenPlaceMemory(.route(.articlesIndex), navigation: navigation, tab: tab)
    }
    private static let queryThing = "articles.query"

    var body: some View {
        let articles = catalog.articles
        let trimmed = query.trimmingCharacters(in: .whitespacesAndNewlines)
        LearnScrollPage(title: "Articles", refresh: { await model.refreshAll() }, avoidsKeyboard: true, place: .route(.articlesIndex)) { layout, proxy in
            if trimmed.isEmpty {
                library(articles, layout: layout, proxy: proxy)
            } else {
                results(ArticleDesks.search(trimmed, in: articles), query: trimmed, layout: layout)
                    .learnColumn(layout, spread: true)
                    .padding(.top, metrics.pageTop)
            }
        }
        .modifier(LearnSearchable(text: $query, prompt: Text("Search \(articles.count) articles")))
        .onAppear(perform: restoreQuery)
        .onChange(of: query) { _, words in
            // Only what's typed while the library is on show: on the Mac the field empties
            // itself as a tab switch takes the screen down, and that isn't the person clearing it.
            guard didRestore, let kept, kept.place.isOnShow(navigation: kept.navigation, tab: kept.tab) else { return }
            kept.set(words, for: Self.queryThing)
        }
        // Gone back from: the next visit starts with the whole library.
        .onDisappear { kept?.forgetIfLeft(Self.queryThing) }
    }

    private func restoreQuery() {
        guard !didRestore else { return }
        didRestore = true
        // On the Mac only the selected tab's stack is built, so that's the one it's in.
        let tab = tab ?? navigation?.selectedTab
        appearedTab = tab
        if let words = memory(in: tab)?.value(String.self, for: Self.queryThing), !words.isEmpty {
            query = words
        }
    }

    // MARK: The library

    @ViewBuilder
    private func library(_ articles: [Article], layout: LearnLayout, proxy: ScrollViewProxy) -> some View {
        let desks = ArticleDesks.group(articles)
        let featured = ArticleDesks.featured(in: articles)
        let minutes = articles.reduce(0) { $0 + $1.readMins }

        if let pages = layout.pages, !articles.isEmpty {
            // iPhone Duo's inner screen held upright: the head and the desks to jump to side by
            // side, the six across both pages, and the desks down both pages.
            LearnSpread(pages: pages) {
                masthead(count: articles.count, minutes: minutes, layout: .page(pages.leading))
            } trailing: {
                deskIndex(desks, total: articles.count, proxy: proxy)
            }
            .learnColumn(layout, spread: true)
            .padding(.top, metrics.pageTop)

            if !featured.isEmpty {
                frontDoor(featured, layout: layout)
                    .learnColumn(layout, spread: true)
                    .padding(.top, metrics.sectionGap)
            }

            LearnFoldColumns(pages: pages, fill: .balanced, spacing: 48) {
                ForEach(desks) { desk in
                    deskSection(desk, layout: .page(min(pages.leading, pages.trailing)))
                        .id(LearnAnchor.desk(desk.slug))
                }
            }
            .learnColumn(layout, spread: true)
            .padding(.top, metrics.sectionGap)
        } else {
            masthead(count: articles.count, minutes: minutes, layout: layout)
                .learnColumn(layout)
                .padding(.top, metrics.pageTop)

            if articles.isEmpty {
                Group {
                    if !catalog.isLoaded {
                        LearnLoadingBlock(rows: 3)
                    } else {
                        PitEmptyState(title: "No articles yet",
                                      message: "The articles aren't on this device yet. They download the first time the app has a connection, then work offline.")
                    }
                }
                .frame(maxWidth: 560, alignment: .leading)
                .learnColumn(layout)
                .padding(.top, 32)
            } else {
                if !featured.isEmpty {
                    frontDoor(featured, layout: layout)
                        .learnColumn(layout)
                        .padding(.top, metrics.sectionGap)
                }

                deskIndex(desks, total: articles.count, proxy: proxy)
                    .learnColumn(layout)
                    .padding(.top, metrics.sectionGap)

                ForEach(desks) { desk in
                    deskSection(desk, layout: layout)
                        .learnColumn(layout)
                        .padding(.top, metrics.sectionGap)
                        .id(LearnAnchor.desk(desk.slug))
                }
            }
        }
    }

    /// Type-led on a phone; from 1024pt the phone-on-the-drivetrain still sits beside the
    /// words at 4:3.
    @ViewBuilder
    private func masthead(count: Int, minutes: Int, layout: LearnLayout) -> some View {
        let words = VStack(alignment: .leading, spacing: 0) {
            Text("Articles on the questions every FRC team ends up googling")
                .lfText(.h1)
                .fixedSize(horizontal: false, vertical: true)
                .frame(maxWidth: 640, alignment: .leading)
            LearnLede("\(count.formatted()) write-ups of the things that break, the things nobody explains, and the parts of a season you only learn by losing a match. \(minutes.formatted()) minutes of reading, and none of it needs an account.")
                .padding(.top, metrics.leadBelowH1)
        }
        if layout.isSplit {
            let gap = metrics.cardGap
            HStack(alignment: .center, spacing: gap) {
                words.frame(width: layout.split(7, gap: gap), alignment: .leading)
                StillView(.robotWithPhone, ratio: 4 / 3)
                    .frame(width: layout.split(5, gap: gap))
            }
        } else {
            words
        }
    }

    // MARK: If you only read six

    /// The six to hand a stranger first, as linked cards: one column on a phone, two from
    /// 640pt, three from 1024pt (on iPhone Duo's two pages, three on each page).
    private func frontDoor(_ featured: [Article], layout: LearnLayout) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            LearnSectionHeader(
                title: "If you only read \(featured.count)",
                lead: "What FRC actually is, how to get a team off the ground, how a competition day runs, and the two topics every team ends up arguing about at 1am."
            )
            .frame(maxWidth: layout.pages?.leading ?? .infinity, alignment: .leading)
            Group {
                if let pages = layout.pages {
                    let half = (featured.count + 1) / 2
                    LearnSpread(pages: pages) {
                        VStack(spacing: metrics.cardGap) {
                            ForEach(Array(featured.prefix(half).enumerated()), id: \.element.id) { index, article in
                                featuredCard(article, number: index + 1)
                            }
                        }
                    } trailing: {
                        VStack(spacing: metrics.cardGap) {
                            ForEach(Array(featured.dropFirst(half).enumerated()), id: \.element.id) { index, article in
                                featuredCard(article, number: half + index + 1)
                            }
                        }
                    }
                } else {
                    let columns = layout.contentWidth >= 1024 ? 3 : (layout.contentWidth >= LF.Metrics.regularColumn ? 2 : 1)
                    LearnGridLayout(columns: dynamicTypeSize.isAccessibilitySize ? 1 : columns,
                                    spacing: metrics.cardGap, rowSpacing: metrics.cardGap) {
                        ForEach(Array(featured.enumerated()), id: \.element.id) { index, article in
                            featuredCard(article, number: index + 1)
                        }
                    }
                }
            }
            .padding(.top, metrics.headingToContent)
        }
    }

    private func featuredCard(_ article: Article, number: Int) -> some View {
        NavigationLink(value: AppRoute.article(article.slug)) {
            PitCard(linked: true, arrow: true) {
                VStack(alignment: .leading, spacing: 0) {
                    LabelText("\(article.readMins) min read")
                    LearnWholeWords(text: article.title) { string in
                        Text(string)
                            .lfText(.h4)
                            .multilineTextAlignment(.leading)
                            .fixedSize(horizontal: false, vertical: true)
                    }
                    .padding(.top, 8)
                    .padding(.trailing, 8)
                    Text(HomeCopy.plain(article.description))
                        .lfText(.small)
                        .multilineTextAlignment(.leading)
                        .lineLimit(dynamicTypeSize.isAccessibilitySize ? nil : 3)
                        .fixedSize(horizontal: false, vertical: dynamicTypeSize.isAccessibilitySize)
                        .padding(.top, 10)
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            }
        }
        .buttonStyle(.tile)
        .accessibilityLabel("\(number). \(article.title)")
        .accessibilityValue("\(article.readMins) minute read")
        .accessibilityHint(article.description)
    }

    // MARK: The desks

    /// "All N articles, by desk", its lead, and a filter chip per desk that jumps to it.
    private func deskIndex(_ desks: [ArticleDesks.Desk], total: Int, proxy: ScrollViewProxy) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Rule()
            Text("All \(LearnFormat.plural(total, "article", "articles")), by desk")
                .lfText(.h2)
                .fixedSize(horizontal: false, vertical: true)
                .padding(.top, metrics.sectionGap / 1.4)
            LearnLede("Everything in print, filed where a person would go looking for it. Jump to a desk, or read down the page.")
                .padding(.top, metrics.leadBelowH1)
            LearnFlowLayout(spacing: 8, lineSpacing: 8) {
                ForEach(desks) { desk in
                    Button {
                        LF.Motion.perform(LF.Motion.accordion) {
                            proxy.scrollTo(LearnAnchor.desk(desk.slug), anchor: .top)
                        }
                    } label: {
                        Text("\(desk.label)  \(desk.articles.count)")
                            .multilineTextAlignment(.leading)
                    }
                    .buttonStyle(.filterChip(isOn: false))
                    .accessibilityLabel("Jump to \(desk.label)")
                    .accessibilityValue(LearnFormat.plural(desk.articles.count, "article", "articles"))
                }
            }
            .padding(.top, 28)
        }
    }

    private func deskSection(_ desk: ArticleDesks.Desk, layout: LearnLayout) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            // The count beside the desk's name; under it at the accessibility sizes, where
            // beside it left the name a column too narrow for its words.
            let heading = VStack(alignment: .leading, spacing: 6) {
                LearnWholeWords(text: desk.label) { string in
                    Text(string)
                        .lfText(.h3)
                        .fixedSize(horizontal: false, vertical: true)
                }
                Text(desk.blurb)
                    .lfText(.small)
                    .fixedSize(horizontal: false, vertical: true)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            let count = Text(LearnFormat.plural(desk.articles.count, "article", "articles"))
                .lfText(.small)
                .monospacedDigit()
            if dynamicTypeSize.isAccessibilitySize {
                VStack(alignment: .leading, spacing: 8) {
                    heading
                    count
                }
            } else {
                HStack(alignment: .lastTextBaseline, spacing: 24) {
                    heading
                    count.fixedSize()
                }
            }
            PitRows {
                ForEach(desk.articles) { article in
                    articleRow(article, layout: layout)
                }
            }
            .padding(.top, 20)
        }
    }

    /// An article as a row: the title and its description, the minutes and the date (on the
    /// right on a wide column, under the words on a phone), and the arrow.
    private func articleRow(_ article: Article, layout: LearnLayout) -> some View {
        let wide = layout.isRegular && !dynamicTypeSize.isAccessibilitySize
        let meta = HStack(spacing: 12) {
            Text("\(article.readMins) min read")
            Text(LearnFormat.articleDate(article.date))
        }
        .font(LF.Fonts.body(14, relativeTo: .subheadline))
        .foregroundStyle(LF.Palette.muted)
        return NavigationLink(value: AppRoute.article(article.slug)) {
            HStack(alignment: .top, spacing: 16) {
                VStack(alignment: .leading, spacing: 8) {
                    LearnRowText(title: article.title, summary: HomeCopy.plain(article.description))
                    if !wide { meta }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                if wide {
                    meta.fixedSize()
                        .padding(.top, 3)
                }
                PitArrow(.forward)
                    .foregroundStyle(LF.Palette.muted)
                    .padding(.top, 3)
            }
            .padding(.vertical, 10)
            .padding(.horizontal, 4)
        }
        .buttonStyle(.row)
        .accessibilityLabel(article.title)
        .accessibilityValue("\(article.readMins) minute read, \(LearnFormat.articleDate(article.date, long: true))")
        .accessibilityHint(article.description)
    }

    // MARK: Search

    private func results(_ matches: [Article], query: String, layout: LearnLayout) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            if matches.isEmpty {
                PitEmptyState(title: "Nothing matches \"\(query)\"",
                              message: "No article mentions it. Try a shorter word, or a part name like PDH or SPARK MAX.")
                    .frame(maxWidth: min(560, layout.pages?.leading ?? 560), alignment: .leading)
            } else {
                LabelText(LearnFormat.plural(matches.count, "match", "matches"))
                if let pages = layout.pages {
                    // Down the leading page, then on down the trailing one.
                    let half = (matches.count + 1) / 2
                    LearnSpread(pages: pages) {
                        resultList(Array(matches.prefix(half)), layout: .page(pages.leading))
                    } trailing: {
                        resultList(Array(matches.dropFirst(half)), layout: .page(pages.trailing))
                    }
                    .padding(.top, 12)
                } else {
                    resultList(matches, layout: layout)
                        .padding(.top, 12)
                }
            }
        }
    }

    @ViewBuilder
    private func resultList(_ matches: [Article], layout: LearnLayout) -> some View {
        if !matches.isEmpty {
            PitRows {
                ForEach(matches) { article in
                    articleRow(article, layout: layout)
                }
            }
        }
    }
}

// MARK: - Search field

/// `searchable` that stays in sight beside iPhone Duo's vertical bar. With the bar showing
/// (the cover screen, the inner screen held upright) the automatic placement left no field to
/// type in until something else focused it, so there it's pinned in the navigation bar's
/// drawer; everywhere else it's the usual automatic field.
struct LearnSearchable: ViewModifier {
    @Binding var text: String
    let prompt: Text

    @Environment(\.lfVerticalBarEdge) private var barEdge

    func body(content: Content) -> some View {
        #if os(iOS)
        content.searchable(text: $text,
                           placement: barEdge == nil ? .automatic : .navigationBarDrawer(displayMode: .always),
                           prompt: prompt)
        #else
        content.searchable(text: $text, prompt: prompt)
        #endif
    }
}

// MARK: - Desks

/// The site's editorial desks (`DESKS` in `src/app/blog/page.tsx`), labelled in sentence case
/// as the site does, in reading order. Matched on the slug first, then the keywords.
nonisolated enum ArticleDesks {
    struct Desk: Identifiable, Hashable, Sendable {
        let label: String
        let slug: String
        let blurb: String
        var articles: [Article]
        var id: String { slug }
    }

    private struct Rule: Sendable {
        let label: String
        let slug: String
        let blurb: String
        let pattern: String
    }

    private static let rules: [Rule] = [
        Rule(label: "Start here", slug: "start-here",
             blurb: "What FRC is, how a season runs, and how to get on a team.",
             pattern: "^what-is-frc|start-an-frc|joining-your-first|vs-ftc-vs-vex|rookie-mistakes|kickoff|how-frc-competitions-work|game-manual|team-structure|mentor-guide|gracious"),
        Rule(label: "In the pit", slug: "in-the-pit",
             blurb: "Competition-day failures, and how to diagnose them fast.",
             pattern: "troubleshoot|inspection|pit-checklist|status-lights|no-robot-code|bumpers|robot-rules|battery|first-frc-competition|radio-networking|module-offsets"),
        Rule(label: "Drivetrain & mechanisms", slug: "drivetrain-mechanisms",
             blurb: "Swerve, gearing, intakes, elevators, shooters, and how to build them.",
             pattern: "swerve|drivetrain|gear-ratio|wheels|chain-vs-belt|intake|elevator|shooter|manufacturing|pneumatics|robot-design-process"),
        Rule(label: "Programming", slug: "programming",
             blurb: "WPILib, command-based structure, autonomous, and tuning.",
             pattern: "program|wpilib|code|software|pid|simulation|pathplanner|choreo|odometry|dashboards|advantagescope|java-vs"),
        Rule(label: "Electrical & power", slug: "electrical-power",
             blurb: "Wiring, the control system, motors, and the vendor ecosystems.",
             pattern: "wire|electrical|can-bus|pdh|roborio|motors|control-system|power|ctre|rev-robotics|phoenix|spark|talon"),
        Rule(label: "Vision & sensors", slug: "vision-sensors",
             blurb: "AprilTags, Limelight, PhotonVision, encoders and gyros.",
             pattern: "apriltag|limelight|photonvision|vision|sensors"),
        Rule(label: "CAD & design", slug: "cad-design",
             blurb: "Choosing a CAD package, and modelling your first parts.",
             pattern: "cad|onshape|solidworks"),
        Rule(label: "Scouting & strategy", slug: "scouting-strategy",
             blurb: "Match data, picklists, alliance selection, and drive team.",
             pattern: "scout|picklist|opr|epa|statbotics|blue-alliance|alliance-selection|defense|ranking-points|districts|world-championship|drive-team"),
        Rule(label: "Awards, money & outreach", slug: "awards-money-outreach",
             blurb: "Impact Award, sponsorship, grants, budgets and scholarships.",
             pattern: "impact|award|sponsor|grant|scholarship|budget|fund"),
        Rule(label: "Season & events", slug: "season-events",
             blurb: "Calendars, kickoff, the offseason, and what is coming in 2027.",
             pattern: "2027|calendar|offseason|biocore|systemcore|kit-of-parts|build-season"),
    ]

    private static let fallback = Rule(label: "Field notes", slug: "field-notes",
                                       blurb: "Everything else worth writing down.", pattern: "")

    /// The six handed to a stranger first, in reading order.
    static let featuredSlugs = [
        "what-is-frc", "how-to-start-an-frc-team", "frc-vs-ftc-vs-vex",
        "how-frc-competitions-work", "swerve-drive-explained", "how-to-win-the-impact-award",
    ]

    private static func matches(_ pattern: String, _ text: String) -> Bool {
        text.range(of: pattern, options: [.regularExpression, .caseInsensitive]) != nil
    }

    private static func rule(for article: Article) -> Rule {
        let haystack = "\(article.slug) \(article.keywords.joined(separator: " "))"
        return rules.first { matches($0.pattern, article.slug) }
            ?? rules.first { matches($0.pattern, haystack) }
            ?? fallback
    }

    /// Every article on its desk, desks in reading order, empty desks dropped.
    static func group(_ articles: [Article]) -> [Desk] {
        var filed: [String: [Article]] = [:]
        for article in articles {
            filed[rule(for: article).slug, default: []].append(article)
        }
        return (rules + [fallback]).compactMap { rule in
            guard let items = filed[rule.slug], !items.isEmpty else { return nil }
            return Desk(label: rule.label, slug: rule.slug, blurb: rule.blurb, articles: items)
        }
    }

    static func featured(in articles: [Article]) -> [Article] {
        let bySlug = Dictionary(articles.map { ($0.slug, $0) }, uniquingKeysWith: { first, _ in first })
        return featuredSlugs.compactMap { bySlug[$0] }
    }

    /// Every word of the query must appear in the title, description or keywords.
    /// Title hits rank first.
    static func search(_ query: String, in articles: [Article]) -> [Article] {
        let words = query.lowercased().split(whereSeparator: { $0.isWhitespace }).map(String.init)
        guard !words.isEmpty else { return [] }
        var scored: [ScoredArticle] = []
        for (offset, article) in articles.enumerated() {
            if let score = searchScore(article, words: words) {
                scored.append(ScoredArticle(article: article, score: score, offset: offset))
            }
        }
        scored.sort(by: ScoredArticle.ranksAbove)
        return scored.map(\.article)
    }

    /// 2 for each word in the title, 1 for each found only in the description or
    /// keywords; nil when any word is missing.
    private static func searchScore(_ article: Article, words: [String]) -> Int? {
        let title = article.title.lowercased()
        let rest = (article.description + " " + article.keywords.joined(separator: " ")).lowercased()
        var score = 0
        for word in words {
            if title.contains(word) {
                score += 2
            } else if rest.contains(word) {
                score += 1
            } else {
                return nil
            }
        }
        return score
    }

    /// The site's `getRelated`: articles sharing the most title and keyword words.
    static func related(to article: Article, in articles: [Article], limit: Int = 3) -> [Article] {
        let mine = relatedTokens(of: article)
        var scored: [ScoredArticle] = []
        for (offset, other) in articles.enumerated() where other.slug != article.slug {
            let score = relatedTokens(of: other).intersection(mine).count
            scored.append(ScoredArticle(article: other, score: score, offset: offset))
        }
        scored.sort(by: ScoredArticle.ranksAbove)
        return scored.prefix(limit).map(\.article)
    }

    private static func relatedTokens(of article: Article) -> Set<String> {
        let text = (article.keywords + [article.title]).joined(separator: " ").lowercased()
        let words = text.split(whereSeparator: { !($0.isASCII && ($0.isLetter || $0.isNumber)) })
        var out = Set<String>()
        for word in words where word.count > 2 { out.insert(String(word)) }
        return out
    }

    /// Higher score first; ties keep the library's order (newest first), like a stable sort.
    private struct ScoredArticle {
        let article: Article
        let score: Int
        let offset: Int

        static func ranksAbove(_ a: ScoredArticle, _ b: ScoredArticle) -> Bool {
            if a.score != b.score { return a.score > b.score }
            return a.offset < b.offset
        }
    }
}

// MARK: - Previews

#Preview("Articles, iPhone", traits: .fixedLayout(width: 393, height: 2400)) {
    NavigationStack { ArticlesView() }
        .appEnvironment(.preview)
}

#Preview("Articles, iPhone, dark", traits: .fixedLayout(width: 393, height: 1700)) {
    NavigationStack { ArticlesView() }
        .appEnvironment(.preview)
        .environment(\.colorScheme, .dark)
}

#Preview("Articles, iPad", traits: .fixedLayout(width: 1180, height: 1200)) {
    NavigationStack { ArticlesView() }
        .appEnvironment(.preview)
}

#Preview("Articles, iPad, dark", traits: .fixedLayout(width: 834, height: 1200)) {
    NavigationStack { ArticlesView() }
        .appEnvironment(.preview)
        .environment(\.colorScheme, .dark)
}

#if DEBUG
#Preview("Articles, Duo book, whole page", traits: .fixedLayout(width: 867, height: 3000)) {
    NavigationStack { ArticlesView() }
        .appEnvironment(.preview)
        .previewFold(.previewFlat)
}
#endif

// MARK: - The library's route

extension AppRoute {
    /// The article library (learnfrc.com/blog, `ArticlesView`): the article route with an
    /// empty slug, which `ArticleView` shows as the library, like `glossaryIndex` for the
    /// glossary. Pushed as a route, so the library is in its tab's path: Back, the saved
    /// window and the Mac's rebuilt tab all bring it back. No new case, so routes already
    /// saved on devices still decode.
    static var articlesIndex: AppRoute { .article("") }
}
