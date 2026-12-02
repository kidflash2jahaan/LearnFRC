import SwiftUI

// MARK: - Continue

/// The one lesson to open next (`resume-card.tsx`): a linked card, the whole card is the link.
/// It rises under a pointer and presses on touch. Its "Continue" face is the screen's one go.
struct HomeContinueCard: View {
    let location: LessonLocation
    /// Lessons finished in this lesson's department, for the meter.
    let departmentDone: Int
    let departmentTotal: Int
    /// True when this is the learner's first lesson rather than a resume.
    let fresh: Bool
    var large = false

    private var lesson: LessonSummary { location.lesson }
    private var fraction: Double {
        departmentTotal > 0 ? Double(departmentDone) / Double(departmentTotal) : 0
    }
    private var percent: Int { Int((fraction * 100).rounded()) }
    private var action: String { fresh ? "Start" : "Continue" }

    var body: some View {
        NavigationLink(value: AppRoute.lesson(lesson.id)) {
            PitCard(linked: true) {
                LabelText(fresh ? "Start here" : "Next up")

                LearnWholeWords(text: lesson.title) { string in
                    Text(string)
                        .lfText(.h3)
                        .multilineTextAlignment(.leading)
                        .fixedSize(horizontal: false, vertical: true)
                }
                .padding(.top, 10)

                // Where it lives, wrapped as far as it needs and never inside a word. The meter
                // below names the department when it shows, so then this is the module alone.
                LearnWholeWords(text: percent > 0
                                ? location.module.title
                                : "\(location.department.name), \(location.module.title)") { string in
                    Text(string)
                        .lfText(.small)
                        .multilineTextAlignment(.leading)
                        .fixedSize(horizontal: false, vertical: true)
                }
                .padding(.top, 6)

                if percent > 0 {
                    MeterView(value: fraction, label: location.department.name, style: .slim)
                        .frame(maxWidth: 380, alignment: .leading)
                        .padding(.top, 18)
                }

                ViewThatFits(in: .horizontal) {
                    HStack(alignment: .center, spacing: 12) {
                        HomeLessonFacts(lesson: lesson)
                        Spacer(minLength: 8)
                        HomeGoFace(title: action)
                    }
                    VStack(alignment: .leading, spacing: 12) {
                        HomeLessonFacts(lesson: lesson)
                        HomeGoFace(title: action)
                    }
                }
                .padding(.top, 20)
            }
        }
        .buttonStyle(.tile)
        .accessibilityLabel(accessibilityText)
        .accessibilityHint("Opens the lesson")
    }

    private var accessibilityText: String {
        var parts = ["\(action): \(lesson.title)", location.department.name, location.module.title]
        if let minutes = HomeCopy.minutes(lesson.estimatedMinutes) { parts.append(minutes.replacingOccurrences(of: "min", with: "minutes")) }
        if percent > 0 { parts.append("department \(percent) percent done") }
        return parts.joined(separator: ", ")
    }
}

/// "25 min, Video": the plain facts about a lesson, as labels. The two wrap onto separate
/// lines when the text is too large for one, rather than cutting each short.
struct HomeLessonFacts: View {
    let lesson: LessonSummary

    var body: some View {
        HomeFlowLayout(spacing: 14, lineSpacing: 6) {
            if let minutes = HomeCopy.minutes(lesson.estimatedMinutes) {
                Label {
                    LabelText(minutes)
                } icon: {
                    PitIcon.clock.image(size: 14)
                        .foregroundStyle(LF.Palette.muted)
                }
                .labelStyle(HomeCompactLabelStyle())
            }
            if lesson.youtubeID != nil {
                Label {
                    LabelText("Video")
                } icon: {
                    Image(systemName: "play.rectangle")
                        .font(.system(size: 14, weight: .medium))
                        .foregroundStyle(LF.Palette.muted)
                }
                .labelStyle(HomeCompactLabelStyle())
            }
        }
        .accessibilityElement(children: .combine)
    }
}

private struct HomeCompactLabelStyle: LabelStyle {
    func makeBody(configuration: Configuration) -> some View {
        HStack(spacing: 5) {
            configuration.icon
                .accessibilityHidden(true)
            configuration.title
        }
    }
}

// MARK: - First run

/// The only thing a learner with nothing finished meets first (`first-run-guide.tsx`): one
/// lesson to open and the three-step loop as a lane, instead of a wall of zeros and a choice.
struct HomeFirstRunCard: View {
    let location: LessonLocation?
    let isGuest: Bool
    var wide = false

    private struct Step {
        let title: String
        let body: String
    }

