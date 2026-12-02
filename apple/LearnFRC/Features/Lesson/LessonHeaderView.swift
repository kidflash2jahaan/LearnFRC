import SwiftUI

/// The head of the lesson, the site's order: the breadcrumb (Guides / department / module),
/// the title, a meta row (reading time, where it sits in the module, its state, the video),
/// the summary, then the one control that finishes it.
struct LessonHeaderView: View {
    let location: LessonLocation
    /// Words / 200, the site's reading time. nil while the body loads.
    let readingMinutes: Int?
    let isCompleted: Bool
    let isPending: Bool
    let hasQuiz: Bool
    /// The lesson has a video above its text ("Watch it narrated" scrolls to it).
    let hasVideo: Bool
    let isWide: Bool
    let metrics: LessonScrollMetrics
    let onOpen: (AppRoute) -> Void
    /// Scrolls to the quiz or the done card.
    let onFinish: () -> Void
    /// Scrolls to the video.
    let onWatch: () -> Void

    /// 1-based position in the module, and the module's lesson count (the site's meta row).
    private var positionInModule: (index: Int, count: Int) {
        let lessons = location.module.lessons
        return ((lessons.firstIndex { $0.id == location.lesson.id } ?? 0) + 1, lessons.count)
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            crumb

            Text(location.lesson.title.undashed)
                .lfText(.lessonTitle)
                .fixedSize(horizontal: false, vertical: true)
                .frame(maxWidth: isWide ? 760 : .infinity, alignment: .leading)
                .textSelection(.enabled)
                .padding(.top, 10)
                .onGeometryChange(for: CGFloat.self) { proxy in
                    proxy.frame(in: .named(LessonScrollMetrics.space)).maxY
                } action: { bottom in
                    metrics.setTitleBottom(bottom)
                }

            meta
                .padding(.top, 12)

            if let summary = location.lesson.summary, !summary.isEmpty {
                Text(summary.undashed)
                    .lfText(.lessonLede)
                    .fixedSize(horizontal: false, vertical: true)
                    .frame(maxWidth: LF.Metrics.measure, alignment: .leading)
                    .textSelection(.enabled)
                    .padding(.top, 8)
            }

            finishButton
                .padding(.top, 24)
        }
    }

    // MARK: The breadcrumb

    private var crumb: some View {
        // Each "/" travels with the crumb after it, so a wrap never leaves one at a line's end.
        LessonFlowLayout(spacing: 8, lineSpacing: 0, alignment: .center) {
            Text("Guides")
                .lfText(.small)
                .frame(minHeight: LF.Metrics.tap)
            HStack(alignment: .firstTextBaseline, spacing: 8) {
                divider
                LessonCrumbButton(text: location.department.name.undashed) {
                    onOpen(.department(location.department.id))
                }
                .accessibilityLabel("Department: \(location.department.name)")
            }
            HStack(alignment: .firstTextBaseline, spacing: 8) {
                divider
                LessonCrumbButton(text: location.module.title.undashed) {
                    onOpen(.module(location.module.id))
                }
                .accessibilityLabel("Module: \(location.module.title)")
            }
        }
        .padding(.vertical, -12)
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Breadcrumb")
    }

    private var divider: some View {
        Text(verbatim: "/")
            .lfText(.small, color: LF.Palette.lineStrong)
            .frame(minHeight: LF.Metrics.tap)
            .accessibilityHidden(true)
    }

    // MARK: The meta row

    private var meta: some View {
        let position = positionInModule
        return LessonFlowLayout(spacing: 20, lineSpacing: 0, alignment: .center) {
            if let readingMinutes {
                Label {
                    Text("\(readingMinutes) min read")
                } icon: {
                    Image(systemName: "clock")
                        .font(.system(size: 15, weight: .medium))
                }
                .labelStyle(LessonMetaLabelStyle())
                .lfText(.small)
                .frame(minHeight: LF.Metrics.tap)
                .accessibilityElement(children: .ignore)
                .accessibilityLabel("Reading time, \(readingMinutes) minute\(LessonText.plural(readingMinutes))")
            }
            LabelText("Lesson \(position.index) of \(position.count)")
                .frame(minHeight: LF.Metrics.tap)
                .accessibilityLabel("Lesson \(position.index) of \(position.count) in \(location.module.title)")
            if isPending {
                PitChip("Saved, will sync", tone: .go)
                    .fixedSize()
                    .accessibilityLabel("Saved on this device, will sync")
            } else if isCompleted {
                PitChip("Done", tone: .go)
                    .fixedSize()
            }
            if hasVideo {
                Button(action: onWatch) {
                    Label("Watch it narrated", systemImage: "play.circle")
                        .labelStyle(LessonMetaLabelStyle())
                }
                .buttonStyle(PitTextLinkStyle(tone: .go, small: true, arrow: nil))
                .accessibilityHint("Scrolls to the video version of this lesson")
            }
        }
    }

    // MARK: The finish control

    @ViewBuilder
    private var finishButton: some View {
        if isCompleted {
            Button(isPending ? "Saved, will sync" : "Completed", action: onFinish)
                .buttonStyle(.lineSmall)
                .accessibilityHint("Shows the done card at the end of the lesson")
        } else {
            Button(hasQuiz ? "Take the quiz" : "Mark complete", action: onFinish)
                .buttonStyle(.inkSmall)
                .accessibilityHint(hasQuiz ? "Jumps to the quiz at the end of the lesson" : "Jumps to the end of the lesson")
        }
    }
}

