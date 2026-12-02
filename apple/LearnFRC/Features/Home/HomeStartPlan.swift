import SwiftUI

// learnfrc.com/start on Home: one question, then one plan, then one button into one lesson.
//
// - `HomeStartPicker`: the question ("Where do I start?", the site's chooser). Each answer
//   saves on this device for a year (`StartPlanStore`, like the site's `lf_goal` cookie) and
//   turns into the plan.
// - `HomeStartPlanSection`: the plan (the site's path card and `FirstRunPlan`): the route,
//   its five lessons as a lane, and the one go button into the next lesson.
// - `HomeStartPrompt`: the question folded down after "Skip for now", the dashboard's
//   "not sure where to start" card.
//
// Picking an answer is the screen's moment (spec 2.7): the question slides out to the left
// (`AnyTransition.homeLeave`) and the plan card springs in from the right, its steps
// arriving one by one and the next step's LED switching on (`arriving`). Under Reduce Motion
// the plan is simply there.

// MARK: - The answers

/// One answer to the question, with the route it commits you to.
struct HomeStartAnswer: Identifiable, Hashable {
    let goal: StartGoal
    let pathTitle: String
    /// The route's departments in order, each once (the site's `RouteStop` names).
    let stops: [String]

    var id: String { goal.id }

    /// The answers the site offers: one per start goal, each with its path's departments in
    /// step order, named the way the catalogue names them. Like the site's `getGoalOptions`,
    /// an answer whose path is missing is left out (while the paths are loaded at all).
    @MainActor
    static func all(reference: ReferenceStore, catalog: CatalogStore) -> [HomeStartAnswer] {
        reference.startGoals.compactMap { goal in
            guard !goal.pathSlug.isEmpty else { return nil }
            let path = reference.path(slug: goal.pathSlug)
            if path == nil, !reference.paths.isEmpty { return nil }
            var seen = Set<String>()
            var stops: [String] = []
            for step in path?.steps ?? [] where seen.insert(step.deptSlug).inserted {
                stops.append(catalog.department(slug: step.deptSlug)?.name ?? step.label)
            }
            return HomeStartAnswer(goal: goal, pathTitle: path?.title ?? "", stops: stops)
        }
    }
}

// MARK: - The question

/// The site's "Where do I start?" chooser: one full-width button per answer. Nothing else asks
/// for anything here, and there is always a way out ("Browse all N departments", "Skip for
/// now"), because a first-run screen you can't leave is a trap.
struct HomeStartPicker: View {
    let answers: [HomeStartAnswer]
    let lessonCount: Int
    let departmentCount: Int
    /// The saved answer while it's being changed: drawn picked.
    var selectedID: String?
    var wide = false
    let onChoose: (StartGoal) -> Void
    let onBrowse: () -> Void
    let onSkip: () -> Void

    /// The answer just tapped, lit while the question leaves.
    @State private var tappedID: String?

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("Where do I start?")
                .lfText(.h2)
                .fixedSize(horizontal: false, vertical: true)
            Text("Pick the closest one. It turns \(lessonCount.formatted()) lessons across \(departmentCount.formatted()) departments into the \(StartPlan.defaultTarget) that get you moving, and you can change it any time.")
                .lfText(.body, color: LF.Palette.muted)
                .fixedSize(horizontal: false, vertical: true)
                .frame(maxWidth: 560, alignment: .leading)
                .padding(.top, 12)

            VStack(spacing: 10) {
                ForEach(Array(answers.enumerated()), id: \.element.id) { index, answer in
                    answerButton(answer, first: index == 0)
                }
            }
            .frame(maxWidth: wide ? 640 : .infinity, alignment: .leading)
            .padding(.top, 24)

