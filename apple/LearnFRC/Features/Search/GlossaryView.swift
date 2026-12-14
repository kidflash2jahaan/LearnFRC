import SwiftUI

/// The glossary (learnfrc.com/glossary): every FRC term, once. Search it, narrow it to one
/// category, or jump to a letter; tap a row for the full entry.
///
/// Push it with `AppRoute.glossaryIndex`, or give it its own sidebar item on iPad and Mac.
///
/// Its width rules (the link beside or under the head, wrapped or sliding category chips, a
/// column of rows to each page of an open iPhone Duo) are decided during layout
/// (`SearchAdaptiveGrid`, `SearchWidthSwitch`, `searchPage()`), never from a width stored in
/// state: a stored width fed back into layout and froze the iPad Pro in landscape.
struct GlossaryView: View {
    @Environment(AppModel.self) private var app: AppModel?
    @Environment(ReferenceStore.self) private var reference
    @Environment(Connectivity.self) private var connectivity
    @Environment(WindowNavigation.self) private var navigation: WindowNavigation?
    /// As the environment brings it; use `screenTab` (`NavigationTabFallback`).
    @Environment(\.navigationTab) private var tab
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    @State private var query = ""
    @State private var category: String?
    @State private var didRestore = false
    @State private var tabFallback = NavigationTabFallback()
    /// VoiceOver moves to the letter a key jumped to.
    @AccessibilityFocusState private var focusedLetter: String?

    /// - Parameter category: open narrowed to one category ("Software").
    init(category: String? = nil) {
        _category = State(initialValue: category)
    }

    /// Content width (inside the gutters) for the side-by-side head and wrapped chips: an
    /// 820pt page.
    private static let wideContent: CGFloat = 754

    private var searched: (terms: [GlossaryTerm], closeSpellings: Bool) {
        GlossaryRules.search(reference.glossary, query: query, category: category)
    }

    private var hasFilters: Bool {
        !query.trimmingCharacters(in: .whitespaces).isEmpty || category != nil
    }

    var body: some View {
        let result = searched
        let terms = result.terms
        let sections = Self.sections(terms)
        FoldReader { geometry, fold in
            let margins = geometry.lfPageMargins
            // iPhone Duo held upright: the head and the filters go a block to each page, and
            // the rows a column to each (`SearchAdaptiveGrid`).
            let spread = fold.searchSpread(width: geometry.size.width, margins: margins)
            let leftPage = spread?.band?.minX
            ScrollViewReader { proxy in
                ScrollView {
                    VStack(alignment: .leading, spacing: 0) {
                        head(spread: spread)
                        if reference.glossary.isEmpty {
                            notLoaded
                                .frame(maxWidth: leftPage ?? .infinity, alignment: .leading)
                                .padding(.top, 32)
                        } else {
                            filters(sections: sections, proxy: proxy, spread: spread)
                                .padding(.top, 40)
                            countLine(terms.count, closeSpellings: result.closeSpellings)
                                .padding(.top, 40)
                            if terms.isEmpty {
                                noMatch
                                    .frame(maxWidth: leftPage ?? .infinity, alignment: .leading)
                                    .padding(.top, 16)
                            } else {
                                catalogue(sections)
                            }
                        }
                    }
                    .padding(.top, 8)
                    .padding(.bottom, 56)
                    .searchSpreadWidth(spread)
                    .searchPage(margins: margins)
                }
                // The Mac rebuilds the tab on every switch: the glossary comes back where it was
                // left, with its filter (below).
                .remembersScroll(Self.place)
            }
        }
        .scrollDismissesKeyboard(.immediately)
        .groundBackground()
        .navigationTitle("Glossary")
        .toolbarTitleDisplayMode(.inline)
        .searchFieldInView(text: $query, prompt: Text("A term, an acronym or a phrase"))
        .toolbar {
            ToolbarItem(placement: .primaryAction) {
                ShareLink(item: AppConfig.webBase.appending(path: "glossary")) {
                    Label("Share the glossary", systemImage: "square.and.arrow.up")
                }
            }
            .lfAxisBehavior(.verticalPreferred)
        }
        .closesShareSheetsOnNavigation()
        .onAppear(perform: restoreFilter)
        .onChange(of: query) { rememberFilter() }
        .onChange(of: category) { rememberFilter() }
        .onDisappear(perform: forgetFilterIfLeft)
        // Everything inside (the kept scroll position) knows the tab, even on the Mac, where
        // the environment doesn't bring it to a pushed screen.
        .environment(\.navigationTab, screenTab)
    }

