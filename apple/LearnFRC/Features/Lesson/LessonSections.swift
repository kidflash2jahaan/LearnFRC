import SwiftUI

// The blocks that follow the lesson body, in the website's order: key takeaways, the next
// step, sources and corrections, and the articles that go further.

// MARK: - Key takeaways

/// "Key takeaways", each led by a check (they're facts to keep, not states). On the lesson
/// it's a card. With `inMargin` it draws no card of its own, for a place that's already in
/// one (the search preview card): an h4 and the same list as plain content.
struct LessonTakeawaysView: View {
    let takeaways: [String]
    /// The version for inside another card: no card, an h4, smaller type.
    var inMargin = false

    @ScaledMetric(relativeTo: .body) private var checkRise: CGFloat = 5.5

    var body: some View {
        Group {
            if inMargin {
                content
            } else {
                PitCard { content }
            }
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Key takeaways")
    }

    private var content: some View {
        // A plain value for the alignment closure (it runs off the view).
        let checkRise = self.checkRise
        return VStack(alignment: .leading, spacing: inMargin ? 10 : 16) {
            Text("Key takeaways")
                .lfText(inMargin ? .h4 : .h3)
            VStack(alignment: .leading, spacing: inMargin ? 10 : 14) {
                ForEach(Array(takeaways.enumerated()), id: \.offset) { _, takeaway in
                    HStack(alignment: .firstTextBaseline, spacing: 12) {
                        CheckGlyph(size: inMargin ? 13 : 15)
                            .alignmentGuide(.firstTextBaseline) { d in d[VerticalAlignment.center] + checkRise }
                        Text(LessonText.inline(takeaway.undashed, size: inMargin ? 15 : 17, relativeTo: inMargin ? .subheadline : .body))
                            .foregroundStyle(LF.Palette.ink)
                            .lineSpacing((inMargin ? 15 : 17) * 0.35)
                            .fixedSize(horizontal: false, vertical: true)
                            .frame(maxWidth: .infinity, alignment: .leading)
                    }
                    .accessibilityElement(children: .combine)
                }
            }
            .textSelection(.enabled)
        }
    }
}

// MARK: - Keep going

/// What comes after this lesson: the next lesson as one linked card (with what finishing
/// this one earns), then the way back into the module and the department, and a few more
/// lessons nearby as text links.
struct LessonNextStepView: View {
    let location: LessonLocation
    let positionInModule: Int
    let next: LessonLocation?
    let related: [LessonLocation]
    let relatedLabel: String
    /// The department's first lesson, for someone who landed mid-curriculum.
    let start: LessonLocation?
    let isCompleted: Bool
    let signedIn: Bool
    let columns: Int
    let onLesson: (LessonLocation) -> Void
    let onOpen: (AppRoute) -> Void

    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            if let next {
                Button { onLesson(next) } label: {
                    PitCard(linked: true, arrow: true) {
                        VStack(alignment: .leading, spacing: 8) {
                            LabelText(next.module.id != location.module.id ? "The next module starts with" : "Next lesson")
                            Text(next.lesson.title)
                                .lfText(.h3)
                                .multilineTextAlignment(.leading)
                                .fixedSize(horizontal: false, vertical: true)
                            if let summary = next.lesson.summary, !summary.isEmpty {
                                Text(summary)
                                    .lfText(.small)
                                    .lineLimit(LessonText.teaserLines(2, at: typeSize))
                                    .multilineTextAlignment(.leading)
                            }
                            if !isCompleted {
                                LabelText(signedIn ? "+10 XP when you finish this one" : "+10 XP with an account")
                                    .padding(.top, 4)
                            }
                        }
                        // Clear of the arrow in the corner.
                        .padding(.trailing, 28)
                    }
                }
                .buttonStyle(.tile)
                .accessibilityLabel("\(next.module.id != location.module.id ? "The next module starts with" : "Next lesson"): \(next.lesson.title)")
                .accessibilityHint(next.lesson.summary ?? "")
            } else {
                Text("That's the end of this track")
                    .lfText(.h3)
                    .fixedSize(horizontal: false, vertical: true)
            }

            // Where a cold reader actually is.
            Text("Lesson \(positionInModule) of \(location.module.lessons.count) in \(location.module.title), part of \(location.department.name).")
                .lfText(.small)
                .fixedSize(horizontal: false, vertical: true)
                .padding(.top, 16)

            LessonFlowLayout(spacing: 24, lineSpacing: 0, alignment: .center) {
                Button("All \(location.module.lessons.count) lessons in \(location.module.title)") {
                    onOpen(.module(location.module.id))
                }
                .buttonStyle(PitTextLinkStyle(small: true))
                if let start, start.id != location.id {
                    Button("New to \(location.department.name)? Start at lesson one") {
                        onLesson(start)
                    }
                    .buttonStyle(PitTextLinkStyle(small: true))
                }
            }
            .multilineTextAlignment(.leading)
            .padding(.top, 4)