    private var steps: [Step] {
        [
            Step(title: "Finish one lesson",
                 body: "One topic, about five minutes. Nothing is gated, so you can read it on the shop floor."),
            Step(title: "Pass the quiz",
                 body: "It checks the thing that actually breaks robots, not the word you skimmed. Retakes are unlimited."),
            Step(title: "Come back tomorrow",
                 body: isGuest
                    ? "This device keeps your place, and a free account carries it to every device you use."
                    : "One a day builds a streak, and a streak multiplies the XP every lesson pays out."),
        ]
    }

    var body: some View {
        PitFrame(title: "Your first five minutes", note: "3 steps") {
            if wide {
                HStack(alignment: .top, spacing: 32) {
                    words
                    lane
                }
            } else {
                VStack(alignment: .leading, spacing: 24) {
                    words
                    lane
                }
            }
        }
    }

    private var words: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("Read one lesson, pass its quiz, and \(isGuest ? "this device" : "your account") starts keeping score")
                .lfText(.h3)
                .fixedSize(horizontal: false, vertical: true)
                .frame(maxWidth: 440, alignment: .leading)
            Text("You don't have to pick a department to start. This one is a good first read.")
                .lfText(.body, color: LF.Palette.muted)
                .fixedSize(horizontal: false, vertical: true)
                .frame(maxWidth: 440, alignment: .leading)
                .padding(.top, 12)

            if let location {
                NavigationLink(value: AppRoute.lesson(location.lesson.id)) {
                    HStack(spacing: 10) {
                        Text("Start with this one")
                        PitArrow(.forward, size: 18)
                    }
                }
                .buttonStyle(.go)
                .padding(.top, 24)
                .accessibilityHint("Opens \(location.lesson.title)")
                // Department first, so a title that ends in "?" ends the line.
                LearnWholeWords(text: "\(location.department.name.undashed), \(location.lesson.title.undashed)") { string in
                    Text(string)
                        .lfText(.small)
                        .multilineTextAlignment(.leading)
                        .fixedSize(horizontal: false, vertical: true)
                }
                .padding(.top, 12)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    /// The loop is a real sequence, so it's a lane: one LED per step, the first lit because
    /// it's where you start.
    private var lane: some View {
        VStack(alignment: .leading, spacing: 4) {
            ForEach(Array(steps.enumerated()), id: \.offset) { index, step in
                HomeLaneRow(lit: index == 0, last: index == steps.count - 1) {
                    VStack(alignment: .leading, spacing: 3) {
                        Text(step.title)
                            .font(LF.Fonts.body(15, weight: .medium, relativeTo: .subheadline))
                            .foregroundStyle(LF.Palette.ink)
                        Text(step.body)
                            .lfText(.small)
                            .fixedSize(horizontal: false, vertical: true)
                    }
                }
                .accessibilityElement(children: .combine)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .contain)
        .accessibilityLabel("How it works")
    }
}

/// One step of a lane drawn by Home (`.lane li`, spec 4.13): a 12pt LED column joined to the
/// next step by a 2pt line, and the step beside it. Home draws its own lane where a step is
/// also a link (the plan's lessons) or arrives on its own (the plan card's entrance), which
/// `PitLane` can't do; the anatomy is the same.
struct HomeLaneRow<Content: View>: View {
    var lit: Bool
    /// The last step has no line to the next.
    var last: Bool
    @ViewBuilder var content: Content

    var body: some View {
        HStack(alignment: .top, spacing: 14) {
            LED(lit)
                .padding(.top, 4)
            content
                .frame(maxWidth: .infinity, alignment: .leading)
        }
        .frame(minHeight: 40, alignment: .top)
        .overlay(alignment: .topLeading) {
            if !last {
                RoundedRectangle(cornerRadius: LF.Radius.bar, style: .continuous)
                    .fill(LF.Palette.line)
                    .frame(width: 2)
                    .frame(maxHeight: .infinity)
                    .padding(.top, 20)
                    .padding(.bottom, -6)
                    .offset(x: 5)
                    .accessibilityHidden(true)
            }
        }
    }
}

// MARK: - Everything done

/// For the rare learner with every lesson done.
struct HomeAllDoneCard: View {
    let lessonCount: Int
    let departmentCount: Int

    var body: some View {
        PitCard {
            HStack(alignment: .center, spacing: 18) {
                PitRing(value: 1, max: 1, size: 64, label: "Lessons done")
                Text("Every lesson done")
                    .lfText(.h3)
                    .fixedSize(horizontal: false, vertical: true)
            }
            Text("All \(HomeCopy.count(lessonCount, "lesson")) across \(HomeCopy.count(departmentCount, "department")). New ones land here first, and your certificates are ready to share.")
                .lfText(.small)
                .fixedSize(horizontal: false, vertical: true)
                .padding(.top, 14)
            // The articles library (`AppRoute.articlesIndex`: an article route with no slug).
            NavigationLink(value: AppRoute.article("")) {
                Text("Read the articles")
            }
            .buttonStyle(.lineSmall)
            .padding(.top, 18)
        }
    }
}

// MARK: - Next unlock

/// The closest badge still to earn, from the server's `nextUnlock`. Only lesson-count badges
/// are ever pointed at (the site's rule): that count can only go up, so naming the gap can't
/// turn into something to lose.
struct HomeNextUnlockCard: View {
    let unlock: NextUnlock

    private var remaining: Int { unlock.progress.remaining }

    private var nudge: String {
        remaining == 1 ? "One more lesson and it's yours." : "\(remaining) more lessons and it's yours."
    }

    var body: some View {
        NavigationLink(value: AppRoute.achievements) {
            PitCard(linked: true, arrow: true) {
                Text(unlock.name)
                    .lfText(.h4)
                    .multilineTextAlignment(.leading)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.trailing, 32)   // clear of the arrow
                if !unlock.description.isEmpty {
                    Text(unlock.description)
                        .lfText(.small)
                        .multilineTextAlignment(.leading)
                        .fixedSize(horizontal: false, vertical: true)
                        .padding(.top, 4)
                }
                MeterView(
                    value: unlock.progress.fraction,
                    label: "Next badge",
                    valueText: "\(unlock.progress.current) of \(unlock.progress.target)"
                )
                .padding(.top, 16)
                Text(nudge)
                    .font(LF.Fonts.body(15, weight: .medium, relativeTo: .subheadline))
                    .foregroundStyle(LF.Palette.ink)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.top, 10)
            }
        }
        .buttonStyle(.tile)
        .accessibilityLabel("Next badge: \(unlock.name). \(unlock.description) \(unlock.progress.current) of \(unlock.progress.target) \(unlock.progress.unit). \(nudge)")
        .accessibilityHint("Opens your badges")
    }
}