    /// The tab whose stack the glossary sits in (nil in previews).
    private var screenTab: AppTab? { tabFallback.tab(tab, navigation: navigation) }

    /// The guides, in this window's own tab bar or sidebar.
    private func browseLessons() {
        (navigation ?? app?.activeNavigation)?.selectedTab = .learn
    }

    // MARK: Coming back as it was

    /// The glossary's place in its window (`ScreenPlace`): what it keeps is filed per tab.
    private static let place = ScreenPlace.route(.glossaryIndex)
    private static let filterThing = "glossary.filter"

    /// The search words and category, kept in the window's `memory` while the glossary is
    /// still in its tab's stack. The Mac builds the stack again on every tab switch, and the
    /// glossary should come back narrowed the way it was left. Per tab, so the glossary open
    /// in Search and in Guides keeps two filters. Not while the tab holds the glossary twice
    /// (opened again from an entry): the second copy starts with every term and leaves the
    /// first one's filter alone.
    private struct Filter: Sendable {
        var query: String
        var category: String?
    }

    /// This glossary's corner of the window's memory, or nil when it keeps nothing (outside a
    /// window's tab, or a second copy in the same tab).
    private var memory: ScreenPlaceMemory? {
        guard let memory = ScreenPlaceMemory(Self.place, navigation: navigation, tab: screenTab),
              !Self.place.isRepeated(navigation: memory.navigation, tab: memory.tab) else { return nil }
        return memory
    }

    private func restoreFilter() {
        guard !didRestore else { return }
        didRestore = true
        guard let saved = memory?.value(Filter.self, for: Self.filterThing) else { return }
        query = saved.query
        category = saved.category
    }

    private func rememberFilter() {
        memory?.set(Filter(query: query, category: category), for: Self.filterThing)
    }

    /// Gone back from (no longer in the stack): the next visit starts with every term.
    private func forgetFilterIfLeft() {
        ScreenPlaceMemory(Self.place, navigation: navigation, tab: screenTab)?.forgetIfLeft(Self.filterThing)
    }

    // MARK: Head

    /// Type-led, like the site's: the h1, the lead with the counts in it, and a way to the
    /// lessons (beside the words on a wide page, under them on a narrow one).
    @ViewBuilder
    private func head(spread: FoldInfo?) -> some View {
        if let spread {
            // The words on the left page, the way out on the right one.
            FoldSplitLayout(fold: spread) {
                headText
                browseLink
                    .padding(.top, 8)
            }
        } else if dynamicTypeSize.isAccessibilitySize {
            headNarrow
        } else {
            SearchWidthSwitch(minWidth: Self.wideContent) {
                HStack(alignment: .bottom, spacing: 32) {
                    headText
                    Spacer(minLength: 0)
                    browseLink
                }
            } narrow: {
                headNarrow
            }
        }
    }

