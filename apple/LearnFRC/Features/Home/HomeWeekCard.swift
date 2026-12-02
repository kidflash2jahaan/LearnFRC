import SwiftUI

/// The weekly goal, ported from the site's `week-goal-card.tsx`: five lessons in a week, the
/// seven-day strip, and the count as a figure.
///
/// A frame whose bar is the window's name (the server's or `RhythmCalculator`'s eyebrow, with
/// its retention wording and the guests' "on this device"), never an eyebrow over the heading.
/// Hitting the mark puts a "Goal met" chip with its lit LED in the bar.
///
/// Everything time-based (which week, today, the phase, the wording) arrives computed by the
/// server in `rhythm` and `rhythmCopy` and is shown as sent, except that em dashes are written
/// as full stops and emoji are dropped (`HomeCopy.plain`). Guests get the same card from the
/// on-device rhythm.
///
/// What it never does, by the site's rules: no countdown, no "expires", no streak-loss warning,
/// and an empty day is drawn exactly like a day that hasn't happened yet.
struct HomeWeekCard: View {
    let rhythm: Rhythm
    let copy: RhythmCopy
    /// Guests: the strip counts this device only.
    var onDevice = false
    /// Room for the figure in its own column beside the words.
    var wide = false

    private var plainCopy: RhythmCopy { HomeCopy.plain(copy) }
    private var goal: Int { max(1, rhythm.goal) }
    private var filled: Int { max(0, min(goal, rhythm.windowCount)) }

    /// `ProgressStore` already writes "on this device" into a guest's eyebrow (except
    /// "Welcome back"), so the figure's label only says it when the eyebrow doesn't.
    private var labelNamesDevice: Bool {
        onDevice && !plainCopy.eyebrow.localizedCaseInsensitiveContains("on this device")
    }

    private var title: String {
        plainCopy.eyebrow.isEmpty ? (rhythm.windowKind == .firstWeek ? "Your first week" : "This week") : plainCopy.eyebrow
    }

    private var figureLabel: String {
        let lessons = rhythm.windowKind == .firstWeek ? "Lessons in your first week" : "Lessons this week"
        return labelNamesDevice ? "\(lessons), on this device" : lessons
    }

    var body: some View {
        HomeWeekFrame(title: title, footer: recordLine) {
            if wide {
                HStack(alignment: .top, spacing: 32) {
                    VStack(alignment: .leading, spacing: 0) {
                        words
                        HomeDayStrip(days: rhythm.days)
                            .frame(maxWidth: 420, alignment: .leading)
                            .padding(.top, 24)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    figure
                        .fixedSize()
                }
            } else {
                words
                figure
                    .padding(.top, 20)
                HomeDayStrip(days: rhythm.days)
                    .frame(maxWidth: 420, alignment: .leading)
                    .padding(.top, 20)
            }
        } trailing: {
            // Hitting the mark is the one state change on this card: the chip lights, and says so.
            if rhythm.phase == .goalMet {
                PitChip("Goal met", tone: .go)
            }
        }
    }

    private var words: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(plainCopy.headline)
                .lfText(.h3)
                .fixedSize(horizontal: false, vertical: true)
            if !plainCopy.body.isEmpty {
                Text(plainCopy.body)
                    .lfText(.small)
                    .fixedSize(horizontal: false, vertical: true)
                    // About 52 characters a line, like the site's `max-w-[52ch]`.
                    .frame(maxWidth: 420, alignment: .leading)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private var figure: some View {
        Figure(value: filled.formatted(), unit: "of \(goal)", label: figureLabel, size: .xl)
            .accessibilityElement(children: .ignore)
            .accessibilityLabel("\(filled) of \(goal) lessons, \(rhythm.windowLabel)\(onDevice ? ", counted on this device" : "")")
    }

    /// Permanent records, printed only once they exist, so a new account never reads
    /// "best week 0". Nothing on this line can ever go down.
    private var recordItems: [String] {
        var records: [String] = []
        if rhythm.lifetime > 0 { records.append("\(HomeCopy.count(rhythm.lifetime, "lesson")) all time") }
        if rhythm.bestWindow > 0 { records.append("best week \(rhythm.bestWindow)") }
        if rhythm.bestStreak > 1 { records.append("best run \(rhythm.bestStreak) days") }
        return records
    }

    private var recordLine: String? {
        let items = recordItems
        guard let first = items.first else { return nil }
        let line = items.joined(separator: ", ")
        return first.prefix(1).uppercased() + line.dropFirst()
    }
}

/// The week's frame (the site's `.frame`): `PitFrame`'s anatomy, with a view in the bar's
/// trailing slot for the "Goal met" chip and the records line as the foot.
private struct HomeWeekFrame<Content: View, Trailing: View>: View {
    let title: String
    var footer: String?
    @ViewBuilder var content: Content
    @ViewBuilder var trailing: Trailing

    @Environment(\.pitMetrics) private var metrics

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            HomeFlowLayout(spacing: 12, lineSpacing: 6) {
                Text(title)
                    .lfText(.label, color: LF.Palette.ink)
                    .fixedSize(horizontal: false, vertical: true)
                    .accessibilityAddTraits(.isHeader)
                trailing
            }
            .padding(.horizontal, LF.Metrics.frameBarPadding)
            .padding(.vertical, 12)
            .frame(maxWidth: .infinity, minHeight: LF.Metrics.frameBarHeight, alignment: .leading)
            Rule()
            VStack(alignment: .leading, spacing: 0) { content }
                .padding(metrics.frameBody)
                .frame(maxWidth: .infinity, alignment: .leading)
            if let footer {
                Rule()
                Text(footer)
                    .lfText(.small)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.leading, metrics.frameFootLeading)
                    .padding(.trailing, metrics.frameFootTrailing)
                    .padding(.vertical, 12)
                    .frame(maxWidth: .infinity, minHeight: LF.Metrics.frameFootHeight, alignment: .leading)
            }
        }
        .background(LF.Palette.surface)
        .clipShape(RoundedRectangle(cornerRadius: LF.Radius.l, style: .continuous))
        .overlay {
            RoundedRectangle(cornerRadius: LF.Radius.l, style: .continuous)
                .strokeBorder(LF.Palette.line, lineWidth: 1)
        }
        .accessibilityElement(children: .contain)
    }
}

