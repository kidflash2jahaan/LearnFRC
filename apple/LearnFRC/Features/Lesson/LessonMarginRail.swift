import SwiftUI

/// The reading rail beside the text on a wide window (the site's module rail), pinned as the
/// text scrolls. Top to bottom:
///
/// 1. this module: its name, linking to it, and its lessons (an LED lit for each one done,
///    the one on screen filled and marked "You're here");
/// 2. your progress through the department: the meter with its figure printed;
/// 3. this week: the pips against the weekly goal;
/// 4. on this page: the headings on a 1pt line, the one being read in ink with a 2pt ink
///    marker, and a 2pt green readout down the line as far as the reader has got.
///
/// No card, no frame: quiet blocks separated by rules.
struct LessonMarginRail: View {
    let location: LessonLocation
    let headings: [LessonMarkdownHeading]
    let completed: Set<UUID>
    let done: Int
    let total: Int
    let signedIn: Bool
    /// A guest with lessons finished on this device.
    let isGuestWithProgress: Bool
    /// The week's rhythm, when there is one (accounts from the server, guests on device).
    let week: Rhythm?
    let metrics: LessonScrollMetrics
    let onLesson: (UUID) -> Void
    let onJump: (String) -> Void
    let onOpen: (AppRoute) -> Void
    let onAccount: (LessonAccountRequest) -> Void

    private var pct: Int { total > 0 ? Int((Double(done) / Double(total) * 100).rounded()) : 0 }

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            module

            progress
                .padding(.top, 24)
                .frame(maxWidth: .infinity, alignment: .leading)
                .overlay(alignment: .top) { Rule() }
                .padding(.top, 28)

            if let week {
                thisWeek(week)
                    .padding(.top, 24)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .overlay(alignment: .top) { Rule() }
                    .padding(.top, 24)
            }

