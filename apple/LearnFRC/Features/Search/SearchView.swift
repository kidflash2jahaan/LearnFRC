import Combine
import SwiftUI

/// Search: every department, module, lesson (title, summary and full text), article and
/// glossary term, searched on this device as you type. Works offline once the catalog is
/// cached.
///
/// Put it inside a `NavigationStack` that registers `AppRoute` destinations. It brings its
/// own `.searchable` field, so it works as the iOS 26 search tab
/// (`Tab(role: .search) { NavigationStack { SearchView() } }`), as an iPad or Mac sidebar
/// destination (the field sits in the toolbar), or pushed. To open it from a menu command,
/// shortcut, link or App Intent, call `AppModel.requestSearch(_:)`: the request waits in the
/// window's `WindowNavigation` and this screen fills in the words and focuses the field.
///
/// On iPhone Duo's open screen held upright it's a spread: the results on the left page and
/// the one picked, laid out in full, on the right page (`SearchPreviewCard`), each page
/// scrolling on its own. A result on the left shows on the right; the card's button opens it.
/// With nothing to show, the right page has the term of the day. Next to the vertical bar the
/// field sits in a drawer that's always out (`searchFieldInView`).
struct SearchView: View {
    private let initialQuery: String?

    @Environment(CatalogStore.self) private var catalog
    @Environment(ReferenceStore.self) private var reference
    @Environment(ProgressStore.self) private var progress
    @Environment(Connectivity.self) private var connectivity
    @Environment(AppModel.self) private var app
    @Environment(AccountStore.self) private var account
    @Environment(WindowNavigation.self) private var navigation: WindowNavigation?
    /// The tab whose stack this screen sits in (Search's own), as the environment brings it;
    /// use `screenTab` (`NavigationTabFallback`).
    @Environment(\.navigationTab) private var tab
    @State private var tabFallback = NavigationTabFallback()
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

    @State private var model = SearchModel()
    @State private var didRestore = false
    /// The result shown on the right page of a spread (`SearchHit.id`). When it isn't among
    /// the results showing, the first one is.
    @State private var previewID: String?
    /// The last search worth coming back to after a relaunch: one submitted, picked from the
    /// page, asked for by a link, or left with results showing. Never every keystroke, so
    /// text that landed in the field by mistake isn't written to disk. The words being typed
    /// live in the window's `memory` instead, for the Mac's rebuilt tab stack.
    @SceneStorage("search.query") private var storedQuery = ""
    @AppStorage(SearchRecents.storageKey) private var recentsStorage = "[]"
    @FocusState private var fieldFocused: Bool

    /// - Parameter query: open with this text in the field (App Shortcuts, previews).
    init(query: String? = nil) {
        self.initialQuery = query
    }

    private var indexStore: SearchIndexStore { .shared }
    private var signature: SearchCorpus.Signature { SearchCorpus.Signature(catalog: catalog, reference: reference) }
    private var recents: [String] { SearchRecents.decode(recentsStorage) }
    /// Content width (inside the gutters) for the two-column layouts: an 880pt page. Width
    /// rules are decided during layout (`SearchWidthSwitch`, `SearchAdaptiveGrid`,
    /// `searchPage()`), never from a width stored in state, which can feed back into layout.
    private static let wideContent: CGFloat = 810
    private var allowsWide: Bool { !dynamicTypeSize.isAccessibilitySize }
    private var results: SearchResults { model.results }

