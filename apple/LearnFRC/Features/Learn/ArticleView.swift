import SwiftUI

/// One article (learnfrc.com/blog/{slug}).
///
/// Type-led: the way back to the library, the title, the date and reading time, and the
/// description as the lede. The body is the shared lesson renderer. Wide windows get the "On
/// this page" index beside it; everywhere else the sections are in the toolbar. After the
/// body: the department that teaches the same subject properly (the site's bridge) and the
/// three closest articles.
struct ArticleView: View {
    let slug: String

    @Environment(CatalogStore.self) private var catalog
    @Environment(ReferenceStore.self) private var reference
    @Environment(AppModel.self) private var model
    @Environment(WindowNavigation.self) private var navigation: WindowNavigation?
    @Environment(\.navigationTab) private var tab
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    @Environment(\.pitMetrics) private var metrics

    @State private var bridge: Bridge?
    /// A section picked from the toolbar menu, scrolled to by the page.
    @State private var jumpTarget: String?

    init(slug: String) {
        self.slug = slug
    }

    /// Lessons whose "read next" list points at this article, all in one department.
    private struct Bridge: Equatable {
        let slug: String
        let department: Department
        let lessons: [LessonLocation]
    }

    var body: some View {
        if slug.isEmpty {
            // `AppRoute.articlesIndex`: the library itself.
            ArticlesView()
        } else if let article = catalog.article(slug: slug) {
            content(article)
                .task(id: BridgeKey(slug: slug, version: reference.version, lessons: catalog.allLessons.count)) {
                    bridge = makeBridge(for: article)
                }
        } else {
            LearnScrollPage(title: "Article", refresh: { await model.refreshAll() }, place: .route(.article(slug))) { layout, _ in
                Group {
                    if !catalog.isLoaded || catalog.articles.isEmpty && catalog.lastError == nil {
                        LearnLoadingBlock(rows: 2)
                    } else {
                        LearnNotice(title: "Article not found",
                                    message: "This article isn't on this device. It may be new, or it may have moved.") {
                            Link(destination: AppConfig.webBase.appending(path: "blog/\(slug)")) {
                                LearnLinkLabel(title: "Open it on learnfrc.com", systemImage: "arrow.up.right")
                            }
                            .buttonStyle(.plain)
                        }
                    }
                }
                .learnColumn(layout)
                .padding(.top, 24)
            }
        }
    }

    private struct BridgeKey: Equatable {
        let slug: String
        let version: String
        let lessons: Int
    }

    private func makeBridge(for article: Article) -> Bridge? {
        let matches = catalog.allLessons.filter { location in
            reference.relatedArticles(for: location.lesson.id).contains { $0.slug == article.slug }
        }
        guard !matches.isEmpty else { return nil }
        // The department most of those lessons live in, then its lessons in course order.
        var counts: [UUID: Int] = [:]
        for match in matches { counts[match.department.id, default: 0] += 1 }
        guard let top = matches.max(by: { (counts[$0.department.id] ?? 0) < (counts[$1.department.id] ?? 0) })?.department
        else { return nil }
        let lessons = matches.filter { $0.department.id == top.id }.prefix(3)
        return Bridge(slug: article.slug, department: top, lessons: Array(lessons))
    }

    // MARK: Content

    private func content(_ article: Article) -> some View {
        let headings = LessonMarkdownView.headings(in: article.content).filter { $0.level == 2 }
        let related = ArticleDesks.related(to: article, in: catalog.articles)
        let bridge = bridge?.slug == article.slug ? bridge : nil

        // The lesson treatment on iPhone Duo: the text on one page (the standing half in
        // laptop posture), the sections and links on the other (the half on the table).
        let hasCompanion = headings.count > 1 || bridge != nil || !related.isEmpty
        return LearnScrollPage(title: article.title, place: .route(.article(slug)),
                               companionAxes: hasCompanion ? [.horizontal, .vertical] : [],
                               laptopCompanionEdge: .bottom) { layout, proxy in
            header(article)
                .learnColumn(layout)
                .padding(.top, metrics.pageTop)

            articleBody(article, headings: headings, layout: layout, proxy: proxy)
                .learnColumn(layout)
                .padding(.top, 32)

            // On iPhone Duo's two pages the bridge and the next articles are on the next page.
            if layout.role == .page {
                if let bridge {
                    bridgeCard(bridge)
                        .frame(maxWidth: 720, alignment: .leading)
                        .learnColumn(layout)
                        .padding(.top, metrics.sectionGap)
                }

                if !related.isEmpty {
                    keepReading(related)
                        .learnColumn(layout)
                        .padding(.top, metrics.sectionGap)
                }
            }
        } companion: { layout in
            // iPhone Duo's trailing page (or the flat half in laptop posture), the way a lesson's
            // margin works: the sections to jump to, the lessons that teach this properly, and
            // the closest articles.
            VStack(alignment: .leading, spacing: 0) {
                if headings.count > 1 {
                    LearnSheetIndex(headings: headings) { id in
                        jumpTarget = id
                    }
                    .padding(.bottom, 44)
                }
                if let bridge {
                    bridgeCard(bridge)
                        .padding(.bottom, 44)
                }
                if !related.isEmpty {
                    keepReading(related)
                }
            }
            .learnColumn(layout)
            .padding(.top, 22)
        }
        .toolbar {
            if headings.count > 1 {
                ToolbarItem(placement: .secondaryAction) {
                    Menu {
                        ForEach(headings) { heading in
                            Button(heading.title) {
                                jumpTarget = heading.id
                            }
                        }
                    } label: {
                        Label("On this page", systemImage: "list.bullet")
                    }
                }
            }
            ToolbarItem(placement: .primaryAction) {
                ShareLink(item: article.webURL, subject: Text(article.title),
                          message: Text("\(article.title), a free FRC article on LearnFRC")) {
                    Label("Share", systemImage: "square.and.arrow.up")
                }
            }
        }
        .learnHandoff(article.webURL, place: .route(.article(slug)))
    }

