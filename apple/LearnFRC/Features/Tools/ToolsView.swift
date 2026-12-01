import SwiftUI

/// The FRC calculators, like learnfrc.com/tools: a type-led hero with the robot still beside it
/// from regular width, then the six as full-width rows (the tool's name, the question it
/// answers, what falls out the other end), and the note on how far to trust a number.
struct ToolsView: View {
    private var webURL: URL { AppConfig.webBase.appending(path: "tools") }

    var body: some View {
        LearnScrollPage(title: "Tools", place: .route(.tools)) { layout, _ in
            Group {
                header(layout)
                    .learnColumn(layout, spread: true)
                    .padding(.top, 20)

                list(layout)
                    .learnColumn(layout, spread: true)
                    .padding(.top, 48)

                ToolNote(kicker: "Before you trust a number",
                         text: "Figures track the 2025-26 season and current vendor pricing. FIRST revises fees and wiring rules most years, so check the current Game Manual before an event. None of these tools is a substitute for inspection.")
                    .learnColumn(layout)
                    .padding(.top, 48)
            }
            .pitWidth(layout.column.contentWidth)
        }
        .toolbar {
            ToolbarItem(placement: .primaryAction) {
                ShareLink(item: webURL, subject: Text("Free FRC Tools & Calculators")) {
                    Label("Share", systemImage: "square.and.arrow.up")
                }
            }
        }
        .learnHandoff(webURL, place: .route(.tools))
    }

    private func header(_ layout: LearnLayout) -> some View {
        ToolHero(layout: layout, still: .robotMechanism, ratio: 4 / 3, spreads: true) {
            VStack(alignment: .leading, spacing: 0) {
                ToolTitle(text: "Six calculators for robot math")
                    .frame(maxWidth: 560, alignment: .leading)
                ToolLead(text: "Put in your own numbers and get the answer at the build table. Every default comes from an official FIRST page or a vendor spec sheet, and the source is printed next to the number.")
                Text("Nothing here needs an account.")
                    .lfText(.small)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.top, 20)
            }
        }
    }

    @ViewBuilder
    private func list(_ layout: LearnLayout) -> some View {
        let tools = ToolCatalog.all
        if let pages = layout.pages {
            // iPhone Duo's two pages: half the rows on each, the gap on the crease.
            let half = (tools.count + 1) / 2
            LearnSpread(pages: pages) {
                rows(Array(tools.prefix(half)), wide: false)
            } trailing: {
                rows(Array(tools.dropFirst(half)), wide: false)
            }
        } else {
            rows(tools, wide: layout.column.isRegular)
        }
    }

    private func rows(_ tools: [ToolInfo], wide: Bool) -> some View {
        PitRows {
            ForEach(tools) { tool in
                NavigationLink(value: AppRoute.tool(tool.slug)) {
                    ToolIndexRow(tool: tool, wide: wide)
                }
                .buttonStyle(.row)
                .accessibilityLabel(tool.title)
                .accessibilityValue(tool.ask)
                .accessibilityHint(tool.body)
            }
        }
    }
}

/// One calculator in the list: its name as an h3 (underlined under a pointer), the question
/// and what it gives, and an arrow. In the site's columns (4, 7, 1) from regular width,
/// stacked with the arrow trailing on a phone.
private struct ToolIndexRow: View {
    let tool: ToolInfo
    let wide: Bool

    @Environment(\.pitHovered) private var hovered

    private var title: some View {
        Text(tool.title)
            .underline(hovered)
            .lfText(.h3)
            .multilineTextAlignment(.leading)
            .fixedSize(horizontal: false, vertical: true)
    }

    private var words: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(tool.ask)
                .font(LF.Fonts.body(17, weight: .medium, relativeTo: .body))
                .lineHeight(.multiple(factor: 1.35))
                .foregroundStyle(LF.Palette.ink)
                .multilineTextAlignment(.leading)
                .fixedSize(horizontal: false, vertical: true)
            Text(tool.body)
                .lfText(.small)
                .multilineTextAlignment(.leading)
                .fixedSize(horizontal: false, vertical: true)
                .learnMeasure(60)
        }
    }

    private var arrow: some View {
        PitArrow(.forward)
            .foregroundStyle(hovered ? LF.Palette.ink : LF.Palette.muted)
            .padding(.top, 6)
    }

    var body: some View {
        Group {
            if wide {
                ToolGridRow(spans: [4, 7, 1], spacing: 24) {
                    title.frame(maxWidth: .infinity, alignment: .leading)
                    words.frame(maxWidth: .infinity, alignment: .leading)
                    arrow.frame(maxWidth: .infinity, alignment: .trailing)
                }
            } else {
                HStack(alignment: .top, spacing: 16) {
                    VStack(alignment: .leading, spacing: 8) {
                        title
                        words
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    arrow
                }
            }
        }
        .padding(.vertical, 18)
    }
}

/// One calculator by its website slug. A slug the app doesn't know gets a plain note and
/// the way back to the six that exist.
struct ToolView: View {
    let slug: String

    var body: some View {
        switch slug.lowercased() {
        case ToolCatalog.budget: BudgetView()
        case ToolCatalog.gearRatio: GearRatioView()
        case ToolCatalog.wireGauge: WireGaugeView()
        case ToolCatalog.tipping: TippingView()
        case ToolCatalog.currentBudget: CurrentBudgetView()
        case ToolCatalog.deflection: DeflectionView()
        default: ToolNotFoundView(slug: slug)
        }
    }
}

/// A tool link from a newer site or an old bookmark that this version doesn't have.
private struct ToolNotFoundView: View {
    let slug: String

    var body: some View {
        LearnScrollPage(title: "Tool", place: .route(.tool(slug))) { layout, _ in
            VStack(alignment: .leading, spacing: 0) {
                Text("There's no calculator here by that name.")
                    .lfText(.h2)
                    .fixedSize(horizontal: false, vertical: true)
                PitNotice(kind: .info,
                          title: "Not in this version",
                          message: "It may have moved, or it's newer than this copy of the app. The six calculators that are here all work without an account.") {
                    NavigationLink(value: AppRoute.tools) {
                        Text("See all six calculators")
                    }
                }
                .learnMeasure(60)
                .padding(.top, 20)
            }
            .learnColumn(layout)
            .pitWidth(layout.column.contentWidth)
            .padding(.top, 24)
        }
    }
}

#Preview("Tools, iPhone", traits: .fixedLayout(width: 393, height: 1900)) {
    NavigationStack { ToolsView() }
        .appEnvironment(.preview)
}

#Preview("Tools, iPad, dark", traits: .fixedLayout(width: 1024, height: 1300)) {
    NavigationStack { ToolsView() }
        .appEnvironment(.preview)
        .environment(\.colorScheme, .dark)
}

#Preview("Tools, AX3", traits: .fixedLayout(width: 393, height: 2600)) {
    NavigationStack { ToolsView() }
        .appEnvironment(.preview)
        .environment(\.dynamicTypeSize, .accessibility3)
}

#Preview("Tool not found", traits: .fixedLayout(width: 393, height: 700)) {
    NavigationStack { ToolView(slug: "frc-flux-capacitor") }
        .appEnvironment(.preview)
}

#if DEBUG
#Preview("Tools, Duo book, whole page", traits: .fixedLayout(width: 867, height: 2000)) {
    NavigationStack { ToolsView() }
        .appEnvironment(.preview)
        .previewFold(.previewBook)
}
#endif
