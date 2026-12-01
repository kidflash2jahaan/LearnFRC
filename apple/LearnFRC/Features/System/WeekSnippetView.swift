import SwiftUI

/// The weekly goal as Siri and Shortcuts say it and show it. Built from the same `Rhythm`
/// the server sends (or, for guests, the one this device computes), never recounted here.
struct WeekSummary: Hashable, Sendable {
    struct Day: Hashable, Sendable, Identifiable {
        let id: Int
        /// "Mon"
        let label: String
        let count: Int
        let isToday: Bool
        let isFuture: Bool

        /// "Monday", for VoiceOver.
        var spokenName: String { WeekSummary.fullDayName(label) }
    }

    let count: Int
    let goal: Int
    let isFirstWeek: Bool
    let days: [Day]
    /// The site's one-liner (`rhythmMicrocopy`), e.g. "2 more makes the week."
    let microcopy: String
    /// Guests: counted on this device only.
    let onDevice: Bool

    init(rhythm: Rhythm, onDevice: Bool) {
        count = rhythm.windowCount
        goal = max(1, rhythm.goal)
        isFirstWeek = rhythm.windowKind == .firstWeek
        days = rhythm.days.enumerated().map {
            Day(id: $0.offset, label: $0.element.label, count: $0.element.count, isToday: $0.element.isToday, isFuture: $0.element.isFuture)
        }
        microcopy = rhythm.microcopy
        self.onDevice = onDevice
    }

    init(count: Int, goal: Int, isFirstWeek: Bool, days: [Day], microcopy: String, onDevice: Bool) {
        self.count = count
        self.goal = max(1, goal)
        self.isFirstWeek = isFirstWeek
        self.days = days
        self.microcopy = microcopy
        self.onDevice = onDevice
    }

    var fraction: Double { min(1, Double(count) / Double(goal)) }
    var isGoalMet: Bool { count >= goal }

    /// "this week" / "in your first week"
    var windowPhrase: String { isFirstWeek ? "in your first week" : "this week" }

    static func lessons(_ n: Int) -> String { n == 1 ? "1 lesson" : "\(n) lessons" }

    /// The site's line as the app prints it: no em dashes, no emoji (`HomeCopy.plain`).
    var plainMicrocopy: String { HomeCopy.plain(microcopy) }

    /// What Siri says. Plain counts and the site's own line; nothing about what was missed.
    var spoken: String {
        let place = onDevice ? " on this device" : ""
        let first = count == 0
            ? "No lessons\(place) so far \(windowPhrase)."
            : "You've done \(Self.lessons(count))\(place) \(windowPhrase)."
        let line = plainMicrocopy
        return line.isEmpty ? first : "\(first) \(line)"
    }

    /// "3 of 5"
    var tally: String { "\(count) of \(goal)" }

    static func fullDayName(_ short: String) -> String {
        switch short.lowercased().prefix(3) {
        case "mon": "Monday"
        case "tue": "Tuesday"
        case "wed": "Wednesday"
        case "thu": "Thursday"
        case "fri": "Friday"
        case "sat": "Saturday"
        case "sun": "Sunday"
        default: short
        }
    }
}

/// The snippet under Siri's answer to "How many lessons this week?": the count, a meter
/// toward the goal and the seven-day strip from the Home screen.
///
/// Siri and Shortcuts draw this outside the app, so the bundled fonts aren't there and a
/// provider-based dynamic colour may not resolve out of process. It keeps system type and
/// plain `Color` values picked here by `colorScheme` and `colorSchemeContrast`: Pit Lane's
/// values for each appearance (spec 2.1), with `go` as the one accent.
struct WeekSnippetView: View {
    let summary: WeekSummary

    @Environment(\.colorScheme) private var colorScheme
    @Environment(\.colorSchemeContrast) private var contrast
    /// Day dots grow with Dynamic Type, up to what seven of them can share a snippet's width.
    @ScaledMetric(relativeTo: .caption2) private var scaledDot: CGFloat = 24
    private var dotSize: CGFloat { min(max(scaledDot, 24), 38) }