    // MARK: Head

    /// The way back to the library, the title, the date and reading time, and the
    /// description as the lede.
    private func header(_ article: Article) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            NavigationLink(value: AppRoute.articlesIndex) {
                HStack(spacing: 6) {
                    PitArrow(.back, size: 16)
                    Text("Articles")
                }
            }
            .buttonStyle(PitTextLinkStyle(tone: .muted, arrow: nil))
            .accessibilityLabel("Articles")
            .accessibilityHint("Opens the article library")
            Text(article.title)
                .lfText(.h1)
                .fixedSize(horizontal: false, vertical: true)
                .frame(maxWidth: 760, alignment: .leading)
                .padding(.top, 8)
            LabelText("\(LearnFormat.articleDate(article.date, long: true)), \(article.readMins) min read")
                .fixedSize(horizontal: false, vertical: true)
                .padding(.top, 16)
            if !article.description.isEmpty {
                Text(HomeCopy.plain(article.description))
                    .lfText(.lessonLede)
                    .fixedSize(horizontal: false, vertical: true)
                    .learnMeasure(64)
                    .padding(.top, 16)
            }
            Rule()
                .padding(.top, 28)
        }
    }

    // MARK: Body and margin index

    @ViewBuilder
    private func articleBody(_ article: Article, headings: [LessonMarkdownHeading], layout: LearnLayout, proxy: ScrollViewProxy) -> some View {
        // Onto the article's own tab: a glossary popover's link can outlive a tab switch, and
        // it must never land in whichever tab happens to be selected.
        let markdown = LessonMarkdownView(markdown: article.content, glossary: reference.glossary) { route in
            if let navigation, let tab { navigation.push(route, in: tab) } else { model.push(route) }
        }
        Group {
            if layout.isWide && headings.count > 1 {
                HStack(alignment: .top, spacing: 48) {
                    markdown.frame(maxWidth: .infinity, alignment: .leading)
                    LearnSheetIndex(headings: headings) { id in
                        scroll(to: id, proxy: proxy)
                    }
                    .frame(width: 240)
                }
            } else {
                markdown
            }
        }
        .onChange(of: jumpTarget) { _, target in
            guard let target else { return }
            scroll(to: target, proxy: proxy)
            jumpTarget = nil
        }
    }

    private func scroll(to id: String, proxy: ScrollViewProxy) {
        LF.Motion.perform(LF.Motion.accordion) {
            proxy.scrollTo(id, anchor: .top)
        }
    }

    // MARK: The bridge into the guides

    /// Where the page changes subject: the department that teaches this properly, as a linked
    /// card, and the lessons in it that point at this article.
    private func bridgeCard(_ bridge: Bridge) -> some View {
        let department = bridge.department
        return VStack(alignment: .leading, spacing: 0) {
            NavigationLink(value: AppRoute.department(department.id)) {
                PitCard(linked: true, arrow: true) {
                    VStack(alignment: .leading, spacing: 0) {
                        LabelText("Next step")
                        Text("This article is one page of \(department.name)")
                            .lfText(.h3)
                            .multilineTextAlignment(.leading)
                            .fixedSize(horizontal: false, vertical: true)
                            .padding(.top, 8)
                            .padding(.trailing, 24)
                        Text("You came for one answer. These teach the same subject properly, in the order a team actually learns it. All \(department.lessonCount) are free, and none of them need an account to read.")
                            .lfText(.small)
                            .multilineTextAlignment(.leading)
                            .fixedSize(horizontal: false, vertical: true)
                            .padding(.top, 10)
                    }
                }
            }
            .buttonStyle(.tile)
            .accessibilityLabel("Next step: \(department.name)")
            .accessibilityHint("Opens all \(department.lessonCount) lessons in \(department.name)")

            if !bridge.lessons.isEmpty {
                PitRows {
                    ForEach(bridge.lessons) { location in
                        NavigationLink(value: AppRoute.lesson(location.lesson.id)) {
                            HStack(alignment: .top, spacing: 16) {
                                LearnRowText(title: location.lesson.title,
                                             summary: location.lesson.summary.map { HomeCopy.plain($0) },
                                             summaryLines: 2)
                                    .frame(maxWidth: .infinity, alignment: .leading)
                                PitArrow(.forward)
                                    .foregroundStyle(LF.Palette.muted)
                                    .padding(.top, 3)
                            }
                            .padding(.vertical, 6)
                            .padding(.horizontal, 4)
                        }
                        .buttonStyle(.row)
                        .accessibilityLabel("Lesson: \(location.lesson.title)")
                        .accessibilityHint(location.lesson.summary ?? "")
                    }
                }
                .padding(.top, 16)
            }
        }
    }

    // MARK: Keep reading

    private func keepReading(_ related: [Article]) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            LearnSectionHeader(title: "Keep reading", lead: "The closest articles to this one, not the newest.")
            PitRows {
                ForEach(related) { article in
                    NavigationLink(value: AppRoute.article(article.slug)) {
                        HStack(alignment: .top, spacing: 16) {
                            LearnRowText(title: article.title, summary: HomeCopy.plain(article.description), summaryLines: 3)
                                .frame(maxWidth: .infinity, alignment: .leading)
                            HStack(spacing: 16) {
                                if !dynamicTypeSize.isAccessibilitySize {
                                    LabelText("\(article.readMins) min read").fixedSize()
                                }
                                PitArrow(.forward)
                                    .foregroundStyle(LF.Palette.muted)
                            }
                            .padding(.top, 3)
                        }
                        .padding(.vertical, 10)
                        .padding(.horizontal, 4)
                    }
                    .buttonStyle(.row)
                    .accessibilityLabel(article.title)
                    .accessibilityValue("\(article.readMins) minute read")
                    .accessibilityHint(article.description)
                }
            }
            .padding(.top, metrics.headingToContent)
        }
    }
}

