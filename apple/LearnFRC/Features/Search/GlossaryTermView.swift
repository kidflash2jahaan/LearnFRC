import SwiftUI

/// One glossary entry (learnfrc.com/glossary/{slug}): the term and its definition, where you
/// actually meet it, the lessons that use it, and the related terms.
///
/// The shell routes `AppRoute.glossaryTerm(slug)` here. An empty slug is the glossary itself
/// (`AppRoute.glossaryIndex`), shown as `GlossaryView`.
struct GlossaryTermView: View {
    let slug: String

    init(slug: String) {
        self.slug = slug
    }

    var body: some View {
        if slug.isEmpty {
            GlossaryView()
        } else {
            GlossaryEntryPage(slug: slug)
        }
    }
}

private struct GlossaryEntryPage: View {
    let slug: String

    @Environment(AppModel.self) private var app
    @Environment(CatalogStore.self) private var catalog
    @Environment(ReferenceStore.self) private var reference
    @Environment(ProgressStore.self) private var progress
    @Environment(Connectivity.self) private var connectivity
    /// This window's navigation (each iPad or Mac window keeps its own place).
    @Environment(WindowNavigation.self) private var navigation: WindowNavigation?
    /// As the environment brings it; nil on the Mac for a pushed screen (`NavigationTabFallback`).
    @Environment(\.navigationTab) private var tab
    @State private var tabFallback = NavigationTabFallback()
    @Environment(\.openURL) private var openURL
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

    private var term: GlossaryTerm? { reference.term(slug: slug) }

    /// Content width (inside the gutters) for the entry with its related terms beside it: about
    /// a 960pt page (the site's 1024). Decided during layout (`SearchWidthSwitch`), never from a
    /// width stored in state.
    private static let wideContent: CGFloat = 880

    /// `wide` when there's room and the text isn't at an accessibility size, else `narrow`.
    @ViewBuilder
    private func adaptive<Wide: View, Narrow: View>(@ViewBuilder wide: () -> Wide, @ViewBuilder narrow: () -> Narrow) -> some View {
        if dynamicTypeSize.isAccessibilitySize {
            narrow()
        } else {
            SearchWidthSwitch(minWidth: Self.wideContent, wide: wide, narrow: narrow)
        }
    }

    var body: some View {
        FoldReader { geometry, fold in
            let margins = geometry.lfPageMargins
            ScrollView {
                Group {
                    if let term {
                        entry(term, spread: fold.searchSpread(width: geometry.size.width, margins: margins))
                    } else if !reference.isLoaded {
                        loading
                    } else {
                        missing
                    }
                }
                .padding(.top, 8)
                .padding(.bottom, 56)
                // The same page as every other screen (gutters from the leading edge); each block
                // below keeps its own reading width.
                .searchPage(margins: margins)
            }
            // The Mac rebuilds the tab on every switch; the entry comes back where it was left.
            .remembersScroll(.route(.glossaryTerm(slug)))
        }
        .groundBackground()
        .navigationTitle(term?.term ?? "Glossary")
        .toolbarTitleDisplayMode(.inline)
        .toolbar {
            if let term {
                ToolbarItem(placement: .primaryAction) {
                    ShareLink(item: term.webURL, subject: Text(term.term), message: Text(term.definition)) {
                        Label("Share", systemImage: "square.and.arrow.up")
                    }
                }
                .lfAxisBehavior(.verticalPreferred)
            }
        }
        // Handoff: carry on reading this entry on learnfrc.com on another device. Only while
        // it's the screen on show: iPhone and iPad keep hidden tabs and covered screens alive.
        .screenHandoff(.route(.glossaryTerm(slug)), url: term?.webURL, title: term?.term, when: term != nil)
        .closesShareSheetsOnNavigation()
        // The kept scroll position and the Handoff check need the tab, even on the Mac.
        .environment(\.navigationTab, tabFallback.tab(tab, navigation: navigation))
    }

    /// Back to the guides in this page's own window.
    private func browseGuides() {
        (navigation ?? app.activeNavigation).selectedTab = .learn
    }

    // MARK: The entry

