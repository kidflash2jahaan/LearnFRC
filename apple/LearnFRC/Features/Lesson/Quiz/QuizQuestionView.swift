import SwiftUI

/// One question on the quiz: "Question n of m" (with "Banked" once it's right, or "Take it
/// again" after a miss), the question, the options as the site's option rows, and the
/// explanation in a well once it has been missed twice.
///
/// Every state is carried by more than colour: the option's fill, its key, its tick or
/// cross, the words beside the question and what VoiceOver reads (the site's rule).
struct QuizQuestionView: View {
    let index: Int
    let question: QuizQuestion
    let sheet: QuizSheet
    /// False while a check is still stepping towards this question: it shows the pick, not
    /// yet whether it's right (`QuizView`'s reveal, one question at a time).
    var revealed = true
    let onSelect: (Int) -> Void

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            header
            Text(LessonText.inline(question.question, size: 20, relativeTo: .title3, display: true))
                .lfText(.quizQuestion)
                .fixedSize(horizontal: false, vertical: true)
                .frame(maxWidth: .infinity, alignment: .leading)
                .accessibilityAddTraits(.isHeader)
                .accessibilityLabel("Question \(index + 1). \(LessonText.plain(question.question))")
                .padding(.top, 6)

            VStack(spacing: 8) {
                ForEach(Array(question.options.enumerated()), id: \.offset) { option, text in
                    QuizOptionButton(
                        letter: Self.letter(option),
                        text: text,
                        state: Self.optionState(sheet: sheet, question: index, option: option, revealed: revealed),
                        raw: sheet.state(question: index, option: option),
                        revealed: revealed,
                        enabled: sheet.canSelect(index)
                    ) {
                        onSelect(option)
                    }
                }
            }
            .padding(.top, 14)
            .accessibilityElement(children: .contain)
            .accessibilityLabel("Question \(index + 1) options")

            if showsExplanation {
                QuizExplanation(
                    lead: sheet.wasWrong(index) ? "Not this one." : "Here's the idea.",
                    text: question.explanation
                )
                .padding(.top, 14)
                .transition(reduceMotion ? .opacity : .opacity.combined(with: .offset(y: 6)))
            }
        }
        .animation(reduceMotion ? nil : LF.Motion.reveal, value: showsExplanation)
    }

    private var showsExplanation: Bool {
        revealed && sheet.showsExplanation(index) && !question.explanation.isEmpty
    }

    /// "Question n of m", and once it has been checked, "Banked" or "Take it again".
    private var header: some View {
        LessonFlowLayout(spacing: 10, lineSpacing: 6, alignment: .center) {
            LabelText("Question \(index + 1) of \(sheet.count)")
                .accessibilityHidden(true)
            if revealed, sheet.isLocked(index) {
                PitChip("Banked", tone: .go)
                    .fixedSize()
            } else if revealed, sheet.wasWrong(index) {
                PitChip("Take it again", tone: .stop)
                    .fixedSize()
            }
        }
    }

    static func letter(_ option: Int) -> String {
        guard option >= 0, option < 26 else { return "\(option + 1)" }
        return String(UnicodeScalar(UInt8(65 + option)))
    }

    /// How an option looks (spec 4.20). Only the learner's own pick is ever graded: the
    /// right option is never shown. Once a question is checked its other options drop back.
    static func optionState(sheet: QuizSheet, question: Int, option: Int, revealed: Bool) -> QuizOptionState {
        switch sheet.state(question: question, option: option) {
        case .selected:
            return .picked
        case .correct:
            return revealed ? .right : .picked
        case .wrong:
            return revealed ? .wrong : .picked
        case .idle:
            let checked = sheet.isLocked(question) || sheet.graded
            return checked && revealed ? .dimmed : .idle
        }
    }
}

/// The explanation after two misses: a well opening with a bold lead ("Here's the idea.").
private struct QuizExplanation: View {
    let lead: String
    let text: String

    var body: some View {
        PitWell {
            Text("\(Text(lead).font(LF.Fonts.body(15, weight: .semibold, relativeTo: .subheadline))) \(Text(LessonText.inline(text, size: 15, relativeTo: .subheadline)))")
                .foregroundStyle(LF.Palette.ink)
                .fixedSize(horizontal: false, vertical: true)
        }
    }
}

/// One option as the site's option row (`QuizOptionStyle`): its letter key, the answer, and
/// the tick or cross once checked. The quiz card and the laptop answer pad both use it.
struct QuizOptionButton: View {
    let letter: String
    let text: String
    let state: QuizOptionState
    /// The sheet's own state for this option, for what VoiceOver reads.
    let raw: QuizSheet.OptionState
    var revealed = true
    let enabled: Bool
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            Text(LessonText.inline(text, size: 16, relativeTo: .callout))
                .multilineTextAlignment(.leading)
                .fixedSize(horizontal: false, vertical: true)
        }
        .buttonStyle(QuizOptionStyle(letter: letter, state: state))
        .disabled(!enabled)
        #if os(macOS)
        .pointerStyle(enabled ? .link : nil)
        #endif
        .accessibilityLabel(accessibilityText)
        .accessibilityAddTraits(raw != .idle ? .isSelected : [])
        .accessibilityHint(enabled ? "Choose this answer" : "")
    }

    private var accessibilityText: String {
        let plain = LessonText.plain(text)
        switch raw {
        case .correct where revealed: return "\(letter), \(plain), your answer, correct"
        case .wrong where revealed: return "\(letter), \(plain), your answer, incorrect"
        case .correct, .wrong: return "\(letter), \(plain), your answer, checking"
        default: return "\(letter), \(plain)"
        }
    }
}

#Preview("Question states", traits: .fixedLayout(width: 393, height: 900)) {
    @Previewable @State var sheet: QuizSheet = {
        var sheet = QuizSheet(quiz: PreviewData.lessonBody.quiz)
        sheet.select(2, for: 0)
        sheet.select(1, for: 1)
        sheet.select(0, for: 2)
        sheet.grade()
        sheet.retry()
        sheet.select(2, for: 1)
        sheet.select(3, for: 2)
        sheet.grade()
        return sheet
    }()
    ScrollView {
        VStack(alignment: .leading, spacing: 26) {
            ForEach(Array(PreviewData.lessonBody.quiz.enumerated()), id: \.offset) { index, question in
                QuizQuestionView(index: index, question: question, sheet: sheet) { sheet.select($0, for: index) }
            }
        }
        .padding(LF.Metrics.gutter)
    }
    .groundBackground()
}