    private var headText: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("Glossary")
                .lfText(.h1)
                .fixedSize(horizontal: false, vertical: true)
            Text(lead)
                .lfText(.lead)
                .frame(maxWidth: 600, alignment: .leading)
                .fixedSize(horizontal: false, vertical: true)
                .padding(.top, 16)
        }
    }

    private var headNarrow: some View {
        VStack(alignment: .leading, spacing: 12) {
            headText
            browseLink
        }
    }

    private var browseLink: some View {
        Button("Browse the lessons", action: browseLessons)
            .buttonStyle(.textLink)
    }

    /// The site's lead: how many terms, in how many categories, over how many letters.
    private var lead: String {
        let terms = reference.glossary
        let explained = "Each one is explained the way somebody would explain it across a workbench, not the way the manual defines it."
        guard !terms.isEmpty else {
            return "Every acronym you\u{2019}ll hear in the pit. \(explained)"
        }
        let letters = Set(terms.map(GlossaryRules.letter(for:)).filter { $0 != "#" }).count
        let categories = self.categories.count
        return "\(terms.count.formatted()) terms in \(categories) \(categories == 1 ? "category" : "categories"), covering \(letters) of the 26 letters. \(explained)"
    }

    // MARK: Filters

    /// On a spread the categories take the left page and the letters the right, both wrapped.
    private func filters(sections: [GlossarySection], proxy: ScrollViewProxy, spread: FoldInfo?) -> some View {
        let categoryFilter = VStack(alignment: .leading, spacing: 12) {
            LabelText("Category")
                .accessibilityAddTraits(.isHeader)
            chips(wrapped: spread != nil)
        }
        let letterFilter = VStack(alignment: .leading, spacing: 12) {
            LabelText("Jump to a letter")
                .accessibilityAddTraits(.isHeader)
            letterRail(sections: sections, proxy: proxy, wrapped: spread != nil)
        }
        return FoldSplitLayout(
            fold: spread ?? .none,
            fallback: AnyLayout(VStackLayout(alignment: .leading, spacing: 24))
        ) {
            categoryFilter
            letterFilter
        }
    }

    private var categories: [String] {
        let listed = reference.glossaryCategories
        let used = Set(reference.glossary.map(\.category))
        let ordered = listed.isEmpty ? used.sorted() : listed
        return ordered.filter { used.contains($0) }
    }

    /// Wraps on a wide window and on a page of a spread; one sideways-scrolling row on a phone.
    @ViewBuilder
    private func chips(wrapped: Bool) -> some View {
        if wrapped {
            SearchFlowLayout(spacing: 8, lineSpacing: 8) { chipList }
        } else if dynamicTypeSize.isAccessibilitySize {
            chipScroller
        } else {
            SearchWidthSwitch(minWidth: Self.wideContent) {
                SearchFlowLayout(spacing: 8, lineSpacing: 8) { chipList }
            } narrow: {
                chipScroller
            }
        }
    }

    private var chipScroller: some View {
        ScrollView(.horizontal) {
            HStack(spacing: 8) { chipList }
                .padding(.vertical, 4)
        }
        .scrollIndicators(.hidden)
        .scrollClipDisabled()
    }

    @ViewBuilder
    private var chipList: some View {
        chip("All", value: nil)
        ForEach(categories, id: \.self) { name in
            chip(name, value: name)
        }
    }

    private func chip(_ title: String, value: String?) -> some View {
        let selected = category == value
        return Button(title) {
            category = value
        }
        .buttonStyle(.filterChip(isOn: selected))
        .fixedSize()
        .accessibilityLabel(value == nil ? "All categories" : title)
        .sensoryFeedback(.selection, trigger: selected) { _, new in new }
    }

    /// Every letter is a full 44pt key, like the site's: wrapped onto as many lines as it takes
    /// on a wide window, one sideways-scrolling strip on a phone and at the accessibility sizes.
    @ViewBuilder
    private func letterRail(sections: [GlossarySection], proxy: ScrollViewProxy, wrapped: Bool) -> some View {
        let available = Set(sections.map(\.letter))
        let letters = GlossaryRules.alphabet + (available.contains("#") ? ["#"] : [])
        let keys = ForEach(letters, id: \.self) { letter in
            letterButton(letter, count: sections.first { $0.letter == letter }?.terms.count ?? 0, proxy: proxy)
        }
        let strip = ScrollView(.horizontal) {
            HStack(spacing: 4) { keys }
                .padding(.vertical, 4)
        }
        .scrollIndicators(.hidden)
        .scrollClipDisabled()
        if wrapped {
            SearchFlowLayout(spacing: 4, lineSpacing: 4) { keys }
        } else if dynamicTypeSize.isAccessibilitySize {
            strip
        } else {
            SearchWidthSwitch(minWidth: Self.wideContent) {
                SearchFlowLayout(spacing: 4, lineSpacing: 4) { keys }
            } narrow: {
                strip
            }
        }
    }

    private func letterButton(_ letter: String, count: Int, proxy: ScrollViewProxy) -> some View {
        let enabled = count > 0
        return Button {
            let animation: Animation? = reduceMotion ? nil : LF.Motion.accordion
            withAnimation(animation) {
                proxy.scrollTo(Self.anchor(letter), anchor: .top)
            }
            focusedLetter = letter
        } label: {
            GlossaryKeyLayout(minSide: LF.Metrics.tap) {
                Text(letter)
                    .font(LF.Fonts.body(15, weight: .medium, relativeTo: .subheadline))
                    .lineLimit(1)
                    .fixedSize()
            }
        }
        .buttonStyle(GlossaryKeyStyle())
        .disabled(!enabled)
        .accessibilityLabel(enabled ? "Jump to \(letter), \(count == 1 ? "1 term" : "\(count) terms")" : "No terms under \(letter)")
    }

    private func countLine(_ count: Int, closeSpellings: Bool) -> some View {
        HStack(alignment: .firstTextBaseline, spacing: 16) {
            Group {
                if closeSpellings {
                    // The same sentence as learnfrc.com/glossary when only typos matched.
                    Text("No exact match for \u{201C}\(query.trimmingCharacters(in: .whitespacesAndNewlines))\u{201D}, so here \(count == 1 ? "is the closest spelling" : "are the closest spellings")")
                } else {
                    Text("\(Text(count.formatted()).monospacedDigit()) \(count == 1 ? "term" : "terms")\(hasFilters ? " match" : "")")
                }
            }
                .lfText(.h4)
                .accessibilityAddTraits(.updatesFrequently)
            Spacer(minLength: 0)
            if hasFilters {
                Button("Clear filters", action: clearFilters)
                    .buttonStyle(.ghostSmall)
            }
        }
    }

    private func clearFilters() {
        query = ""
        category = nil
    }

    // MARK: Rows

    private func catalogue(_ sections: [GlossarySection]) -> some View {
        let tokens = SearchQuery(query)
        return VStack(alignment: .leading, spacing: 0) {
            ForEach(sections) { section in
                // What "jump to a letter" scrolls to. Its own view beside the section: an `.id`
                // on the one view a `ForEach` row returns is taken as the row's identity, and
                // the scroll view never found it (the letter keys didn't move the page).
                Color.clear
                    .frame(height: 0)
                    .id(Self.anchor(section.letter))
                    .accessibilityHidden(true)
                VStack(alignment: .leading, spacing: 0) {
                    HStack(alignment: .firstTextBaseline, spacing: 12) {
                        Text(section.letter)
                            .lfText(.h3)
                            .accessibilityLabel("Letter \(section.letter)")
                            .accessibilityFocused($focusedLetter, equals: section.letter)
                        Spacer(minLength: 0)
                        LabelText(section.terms.count == 1 ? "1 term" : "\(section.terms.count) terms")
                            .fixedSize()
                    }
                    .padding(.bottom, 10)
                    Rule()
                    // One column of rows; on iPhone Duo's open screen a column to each page.
                    SearchAdaptiveGrid(items: section.terms, breakpoints: [], spacing: 32, rowSpacing: 0) { _, term in
                        // The rule sits at the foot of the cell, so across a fold both pages'
                        // rules line up.
                        VStack(alignment: .leading, spacing: 0) {
                            NavigationLink(value: AppRoute.glossaryTerm(term.slug)) {
                                GlossaryTermRow(
                                    term: term.term,
                                    definition: SearchHighlight(term.definition, query: tokens).attributed(size: 15, relativeTo: .subheadline),
                                    badge: term.abbr.flatMap { $0.isEmpty || $0 == term.term ? nil : $0 },
                                    category: term.category
                                )
                            }
                            .buttonStyle(.row)
                            .accessibilityLabel("\(term.displayTitle). \(term.category). \(term.definition.undashed)")
                            .accessibilityHint("Opens the entry")
                            Spacer(minLength: 0)
                            Rule()
                        }
                    }
                }
                .padding(.top, 40)
            }
        }
    }

    @ViewBuilder
    private var noMatch: some View {
        let words = query.trimmingCharacters(in: .whitespaces)
        PitEmptyState(
            title: words.isEmpty ? "No terms match those filters" : "No terms match \u{201C}\(words)\u{201D}\(category.map { " in \($0)" } ?? "")",
            message: "Clear the search and start again. Search, in the tab bar or sidebar, also reads every lesson and article."
        ) {
            Button("Clear the search", action: clearFilters)
        }
        .frame(maxWidth: 560, alignment: .leading)
    }

    @ViewBuilder
    private var notLoaded: some View {
        if !connectivity.isOnline, !reference.isRefreshing {
            PitNotice(
                kind: .offline,
                title: "You\u{2019}re offline",
                message: "The glossary hasn\u{2019}t downloaded yet. It needs a connection once, then it stays on this device."
            )
            .frame(maxWidth: 560, alignment: .leading)
        } else {
            VStack(alignment: .leading, spacing: 16) {
                LabelText("Loading the glossary\u{2026}")
                ForEach(0..<5, id: \.self) { row in
                    VStack(alignment: .leading, spacing: 8) {
                        SkeletonBlock(height: 18, width: row.isMultiple(of: 2) ? 200 : 150)
                        SkeletonBlock(height: 13)
                        SkeletonBlock(height: 13, width: 240)
                    }
                    .padding(.vertical, 6)
                }
            }
            .accessibilityElement(children: .ignore)
            .accessibilityLabel("Loading the glossary")
        }
    }

    // MARK: Sections

    static func sections(_ terms: [GlossaryTerm]) -> [GlossarySection] {
        var order: [String] = []
        var grouped: [String: [GlossaryTerm]] = [:]
        for term in terms {
            let letter = GlossaryRules.letter(for: term)
            if grouped[letter] == nil { order.append(letter) }
            grouped[letter, default: []].append(term)
        }
        // "#" files after Z, like an index.
        order.sort { a, b in
            if a == "#" { return false }
            if b == "#" { return true }
            return a < b
        }
        return order.map { GlossarySection(letter: $0, terms: grouped[$0] ?? []) }
    }

    private static func anchor(_ letter: String) -> String { "glossary-letter-\(letter)" }
}