// MARK: - The seven days

/// Seven days in a row, one cell each (`day-strip.tsx`).
///
/// A day with lessons is filled go, with the count printed when more than one landed. An
/// empty day is drawn the same way whether it's gone or still to come in spirit: nothing is
/// ever scored as missed (a past empty day is a sunk cell, a future one a dashed outline).
/// Today is marked twice, never by colour alone: its letter goes ink 600 and a short go bar
/// sits under its cell.
///
/// An account's days are the server's UTC days, shown as sent. In the evening west of
/// Greenwich (or the morning east of it) the server's "today" is already a different date
/// from the device's, so that cell is headed "Today" instead of a weekday letter: its
/// lessons are the ones done today, but calling it Wednesday on a Tuesday would be wrong.
struct HomeDayStrip: View {
    let days: [DayCell]

    @ScaledMetric(relativeTo: .body) private var cellHeight: CGFloat = 36
    @ScaledMetric(relativeTo: .body) private var spacing: CGFloat = 6

    var body: some View {
        // Re-read at every render, so a strip left on screen past midnight stays honest.
        let deviceToday = Self.deviceDayKey()
        HStack(alignment: .bottom, spacing: spacing) {
            ForEach(days) { day in
                HomeDayCellView(day: day, height: cellHeight, todayIsAnotherDate: day.isToday && day.key != deviceToday)
            }
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Lessons completed each day")
    }

    /// The device's own date as `YYYY-MM-DD`, the same shape as `DayCell.key`.
    static func deviceDayKey(_ date: Date = .now, calendar: Calendar = .current) -> String {
        let parts = calendar.dateComponents([.year, .month, .day], from: date)
        return String(format: "%04d-%02d-%02d", parts.year ?? 0, parts.month ?? 0, parts.day ?? 0)
    }
}

private struct HomeDayCellView: View {
    let day: DayCell
    let height: CGFloat
    /// The server's today falls on a different date from the device's (see `HomeDayStrip`).
    var todayIsAnotherDate = false

    private var done: Bool { day.count > 0 }

    var body: some View {
        VStack(spacing: 0) {
            Group {
                if todayIsAnotherDate {
                    // "Today" where the server's weekday isn't the device's; a dot when the
                    // cell is too narrow for the word (the bar under the cell still marks it).
                    ViewThatFits(in: .horizontal) {
                        Text("Today")
                        Text(verbatim: "\u{2022}")
                    }
                } else {
                    Text(String(day.label.prefix(1)))
                }
            }
            .font(LF.Fonts.body(13, weight: day.isToday ? .semibold : .medium, relativeTo: .footnote))
            .foregroundStyle(day.isToday ? LF.Palette.ink : LF.Palette.muted)
            .lineLimit(1)
            .padding(.bottom, 6)
            ZStack {
                cell
                if day.count > 1 {
                    Text("\(day.count)")
                        .font(LF.Fonts.body(13, weight: .semibold, relativeTo: .footnote))
                        .monospacedDigit()
                        .foregroundStyle(LF.Palette.onGo)
                        .minimumScaleFactor(0.6)
                        .lineLimit(1)
                }
            }
            .frame(height: height)
            .frame(maxWidth: .infinity)
            // Today's bar, 4 under its cell.
            RoundedRectangle(cornerRadius: LF.Radius.bar, style: .continuous)
                .fill(day.isToday ? LF.Palette.go : .clear)
                .frame(height: 2)
                .padding(.top, 4)
        }
        .frame(maxWidth: .infinity)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(accessibilityText)
    }

