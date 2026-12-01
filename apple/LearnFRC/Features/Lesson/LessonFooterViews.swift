import SwiftUI

// The foot of the lesson: the guest's ask, the department progress strip (narrow windows),
// the lesson before and after, and the folded-away contents.

// MARK: - The guest's ask

/// The quiet "save your progress" prompt for a reader without an account (the site's
/// `LessonSignupHook`): a dashed box with an LED that lights once there's something to save,
/// what an account adds, and one small action. It branches on what the guest has actually
/// done, and it's framed around what an account adds, never around what could be lost.
/// Not shown to signed-in readers.
struct LessonSignupHookView: View {
    let departmentName: String
    /// 1-based position of this lesson in the department, and the department's size.
    let position: Int
    let count: Int
    /// Lessons this guest has finished on this device, everywhere and in this department.
    let total: Int
    let inDepartment: Int
    let onAccount: (LessonAccountRequest) -> Void
    let onQuiz: () -> Void

    @Environment(\.pitRegular) private var regular

    private var asked: Bool { total > 0 }

    var body: some View {
        Group {
            if regular {
                HStack(alignment: .center, spacing: 16) {
                    LED(asked)
                    words
                    action
                        .fixedSize()
                }
            } else {
                VStack(alignment: .leading, spacing: 16) {
                    HStack(alignment: .top, spacing: 16) {
                        LED(asked)
                            .padding(.top, 6)
                        words
                    }
                    action
                }
            }
        }
        .padding(.vertical, 18)
        .padding(.horizontal, 22)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background { PitBoxBackground(radius: LF.Radius.l, fill: .clear, border: LF.Palette.lineStrong, dashed: true) }
        .accessibilityElement(children: .contain)
        .accessibilityLabel(asked ? "Save your progress" : "Finish this lesson")
    }

    private var words: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text("\(Text(copy.headline).font(LF.Fonts.body(15, weight: .medium, relativeTo: .subheadline)).foregroundStyle(LF.Palette.ink)) \(copy.body)")
                .font(LF.Fonts.body(15, relativeTo: .subheadline))
                .lineSpacing(15 * 0.25)
                .foregroundStyle(LF.Palette.muted)
                .fixedSize(horizontal: false, vertical: true)
            LessonFlowLayout(spacing: 4, lineSpacing: 0, alignment: .center) {
                Text(asked ? "Already have an account?" : "Got an account?")
                    .foregroundStyle(LF.Palette.muted)
                LessonTextLink("Log in") { onAccount(.signIn) }
                if !asked {
                    Text("or").foregroundStyle(LF.Palette.muted)
                    LessonTextLink("create one free") { onAccount(.signUp) }
                }
            }
            .font(LF.Fonts.body(15, relativeTo: .subheadline))
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private var action: some View {
        Button {
            asked ? onAccount(.signUp) : onQuiz()
        } label: {
            Text(copy.cta)
        }
        .buttonStyle(PitButtonStyle(.line, size: .small, fullWidth: !regular))
    }

    private var copy: (headline: String, body: String, cta: String) {
        let xp = total * 10
        let them = total == 1 ? "it" : "them"
        let plural = LessonText.plural(total)
        let theLessons = total == 1 ? "your lesson" : "all \(total) lessons"
        if inDepartment > 0 {
            return (
                "\(inDepartment) of \(count) done in \(departmentName), saved on this device only.",
                "A free account moves \(theLessons) into a real profile with the dates you earned them, worth at least +\(xp) XP. From then on your progress follows you to any device, counts toward the \(departmentName) certificate and puts you on the leaderboard. Reading stays free either way.",
                "Claim my \(total) lesson\(plural)"
            )
        }
        if total > 0 {
            return (
                "\(total) lesson\(plural) finished without an account, saved on this device only.",
                "A free account moves \(them) into a real profile with the dates you earned them, worth at least +\(xp) XP, so your progress follows you to any device, counts toward streaks and certificates, and puts you on the leaderboard. Reading stays free either way.",
                "Claim my \(total) lesson\(plural)"
            )
        }
        return (
            "Lesson \(position) of \(count) in \(departmentName).",
            "Pass the quiz and it's marked done, saved on this device. No sign-up needed.",
            "Take the quiz"
        )
    }
}