// MARK: - The margin index

/// "On this page": the article's sections down the edge of the page (`ReadingRail`), as 14pt
/// muted links on a 1pt line, each turning ink under a pointer. Tapping one scrolls there.
struct LearnSheetIndex: View {
    let headings: [LessonMarkdownHeading]
    let jump: (String) -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            LabelText("On this page")
            VStack(alignment: .leading, spacing: 0) {
                ForEach(Array(headings.enumerated()), id: \.element.id) { index, heading in
                    Button {
                        jump(heading.id)
                    } label: {
                        Text(heading.title)
                            .multilineTextAlignment(.leading)
                            .fixedSize(horizontal: false, vertical: true)
                    }
                    .buttonStyle(LearnIndexLinkStyle())
                    .accessibilityLabel("Section \(index + 1): \(heading.title)")
                }
            }
            .overlay(alignment: .leading) { Rule(.vertical) }
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel("On this page")
    }
}

/// A link in the margin index: 14pt muted, ink under a pointer, 44pt tall, indented off the
/// index's line.
private struct LearnIndexLinkStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        LearnIndexLink(configuration: configuration)
    }
}

private struct LearnIndexLink: View {
    let configuration: ButtonStyleConfiguration
    @Environment(\.isFocused) private var isFocused
    @State private var isHovering = false

    var body: some View {
        configuration.label
            .font(LF.Fonts.body(14, relativeTo: .subheadline))
            .lineHeight(.multiple(factor: 1.35))
            .foregroundStyle(isHovering ? LF.Palette.ink : LF.Palette.muted)
            .padding(.leading, 14)
            .padding(.vertical, 6)
            .frame(maxWidth: .infinity, minHeight: LF.Metrics.tap, alignment: .leading)
            .opacity(configuration.isPressed ? 0.7 : 1)
            .overlay {
                if isFocused {
                    RoundedRectangle(cornerRadius: LF.Radius.micro, style: .continuous)
                        .strokeBorder(LF.Palette.goInk, lineWidth: 2)
                }
            }
            .contentShape(Rectangle())
            .onHover { isHovering = $0 }
            #if os(iOS)
            .hoverEffectDisabled()
            #endif
            .focusEffectDisabled()
    }
}

// MARK: - Previews

#Preview("Article, iPhone", traits: .fixedLayout(width: 393, height: 2200)) {
    NavigationStack { ArticleView(slug: PreviewData.article.slug) }
        .appEnvironment(.preview)
}

#Preview("Article, iPhone, dark", traits: .fixedLayout(width: 393, height: 1700)) {
    NavigationStack { ArticleView(slug: PreviewData.articles[1].slug) }
        .appEnvironment(.preview)
        .environment(\.colorScheme, .dark)
}

#Preview("Article, iPad", traits: .fixedLayout(width: 1180, height: 1600)) {
    NavigationStack { ArticleView(slug: PreviewData.article.slug) }
        .appEnvironment(.preview)
}

#Preview("Article, iPad, dark", traits: .fixedLayout(width: 834, height: 1500)) {
    NavigationStack { ArticleView(slug: PreviewData.articles[2].slug) }
        .appEnvironment(.preview)
        .environment(\.colorScheme, .dark)
}

#if DEBUG
#Preview("Article, Duo book", traits: .fixedLayout(width: 867, height: 2000)) {
    NavigationStack { ArticleView(slug: PreviewData.article.slug) }
        .appEnvironment(.preview)
        .previewFold(.previewBook)
}
#endif
