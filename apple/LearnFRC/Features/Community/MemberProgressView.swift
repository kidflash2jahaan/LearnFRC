import SwiftUI

/// Each person's progress, department by department (the site's `_member-progress.tsx`).
///
/// One fold per teammate, each a surface box with a disclosure header. Closed, it's a name,
/// an overall figure and a strip of small cells, one per department, filled from the bottom by
/// how much of it they've done, so a coach can scan the whole team for gaps without opening
/// anything. Open, it lists the departments they've started (bar, furthest lesson, next
/// lesson), then the ones they haven't touched in one line. Your own fold starts open.
struct MemberProgressList: View {
    let members: [TeamMember]
    let layout: CommunityLayout

    @State private var open: Set<String>

    init(members: [TeamMember], layout: CommunityLayout) {
        self.members = members
        self.layout = layout
        _open = State(initialValue: Set(members.filter(\.isYou).map(\.id)))
    }

    var body: some View {
        LazyVStack(alignment: .leading, spacing: 12) {
            ForEach(members) { member in
                MemberProgressFold(
                    member: member,
                    isOpen: Binding(
                        get: { open.contains(member.id) },
                        set: { isOpen in
                            if isOpen { open.insert(member.id) } else { open.remove(member.id) }
                        }
                    ),
                    layout: layout
                )
            }
        }
    }
}

struct MemberProgressFold: View {
    let member: TeamMember
    @Binding var isOpen: Bool
    let layout: CommunityLayout

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    @Environment(\.pitMetrics) private var metrics

    private var total: Int { member.depts.reduce(0) { $0 + $1.total } }
    private var percent: Int { CommunityFormat.percent(member.completed, of: total) }
    private var started: [MemberDeptProgress] {
        member.depts.filter { $0.completed > 0 }.sorted { $0.fraction > $1.fraction }
    }
    private var untouched: [MemberDeptProgress] { member.depts.filter { $0.completed == 0 } }

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Button {
                Haptics.select()
                withAnimation(reduceMotion ? LF.Motion.reduced : LF.Motion.accordion) { isOpen.toggle() }
            } label: {
                header
            }
            .buttonStyle(.plain)
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(headerAccessibilityLabel)
            .accessibilityValue(isOpen ? "Expanded" : "Collapsed")
            .accessibilityHint(isOpen ? "Hides their departments" : "Shows where they are in each department")
            .accessibilityAddTraits(.isButton)