// MARK: - Progress through the department (narrow windows)

/// What the margin carries on a wide window, set as a strip for a narrow one: how far through
/// the department, as words, a figure and a meter.
struct LessonProgressStrip: View {
    let departmentName: String
    let done: Int
    let total: Int
    let signedIn: Bool

    private var pct: Int { total > 0 ? Int((Double(done) / Double(total) * 100).rounded()) : 0 }

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            LabelText(signedIn ? "Your progress" : "Your progress, saved on this device")
            Text("\(done) of \(total) in \(departmentName)")
                .font(LF.Fonts.body(16, weight: .medium, relativeTo: .callout))
                .foregroundStyle(LF.Palette.ink)
                .fixedSize(horizontal: false, vertical: true)
            MeterView(value: Double(done) / Double(max(1, total)), style: .slim)
        }
        .padding(.top, 20)
        .frame(maxWidth: .infinity, alignment: .leading)
        .overlay(alignment: .top) { Rule() }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Your progress through \(departmentName): \(pct) percent, \(done) of \(total) lessons done\(signedIn ? "" : ", on this device")")
    }
}

// MARK: - Before and after

/// The lesson before and the lesson after, as two linked cards. Crosses module lines, like
/// the site (previous and next run through the whole department in course order). At the
/// department's first lesson a plain line takes the previous card's place; after its last,
/// the next card goes back to the department.
struct LessonPagination: View {
    let department: Department
    let previous: LessonLocation?
    let next: LessonLocation?
    let isWide: Bool
    let onLesson: (LessonLocation) -> Void
    let onOpen: (AppRoute) -> Void

    var body: some View {
        Group {
            if isWide {
                HStack(alignment: .top, spacing: 16) {
                    before.frame(maxWidth: .infinity, alignment: .leading)
                    after.frame(maxWidth: .infinity, alignment: .trailing)
                }
                .fixedSize(horizontal: false, vertical: true)
            } else {
                VStack(alignment: .leading, spacing: 12) {
                    before
                    after
                }
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Lesson pagination")
    }

    @ViewBuilder
    private var before: some View {
        if let previous {
            PageCard(label: "Previous lesson", title: previous.lesson.title, trailing: false) {
                onLesson(previous)
            }
            .accessibilityLabel("Previous lesson: \(previous.lesson.title)")
        } else {
            VStack(alignment: .leading, spacing: 4) {
                LabelText("Start of the guide")
                Text("This is the first lesson in \(department.name)")
                    .lfText(.small)
                    .fixedSize(horizontal: false, vertical: true)
            }
            .padding(.vertical, 8)
            .frame(maxWidth: .infinity, alignment: .leading)
            .accessibilityElement(children: .combine)
        }
    }

    private var after: some View {
        PageCard(
            label: next == nil ? "End of the guide" : "Next lesson",
            title: next?.lesson.title ?? "Back to \(department.name)",
            trailing: isWide
        ) {
            if let next { onLesson(next) } else { onOpen(.department(department.id)) }
        }
        .accessibilityLabel(next.map { "Next lesson: \($0.lesson.title)" } ?? "Back to \(department.name)")
    }
}

/// One side of the pagination: a linked card with a label and its arrow over an h4.
private struct PageCard: View {
    let label: String
    let title: String
    let trailing: Bool
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            PitCard(linked: true, alignment: trailing ? .trailing : .leading) {
                VStack(alignment: trailing ? .trailing : .leading, spacing: 6) {
                    HStack(spacing: 6) {
                        if !trailing { PitArrow(.back, size: 15).foregroundStyle(LF.Palette.muted) }
                        LabelText(label)
                        if trailing { PitArrow(.forward, size: 15).foregroundStyle(LF.Palette.muted) }
                    }
                    Text(title)
                        .lfText(.h4)
                        .multilineTextAlignment(trailing ? .trailing : .leading)
                        .fixedSize(horizontal: false, vertical: true)
                }
                .frame(maxWidth: .infinity, alignment: trailing ? .trailing : .leading)
            }
            .frame(maxHeight: .infinity)
        }
        .buttonStyle(.tile)
    }
}

