import SwiftUI

/// The definition card a glossary auto-link opens: a popover on iPad and Mac,
/// a sheet sized to the card on iPhone. On the surface colour: the term as an h3, its
/// short form and category as chips, the definition, and a link into the glossary.
struct GlossaryTermCard: View {
    let term: GlossaryTerm
    let openEntry: () -> Void

    @State private var contentHeight: CGFloat = 0
    @ScaledMetric(relativeTo: .body) private var padding: CGFloat = 20
    @ScaledMetric(relativeTo: .body) private var idealWidth: CGFloat = 340
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

    var body: some View {
        Group {
            if dynamicTypeSize.isAccessibilitySize {
                ScrollView { card }
            } else {
                card
            }
        }
        .frame(idealWidth: idealWidth, maxWidth: 440)
        .presentationBackground(LF.Palette.surface)
        .presentationCompactAdaptation(.sheet)
        .presentationDetents(detents)
        .presentationDragIndicator(.visible)
    }

    /// On iPhone the card is a sheet just tall enough for the definition.
    private var detents: Set<PresentationDetent> {
        guard contentHeight > 0, !dynamicTypeSize.isAccessibilitySize else { return [.medium, .large] }
        return [.height(contentHeight + 16)]
    }

    private var card: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text(term.term)
                .font(LF.Fonts.display(LF.TextRole.h3.compact, relativeTo: .title2))
                .tracking(LF.TextRole.h3.compact * LF.TextRole.h3.tracking)
                .foregroundStyle(LF.Palette.ink)
                .fixedSize(horizontal: false, vertical: true)
                .accessibilityAddTraits(.isHeader)

            if hasAbbreviation || !term.category.isEmpty {
                HStack(spacing: 8) {
                    if let abbr = term.abbr, hasAbbreviation {
                        PitChip(abbr, tone: .line)
                            .accessibilityLabel("Short form: \(abbr)")
                    }
                    if !term.category.isEmpty {
                        PitChip(term.category)
                    }
                }
            }

            Text(term.definition)
                .font(LF.Fonts.body(17, relativeTo: .body))
                .lineSpacing(17 * 0.3)
                .foregroundStyle(LF.Palette.ink)
                .fixedSize(horizontal: false, vertical: true)
                .textSelection(.enabled)

            Button("Open in the glossary", action: openEntry)
                .buttonStyle(.textLinkGo)
                .accessibilityHint("Shows the full entry for \(term.term)")
        }
        .padding(padding)
        .padding(.top, 4)
        .frame(maxWidth: .infinity, alignment: .leading)
        .fixedSize(horizontal: false, vertical: true)
        .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { contentHeight = $0 }
    }

    private var hasAbbreviation: Bool {
        guard let abbr = term.abbr else { return false }
        return !abbr.isEmpty && abbr != term.term
    }
}

#Preview("Glossary card", traits: .sizeThatFitsLayout) {
    GlossaryTermCard(term: PreviewData.term) {}
        .frame(width: 360)
        .background(LF.Palette.surface)
}

#Preview("Glossary card, dark", traits: .sizeThatFitsLayout) {
    GlossaryTermCard(term: PreviewData.glossary[3]) {}
        .frame(width: 360)
        .background(LF.Palette.surface)
        .preferredColorScheme(.dark)
}