            if !related.isEmpty {
                VStack(alignment: .leading, spacing: 0) {
                    LabelText(relatedLabel)
                        .accessibilityAddTraits(.isHeader)
                        .padding(.bottom, 2)
                    LazyVGrid(
                        columns: Array(repeating: GridItem(.flexible(), spacing: 32, alignment: .topLeading), count: max(1, columns)),
                        alignment: .leading,
                        spacing: 0
                    ) {
                        ForEach(related) { lesson in
                            Button(lesson.lesson.title) { onLesson(lesson) }
                                .buttonStyle(PitTextLinkStyle(small: true))
                                .multilineTextAlignment(.leading)
                                .frame(maxWidth: .infinity, alignment: .leading)
                        }
                    }
                }
                .padding(.top, 16)
                .frame(maxWidth: .infinity, alignment: .leading)
                .overlay(alignment: .top) { Rule() }
                .padding(.top, 16)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .contain)
    }
}

// MARK: - Sources and corrections

/// Where the facts came from and how to challenge them: the sources as rows (host first, it
/// says the source's authority before you open it), how corrections work, and the way to
/// suggest one. It never invents a citation.
struct LessonProvenanceView: View {
    let sources: [SourceLink]
    let lessonURL: URL

    @Environment(\.openURL) private var openURL

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("Sources")
                .lfText(.h3)

            if !sources.isEmpty {
                PitRows {
                    ForEach(sources) { source in
                        LessonSourceRow(source: source)
                    }
                }
                .padding(.top, 14)
            }

            Text(intro)
                .lfText(.small)
                .tint(LF.Palette.goInk)
                .fixedSize(horizontal: false, vertical: true)
                .padding(.top, 16)

            LessonFlowLayout(spacing: 6, lineSpacing: 0, alignment: .center) {
                Text("Spotted a mistake?")
                    .lfText(.small)
                Button("Suggest an edit") { openURL(lessonURL) }
                    .buttonStyle(PitTextLinkStyle(tone: .muted, small: true, arrow: .out))
                    .accessibilityHint("Opens this lesson on learnfrc.com")
            }
            .padding(.top, 4)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private var intro: AttributedString {
        var text = AttributedString("This lesson is AI-assisted: drafted from primary sources, then reviewed and edited by hand. Errors still get through. When one is reported we fix it and write down what changed, in public, in the ")
        var link = AttributedString("corrections log")
        link.link = LessonLinks.corrections
        link.foregroundColor = LF.Palette.goInk
        link.underlineStyle = Text.LineStyle(pattern: .solid, color: LF.Palette.goInk.opacity(0.32))
        text.append(link)
        text.append(AttributedString("."))
        return text
    }
}

/// One source as a row: its title, the host under it, and the arrow out.
private struct LessonSourceRow: View {
    let source: SourceLink
    @Environment(\.openURL) private var openURL

    var body: some View {
        Button { openURL(source.url) } label: {
            HStack(alignment: .center, spacing: 12) {
                VStack(alignment: .leading, spacing: 2) {
                    Text(source.title.undashed)
                        .font(LF.Fonts.body(16, weight: .medium, relativeTo: .callout))
                        .foregroundStyle(LF.Palette.ink)
                        .multilineTextAlignment(.leading)
                        .fixedSize(horizontal: false, vertical: true)
                    LabelText(LessonText.host(of: source.url))
                        .lineLimit(1)
                        .truncationMode(.middle)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                PitArrow(.out)
                    .foregroundStyle(LF.Palette.muted)
            }
            .padding(.horizontal, 8)
        }
        .buttonStyle(.row)
        .accessibilityLabel("\(source.title), \(LessonText.host(of: source.url))")
        .accessibilityHint("Opens in your browser")
        .accessibilityAddTraits(.isLink)
    }
}

// MARK: - Articles that go further

/// Articles that go further on the lesson's topic, as rows: title, the article's summary and
/// its reading time.
struct LessonReadNextView: View {
    let articles: [Article]
    let onOpen: (AppRoute) -> Void

    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("Articles that go further on this")
                .lfText(.h3)
                .fixedSize(horizontal: false, vertical: true)
            Text("The lesson gets you through the topic. These go wider on it, and they read in one sitting.")
                .lfText(.small)
                .fixedSize(horizontal: false, vertical: true)
                .padding(.top, 6)

            PitRows {
                ForEach(articles) { article in
                    Button { onOpen(.article(article.slug)) } label: {
                        HStack(alignment: .center, spacing: 12) {
                            VStack(alignment: .leading, spacing: 3) {
                                Text(article.title)
                                    .font(LF.Fonts.body(16, weight: .medium, relativeTo: .callout))
                                    .foregroundStyle(LF.Palette.ink)
                                    .multilineTextAlignment(.leading)
                                    .fixedSize(horizontal: false, vertical: true)
                                if !article.description.isEmpty {
                                    Text(article.description)
                                        .lfText(.small)
                                        .lineLimit(LessonText.teaserLines(2, at: typeSize))
                                        .multilineTextAlignment(.leading)
                                }
                                LabelText(article.readMins > 0 ? "\(article.readMins) min read" : "Article")
                            }
                            .frame(maxWidth: .infinity, alignment: .leading)
                            PitArrow()
                                .foregroundStyle(LF.Palette.muted)
                        }
                        .padding(.horizontal, 8)
                    }
                    .buttonStyle(.row)
                    .accessibilityLabel("Article: \(article.title)")
                    .accessibilityHint(article.description)
                }
            }
            .padding(.top, 14)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}