    @ViewBuilder private var cell: some View {
        let shape = RoundedRectangle(cornerRadius: LF.Radius.s, style: .continuous)
        if done {
            shape.fill(LF.Palette.go)
                .overlay { shape.strokeBorder(LF.Palette.goInk, lineWidth: 1.5) }
        } else if day.isFuture {
            // Still to come: an empty outline, where a day gone by is filled.
            shape.strokeBorder(LF.Palette.line, lineWidth: 1)
        } else {
            shape.fill(LF.Palette.sunk)
                .overlay { shape.strokeBorder(LF.Palette.line, lineWidth: 1) }
        }
    }

    private var accessibilityText: String {
        let name = Self.weekdayNames[day.label] ?? day.label
        let when = todayIsAnotherDate ? "Today" : (day.isToday ? "\(name), today" : name)
        let what: String
        if day.isFuture {
            what = "still to come"
        } else if day.count == 0 {
            what = "no lessons"
        } else {
            what = HomeCopy.count(day.count, "lesson")
        }
        return "\(when): \(what)"
    }

    private static let weekdayNames = [
        "Sun": "Sunday", "Mon": "Monday", "Tue": "Tuesday", "Wed": "Wednesday",
        "Thu": "Thursday", "Fri": "Friday", "Sat": "Saturday",
    ]
}

// MARK: - Before the week has loaded

/// Stands in for the week card for a signed-in learner whose progress hasn't arrived yet.
/// The week is the server's to compute, so the app doesn't guess at it.
struct HomeWeekPlaceholder: View {
    var loading: Bool

    var body: some View {
        PitFrame(title: "This week") {
            if loading {
                VStack(alignment: .leading, spacing: 12) {
                    SkeletonBlock(height: 26, width: 240)
                    SkeletonBlock(height: 15)
                    SkeletonBlock(height: 15, width: 200)
                    SkeletonBlock(height: 36)
                        .padding(.top, 8)
                }
                .accessibilityElement(children: .ignore)
                .accessibilityLabel("Loading your week")
            } else {
                Text("Your week shows up here")
                    .lfText(.h3)
                    .fixedSize(horizontal: false, vertical: true)
                Text("It's counted on learnfrc.com, so it appears once the app has synced. \(HomeCopy.retry)")
                    .lfText(.small)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.top, 8)
            }
        }
    }
}

// MARK: - Previews

#Preview("Week, every phase, iPhone", traits: .fixedLayout(width: 393, height: 3200)) {
    ScrollView {
        VStack(spacing: 24) {
            ForEach(RhythmPhase.allCases, id: \.self) { phase in
                HomeWeekCard(rhythm: PreviewData.rhythm(phase), copy: PreviewData.rhythmCopy(phase))
            }
        }
        .padding(LF.Metrics.gutter)
        .padding(.top, 16)
    }
    .groundBackground()
    .environment(\.colorScheme, .light)
}

#Preview("Week, iPad, dark", traits: .fixedLayout(width: 820, height: 1000)) {
    ScrollView {
        VStack(spacing: 24) {
            HomeWeekCard(rhythm: PreviewData.rhythm(.goalMet), copy: PreviewData.rhythmCopy(.goalMet), wide: true)
            HomeWeekCard(rhythm: PreviewData.rhythm(.new), copy: PreviewData.rhythmCopy(.new), onDevice: true, wide: true)
            HomeWeekPlaceholder(loading: true)
            HomeWeekPlaceholder(loading: false)
        }
        .padding(28)
        .pitWidth(764)
    }
    .groundBackground()
    .environment(\.colorScheme, .dark)
}

#Preview("Week, AX3", traits: .fixedLayout(width: 393, height: 1400)) {
    ScrollView {
        HomeWeekCard(rhythm: PreviewData.rhythm(.goalMet), copy: PreviewData.rhythmCopy(.goalMet))
            .padding(LF.Metrics.gutter)
    }
    .groundBackground()
    .dynamicTypeSize(.accessibility3)
}