struct GlossarySection: Identifiable {
    let letter: String
    let terms: [GlossaryTerm]
    var id: String { letter }
}

/// A letter key (the site's 44pt letter toggle): surface with a 1pt line border, radius 10,
/// Funnel Sans 500 at 15 in ink; a `lineStrong` border under a pointer and 0.96 while pressed.
/// A letter with no terms keeps its place in the alphabet with no border and `lineStrong` text.
private struct GlossaryKeyStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        GlossaryKey(configuration: configuration)
    }
}

private struct GlossaryKey: View {
    let configuration: ButtonStyleConfiguration

    @Environment(\.isEnabled) private var isEnabled
    @Environment(\.isFocused) private var isFocused
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var isHovering = false

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: LF.Radius.s, style: .continuous)
        configuration.label
            .foregroundStyle(isEnabled ? LF.Palette.ink : LF.Palette.lineStrong)
            .background { shape.fill(isEnabled ? LF.Palette.surface : Color.clear) }
            .overlay {
                if isEnabled {
                    shape.strokeBorder(isHovering ? LF.Palette.lineStrong : LF.Palette.line, lineWidth: 1)
                }
            }
            .overlay {
                if isFocused {
                    RoundedRectangle(cornerRadius: LF.Radius.s + 3, style: .continuous)
                        .strokeBorder(LF.Palette.goInk, lineWidth: 2)
                        .padding(-3)
                }
            }
            .contentShape(shape)
            .scaleEffect(configuration.isPressed && !reduceMotion ? 0.96 : 1)
            .onHover { isHovering = $0 }
            #if os(iOS)
            .hoverEffectDisabled()
            #endif
            .focusEffectDisabled()
            .animation(reduceMotion ? nil : LF.Motion.press, value: configuration.isPressed)
            .animation(reduceMotion ? nil : LF.Motion.hoverOut, value: isHovering)
    }
}

