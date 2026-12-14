import SwiftUI

// The quiz's answers in the bottom half of iPhone Duo in laptop posture.
//
// Held sideways and half open on a table, the top half is the screen to read and the bottom
// half is the one under your thumbs. The lesson keeps the quiz card where it always is, in
// the page in the top half, scrolled to the question being answered, and puts that question's
// options in the bottom half as well, on the pad. Both show the one `QuizSheet` that
// `QuizView` keeps, in the same shuffled order: a pick on either side shows on the other, and
// the sheet's rules (the server grades, a miss says only how many were right, the wait before
// the next check) are untouched.
//
// `QuizView` hands the pad up as a preference while the lesson asks for it
// (`\.lessonQuizPadRequested`); `LessonFlexDeck` shows it.

/// Everything the pad shows and does, from `QuizView`.
struct QuizPadModel {
    enum Content {
        /// The quiz: the question being answered and its options.
        case questions(QuizQuestion)
        /// A lesson with no quiz: "Nothing to answer on this one" and "Mark complete".
        case markComplete
    }

    var content: Content
    /// The question on the pad (0-based) and how many there are.
    var index: Int
    var count: Int
    var sheet: QuizSheet
    /// A check (or "Mark complete") is on its way.
    var isSaving: Bool
    var ready: Bool
    /// No connection: a check can't be sent.
    var offline: Bool
    /// Seconds left before the next check is allowed; nil when it's allowed now.
    var waitSeconds: Int?
    /// What the last check said: "2 of 3 right. Look back over the lesson and try again.", or
    /// the server's sentence when a check came too soon. nil before the first check.
    var status: String?
    /// The error box: its heading ("Couldn't check your answers") and the server's sentence.
    var notice: QuizNotice?
    /// Picks an option (by original index) for the question on the pad.
    var select: @MainActor (Int) -> Void
    /// Shows another question on the pad (and scrolls the page to it).
    var show: @MainActor (Int) -> Void
    var submit: @MainActor () -> Void
    var markComplete: @MainActor () -> Void

    var previous: Int? { index > 0 ? index - 1 : nil }
    var next: Int? { index + 1 < count ? index + 1 : nil }

    /// "Check my answers" can be tapped.
    var canCheck: Bool { ready && !isSaving && !offline && waitSeconds == nil && sheet.allAnswered }
}

/// An error under the quiz's button: a heading and the server's sentence.
struct QuizNotice: Hashable, Sendable {
    var title: String
    var message: String
}

/// Carries the pad from `QuizView`, inside the lesson's scrolling page, up to the lesson.
struct QuizPadPreference: PreferenceKey {
    static var defaultValue: QuizPadModel? { nil }

    static func reduce(value: inout QuizPadModel?, nextValue: () -> QuizPadModel?) {
        if value == nil { value = nextValue() }
    }
}

extension EnvironmentValues {
    /// Set by the lesson while it shows its laptop-posture deck: the quiz then hands its answer
    /// pad up (`QuizPadPreference`). Off everywhere else, so the quiz builds nothing extra.
    @Entry var lessonQuizPadRequested = false
}

/// The pad: which question this is, its options as big targets, and the quiz's own check
/// control with the same words (`QuizPadFooter`, which the deck pins at its foot so it's in
/// reach however far the options run; pass `showsFooter: false` then).
struct QuizAnswerPad: View {
    let model: QuizPadModel
    var showsFooter = true

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            switch model.content {
            case .questions(let question):
                header
                QuizOptionList(
                    question: question,
                    index: model.index,
                    sheet: model.sheet,
                    enabled: !model.isSaving
                ) { option in
                    model.select(option)
                }
                if showsFooter {
                    QuizPadFooter(model: model)
                        .padding(.top, 4)
                }
            case .markComplete:
                markComplete
            }
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Answer pad")
    }

    // MARK: Questions

    private var header: some View {
        HStack(alignment: .center, spacing: 8) {
            VStack(alignment: .leading, spacing: 2) {
                LabelText("Quiz")
                Text("Question \(model.index + 1) of \(model.count)")
                    .lfText(.h4)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            stepButton("Previous question", systemImage: "chevron.backward", target: model.previous)
            stepButton("Next question", systemImage: "chevron.forward", target: model.next)
        }
    }

    private func stepButton(_ title: String, systemImage: String, target: Int?) -> some View {
        Button {
            if let target { model.show(target) }
        } label: {
            Image(systemName: systemImage)
        }
        .buttonStyle(.iconLine)
        .disabled(target == nil)
        .accessibilityLabel(title)
    }

    // MARK: No quiz

    private var markComplete: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("Nothing to answer on this one")
                .lfText(.h4)
                .fixedSize(horizontal: false, vertical: true)
            Text("Read it all? Mark it done and it counts toward the department, signed in or not.")
                .lfText(.small)
                .fixedSize(horizontal: false, vertical: true)
            Button(model.isSaving ? "Saving…" : "Mark complete") { model.markComplete() }
                .buttonStyle(.ink)
                .disabled(model.isSaving || !model.ready)
                .padding(.top, 6)
            if let notice = model.notice {
                QuizPadErrorLine(notice: notice)
            }
        }
    }
}

