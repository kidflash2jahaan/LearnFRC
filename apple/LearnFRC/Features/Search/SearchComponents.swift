import SwiftUI

// Pieces shared by SearchView, GlossaryView and GlossaryTermView.

// MARK: - Highlighted text

extension SearchHighlight {
    /// The text with every match set in Funnel Sans 600 at `size` (the site's palette marks a
    /// match by weight, never by colour), so it reads the same in greyscale and in dark mode.
    func attributed(size: CGFloat, relativeTo style: Font.TextStyle) -> AttributedString {
        guard !ranges.isEmpty else { return AttributedString(text) }
        let bytes = Array(text.utf8)
        var out = AttributedString()
        var cursor = 0
        for range in ranges where range.lowerBound >= cursor && range.upperBound <= bytes.count {
            if range.lowerBound > cursor {
                out += AttributedString(String(decoding: bytes[cursor..<range.lowerBound], as: UTF8.self))
            }
            var match = AttributedString(String(decoding: bytes[range], as: UTF8.self))
            match.font = LF.Fonts.body(size, weight: .semibold, relativeTo: style)
            out += match
            cursor = range.upperBound
        }
        if cursor < bytes.count {
            out += AttributedString(String(decoding: bytes[cursor...], as: UTF8.self))
        }
        return out
    }

    /// The text with nothing marked: for titles set in Funnel Display, which has no heavier cut.
    var plain: AttributedString { AttributedString(text) }
}

// MARK: - Words

extension SearchKind {
    /// The quiet word at the end of a result row (the site's palette meta).
    var metaLabel: String {
        switch self {
        case .department: "Department"
        case .module: "Module"
        case .lesson: "Lesson"
        case .article: "Article"
        case .glossary: "Term"
        }
    }

    /// The button on the top hit and the preview card: "Open the lesson", "Read the entry".
    var openTitle: String {
        let label = openLabel
        return label.prefix(1).uppercased() + label.dropFirst()
    }
}

extension SearchScope {
    /// The segment's word, in sentence case.
    var label: String {
        switch self {
        case .all: "All"
        case .guides: "Guides"
        case .articles: "Articles"
        case .glossary: "Glossary"
        }
    }

    /// The order the scope control shows them in.
    static let controlOrder: [SearchScope] = [.all, .glossary, .guides, .articles]
}

extension SearchDocument {
    /// Where it sits ("Programming, Commands"), with commas rather than slashes.
    var subtitle: String? {
        crumb.map { $0.undashed.replacingOccurrences(of: " / ", with: ", ") }
    }
}

// MARK: - Rows

/// A result in the site's palette look: the title (16/500, the matched words in 600), where it
/// sits and a line of context, and the kind at the trailing edge ("Lesson", "Term"). A finished
/// lesson says "Done" beside a lit LED. Used for results, recent searches, paths and the lessons
/// on a term page.
struct SearchResultRow: View {
    let title: AttributedString
    var meta: String?
    var subtitle: String?
    var alias: AttributedString?
    var snippet: AttributedString?
    var snippetLines: Int = 2
    var minutes: Int?
    var hasVideo = false
    var isCompleted = false
    /// A glossary term's short form, as a line chip after the title.
    var badge: String?

    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

    var body: some View {
        Group {
            if dynamicTypeSize.isAccessibilitySize {
                // The kind, the minutes and "Done" go on a line of their own above the words,
                // so the title and the snippet get the row's whole width.
                VStack(alignment: .leading, spacing: 6) {
                    if hasMeta {
                        SearchFlowLayout(spacing: 12, lineSpacing: 4) { metaItems }
                    }
                    words
                }
            } else {
                HStack(alignment: .firstTextBaseline, spacing: 16) {
                    words
                        // A row may run the full width of a wide page; its words keep the measure.
                        .frame(maxWidth: LF.Metrics.measure, alignment: .leading)
                        .frame(maxWidth: .infinity, alignment: .leading)
                    if hasMeta {
                        VStack(alignment: .trailing, spacing: 4) { metaItems }
                            .fixedSize()
                    }
                }
            }
        }
        .padding(.vertical, 9)
        .padding(.horizontal, 12)
        .frame(maxWidth: .infinity, minHeight: 52, alignment: .leading)
        .contentShape(Rectangle())
    }