    /// - Parameter spread: iPhone Duo held upright (`FoldInfo.searchSpread`): the term and where
    ///   you meet it on the left page, the lessons, the related terms and the way out on the
    ///   right one. On a wide page the related terms are a quiet column beside the entry.
    @ViewBuilder
    private func entry(_ term: GlossaryTerm, spread: FoldInfo?) -> some View {
        let related = GlossaryRules.relatedTerms(for: term, in: reference.glossary)
        if let spread {
            FoldSplitLayout(fold: spread) {
                VStack(alignment: .leading, spacing: 0) {
                    entryMain(term)
                }
                VStack(alignment: .leading, spacing: 0) {
                    lessonsSection(term, firstGap: 0)
                    if !related.isEmpty {
                        relatedSection(related)
                            .padding(.top, 48)
                    }
                    footer(term)
                        .padding(.top, 48)
                }
            }
            .searchSpreadWidth(spread)
        } else {
            adaptive {
                VStack(alignment: .leading, spacing: 0) {
                    HStack(alignment: .top, spacing: 56) {
                        VStack(alignment: .leading, spacing: 0) {
                            entryMain(term)
                            lessonsSection(term, firstGap: 64)
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                        if !related.isEmpty {
                            relatedSection(related)
                                .frame(width: 280, alignment: .leading)
                                .padding(.top, 60)
                        }
                    }
                    footer(term)
                        .padding(.top, 64)
                }
            } narrow: {
                VStack(alignment: .leading, spacing: 0) {
                    entryMain(term)
                    lessonsSection(term, firstGap: 56)
                    if !related.isEmpty {
                        relatedSection(related)
                            .padding(.top, 48)
                    }
                    footer(term)
                        .padding(.top, 48)
                }
            }
        }
    }

    /// The breadcrumb, the term, its chips and definition, the two places to go for more, and
    /// where you actually meet it.
    private func entryMain(_ term: GlossaryTerm) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            breadcrumb(term)
            Text(term.term)
                .lfText(.h1)
                .fixedSize(horizontal: false, vertical: true)
                .padding(.top, 12)
            SearchFlowLayout(spacing: 8, lineSpacing: 8) {
                PitChip(term.category)
                if let abbr = term.abbr, !abbr.isEmpty, abbr != term.term {
                    PitChip(abbr, tone: .line)
                        .accessibilityLabel("Short form \(abbr)")
                }
            }
            .padding(.top, 20)
            GlossaryDefinitionText(text: term.definition.undashed)
                .padding(.top, 24)
            if !term.alsoCalled.isEmpty {
                SearchFlowLayout(spacing: 8, lineSpacing: 8) {
                    LabelText("Also called")
                    ForEach(term.alsoCalled, id: \.self) { name in
                        PitChip(name, tone: .line)
                    }
                }
                .padding(.top, 20)
                .accessibilityElement(children: .ignore)
                .accessibilityLabel("Also called \(term.alsoCalled.joined(separator: ", "))")
            }
            if term.internalLink != nil || term.linkURL != nil {
                ViewThatFits(in: .horizontal) {
                    HStack(spacing: 12) { actions(term) }
                    VStack(alignment: .leading, spacing: 12) { actions(term) }
                }
                .padding(.top, 32)
            }
            if let inMatch = term.inMatch, !inMatch.isEmpty {
                PitWell {
                    VStack(alignment: .leading, spacing: 10) {
                        Text("Where you actually meet \(GlossaryRules.shortName(term))")
                            .lfText(.h4)
                        Text(inMatch.undashed)
                            .lfProse(16, lineHeight: 1.65)
                            .fixedSize(horizontal: false, vertical: true)
                            .textSelection(.enabled)
                    }
                    // The well's own padding plus this: 24 all round, like the site's.
                    .padding(.vertical, 10)
                    .padding(.horizontal, 8)
                }
                .frame(maxWidth: LF.Metrics.measure, alignment: .leading)
                .padding(.top, 48)
            }
        }
    }

    /// "Glossary / Term": back to the glossary, and where this page sits.
    private func breadcrumb(_ term: GlossaryTerm) -> some View {
        HStack(spacing: 8) {
            NavigationLink(value: AppRoute.glossaryIndex) {
                Text("Glossary")
                    .lfText(.small)
                    .frame(minHeight: LF.Metrics.tap)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            Text("/")
                .lfText(.small, color: LF.Palette.lineStrong)
                .accessibilityHidden(true)
            Text(term.term)
                .lfText(.small, color: LF.Palette.ink)
                .lineLimit(1)
                .frame(minHeight: LF.Metrics.tap)
        }
    }

    @ViewBuilder
    private func actions(_ term: GlossaryTerm) -> some View {
        if let internalPath = term.internalLink {
            if let route = catalog.route(forPath: internalPath) {
                NavigationLink(value: route) {
                    readTheGuide
                }
                .buttonStyle(.go)
            } else {
                Button {
                    openURL(AppConfig.webBase.appending(path: internalPath))
                } label: {
                    readTheGuide
                }
                .buttonStyle(.go)
            }
        }
        if let url = term.linkURL {
            Link(destination: url) {
                HStack(spacing: 10) {
                    Text("Official source")
                    PitArrow(.out, size: 18)
                }
            }
            .buttonStyle(.line)
            .accessibilityHint("Opens \(url.host() ?? "the source") in your browser")
        }
    }

    private var readTheGuide: some View {
        HStack(spacing: 10) {
            Text("Read the full guide")
            PitArrow(.forward, size: 18)
        }
    }

    // MARK: Lessons

    @ViewBuilder
    private func lessonsSection(_ term: GlossaryTerm, firstGap: CGFloat) -> some View {
        let shortName = GlossaryRules.shortName(term)
        let lessons = GlossaryRules.lessons(teaching: term, in: catalog.allLessons)
        if !lessons.isEmpty {
            VStack(alignment: .leading, spacing: 0) {
                Text(lessons.count == 1 ? "A lesson that uses \(shortName)" : "\(lessons.count) lessons that use \(shortName)")
                    .lfText(.h3)
                    .fixedSize(horizontal: false, vertical: true)
                Text("Free to read, and none of them need an account.")
                    .lfText(.small)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.top, 8)
                PitRows {
                    ForEach(lessons) { location in
                        let done = progress.isCompleted(location.id)
                        NavigationLink(value: AppRoute.lesson(location.id)) {
                            GlossaryLessonRow(location: location, isCompleted: done)
                        }
                        .buttonStyle(.row)
                        .accessibilityLabel(lessonLabel(location, done: done))
                    }
                }
                .padding(.top, 20)
            }
            .padding(.top, firstGap)
        }
    }

    private func lessonLabel(_ location: LessonLocation, done: Bool) -> String {
        var parts = ["Lesson: \(location.lesson.title.undashed)", "\(location.department.name.undashed), \(location.module.title.undashed)", "\(location.lesson.estimatedMinutes) minutes"]
        if done { parts.append("completed") }
        if let summary = location.lesson.summary { parts.append(summary.undashed) }
        return parts.joined(separator: ". ")
    }

    // MARK: Related terms

    /// The site's aside: a label and a row per neighbouring term.
    private func relatedSection(_ related: [GlossaryTerm]) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("Related terms")
                .lfText(.label)
                .accessibilityAddTraits(.isHeader)
            PitRows {
                ForEach(related) { neighbour in
                    NavigationLink(value: AppRoute.glossaryTerm(neighbour.slug)) {
                        GlossaryTermRow(term: neighbour.term, category: neighbour.category, compact: true)
                    }
                    .buttonStyle(.row)
                    .accessibilityLabel("\(neighbour.displayTitle). \(neighbour.category). \(neighbour.definition.undashed)")
                    .accessibilityHint("Opens the entry")
                }
            }
        }
    }

    // MARK: Footer

    private func footer(_ term: GlossaryTerm) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Rule()
            let note = Text("\(term.term) is one of \(reference.glossary.count.formatted()) terms in the glossary. The lessons are where these words get used in order, instead of one at a time.")
                .lfText(.small)
                .frame(maxWidth: 420, alignment: .leading)
                .fixedSize(horizontal: false, vertical: true)
            let links = Group {
                NavigationLink(value: AppRoute.glossaryIndex) {
                    Text("Back to the glossary")
                }
                .buttonStyle(PitTextLinkStyle(arrow: nil))
                Button("Browse the lessons", action: browseGuides)
                    .buttonStyle(.textLink)
            }
            adaptive {
                HStack(alignment: .center, spacing: 32) {
                    note
                    Spacer(minLength: 0)
                    links
                }
            } narrow: {
                VStack(alignment: .leading, spacing: 8) {
                    note
                    ViewThatFits(in: .horizontal) {
                        HStack(spacing: 24) { links }
                        VStack(alignment: .leading, spacing: 0) { links }
                    }
                }
            }
            .padding(.top, 24)
        }
    }

    // MARK: States

    private var loading: some View {
        VStack(alignment: .leading, spacing: 14) {
            SkeletonBlock(height: 14, width: 160)
            SkeletonBlock(height: 36, width: 260)
            SkeletonBlock(height: 18)
            SkeletonBlock(height: 18, width: 300)
            if !connectivity.isOnline {
                FieldHint("The glossary hasn\u{2019}t downloaded yet. It needs a connection once.")
                    .padding(.top, 6)
            }
        }
        .frame(maxWidth: LF.Metrics.measure, alignment: .leading)
        .accessibilityElement(children: .combine)
        .accessibilityLabel(connectivity.isOnline ? "Loading the glossary" : "The glossary hasn\u{2019}t downloaded yet. It needs a connection once.")
    }

    private var missing: some View {
        PitEmptyState(
            title: "Term not found",
            message: "There\u{2019}s no glossary entry at \u{201C}\(slug)\u{201D}. It may have been renamed on the site. The glossary has every current term."
        ) {
            NavigationLink(value: AppRoute.glossaryIndex) {
                Text("Open the glossary")
            }
        }
        .frame(maxWidth: 560, alignment: .leading)
    }
}

