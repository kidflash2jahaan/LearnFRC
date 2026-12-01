import SwiftUI

// One view per block kind. Spacing follows the site's `.prose`: 1.05em between
// blocks, 56pt above an h2, 36 above an h3, 28 above an h4, 10 between a heading
// and what it heads, 30 around a rule. Inside list items, quotes and callouts
// blocks sit closer (the 10pt list gap).

enum MarkdownNesting {
    case root
    case nested
}

struct MarkdownBlocksView: View {
    let blocks: [MarkdownBlock]
    let context: MarkdownRenderContext
    let nesting: MarkdownNesting

    @ScaledMetric(relativeTo: .body) private var gap: CGFloat = 18
    @ScaledMetric(relativeTo: .body) private var nestedGap: CGFloat = 10
    @ScaledMetric(relativeTo: .title) private var h2Gap: CGFloat = 56
    @ScaledMetric(relativeTo: .title2) private var h3Gap: CGFloat = 36
    @ScaledMetric(relativeTo: .title3) private var h4Gap: CGFloat = 28
    @ScaledMetric(relativeTo: .body) private var afterHeading: CGFloat = 10
    @ScaledMetric(relativeTo: .body) private var ruleGap: CGFloat = 30

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            ForEach(Array(blocks.enumerated()), id: \.element.id) { index, block in
                MarkdownBlockView(block: block, context: context)
                    .padding(.top, index == 0 ? 0 : spacing(before: block, after: blocks[index - 1]))
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private func spacing(before block: MarkdownBlock, after previous: MarkdownBlock) -> CGFloat {
        if case .rule = previous.kind { return ruleGap }
        switch block.kind {
        case .heading(let level, _, _):
            if nesting == .nested { return nestedGap * 1.5 }
            return level <= 2 ? h2Gap : (level == 3 ? h3Gap : h4Gap)
        case .rule:
            return ruleGap
        default:
            if case .heading = previous.kind {
                // A heading holds what it heads close.
                return afterHeading
            }
            return nesting == .root ? gap : nestedGap
        }
    }
}

struct MarkdownBlockView: View {
    let block: MarkdownBlock
    let context: MarkdownRenderContext

    /// The lesson's scroll readouts, told where each anchored heading sits so the margin's
    /// "On this page" can mark the one being read. Nil outside a lesson (articles).
    @Environment(\.lessonScrollMetrics) private var scrollMetrics

    var body: some View {
        switch block.kind {
        case .heading(let level, let content, let anchor):
            #if DEBUG
            // App Store screenshots: blank ground above the heading `-LFShotScroll` lands on,
            // so nothing shows faded under the toolbar. Zero height otherwise.
            VStack(alignment: .leading, spacing: 0) {
                Color.clear.frame(height: anchor.map { ScreenshotScript.room(above: $0) } ?? 0)
                heading(level: level, content: content, anchor: anchor)
            }
            #else
            heading(level: level, content: content, anchor: anchor)
            #endif
        case .paragraph(let content):
            MarkdownParagraphView(content: content, context: context)
        case .image(let source, let alt):
            MarkdownImageView(source: source, alt: alt)
        case .list(let list):
            MarkdownListView(list: list, context: context)
        case .quote(let blocks):
            MarkdownQuoteView(blocks: blocks, context: context)
        case .callout(let label, let blocks):
            MarkdownCalloutView(label: label, blocks: blocks, context: context)
        case .code(let code):
            MarkdownCodeView(code: code)
        case .table(let table):
            MarkdownTableView(table: table, context: context)
        case .rule:
            Rule()
        }
    }

    private func heading(level: Int, content: MarkdownInline, anchor: String?) -> some View {
        MarkdownHeadingView(level: level, content: content, context: context)
            .id(anchor ?? "block-\(block.id)")
            .onGeometryChange(for: CGFloat.self) { proxy in
                proxy.frame(in: .named(LessonScrollMetrics.space)).minY
            } action: { top in
                guard let anchor, let scrollMetrics else { return }
                scrollMetrics.setHeading(anchor, top: top)
            }
    }
}

// MARK: - Headings

/// h2 and h3 in Funnel Display (30 and 21), h4 in Funnel Sans 600 at 18. No rule above.
struct MarkdownHeadingView: View {
    let level: Int
    let content: MarkdownInline
    let context: MarkdownRenderContext