            PitWell {
                Text("The first answer is the safe one. It starts with how FRC works and covers everything a new member needs.")
                    .fixedSize(horizontal: false, vertical: true)
                HomeFlowLayout(spacing: 20, lineSpacing: 0) {
                    Button("Browse all \(departmentCount.formatted()) departments", action: onBrowse)
                        .buttonStyle(.textLink)
                        .accessibilityHint("Opens the Guides tab")
                    Button("Skip for now", action: onSkip)
                        .buttonStyle(PitTextLinkStyle(tone: .muted, arrow: nil))
                }
            }
            .frame(maxWidth: 640, alignment: .leading)
            .padding(.top, 24)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    // MARK: One answer

    @ViewBuilder
    private func answerButton(_ answer: HomeStartAnswer, first: Bool) -> some View {
        let picked = tappedID == answer.id || (tappedID == nil && selectedID == answer.id)
        Button {
            tappedID = answer.id
            onChoose(answer.goal)
        } label: {
            HStack(alignment: .center, spacing: 14) {
                LED(picked)
                VStack(alignment: .leading, spacing: 4) {
                    LearnWholeWords(text: answer.goal.label) { string in
                        Text(string)
                            .font(LF.Fonts.body(16, weight: .medium, relativeTo: .callout))
                            .foregroundStyle(LF.Palette.ink)
                            .multilineTextAlignment(.leading)
                            .fixedSize(horizontal: false, vertical: true)
                    }
                    if !answer.goal.blurb.isEmpty {
                        Text(answer.goal.blurb)
                            .lfText(.small)
                            .multilineTextAlignment(.leading)
                            .fixedSize(horizontal: false, vertical: true)
                    }
                    // The modal answer for this audience and the safest default: marked, not
                    // made bigger, so the other four stay where they are.
                    if first {
                        PitChip("Start here if unsure", tone: .go)
                            .padding(.top, 4)
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                HomeChevron()
            }
        }
        .buttonStyle(HomeAnswerButtonStyle(picked: picked))
        .accessibilityLabel("\(answer.goal.label). \(answer.goal.blurb)")
        .accessibilityValue(spokenRoute(answer, first: first))
        .accessibilityHint("Saves your answer and shows your five lessons")
        .accessibilityAddTraits(picked ? .isSelected : [])
    }

    private func spokenRoute(_ answer: HomeStartAnswer, first: Bool) -> String {
        var parts: [String] = []
        if first { parts.append("Start here if unsure") }
        if !answer.pathTitle.isEmpty { parts.append("Learning path: \(answer.pathTitle)") }
        parts.append("\(answer.stops.count) stops: \(answer.stops.joined(separator: ", "))")
        return parts.joined(separator: ". ")
    }
}

/// An answer in the chooser (the site's `.ans`): a surface row, 1pt `edge` border, radius 14,
/// min height 56. Picked: a 1.5pt ink border, the LED lit, the chevron nudged 3pt.
private struct HomeAnswerButtonStyle: ButtonStyle {
    var picked: Bool

    func makeBody(configuration: Configuration) -> some View {
        HomeAnswerButton(configuration: configuration, picked: picked)
    }
}

private struct HomeAnswerButton: View {
    let configuration: ButtonStyleConfiguration
    let picked: Bool

    @Environment(\.isFocused) private var isFocused
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var isHovering = false

    private var border: Color {
        if picked { return LF.Palette.ink }
        return isHovering ? LF.Palette.muted : LF.Palette.edge
    }

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: LF.Radius.m, style: .continuous)
        let pressed = configuration.isPressed
        configuration.label
            .environment(\.pitHovered, isHovering || picked)
            .padding(.vertical, 12)
            .padding(.horizontal, 16)
            .frame(maxWidth: .infinity, minHeight: 56, alignment: .leading)
            .background(LF.Palette.surface, in: shape)
            .overlay { shape.strokeBorder(border, lineWidth: picked ? 1.5 : 1) }
            .overlay {
                if isFocused {
                    RoundedRectangle(cornerRadius: LF.Radius.m + 3, style: .continuous)
                        .strokeBorder(LF.Palette.goInk, lineWidth: 2)
                        .padding(-5)
                }
            }
            .contentShape(shape)
            .scaleEffect(pressed && !reduceMotion ? 0.985 : 1)
            .offset(y: reduceMotion ? 0 : (pressed ? 1 : (isHovering ? -1 : 0)))
            .onHover { isHovering = $0 }
            #if os(iOS)
            .hoverEffectDisabled()   // the drawn hover replaces the system pointer highlight
            #endif
            .focusEffectDisabled()
            .animation(reduceMotion ? nil : LF.Motion.press, value: pressed)
            .animation(reduceMotion ? nil : (isHovering ? LF.Motion.hoverIn : LF.Motion.hoverOut), value: isHovering)
            .animation(reduceMotion ? nil : LF.Motion.led, value: picked)
    }
}