/// The meta row's icon and words, 8 apart, the icon in the words' colour.
private struct LessonMetaLabelStyle: LabelStyle {
    func makeBody(configuration: Configuration) -> some View {
        HStack(spacing: 8) {
            configuration.icon
                .accessibilityHidden(true)
            configuration.title
        }
    }
}

/// A crumb that opens its page: `small` muted, ink and underlined under a pointer, 44pt tall.
private struct LessonCrumbButton: View {
    let text: String
    let action: () -> Void
    @State private var hovering = false

    var body: some View {
        Button(action: action) {
            Text(text)
                .lfText(.small, color: hovering ? LF.Palette.ink : LF.Palette.muted)
                .underline(hovering, color: LF.Palette.ink)
                .multilineTextAlignment(.leading)
                .frame(minHeight: LF.Metrics.tap)
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .onHover { hovering = $0 }
        #if os(macOS)
        .pointerStyle(.link)
        #else
        .hoverEffectDisabled()
        #endif
    }
}

/// Two equal columns, filled left to right and top to bottom; each row is as tall as the
/// taller of its two and both sit at its top. The laptop deck's headings.
struct LessonPairsLayout: Layout {
    var spacing: CGFloat = 24
    var lineSpacing: CGFloat = 16

    private func columnWidth(_ width: CGFloat) -> CGFloat {
        max(0, (width - spacing) / 2)
    }

    private func rowHeights(_ subviews: Subviews, column: CGFloat) -> [CGFloat] {
        stride(from: 0, to: subviews.count, by: 2).map { start in
            (start..<min(start + 2, subviews.count))
                .map { subviews[$0].sizeThatFits(ProposedViewSize(width: column, height: nil)).height }
                .max() ?? 0
        }
    }

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let width = proposal.width ?? 2 * (subviews.map { $0.sizeThatFits(.unspecified).width }.max() ?? 0) + spacing
        let heights = rowHeights(subviews, column: columnWidth(width))
        let height = heights.reduce(0, +) + lineSpacing * CGFloat(max(0, heights.count - 1))
        return CGSize(width: width, height: height)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        let column = columnWidth(bounds.width)
        var y = bounds.minY
        for (row, height) in rowHeights(subviews, column: column).enumerated() {
            for side in 0..<2 {
                let index = row * 2 + side
                guard index < subviews.count else { break }
                subviews[index].place(
                    at: CGPoint(x: bounds.minX + CGFloat(side) * (column + spacing), y: y),
                    anchor: .topLeading,
                    proposal: ProposedViewSize(width: column, height: nil)
                )
            }
            y += height + lineSpacing
        }
    }
}
