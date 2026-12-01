import SwiftUI

/// The lesson's quiz, and the done card it turns into once it's passed.
///
///     QuizView(lessonID: lesson.id, quiz: body.quiz, nextLesson: next) { goToNext() }
///
/// Same rules as learnfrc.com (`lesson-complete.tsx`), kept in `QuizSheet`:
/// every question must be right; a right answer stays banked through every retry; the
/// explanation appears after the same question is missed twice; the right option is never
/// revealed. A full pass calls `ProgressStore.complete(lessonID:answers:)`, so the server
/// re-grades it; the done card shows the real XP and badges from that response, "will sync"
/// when it was queued offline, and "on this device" for guests.
///
/// The quiz is one card with every question on it (so the laptop answer pad, the kept state
/// and the screenshot script work as before), each drawn as the site's question. Checking
/// marks the answers one question at a time, the first after 160ms and then every 280ms (all
/// at once under Reduce Motion).
///
/// A lesson with no quiz gets an empty state with a single "Mark complete".
struct QuizView: View {
    let lessonID: UUID
    let quiz: [QuizQuestion]
    var nextLesson: LessonLocation?
    /// Opens the next lesson (or the department when this is the last one). nil hides the button.
    var onContinue: (() -> Void)?
    /// Called after the card changes height (passed, or marked not done), so the lesson can
    /// bring it back into view.
    var onSettled: (() -> Void)?
    /// Asks the lesson to scroll to an anchor on the sheet (the first question to redo after
    /// a retry, `QuizView.questionAnchor(_:)`).
    var onScrollTo: ((String) -> Void)?
    /// Where the quiz leaves its state for when it's built again (the window's
    /// `WindowNavigation.memory`): the Mac rebuilds a tab's stack on every tab switch, and a
    /// half-answered quiz should come back as it was. nil keeps nothing.
    var memory: ScreenMemory?
    /// The tab whose stack the lesson sits in (`\.navigationTab`). The quiz is kept per tab:
    /// the same lesson open in two tabs has two answer sheets.
    var memoryTab: AppTab?

    @Environment(ProgressStore.self) private var progress
    @Environment(AccountStore.self) private var account
    @Environment(CatalogStore.self) private var catalog
    @Environment(\.lessonAccountRequest) private var accountRequest
    @Environment(\.openURL) private var openURL
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    /// The lesson is showing its laptop-posture deck: hand the answer pad up to it.
    @Environment(\.lessonQuizPadRequested) private var padRequested

    // Every @State here is set exactly once, in the designated init (no declared defaults to
    // overwrite: with iOS 27's @State macro an init can't replace a declared initial value).
    @State private var sheet: QuizSheet
    @State private var isSaving: Bool
    @State private var message: String?
    @State private var session: CompletionResult?
    @State private var justPassed: Bool
    @State private var milestone: LessonMilestone?
    /// The question on the laptop answer pad (`QuizAnswerPad`).
    @State private var padIndex: Int
    /// Counts picks on the pad, so a move to the next question waits for the latest one.
    @State private var padPicks: Int
    /// The questions the last check marked, in order, and how many of them are showing
    /// whether they're right yet (the reveal steps through them). Empty: all showing.
    @State private var checking: [Int]
    @State private var revealedCount: Int
    /// Goes up with every check, retry or reset, so an old reveal stops stepping.
    @State private var checkRun: Int
    @Environment(\.dynamicTypeSize) private var typeSize

    /// The scroll anchor of question `index` on the answer sheet.
    static func questionAnchor(_ index: Int) -> String { "lesson-quiz-question-\(index)" }

    /// What the quiz keeps in `memory`, under `"quiz/<tab>/<lesson id>"`: everything on the
    /// card that isn't in `ProgressStore`, so a rebuilt card looks the way it was left.
    struct Remembered: Hashable, Sendable {
        var sheet: QuizSheet
        var session: CompletionResult?
        var justPassed: Bool
        var milestone: LessonMilestone?
    }