/// The chooser's `chevron.right`, nudged 3pt while its answer is hovered or picked.
private struct HomeChevron: View {
    @Environment(\.pitHovered) private var hovered
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        Image(systemName: "chevron.right")
            .font(.system(size: 16, weight: .medium))
            .foregroundStyle(hovered ? LF.Palette.ink : LF.Palette.muted)
            .frame(width: 18)
            .offset(x: hovered && !reduceMotion ? 3 : 0)
            .animation(hovered ? LF.Motion.hoverIn : LF.Motion.hoverOut, value: hovered)
            .accessibilityHidden(true)
    }
}

// MARK: - The question, folded

/// After "Skip for now": the dashboard's way back to the question, one linked card.
struct HomeStartPrompt: View {
    let onOpen: () -> Void

    var body: some View {
        Button(action: onOpen) {
            PitCard(linked: true, arrow: true) {
                Text("Not sure where to start?")
                    .lfText(.h4)
                    .multilineTextAlignment(.leading)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.trailing, 32)   // clear of the arrow
                Text("Answer one question, get five lessons.")
                    .lfText(.small)
                    .multilineTextAlignment(.leading)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.top, 4)
            }
        }
        .buttonStyle(.tile)
        .accessibilityLabel("Build my plan")
        .accessibilityValue("Not sure where to start? Answer one question, get five lessons.")
        .accessibilityHint("Shows the question again")
    }
}

// MARK: - The plan

/// What the plan section draws, worked out by Home from the store, the catalogue and the
/// learner's progress.
struct HomeStartPlanModel: Equatable {
    struct Row: Identifiable, Equatable {
        let lesson: StartPlan.Lesson
        let departmentName: String
        let done: Bool
        var id: UUID { lesson.id }
    }

    struct Next: Equatable {
        let row: Row
        /// 1-based position in the plan.
        let step: Int
        /// The read time the lesson page prints (words / 200), when it's known.
        let readMins: Int?
    }

    let pathSlug: String
    let pathTitle: String
    /// False when the site fell back to its default plan (see `StartPlan.tailored`).
    let tailored: Bool
    let rows: [Row]
    let next: Next?

    var total: Int { rows.count }
    var doneCount: Int { rows.count { $0.done } }

    @MainActor
    init(plan: StartPlan, store: StartPlanStore, catalog: CatalogStore, progress: ProgressStore, reference: ReferenceStore) {
        pathSlug = plan.pathSlug
        pathTitle = plan.pathTitle.isEmpty ? (reference.path(slug: plan.pathSlug)?.title ?? plan.goal.label) : plan.pathTitle
        tailored = plan.tailored
        let rows = plan.lessons.map { lesson in
            Row(
                lesson: lesson,
                departmentName: lesson.departmentName
                    ?? catalog.department(slug: lesson.departmentSlug)?.name
                    ?? catalog.location(of: lesson.lessonID)?.department.name
                    ?? lesson.departmentSlug,
                done: store.isDone(lesson, progress: progress)
            )
        }
        self.rows = rows
        if let index = rows.firstIndex(where: { !$0.done }) {
            let row = rows[index]
            // The site's rule: the real read time from the word count, never the inflated
            // `estimated_minutes`, so the number on the card is the number on the page. The
            // route sends it; the cached lesson body gives the same number when it doesn't.
            let readMins = row.lesson.minutes
                ?? catalog.lessonBody(row.lesson.lessonID).map { LessonText.readingMinutes($0.content) }
            next = Next(row: row, step: index + 1, readMins: readMins)
        } else {
            next = nil
        }
    }