            contents
                .padding(.top, 24)
                .frame(maxWidth: .infinity, alignment: .leading)
                .overlay(alignment: .top) { Rule() }
                .padding(.top, 24)
        }
        .padding(.bottom, 8)
    }

    // MARK: 1. This module

    private var module: some View {
        VStack(alignment: .leading, spacing: 0) {
            LabelText("Module")
            RailModuleLink(title: location.module.title) {
                onOpen(.module(location.module.id))
            }
            .padding(.top, 2)

            VStack(alignment: .leading, spacing: 2) {
                ForEach(location.module.lessons) { lesson in
                    LessonListRow(
                        title: lesson.title,
                        isCurrent: lesson.id == location.lesson.id,
                        isDone: completed.contains(lesson.id)
                    ) {
                        onLesson(lesson.id)
                    }
                }
            }
            .padding(.horizontal, -10)
            .padding(.top, 10)
            .accessibilityElement(children: .contain)
            .accessibilityLabel("Lessons in \(location.module.title)")

            Button("All \(location.department.lessonCount) \(location.department.name) lessons") {
                onOpen(.department(location.department.id))
            }
            .buttonStyle(PitTextLinkStyle(tone: .go, small: true))
            .multilineTextAlignment(.leading)
            .padding(.top, 6)
        }
    }

    // MARK: 2. Your progress

    private var progress: some View {
        VStack(alignment: .leading, spacing: 8) {
            LabelText("Your progress")
                .accessibilityAddTraits(.isHeader)
            if signedIn || isGuestWithProgress {
                MeterView(value: Double(done) / Double(max(1, total)), style: .slim)
                    .accessibilityLabel("Progress through \(location.department.name)")
                Text("\(done) of \(total) done in \(location.department.name)")
                    .lfText(.small)
                    .fixedSize(horizontal: false, vertical: true)
                if !signedIn {
                    // One sentence: the link follows on the same line when it fits, and
                    // otherwise starts the next one (never two side-by-side columns).
                    LessonSentenceWithLink("Saved on this device.", link: "Give it a permanent home.") {
                        onAccount(.signUp)
                    }
                    .font(LF.Fonts.body(14, relativeTo: .subheadline))
                }
            } else {
                Text("Finish a lesson and it gets counted here. No account needed.")
                    .lfText(.small)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
    }

    // MARK: 3. This week

    private func thisWeek(_ week: Rhythm) -> some View {
        let goal = max(1, week.goal)
        let count = max(0, week.windowCount)
        return VStack(alignment: .leading, spacing: 10) {
            HStack(alignment: .firstTextBaseline) {
                LabelText(week.windowKind == .firstWeek ? "Your first week" : "This week")
                Spacer(minLength: 8)
                LabelText("\(count) of \(goal)", color: LF.Palette.ink)
                    .monospacedDigit()
            }
            PitPips(count: goal, on: min(count, goal), columns: goal)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(week.windowKind == .firstWeek ? "Your first week" : "This week"): \(count) of \(goal) lessons")
    }

    // MARK: 4. On this page

    private var contents: some View {
        VStack(alignment: .leading, spacing: 10) {
            LabelText("On this page")
                .accessibilityAddTraits(.isHeader)
            if headings.isEmpty {
                Text("One run, no sections to jump between.")
                    .lfText(.small)
                    .fixedSize(horizontal: false, vertical: true)
            } else {
                VStack(alignment: .leading, spacing: 0) {
                    ForEach(headings) { heading in
                        RailHeadingRow(heading: heading, isActive: metrics.activeHeading == heading.id) {
                            onJump(heading.id)
                        }
                    }
                }
                .padding(.leading, 16)
                .overlay(alignment: .leading) { LessonScrollReadout(metrics: metrics) }
                .accessibilityElement(children: .contain)
                .accessibilityLabel("On this page")
            }
        }
    }
}

/// The module's name in the rail: Funnel Display 19, a link to the module, `goInk` under a
/// pointer.
private struct RailModuleLink: View {
    let title: String
    let action: () -> Void
    @State private var hovering = false

    var body: some View {
        Button(action: action) {
            Text(title)
                .font(LF.Fonts.display(19, relativeTo: .title3))
                .tracking(19 * -0.01)
                .foregroundStyle(hovering ? LF.Palette.goInk : LF.Palette.ink)
                .multilineTextAlignment(.leading)
                .fixedSize(horizontal: false, vertical: true)
                .frame(minHeight: LF.Metrics.tap, alignment: .leading)
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .onHover { hovering = $0 }
        .accessibilityLabel("Module: \(title)")
        .accessibilityAddTraits(.isHeader)
        #if os(macOS)
        .pointerStyle(.link)
        #else
        .hoverEffectDisabled()
        #endif
    }
}

/// One heading in the rail's "On this page": 14pt muted, ink when it's the one being read
/// (with a 2pt ink marker over the line beside it) or under a pointer. h3s sit indented.
private struct RailHeadingRow: View {
    let heading: LessonMarkdownHeading
    let isActive: Bool
    let action: () -> Void
    @State private var hovering = false

    var body: some View {
        Button(action: action) {
            Text(heading.title)
                .font(LF.Fonts.body(heading.level >= 3 ? 13.5 : 14, weight: isActive ? .medium : .regular, relativeTo: .footnote))
                .foregroundStyle(isActive || hovering ? LF.Palette.ink : LF.Palette.muted)
                .lineLimit(2)
                .multilineTextAlignment(.leading)
                .padding(.leading, heading.level >= 3 ? 12 : 0)
                .padding(.vertical, 5)
                .frame(maxWidth: .infinity, minHeight: LF.Metrics.tap, alignment: .leading)
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .overlay(alignment: .leading) {
            if isActive {
                RoundedRectangle(cornerRadius: LF.Radius.bar, style: .continuous)
                    .fill(LF.Palette.ink)
                    .frame(width: 2)
                    .padding(.vertical, 12)
                    .offset(x: -16.5)
                    .accessibilityHidden(true)
            }
        }
        .onHover { hovering = $0 }
        .accessibilityLabel(heading.title)
        .accessibilityValue(isActive ? "Reading now" : "")
        .accessibilityHint("Jumps to this section")
        #if os(macOS)
        .pointerStyle(.link)
        #else
        .hoverEffectDisabled()
        #endif
    }
}

// MARK: - The floating bar

/// The bar that floats at the foot of the window: a shortcut to this lesson's finish line
/// while the reader is still working towards it. Appears once they're past the first screen,
/// steps aside as the quiz or done card comes up from the bottom and stays away below it
/// (it's a shortcut to that card, never a competitor, and never over the card or the
/// controls under it), and stays closed for the visit once dismissed. It rises and fades in;
/// under Reduce Motion it only fades.
struct LessonFloatingBar: View {
    let metrics: LessonScrollMetrics
    let isCompleted: Bool
    let quizCount: Int
    let signedIn: Bool
    let hasNext: Bool
    @Binding var dismissed: Bool
    /// Space beside the bar. The gutter on both sides, except on iPhone Duo's open screen,
    /// where the lesson keeps the bar on its left page, clear of the crease.
    var leadingInset: CGFloat = LF.Metrics.gutter
    var trailingInset: CGFloat = LF.Metrics.gutter
    let onQuiz: () -> Void
    let onNext: () -> Void

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    /// The narrowest the words may get beside the button before it moves under them.
    @ScaledMetric(relativeTo: .callout) private var minTextWidth: CGFloat = 132

    /// The widest the bar gets.
    static let maxWidth: CGFloat = 544

    private var hasAction: Bool { !isCompleted || hasNext }
    private var visible: Bool {
        metrics.isPastOpening && !metrics.hasReachedQuiz && !dismissed && hasAction
    }

    var body: some View {
        ZStack {
            if visible {
                bar
                    .transition(reduceMotion ? .opacity : .opacity.combined(with: .offset(y: 8)).combined(with: .scale(scale: 0.985)))
            }
        }
        // A fade is not motion, so it stays under Reduce Motion; only the rise goes.
        .animation(reduceMotion ? LF.Motion.reduced : LF.Motion.menu, value: visible)
    }

    private var subtitle: String {
        Self.subtitle(isCompleted: isCompleted, quizCount: quizCount, signedIn: signedIn)
    }

    /// The line under "Finish this lesson" or "Lesson complete" (also the laptop deck's).
    static func subtitle(isCompleted: Bool, quizCount: Int, signedIn: Bool) -> String {
        if isCompleted { return "Saved, keep the run going" }
        let reward = signedIn ? "+10 XP" : "saved on this device"
        if quizCount > 0 { return "\(quizCount) question\(LessonText.plural(quizCount)), \(reward)" }
        return "One tap, \(reward)"
    }

    /// The words never truncate and the button never wraps: on one row the words wrap beside
    /// the button while they have a sensible width; past that (large text, a narrow phone at
    /// the biggest sizes) the button moves under the words.
    private var bar: some View {
        ViewThatFits(in: .horizontal) {
            HStack(spacing: 12) {
                LED(isCompleted)
                labels
                    .frame(minWidth: minTextWidth, idealWidth: minTextWidth, maxWidth: .infinity, alignment: .leading)
                actionButton(fixed: true)
                closeButton
            }
            HStack(alignment: .top, spacing: 8) {
                LED(isCompleted)
                    .padding(.top, 14)
                VStack(alignment: .leading, spacing: 10) {
                    labels
                    // Still one line at the very largest sizes: it shrinks a little before
                    // it would wrap or push the bar off the screen.
                    actionButton(fixed: false)
                        .padding(.bottom, 6)
                }
                .padding(.top, 8)
                .frame(maxWidth: .infinity, alignment: .leading)
                closeButton
            }
        }
        .padding(.leading, 16)
        .padding(.trailing, 6)
        .padding(.vertical, 8)
        .pitFloat()
        .frame(maxWidth: Self.maxWidth)
        // Trailing, 16 from the edges.
        .frame(maxWidth: .infinity, alignment: .trailing)
        .padding(.leading, leadingInset)
        .padding(.trailing, trailingInset)
        .padding(.bottom, 10)
        // Never wider than the window, whatever the text size: a bar that overflowed would
        // widen the inset, and with it the whole page under it.
        .modifier(LessonOfferedWidthModifier(maxWidth: .infinity))
        // It floats over the text it's a shortcut from, so it stops growing at the first
        // accessibility size rather than cover most of a phone screen.
        .dynamicTypeSize(...DynamicTypeSize.accessibility1)
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Lesson actions")
    }

    private var labels: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(isCompleted ? "Lesson complete" : "Finish this lesson")
                .font(LF.Fonts.body(15, weight: .medium, relativeTo: .subheadline))
                .foregroundStyle(LF.Palette.ink)
            LabelText(subtitle)
        }
        .multilineTextAlignment(.leading)
        .fixedSize(horizontal: false, vertical: true)
    }

    /// The bar's one action, the screen's green while the bar shows (the quiz's own is off
    /// screen then). Its label never wraps: beside the words it keeps its full size
    /// (`fixed`); under them it may scale down slightly instead.
    private func actionButton(fixed: Bool) -> some View {
        Group {
            if isCompleted {
                Button("Next lesson", action: onNext)
            } else {
                Button(quizCount > 0 ? "Take the quiz" : "Mark complete", action: onQuiz)
            }
        }
        .buttonStyle(.goSmall)
        .lineLimit(1)
        .minimumScaleFactor(fixed ? 1 : 0.6)
        .fixedSize(horizontal: fixed, vertical: false)
    }

    private var closeButton: some View {
        Button {
            dismissed = true
        } label: {
            Image(systemName: "xmark")
        }
        .buttonStyle(.iconGhost)
        .foregroundStyle(LF.Palette.muted)
        .accessibilityLabel("Hide this bar")
    }
}

// MARK: - Previews

#Preview("Floating bar, iPhone sizes", traits: .fixedLayout(width: 393, height: 760)) {
    @Previewable @State var dismissed = false
    let metrics = LessonScrollMetrics.scrolledForPreview()
    VStack(spacing: 18) {
        LessonFloatingBar(metrics: metrics, isCompleted: false, quizCount: 3, signedIn: false, hasNext: true, dismissed: $dismissed, onQuiz: {}, onNext: {})
        LessonFloatingBar(metrics: metrics, isCompleted: true, quizCount: 3, signedIn: true, hasNext: true, dismissed: $dismissed, onQuiz: {}, onNext: {})
        LessonFloatingBar(metrics: metrics, isCompleted: false, quizCount: 3, signedIn: false, hasNext: true, dismissed: $dismissed, onQuiz: {}, onNext: {})
            .dynamicTypeSize(.xxxLarge)
        LessonFloatingBar(metrics: metrics, isCompleted: false, quizCount: 3, signedIn: true, hasNext: true, dismissed: $dismissed, onQuiz: {}, onNext: {})
            .dynamicTypeSize(.accessibility2)
    }
    .frame(maxHeight: .infinity, alignment: .top)
    .padding(.top, 20)
    .groundBackground()
}

#Preview("Margin rail, guest with progress", traits: .fixedLayout(width: 300, height: 1100)) {
    LessonMarginRail(
        location: PreviewData.lessonLocation,
        headings: LessonMarkdownView.headings(in: PreviewData.lessonBody.content),
        completed: [],
        done: 1,
        total: 51,
        signedIn: false,
        isGuestWithProgress: true,
        week: nil,
        metrics: LessonScrollMetrics(),
        onLesson: { _ in },
        onJump: { _ in },
        onOpen: { _ in },
        onAccount: { _ in }
    )
    .frame(width: 248)
    .padding(26)
    .frame(maxHeight: .infinity, alignment: .top)
    .groundBackground()
}