    private var hasMeta: Bool { meta != nil || minutes != nil || hasVideo || isCompleted }

    @ViewBuilder
    private var metaItems: some View {
        if let meta {
            LabelText(meta)
        }
        if minutes != nil || hasVideo {
            HStack(spacing: 6) {
                if hasVideo {
                    Image(systemName: "play.rectangle")
                        .font(.system(size: 12, weight: .medium))
                        .foregroundStyle(LF.Palette.muted)
                        .accessibilityHidden(true)
                }
                if let minutes {
                    LabelText("\(minutes) min")
                }
            }
        }
        if isCompleted {
            HStack(spacing: 6) {
                LED(true, size: .small)
                LabelText("Done")
            }
        }
    }

    private var words: some View {
        VStack(alignment: .leading, spacing: 3) {
            HStack(alignment: .firstTextBaseline, spacing: 8) {
                Text(title)
                    .font(LF.Fonts.body(16, weight: .medium, relativeTo: .callout))
                    .foregroundStyle(LF.Palette.ink)
                    .fixedSize(horizontal: false, vertical: true)
                if let badge {
                    PitChip(badge, tone: .line)
                        .fixedSize()
                        .accessibilityLabel("Short form \(badge)")
                }
            }
            if let subtitle {
                Text(subtitle)
                    .lfText(.small)
                    // Two lines hold a department and module at the regular sizes; at the
                    // accessibility sizes two lines is a word or two, so it gets more.
                    .lineLimit(dynamicTypeSize.isAccessibilitySize ? 5 : 2)
            }
            if let alias {
                SearchAliasLine(alias: alias)
            }
            if let snippet {
                Text(snippet)
                    .lfText(.small)
                    .lineLimit(dynamicTypeSize.isAccessibilitySize ? snippetLines + 2 : snippetLines)
                    .padding(.top, 1)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

/// "Also called Swerve" under a title, when an alias is what matched.
struct SearchAliasLine: View {
    let alias: AttributedString

    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: 6) {
            LabelText("Also called")
            Text(alias)
                .font(LF.Fonts.body(14, weight: .medium, relativeTo: .subheadline))
                .foregroundStyle(LF.Palette.ink)
        }
    }
}

/// The palette's row (`.palette__item`): radius 12, `sunk` under a pointer, while pressed and
/// when it's the one showing (the iPhone Duo spread), a 2pt `goInk` ring with keyboard focus.
/// No bar down the side: the selected row is the filled one, and VoiceOver hears "selected".
struct SearchRowButtonStyle: ButtonStyle {
    var isSelected = false

    func makeBody(configuration: Configuration) -> some View {
        SearchRowButtonBody(configuration: configuration, isSelected: isSelected)
    }
}

private struct SearchRowButtonBody: View {
    let configuration: ButtonStyleConfiguration
    let isSelected: Bool

    @State private var isHovering = false
    @Environment(\.isFocused) private var isFocused
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    private var wash: Double {
        if isSelected || configuration.isPressed { return 1 }
        return isHovering ? 0.6 : 0
    }

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: LF.Radius.smallControl, style: .continuous)
        configuration.label
            .foregroundStyle(LF.Palette.ink)
            .environment(\.pitHovered, isHovering)
            .background { shape.fill(LF.Palette.sunk.opacity(wash)) }
            .overlay {
                if isFocused {
                    shape.inset(by: 2).strokeBorder(LF.Palette.goInk, lineWidth: 2)
                }
            }
            .contentShape(shape)
            .onHover { isHovering = $0 }
            #if os(macOS)
            .pointerStyle(.link)
            #else
            .hoverEffectDisabled()
            #endif
            .focusEffectDisabled()
            .animation(reduceMotion ? nil : (isHovering ? LF.Motion.hoverIn : LF.Motion.hoverOut), value: isHovering)
            .animation(reduceMotion ? nil : LF.Motion.press, value: configuration.isPressed)
    }
}