    var body: some View {
        FoldReader { proxy, fold in
            let margins = proxy.lfPageMargins
            if let band = Self.spreadBand(fold, width: proxy.size.width, margins: margins) {
                spread(band: band, margins: margins)
            } else {
                pageScroll {
                    Group {
                        if model.hasQuery {
                            resultsPage(previewing: false)
                        } else {
                            idlePage
                        }
                    }
                    .padding(.top, 8)
                    .padding(.bottom, 56)
                    .searchPage(margins: margins)
                }
            }
        }
        .scrollDismissesKeyboard(.immediately)
        .groundBackground()
        .navigationTitle("Search")
        .toolbarTitleDisplayMode(.inline)
        .searchFieldInView(text: $model.query, prompt: Text("Lessons, articles, terms"))
        .searchFocused($fieldFocused)
        .onSubmit(of: .search, submit)
        .onChange(of: model.query) { _, newValue in
            model.queryChanged()
            navigation?.memory.set(newValue, for: Self.memoryKey)
            if newValue.isEmpty, !storedQuery.isEmpty { storedQuery = "" }
        }
        .task(id: signature) {
            await indexStore.prepare(catalog: catalog, reference: reference)
            model.use(indexStore.index)
        }
        .onChange(of: indexStore.index.map(ObjectIdentifier.init)) { _, _ in
            model.use(indexStore.index)
        }
        .onAppear(perform: restore)
        .onDisappear(perform: rememberQuery)
        .onChange(of: navigation?.searchRequest?.id, initial: true) {
            takeSearchRequest()
        }
        // A request that came in behind the username gate is taken once the gate is done.
        .onChange(of: account.needsUsernameSetup) { _, needsSetup in
            if !needsSetup { takeSearchRequest() }
        }
        // The kept scroll position needs the tab, even where the environment didn't bring it.
        .environment(\.navigationTab, screenTab)
    }

    private var screenTab: AppTab? { tabFallback.tab(tab, navigation: navigation) }

    // MARK: - The page and the spread

    /// The scrolling page (the left page on a spread): it comes back where it was left, and
    /// goes to the top when the scope changes.
    private func pageScroll<Content: View>(@ViewBuilder content: () -> Content) -> some View {
        let page = content()
        return ScrollViewReader { proxy in
            ScrollView {
                page
                    .id("search-top")
            }
            // The Mac rebuilds the tab on every switch: the page comes back where it was left,
            // with the same words and scope (restored from `memory` when it appears).
            .remembersScroll(.root)
            .onChange(of: model.scope) { _, scope in
                proxy.scrollTo("search-top", anchor: .top)
                navigation?.memory.set(scope, for: Self.scopeMemoryKey)
            }
        }
    }

    /// The fold's band when it splits the page into two pages wide enough to read, in the
    /// page's coordinates (a crease top to bottom, iPhone Duo held upright); nil elsewhere.
    private static func spreadBand(_ fold: FoldInfo, width: CGFloat, margins: LF.PageMargins) -> CGRect? {
        guard width <= LF.Metrics.maxContentWidth,
              fold.columns(from: margins.leading, to: width - margins.trailing) != nil else { return nil }
        return fold.band
    }

