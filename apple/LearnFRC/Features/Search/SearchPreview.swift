import SwiftUI

/// One search result laid out in full, for the right page of the search spread on iPhone
/// Duo's open screen (`SearchView`): what it is, where it sits, enough of it to decide, and
/// the one button that opens it.
///
/// - A lesson: its summary, where the words matched in the text, and its key takeaways.
/// - A glossary term: the definition, other names, and where you'll meet it.
/// - An article: its description and the matching passage.
/// - A department or module: what's in it.
struct SearchPreviewCard: View {
    let hit: SearchHit
    var isCompleted = false

    @Environment(CatalogStore.self) private var catalog
    @Environment(ReferenceStore.self) private var reference

    private var document: SearchDocument { hit.document }

    var body: some View {
        PitCard {
            VStack(alignment: .leading, spacing: 0) {
                marks
                Text(hit.title.plain)
                    .lfText(.h3)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.top, 12)
                if let subtitle = document.subtitle {
                    Text(subtitle)
                        .lfText(.small)
                        .fixedSize(horizontal: false, vertical: true)
                        .padding(.top, 6)
                }
                if let alias = hit.matchedAlias {
                    SearchAliasLine(alias: alias.attributed(size: 14, relativeTo: .subheadline))
                        .padding(.top, 8)
                }
                details
                    .padding(.top, 16)
                Rule()
                    .padding(.top, 20)
                NavigationLink(value: document.route) {
                    Text(document.kind.openTitle)
                }
                .buttonStyle(.ink)
                .padding(.top, 16)
            }
        }
    }

    // MARK: The marks

    /// What it is, how long, the short form and whether it's done, as chips along the top.
    private var marks: some View {
        SearchFlowLayout(spacing: 8, lineSpacing: 8) {
            PitChip(document.kind.metaLabel)
            if let minutes = document.minutes, document.kind == .lesson {
                PitChip("\(minutes) min")
            }
            if document.hasVideo {
                PitChip("Video", systemImage: "play.rectangle")
                    .accessibilityLabel("Has a video")
            }
            if let badge = document.badge {
                PitChip(badge, tone: .line)
                    .accessibilityLabel("Short form \(badge)")
            }
            if isCompleted {
                PitChip("Done", tone: .go)
                    .accessibilityLabel("Completed")
            }
        }
    }

    // MARK: What it is

    @ViewBuilder
    private var details: some View {
        switch document.route {
        case .lesson(let id):
            lesson(id)
        case .glossaryTerm(let slug):
            glossary(slug)
        case .department(let id):
            department(id)
        case .module(let id):
            module(id)
        default:
            // Articles, and anything else: the description and where it matched.
            VStack(alignment: .leading, spacing: 14) {
                prose(document.detail)
                matchedPassage
            }
        }
    }

    private func lesson(_ id: UUID) -> some View {
        let takeaways = catalog.lessonBody(id)?.keyTakeaways ?? []
        return VStack(alignment: .leading, spacing: 16) {
            prose(catalog.location(of: id)?.lesson.summary ?? document.detail)
            matchedPassage
            if !takeaways.isEmpty {
                LessonTakeawaysView(takeaways: Array(takeaways.prefix(4)), inMargin: true)
            }
        }
    }

    private func glossary(_ slug: String) -> some View {
        let term = reference.term(slug: slug)
        return VStack(alignment: .leading, spacing: 16) {
            prose(term?.definition ?? document.detail, size: 17)
            if let names = term?.alsoCalled, !names.isEmpty {
                SearchFlowLayout(spacing: 8, lineSpacing: 8) {
                    LabelText("Also called")
                    ForEach(names, id: \.self) { PitChip($0, tone: .line) }
                }
                .accessibilityElement(children: .ignore)
                .accessibilityLabel("Also called \(names.joined(separator: ", "))")
            }
            if let inMatch = term?.inMatch, !inMatch.isEmpty {
                VStack(alignment: .leading, spacing: 6) {
                    Text("Where you\u{2019}ll meet it")
                        .lfText(.h5)
                    Text(inMatch.undashed)
                        .lfText(.small)
                        .fixedSize(horizontal: false, vertical: true)
                }
                .accessibilityElement(children: .combine)
            }
        }
    }

    private func department(_ id: UUID) -> some View {
        let department = catalog.department(id: id)
        let learn = department?.whatYoullLearn ?? []
        return VStack(alignment: .leading, spacing: 14) {
            prose(department?.description ?? document.detail)
            if !learn.isEmpty {
                bulletList("What you will learn", Array(learn.prefix(5)))
            }
        }
    }

    private func module(_ id: UUID) -> some View {
        let module = catalog.module(id: id)
        let lessons = module?.lessons.map(\.title) ?? []
        return VStack(alignment: .leading, spacing: 14) {
            if !document.detail.isEmpty {
                prose(document.detail)
            }
            if !lessons.isEmpty {
                bulletList(lessons.count > 6 ? "6 of \(lessons.count) lessons" : "The lessons", Array(lessons.prefix(6)))
            }
        }
    }

    // MARK: Pieces

    /// The passage of the text the words matched, when that's where they were found.
    @ViewBuilder
    private var matchedPassage: some View {
        if hit.snippetIsExcerpt, let snippet = hit.snippet {
            PitWell {
                Text("Where it matches")
                    .lfText(.label, color: LF.Palette.ink)
                    .accessibilityAddTraits(.isHeader)
                Text(snippet.attributed(size: 15, relativeTo: .callout))
                    .font(LF.Fonts.body(15, relativeTo: .callout))
                    .lineHeight(.multiple(factor: 1.5))
                    .foregroundStyle(LF.Palette.ink)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
    }

    @ViewBuilder
    private func prose(_ text: String, size: CGFloat = 16) -> some View {
        if !text.isEmpty {
            Text(text.undashed)
                .lfProse(size, lineHeight: 1.55)
                .fixedSize(horizontal: false, vertical: true)
                .textSelection(.enabled)
        }
    }

    private func bulletList(_ title: String, _ items: [String]) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(title)
                .lfText(.h5)
            ForEach(Array(items.enumerated()), id: \.offset) { _, item in
                HStack(alignment: .firstTextBaseline, spacing: 10) {
                    // The prose list's go dot, sat on the first line's x-height.
                    Circle()
                        .fill(LF.Palette.go)
                        .frame(width: 7, height: 7)
                        .alignmentGuide(.firstTextBaseline) { $0[.bottom] + 3 }
                        .accessibilityHidden(true)
                    Text(item.undashed)
                        .font(LF.Fonts.body(15, relativeTo: .callout))
                        .lineHeight(.multiple(factor: 1.5))
                        .foregroundStyle(LF.Palette.ink)
                        .fixedSize(horizontal: false, vertical: true)
                        .frame(maxWidth: .infinity, alignment: .leading)
                }
                .accessibilityElement(children: .combine)
            }
        }
    }
}