// MARK: - The whole department, folded away

/// Every lesson in the department, closed by default (a reader mid-lesson didn't ask for an
/// index). Open, it's the contents: each module's name over a rule and its lessons under it,
/// a lit LED for each one done, and the one you're on filled, in 600 and marked
/// "You're here" (never by colour alone).
struct LessonContentsView: View {
    let department: Department
    let currentID: UUID
    let completed: Set<UUID>
    let columns: Int
    let onLesson: (UUID) -> Void

    @State private var isOpen = false
    @Environment(\.pitMetrics) private var metrics

    var body: some View {
        PitCard(padding: 0) {
            PitDisclosureRow(
                title: "All \(department.lessonCount) lessons in \(department.name)",
                isOpen: $isOpen
            )
            .padding(.leading, metrics.cardPadding)
            .padding(.trailing, metrics.cardPadding - 12)
            .accessibilityHint(isOpen ? "Hides the list" : "Lists every lesson in the department")

            if isOpen {
                HStack(alignment: .top, spacing: 36) {
                    ForEach(Array(splitModules.enumerated()), id: \.offset) { _, modules in
                        VStack(alignment: .leading, spacing: 20) {
                            ForEach(modules, id: \.module.id) { entry in
                                moduleBlock(entry.module)
                            }
                        }
                        .frame(maxWidth: .infinity, alignment: .topLeading)
                    }
                }
                .padding(.horizontal, metrics.cardPadding)
                .padding(.top, 16)
                .padding(.bottom, metrics.cardPadding)
                .transition(.opacity)
            }
        }
    }

    private func moduleBlock(_ module: Module) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            LabelText(module.title)
                .accessibilityAddTraits(.isHeader)
                .padding(.bottom, 8)
                .frame(maxWidth: .infinity, alignment: .leading)
                .overlay(alignment: .bottom) { Rule() }
            ForEach(module.lessons) { lesson in
                LessonListRow(
                    title: lesson.title,
                    isCurrent: lesson.id == currentID,
                    isDone: completed.contains(lesson.id)
                ) {
                    onLesson(lesson.id)
                }
                .padding(.horizontal, -10)
            }
        }
    }

    /// Modules split into columns by lesson count, top to bottom then across (CSS columns).
    private var splitModules: [[(module: Module, number: Int)]] {
        let numbered = department.modules.enumerated().map { (module: $0.element, number: $0.offset + 1) }
        let count = max(1, columns)
        guard count > 1 else { return [numbered] }
        let total = numbered.reduce(0) { $0 + $1.module.lessons.count + 1 }
        let target = Double(total) / Double(count)
        var out: [[(module: Module, number: Int)]] = [[]]
        var running = 0
        for entry in numbered {
            let weight = entry.module.lessons.count + 1
            if out.count < count, !out[out.count - 1].isEmpty, Double(running) + Double(weight) / 2 > target * Double(out.count) {
                out.append([])
            }
            out[out.count - 1].append(entry)
            running += weight
        }
        return out
    }
}

// MARK: - Previews

#Preview("Guest ask, iPhone", traits: .fixedLayout(width: 393, height: 900)) {
    ScrollView {
        VStack(spacing: 28) {
            LessonSignupHookView(departmentName: "Programming, Controls & Sensors", position: 4, count: 51, total: 0, inDepartment: 0, onAccount: { _ in }, onQuiz: {})
            LessonSignupHookView(departmentName: "Programming, Controls & Sensors", position: 4, count: 51, total: 1, inDepartment: 1, onAccount: { _ in }, onQuiz: {})
        }
        .padding(LF.Metrics.gutter)
    }
    .groundBackground()
}
