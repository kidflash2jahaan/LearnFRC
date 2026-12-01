import SwiftUI
import WidgetKit

/// "Weekly goal": five lessons a week, written the way the site writes it. The count and the
/// seven days, the site's one-line note, and nothing that counts down or scores a gap.
/// Tapping opens the app's home screen, where the week lives.
struct WeeklyGoalWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: LearnFRCWidgetKind.weeklyGoal, provider: SnapshotProvider()) { entry in
            WeeklyGoalEntryView(entry: entry)
        }
        .configurationDisplayName("Weekly goal")
        .description("Your lessons this week, counted toward five, and the days you studied.")
        .supportedFamilies(Self.families)
        .contentMarginsDisabled()
    }

    static var families: [WidgetFamily] {
        #if os(iOS)
        [.systemSmall, .systemMedium, .accessoryCircular, .accessoryRectangular, .accessoryInline]
        #else
        [.systemSmall, .systemMedium]
        #endif
    }
}

struct WeeklyGoalEntryView: View {
    let entry: LearnFRCEntry

    @Environment(\.widgetFamily) private var family

    var body: some View {
        WeeklyGoalContent(entry: entry, family: family)
            .pitStyled()
            .widgetURL(WidgetSnapshot.homeURL)
            .containerBackground(for: .widget) {
                if family.isAccessory { Color.clear } else { WidgetPit.Palette.ground }
            }
    }
}

struct WeeklyGoalContent: View {
    let entry: LearnFRCEntry
    let family: WidgetFamily

    @Environment(\.widgetContentMargins) private var margins

    var body: some View {
        switch family {
        #if os(iOS)
        case .accessoryCircular:
            WeekCircular(week: entry.week)
                .dynamicTypeSize(...DynamicTypeSize.xLarge)
        case .accessoryRectangular:
            WeekRectangular(week: entry.week)
                .dynamicTypeSize(...DynamicTypeSize.xLarge)
        case .accessoryInline:
            WeekInline(week: entry.week)
        #endif
        case .systemSmall:
            WeekSmall(week: entry.week)
                .padding(margins.scaled(0.9, min: 12))
                .dynamicTypeSize(...DynamicTypeSize.xLarge)
        default:
            WeekMedium(week: entry.week)
                .padding(margins.scaled(0.9, min: 12))
                .dynamicTypeSize(...DynamicTypeSize.xLarge)
        }
    }
}

// MARK: - Small

/// The figure, what it counts and the seven days, like the site's week card. "Goal met" with
/// its lit LED once the week is made.
struct WeekSmall: View {
    let week: WeekStatus

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            if week.isCleared {
                WidgetChip("Goal met")
            }
            Spacer(minLength: 4)
            WidgetFigure(value: week.filled, goal: week.goal, size: 44)
            WidgetLabel(week.lessonsLabel)
                .lineLimit(2)
                .minimumScaleFactor(0.85)
                .fixedSize(horizontal: false, vertical: true)
                .padding(.top, 2)
            Spacer(minLength: 8)
            WeekPips(days: week.days)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(week.spokenSummary)
        .accessibilityValue(week.note)
    }
}

// MARK: - Medium

/// The figure on the left, the site's line and the seven days with their initials on the
/// right, split by a rule.
struct WeekMedium: View {
    let week: WeekStatus

    @Environment(\.pitStyle) private var style

    var body: some View {
        HStack(alignment: .top, spacing: 16) {
            VStack(alignment: .leading, spacing: 0) {
                if week.isCleared {
                    WidgetChip("Goal met")
                }
                Spacer(minLength: 6)
                WidgetFigure(value: week.filled, goal: week.goal, size: 44)
                WidgetLabel(week.lessonsLabel)
                    .lineLimit(2)
                    .minimumScaleFactor(0.85)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.top, 2)
            }
            .frame(width: 112, alignment: .leading)
            .frame(maxHeight: .infinity, alignment: .topLeading)
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(week.spokenSummary)

            WidgetRule(axis: .vertical)

            VStack(alignment: .leading, spacing: 0) {
                Text(week.note)
                    .widgetTitle(16, relativeTo: .subheadline)
                    .foregroundStyle(style.ink)
                    .lineLimit(2)
                    .minimumScaleFactor(0.8)
                    .fixedSize(horizontal: false, vertical: true)
                Spacer(minLength: 6)
                WeekPips(days: week.days, cellHeight: 10, spacing: 6, showsLetters: true)
                if week.onDevice {
                    WidgetLabel("Counted on this device", size: 11)
                        .lineLimit(1)
                        .padding(.top, 4)
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        }
    }
}

// MARK: - Lock Screen

#if os(iOS)
/// Lock Screen, circular: the system gauge (Lock Screen chrome, system tinted), "3 of 5" in it.
struct WeekCircular: View {
    let week: WeekStatus