            if isOpen {
                Rule()
                details
                    .padding(.horizontal, metrics.cardPadding)
                    .padding(.top, 20)
                    .padding(.bottom, metrics.cardPadding)
                    .transition(.opacity)
            }
        }
        .background { PitBoxBackground(radius: LF.Radius.l) }
        .clipShape(RoundedRectangle(cornerRadius: LF.Radius.l, style: .continuous))
    }

    // MARK: Header

    private var header: some View {
        Group {
            if layout.isRegular && !dynamicTypeSize.isAccessibilitySize {
                HStack(alignment: .center, spacing: 20) {
                    identity.frame(maxWidth: .infinity, alignment: .leading)
                    cells
                    toggleLabel
                }
            } else {
                // The name, chip and count on one line beside the toggle when they fit whole;
                // otherwise (a long name, the largest text sizes) each on its own line, so
                // nothing is cut short or broken mid-word.
                ViewThatFits(in: .horizontal) {
                    VStack(alignment: .leading, spacing: 12) {
                        HStack(alignment: .center, spacing: 12) {
                            identity.fixedSize()
                            Spacer(minLength: 0)
                            toggleLabel
                        }
                        cells
                    }
                    stackedHeader
                }
            }
        }
        .padding(.horizontal, metrics.cardPadding)
        .padding(.vertical, 14)
        .frame(minHeight: 72)
        .contentShape(Rectangle())
    }

    private var stackedHeader: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack(alignment: .center, spacing: 12) {
                CommunityAvatar(name: member.username, imageURL: member.avatarURL, isYou: member.isYou, size: 40)
                Spacer(minLength: 8)
                toggleLabel
            }
            VStack(alignment: .leading, spacing: 6) {
                Text(member.username)
                    .font(LF.Fonts.body(16, weight: .medium, relativeTo: .callout))
                    .foregroundStyle(LF.Palette.ink)
                    .lineLimit(1)
                    .minimumScaleFactor(0.5)
                if member.isYou { PitChip("You", tone: .ink) }
                Text(countLine)
                    .lfText(.small)
                    .monospacedDigit()
                    .fixedSize(horizontal: false, vertical: true)
            }
            cells
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private var countLine: String { "\(member.completed) of \(total) lessons, \(percent)%" }

    private var identity: some View {
        HStack(spacing: 12) {
            CommunityAvatar(name: member.username, imageURL: member.avatarURL, isYou: member.isYou, size: 40)
            VStack(alignment: .leading, spacing: 3) {
                HStack(spacing: 8) {
                    Text(member.username)
                        .font(LF.Fonts.body(16, weight: .medium, relativeTo: .callout))
                        .foregroundStyle(LF.Palette.ink)
                        .lineLimit(1)
                    if member.isYou { PitChip("You", tone: .ink) }
                }
                Text(countLine)
                    .lfText(.small)
                    .monospacedDigit()
            }
        }
    }

    /// One small cell per department, filled from the bottom.
    private var cells: some View {
        HStack(spacing: 4) {
            ForEach(member.depts) { dept in
                MemberDeptCell(fraction: dept.fraction)
                    .help("\(dept.name): \(dept.completed) of \(dept.total)")
            }
        }
        .accessibilityHidden(true)
    }

    private var toggleLabel: some View {
        HStack(spacing: 6) {
            Text(isOpen ? "Close" : "Open")
                .font(LF.Fonts.body(14, weight: .medium, relativeTo: .subheadline))
                .foregroundStyle(LF.Palette.muted)
            Image(systemName: "chevron.down")
                .font(.system(size: 15, weight: .medium))
                .foregroundStyle(LF.Palette.muted)
                .rotationEffect(.degrees(isOpen ? 180 : 0))
        }
        .frame(minHeight: LF.Metrics.tap)
        .accessibilityHidden(true)
    }

    private var headerAccessibilityLabel: String {
        let depts = member.depts
            .map { "\($0.name) \(CommunityFormat.percent($0.completed, of: $0.total)) percent" }
            .joined(separator: ", ")
        return "\(member.username)\(member.isYou ? ", you" : ""), \(member.completed) of \(total) lessons, \(percent) percent. By department: \(depts)"
    }

    // MARK: Details

    @ViewBuilder
    private var details: some View {
        VStack(alignment: .leading, spacing: 20) {
            if started.isEmpty {
                Text(member.isYou ? "You haven't finished a lesson yet." : "\(member.username) hasn't finished a lesson yet.")
                    .font(LF.Fonts.body(15, relativeTo: .callout))
                    .foregroundStyle(LF.Palette.muted)
                    .fixedSize(horizontal: false, vertical: true)
            } else {
                let columns = layout.isFull && !dynamicTypeSize.isAccessibilitySize
                    ? [GridItem(.flexible(), spacing: 32, alignment: .top), GridItem(.flexible(), spacing: 32, alignment: .top)]
                    : [GridItem(.flexible(), alignment: .top)]
                LazyVGrid(columns: columns, alignment: .leading, spacing: 24) {
                    ForEach(started) { dept in
                        MemberDeptBlock(dept: dept)
                    }
                }
            }
            if !untouched.isEmpty && !started.isEmpty {
                Text("Not started yet: \(untouched.map(\.name).joined(separator: ", "))")
                    .lfText(.small)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
    }
}

/// One department's cell in a fold's strip: `sunk` with a 1pt line, `go` from the bottom by
/// how much is done (with a `goInk` edge under Increase Contrast).
private struct MemberDeptCell: View {
    let fraction: Double

    @Environment(\.colorSchemeContrast) private var contrast

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: LF.Radius.quizPip, style: .continuous)
        ZStack(alignment: .bottom) {
            LF.Palette.sunk
            GeometryReader { proxy in
                Rectangle()
                    .fill(LF.Palette.go)
                    .overlay {
                        if contrast == .increased && fraction > 0 {
                            Rectangle().strokeBorder(LF.Palette.goInk, lineWidth: 1)
                        }
                    }
                    .frame(height: proxy.size.height * min(max(fraction, 0), 1))
                    .frame(maxHeight: .infinity, alignment: .bottom)
            }
        }
        .frame(width: 10, height: 28)
        .clipShape(shape)
        .overlay { shape.strokeBorder(LF.Palette.line, lineWidth: 1) }
    }
}

