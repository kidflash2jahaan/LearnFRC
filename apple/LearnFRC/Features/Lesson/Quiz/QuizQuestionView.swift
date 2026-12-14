import SwiftUI

/// One question on the quiz: "Question n of m", the question, and the options as the site's
/// option rows, in the sheet's shuffled order for this attempt.
///
/// Nothing here ever says whether an answer is right: the server grades the whole sheet and a
/// miss says only how many were right (`QuizView`). An option is either picked or not, and
/// that's carried by more than colour: the option's fill, its key and what VoiceOver reads.
struct QuizQuestionView: View {
    let index: Int
    let question: QuizQuestion
    let sheet: QuizSheet
    /// False while a check is on its way, so the picks sent are the picks shown.
    var enabled = true
    /// Called with the ORIGINAL index of the option tapped.
    let onSelect: (Int) -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            LabelText("Question \(index + 1) of \(sheet.count)")
                .accessibilityHidden(true)
            Text(LessonText.inline(question.question, size: 20, relativeTo: .title3, display: true))
                .lfText(.quizQuestion)
                .fixedSize(horizontal: false, vertical: true)
                .frame(maxWidth: .infinity, alignment: .leading)
                .accessibilityAddTraits(.isHeader)
                .accessibilityLabel("Question \(index + 1). \(LessonText.plain(question.question))")
                .padding(.top, 6)

            QuizOptionList(question: question, index: index, sheet: sheet, enabled: enabled, onSelect: onSelect)
                .padding(.top, 14)
        }
    }

    /// The key shown on the option at `position` (A, B, C...), by where it's drawn, not by its
    /// original index.
    static func letter(_ position: Int) -> String {
        guard position >= 0, position < 26 else { return "\(position + 1)" }
        return String(UnicodeScalar(UInt8(65 + position)))
    }
}

/// A question's options in the sheet's order for this attempt, keyed by original index so a
/// reshuffle moves the rows instead of rebuilding them. The quiz card and the laptop answer
/// pad both draw their options with it.
struct QuizOptionList: View {
    let question: QuizQuestion
    let index: Int
    let sheet: QuizSheet
    let enabled: Bool
    /// Called with the ORIGINAL index of the option tapped.
    let onSelect: (Int) -> Void

    var body: some View {
        let order = sheet.options(for: index).filter { question.options.indices.contains($0) }
        VStack(spacing: 8) {
            ForEach(Array(order.enumerated()), id: \.element) { position, option in
                QuizOptionButton(
                    letter: QuizQuestionView.letter(position),
                    text: question.options[option],
                    isPicked: sheet.selection(index) == option,
                    enabled: enabled
                ) {
                    onSelect(option)
                }
            }
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Question \(index + 1) options")
    }
}

/// One option as the site's option row (`QuizOptionStyle`): its letter key and the answer,
/// filled once it's picked. Never marked right or wrong.
struct QuizOptionButton: View {
    let letter: String
    let text: String
    let isPicked: Bool
    let enabled: Bool
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            Text(LessonText.inline(text, size: 16, relativeTo: .callout))
                .multilineTextAlignment(.leading)
                .fixedSize(horizontal: false, vertical: true)
        }
        .buttonStyle(QuizOptionStyle(letter: letter, state: isPicked ? .picked : .idle))
        .disabled(!enabled)
        #if os(macOS)
        .pointerStyle(enabled ? .link : nil)
        #endif
        .accessibilityLabel("\(letter), \(LessonText.plain(text))")
        .accessibilityAddTraits(isPicked ? .isSelected : [])
        .accessibilityHint(enabled ? "Choose this answer" : "")
    }
}

#Preview("Question states", traits: .fixedLayout(width: 393, height: 900)) {
    @Previewable @State var sheet: QuizSheet = {
        var sheet = QuizSheet(quiz: PreviewData.lessonBody.quiz)
        sheet.select(2, for: 0)
        sheet.select(1, for: 1)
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