    @ScaledMetric(relativeTo: .title2) private var h3Leading: CGFloat = MarkdownStyle.leading(1.3, size: MarkdownStyle.h3Size)
    @ScaledMetric(relativeTo: .title3) private var h4Leading: CGFloat = MarkdownStyle.leading(1.4, size: MarkdownStyle.h4Size)

    var body: some View {
        MarkdownInlineText(content: content, context: context)
            // h2 sets at 1.15, tighter than the face's own line, so it keeps the face's.
            .lineSpacing(level <= 2 ? 0 : (level == 3 ? h3Leading : h4Leading))
            .accessibilityAddTraits(.isHeader)
            .accessibilityHeading(level <= 2 ? .h2 : (level == 3 ? .h3 : .h4))
    }
}

// MARK: - Paragraphs

/// Running text at line height 1.7 (1.5 in a table cell).
struct MarkdownParagraphView: View {
    let content: MarkdownInline
    let context: MarkdownRenderContext

    @ScaledMetric(relativeTo: .body) private var compactLeading: CGFloat = MarkdownStyle.leading(1.7, size: 17)
    @ScaledMetric(relativeTo: .body) private var regularLeading: CGFloat = MarkdownStyle.leading(1.7, size: 18)
    @ScaledMetric(relativeTo: .callout) private var wellLeading: CGFloat = MarkdownStyle.leading(1.6, size: 16)
    @ScaledMetric(relativeTo: .subheadline) private var tableLeading: CGFloat = MarkdownStyle.leading(1.5, size: MarkdownStyle.tableSize)

    var body: some View {
        MarkdownInlineText(content: content, context: context)
            .lineSpacing(leading)
    }

    private var leading: CGFloat {
        switch content.role {
        case .tableCell, .tableHeader: tableLeading
        case .quote, .callout: wellLeading
        default: context.proseSize == .regular ? regularLeading : compactLeading
        }
    }
}

// MARK: - Lists

/// `.prose ul` and `ol`: a 7pt go dot with a 1.5pt goInk ring and the text 24 in, or the
/// number in a 22pt sunk square and the text 32 in; items 10 apart. Task items get the
/// checkbox's look, read-only.
struct MarkdownListView: View {
    let list: MarkdownList
    let context: MarkdownRenderContext

    @ScaledMetric(relativeTo: .body) private var itemGap: CGFloat = 10
    @ScaledMetric(relativeTo: .body) private var looseGap: CGFloat = 14
    /// How far above the first baseline the bullet's centre sits (about 0.36em).
    @ScaledMetric(relativeTo: .body) private var bulletRise: CGFloat = 6
    /// How far above the first baseline a number box's centre sits (about 0.5em).
    @ScaledMetric(relativeTo: .body) private var boxRise: CGFloat = 8.5
    @ScaledMetric(relativeTo: .body) private var box: CGFloat = 22

