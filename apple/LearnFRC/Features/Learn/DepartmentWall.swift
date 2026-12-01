import SwiftUI

// The department tiles: every department as a linked card with its pictogram, the way
// /guides draws them. Four across from 1024pt of content, three from 640pt, two on a phone.
// Larger text drops columns: no tile is ever narrower than its words need.

/// The tiles, in a grid, each opening its department. `extra` is one more cell after the last
/// department (the guides page's ink tile).
struct LearnDepartmentWall<Extra: View>: View {
    let departments: [Department]
    let layout: LearnLayout
    @ViewBuilder var extra: Extra

    @Environment(\.pitMetrics) private var metrics
    /// The narrowest a tile may be: 132pt at the default text size, growing with Dynamic
    /// Type, so the grid drops a column once a tile would be narrower than its words.
    @ScaledMetric(relativeTo: .body) private var minimumCardWidth: CGFloat = 132

    init(departments: [Department], layout: LearnLayout, @ViewBuilder extra: () -> Extra) {
        self.departments = departments
        self.layout = layout
        self.extra = extra()
    }

    private var spacing: CGFloat { layout.contentWidth >= LF.Metrics.regularColumn ? metrics.cardGap : 12 }

    private var columns: Int {
        let width = layout.contentWidth
        var count = width >= 1024 ? 4 : (width >= LF.Metrics.regularColumn ? 3 : 2)
        while count > 1, (width - spacing * CGFloat(count - 1)) / CGFloat(count) < minimumCardWidth {
            count -= 1
        }
        return count
    }

    var body: some View {
        LearnGridLayout(columns: columns, spacing: spacing, rowSpacing: spacing) {
            ForEach(departments) { department in
                LearnDepartmentCardLink(department: department)
            }
            extra
        }
    }
}

extension LearnDepartmentWall where Extra == EmptyView {
    init(departments: [Department], layout: LearnLayout) {
        self.init(departments: departments, layout: layout) { EmptyView() }
    }
}

/// One department tile, as the link into it.
struct LearnDepartmentCardLink: View {
    let department: Department

    @Environment(ProgressStore.self) private var progress
    @Environment(AccountStore.self) private var account

    var body: some View {
        let counts = progress.departmentProgress(department)
        let tracked = account.isSignedIn || progress.completedTotal > 0
        NavigationLink(value: AppRoute.department(department.id)) {
            LearnDepartmentCard(department: department, done: counts.done, total: counts.total, tracked: tracked)
        }
        .buttonStyle(.tile)
        .accessibilityLabel(department.name)
        .accessibilityValue(accessibilityValue(done: counts.done, total: counts.total, tracked: tracked))
        .accessibilityHint(department.tagline ?? "")
    }

    private func accessibilityValue(done: Int, total: Int, tracked: Bool) -> String {
        var parts = [LearnFormat.plural(department.modules.count, "module", "modules"),
                     LearnFormat.plural(department.lessonCount, "lesson", "lessons")]
        if tracked {
            parts.append(total > 0 && done >= total ? "finished" : "\(done) of \(total) done")
        }
        return parts.joined(separator: ", ")
    }
}

/// The tile face (the site's department tile): the pictogram top leading and the arrow top
/// trailing, the name, the lesson count, the tagline on a wide column, and for anyone who has
/// started, a meter with the percent beside it ("Finished" once every lesson is done).
struct LearnDepartmentCard: View {
    let department: Department
    let done: Int
    let total: Int
    let tracked: Bool

    @Environment(\.pitRegular) private var regular

    private var fraction: Double { total > 0 ? Double(done) / Double(total) : 0 }
    private var isComplete: Bool { total > 0 && done >= total }

    /// "12 lessons", and on a wide column ", 3 modules" after it (phones keep it to one line).
    private var size: String {
        guard department.lessonCount > 0 else { return "No lessons yet" }
        let lessons = LearnFormat.plural(department.lessonCount, "lesson", "lessons")
        guard regular, department.modules.count > 0 else { return lessons }
        return "\(lessons), \(LearnFormat.plural(department.modules.count, "module", "modules"))"
    }