// MARK: - The tally

/// Level, XP and the counts that can only go up, as one frame of ruled figures
/// (`_instrument-panel.tsx`).
struct HomeTally: View {
    let xp: Int
    let level: Int
    let streak: Int
    let lessons: Int
    let departmentsOpen: Int
    let departmentsDone: Int
    let badgesEarned: Int
    let badgesTotal: Int
    /// Guest lessons from this device still being moved into the account just after sign-in
    /// (`ProgressStore.movingGuestLessonIDs`). Until the server answers, `lessons` can be
    /// these alone and XP is behind, so those two figures wait as skeletons instead of either
    /// reading as final.
    var movingGuestLessons = 0
    /// Three figures across when there's room. Fewer when a figure or a label's longest word
    /// wouldn't fit a column at this width and text size (see `HomeTallyGrid`), and one at the
    /// accessibility sizes.
    var columns = 3

    @Environment(\.pitMetrics) private var metrics
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

    private struct Reading: Identifiable {
        let value: Int
        let label: String
        var note: String?
        /// Not known yet: a skeleton, never a number smaller than the real one.
        var isPending = false
        var id: String { label }
    }

    private var readings: [Reading] {
        [
            // While guest lessons move in, the count can be the incoming lessons alone (the
            // account's own aren't read yet), so it waits for the refresh.
            Reading(value: lessons, label: "Lessons done", note: movingGuestLessons > 0 ? "\(movingGuestLessons) moving in" : nil,
                    isPending: movingGuestLessons > 0),
            Reading(value: departmentsOpen, label: departmentsOpen == 1 ? "Department open" : "Departments open"),
            Reading(value: departmentsDone, label: departmentsDone == 1 ? "Department finished" : "Departments finished"),
            Reading(value: badgesEarned, label: "Badges earned", note: badgesTotal > 0 ? "of \(badgesTotal)" : nil),
            // The multiplier is the only reason the streak is worth printing, so it's printed with it.
            Reading(value: streak, label: streak == 1 ? "Day running" : "Days running",
                    note: streak > 1 ? "\(HomeCopy.xpMultiplier(streak: streak))x XP" : nil),
            Reading(value: xp, label: "XP banked", note: movingGuestLessons > 0 ? "Catching up" : nil,
                    isPending: movingGuestLessons > 0),
        ]
    }

    /// The longest word in any label or note ("Departments").
    private var longestWord: String {
        let text = readings.map { "\($0.label) \($0.note ?? "")" }.joined(separator: " ")
        let words = text.split(separator: " ")
        return words.max { $0.count < $1.count }.map(String.init) ?? ""
    }

    /// The widest figure, by digits (Funnel's figures are tabular).
    private var widestFigure: String {
        readings.map { $0.value.formatted() }.max { $0.count < $1.count } ?? "0"
    }

    private var xpInto: Int { XPRules.xpIntoLevel(xp) }

    private var cellPadding: CGFloat { metrics.regular ? 20 : 16 }