    var body: some View {
        VStack(alignment: .leading, spacing: list.loose ? looseGap : itemGap) {
            ForEach(Array(list.items.enumerated()), id: \.element.id) { index, item in
                HStack(alignment: .firstTextBaseline, spacing: 0) {
                    marker(index: index, item: item)
                        .frame(width: list.ordered || item.checkbox != nil ? max(32, box + 10) : 24, alignment: .leading)
                    MarkdownBlocksView(blocks: item.blocks, context: context, nesting: .nested)
                }
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    @ViewBuilder
    private func marker(index: Int, item: MarkdownListItem) -> some View {
        // Plain values for the alignment closures (they run off the view).
        let boxRise = self.boxRise
        let bulletRise = self.bulletRise
        if let checked = item.checkbox {
            checkbox(checked)
                .alignmentGuide(.firstTextBaseline) { d in d[VerticalAlignment.center] + boxRise }
                .accessibilityElement(children: .ignore)
                .accessibilityLabel(checked ? "Checked" : "Not checked")
        } else if list.ordered {
            Text(verbatim: "\(list.start + index)")
                .font(LF.Fonts.body(12.5, weight: .medium, relativeTo: .footnote))
                .monospacedDigit()
                .foregroundStyle(LF.Palette.muted)
                .lineLimit(1)
                .minimumScaleFactor(0.7)
                .frame(minWidth: box, minHeight: box)
                .background(LF.Palette.sunk, in: RoundedRectangle(cornerRadius: LF.Radius.check, style: .continuous))
                .alignmentGuide(.firstTextBaseline) { d in d[VerticalAlignment.center] + boxRise }
                .accessibilityElement(children: .ignore)
                .accessibilityLabel("\(list.start + index).")
        } else {
            ZStack {
                Circle().fill(LF.Palette.goInk).frame(width: 10, height: 10)
                Circle().fill(LF.Palette.go).frame(width: 7, height: 7)
            }
            .padding(.leading, 2.5)
            .alignmentGuide(.firstTextBaseline) { d in d[VerticalAlignment.center] + bulletRise }
            .accessibilityHidden(true)
        }
    }

    /// The checkbox's look (`PitCheckboxStyle`), drawn still: a task list item can't be ticked.
    private func checkbox(_ checked: Bool) -> some View {
        let shape = RoundedRectangle(cornerRadius: LF.Radius.check, style: .continuous)
        return ZStack {
            shape.fill(checked ? LF.Palette.go : LF.Palette.surface)
            shape.strokeBorder(checked ? LF.Palette.goInk : LF.Palette.edge, lineWidth: 1)
            if checked {
                Image(systemName: "checkmark")
                    .font(.system(size: 12, weight: .bold))
                    .foregroundStyle(LF.Palette.onGo)
            }
        }
        .frame(width: box, height: box)
    }
}

// MARK: - Quotes and callouts

/// Quoted words or a template: a well, the text at 0.94em.
struct MarkdownQuoteView: View {
    let blocks: [MarkdownBlock]
    let context: MarkdownRenderContext

    var body: some View {
        PitWell {
            MarkdownBlocksView(blocks: blocks, context: context.on(.surface), nesting: .nested)
                // The paragraphs set their own line spacing.
                .lineHeight(nil)
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Quote")
    }
}

/// A note, tip or warning: a well led by its bold label ("Wiring tip:").
struct MarkdownCalloutView: View {
    let label: String?
    let blocks: [MarkdownBlock]
    let context: MarkdownRenderContext

    var body: some View {
        PitWell {
            if let label {
                Text(label)
                    .font(LF.Fonts.body(MarkdownStyle.wellSize(context.proseSize), weight: .semibold, relativeTo: .callout))
                    .foregroundStyle(LF.Palette.ink)
                    .fixedSize(horizontal: false, vertical: true)
                    .accessibilityAddTraits(.isHeader)
            }
            MarkdownBlocksView(blocks: blocks, context: context.on(.surface), nesting: .nested)
                .lineHeight(nil)
        }
    }
}

// MARK: - Images

/// Lessons have no images today; this keeps one readable if an author adds it.
struct MarkdownImageView: View {
    let source: String
    let alt: String

    var body: some View {
        AsyncImage(url: URL(string: source)) { phase in
            switch phase {
            case .success(let image):
                image
                    .resizable()
                    .scaledToFit()
                    .clipShape(RoundedRectangle(cornerRadius: LF.Radius.m, style: .continuous))
            case .failure:
                PitEmptyState(title: "This image didn't load", message: alt.isEmpty ? nil : alt)
            default:
                SkeletonBlock(height: 180)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(alt.isEmpty ? "Image" : alt)
        .accessibilityAddTraits(.isImage)
    }
}