    init(pathSlug: String, pathTitle: String, tailored: Bool = true, rows: [Row], next: Next?) {
        self.pathSlug = pathSlug
        self.pathTitle = pathTitle
        self.tailored = tailored
        self.rows = rows
        self.next = next
    }
}

/// The plan, the way learnfrc.com/start draws it once the question is answered: whose route
/// this is, then the path card with its steps and one obvious next lesson. Every state is in
/// words as well as light: a done step has a lit LED and "Done", the next one a lit LED and
/// "Next".
struct HomeStartPlanSection: View {
    enum Phase: Equatable {
        case ready(HomeStartPlanModel)
        case loading
        case failed(String)
    }

    let phase: Phase
    let pathSlug: String
    let pathTitle: String
    let handle: String?
    var wide = false
    /// The answer was just picked: the card plays its entrance.
    var arriving = false
    let onChange: () -> Void
    let onRetry: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(handle.map { "You're set, \($0)." } ?? "You're set.")
                .lfText(.h2)
                .fixedSize(horizontal: false, vertical: true)
            if !pathTitle.isEmpty {
                Text("Everything below follows the \(pathTitle) route. Start at the top and work down, that is the whole plan.")
                    .lfText(.body, color: LF.Palette.muted)
                    .fixedSize(horizontal: false, vertical: true)
                    .frame(maxWidth: 560, alignment: .leading)
                    .padding(.top, 12)
            }

            Group {
                switch phase {
                case .ready(let model):
                    HomeStartPlanCard(model: model, wide: wide, arriving: arriving, onChange: onChange)
                case .loading:
                    PitCard {
                        VStack(alignment: .leading, spacing: 12) {
                            SkeletonBlock(height: 13, width: 90)
                            SkeletonBlock(height: 26, width: 240)
                            SkeletonBlock(height: 15)
                            ForEach(0..<StartPlan.defaultTarget, id: \.self) { _ in
                                SkeletonBlock(height: 36)
                            }
                        }
                        .accessibilityElement(children: .ignore)
                        .accessibilityLabel("Loading your five lessons")
                    }
                case .failed(let message):
                    PitNotice(kind: .error,
                              title: "Your five lessons didn't load",
                              message: "Your answer is saved. \(message)") {
                        Button("Try again", action: onRetry)
                        Button("Change the route", action: onChange)
                            .buttonStyle(PitTextLinkStyle(tone: .muted, small: true, arrow: nil))
                    }
                    .frame(maxWidth: 640, alignment: .leading)
                }
            }
            .padding(.top, 24)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

/// The path card itself (the site's `FirstRunPlan` on the hero's path card): the route's
/// name, its steps on a lane, the one go button into the next lesson. On regular width a still
/// sits across its top, as on the site: the mechanism for the build path, the lit robot for any
/// other route (`Still.startPlan(path:)`). Phones drop the photo.
struct HomeStartPlanCard: View {
    let model: HomeStartPlanModel
    var wide = false
    var arriving = false
    let onChange: () -> Void

    @Environment(\.pitMetrics) private var metrics
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    /// The next step's LED, switched on as the steps arrive.
    @State private var nextLit = true

    private var total: Int { model.total }
    private var done: Int { model.doneCount }

    private var stepsLabel: String {
        done == 0 ? "\(total) steps" : "\(total) steps, \(done) done"
    }