    var body: some View {
        Gauge(value: Double(week.filled), in: 0...Double(max(week.goal, 1))) {
            Text("Week")
        } currentValueLabel: {
            Text(week.figure)
                .font(WidgetFonts.label(12, relativeTo: .body))
                .monospacedDigit()
                .minimumScaleFactor(0.5)
        }
        .gaugeStyle(.accessoryCircularCapacity)
        .widgetAccentable()
        .accessibilityLabel(week.spokenSummary)
    }
}

/// Lock Screen, rectangular: "3 of 5 this week" and seven dots.
struct WeekRectangular: View {
    let week: WeekStatus

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            HStack(alignment: .firstTextBaseline, spacing: 5) {
                Text(week.figure)
                    .font(WidgetFonts.display(16, relativeTo: .headline))
                    .monospacedDigit()
                    .widgetAccentable()
                Text(week.label)
                    .font(WidgetFonts.label(12, relativeTo: .caption2))
                    .lineLimit(1)
                    .minimumScaleFactor(0.75)
                    .foregroundStyle(.secondary)
                if week.isCleared {
                    Image(systemName: "checkmark")
                        .font(.system(size: 11, weight: .bold))
                        .widgetAccentable()
                        .accessibilityHidden(true)
                }
            }
            WeekPips(days: week.days, spacing: 3, dotSize: 11)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(week.spokenSummary)
        .accessibilityValue(week.note)
    }
}

/// Lock Screen, one line above the clock.
struct WeekInline: View {
    let week: WeekStatus

    var body: some View {
        Label("\(week.filled) of \(week.goal) lessons \(week.label)", systemImage: "calendar")
    }
}
#endif

// MARK: - Previews

#Preview("Small", as: .systemSmall) {
    WeeklyGoalWidget()
} timeline: {
    WidgetPreviewData.entry(WidgetPreviewData.sample)
    WidgetPreviewData.entry(WidgetPreviewData.empty)
    WidgetPreviewData.entry(WidgetPreviewData.goalMet)
    WidgetPreviewData.entry(WidgetPreviewData.firstWeekGuest)
}

#Preview("Medium", as: .systemMedium) {
    WeeklyGoalWidget()
} timeline: {
    WidgetPreviewData.entry(WidgetPreviewData.sample)
    WidgetPreviewData.entry(WidgetPreviewData.empty)
    WidgetPreviewData.entry(WidgetPreviewData.goalMet)
    WidgetPreviewData.entry(WidgetPreviewData.firstWeekGuest)
    WidgetPreviewData.entry(WidgetPreviewData.sample, daysLater: 2)
    WidgetPreviewData.entry(WidgetPreviewData.sample, daysLater: 6)
}

#if os(iOS)
#Preview("Lock Screen, circular", as: .accessoryCircular) {
    WeeklyGoalWidget()
} timeline: {
    WidgetPreviewData.entry(WidgetPreviewData.sample)
    WidgetPreviewData.entry(WidgetPreviewData.goalMet)
    WidgetPreviewData.entry(WidgetPreviewData.empty)
}

#Preview("Lock Screen, rectangular", as: .accessoryRectangular) {
    WeeklyGoalWidget()
} timeline: {
    WidgetPreviewData.entry(WidgetPreviewData.sample)
    WidgetPreviewData.entry(WidgetPreviewData.goalMet)
}

#Preview("Lock Screen, inline", as: .accessoryInline) {
    WeeklyGoalWidget()
} timeline: {
    WidgetPreviewData.entry(WidgetPreviewData.sample)
}
#endif
