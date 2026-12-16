import Foundation

/// The answer sheet's rules, the same as learnfrc.com's quiz card:
///
/// - The app never grades. "Check my answers" sends the picks to the server
///   (`ProgressStore.checkQuiz`, `POST /api/app/quiz/check`), which answers pass or miss.
///   Every question must be right for the lesson to count.
/// - A miss says how many answers were right, never which: no option is ever marked right or
///   wrong. The picks stay, and the next check waits the seconds the server gives (10 after
///   the first miss in a row, 20 after the second, 30 after each one after that).
/// - Each question's options are shuffled for every attempt: on a fresh sheet and again after
///   every miss. Picks are kept by original option index, so a pick stays picked through a
///   reshuffle, and the answers go to the server as original indexes in question order.
/// - Retakes are unlimited. Marking the lesson not done hands back a fresh sheet.
///
/// A value type with no UI in it, so the rules can be checked on their own.
struct QuizSheet: Hashable, Sendable {
    /// What the last check said when it missed: how many were right out of how many, and the
    /// server's sentence ("2 of 3 right. Look back over the lesson and try again."). `correct`
    /// is nil once the server hides the count (the third miss in a row on).
    struct Miss: Hashable, Sendable {
        let correct: Int?
        let total: Int
        let message: String
    }

    /// Each question's options count (so a stray index can't be selected).
    let optionCounts: [Int]
    /// The questions and options this sheet was made for, so a kept sheet is only reused for
    /// the same quiz.
    let fingerprint: [String]

    /// The order each question's options are shown in: `order[question][position]` is the
    /// original index of the option drawn at that position.
    private(set) var order: [[Int]]
    /// The learner's picks: question index to original option index.
    private(set) var answers: [Int: Int] = [:]
    /// Checks the server has graded on this sheet.
    private(set) var attempts = 0
    /// The last graded check, when it missed. Cleared only by `reset()`.
    private(set) var lastMiss: Miss?
    /// The server's sentence when a check came too soon (a 429), shown while the wait runs.
    private(set) var waitNote: String?
    /// When the next check is allowed. nil, or a time already past: now.
    private(set) var waitUntil: Date?

    /// A fresh sheet. `shuffled: false` keeps every question's options in stored order
    /// (previews and the App Store screenshots, which need the same picture every run).
    init(quiz: [QuizQuestion], shuffled: Bool = true) {
        optionCounts = quiz.map(\.options.count)
        fingerprint = quiz.map { ([$0.question] + $0.options).joined(separator: "\u{1F}") }
        order = optionCounts.map { Array(0..<$0) }
        if shuffled { reshuffle() }
    }

    // MARK: Reading the sheet

    var count: Int { optionCounts.count }
    var hasQuiz: Bool { !optionCounts.isEmpty }
    var answeredCount: Int { optionCounts.indices.filter { answers[$0] != nil }.count }
    var allAnswered: Bool { hasQuiz && answeredCount == count }

    /// The original option index picked for `question`.
    func selection(_ question: Int) -> Int? { answers[question] }

    /// The original indexes of `question`'s options, in the order they're shown.
    func options(for question: Int) -> [Int] {
        order.indices.contains(question) ? order[question] : []
    }

    /// The answers for the server: one original option index per question, in question
    /// order. Unanswered questions are -1 (the server refuses those as unanswered).
    var submission: [Int] { optionCounts.indices.map { answers[$0] ?? -1 } }

    /// The wait after a miss is still running at `now`.
    func isWaiting(at now: Date) -> Bool {
        guard let waitUntil else { return false }
        return now < waitUntil
    }

    /// Whole seconds left on the wait at `now`, rounded up. 0 once it's over.
    func secondsLeft(at now: Date) -> Int {
        guard let waitUntil, now < waitUntil else { return 0 }
        return Int(waitUntil.timeIntervalSince(now).rounded(.up))
    }

    // MARK: Changing it

    /// Picks original option `option` for `question`. Allowed any time, the wait included:
    /// looking back over the lesson and changing answers is what the wait is for.
    mutating func select(_ option: Int, for question: Int) {
        guard optionCounts.indices.contains(question),
              (0..<optionCounts[question]).contains(option) else { return }
        answers[question] = option
    }

    /// The server graded a check and it missed: keep the picks, start the wait, and shuffle
    /// every question's options for the next attempt.
    mutating func recordMiss(correct: Int?, total: Int, message: String, retryAfter: Int, at now: Date) {
        attempts += 1
        lastMiss = Miss(correct: correct, total: total, message: message)
        waitNote = nil
        waitUntil = now.addingTimeInterval(TimeInterval(max(0, retryAfter)))
        reshuffle()
    }

    /// The server refused a check because the wait wasn't over (or checks came too fast
    /// overall). Nothing was graded, so the options stay where they are.
    mutating func recordWait(message: String, retryAfter: Int, at now: Date) {
        waitNote = message
        waitUntil = now.addingTimeInterval(TimeInterval(max(0, retryAfter)))
    }

    /// A fresh sheet (after "Mark it not done again"), freshly shuffled.
    mutating func reset() {
        answers = [:]
        attempts = 0
        lastMiss = nil
        waitNote = nil
        waitUntil = nil
        reshuffle()
    }

    /// Every question's options in stored order (the App Store screenshots).
    mutating func useStoredOrder() {
        order = optionCounts.map { Array(0..<$0) }
    }

    /// A new order for every question. A question with two or more options always moves, so
    /// a reshuffle after a miss is never the same order again.
    private mutating func reshuffle() {
        var generator = SystemRandomNumberGenerator()
        order = order.map { current in
            guard current.count > 1 else { return current }
            var next = current.shuffled(using: &generator)
            while next == current { next.shuffle(using: &generator) }
            return next
        }
    }
}