    var body: some View {
        PitCard(padding: 0) {
            if wide {
                StillView(Still.startPlan(path: model.pathSlug), ratio: 16 / 7.2, radius: 0)
                    .clipShape(UnevenRoundedRectangle(topLeadingRadius: LF.Radius.l, topTrailingRadius: LF.Radius.l, style: .continuous))
            }
            VStack(alignment: .leading, spacing: 0) {
                LabelText(stepsLabel)
                    .accessibilityLabel("Route \(model.pathTitle), \(done) of \(total) done")
                Text(model.pathTitle)
                    .lfText(.h3)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.top, 8)
                Text(done >= total
                     ? "That is the threshold that makes it stick. Keep working down the route, everything below it is open and free."
                     : "Learners who clear five lessons in their first week are about five times more likely to still be building three weeks later. One at a time.")
                    .lfText(.small)
                    .fixedSize(horizontal: false, vertical: true)
                    .frame(maxWidth: 520, alignment: .leading)
                    .padding(.top, 8)

                lane
                    .padding(.top, 20)

                if let next = model.next {
                    nextAction(next)
                        .padding(.top, 20)
                }

                HomeFlowLayout(spacing: 20, lineSpacing: 0) {
                    Button(model.tailored
                           ? "Not your subteam? Change the route"
                           : "Tell us what you do and we'll cut this to fit", action: onChange)
                        .buttonStyle(PitTextLinkStyle(tone: .muted, arrow: nil))
                        .accessibilityHint("Shows the question again")
                    NavigationLink(value: AppRoute.path(model.pathSlug)) {
                        Text("See the whole route")
                    }
                    .buttonStyle(.textLink)
                }
                .padding(.top, 12)
            }
            .padding(metrics.cardPadding)
        }
        .modifier(HomeArrival(active: arriving, offset: 64,
                              animation: LF.Motion.timing(LF.Motion.Curve.springSoft, 0.64).delay(0.08)))
        .onAppear {
            guard arriving, !reduceMotion else { return }
            // Off while the steps slide in, then on with the LED's pop.
            nextLit = false
            Task { @MainActor in
                try? await Task.sleep(for: .milliseconds(300))
                nextLit = true
            }
        }
    }

    // MARK: The single action

    private func nextAction(_ next: HomeStartPlanModel.Next) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            NavigationLink(value: AppRoute.lesson(next.row.lesson.lessonID)) {
                HStack(spacing: 10) {
                    Text("Start step \(next.step)")
                    PitArrow(.forward, size: 18)
                }
            }
            .buttonStyle(.goFull)
            .accessibilityHint("Opens \(next.row.lesson.title)")
            LearnWholeWords(text: [next.row.lesson.title, next.readMins.map { "\($0) min read" }, "quiz at the end"]
                .compactMap { $0 }
                .joined(separator: ", ")) { string in
                Text(string)
                    .lfText(.small)
                    .multilineTextAlignment(.leading)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
    }

    // MARK: The steps

    private var lane: some View {
        VStack(alignment: .leading, spacing: 4) {
            ForEach(Array(model.rows.enumerated()), id: \.element.id) { index, row in
                let isNext = model.next?.step == index + 1
                lessonRow(row, number: index + 1, isNext: isNext, last: index == model.rows.count - 1)
                    .modifier(HomeArrival(active: arriving, offset: 22,
                                          animation: LF.Motion.timing(LF.Motion.Curve.easeEnter, 0.48)
                                              .delay(0.22 + 0.055 * Double(index))))
            }
        }
    }

    private func lessonRow(_ row: HomeStartPlanModel.Row, number: Int, isNext: Bool, last: Bool) -> some View {
        // At the accessibility sizes "Done" and "Next" go under the department rather than
        // taking a column the title needs.
        let stateBelow = dynamicTypeSize.isAccessibilitySize
        let word: String? = row.done ? "Done" : (isNext ? "Next" : nil)
        return NavigationLink(value: AppRoute.lesson(row.lesson.lessonID)) {
            HomeLaneRow(lit: row.done || (isNext && nextLit), last: last) {
                HStack(alignment: .firstTextBaseline, spacing: 10) {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(row.lesson.title)
                            .font(LF.Fonts.body(15, weight: .medium, relativeTo: .subheadline))
                            .foregroundStyle(row.done ? LF.Palette.muted : LF.Palette.ink)
                            .multilineTextAlignment(.leading)
                            .fixedSize(horizontal: false, vertical: true)
                        LabelText(row.departmentName)
                            .multilineTextAlignment(.leading)
                            .fixedSize(horizontal: false, vertical: true)
                        if stateBelow, let word {
                            LabelText(word, color: LF.Palette.goInk)
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    if !stateBelow, let word {
                        LabelText(word, color: LF.Palette.goInk)
                            .fixedSize()
                    }
                }
            }
        }
        .buttonStyle(HomePlanRowStyle())
        .accessibilityLabel("Lesson \(number) of \(total): \(row.lesson.title)")
        .accessibilityValue([row.departmentName, row.done ? "done" : (isNext ? "next" : nil)].compactMap { $0 }.joined(separator: ", "))
        .accessibilityHint("Opens the lesson")
    }
}

/// A plan step as the link: the lane's geometry untouched, a `sunk` wash under a pointer
/// (40%, 70% while held) and the keyboard focus ring, both a little outside the step.
private struct HomePlanRowStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        HomePlanRow(configuration: configuration)
    }
}