    /// One tab's answer sheet for a lesson ("-" outside a tab, as in previews).
    static func memoryKey(_ lessonID: UUID, tab: AppTab?) -> String {
        "quiz/\(tab?.rawValue ?? "-")/\(lessonID.uuidString)"
    }

    init(
        lessonID: UUID,
        quiz: [QuizQuestion],
        nextLesson: LessonLocation? = nil,
        memory: ScreenMemory? = nil,
        memoryTab: AppTab? = nil,
        onContinue: (() -> Void)? = nil,
        onSettled: (() -> Void)? = nil,
        onScrollTo: ((String) -> Void)? = nil
    ) {
        let fresh = QuizSheet(quiz: quiz)
        // Only a sheet for these same questions: the catalogue may have changed the quiz since.
        let kept = memory?.value(Remembered.self, for: Self.memoryKey(lessonID, tab: memoryTab))
            .flatMap { $0.sheet.key == fresh.key && $0.sheet.optionCounts == fresh.optionCounts ? $0 : nil }
        #if DEBUG
        // App Store screenshots: answers ticked by `-LFShotQuiz`.
        let start = kept?.sheet ?? ScreenshotScript.ticked(fresh)
        #else
        let start = kept?.sheet ?? fresh
        #endif
        self.init(
            lessonID: lessonID,
            quiz: quiz,
            nextLesson: nextLesson,
            memory: memory,
            memoryTab: memoryTab,
            onContinue: onContinue,
            onSettled: onSettled,
            onScrollTo: onScrollTo,
            startingSheet: start,
            startingSession: kept?.session,
            startingJustPassed: kept?.justPassed,
            startingMilestone: kept?.milestone
        )
    }

    /// Previews: start from a given sheet or a completion made "on this screen".
    init(
        lessonID: UUID,
        quiz: [QuizQuestion],
        nextLesson: LessonLocation? = nil,
        previewSheet: QuizSheet,
        previewSession: CompletionResult? = nil
    ) {
        self.init(
            lessonID: lessonID,
            quiz: quiz,
            nextLesson: nextLesson,
            memory: nil,
            memoryTab: nil,
            onContinue: {},
            onSettled: nil,
            onScrollTo: nil,
            startingSheet: previewSheet,
            startingSession: previewSession,
            startingJustPassed: nil,
            startingMilestone: nil
        )
    }

    private init(
        lessonID: UUID,
        quiz: [QuizQuestion],
        nextLesson: LessonLocation?,
        memory: ScreenMemory?,
        memoryTab: AppTab?,
        onContinue: (() -> Void)?,
        onSettled: (() -> Void)?,
        onScrollTo: ((String) -> Void)?,
        startingSheet: QuizSheet,
        startingSession: CompletionResult?,
        startingJustPassed: Bool?,
        startingMilestone: LessonMilestone?
    ) {
        self.lessonID = lessonID
        self.quiz = quiz
        self.nextLesson = nextLesson
        self.memory = memory
        self.memoryTab = memoryTab
        self.onContinue = onContinue
        self.onSettled = onSettled
        self.onScrollTo = onScrollTo
        _sheet = State(initialValue: startingSheet)
        _isSaving = State(initialValue: false)
        _message = State(initialValue: nil)
        _session = State(initialValue: startingSession)
        _justPassed = State(initialValue: startingJustPassed ?? (startingSession != nil))
        _milestone = State(initialValue: startingMilestone)
        _padIndex = State(initialValue: 0)
        _padPicks = State(initialValue: 0)
        _checking = State(initialValue: [])
        _revealedCount = State(initialValue: 0)
        _checkRun = State(initialValue: 0)
    }

    private var isCompleted: Bool { progress.isCompleted(lessonID) }
    /// Until the account state is known a completion could go to the wrong place, so the
    /// controls wait (the site's `ready`).
    private var ready: Bool { !account.isLoading }

