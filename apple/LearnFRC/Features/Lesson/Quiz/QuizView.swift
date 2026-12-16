import SwiftUI

/// The lesson's quiz, and the done card it turns into once it's passed.
///
///     QuizView(lessonID: lesson.id, quiz: body.quiz, nextLesson: next) { goToNext() }
///
/// Same rules as learnfrc.com's quiz card, kept in `QuizSheet`: the server grades, never the
/// app. "Check my answers" sends the picks to `ProgressStore.checkQuiz`
/// (`POST /api/app/quiz/check`) as original option indexes, whatever order the options were
/// shown in. Every question must be right.
///
/// - A miss shows the server's sentence ("2 of 3 right. Look back over the lesson and try
///   again.") and nothing else: no option or question is ever marked right or wrong. The
///   picks stay, every question's options are shuffled again, and "Check my answers" counts
///   down the wait the server gives before it can be tapped again. A check that comes too
///   soon (429) gets the same countdown with the server's sentence.
/// - A pass completes the lesson in that same call. The done card shows the real XP and
///   badges from the response ("on this device" for guests) and the explanations the server
///   sent with the pass.
/// - A check needs a connection and is never queued: offline, the card says so.
///
/// The quiz is one card with every question on it (so the laptop answer pad, the kept state
/// and the screenshot script work as before), each drawn as the site's question.
///
/// A lesson with no quiz gets an empty state with a single "Mark complete", which still saves
/// offline and syncs later.
struct QuizView: View {
    let lessonID: UUID
    let quiz: [QuizQuestion]
    var nextLesson: LessonLocation?
    /// Opens the next lesson (or the department when this is the last one). nil hides the button.
    var onContinue: (() -> Void)?
    /// Called after the card changes height (passed, or marked not done), so the lesson can
    /// bring it back into view.
    var onSettled: (() -> Void)?
    /// Asks the lesson to scroll to an anchor on the sheet (a question the laptop answer pad
    /// moved to, `QuizView.questionAnchor(_:)`).
    var onScrollTo: ((String) -> Void)?
    /// Where the quiz leaves its state for when it's built again (the window's
    /// `WindowNavigation.memory`): the Mac rebuilds a tab's stack on every tab switch, and a
    /// half-answered quiz should come back as it was, a check still on its way included
    /// (`Checking`). nil keeps nothing.
    var memory: ScreenMemory?
    /// The tab whose stack the lesson sits in (`\.navigationTab`). The quiz is kept per tab:
    /// the same lesson open in two tabs has two answer sheets.
    var memoryTab: AppTab?

    @Environment(ProgressStore.self) private var progress
    @Environment(AccountStore.self) private var account
    @Environment(CatalogStore.self) private var catalog
    @Environment(Connectivity.self) private var connectivity
    @Environment(\.lessonAccountRequest) private var accountRequest
    @Environment(\.openURL) private var openURL
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    /// The lesson is showing its laptop-posture deck: hand the answer pad up to it.
    @Environment(\.lessonQuizPadRequested) private var padRequested
    @Environment(\.dynamicTypeSize) private var typeSize

    // Every @State here is set exactly once, in the designated init (no declared defaults to
    // overwrite: with iOS 27's @State macro an init can't replace a declared initial value).
    @State private var sheet: QuizSheet
    /// A check or a "Mark complete" is on its way.
    @State private var isSaving: Bool
    @State private var notice: QuizNotice?
    @State private var session: CompletionResult?
    /// The server's explanations from a pass made on this screen, one per question.
    @State private var explanations: [String]
    @State private var justPassed: Bool
    @State private var milestone: LessonMilestone?
    /// The question on the laptop answer pad (`QuizAnswerPad`).
    @State private var padIndex: Int
    /// Counts picks on the pad, so a move to the next question waits for the latest one.
    @State private var padPicks: Int
    /// Now, as of the last tick of the wait's countdown (`runWait()`). Set to the moment a
    /// miss or a 429 lands, then once a second until the wait is over.
    @State private var clock: Date
    /// The check on its way, if one is: sent from this card, or from the copy of it that was
    /// here before (a Mac tab switch while it was out).
    @State private var checking: Checking?