/// The definition, at 19 on a compact column and 22 on a regular one (the site's clamp), line
/// height 1.55, to the measure. Reads the column it sits in, not the window.
private struct GlossaryDefinitionText: View {
    let text: String

    @Environment(\.pitRegular) private var regular

    var body: some View {
        Text(text)
            .lfProse(regular ? 22 : 19, lineHeight: 1.55)
            .frame(maxWidth: LF.Metrics.measure, alignment: .leading)
            .fixedSize(horizontal: false, vertical: true)
            .textSelection(.enabled)
    }
}

/// A lesson on a term page: an LED (lit once it's done, with the word), where it sits, the
/// title (underlined under a pointer), its summary, and the minutes and an arrow at the end.
private struct GlossaryLessonRow: View {
    let location: LessonLocation
    let isCompleted: Bool

    @Environment(\.pitHovered) private var hovered

    var body: some View {
        HStack(alignment: .top, spacing: 14) {
            LED(isCompleted)
                .padding(.top, 4)
            VStack(alignment: .leading, spacing: 4) {
                LabelText("\(location.department.name.undashed), \(location.module.title.undashed)")
                    .fixedSize(horizontal: false, vertical: true)
                Text(location.lesson.title.undashed)
                    .underline(hovered, color: LF.Palette.ink)
                    .font(LF.Fonts.body(17, weight: .medium, relativeTo: .body))
                    .foregroundStyle(LF.Palette.ink)
                    .fixedSize(horizontal: false, vertical: true)
                if let summary = location.lesson.summary {
                    Text(summary.undashed)
                        .font(LF.Fonts.body(15, relativeTo: .subheadline))
                        .lineHeight(.multiple(factor: 1.5))
                        .foregroundStyle(LF.Palette.muted)
                        .frame(maxWidth: LF.Metrics.measure, alignment: .leading)
                        .fixedSize(horizontal: false, vertical: true)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            VStack(alignment: .trailing, spacing: 4) {
                HStack(spacing: 6) {
                    if location.lesson.youtubeID != nil {
                        Image(systemName: "play.rectangle")
                            .font(.system(size: 12, weight: .medium))
                            .foregroundStyle(LF.Palette.muted)
                            .accessibilityHidden(true)
                    }
                    LabelText("\(location.lesson.estimatedMinutes) min")
                }
                if isCompleted {
                    LabelText("Done")
                }
            }
            .fixedSize()
            PitArrow(.forward, size: 16)
                .foregroundStyle(hovered ? LF.Palette.ink : LF.Palette.muted)
                .padding(.top, 2)
        }
        .padding(.vertical, 6)
    }
}

// MARK: - Previews

#Preview("Entry, iPhone", traits: .fixedLayout(width: 393, height: 1500)) {
    NavigationStack {
        GlossaryTermView(slug: "pid-controller")
    }
    .appEnvironment(.preview)
}

#Preview("Entry, iPhone, dark", traits: .fixedLayout(width: 393, height: 1500)) {
    NavigationStack {
        GlossaryTermView(slug: "command-based-programming")
    }
    .appEnvironment(.preview)
    .environment(\.colorScheme, .dark)
}

#Preview("Entry, iPad", traits: .fixedLayout(width: 1180, height: 1300)) {
    NavigationStack {
        GlossaryTermView(slug: "swerve-drive")
    }
    .appEnvironment(.preview)
}

#Preview("Entry, iPad, dark", traits: .fixedLayout(width: 834, height: 1300)) {
    NavigationStack {
        GlossaryTermView(slug: "roborio")
    }
    .appEnvironment(.preview)
    .environment(\.colorScheme, .dark)
}

#Preview("Missing entry", traits: .fixedLayout(width: 393, height: 600)) {
    NavigationStack {
        GlossaryTermView(slug: "flux-capacitor")
    }
    .appEnvironment(.preview)
}

#Preview("Entry, iPhone, AX3", traits: .fixedLayout(width: 393, height: 1800)) {
    NavigationStack {
        GlossaryTermView(slug: "pid-controller")
    }
    .appEnvironment(.preview)
    .dynamicTypeSize(.accessibility3)
}