/// The quiz's check, with the quiz card's words: what the last check said, then "Check my
/// answers" (counting down while the wait after a miss runs). An ink button: the card's green
/// one is on the page above. Nothing for a lesson with no quiz (its pad has its own "Mark
/// complete").
struct QuizPadFooter: View {
    let model: QuizPadModel

    /// There's something to show.
    static func shows(_ model: QuizPadModel) -> Bool {
        guard case .questions = model.content else { return false }
        return true
    }

    var body: some View {
        if case .questions = model.content {
            VStack(alignment: .leading, spacing: 10) {
                if let status = model.status {
                    Text(status)
                        .font(LF.Fonts.body(15, relativeTo: .subheadline))
                        .foregroundStyle(LF.Palette.ink)
                        .fixedSize(horizontal: false, vertical: true)
                }
                Button {
                    model.submit()
                } label: {
                    Text(QuizView.checkLabel(isChecking: model.isSaving, waitSeconds: model.waitSeconds))
                        .monospacedDigit()
                }
                .buttonStyle(.ink)
                .disabled(!model.canCheck)
                .accessibilityLabel("Check my answers")
                .accessibilityValue(model.waitSeconds.map { "Available in \(QuizView.spokenWait($0))" } ?? "")
                .accessibilityHint(QuizView.checkHint(allAnswered: model.sheet.allAnswered))
                if !model.sheet.allAnswered {
                    Text("Answer every question to check them.")
                        .lfText(.small)
                        .fixedSize(horizontal: false, vertical: true)
                }
                if model.offline {
                    QuizOfflineNote()
                }
                if let notice = model.notice {
                    QuizPadErrorLine(notice: notice)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }
}

/// "You're offline. Connect to check your answers.": a check needs the server.
struct QuizOfflineNote: View {
    var body: some View {
        PitNotice(kind: .offline, title: "You're offline", message: "Connect to check your answers.")
            .accessibilityElement(children: .combine)
            .accessibilityLabel(QuizView.offlineLine)
    }
}

/// The error box under a pad's button, with the server's words.
private struct QuizPadErrorLine: View {
    let notice: QuizNotice

    var body: some View {
        PitNotice(kind: .error, title: notice.title, message: notice.message)
            .accessibilityElement(children: .combine)
            .accessibilityLabel("\(notice.title). \(notice.message)")
    }
}

// MARK: - Previews

#if DEBUG
@MainActor
private enum QuizPadPreview {
    static func model(_ sheet: QuizSheet, index: Int = 1, waitSeconds: Int? = nil, status: String? = nil) -> QuizPadModel {
        let quiz = PreviewData.lessonBody.quiz
        return QuizPadModel(
            content: .questions(quiz[index]),
            index: index,
            count: quiz.count,
            sheet: sheet,
            isSaving: false,
            ready: true,
            offline: false,
            waitSeconds: waitSeconds,
            status: status,
            notice: nil,
            select: { _ in }, show: { _ in }, submit: {}, markComplete: {}
        )
    }
}

#Preview("Answer pad, laptop bottom half", traits: .fixedLayout(width: 669, height: 372)) {
    var sheet = QuizSheet(quiz: PreviewData.lessonBody.quiz)
    sheet.select(2, for: 0)
    sheet.select(1, for: 1)
    return ScrollView {
        QuizAnswerPad(model: QuizPadPreview.model(sheet))
            .padding(26)
    }
    .groundBackground()
}

#Preview("Answer pad, waiting after a miss", traits: .fixedLayout(width: 669, height: 420)) {
    var sheet = QuizSheet(quiz: PreviewData.lessonBody.quiz)
    sheet.select(2, for: 0)
    sheet.select(1, for: 1)
    sheet.select(0, for: 2)
    sheet.recordMiss(correct: 2, total: 3, message: "2 of 3 right. Look back over the lesson and try again.", retryAfter: 10, at: .now)
    return ScrollView {
        QuizAnswerPad(model: QuizPadPreview.model(sheet, waitSeconds: 8, status: sheet.lastMiss?.message))
            .padding(26)
    }
    .groundBackground()
}
#endif