    /// "You're offline. Connect to check your answers."
    static let offlineLine = "You're offline. Connect to check your answers."

    /// The scroll anchor of question `index` on the answer sheet.
    static func questionAnchor(_ index: Int) -> String { "lesson-quiz-question-\(index)" }

    /// What the quiz keeps in `memory`, under `"quiz/<tab>/<lesson id>"`: everything on the
    /// card that isn't in `ProgressStore`, so a rebuilt card looks the way it was left (the
    /// wait after a miss included: it keeps counting from when it started). A check still on
    /// its way is kept too, so a card rebuilt while it's out waits for that same check.
    struct Remembered: Hashable, Sendable {
        var sheet: QuizSheet
        var session: CompletionResult?
        var explanations: [String]
        var justPassed: Bool
        var milestone: LessonMilestone?
        var checking: Checking?
    }

    /// A check on its way. The task outlives the card that sent it (the Mac rebuilds a tab's
    /// stack on every tab switch), works out what the check left on the card once, and keeps
    /// that in `memory` the moment it lands.
    struct Checking: Hashable, Sendable {
        let id: UUID
        let task: Task<CheckLanding, Never>
    }

    /// What a check left on the card: the card itself (the reshuffle after a miss included,
    /// made once so every copy that waited on the check shows the same order) and any notice.
    struct CheckLanding: Sendable {
        enum Kind: Sendable { case passed, missed, waiting, failed }
        let kind: Kind
        let card: Remembered
        let notice: QuizNotice?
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
            .flatMap { $0.sheet.fingerprint == fresh.fingerprint && $0.sheet.optionCounts == fresh.optionCounts ? $0 : nil }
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
            startingExplanations: kept?.explanations ?? [],
            startingJustPassed: kept?.justPassed,
            startingMilestone: kept?.milestone,
            startingChecking: kept?.checking
        )
    }

    /// Previews: start from a given sheet or a completion made "on this screen".
    init(
        lessonID: UUID,
        quiz: [QuizQuestion],
        nextLesson: LessonLocation? = nil,
        previewSheet: QuizSheet,
        previewSession: CompletionResult? = nil,
        previewExplanations: [String] = []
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
            startingExplanations: previewExplanations,
            startingJustPassed: nil,
            startingMilestone: nil,
            startingChecking: nil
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
        startingExplanations: [String],
        startingJustPassed: Bool?,
        startingMilestone: LessonMilestone?,
        startingChecking: Checking?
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
        // A check sent from the copy of this card that was here before is still on its way.
        _isSaving = State(initialValue: startingChecking != nil)
        _notice = State(initialValue: nil)
        _session = State(initialValue: startingSession)
        _explanations = State(initialValue: startingExplanations)
        _justPassed = State(initialValue: startingJustPassed ?? (startingSession != nil))
        _milestone = State(initialValue: startingMilestone)
        _padIndex = State(initialValue: 0)
        _padPicks = State(initialValue: 0)
        _clock = State(initialValue: .now)
        _checking = State(initialValue: startingChecking)
    }

    private var isCompleted: Bool { progress.isCompleted(lessonID) }
    /// Until the account state is known a completion could go to the wrong place, so the
    /// controls wait (the site's `ready`).
    private var ready: Bool { !account.isLoading }
    private var offline: Bool { !connectivity.isOnline }
    /// Seconds left before the next check is allowed; nil when it's allowed now.
    private var waitSeconds: Int? { sheet.isWaiting(at: clock) ? sheet.secondsLeft(at: clock) : nil }
    /// The server's sentence for a check that came too soon, while that wait runs.
    private var waitNote: String? { waitSeconds == nil ? nil : sheet.waitNote }
    private var canCheck: Bool { ready && !isSaving && !offline && waitSeconds == nil && sheet.allAnswered }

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
                resetQuiz()
            }
        }
        // Kept for when this card is built again (a Mac tab switch). Never read back while
        // the card is alive, so nothing here can feed back into it.
        .onChange(of: remembered) { _, remembered in
            memory?.set(remembered, for: Self.memoryKey(lessonID, tab: memoryTab))
        }
        // The countdown after a miss: restarts with every new wait, ends with the wait.
        .task(id: sheet.waitUntil) { await runWait() }
        // A check on its way: show what it said once it lands.
        .task(id: checking?.id) { await waitForCheck() }
        .preference(key: QuizPadPreference.self, value: padRequested ? padModel : nil)
    }

    private var remembered: Remembered {
        Remembered(
            sheet: sheet, session: session, explanations: explanations,
            justPassed: justPassed, milestone: milestone, checking: checking
        )
    }

    // MARK: The quiz card

    private var answerSheet: some View {
        PitCard {
            head

            VStack(alignment: .leading, spacing: 0) {
                ForEach(Array(quiz.enumerated()), id: \.offset) { index, question in
                    QuizQuestionView(index: index, question: question, sheet: sheet, enabled: !isSaving) { option in
                        pick(option, for: index)
                    }
                    .padding(.vertical, 22)
                    .overlay(alignment: .top) {
                        if index > 0 { Rule() }
                    }
                    .id(Self.questionAnchor(index))
                }
            }
            .padding(.top, 6)
            // Picks, and the options moving to their new places after a miss.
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
            Text(sheet.count == 1
                ? "Get it right to finish the lesson. Miss it and you can try again after a short wait."
                : "Get all \(sheet.count) right to finish the lesson. Miss any and you'll see how many you got right, then you can try again after a short wait.")
                .lfText(.small)
                .fixedSize(horizontal: false, vertical: true)
                .padding(.top, 8)
        }
    }

    private var countLine: String {
        let questions = "\(sheet.count) question\(LessonText.plural(sheet.count))"
        return account.isSignedIn ? "\(questions). Passing completes the lesson." : "\(questions). No account needed."
    }

    /// One pip per question, the next one to answer in ink. They never show right or wrong.
    /// Read out as answered of the total.
    private var pips: some View {
        let next = quiz.indices.first { sheet.selection($0) == nil }
        return QuizPips(states: quiz.indices.map { $0 == next ? .now : .idle })
            .fixedSize()
            .accessibilityElement(children: .ignore)
            .accessibilityLabel("Quiz progress")
            .accessibilityValue("\(sheet.answeredCount) of \(sheet.count) answered")
    }

    /// What the last check said, then "Check my answers" (counting down through the wait).
    private var footer: some View {
        VStack(alignment: .leading, spacing: 16) {
            if let miss = sheet.lastMiss {
                missStatus(miss)
            }
            VStack(alignment: .leading, spacing: 10) {
                Button {
                    submit()
                } label: {
                    Text(Self.checkLabel(isChecking: isSaving, waitSeconds: waitSeconds))
                        .monospacedDigit()
                }
                .buttonStyle(.go)
                .disabled(!canCheck)
                .accessibilityLabel("Check my answers")
                .accessibilityValue(waitSeconds.map { "Available in \(Self.spokenWait($0))" } ?? "")
                .accessibilityHint(Self.checkHint(allAnswered: sheet.allAnswered))
                if let waitNote {
                    Text(waitNote)
                        .lfText(.small)
                        .fixedSize(horizontal: false, vertical: true)
                }
                if !sheet.allAnswered {
                    Text("Answer every question to check them.")
                        .lfText(.small)
                        .fixedSize(horizontal: false, vertical: true)
                }
                if offline {
                    QuizOfflineNote()
                        .padding(.top, 4)
                }
                if let notice {
                    errorNotice(notice)
                        .padding(.top, 4)
                }
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    /// The miss: a ring with how many were right and the server's sentence. Which ones were
    /// right is never shown, and once the server hides the count there's no ring, just the
    /// sentence.
    private func missStatus(_ miss: QuizSheet.Miss) -> some View {
        let layout = typeSize.isAccessibilitySize
            ? AnyLayout(VStackLayout(alignment: .leading, spacing: 12))
            : AnyLayout(HStackLayout(alignment: .center, spacing: 16))
        return layout {
            if let correct = miss.correct {
                PitRing(
                    value: Double(correct),
                    max: Double(max(1, miss.total)),
                    size: 56,
                    label: "\(correct) of \(miss.total) right"
                ) {
                    Text("\(correct)")
                        .font(LF.Fonts.display(18, relativeTo: .title3).monospacedDigit())
                        .foregroundStyle(LF.Palette.ink)
                }
            }
            Text(miss.message)
                .font(LF.Fonts.body(15, relativeTo: .subheadline))
                .lineSpacing(15 * 0.15)
                .foregroundStyle(LF.Palette.ink)
                .fixedSize(horizontal: false, vertical: true)
                .frame(maxWidth: .infinity, alignment: .leading)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(miss.message)
    }

    // MARK: The check button's words

    /// "Check my answers", "Checking…" while a check is on its way, or "Check again in 8s"
    /// while the wait after a miss runs. The quiz card and the laptop answer pad both use it.
    static func checkLabel(isChecking: Bool, waitSeconds: Int?) -> String {
        if isChecking { return "Checking…" }
        if let waitSeconds { return "Check again in \(shortWait(waitSeconds))" }
        return "Check my answers"
    }

    /// The wait on the button, as the site words it: "8s" under a minute, "2 min" past it.
    static func shortWait(_ seconds: Int) -> String {
        let s = max(0, seconds)
        return s < 60 ? "\(s)s" : "\((s + 59) / 60) min"
    }

    /// The wait as VoiceOver reads it, as the site words it: "8 seconds", "2 minutes".
    static func spokenWait(_ seconds: Int) -> String {
        let s = max(0, seconds)
        if s < 60 { return "\(s) second\(s == 1 ? "" : "s")" }
        let minutes = (s + 59) / 60
        return "\(minutes) minute\(minutes == 1 ? "" : "s")"
    }

    static func checkHint(allAnswered: Bool) -> String {
        allAnswered ? "Checks your answers. All right completes the lesson." : "Answer every question first."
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
            if let notice {
                errorNotice(notice)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    // MARK: The laptop answer pad

    /// The question the pad shows.
    private var padQuestion: Int {
        quiz.indices.contains(padIndex) ? padIndex : 0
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
            offline: offline,
            waitSeconds: waitSeconds,
            status: waitNote ?? sheet.lastMiss?.message,
            notice: notice,
            select: { option in padSelect(option, for: index) },
            show: { padShow($0) },
            submit: { submit() },
            markComplete: { completeWithoutQuiz() }
        )
    }

    /// A pick on the pad: the same rule as the sheet, then on to the next question still
    /// unanswered after a moment, so the pick is seen landing first.
    private func padSelect(_ option: Int, for index: Int) {
        guard !isSaving else { return }
        pick(option, for: index)
        padPicks += 1
        let pick = padPicks
        guard let next = quiz.indices.first(where: { $0 > index && sheet.selection($0) == nil })
            ?? quiz.indices.first(where: { sheet.selection($0) == nil }) else { return }
        Task { @MainActor in
            try? await Task.sleep(for: .milliseconds(450))
            guard pick == padPicks, !isSaving else { return }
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
            explanations: explanations,
            milestone: milestone,
            username: account.profile?.username,
            isSaving: isSaving,
            ready: ready,
            message: notice?.message
        )
    }

    // MARK: Actions

    /// Picks original option `option` for question `index`.
    private func pick(_ option: Int, for index: Int) {
        guard !isSaving else { return }
        if sheet.selection(index) != option { Haptics.select() }
        sheet.select(option, for: index)
    }

    /// "Check my answers". `isSaving` goes up before the task, in the same tap, so a fast
    /// second tap finds the button already disabled and can't send a second check.
    private func submit() {
        guard ready, !isSaving, sheet.allAnswered, !sheet.isWaiting(at: .now) else { return }
        guard connectivity.isOnline else {
            // The offline note is already on the card; nothing is sent or queued.
            lessonAnnounce(Self.offlineLine)
            return
        }
        isSaving = true
        notice = nil
        // Set now, so a pass shows the done card's fresh ring from its first frame.
        justPassed = true
        var card = remembered
        card.justPassed = true
        card.checking = nil
        let check = startCheck(from: card)
        checking = check
        // Kept at once, not on the next redraw: a copy of this card built while the check is
        // out waits for it instead of offering the sheet from before it.
        card.checking = check
        memory?.set(card, for: Self.memoryKey(lessonID, tab: memoryTab))
    }

    /// Sends the check for `card`'s answers. What it said is worked out here, once, and kept
    /// in `memory` as soon as it lands, since the card that sent it may be gone by then.
    private func startCheck(from card: Remembered) -> Checking {
        let id = UUID()
        let answers = card.sheet.submission
        let key = Self.memoryKey(lessonID, tab: memoryTab)
        let lessonID = lessonID
        let memory = memory
        let progress = progress
        let account = account
        let connectivity = connectivity
        let task = Task { @MainActor () -> CheckLanding in
            var card = card
            var kind = CheckLanding.Kind.failed
            var notice: QuizNotice?
            do {
                switch try await progress.checkQuiz(lessonID: lessonID, answers: answers) {
                case .passed(let result, let explanations):
                    kind = .passed
                    card.session = result
                    card.explanations = explanations
                    card.milestone = Self.reachedMilestone(for: result, account: account, progress: progress) ?? card.milestone
                    Haptics.success()
                    lessonAnnounce(Self.announcement(for: result))
                case .missed(let correct, let total, let message, let retryAfter):
                    kind = .missed
                    card.justPassed = false
                    card.sheet.recordMiss(correct: correct, total: total, message: message, retryAfter: retryAfter, at: .now)
                    Haptics.warning()
                    lessonAnnounce(retryAfter > 0 ? "\(message) You can check again in \(Self.spokenWait(retryAfter))." : message)
                case .wait(let message, let retryAfter):
                    kind = .waiting
                    card.justPassed = false
                    card.sheet.recordWait(message: message, retryAfter: retryAfter, at: .now)
                    Haptics.warning()
                    lessonAnnounce(message)
                }
            } catch {
                card.justPassed = false
                let error = APIError.from(error)
                let text = error == .network && !connectivity.isOnline ? Self.offlineLine : error.message
                notice = QuizNotice(title: "Couldn't check your answers", message: text)
                Haptics.warning()
                lessonAnnounce("Couldn't check your answers. \(text)")
            }
            card.checking = nil
            // Only while this check is still the one kept: once the lesson is gone back from,
            // its memory is forgotten and the next visit starts fresh.
            if memory?.value(Remembered.self, for: key)?.checking?.id == id {
                memory?.set(card, for: key)
            }
            return CheckLanding(kind: kind, card: card, notice: notice)
        }
        return Checking(id: id, task: task)
    }

    /// Waits for the check on its way, then shows what it said.
    private func waitForCheck() async {
        guard let checking else { return }
        let landing = await checking.task.value
        // Off the screen meanwhile: the check kept its result in `memory` for the next copy,
        // and a card that comes back on screen waits again.
        guard !Task.isCancelled else { return }
        land(landing)
    }

    /// Puts what a check left onto the card.
    private func land(_ landing: CheckLanding) {
        sheet = landing.card.sheet
        session = landing.card.session
        explanations = landing.card.explanations
        justPassed = landing.card.justPassed
        milestone = landing.card.milestone
        notice = landing.notice
        checking = nil
        isSaving = false
        clock = .now
        switch landing.kind {
        case .passed:
            onSettled?()
        case .missed:
            // Back to the first question to look again (the site does the same); the
            // answer pad takes the page above with it.
            if padRequested { padShow(0) } else { padIndex = 0 }
        case .waiting, .failed:
            break
        }
    }

    /// Counts the wait down once a second (the button's label reads `clock`), and says so
    /// when the next check is allowed.
    private func runWait() async {
        guard let until = sheet.waitUntil else { return }
        var waited = false
        clock = .now
        while clock < until {
            waited = true
            // To the next whole second left, so the label ticks on the second.
            let left = until.timeIntervalSince(clock)
            let step = left - (left - 0.001).rounded(.down)
            try? await Task.sleep(for: .seconds(min(1, max(0.05, step))))
            guard !Task.isCancelled else { return }
            clock = .now
        }
        if waited, !isCompleted, sheet.hasQuiz {
            lessonAnnounce("You can check your answers again.")
        }
    }

    /// A lesson with no quiz: "Mark complete".
    private func completeWithoutQuiz() {
        guard ready, !isSaving else { return }
        Haptics.success()
        justPassed = true
        isSaving = true
        notice = nil
        Task { await markComplete() }
    }

    /// Saves a no-quiz completion. Offline or busy it's kept on the device and syncs later.
    private func markComplete() async {
        defer { isSaving = false }
        do {
            let result = try await progress.complete(lessonID: lessonID)
            session = result
            explanations = []
            if let reached = Self.reachedMilestone(for: result, account: account, progress: progress) {
                milestone = reached
            }
            lessonAnnounce(Self.announcement(for: result))
            onSettled?()
        } catch {
            justPassed = false
            let text = APIError.from(error).message
            notice = QuizNotice(title: "Couldn't save", message: text)
            Haptics.warning()
            lessonAnnounce("Couldn't save. \(text)")
        }
    }

    /// The one-time share ask, when a confirmed completion reaches a milestone.
    private static func reachedMilestone(for result: CompletionResult, account: AccountStore, progress: ProgressStore) -> LessonMilestone? {
        guard result.delivery == .server, account.profile?.username?.isEmpty == false else { return nil }
        let total = max(result.completedCount, progress.completedTotal)
        guard let reached = LessonMilestone.resolve(total: total) else { return nil }
        // Spent as soon as the completion is real, whether or not they share.
        LessonMilestone.remember(reached.key)
        return reached
    }

    /// Everything back to a fresh, freshly shuffled sheet.
    private func resetQuiz() {
        sheet.reset()
        justPassed = false
        session = nil
        explanations = []
        milestone = nil
        notice = nil
    }

    /// "Mark it not done again": the server refunds the XP; a fresh sheet comes back.
    private func markUnread() async {
        guard ready, !isSaving else { return }
        isSaving = true
        defer { isSaving = false }
        let previous = (sheet, justPassed, session, explanations, milestone)
        resetQuiz()
        do {
            try await progress.uncomplete(lessonID: lessonID)
            Haptics.select()
            lessonAnnounce("Marked not done. The quiz is ready again.")
            onSettled?()
        } catch {
            (sheet, justPassed, session, explanations, milestone) = previous
            notice = QuizNotice(title: "Couldn't save", message: APIError.from(error).message)
        }
    }

    private static func announcement(for result: CompletionResult) -> String {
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

    private func errorNotice(_ notice: QuizNotice) -> some View {
        PitNotice(kind: .error, title: notice.title, message: notice.message)
            .accessibilityElement(children: .combine)
            .accessibilityLabel("\(notice.title). \(notice.message)")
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

    /// One check in and missed: picks kept, options shuffled again, the wait running.
    static var missedSheet: QuizSheet {
        var sheet = QuizSheet(quiz: quiz)
        sheet.select(2, for: 0)
        sheet.select(1, for: 1)
        sheet.select(0, for: 2)
        sheet.recordMiss(
            correct: 2, total: quiz.count,
            message: "2 of \(quiz.count) right. Look back over the lesson and try again.",
            retryAfter: 20, at: .now
        )
        return sheet
    }

    /// What the server sends with a pass, for the done card's recap.
    static var doneExplanations: [String] { PreviewData.variablesLessonBody.quiz.map(\.explanation) }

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

#Preview("Missed, waiting, iPhone dark", traits: .fixedLayout(width: 393, height: 1500)) {
    QuizPreview.page {
        QuizView(lessonID: QuizPreview.lesson.id, quiz: QuizPreview.quiz, previewSheet: QuizPreview.missedSheet)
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
            previewSession: PreviewData.completionResult,
            previewExplanations: QuizPreview.doneExplanations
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
            QuizView(lessonID: QuizPreview.lesson.id, quiz: QuizPreview.quiz, previewSheet: QuizPreview.missedSheet)
            QuizView(
                lessonID: QuizPreview.doneLesson.id,
                quiz: PreviewData.variablesLessonBody.quiz,
                nextLesson: PreviewData.allLessons[1],
                previewSheet: QuizSheet(quiz: PreviewData.variablesLessonBody.quiz),
                previewSession: PreviewData.completionResult,
                previewExplanations: QuizPreview.doneExplanations
            )
        }
        .padding(32)
    }
    .groundBackground()
    .appEnvironment(.preview(phase: .firstLesson))
}