    var body: some View {
        // A ZStack, not a Group: while the quiz card fades into the done card they overlap
        // in place, so the card's top stays where the quiz's was and the page doesn't jump
        // down to whatever followed the (much taller) quiz.
        ZStack(alignment: .top) {
            if isCompleted {
                QuizSignOffCard(
                    content: signOffContent,
                    onContinue: { onContinue?() },
                    onMarkUnread: { Task { await markUnread() } },
                    onDismissMilestone: { milestone = nil },
                    onAccount: requestAccount
                )
                .transition(.opacity)
            } else if sheet.hasQuiz {
                answerSheet
                    .transition(.opacity)
            } else {
                noQuiz
                    .transition(.opacity)
            }
        }
        .animation(reduceMotion ? nil : LF.Motion.reveal, value: isCompleted)
        .onChange(of: isCompleted) { wasCompleted, nowCompleted in
            // Marked not done somewhere else (another device, the header): hand back a fresh sheet.
            if wasCompleted, !nowCompleted, !isSaving {
                sheet.reset()
                stopReveal()
                justPassed = false
                session = nil
                milestone = nil
            }
        }
        // Kept for when this card is built again (a Mac tab switch). Never read back while
        // the card is alive, so nothing here can feed back into it.
        .onChange(of: remembered) { _, remembered in
            memory?.set(remembered, for: Self.memoryKey(lessonID, tab: memoryTab))
        }
        .preference(key: QuizPadPreference.self, value: padRequested ? padModel : nil)
    }

    private var remembered: Remembered {
        Remembered(sheet: sheet, session: session, justPassed: justPassed, milestone: milestone)
    }

    // MARK: The quiz card