    private var dark: Bool { colorScheme == .dark }
    private var highContrast: Bool { contrast == .increased }

    /// One Pit Lane value per appearance: light, dark, light with Increase Contrast, dark with it.
    private func pit(_ light: UInt32, _ darkValue: UInt32, _ lightHC: UInt32, _ darkHC: UInt32) -> Color {
        let hex = switch (dark, highContrast) {
        case (false, false): light
        case (true, false): darkValue
        case (false, true): lightHC
        case (true, true): darkHC
        }
        return Color(red: Double((hex >> 16) & 0xFF) / 255,
                     green: Double((hex >> 8) & 0xFF) / 255,
                     blue: Double(hex & 0xFF) / 255)
    }

    /// `go`: the meter's fill and a studied day.
    private var go: Color { pit(0x34C470, 0x34C470, 0x34C470, 0x34C470) }
    /// `onGo`: the count on a studied day.
    private var onGo: Color { pit(0x14201A, 0x14201A, 0x0B1410, 0x0B1410) }
    /// `goInk`: the goal-met mark, today's ring, and the edge on go fills with Increase Contrast.
    private var goInk: Color { pit(0x137A40, 0x3FCB7A, 0x0D6634, 0x5BDB91) }
    /// `sunk`: the meter's track.
    private var sunk: Color { pit(0xE8EDEA, 0x28382F, 0xE1E8E4, 0x26352D) }
    /// `lineStrong`: the ring of a day with nothing in it.
    private var lineStrong: Color { pit(0xAAB8B0, 0x4C6055, 0x5E6D65, 0x7F9488) }
    /// `edge`: the meter's outline with Increase Contrast.
    private var edge: Color { pit(0x7A8881, 0x6F8578, 0x56645D, 0x93A89C) }

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            header
            meter
            strip
            if !summary.plainMicrocopy.isEmpty {
                Text(summary.plainMicrocopy)
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
        .padding(16)
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private var header: some View {
        HStack(alignment: .firstTextBaseline, spacing: 8) {
            Text("\(summary.count)")
                .font(.system(.largeTitle, design: .default, weight: .medium))
                .monospacedDigit()
                .foregroundStyle(.primary)
            VStack(alignment: .leading, spacing: 1) {
                Text("of \(summary.goal) lessons")
                    .font(.headline)
                Text(summary.onDevice ? "\(summary.windowPhrase.capitalizedFirst), on this device" : summary.windowPhrase.capitalizedFirst)
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
            }
            Spacer(minLength: 8)
            if summary.isGoalMet {
                Image(systemName: "checkmark.circle.fill")
                    .font(.title2)
                    .foregroundStyle(goInk)
                    .accessibilityHidden(true)
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(summary.spoken)
    }

    private var meter: some View {
        GeometryReader { proxy in
            ZStack(alignment: .leading) {
                Capsule().fill(sunk)
                Capsule()
                    .fill(go)
                    .overlay {
                        if highContrast {
                            Capsule().strokeBorder(goInk, lineWidth: 1)
                        }
                    }
                    .frame(width: summary.count == 0 ? 0 : max(8, proxy.size.width * summary.fraction))
            }
        }
        .frame(height: 8)
        .overlay {
            if highContrast {
                Capsule().strokeBorder(edge, lineWidth: 1)
            }
        }
        .accessibilityElement()
        .accessibilityLabel("Weekly goal")
        .accessibilityValue("\(summary.tally) lessons")
    }

    private var strip: some View {
        HStack(spacing: 0) {
            ForEach(summary.days) { day in
                VStack(spacing: 6) {
                    Text(day.label.prefix(1))
                        .font(.caption.weight(day.isToday ? .semibold : .regular))
                        .foregroundStyle(day.isToday ? .primary : .secondary)
                    dot(for: day)
                }
                .frame(maxWidth: .infinity)
                .accessibilityElement(children: .ignore)
                .accessibilityLabel(dayLabel(day))
            }
        }
    }

    @ViewBuilder
    private func dot(for day: WeekSummary.Day) -> some View {
        ZStack {
            if day.count > 0 {
                Circle().fill(go)
                if highContrast {
                    Circle().strokeBorder(goInk, lineWidth: 1)
                }
                Text(day.count > 9 ? "9+" : "\(day.count)")
                    .font(.caption2.weight(.semibold))
                    .monospacedDigit()
                    .minimumScaleFactor(0.6)
                    .lineLimit(1)
                    .foregroundStyle(onGo)
            } else if day.isFuture {
                // Still to come: the same ring, dashed, so an empty day never reads as missed.
                Circle()
                    .strokeBorder(lineStrong, style: StrokeStyle(lineWidth: 1.5, dash: [3, 3]))
            } else {
                Circle()
                    .strokeBorder(lineStrong, lineWidth: 1.5)
            }
            if day.isToday {
                Circle()
                    .strokeBorder(goInk, lineWidth: 2)
                    .padding(-4)
            }
        }
        .frame(width: dotSize, height: dotSize)
        .padding(4)
    }

    private func dayLabel(_ day: WeekSummary.Day) -> String {
        var parts = [day.spokenName]
        if day.isToday { parts.append("today") }
        if !day.isFuture { parts.append(WeekSummary.lessons(day.count)) }
        return parts.joined(separator: ", ")
    }
}

private extension String {
    /// "this week" -> "This week"
    var capitalizedFirst: String { prefix(1).uppercased() + dropFirst() }
}

// MARK: - Previews

#if DEBUG
private extension WeekSummary {
    static func preview(_ phase: RhythmPhase, onDevice: Bool = false) -> WeekSummary {
        WeekSummary(rhythm: PreviewData.rhythm(phase), onDevice: onDevice)
    }
}

private struct WeekSnippetPreviewColumn: View {
    var body: some View {
        ScrollView {
            VStack(spacing: 12) {
                ForEach([RhythmPhase.new, .firstLesson, .building, .goalMet], id: \.self) { phase in
                    VStack(alignment: .leading, spacing: 6) {
                        Text(phase.rawValue).font(.caption).foregroundStyle(.secondary)
                        WeekSnippetView(summary: .preview(phase))
                            .background(.background.secondary, in: RoundedRectangle(cornerRadius: 22, style: .continuous))
                        Text("Siri: \(WeekSummary.preview(phase).spoken)")
                            .font(.footnote)
                            .foregroundStyle(.secondary)
                    }
                }
                WeekSnippetView(summary: .preview(.building, onDevice: true))
                    .background(.background.secondary, in: RoundedRectangle(cornerRadius: 22, style: .continuous))
            }
            .padding(16)
        }
    }
}

/// `ground` (#F3F6F4 light, #14201A dark) behind the previews, in place of the system's.
private extension Color {
    static let previewGroundLight = Color(red: 0xF3 / 255, green: 0xF6 / 255, blue: 0xF4 / 255)
    static let previewGroundDark = Color(red: 0x14 / 255, green: 0x20 / 255, blue: 0x1A / 255)
}

#Preview("Week snippet, iPhone light", traits: .fixedLayout(width: 393, height: 852)) {
    WeekSnippetPreviewColumn()
        .background(Color.previewGroundLight)
}

#Preview("Week snippet, iPhone dark", traits: .fixedLayout(width: 393, height: 852)) {
    WeekSnippetPreviewColumn()
        .environment(\.colorScheme, .dark)
        .background(Color.previewGroundDark)
}

#Preview("Week snippet, iPad light", traits: .fixedLayout(width: 820, height: 1180)) {
    WeekSnippetPreviewColumn()
        .frame(maxWidth: 540)
        .background(Color.previewGroundLight)
}

#Preview("Week snippet, iPad dark", traits: .fixedLayout(width: 820, height: 1180)) {
    WeekSnippetPreviewColumn()
        .frame(maxWidth: 540)
        .environment(\.colorScheme, .dark)
        .background(Color.previewGroundDark)
}
#endif