    /// Two pages, each scrolling on its own: the list on the left, the pick on the right.
    private func spread(band: CGRect, margins: LF.PageMargins) -> some View {
        HStack(spacing: 0) {
            pageScroll {
                Group {
                    if model.hasQuery {
                        resultsPage(previewing: true)
                    } else {
                        idleLeftPage
                    }
                }
                .padding(.top, 8)
                .padding(.bottom, 56)
                .padding(.leading, margins.leading)
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .frame(width: band.minX)
            // Each page is about a phone wide: compact type on both.
            .pitWidth(band.minX - margins.leading)

            Color.clear
                .frame(width: band.width)
                .accessibilityHidden(true)

            rightPage
                .frame(maxWidth: .infinity)
                .padding(.trailing, margins.trailing)
                .pitWidth(band.minX - margins.leading)
        }
    }

    /// The right page: the result picked on the left, or the term of the day.
    private var rightPage: some View {
        let hit = model.hasQuery && indexStore.index != nil ? previewHit : nil
        return ZStack(alignment: .top) {
            ScrollView {
                Group {
                    if let hit {
                        SearchPreviewCard(hit: hit, isCompleted: isCompleted(hit))
                    } else {
                        termOfTheDayBlock
                    }
                }
                .padding(.top, 8)
                .padding(.bottom, 56)
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            // Each pick opens at its top, and the change is a fade (not motion, so it stays
            // under Reduce Motion).
            .id(hit?.id ?? "term-of-the-day")
            .transition(.opacity)
        }
        .animation(LF.Motion.hoverIn, value: hit?.id)
        .accessibilityElement(children: .contain)
        .accessibilityLabel(hit == nil ? "Term of the day" : "Preview")
    }

    /// The hits the left page lists, in its order.
    private var listedHits: [SearchHit] {
        guard model.scope == .all else { return results.hits(in: model.scope) }
        let hits = otherHits
        return (results.topHit.map { [$0] } ?? []) + Array(hits.glossary.prefix(3)) + Array(hits.guides.prefix(6)) + Array(hits.articles.prefix(4))
    }

    /// The result on the right page: the one picked, while it's still listed, else the first.
    private var previewHit: SearchHit? {
        let hits = listedHits
        if let previewID, let picked = hits.first(where: { $0.id == previewID }) { return picked }
        return hits.first
    }

    /// Where the words being typed wait in the window's `memory`.
    private static let memoryKey = "search.query"
    /// Where the scope (all, guides, articles, glossary) waits in the window's `memory`.
    private static let scopeMemoryKey = "search.scope"

    // MARK: - Actions

    private func restore() {
        if !didRestore {
            didRestore = true
            if let initialQuery {
                model.query = initialQuery
            } else if model.query.isEmpty {
                let typed = navigation?.memory.value(String.self, for: Self.memoryKey) ?? ""
                model.query = typed.isEmpty ? storedQuery : typed
                if let scope = navigation?.memory.value(SearchScope.self, for: Self.scopeMemoryKey) {
                    model.scope = scope
                }
            }
        }
        takeSearchRequest()
    }

    /// ⌘K, `learnfrc://search?q=`, the Search App Shortcut or Spotlight asked for search:
    /// fill in the words (if any) and focus the field. Not while the username gate covers the
    /// app: the field isn't on screen, so what someone typed into the gate would land here.
    /// The request waits in `WindowNavigation` until the gate is done.
    private func takeSearchRequest() {
        guard !account.needsUsernameSetup, let request = navigation?.takeSearchRequest() else { return }
        didRestore = true
        if !request.query.isEmpty {
            model.query = request.query
            keep(request.query)
        }
        fieldFocused = true
        // The field may not accept focus on the frame the screen appears; ask once more.
        Task { @MainActor in
            try? await Task.sleep(for: .milliseconds(350))
            if !fieldFocused { fieldFocused = true }
        }
    }

    private func submit() {
        keep(model.query)
        remember(model.trimmedQuery)
        #if os(macOS)
        // Return opens the best result, like the site's palette.
        if model.isCurrent, let first = results.topHit ?? results.hits(in: model.scope).first {
            // Onto Search's own stack in this window, not whichever tab is selected.
            if let navigation {
                navigation.push(first.document.route, in: screenTab)
            } else {
                app.push(first.document.route)
            }
        }
        #endif
    }

    private func rememberQuery() {
        guard model.isCurrent, !results.isEmpty else { return }
        keep(model.query)
        remember(model.trimmedQuery)
    }

    /// Saves the search for the next launch (`storedQuery`).
    private func keep(_ query: String) {
        if storedQuery != query { storedQuery = query }
    }

    private func remember(_ query: String) {
        recentsStorage = SearchRecents.encode(SearchRecents.adding(query, to: recents))
    }

    private func use(_ query: String) {
        model.query = query
        keep(query)
        Haptics.select()
    }

    /// The guides, in this window's own tab bar or sidebar.
    private func browseGuides() {
        (navigation ?? app.activeNavigation).selectedTab = .learn
    }

    // MARK: - Idle page

    /// No masthead: the nav bar says Search, and the page starts with what you can do.
    private var idlePage: some View {
        VStack(alignment: .leading, spacing: 40) {
            catalogStatus
            if allowsWide {
                SearchWidthSwitch(minWidth: Self.wideContent) {
                    HStack(alignment: .top, spacing: 48) {
                        VStack(alignment: .leading, spacing: 40) {
                            recentsOrSuggestions
                            browse
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                        // About a third of the page, as before: 300 to 420 points.
                        termOfTheDayBlock
                            .frame(minWidth: 300, idealWidth: 380, maxWidth: 420)
                    }
                } narrow: {
                    idleColumn
                }
            } else {
                idleColumn
            }
        }
    }

    private var idleColumn: some View {
        VStack(alignment: .leading, spacing: 40) {
            recentsOrSuggestions
            termOfTheDayBlock
            browse
        }
    }

    /// The idle page's left page on a spread: the term of the day has the right page.
    private var idleLeftPage: some View {
        VStack(alignment: .leading, spacing: 40) {
            catalogStatus
            recentsOrSuggestions
            browse
        }
    }

    /// Says so plainly when there's nothing to search yet, or only part of it. Nothing at all
    /// once everything is in.
    @ViewBuilder
    private var catalogStatus: some View {
        if !catalog.isLoaded {
            if connectivity.isOnline {
                loadingRows(3)
            } else {
                PitNotice(
                    kind: .offline,
                    title: "You\u{2019}re offline",
                    message: "Nothing has downloaded yet. Connect once and every lesson, article and glossary term stays searchable here, with or without a connection."
                )
                .frame(maxWidth: 580, alignment: .leading)
            }
        } else if !catalog.lessonBodiesLoaded {
            FieldHint("Lesson text is still downloading. Until it\u{2019}s done, search reads lesson titles and summaries.")
        }
    }

    /// "Loading search…" over skeletons shaped like result rows.
    private func loadingRows(_ count: Int) -> some View {
        VStack(alignment: .leading, spacing: 14) {
            LabelText("Loading search\u{2026}")
            ForEach(0..<count, id: \.self) { row in
                VStack(alignment: .leading, spacing: 8) {
                    SkeletonBlock(height: 18, width: row.isMultiple(of: 2) ? 280 : 220)
                    SkeletonBlock(height: 13, width: 180)
                }
                .padding(.vertical, 6)
            }
        }
        .frame(maxWidth: 720, alignment: .leading)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Loading search")
    }

    @ViewBuilder
    private var recentsOrSuggestions: some View {
        if !recents.isEmpty {
            recentSearches
        } else if let suggestions = indexStore.index?.suggestions, !suggestions.isEmpty {
            suggestionChips(suggestions)
        }
    }

    private var recentSearches: some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(alignment: .firstTextBaseline) {
                Text("Recent searches")
                    .lfText(.h4)
                Spacer(minLength: 12)
                Button("Clear") {
                    recentsStorage = SearchRecents.encode([])
                }
                .buttonStyle(PitTextLinkStyle(tone: .muted, arrow: nil))
                .accessibilityLabel("Clear recent searches")
            }
            .padding(.bottom, 6)
            SearchList(items: recents.map(SearchRecentItem.init)) { item in
                HStack(spacing: 4) {
                    Button {
                        use(item.text)
                    } label: {
                        HStack(spacing: 12) {
                            Image(systemName: "clock.arrow.circlepath")
                                .font(.system(size: 15, weight: .medium))
                                .foregroundStyle(LF.Palette.muted)
                                .accessibilityHidden(true)
                            Text(item.text)
                                .font(LF.Fonts.body(16, weight: .medium, relativeTo: .callout))
                                .foregroundStyle(LF.Palette.ink)
                                .lineLimit(1)
                            Spacer(minLength: 8)
                        }
                        .padding(.horizontal, 12)
                        .frame(minHeight: 52)
                    }
                    .buttonStyle(.searchRow)
                    .accessibilityLabel("Search again for \(item.text)")

                    Button {
                        recentsStorage = SearchRecents.encode(SearchRecents.removing(item.text, from: recents))
                    } label: {
                        Image(systemName: "xmark")
                            .foregroundStyle(LF.Palette.muted)
                    }
                    .buttonStyle(.iconGhost)
                    .accessibilityLabel("Remove \(item.text) from recent searches")
                }
            }
            FieldHint("Kept on this device only.")
                .padding(.top, 10)
        }
    }

    private func suggestionChips(_ suggestions: [String]) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Try one of these")
                .lfText(.h4)
            SearchFlowLayout(spacing: 8, lineSpacing: 8) {
                ForEach(suggestions, id: \.self) { suggestion in
                    Button(suggestion) {
                        use(suggestion)
                    }
                    .buttonStyle(.actionChip)
                    .accessibilityLabel("Search for \(suggestion)")
                }
            }
        }
    }

    /// One glossary term a day, the same for everyone on a given date.
    private var termOfTheDay: GlossaryTerm? {
        let pool = reference.glossary.filter { $0.inMatch != nil }.sorted { $0.slug < $1.slug }
        let candidates = pool.isEmpty ? reference.glossary.sorted { $0.slug < $1.slug } : pool
        guard !candidates.isEmpty else { return nil }
        let day = Calendar.current.ordinality(of: .day, in: .era, for: .now) ?? 0
        return candidates[day % candidates.count]
    }

    @ViewBuilder
    private var termOfTheDayBlock: some View {
        if let term = termOfTheDay {
            VStack(alignment: .leading, spacing: 12) {
                Text("Term of the day")
                    .lfText(.h4)
                PitCard {
                    VStack(alignment: .leading, spacing: 0) {
                        HStack(alignment: .firstTextBaseline, spacing: 10) {
                            Text(term.term)
                                .lfText(.h3)
                                .fixedSize(horizontal: false, vertical: true)
                            if let abbr = term.abbr, !abbr.isEmpty, abbr != term.term {
                                PitChip(abbr, tone: .line)
                                    .fixedSize()
                                    .accessibilityLabel("Short form \(abbr)")
                            }
                        }
                        Text(term.definition.undashed)
                            .lfProse(17, lineHeight: 1.55)
                            .fixedSize(horizontal: false, vertical: true)
                            .padding(.top, 10)
                        NavigationLink(value: AppRoute.glossaryTerm(term.slug)) {
                            Text("Open the term")
                        }
                        .buttonStyle(.textLinkGo)
                        .accessibilityLabel("Open the term: \(term.term)")
                        .padding(.top, 8)
                    }
                }
            }
        }
    }

    private var browse: some View {
        VStack(alignment: .leading, spacing: 32) {
            VStack(alignment: .leading, spacing: 6) {
                Text("Browse")
                    .lfText(.h4)
                PitRows {
                    ForEach(browseItems) { item in
                        browseRow(item)
                    }
                }
            }
            if !reference.paths.isEmpty {
                VStack(alignment: .leading, spacing: 6) {
                    Text("Paths")
                        .lfText(.h4)
                    Text("One department at a time, in an order that builds.")
                        .lfText(.small)
                        .fixedSize(horizontal: false, vertical: true)
                        .padding(.bottom, 4)
                    SearchList(items: reference.paths) { path in
                        NavigationLink(value: AppRoute.path(path.slug)) {
                            SearchResultRow(
                                title: AttributedString(path.title.undashed),
                                meta: path.steps.count == 1 ? "1 step" : "\(path.steps.count) steps",
                                snippet: AttributedString(path.description.undashed)
                            )
                        }
                        .buttonStyle(.searchRow)
                    }
                }
            }
        }
    }

    /// A row in Browse: the place's name and what's there, an arrow at the end.
    @ViewBuilder
    private func browseRow(_ item: SearchBrowseItem) -> some View {
        let label = HStack(alignment: .center, spacing: 12) {
            VStack(alignment: .leading, spacing: 2) {
                Text(item.title)
                    .font(LF.Fonts.body(16, weight: .medium, relativeTo: .callout))
                    .foregroundStyle(LF.Palette.ink)
                Text(item.blurb)
                    .lfText(.small)
                    .fixedSize(horizontal: false, vertical: true)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            PitArrow(.forward, size: 16)
                .foregroundStyle(LF.Palette.muted)
        }
        switch item.target {
        case .route(let route):
            NavigationLink(value: route) { label }
                .buttonStyle(.row)
                .accessibilityLabel("\(item.title). \(item.blurb)")
        case .guides:
            Button(action: browseGuides) { label }
                .buttonStyle(.row)
                .accessibilityLabel("\(item.title). \(item.blurb)")
        }
    }

    private var browseItems: [SearchBrowseItem] {
        let terms = reference.glossary.count
        let videos = catalog.videoLessons.count
        var items: [SearchBrowseItem] = []
        if terms > 0 {
            items.append(SearchBrowseItem(
                id: "glossary", target: .route(.glossaryIndex), title: "Glossary",
                blurb: "\(terms.formatted()) terms, every acronym you\u{2019}ll hear in the pit."
            ))
        }
        items.append(SearchBrowseItem(
            id: "guides", target: .guides, title: "Guides",
            blurb: "Every department, module and lesson."
        ))
        items.append(SearchBrowseItem(
            id: "tools", target: .route(.tools), title: "Tools",
            blurb: "Calculators for robot math."
        ))
        if videos > 0 {
            items.append(SearchBrowseItem(
                id: "videos", target: .route(.videos), title: "Videos",
                blurb: "\(videos.formatted()) lesson videos, department by department, in course order."
            ))
        }
        return items
    }

    // MARK: - Results page

    /// - Parameter previewing: the left page of a spread, where a result shows on the right
    ///   page instead of opening, and every result is a row.
    private func resultsPage(previewing: Bool) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            resultsHeader
            if indexStore.index == nil {
                notReady
                    .padding(.top, 28)
            } else if results.isEmpty, model.isCurrent {
                noMatch
                    .padding(.top, 28)
            } else if previewing {
                previewList
                    .padding(.top, 28)
            } else if model.scope == .all {
                allResults
                    .padding(.top, 28)
            } else {
                scopedResults(model.scope)
                    .padding(.top, 28)
            }
        }
    }

    // MARK: The spread's list

    /// Every result as a row, in groups like the single page. A row shows its result on the
    /// right page; the one showing is filled and selected.
    @ViewBuilder
    private var previewList: some View {
        let shown = previewHit?.id
        if model.scope == .all {
            let hits = otherHits
            VStack(alignment: .leading, spacing: 32) {
                if let top = results.topHit {
                    SearchList(items: [top]) { hit in previewRow(hit, shown: shown, top: true) }
                }
                previewSection(.glossary, hits: hits.glossary, limit: 3, shown: shown)
                previewSection(.guides, hits: hits.guides, limit: 6, shown: shown)
                previewSection(.articles, hits: hits.articles, limit: 4, shown: shown)
            }
        } else {
            let hits = results.hits(in: model.scope)
            if hits.isEmpty {
                scopedResults(model.scope)
            } else {
                VStack(alignment: .leading, spacing: 0) {
                    SearchList(items: hits) { hit in previewRow(hit, shown: shown, top: false) }
                    if results.count(model.scope) > hits.count {
                        FieldHint("Showing the best \(hits.count) of \(results.count(model.scope)). Add a word to narrow it down.")
                            .padding(.top, 14)
                    }
                }
            }
        }
    }

    @ViewBuilder
    private func previewSection(_ scope: SearchScope, hits: [SearchHit], limit: Int, shown: String?) -> some View {
        if !hits.isEmpty {
            VStack(alignment: .leading, spacing: 0) {
                SearchSectionHeader(title: scope.label, count: results.count(scope))
                SearchList(items: Array(hits.prefix(limit))) { hit in previewRow(hit, shown: shown, top: false) }
                let topHere = results.topHit.map { $0.document.kind.scope == scope } ?? false
                seeAll(scope, shown: min(limit, hits.count) + (topHere ? 1 : 0))
            }
        }
    }

    private func previewRow(_ hit: SearchHit, shown: String?, top: Bool) -> some View {
        let document = hit.document
        let completed = isCompleted(hit)
        let isShown = hit.id == shown
        return Button {
            previewID = hit.id
            Haptics.select()
        } label: {
            resultRow(
                hit,
                completed: completed,
                meta: top ? "Top hit, \(document.kind.metaLabel.lowercased())" : document.kind.metaLabel,
                snippet: hit.snippet ?? (document.kind == .glossary ? SearchHighlight(text: document.detail, ranges: []) : nil)
            )
        }
        .buttonStyle(.searchRow(selected: isShown))
        .accessibilityLabel(SearchAccessibility.label(for: hit, isCompleted: completed, prefix: top ? "Top hit" : nil))
        .accessibilityHint("Shows it on the right page")
        .accessibilityAddTraits(isShown ? .isSelected : [])
    }

    private var resultsHeader: some View {
        VStack(alignment: .leading, spacing: 14) {
            PitSegmented(
                selection: $model.scope,
                options: SearchScope.controlOrder.map { (value: $0, title: $0.label) },
                mode: .radio,
                label: "Show results from"
            )
            // One run of text, so at the largest sizes it wraps between words ("results"
            // stays whole) and the query is never cut short.
            Text("\(resultCount) \(resultWords) \(resultQuery)")
                .fixedSize(horizontal: false, vertical: true)
                .accessibilityAddTraits(.updatesFrequently)
            if let index = indexStore.index, !index.includesLessonBodies {
                FieldHint("Lesson text is still downloading, so lessons match on titles and summaries for now.")
            }
        }
    }

    private var resultCount: Text {
        Text(results.total.formatted())
            .font(LF.Fonts.display(20, relativeTo: .title3))
            .monospacedDigit()
            .foregroundStyle(LF.Palette.ink)
    }

    private var resultWords: Text {
        Text(results.total == 1 ? "result for" : "results for")
            .font(LF.Fonts.body(16, relativeTo: .callout))
            .foregroundStyle(LF.Palette.muted)
    }

    private var resultQuery: Text {
        Text("\u{201C}\(model.trimmedQuery)\u{201D}")
            .font(LF.Fonts.body(16, weight: .semibold, relativeTo: .callout))
            .foregroundStyle(LF.Palette.ink)
    }

    @ViewBuilder
    private var notReady: some View {
        if !catalog.isLoaded, !connectivity.isOnline {
            PitNotice(
                kind: .offline,
                title: "You\u{2019}re offline",
                message: "There\u{2019}s nothing on this device to search yet. Connect once and search works from then on, offline too."
            )
            .frame(maxWidth: 620, alignment: .leading)
        } else {
            loadingRows(4)
        }
    }

    @ViewBuilder
    private var noMatch: some View {
        let title = "No match for \u{201C}\(model.trimmedQuery)\u{201D}"
        let message = "Check the spelling, try fewer words, or try the full name instead of the acronym."
        Group {
            if reference.glossary.isEmpty {
                PitEmptyState(title: title, message: message)
            } else {
                PitEmptyState(title: title, message: message) {
                    NavigationLink(value: AppRoute.glossaryIndex) {
                        Text("Browse the glossary")
                    }
                }
            }
        }
        .frame(maxWidth: 620, alignment: .leading)
    }

    // MARK: All

    private var otherHits: (glossary: [SearchHit], guides: [SearchHit], articles: [SearchHit]) {
        let topID = results.topHit?.id
        return (
            results.glossary.filter { $0.id != topID },
            results.guides.filter { $0.id != topID },
            results.articles.filter { $0.id != topID }
        )
    }

    @ViewBuilder
    private var allResults: some View {
        let hits = otherHits
        if allowsWide {
            SearchWidthSwitch(minWidth: Self.wideContent) {
                HStack(alignment: .top, spacing: 48) {
                    VStack(alignment: .leading, spacing: 40) {
                        topHitCard
                        section(.guides, hits.guides, limit: 8)
                        section(.articles, hits.articles, limit: 5)
                    }
                    .frame(maxWidth: 820, alignment: .leading)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    if !hits.glossary.isEmpty {
                        section(.glossary, hits.glossary, limit: 4)
                            .frame(width: 340)
                    }
                }
            } narrow: {
                allResultsColumn(hits)
            }
        } else {
            allResultsColumn(hits)
        }
    }

    private func allResultsColumn(_ hits: (glossary: [SearchHit], guides: [SearchHit], articles: [SearchHit])) -> some View {
        VStack(alignment: .leading, spacing: 40) {
            topHitCard
            section(.glossary, hits.glossary, limit: 3)
            section(.guides, hits.guides, limit: 6)
            section(.articles, hits.articles, limit: 4)
        }
    }

    @ViewBuilder
    private var topHitCard: some View {
        if let top = results.topHit {
            NavigationLink(value: top.document.route) {
                SearchTopHitCard(hit: top, isCompleted: isCompleted(top))
            }
            .buttonStyle(.tile)
            .accessibilityLabel(SearchAccessibility.label(for: top, isCompleted: isCompleted(top), prefix: "Top hit"))
            .frame(maxWidth: 720, alignment: .leading)
        }
    }

    /// One group of results: an h4 with its count, palette rows, and "See all" when there's more.
    @ViewBuilder
    private func section(_ scope: SearchScope, _ hits: [SearchHit], limit: Int) -> some View {
        if !hits.isEmpty {
            VStack(alignment: .leading, spacing: 0) {
                SearchSectionHeader(title: scope.label, count: results.count(scope))
                SearchList(items: Array(hits.prefix(limit))) { hit in row(hit) }
                let topHere = results.topHit.map { $0.document.kind.scope == scope } ?? false
                seeAll(scope, shown: min(limit, hits.count) + (topHere ? 1 : 0))
            }
        }
    }

    @ViewBuilder
    private func seeAll(_ scope: SearchScope, shown: Int) -> some View {
        let total = results.count(scope)
        if total > shown {
            Button("See all \(total) \(scope == .glossary ? "terms" : scope.title)") {
                model.scope = scope
            }
            .buttonStyle(.textLink)
            .padding(.top, 8)
        }
    }

    // MARK: One scope

    @ViewBuilder
    private func scopedResults(_ scope: SearchScope) -> some View {
        let hits = results.hits(in: scope)
        if hits.isEmpty {
            PitEmptyState(
                title: "Nothing in \(scope.title)",
                message: "No \(scope.title) match \u{201C}\(model.trimmedQuery)\u{201D}, but \(results.total == 1 ? "1 result does" : "\(results.total) results do") elsewhere."
            ) {
                Button("Show all \(results.total)") { model.scope = .all }
            }
            .frame(maxWidth: 620, alignment: .leading)
        } else {
            VStack(alignment: .leading, spacing: 0) {
                SearchList(items: hits) { hit in row(hit) }
                    .frame(maxWidth: 860, alignment: .leading)
                if results.count(scope) > hits.count {
                    FieldHint("Showing the best \(hits.count) of \(results.count(scope)). Add a word to narrow it down.")
                        .padding(.top, 14)
                }
            }
        }
    }

    // MARK: Cells

    private func isCompleted(_ hit: SearchHit) -> Bool {
        hit.document.lessonID.map(progress.isCompleted) ?? false
    }

    /// The row's drawing for a result: the title with its matched words in 600, where it sits,
    /// the alias that matched, a line of context, and the kind at the end.
    private func resultRow(_ hit: SearchHit, completed: Bool, meta: String, snippet: SearchHighlight?) -> SearchResultRow {
        let document = hit.document
        return SearchResultRow(
            title: hit.title.attributed(size: 16, relativeTo: .callout),
            meta: meta,
            subtitle: document.subtitle,
            alias: hit.matchedAlias?.attributed(size: 14, relativeTo: .subheadline),
            snippet: snippet?.attributed(size: 14, relativeTo: .subheadline),
            minutes: document.kind == .lesson ? document.minutes : nil,
            hasVideo: document.hasVideo,
            isCompleted: completed,
            badge: document.badge
        )
    }

    private func row(_ hit: SearchHit) -> some View {
        let document = hit.document
        let completed = isCompleted(hit)
        // A term's definition is its context line when the match was in its name.
        let snippet = hit.snippet ?? (document.kind == .glossary ? SearchHighlight(text: document.detail, ranges: []) : nil)
        return NavigationLink(value: document.route) {
            resultRow(hit, completed: completed, meta: document.kind.metaLabel, snippet: snippet)
        }
        .buttonStyle(.searchRow)
        .accessibilityLabel(SearchAccessibility.label(for: hit, isCompleted: completed))
    }
}