/// A square key at least `minSide` points each way, growing with its letter at the larger
/// text sizes so it stays a square key rather than a tall slot.
private struct GlossaryKeyLayout: Layout {
    let minSide: CGFloat

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let content = subviews.first?.sizeThatFits(.unspecified) ?? .zero
        let side = ceil(max(minSide, content.width, content.height))
        return CGSize(width: side, height: side)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        subviews.first?.place(at: CGPoint(x: bounds.midX, y: bounds.midY), anchor: .center, proposal: .unspecified)
    }
}

// MARK: - Previews

#Preview("Glossary, iPhone", traits: .fixedLayout(width: 393, height: 852)) {
    NavigationStack {
        GlossaryView()
    }
    .appEnvironment(.preview)
}

#Preview("Glossary, iPhone, dark", traits: .fixedLayout(width: 393, height: 852)) {
    NavigationStack {
        GlossaryView(category: "Software")
    }
    .appEnvironment(.preview)
    .environment(\.colorScheme, .dark)
}

#Preview("Glossary, iPad", traits: .fixedLayout(width: 1180, height: 820)) {
    NavigationStack {
        GlossaryView()
    }
    .appEnvironment(.preview)
}

#Preview("Glossary, iPad, dark", traits: .fixedLayout(width: 834, height: 1100)) {
    NavigationStack {
        GlossaryView()
    }
    .appEnvironment(.preview)
    .environment(\.colorScheme, .dark)
}

#Preview("Glossary, iPhone, AX3", traits: .fixedLayout(width: 393, height: 852)) {
    NavigationStack {
        GlossaryView()
    }
    .appEnvironment(.preview)
    .dynamicTypeSize(.accessibility3)
}