    var body: some View {
        PitCard(linked: true, arrow: regular) {
            VStack(alignment: .leading, spacing: 0) {
                DeptPictogram(slug: department.slug, size: regular ? 52 : 44)
                // The name sits a fixed step under the pictogram, so names line up across a row.
                Text(department.name)
                    .font(LF.Fonts.body(regular ? 17 : 15.5, weight: .medium, relativeTo: .headline))
                    .lineHeight(.multiple(factor: 1.25))
                    .foregroundStyle(LF.Palette.ink)
                    .multilineTextAlignment(.leading)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.top, regular ? 20 : 16)
                    .padding(.trailing, regular ? 24 : 0)
                    .accessibilityAddTraits(.isHeader)
                Text(size)
                    .lfText(.small)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.top, 2)
                if regular, let tagline = department.tagline, !tagline.isEmpty {
                    Text(HomeCopy.plain(tagline))
                        .lfText(.small)
                        .multilineTextAlignment(.leading)
                        .lineLimit(2)
                        .padding(.top, 8)
                }
                // The meter sits on the tile's floor, so meters line up across a row.
                Spacer(minLength: 0)
                if tracked && isComplete {
                    DoneMark(title: "Finished")
                        .padding(.top, 16)
                } else if done > 0 {
                    HStack(spacing: 12) {
                        MeterBar(fraction: fraction, style: .slim)
                        Text("\(Int((fraction * 100).rounded()))%")
                            .font(LF.Fonts.display(15, relativeTo: .subheadline).monospacedDigit())
                            .foregroundStyle(LF.Palette.muted)
                            .fixedSize()
                    }
                    .padding(.top, 16)
                    .accessibilityHidden(true)
                }
            }
            .frame(maxWidth: .infinity, minHeight: (regular ? 168 : 136) - 2 * LF.Metrics.cardPadding,
                   maxHeight: .infinity, alignment: .topLeading)
        }
    }
}

// MARK: - The grid

/// Equal columns with every cell in a row as tall as the tallest, so tiles line up (the
/// site's CSS grid). An odd last cell keeps its column's width.
struct LearnGridLayout: Layout {
    var columns: Int
    var spacing: CGFloat
    var rowSpacing: CGFloat

    private func cellWidth(in total: CGFloat) -> CGFloat {
        let count = CGFloat(max(1, columns))
        return max(0, (total - spacing * (count - 1)) / count)
    }

    private func rows(_ subviews: Subviews, width total: CGFloat) -> [(range: Range<Int>, height: CGFloat)] {
        let perRow = max(1, columns)
        let width = cellWidth(in: total)
        return stride(from: 0, to: subviews.count, by: perRow).map { start in
            let range = start..<min(start + perRow, subviews.count)
            let height = range.map {
                subviews[$0].sizeThatFits(ProposedViewSize(width: width, height: nil)).height
            }.max() ?? 0
            return (range, height)
        }
    }

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let total = proposal.width ?? 360
        let measured = rows(subviews, width: total)
        let height = measured.reduce(0) { $0 + $1.height } + rowSpacing * CGFloat(max(0, measured.count - 1))
        return CGSize(width: total, height: height)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        let width = cellWidth(in: bounds.width)
        var y = bounds.minY
        for row in rows(subviews, width: bounds.width) {
            var x = bounds.minX
            for index in row.range {
                subviews[index].place(at: CGPoint(x: x, y: y), anchor: .topLeading,
                                      proposal: ProposedViewSize(width: width, height: row.height))
                x += width + spacing
            }
            y += row.height + rowSpacing
        }
    }
}

// MARK: - Previews

#Preview("Tiles, iPhone", traits: .fixedLayout(width: 393, height: 1100)) {
    NavigationStack {
        ScrollView {
            LearnDepartmentWall(departments: LearnPreviewCatalog.wallDepartments,
                                layout: LearnLayout(width: 393))
                .learnColumn(LearnLayout(width: 393))
                .padding(.vertical, 24)
        }
        .groundBackground()
    }
    .appEnvironment(LearnPreviewCatalog.model())
}

#Preview("Tiles, iPad, dark", traits: .fixedLayout(width: 1180, height: 900)) {
    NavigationStack {
        ScrollView {
            LearnDepartmentWall(departments: LearnPreviewCatalog.wallDepartments,
                                layout: LearnLayout(width: 1180))
                .learnColumn(LearnLayout(width: 1180))
                .padding(.vertical, 24)
                .pitWidth(LearnLayout(width: 1180).contentWidth)
        }
        .groundBackground()
    }
    .appEnvironment(LearnPreviewCatalog.model())
    .environment(\.colorScheme, .dark)
}