// MARK: - Small models

private struct SearchRecentItem: Identifiable {
    let text: String
    var id: String { text }
}

private struct SearchBrowseItem: Identifiable {
    enum Target {
        case route(AppRoute)
        /// The Guides tab, which isn't a route.
        case guides
    }

    let id: String
    let target: Target
    let title: String
    let blurb: String
}

// MARK: - Previews

#Preview("Search, iPhone", traits: .fixedLayout(width: 393, height: 852)) {
    NavigationStack {
        SearchView()
    }
    .appEnvironment(.preview)
}

#Preview("Results, iPhone, dark", traits: .fixedLayout(width: 393, height: 852)) {
    NavigationStack {
        SearchView(query: "pid")
    }
    .appEnvironment(.preview)
    .environment(\.colorScheme, .dark)
}

#Preview("Results, iPad", traits: .fixedLayout(width: 1180, height: 820)) {
    NavigationStack {
        SearchView(query: "auto")
    }
    .appEnvironment(.preview)
}

#Preview("Search, iPad, dark", traits: .fixedLayout(width: 1024, height: 900)) {
    NavigationStack {
        SearchView()
    }
    .appEnvironment(.preview(signedIn: false))
    .environment(\.colorScheme, .dark)
}

#Preview("No match, iPhone", traits: .fixedLayout(width: 375, height: 700)) {
    NavigationStack {
        SearchView(query: "flux capacitor")
    }
    .appEnvironment(.preview)
}

#Preview("Results, iPhone, AX3", traits: .fixedLayout(width: 393, height: 852)) {
    NavigationStack {
        SearchView(query: "swerve")
    }
    .appEnvironment(.preview)
    .dynamicTypeSize(.accessibility3)
}

#if DEBUG
#Preview("Results, Duo book", traits: .duoBook) {
    NavigationStack {
        SearchView(query: "pid")
    }
    .appEnvironment(.preview)
    .previewFold(.previewBook)
}

#Preview("Search, Duo cover", traits: .duoCover) {
    NavigationStack {
        SearchView()
    }
    .appEnvironment(.preview)
    .previewFold(.previewClosed)
}
#endif
