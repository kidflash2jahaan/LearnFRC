import SwiftUI
import WidgetKit

/// "Up next and this week": the next lesson and the week on one page, for the bigger sizes
/// (iPhone and iPad large, iPad and Mac extra large and, from iOS and macOS 27, extra large
/// portrait). Two sections split by a 1pt rule: "Up next" opens the lesson, "This week" opens
/// the app's home screen.
struct OverviewWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: LearnFRCWidgetKind.overview, provider: SnapshotProvider()) { entry in
            OverviewEntryView(entry: entry)
        }
        .configurationDisplayName("Up next and this week")
        .description("Your next lesson and this week's lessons in one place.")
        .supportedFamilies(Self.families)
        .contentMarginsDisabled()
    }

    static var families: [WidgetFamily] {
        var families: [WidgetFamily] = [.systemLarge, .systemExtraLarge]
        if #available(iOS 27.0, macOS 27.0, *) {
            families.append(.systemExtraLargePortrait)
        }
        return families
    }
}

struct OverviewEntryView: View {
    let entry: LearnFRCEntry

    @Environment(\.widgetFamily) private var family

    var body: some View {
        OverviewContent(entry: entry, family: family)
            .pitStyled()
            .widgetURL(WidgetSnapshot.homeURL)
            .containerBackground(for: .widget) { WidgetPit.Palette.ground }
    }
}

struct OverviewContent: View {
    /// How the page is laid out: large is one page, extra large the two sections side by
    /// side, extra large portrait the two stacked.
    enum Layout: Sendable, Hashable {
        case page, spread, stack