extension ButtonStyle where Self == SearchRowButtonStyle {
    /// A row in a result list.
    static var searchRow: SearchRowButtonStyle { SearchRowButtonStyle() }
    /// A row in a result list that's the one showing beside it.
    static func searchRow(selected: Bool) -> SearchRowButtonStyle { SearchRowButtonStyle(isSelected: selected) }
}

/// The palette's list: rows 2pt apart with no rules, each row's fill reaching 12pt past the
/// column so its words line up with the headings above. Lazy, so a few hundred rows cost only
/// what's on screen.
struct SearchList<Item: Identifiable, Row: View>: View {
    let items: [Item]
    @ViewBuilder var row: (Item) -> Row

    var body: some View {
        LazyVStack(spacing: 2) {
            ForEach(items) { item in
                row(item)
            }
        }
        .padding(.horizontal, -12)
    }
}

// MARK: - Section header

/// A results group: an h4 and how many matched there.
struct SearchSectionHeader: View {
    let title: String
    let count: Int

    private var countText: String {
        count == 1 ? "1 match" : "\(count.formatted()) matches"
    }

    var body: some View {
        // The count sits at the end of the heading's line while both fit whole, and under it
        // when they don't (the largest sizes), so neither breaks.
        ViewThatFits(in: .horizontal) {
            HStack(alignment: .firstTextBaseline) {
                Text(title)
                    .lfText(.h4)
                    .fixedSize()
                Spacer(minLength: 12)
                LabelText(countText)
                    .fixedSize()
            }
            VStack(alignment: .leading, spacing: 4) {
                Text(title).lfText(.h4)
                LabelText(countText)
            }
        }
        .padding(.bottom, 8)
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(.isHeader)
    }
}

// MARK: - Glossary rows

/// A glossary term as a row (the site's glossary list): the term with its short form as a line
/// chip, the category and an arrow at the end of that line, and the definition in two lines
/// under it. `compact` is the aside's row: the term and its category only.
struct GlossaryTermRow: View {
    let term: String
    var definition: AttributedString?
    var badge: String?
    let category: String
    var compact = false

    @Environment(\.pitHovered) private var hovered
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