/// One started department inside a fold: the bar, the furthest lesson, and the next one
/// (a link into the lesson when the catalog knows it), or the department finished.
struct MemberDeptBlock: View {
    let dept: MemberDeptProgress

    @Environment(CatalogStore.self) private var catalog

    private var percent: Int { CommunityFormat.percent(dept.completed, of: dept.total) }
    private var figure: String { "\(dept.completed) of \(dept.total), \(percent)%" }

    private var nextRoute: AppRoute? {
        guard let next = dept.next else { return nil }
        if let href = next.href, let route = catalog.route(forPath: href) { return route }
        // No link sent: find the lesson by its title inside that department.
        guard let department = catalog.department(slug: dept.slug) else { return nil }
        return catalog.lessons(in: department).first { $0.lesson.title == next.title }.map { .lesson($0.lesson.id) }
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            // The department's name and figure on one line when both fit whole; the figure
            // under the name otherwise, so the name is never cut to "Progr...".
            ViewThatFits(in: .horizontal) {
                HStack(alignment: .firstTextBaseline, spacing: 8) {
                    name.fixedSize()
                    Spacer(minLength: 4)
                    figureText.fixedSize()
                }
                VStack(alignment: .leading, spacing: 2) {
                    name.fixedSize(horizontal: false, vertical: true)
                    figureText
                }
            }
            MeterBar(fraction: dept.total > 0 ? Double(dept.completed) / Double(dept.total) : 0)
            if let furthest = dept.furthest {
                Text("Furthest: \(furthest.moduleTitle.map { "\($0), " } ?? "")\u{201C}\(furthest.title)\u{201D}")
                    .lfText(.small)
                    .fixedSize(horizontal: false, vertical: true)
            }
            if let next = dept.next {
                HStack(alignment: .firstTextBaseline, spacing: 4) {
                    Text("Next:")
                        .lfText(.small, color: LF.Palette.ink)
                    if let route = nextRoute {
                        NavigationLink(value: route) {
                            Text(next.title)
                                .font(LF.Fonts.body(14, weight: .medium, relativeTo: .subheadline))
                                .foregroundStyle(LF.Palette.goInk)
                                .underline(color: LF.Palette.goInk.opacity(0.32))
                                .multilineTextAlignment(.leading)
                                .frame(minHeight: LF.Metrics.tap, alignment: .leading)
                                .contentShape(Rectangle())
                        }
                        .buttonStyle(.plain)
                        .accessibilityLabel("Next lesson: \(next.title)")
                    } else {
                        Text(next.title)
                            .lfText(.small, color: LF.Palette.ink)
                    }
                }
            } else {
                DoneMark(title: "Department finished")
                    .padding(.top, 2)
            }
        }
        .accessibilityElement(children: .contain)
    }

    private var name: some View {
        Text(dept.name)
            .font(LF.Fonts.body(14, weight: .medium, relativeTo: .subheadline))
            .foregroundStyle(LF.Palette.ink)
    }

    private var figureText: some View {
        Text(figure)
            .lfText(.small)
            .monospacedDigit()
    }
}

#Preview("Progress folds, iPhone", traits: .fixedLayout(width: 393, height: 900)) {
    CommunityPreviewHost {
        ScrollView {
            MemberProgressList(members: PreviewData.team.members, layout: CommunityLayout(width: 393))
                .padding(16)
        }
        .groundBackground()
    }
    .environment(\.colorScheme, .light)
}

#Preview("Progress folds, iPad, dark", traits: .fixedLayout(width: 1024, height: 800)) {
    CommunityPreviewHost {
        ScrollView {
            MemberProgressList(members: PreviewData.team.members, layout: CommunityLayout(width: 1024))
                .padding(32)
        }
        .groundBackground()
    }
    .environment(\.colorScheme, .dark)
}