    var body: some View {
        PitFrame(title: "Your progress") {
            levelLine
                .padding(.bottom, metrics.frameBody)

            Rule()
                .padding(.horizontal, -metrics.frameBody)

            HomeTallyGrid(maxColumns: dynamicTypeSize >= .accessibility1 ? 1 : columns) {
                // What the grid measures to decide how many columns fit.
                ZStack(alignment: .leading) {
                    Text(longestWord).lfText(.label)
                    Text(widestFigure).lfText(.figureXL)
                }
                .fixedSize()
                .padding(.horizontal, cellPadding)
                .hidden()
                .accessibilityHidden(true)
                .homeTallyPart(.probe)

                ForEach(readings) { reading in
                    cell(reading)
                        .homeTallyPart(.cell)
                }
                ForEach(0..<readings.count, id: \.self) { _ in
                    Rule(.vertical).homeTallyPart(.columnRule)
                }
                ForEach(0..<readings.count, id: \.self) { _ in
                    Rule().homeTallyPart(.rowRule)
                }
            }
            .padding(.horizontal, -metrics.frameBody)
            .padding(.bottom, -metrics.frameBody)
        }
    }

    /// The level, and the meter toward the next one.
    private var levelLine: some View {
        let stacked = dynamicTypeSize.isAccessibilitySize
        let layout = stacked
            ? AnyLayout(VStackLayout(alignment: .leading, spacing: 14))
            : AnyLayout(HStackLayout(alignment: .center, spacing: 20))
        return layout {
            Figure(value: level.formatted(), label: "Level", size: .l)
            MeterView(
                value: Double(xpInto) / Double(XPRules.xpPerLevel),
                label: "To level \(level + 1)",
                valueText: "\(xpInto) of \(XPRules.xpPerLevel) XP"
            )
            .frame(maxWidth: .infinity)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Level \(level), \(xpInto) of \(XPRules.xpPerLevel) XP into it")
    }

    private func cell(_ reading: Reading) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            if reading.isPending {
                SkeletonBlock(height: 34, width: 72)
                    .accessibilityLabel("Catching up")
            } else {
                Text(reading.value.formatted())
                    .lfText(.figureXL)
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)
            }
            VStack(alignment: .leading, spacing: 2) {
                LabelText(reading.label)
                    .fixedSize(horizontal: false, vertical: true)
                if let note = reading.note {
                    LabelText(note, color: LF.Palette.goInk)
                        .fixedSize(horizontal: false, vertical: true)
                }
            }
        }
        .padding(.horizontal, cellPadding)
        .padding(.vertical, 16)
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .combine)
    }
}

// MARK: - Previews

#Preview("Lesson cards, iPhone", traits: .fixedLayout(width: 393, height: 2400)) {
    NavigationStack {
        ScrollView {
            VStack(spacing: 24) {
                HomeContinueCard(location: PreviewData.lessonLocation, departmentDone: 7, departmentTotal: 40, fresh: false)
                HomeFirstRunCard(location: PreviewData.lessonLocation, isGuest: true)
                if let unlock = PreviewData.nextUnlock(lessonsDone: 3) {
                    HomeNextUnlockCard(unlock: unlock)
                }
                HomeTally(xp: 245, level: 3, streak: 3, lessons: 10, departmentsOpen: 2, departmentsDone: 0, badgesEarned: 3, badgesTotal: 11)
                HomeTally(xp: 245, level: 3, streak: 3, lessons: 10, departmentsOpen: 2, departmentsDone: 0, badgesEarned: 3, badgesTotal: 11,
                          movingGuestLessons: 2)
            }
            .padding(LF.Metrics.gutter)
            .padding(.top, 16)
        }
        .groundBackground()
    }
    .environment(\.colorScheme, .light)
}

#Preview("Lesson cards, iPad, dark", traits: .fixedLayout(width: 820, height: 1300)) {
    NavigationStack {
        ScrollView {
            VStack(spacing: 24) {
                HomeContinueCard(location: PreviewData.lessonLocation, departmentDone: 0, departmentTotal: 40, fresh: true, large: true)
                HomeFirstRunCard(location: PreviewData.lessonLocation, isGuest: false, wide: true)
                HomeAllDoneCard(lessonCount: 394, departmentCount: 11)
            }
            .padding(28)
            .pitWidth(764)
        }
        .groundBackground()
    }
    .environment(\.colorScheme, .dark)
}

#Preview("Tally, AX3", traits: .fixedLayout(width: 393, height: 1800)) {
    ScrollView {
        HomeTally(xp: 1245, level: 13, streak: 4, lessons: 120, departmentsOpen: 3, departmentsDone: 1, badgesEarned: 5, badgesTotal: 11)
            .padding(LF.Metrics.gutter)
    }
    .groundBackground()
    .dynamicTypeSize(.accessibility3)
}