    var body: some View {
        if compact {
            HStack(alignment: .center, spacing: 12) {
                VStack(alignment: .leading, spacing: 2) {
                    Text(term)
                        .underline(hovered, color: LF.Palette.ink)
                        .font(LF.Fonts.body(16, weight: .medium, relativeTo: .callout))
                        .foregroundStyle(LF.Palette.ink)
                        .fixedSize(horizontal: false, vertical: true)
                    LabelText(category)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                PitArrow(.forward, size: 16)
                    .foregroundStyle(hovered ? LF.Palette.ink : LF.Palette.muted)
            }
            .padding(.vertical, 6)
        } else {
            VStack(alignment: .leading, spacing: 6) {
                HStack(alignment: .firstTextBaseline, spacing: 12) {
                    HStack(alignment: .firstTextBaseline, spacing: 10) {
                        Text(term)
                            .underline(hovered, color: LF.Palette.ink)
                            .lfText(.h4)
                            .fixedSize(horizontal: false, vertical: true)
                        if let badge {
                            PitChip(badge, tone: .line)
                                .fixedSize()
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    if !dynamicTypeSize.isAccessibilitySize {
                        trailing
                    }
                }
                if let definition {
                    Text(definition)
                        .font(LF.Fonts.body(15, relativeTo: .subheadline))
                        .lineHeight(.multiple(factor: 1.55))
                        .foregroundStyle(LF.Palette.muted)
                        .lineLimit(dynamicTypeSize.isAccessibilitySize ? 4 : 2)
                        .frame(maxWidth: LF.Metrics.measure, alignment: .leading)
                }
                if dynamicTypeSize.isAccessibilitySize {
                    trailing
                }
            }
            .padding(.vertical, 10)
        }
    }

    private var trailing: some View {
        HStack(alignment: .firstTextBaseline, spacing: 10) {
            LabelText(category)
            PitArrow(.forward, size: 16)
                .foregroundStyle(hovered ? LF.Palette.ink : LF.Palette.muted)
        }
        .fixedSize()
    }
}

// MARK: - Top hit

/// The best match, set apart above the groups as a linked card: the title, where it sits, the
/// matching line, and its marks along the bottom.
struct SearchTopHitCard: View {
    let hit: SearchHit
    var isCompleted = false

    var body: some View {
        PitCard(linked: true, arrow: true) {
            VStack(alignment: .leading, spacing: 0) {
                Text(hit.title.plain)
                    .lfText(.h3)
                    .fixedSize(horizontal: false, vertical: true)
                    // Clear of the card's arrow in the top corner.
                    .padding(.trailing, 32)
                if let subtitle = hit.document.subtitle {
                    Text(subtitle)
                        .lfText(.small)
                        .padding(.top, 6)
                }
                if let alias = hit.matchedAlias {
                    SearchAliasLine(alias: alias.attributed(size: 14, relativeTo: .subheadline))
                        .padding(.top, 8)
                }
                if let snippet = hit.snippet {
                    Text(snippet.attributed(size: 16, relativeTo: .callout))
                        .font(LF.Fonts.body(16, relativeTo: .callout))
                        .lineHeight(.multiple(factor: 1.5))
                        .foregroundStyle(LF.Palette.ink)
                        .lineLimit(5)
                        .fixedSize(horizontal: false, vertical: true)
                        .padding(.top, 10)
                }
                SearchFlowLayout(spacing: 8, lineSpacing: 8) {
                    LabelText("Top hit")
                    PitChip(hit.document.kind.metaLabel)
                    if let minutes = hit.document.minutes, hit.document.kind == .lesson {
                        PitChip("\(minutes) min")
                    }
                    if let badge = hit.document.badge {
                        PitChip(badge, tone: .line)
                    }
                    if isCompleted {
                        PitChip("Done", tone: .go)
                    }
                }
                .padding(.top, 16)
                .accessibilityHidden(true)
            }
        }
    }
}

// MARK: - Accessibility

nonisolated enum SearchAccessibility {
    static func label(for hit: SearchHit, isCompleted: Bool, prefix: String? = nil) -> String {
        var parts: [String] = []
        if let prefix { parts.append(prefix) }
        parts.append("\(hit.document.kind.spokenName): \(hit.document.title.undashed)")
        if let badge = hit.document.badge { parts.append("short form \(badge)") }
        if let crumb = hit.document.crumb { parts.append(crumb.undashed.replacingOccurrences(of: " / ", with: ", ")) }
        if let minutes = hit.document.minutes, hit.document.kind == .lesson { parts.append("\(minutes) minutes") }
        if hit.document.hasVideo { parts.append("has a video") }
        if isCompleted { parts.append("completed") }
        if let snippet = hit.snippet?.text, !snippet.isEmpty { parts.append(snippet) }
        return parts.joined(separator: ". ")
    }
}

// MARK: - Layout helpers

/// Lays children out left to right and wraps, like the site's flex-wrap chip rows.
struct SearchFlowLayout: Layout {
    var spacing: CGFloat = 8
    var lineSpacing: CGFloat = 8

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let width = proposal.width ?? .infinity
        let rows = arrange(subviews, width: width)
        let height = rows.reduce(0) { $0 + $1.height } + CGFloat(max(0, rows.count - 1)) * lineSpacing
        let usedWidth = rows.map(\.width).max() ?? 0
        return CGSize(width: proposal.width ?? usedWidth, height: height)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        let rows = arrange(subviews, width: bounds.width)
        var y = bounds.minY
        for row in rows {
            var x = bounds.minX
            for index in row.indices {
                let size = subviews[index].sizeThatFits(.unspecified)
                subviews[index].place(at: CGPoint(x: x, y: y + (row.height - size.height) / 2), proposal: ProposedViewSize(size))
                x += size.width + spacing
            }
            y += row.height + lineSpacing
        }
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
            let size = subviews[index].sizeThatFits(.unspecified)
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

/// A grid whose rows are as tall as their tallest card, so a row of index cards lines up
/// along the bottom like the site's flex grid.
struct SearchCardGrid<Item: Identifiable, Cell: View>: View {
    let items: [Item]
    let columns: Int
    var spacing: CGFloat = 20
    @ViewBuilder var cell: (Int, Item) -> Cell

    var body: some View {
        let columns = max(1, columns)
        let rows = stride(from: 0, to: items.count, by: columns).map { start in
            Array(items.indices[start..<min(start + columns, items.count)])
        }
        Grid(horizontalSpacing: spacing, verticalSpacing: spacing + 4) {
            ForEach(rows, id: \.first) { row in
                GridRow(alignment: .top) {
                    ForEach(row, id: \.self) { index in
                        cell(index, items[index])
                            .frame(maxHeight: .infinity, alignment: .top)
                    }
                    if row.count < columns {
                        ForEach(0..<(columns - row.count), id: \.self) { _ in
                            Color.clear.gridCellUnsizedAxes([.horizontal, .vertical])
                        }
                    }
                }
            }
        }
        // Its own height, never stretched by a taller neighbour in an HStack.
        .fixedSize(horizontal: false, vertical: true)
    }
}

extension View {
    /// Page width rules: content never wider than `maxWidth`, gutters that grow with the window.
    func searchPage(width: CGFloat, maxWidth: CGFloat = LF.Metrics.maxContentWidth) -> some View {
        self
            .padding(.horizontal, LF.Metrics.gutter(for: width))
            .frame(maxWidth: maxWidth, alignment: .leading)
            .frame(maxWidth: .infinity)
    }

    /// The same page width rules, worked out during layout from the width the page is offered,
    /// so the screen never stores a measured width (a stored width can feed back into layout).
    /// Pass `margins` (`GeometryProxy.lfPageMargins`, read where the page measures itself) for
    /// the system's margins next to iPhone Duo's vertical bar; without them it's the gutter on
    /// both sides.
    func searchPage(maxWidth: CGFloat = LF.Metrics.maxContentWidth, margins: LF.PageMargins? = nil) -> some View {
        SearchPageLayout(maxWidth: maxWidth, margins: margins) {
            // Fills the column, so the column's own width picks compact or regular type.
            self
                .frame(maxWidth: .infinity, alignment: .leading)
                .modifier(SearchColumnWidth())
        }
    }

    /// On iPhone Duo's spread each page is about a phone wide, so everything inside takes
    /// compact type whatever the whole column measures. Unchanged without a spread.
    @ViewBuilder
    func searchSpreadWidth(_ spread: FoldInfo?) -> some View {
        if let page = spread?.band?.minX {
            pitWidth(page)
        } else {
            self
        }
    }

    /// The screen's search field, kept in view: on iPhone Duo's vertical bar (iOS 27.1) the
    /// system's own placement left the field off screen until something focused it, so there
    /// it goes in a drawer under the title that's always out. Everywhere else, the usual place.
    func searchFieldInView(text: Binding<String>, prompt: Text) -> some View {
        modifier(SearchFieldInView(text: text, prompt: prompt))
    }
}

/// Sets `\.pitRegular` from the width of the column it measures (640pt and up is regular), so a
/// page of a spread or a narrow window gets compact type. Stores only the Bool, so it changes
/// only when the column crosses the line, never on scroll or text size.
private struct SearchColumnWidth: ViewModifier {
    @State private var regular = false

    func body(content: Content) -> some View {
        content
            .environment(\.pitRegular, regular)
            .onGeometryChange(for: Bool.self) { proxy in
                proxy.size.width >= LF.Metrics.regularColumn
            } action: { isRegular in
                regular = isRegular
            }
    }
}

private struct SearchFieldInView: ViewModifier {
    @Binding var text: String
    let prompt: Text
    @Environment(\.lfVerticalBarEdge) private var barEdge

    func body(content: Content) -> some View {
        #if os(iOS)
        content.searchable(
            text: $text,
            placement: barEdge == nil ? .automatic : .navigationBarDrawer(displayMode: .always),
            prompt: prompt
        )
        #else
        content.searchable(text: $text, prompt: prompt)
        #endif
    }
}

// MARK: - iPhone Duo's spread

extension FoldInfo {
    /// This fold seen from a search page's content (which starts `margins.leading` in from the
    /// page's edge, `searchPage(margins:)`), when it splits that content into two pages wide
    /// enough to read: iPhone Duo's open screen held upright. Nil anywhere else. Hand it to a
    /// `FoldSplitLayout` around two blocks of the page.
    func searchSpread(width: CGFloat, margins: LF.PageMargins) -> FoldInfo? {
        guard width <= LF.Metrics.maxContentWidth,
              columns(from: margins.leading, to: width - margins.trailing) != nil else { return nil }
        return relative(to: CGPoint(x: margins.leading, y: 0))
    }
}

// MARK: - Layout-time width rules

/// Centres its one child in at most `maxWidth`, inset by `LF.Metrics.gutter(for:)` of the
/// width it's offered (or by `margins`). The layout twin of `searchPage(width:)`.
struct SearchPageLayout: Layout {
    var maxWidth: CGFloat = LF.Metrics.maxContentWidth
    var margins: LF.PageMargins?

    /// The child's leading offset and width for a page this wide.
    private func column(for width: CGFloat) -> (offset: CGFloat, width: CGFloat) {
        let page = min(width, maxWidth)
        let gutter = LF.Metrics.gutter(for: max(width, 320))
        let leading = margins?.leading ?? gutter
        let trailing = margins?.trailing ?? gutter
        return ((width - page) / 2 + leading, max(0, page - leading - trailing))
    }

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        guard let child = subviews.first else { return .zero }
        let width = proposal.width ?? min(child.sizeThatFits(.unspecified).width + 2 * LF.Metrics.gutter, maxWidth)
        let inner = column(for: width)
        let height = child.sizeThatFits(ProposedViewSize(width: inner.width, height: nil)).height
        return CGSize(width: width, height: height)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        guard let child = subviews.first else { return }
        let inner = column(for: bounds.width)
        child.place(
            at: CGPoint(x: bounds.minX + inner.offset, y: bounds.minY),
            anchor: .topLeading,
            proposal: ProposedViewSize(width: inner.width, height: nil)
        )
    }
}

/// A grid that picks its column count from the width it's offered, during layout. Cells in a
/// row are offered the tallest cell's height, so cards in a row line up.
///
/// Across iPhone Duo's open screen (`fold`, in this grid's coordinates) it's two columns, one
/// per page, with the crease between them, so no card sits on the fold.
struct SearchColumnsLayout: Layout {
    /// The fewest points of content width for a column count.
    struct Breakpoint: Sendable {
        let minWidth: CGFloat
        let columns: Int
    }

    var breakpoints: [Breakpoint]
    var spacing: CGFloat = 20
    var rowSpacing: CGFloat = 24
    var fold: FoldInfo = .none

    /// Card grids on a search page: two columns from a 600pt page, three from 1000pt
    /// (the content widths those pages leave inside their gutters).
    static let cards: [Breakpoint] = [Breakpoint(minWidth: 552, columns: 2), Breakpoint(minWidth: 920, columns: 3)]
    /// The narrowest page a card gets on either side of a fold.
    static let minimumFoldColumn: CGFloat = 260

    func columns(for width: CGFloat) -> Int {
        breakpoints.filter { width >= $0.minWidth }.map(\.columns).max() ?? 1
    }

    /// Each column's leading edge and width for a grid this wide.
    private func columnFrames(width: CGFloat) -> [(x: CGFloat, width: CGFloat)] {
        if fold.isVertical, let band = fold.band, band.minX >= Self.minimumFoldColumn,
           width - band.maxX >= Self.minimumFoldColumn {
            return [(0, band.minX), (band.maxX, width - band.maxX)]
        }
        let columns = max(1, columns(for: width))
        let columnWidth = max(0, (width - spacing * CGFloat(columns - 1)) / CGFloat(columns))
        return (0..<columns).map { (CGFloat($0) * (columnWidth + spacing), columnWidth) }
    }

    private func rows(_ subviews: Subviews, width: CGFloat) -> (columns: [(x: CGFloat, width: CGFloat)], heights: [CGFloat]) {
        let columns = columnFrames(width: width)
        var heights: [CGFloat] = []
        var start = 0
        while start < subviews.count {
            let end = min(start + columns.count, subviews.count)
            let tallest = (start..<end).map {
                subviews[$0].sizeThatFits(ProposedViewSize(width: columns[$0 - start].width, height: nil)).height
            }.max() ?? 0
            heights.append(tallest)
            start = end
        }
        return (columns, heights)
    }

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let width = proposal.width ?? subviews.map { $0.sizeThatFits(.unspecified).width }.max() ?? 0
        let layout = rows(subviews, width: width)
        let height = layout.heights.reduce(0, +) + rowSpacing * CGFloat(max(0, layout.heights.count - 1))
        return CGSize(width: width, height: height)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        let layout = rows(subviews, width: bounds.width)
        var y = bounds.minY
        for (row, height) in layout.heights.enumerated() {
            for (column, frame) in layout.columns.enumerated() {
                let index = row * layout.columns.count + column
                guard index < subviews.count else { break }
                subviews[index].place(
                    at: CGPoint(x: bounds.minX + frame.x, y: y),
                    anchor: .topLeading,
                    proposal: ProposedViewSize(width: frame.width, height: height)
                )
            }
            y += height + rowSpacing
        }
    }
}

/// `SearchCardGrid` with the column count chosen during layout (one column at the
/// accessibility text sizes). Use it on screens that would otherwise measure their width.
/// Where iPhone Duo's crease runs through it, it's a column on each page instead, at every
/// text size (`SearchColumnsLayout`).
struct SearchAdaptiveGrid<Item: Identifiable, Cell: View>: View {
    let items: [Item]
    var breakpoints: [SearchColumnsLayout.Breakpoint] = SearchColumnsLayout.cards
    var spacing: CGFloat = 20
    /// Between rows; `spacing + 4` when nil (cards), 0 for rows that carry their own rules.
    var rowSpacing: CGFloat?
    @ViewBuilder var cell: (Int, Item) -> Cell

    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    @Environment(\.fold) private var window
    /// The fold in this grid's own coordinates (only across it matters, so scrolling along
    /// the crease doesn't change it).
    @State private var local = FoldInfo.none

    var body: some View {
        SearchColumnsLayout(
            breakpoints: dynamicTypeSize.isAccessibilitySize ? [] : breakpoints,
            spacing: spacing,
            rowSpacing: rowSpacing ?? spacing + 4,
            fold: window.hasFold || window.isSimulated ? local : .none
        ) {
            ForEach(Array(items.enumerated()), id: \.element.id) { index, item in
                cell(index, item)
                    .frame(maxHeight: .infinity, alignment: .top)
            }
        }
        .onGeometryChange(for: FoldInfo.self) { [window] proxy in
            var fold = FoldInfo.reading(proxy, window: window).acrossOnly
            fold.hinge = nil
            return fold
        } action: { local = $0 }
    }
}

/// Shows `wide` when the width offered is at least `minWidth`, otherwise `narrow`, decided
/// during layout (`ViewThatFits`), so nothing measured is stored.
struct SearchWidthSwitch<Wide: View, Narrow: View>: View {
    let minWidth: CGFloat
    @ViewBuilder var wide: Wide
    @ViewBuilder var narrow: Narrow

    var body: some View {
        ViewThatFits(in: .horizontal) {
            wide.frame(minWidth: minWidth, idealWidth: minWidth, maxWidth: .infinity, alignment: .leading)
            narrow
        }
    }
}