private struct HomePlanRow: View {
    let configuration: ButtonStyleConfiguration

    @Environment(\.isFocused) private var isFocused
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var isHovering = false

    private var wash: Double {
        if configuration.isPressed { return 0.7 }
        return isHovering ? 0.4 : 0
    }

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: LF.Radius.s, style: .continuous)
        configuration.label
            .environment(\.pitHovered, isHovering)
            .frame(maxWidth: .infinity, minHeight: LF.Metrics.tap, alignment: .topLeading)
            .contentShape(Rectangle())
            .background {
                shape.fill(LF.Palette.sunk.opacity(wash))
                    .padding(.horizontal, -8)
                    .padding(.vertical, -2)
            }
            .overlay {
                if isFocused {
                    shape.strokeBorder(LF.Palette.goInk, lineWidth: 2)
                        .padding(.horizontal, -8)
                        .padding(.vertical, -2)
                }
            }
            .onHover { isHovering = $0 }
            #if os(iOS)
            .hoverEffectDisabled()
            #endif
            .focusEffectDisabled()
            .animation(reduceMotion ? nil : (isHovering ? LF.Motion.hoverIn : LF.Motion.hoverOut), value: isHovering)
    }
}

// MARK: - The moment

/// Comes in from `offset` points to the right and fades up with `animation`, once, when it
/// first appears while `active`. Nothing under Reduce Motion: it's simply there.
private struct HomeArrival: ViewModifier {
    let active: Bool
    let offset: CGFloat
    let animation: Animation

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var arrived = false

    func body(content: Content) -> some View {
        let waiting = active && !reduceMotion && !arrived
        content
            .offset(x: waiting ? offset : 0)
            .opacity(waiting ? 0 : 1)
            .onAppear {
                guard active, !reduceMotion, !arrived else { return }
                withAnimation(animation) { arrived = true }
            }
    }
}

/// The question leaving when an answer is picked: 36pt to the left, down to 0.985 and faded
/// (run inside `homeLeave`'s 200ms curve, `HomeView.chooseStartGoal`).
private struct HomeLeaveEffect: ViewModifier {
    let gone: Bool

    func body(content: Content) -> some View {
        content
            .offset(x: gone ? -36 : 0)
            .scaleEffect(gone ? 0.985 : 1)
            .opacity(gone ? 0 : 1)
    }
}

extension AnyTransition {
    /// The start question's exit when an answer is picked (spec 2.7).
    @MainActor static var homeLeave: AnyTransition {
        .asymmetric(insertion: .opacity,
                    removal: .modifier(active: HomeLeaveEffect(gone: true), identity: HomeLeaveEffect(gone: false)))
    }
}

extension Animation {
    /// The 200ms curve the start question leaves on, `cubic-bezier(.4, 0, 1, 1)`.
    static var homeLeave: Animation { .timingCurve(0.4, 0, 1, 1, duration: 0.2) }
}

// MARK: - Preview data