        init(_ family: WidgetFamily) {
            if family == .systemExtraLarge {
                self = .spread
            } else if #available(iOS 27.0, macOS 27.0, *), family == .systemExtraLargePortrait {
                self = .stack
            } else {
                self = .page
            }
        }
    }

    let entry: LearnFRCEntry
    let layout: Layout

    init(entry: LearnFRCEntry, family: WidgetFamily) {
        self.init(entry: entry, layout: Layout(family))
    }

    init(entry: LearnFRCEntry, layout: Layout) {
        self.entry = entry
        self.layout = layout
    }

    @Environment(\.widgetContentMargins) private var margins
    @Environment(\.pitStyle) private var style

    private var upNext: UpNext { entry.upNext }
    private var snapshot: WidgetSnapshot { entry.snapshot }

    var body: some View {
        Group {
            switch layout {
            case .spread:
                VStack(alignment: .leading, spacing: 0) {
                    HStack(alignment: .top, spacing: 24) {
                        upNextSection(titleSize: 26, lines: 3, roomy: true)
                        WidgetRule(axis: .vertical)
                        weekSection(figureSize: 52, cellHeight: 34, roomy: true)
                    }
                    // The rule runs as tall as the taller section, not the whole widget.
                    .fixedSize(horizontal: false, vertical: true)
                    Spacer(minLength: 12)
                    footer(wordmark: true)
                }
            case .stack:
                VStack(alignment: .leading, spacing: 0) {
                    upNextSection(titleSize: 26, lines: 3, roomy: true)
                    WidgetRule()
                        .padding(.vertical, 18)
                    weekSection(figureSize: 52, cellHeight: 34, roomy: true)
                    Spacer(minLength: 12)
                    footer(wordmark: false)
                }
            case .page:
                // The foot goes first if a long title and a full week need the room.
                ViewThatFits(in: .vertical) {
                    largePage(showsFooter: true)
                    largePage(showsFooter: false)
                }
            }
        }
        .padding(margins.scaled(0.9, min: 14))
        .dynamicTypeSize(...DynamicTypeSize.xLarge)
    }

    private func largePage(showsFooter: Bool) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            upNextSection(titleSize: 20, lines: 2, roomy: false)
                .fixedSize(horizontal: false, vertical: true)
            WidgetRule()
                .padding(.vertical, 14)
            weekSection(figureSize: 40, cellHeight: 24, roomy: false)
            Spacer(minLength: 8)
            if showsFooter {
                footer(wordmark: true)
            }
        }
    }

    // MARK: Up next

    private func upNextSection(titleSize: CGFloat, lines: Int, roomy: Bool) -> some View {
        WidgetLink(destination: upNext.url) {
            VStack(alignment: .leading, spacing: 0) {
                HStack(alignment: .firstTextBaseline) {
                    WidgetLabel(upNext.isPlaceholder ? upNext.kicker : (upNext.isFirst ? "Start here" : "Up next"),
                                color: style.ink)
                    Spacer(minLength: 8)
                    if let minutes = upNext.minutesText {
                        WidgetLabel(minutes)
                    }
                }
                Text(upNext.title)
                    .widgetTitle(titleSize, relativeTo: .title3)
                    .foregroundStyle(style.ink)
                    .lineLimit(lines)
                    .minimumScaleFactor(0.8)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.top, roomy ? 10 : 6)
                HStack(alignment: .center, spacing: 12) {
                    VStack(alignment: .leading, spacing: 3) {
                        if !upNext.department.isEmpty {
                            HStack(spacing: 7) {
                                WidgetLED(on: true, size: 8)
                                WidgetLabel(upNext.department)
                                    .lineLimit(1)
                            }
                        }
                        if roomy, !upNext.module.isEmpty {
                            WidgetLabel(upNext.module, size: 12)
                                .lineLimit(1)
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    GoButtonFace(title: upNext.action, size: roomy ? 16 : 15)
                }
                .padding(.top, roomy ? 16 : 10)
            }
            .frame(maxWidth: .infinity, alignment: .topLeading)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(upNext.spokenSummary)
        .accessibilityAddTraits(.isLink)
    }

    // MARK: This week

    private func weekSection(figureSize: CGFloat, cellHeight: CGFloat, roomy: Bool) -> some View {
        let week = entry.week
        return WidgetLink(destination: WidgetSnapshot.homeURL) {
            VStack(alignment: .leading, spacing: 0) {
                HStack(alignment: .center) {
                    WidgetLabel(week.windowTitle, color: style.ink)
                    Spacer(minLength: 8)
                    if week.isCleared {
                        WidgetChip("Goal met")
                    }
                }
                HStack(alignment: .bottom, spacing: 18) {
                    VStack(alignment: .leading, spacing: 2) {
                        WidgetFigure(value: week.filled, goal: week.goal, size: figureSize)
                        WidgetLabel(week.lessonsLabel)
                            .lineLimit(1)
                            .minimumScaleFactor(0.8)
                    }
                    .fixedSize()
                    .accessibilityElement(children: .ignore)
                    .accessibilityLabel(week.spokenSummary)
                    WeekPips(days: week.days, cellHeight: cellHeight, spacing: roomy ? 7 : 5, showsLetters: true)
                }
                .padding(.top, roomy ? 14 : 8)
                Text(week.note)
                    .font(WidgetFonts.body(roomy ? 16 : 14, relativeTo: .subheadline))
                    .foregroundStyle(style.muted)
                    .lineLimit(2)
                    .minimumScaleFactor(0.8)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.top, roomy ? 14 : 10)
                if roomy, !records.isEmpty {
                    WidgetLabel(records)
                        .lineLimit(1)
                        .minimumScaleFactor(0.8)
                        .padding(.top, 8)
                }
            }
            .frame(maxWidth: .infinity, alignment: .topLeading)
        }
    }

    // MARK: Foot

    /// The small wordmark (large and extra large), the account's level, and the records.
    private func footer(wordmark: Bool) -> some View {
        HStack(alignment: .center, spacing: 10) {
            if wordmark {
                WidgetWordmark(height: 14)
            }
            Spacer(minLength: 8)
            if let line = footLine {
                WidgetLabel(line)
                    .lineLimit(1)
                    .minimumScaleFactor(0.8)
            }
        }
    }

    /// "Level 3, 245 XP" when signed in; otherwise the records, once they exist (a new
    /// account never reads a row of zeros).
    private var footLine: String? {
        if snapshot.signedIn { return "Level \(snapshot.level), \(snapshot.xp) XP" }
        return records.isEmpty ? nil : records
    }

    private var records: String {
        var parts: [String] = []
        let total = snapshot.completedTotal
        if total > 0 { parts.append("\(total) \(total == 1 ? "lesson" : "lessons") all time") }
        if entry.week.onDevice { parts.append("counted on this device") }
        let line = parts.joined(separator: ", ")
        return line.prefix(1).uppercased() + line.dropFirst()
    }
}

// MARK: - Previews

#Preview("Large", as: .systemLarge) {
    OverviewWidget()
} timeline: {
    WidgetPreviewData.entry(WidgetPreviewData.sample)
    WidgetPreviewData.entry(WidgetPreviewData.empty)
    WidgetPreviewData.entry(WidgetPreviewData.goalMet)
    WidgetPreviewData.entry(WidgetPreviewData.firstWeekGuest)
    WidgetPreviewData.entry(WidgetPreviewData.sample, daysLater: 6)
}

#Preview("Extra large", as: .systemExtraLarge) {
    OverviewWidget()
} timeline: {
    WidgetPreviewData.entry(WidgetPreviewData.sample)
    WidgetPreviewData.entry(WidgetPreviewData.goalMet)
    WidgetPreviewData.entry(WidgetPreviewData.empty)
}