    private var answerSheet: some View {
        PitCard {
            head

            VStack(alignment: .leading, spacing: 0) {
                ForEach(Array(quiz.enumerated()), id: \.offset) { index, question in
                    QuizQuestionView(index: index, question: question, sheet: sheet, revealed: isRevealed(index)) { option in
                        guard sheet.canSelect(index) else { return }
                        if sheet.selection(index) != option { Haptics.select() }
                        sheet.select(option, for: index)
                    }
                    .padding(.vertical, 22)
                    .overlay(alignment: .top) {
                        if index > 0 { Rule() }
                    }
                    .id(Self.questionAnchor(index))
                }
            }
            .padding(.top, 6)
            .animation(reduceMotion ? nil : LF.Motion.accordion, value: sheet)

            footer
                .padding(.top, 20)
                .frame(maxWidth: .infinity, alignment: .leading)
                .overlay(alignment: .top) { Rule() }
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Quiz")
    }

    /// "Quiz", what it asks of you, and a pip per question.
    private var head: some View {
        VStack(alignment: .leading, spacing: 0) {
            ViewThatFits(in: .horizontal) {
                HStack(alignment: .center, spacing: 16) {
                    Text("Quiz").lfText(.h3)
                    Text(countLine)
                        .lfText(.small)
                        .frame(maxWidth: .infinity, alignment: .leading)
                    pips
                }
                VStack(alignment: .leading, spacing: 8) {
                    HStack(alignment: .center, spacing: 16) {
                        Text("Quiz").lfText(.h3)
                        Spacer(minLength: 0)
                        pips
                    }
                    Text(countLine)
                        .lfText(.small)
                        .fixedSize(horizontal: false, vertical: true)
                }
            }
            Text("Get all \(sheet.count) right to finish the lesson. Miss one and only that question comes back: anything you already got right stays banked.")
                .lfText(.small)
                .fixedSize(horizontal: false, vertical: true)
                .padding(.top, 8)
        }
    }

    private var countLine: String {
        let questions = "\(sheet.count) question\(LessonText.plural(sheet.count))"
        return account.isSignedIn ? "\(questions). Passing completes the lesson." : "\(questions). No account needed."
    }

    /// One pip per question: the one to answer next in ink, a banked one green, a missed one
    /// red once the check reaches it. Read out as answered (or banked) of the total.
    private var pips: some View {
        let next = quiz.indices.first { !sheet.isLocked($0) && sheet.selection($0) == nil }
        let states: [QuizPipState] = quiz.indices.map { index in
            if sheet.isLocked(index) && isRevealed(index) { return .right }
            if sheet.graded && !sheet.isLocked(index) && isRevealed(index) { return .wrong }
            if !sheet.graded && index == next { return .now }
            return .idle
        }
        return QuizPips(states: states)
            .fixedSize()
            .accessibilityElement(children: .ignore)
            .accessibilityLabel("Quiz progress")
            .accessibilityValue("\(sheet.meterCount) of \(sheet.count) \(sheet.attempts > 0 ? "banked" : "answered")")
    }

    @ViewBuilder
    private var footer: some View {
        if sheet.graded && !sheet.passed {
            VStack(alignment: .leading, spacing: 16) {
                let layout = typeSize.isAccessibilitySize
                    ? AnyLayout(VStackLayout(alignment: .leading, spacing: 12))
                    : AnyLayout(HStackLayout(alignment: .center, spacing: 16))
                layout {
                    PitRing(
                        value: Double(revealedRight),
                        max: Double(max(1, sheet.count)),
                        size: 56,
                        label: "\(sheet.lockedCount) of \(sheet.count) right"
                    ) {
                        Text("\(revealedRight)")
                            .font(LF.Fonts.display(18, relativeTo: .title3).monospacedDigit())
                            .foregroundStyle(LF.Palette.ink)
                    }
                    Text(gradedStatus)
                        .font(LF.Fonts.body(15, relativeTo: .subheadline))
                        .lineSpacing(15 * 0.15)
                        .foregroundStyle(LF.Palette.muted)
                        .fixedSize(horizontal: false, vertical: true)
                        .frame(maxWidth: .infinity, alignment: .leading)
                }
                Button(retryLabel) {
                    retry()
                }
                .buttonStyle(.go)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        } else if !sheet.graded || isSaving {
            VStack(alignment: .leading, spacing: 10) {
                Button {
                    submit()
                } label: {
                    Text(isSaving ? "Saving…" : "Check my answers")
                }
                .buttonStyle(.go)
                .disabled(!sheet.allAnswered || isSaving || !ready)
                .accessibilityHint(sheet.allAnswered ? "Marks every answer. All right completes the lesson." : "Answer every question first.")
                if !sheet.allAnswered {
                    Text("Answer every question to check them.")
                        .lfText(.small)
                        .fixedSize(horizontal: false, vertical: true)
                }
                if let message {
                    errorNotice(message)
                        .padding(.top, 4)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }

    /// How many of the answers the check has shown so far were right: the ring counts up as
    /// the reveal steps through them.
    private var revealedRight: Int {
        quiz.indices.filter { sheet.isLocked($0) && isRevealed($0) }.count
    }

    private var gradedStatus: AttributedString {
        if sheet.lockedCount > 0 {
            var lead = AttributedString("\(sheet.lockedCount) of \(sheet.count) banked.")
            lead.font = LF.Fonts.body(15, weight: .medium, relativeTo: .subheadline)
            lead.foregroundColor = LF.Palette.ink
            return lead + AttributedString(" Just \(sheet.remaining) to go, the rest stay saved.")
        }
        return AttributedString("Not this time. Nothing is lost, take another run at \(sheet.count == 1 ? "it" : "them").")
    }

    private var retryLabel: String {
        if sheet.remaining == sheet.count { return "Try again" }
        return sheet.remaining == 1 ? "Retry that one" : "Retry those \(sheet.remaining)"
    }

    // MARK: No quiz written yet

    private var noQuiz: some View {
        VStack(alignment: .leading, spacing: 12) {
            PitEmptyState(
                title: "Nothing to answer on this one",
                message: "Read it all? Mark it done and it counts toward the department, signed in or not."
            ) {
                Button(isSaving ? "Saving…" : "Mark complete") {
                    completeWithoutQuiz()
                }
                .disabled(isSaving || !ready)
            }
            if let message {
                errorNotice(message)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    // MARK: The check, one question at a time

    /// Whether question `index` shows if it's right yet.
    private func isRevealed(_ index: Int) -> Bool {
        guard let position = checking.firstIndex(of: index) else { return true }
        return position < revealedCount
    }

    /// Marks `questions` one at a time: the first after 160ms, then every 280ms. Under Reduce
    /// Motion they all show at once.
    private func startReveal(_ questions: [Int]) {
        checkRun += 1
        guard !reduceMotion, !questions.isEmpty else {
            checking = []
            revealedCount = 0
            return
        }
        checking = questions
        revealedCount = 0
        let run = checkRun
        Task { @MainActor in
            try? await Task.sleep(for: .milliseconds(160))
            for step in 1...questions.count {
                guard run == checkRun else { return }
                withAnimation(LF.Motion.reveal) { revealedCount = step }
                if step < questions.count {
                    try? await Task.sleep(for: .milliseconds(280))
                }
            }
        }
    }

    /// Everything showing, and any reveal still stepping stopped.
    private func stopReveal() {
        checkRun += 1
        checking = []
        revealedCount = 0
    }

    // MARK: The laptop answer pad

    /// The question the pad shows: the one picked there, unless it has been banked since, in
    /// which case the first question still open.
    private var padQuestion: Int {
        let open = quiz.indices.filter { !sheet.isLocked($0) }
        return open.contains(padIndex) ? padIndex : (open.first ?? 0)
    }

    /// What the pad shows: nothing once the lesson is complete (the done card has the floor).
    private var padModel: QuizPadModel? {
        guard !isCompleted else { return nil }
        let index = padQuestion
        let content: QuizPadModel.Content
        if sheet.hasQuiz, quiz.indices.contains(index) {
            content = .questions(quiz[index])
        } else if !sheet.hasQuiz {
            content = .markComplete
        } else {
            return nil
        }
        return QuizPadModel(
            content: content,
            index: index,
            count: sheet.count,
            sheet: sheet,
            isSaving: isSaving,
            ready: ready,
            message: message,
            gradedStatus: gradedStatus,
            retryLabel: retryLabel,
            select: { option in padSelect(option, for: index) },
            show: { padShow($0) },
            submit: { submit() },
            retry: { retry() },
            markComplete: { completeWithoutQuiz() }
        )
    }

    /// A pick on the pad: the same rule as the sheet, then on to the next question still
    /// unanswered after a moment, so the pick is seen landing first.
    private func padSelect(_ option: Int, for index: Int) {
        guard sheet.canSelect(index) else { return }
        if sheet.selection(index) != option { Haptics.select() }
        sheet.select(option, for: index)
        padPicks += 1
        let pick = padPicks
        guard let next = quiz.indices.first(where: { $0 > index && sheet.canSelect($0) && sheet.selection($0) == nil })
            ?? quiz.indices.first(where: { sheet.canSelect($0) && sheet.selection($0) == nil }) else { return }
        Task { @MainActor in
            try? await Task.sleep(for: .milliseconds(450))
            guard pick == padPicks, !sheet.graded else { return }
            padShow(next)
        }
    }

    /// Puts question `index` on the pad and the page above at that question.
    private func padShow(_ index: Int) {
        guard quiz.indices.contains(index) else { return }
        padIndex = index
        onScrollTo?(Self.questionAnchor(index))
    }

    // MARK: The done card

    private var signOffContent: QuizSignOffCard.Content {
        let signedIn = account.isSignedIn
        let stored = progress.completions.first { $0.lessonID == lessonID }
        return QuizSignOffCard.Content(
            completedOn: stored?.completedAt,
            signedIn: signedIn,
            completedTotal: session?.delivery == .server ? max(session?.completedCount ?? 0, progress.completedTotal) : progress.completedTotal,
            session: session,
            justPassed: justPassed,
            isPending: progress.isPending(lessonID),
            storedXP: stored?.xpAwarded ?? 0,
            momentumBadge: catalog.achievement(slug: "five-lessons")?.name ?? "Warmed Up",
            nextTitle: nextLesson?.lesson.title,
            hasContinue: onContinue != nil,
            quiz: quiz,
            milestone: milestone,
            username: account.profile?.username,
            isSaving: isSaving,
            ready: ready,
            message: message
        )
    }

    // MARK: Actions

    private func submit() {
        guard ready, !isSaving, sheet.allAnswered else { return }
        let open = quiz.indices.filter { !sheet.isLocked($0) }
        let passed = sheet.grade()
        startReveal(open)
        if passed {
            Haptics.success()
            justPassed = true
            save(answers: sheet.submission)
        } else {
            Haptics.warning()
            lessonAnnounce(String(gradedStatus.characters))
        }
    }

    /// A lesson with no quiz: "Mark complete".
    private func completeWithoutQuiz() {
        guard ready, !isSaving else { return }
        Haptics.success()
        justPassed = true
        save(answers: [])
    }

    /// Back to the questions still wrong, and the page to the first of them (it's usually
    /// above the fold by now: the retry button sits at the foot of the sheet).
    private func retry() {
        stopReveal()
        LF.Motion.perform(LF.Motion.accordion) { sheet.retry() }
        Haptics.select()
        if let first = quiz.indices.first(where: { !sheet.isLocked($0) }) {
            padIndex = first
            onScrollTo?(Self.questionAnchor(first))
        }
    }

    /// Starts saving. `isSaving` goes up before the task, in the same tap, so a fast second
    /// tap finds the button already disabled and can't send a second completion.
    private func save(answers: [Int]) {
        isSaving = true
        message = nil
        Task { await persist(answers: answers) }
    }

    /// Saves the completion. The server re-grades the answers and is the authority for XP.
    private func persist(answers: [Int]) async {
        isSaving = true
        defer { isSaving = false }
        do {
            let result = try await progress.complete(lessonID: lessonID, answers: answers)
            session = result
            if result.delivery == .server, account.profile?.username?.isEmpty == false {
                let total = max(result.completedCount, progress.completedTotal)
                if let reached = LessonMilestone.resolve(total: total) {
                    // Spent as soon as the completion is real, whether or not they share.
                    LessonMilestone.remember(reached.key)
                    milestone = reached
                }
            }
            lessonAnnounce(announcement(for: result))
            onSettled?()
        } catch {
            // The pass didn't stick: hand the sheet back, answers kept, ready to submit again.
            justPassed = false
            stopReveal()
            sheet.reopen()
            message = APIError.from(error).message
            Haptics.warning()
            lessonAnnounce("Couldn't save. \(APIError.from(error).message)")
        }
    }

    /// "Mark it not done again": the server refunds the XP; a fresh sheet comes back.
    private func markUnread() async {
        guard ready, !isSaving else { return }
        isSaving = true
        message = nil
        defer { isSaving = false }
        let previous = (sheet, justPassed, session, milestone)
        sheet.reset()
        stopReveal()
        justPassed = false
        session = nil
        milestone = nil
        do {
            try await progress.uncomplete(lessonID: lessonID)
            Haptics.select()
            lessonAnnounce("Marked not done. The quiz is ready again.")
            onSettled?()
        } catch {
            (sheet, justPassed, session, milestone) = previous
            message = APIError.from(error).message
        }
    }

    private func announcement(for result: CompletionResult) -> String {
        switch result.delivery {
        case .server:
            var text = "Lesson complete. Plus \(result.xpAwarded) XP."
            if !result.newAchievements.isEmpty {
                text += " Badge unlocked: \(result.newAchievements.map(\.name).joined(separator: ", "))."
            }
            return text
        case .queued: return "Lesson complete. Saved on this device, it will sync when you're back online."
        case .guest: return "Lesson complete. Saved on this device."
        }
    }

    private func requestAccount(_ request: LessonAccountRequest) {
        if let accountRequest {
            accountRequest(request)
        } else if let location = catalog.location(of: lessonID) {
            openURL(request == .signUp
                ? LessonLinks.signUp(next: location, ref: "lesson-complete")
                : LessonLinks.logIn(next: location))
        }
    }

    private func errorNotice(_ message: String) -> some View {
        PitNotice(kind: .error, title: "Couldn't save", message: message)
            .accessibilityElement(children: .combine)
            .accessibilityLabel("Couldn't save. \(message)")
    }
}

// MARK: - Previews

@MainActor
private enum QuizPreview {
    /// "Building Autonomous Routines": not finished in the preview account.
    static var lesson: LessonLocation { PreviewData.lessonLocation }
    static var quiz: [QuizQuestion] { PreviewData.lessonBody.quiz }
    /// "Programming Basics": already finished in the preview account.
    static var doneLesson: LessonLocation { PreviewData.location(PreviewData.variablesLessonBody.id) }

    /// Two submits in: one banked, two missed twice (explanations showing).
    static var stuckSheet: QuizSheet {
        var sheet = QuizSheet(quiz: quiz)
        sheet.select(2, for: 0)
        sheet.select(1, for: 1)
        sheet.select(0, for: 2)
        sheet.grade()
        sheet.retry()
        sheet.select(2, for: 1)
        sheet.select(3, for: 2)
        sheet.grade()
        return sheet
    }

    static func page<Content: View>(@ViewBuilder _ content: () -> Content) -> some View {
        ScrollView {
            content()
                .padding(LF.Metrics.gutter)
                .padding(.vertical, 12)
                .frame(maxWidth: 680)
                .frame(maxWidth: .infinity)
        }
        .groundBackground()
    }
}

#Preview("Fresh quiz, iPhone", traits: .fixedLayout(width: 393, height: 1300)) {
    QuizPreview.page {
        QuizView(lessonID: QuizPreview.lesson.id, quiz: QuizPreview.quiz, nextLesson: nil) {}
    }
    .appEnvironment(.preview)
}

#Preview("Missed twice, iPhone dark", traits: .fixedLayout(width: 393, height: 1500)) {
    QuizPreview.page {
        QuizView(lessonID: QuizPreview.lesson.id, quiz: QuizPreview.quiz, previewSheet: QuizPreview.stuckSheet)
    }
    .appEnvironment(.preview)
    .environment(\.colorScheme, .dark)
}

#Preview("Done with XP, iPad", traits: .fixedLayout(width: 820, height: 1100)) {
    QuizPreview.page {
        QuizView(
            lessonID: QuizPreview.doneLesson.id,
            quiz: PreviewData.variablesLessonBody.quiz,
            nextLesson: PreviewData.allLessons[1],
            previewSheet: QuizSheet(quiz: PreviewData.variablesLessonBody.quiz),
            previewSession: PreviewData.completionResult
        )
    }
    .appEnvironment(.preview)
}

#Preview("Done, guest, iPad dark", traits: .fixedLayout(width: 820, height: 900)) {
    QuizPreview.page {
        QuizView(lessonID: PreviewData.allLessons[0].id, quiz: PreviewData.variablesLessonBody.quiz, nextLesson: PreviewData.allLessons[1]) {}
    }
    .appEnvironment(.preview(signedIn: false))
    .environment(\.colorScheme, .dark)
}

#Preview("Quiz and done card side by side", traits: .fixedLayout(width: 1240, height: 1500)) {
    ScrollView {
        HStack(alignment: .top, spacing: 36) {
            QuizView(lessonID: QuizPreview.lesson.id, quiz: QuizPreview.quiz, previewSheet: QuizPreview.stuckSheet)
            QuizView(
                lessonID: QuizPreview.doneLesson.id,
                quiz: PreviewData.variablesLessonBody.quiz,
                nextLesson: PreviewData.allLessons[1],
                previewSheet: QuizSheet(quiz: PreviewData.variablesLessonBody.quiz),
                previewSession: PreviewData.completionResult
            )
        }
        .padding(32)
    }
    .groundBackground()
    .appEnvironment(.preview(phase: .firstLesson))
}