enum HomeStartPreviewData {
    /// The real plan for "Programming & controls" from the preview catalogue's lessons.
    static var plan: StartPlan {
        let lessons = Array(PreviewData.allLessons.prefix(5)).map { location in
            StartPlan.Lesson(
                lessonID: location.lesson.id,
                title: location.lesson.title,
                departmentSlug: location.department.slug,
                departmentName: location.department.name,
                moduleSlug: location.module.slug,
                slug: location.lesson.slug,
                minutes: 2
            )
        }
        return StartPlan(
            goal: .init(id: "code", label: "Programming & controls", blurb: "Robot code, sensors, autonomous.", pathSlug: "become-a-robot-programmer"),
            pathSlug: "become-a-robot-programmer",
            pathTitle: "Become a Robot Programmer",
            lessons: lessons
        )
    }
}

#Preview("Start question, iPhone", traits: .fixedLayout(width: 393, height: 1500)) {
    let model = AppModel.preview(signedIn: false, phase: .new)
    ScrollView {
        HomeStartPicker(
            answers: HomeStartAnswer.all(reference: model.reference, catalog: model.catalog),
            lessonCount: 394, departmentCount: 11,
            onChoose: { _ in }, onBrowse: {}, onSkip: {}
        )
        .padding(LF.Metrics.gutter)
    }
    .groundBackground()
}

#Preview("Start question, changing, dark", traits: .fixedLayout(width: 393, height: 1500)) {
    let model = AppModel.preview(signedIn: false, phase: .new)
    ScrollView {
        HomeStartPicker(
            answers: HomeStartAnswer.all(reference: model.reference, catalog: model.catalog),
            lessonCount: 394, departmentCount: 11, selectedID: "code",
            onChoose: { _ in }, onBrowse: {}, onSkip: {}
        )
        .padding(LF.Metrics.gutter)
    }
    .groundBackground()
    .environment(\.colorScheme, .dark)
}

#Preview("Start plan, iPhone", traits: .fixedLayout(width: 393, height: 1400)) {
    let model = AppModel.preview(signedIn: false, phase: .new)
    let store = StartPlanStore.preview(goal: "code", plan: HomeStartPreviewData.plan)
    NavigationStack {
        ScrollView {
            HomeStartPlanSection(
                phase: .ready(HomeStartPlanModel(plan: HomeStartPreviewData.plan, store: store, catalog: model.catalog,
                                                 progress: model.progress, reference: model.reference)),
                pathSlug: "become-a-robot-programmer", pathTitle: "Become a Robot Programmer", handle: nil,
                arriving: true,
                onChange: {}, onRetry: {}
            )
            .padding(LF.Metrics.gutter)
            .padding(.top, 16)
        }
        .groundBackground()
    }
    .appEnvironment(model)
}

#Preview("Start plan, iPad, dark", traits: .fixedLayout(width: 760, height: 1400)) {
    let model = AppModel.preview(signedIn: true, phase: .new)
    let store = StartPlanStore.preview(goal: "code", plan: HomeStartPreviewData.plan)
    NavigationStack {
        ScrollView {
            VStack(spacing: 24) {
                HomeStartPlanSection(
                    phase: .ready(HomeStartPlanModel(plan: HomeStartPreviewData.plan, store: store, catalog: model.catalog,
                                                     progress: model.progress, reference: model.reference)),
                    pathSlug: "become-a-robot-programmer", pathTitle: "Become a Robot Programmer", handle: "maya_builds", wide: true,
                    onChange: {}, onRetry: {}
                )
                HomeStartPlanSection(
                    phase: .failed("Check your connection and try again."),
                    pathSlug: "become-a-robot-programmer", pathTitle: "Become a Robot Programmer", handle: nil, wide: true,
                    onChange: {}, onRetry: {}
                )
            }
            .padding(28)
            .pitWidth(704)
        }
        .groundBackground()
    }
    .appEnvironment(model)
    .environment(\.colorScheme, .dark)
}

#Preview("Start question folded", traits: .fixedLayout(width: 393, height: 260)) {
    HomeStartPrompt(onOpen: {})
        .padding(LF.Metrics.gutter)
        .frame(maxHeight: .infinity, alignment: .top)
        .groundBackground()
}
