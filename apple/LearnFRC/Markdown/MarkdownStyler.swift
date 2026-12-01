import SwiftUI

// Turns parsed spans into finished `AttributedString`s, once per document and
// prose size. Fonts are the Pit Lane faces (Funnel Display for prose headings,
// Funnel Sans with its real italics for text, the system monospaced face for
// code) and scale with Dynamic Type through their `relativeTo:` text styles;
// colours are the dynamic palette, so the cached strings follow light, dark
// and Increase Contrast without being rebuilt.

/// Type sizes and colours for rendered Markdown, from `.prose` in the site's CSS.
enum MarkdownStyle {
    /// Running text (`--t-prose`): 17pt in a compact column, 18pt in a regular one.
    static func bodySize(_ size: MarkdownProseSize) -> CGFloat {
        size == .regular ? 18 : 17
    }

    /// Quotes and callouts sit in a well at 0.94em.
    static func wellSize(_ size: MarkdownProseSize) -> CGFloat {
        size == .regular ? 17 : 16
    }

    static let tableSize: CGFloat = 15
    static let tableHeaderSize: CGFloat = 13
    /// Prose h2 (500 30px/1.15), h3 (500 21px/1.3) and h4 (600 18px/1.4).
    static let h2Size: CGFloat = 30
    static let h3Size: CGFloat = 21
    static let h4Size: CGFloat = 18

    /// Funnel's own line is 1.25em, so a line height of `factor` adds this much
    /// space between lines (SwiftUI's `lineSpacing`).
    static func leading(_ factor: CGFloat, size: CGFloat) -> CGFloat {
        max(0, size * (factor - 1.25))
    }

    static func size(for role: MarkdownInlineRole, prose: MarkdownProseSize) -> CGFloat {
        switch role {
        case .body: bodySize(prose)
        case .quote, .callout: wellSize(prose)
        case .heading(let level): level <= 2 ? h2Size : (level == 3 ? h3Size : h4Size)
        case .tableHeader: tableHeaderSize
        case .tableCell: tableSize
        }
    }

    static func textStyle(for role: MarkdownInlineRole) -> Font.TextStyle {
        switch role {
        case .body: .body
        case .quote, .callout: .callout
        case .heading(let level): level <= 2 ? .title : (level == 3 ? .title2 : .title3)
        case .tableHeader: .footnote
        case .tableCell: .subheadline
        }
    }

    static func color(for role: MarkdownInlineRole) -> Color {
        switch role {
        case .tableHeader: LF.Palette.muted
        default: LF.Palette.ink
        }
    }

    /// `strong` is Funnel Sans 600, `em` its real italic, an author's link 500.
    static func font(for role: MarkdownInlineRole, traits: MarkdownTraits, link: Bool, prose: MarkdownProseSize) -> Font {
        let size = size(for: role, prose: prose)
        let style = textStyle(for: role)
        let italic = traits.contains(.italic)
        switch role {
        case .heading(let level) where level <= 3:
            // Funnel Display has no italic: emphasis in a heading stays upright.
            return LF.Fonts.display(size, relativeTo: style)
        case .heading:
            return italic
                ? LF.Fonts.italic(size, weight: .semibold, relativeTo: style)
                : LF.Fonts.body(size, weight: .semibold, relativeTo: style)
        case .tableHeader:
            return italic
                ? LF.Fonts.italic(size, weight: .medium, relativeTo: style)
                : LF.Fonts.body(size, weight: .medium, relativeTo: style)
        default:
            let weight: Font.Weight = traits.contains(.bold) ? .semibold : (link ? .medium : .regular)
            return italic
                ? LF.Fonts.italic(size, weight: weight, relativeTo: style)
                : LF.Fonts.body(size, weight: weight, relativeTo: style)
        }
    }

    /// Inline code: the system monospaced face at about 0.86em, on the text
    /// style nearest that size so it scales with Dynamic Type.
    static func codeFont(for role: MarkdownInlineRole, traits: MarkdownTraits) -> Font {
        let style: Font.TextStyle = switch role {
        case .body: .subheadline
        case .quote, .callout, .tableCell: .footnote
        case .heading(let level): level <= 2 ? .title2 : (level == 3 ? .body : .subheadline)
        case .tableHeader: .caption
        }
        let font = Font.system(style, design: .monospaced)
        let bold: Bool = switch role {
        case .heading, .tableHeader: true
        default: traits.contains(.bold)
        }
        return bold ? font.weight(.semibold) : font
    }

    static func tracking(for role: MarkdownInlineRole) -> CGFloat? {
        switch role {
        case .heading(let level) where level <= 2: h2Size * -0.02
        case .heading(let level) where level == 3: h3Size * -0.01
        default: nil
        }
    }

    // MARK: Code listings

    /// A listing's text (`pre code`): the system monospaced face, 14 to 15pt.
    static let listingFont = Font.system(.subheadline, design: .monospaced)

    /// Colours for code tokens (the site's `.hljs-*` rules).
    static func codeColor(_ kind: CodeHighlighter.TokenKind) -> Color {
        switch kind {
        case .keyword, .literal, .string: LF.Palette.goInk
        case .comment, .punctuation: LF.Palette.muted
        default: LF.Palette.ink
        }
    }

    static func codeIsBold(_ kind: CodeHighlighter.TokenKind) -> Bool {
        switch kind {
        case .keyword, .literal, .number, .meta, .title, .builtin: true
        default: false
        }
    }
}

enum MarkdownStyler {
    /// Space added after the character before inline code and after its last
    /// character, so the chip drawn behind it has room on both sides.
    static let chipKern: CGFloat = 3.5

    /// Styles every inline container and code block for one prose size.
    static func style(_ blocks: inout [MarkdownBlock], size: MarkdownProseSize) {
        for index in blocks.indices {
            style(&blocks[index], size: size)
        }
    }

    private static func style(_ block: inout MarkdownBlock, size: MarkdownProseSize) {
        switch block.kind {
        case .heading(let level, var content, let anchor):
            style(&content, size: size)
            block.kind = .heading(level: level, content: content, anchor: anchor)
        case .paragraph(var content):
            style(&content, size: size)
            block.kind = .paragraph(content)
        case .list(var list):
            for item in list.items.indices {
                for index in list.items[item].blocks.indices {
                    style(&list.items[item].blocks[index], size: size)
                }
            }
            block.kind = .list(list)
        case .quote(var blocks):
            for index in blocks.indices { style(&blocks[index], size: size) }
            block.kind = .quote(blocks)
        case .callout(let label, var blocks):
            for index in blocks.indices { style(&blocks[index], size: size) }
            block.kind = .callout(label: label, blocks: blocks)
        case .code(var code):
            code.attributed = highlighted(code)
            block.kind = .code(code)
        case .table(var table):
            for column in table.header.indices { style(&table.header[column], size: size) }
            for row in table.rows.indices {
                for column in table.rows[row].indices { style(&table.rows[row][column], size: size) }
            }
            block.kind = .table(table)
        case .image, .rule:
            break
        }
    }

    // MARK: Inline

    static func style(_ inline: inout MarkdownInline, size: MarkdownProseSize) {
        let role = inline.role

        // 1. Runs of text with their attributes. Attribute containers are built once
        //    per kind of run; `AttributedString` mutation is the slow part, so the
        //    strings are only assembled at the end, by appending.
        struct Run {
            var text: Substring
            var attributes: AttributeContainer
            var mark: MarkdownSegmentMark
            /// Which span a marked run came from, so two chips never merge.
            var group: Int
        }
        var runs: [Run] = []
        var cache: [Int: AttributeContainer] = [:]

        func base(code: Bool, traits: MarkdownTraits, image: Bool, link: Bool) -> AttributeContainer {
            let key = Int(traits.rawValue) | (code ? 1 << 8 : 0) | (image ? 1 << 9 : 0) | (link ? 1 << 10 : 0)
            if let cached = cache[key] { return cached }
            var container = AttributeContainer()
            if code {
                container.font = MarkdownStyle.codeFont(for: role, traits: traits)
            } else {
                container.font = MarkdownStyle.font(for: role, traits: traits, link: link, prose: size)
            }
            container.foregroundColor = image ? LF.Palette.muted : MarkdownStyle.color(for: role)
            if let tracking = MarkdownStyle.tracking(for: role), !code {
                container.tracking = tracking
            }
            if traits.contains(.strike) {
                container.strikethroughStyle = Text.LineStyle(pattern: .solid, color: MarkdownStyle.color(for: role))
            }
            cache[key] = container
            return container
        }

        /// Moves the last character of the last run into its own run with extra kerning.
        func kernLastCharacter() {
            guard var last = runs.popLast(), let final = last.text.indices.last else { return }
            var kerned = last.attributes
            kerned.kern = chipKern
            let tail = Run(text: last.text[final...], attributes: kerned, mark: last.mark, group: last.group)
            last.text = last.text[..<final]
            if !last.text.isEmpty { runs.append(last) }
            runs.append(tail)
        }

        for (spanIndex, span) in inline.spans.enumerated() {
            let isCode = span.kind == .code
            var isImage = false
            if case .image = span.kind { isImage = true }
            let glossaryURL = span.glossarySlug.flatMap { MarkdownLinks.glossaryURL(slug: $0) }
            let linkURL = glossaryURL == nil ? (span.link ?? imageDestination(span)).flatMap(url(from:)) : nil
            var attributes = base(code: isCode, traits: span.traits, image: isImage, link: linkURL != nil && !isCode)
            var mark: MarkdownSegmentMark = isCode ? .code : .none

            if let slug = span.glossarySlug, let glossaryURL {
                // Quieter than an author's link: ink with a dotted green underline.
                attributes.link = glossaryURL
                attributes.foregroundColor = LF.Palette.ink
                attributes.underlineStyle = Text.LineStyle(pattern: .dot, color: LF.Palette.goInk.opacity(0.7))
                mark = .glossary(slug)
            } else if let linkURL {
                // The site's prose link: goInk at 500, a 1pt underline at 32%.
                attributes.link = linkURL
                attributes.foregroundColor = LF.Palette.goInk
                attributes.underlineStyle = Text.LineStyle(pattern: .solid, color: LF.Palette.goInk.opacity(0.32))
            }

            let text = display(span)
            guard !text.isEmpty else { continue }
            let run = Run(text: Substring(text), attributes: attributes, mark: mark, group: mark == .none ? -1 : spanIndex)
            if isCode {
                // Room on both sides of the chip drawn behind inline code.
                kernLastCharacter()
                runs.append(run)
                kernLastCharacter()
            } else {
                runs.append(run)
            }
        }

        // 2. Group runs into segments: unmarked text merges; each chip or term stands alone.
        var segments: [MarkdownSegment] = []
        var current = AttributedString()
        var currentMark: MarkdownSegmentMark?
        var currentGroup = Int.min
        for run in runs {
            let piece = AttributedString(String(run.text), attributes: run.attributes)
            if let mark = currentMark, mark == run.mark, currentGroup == run.group {
                current.append(piece)
            } else {
                if let mark = currentMark { segments.append(MarkdownSegment(string: current, mark: mark)) }
                current = piece
                currentMark = run.mark
                currentGroup = run.group
            }
        }
        if let mark = currentMark { segments.append(MarkdownSegment(string: current, mark: mark)) }

        inline.isComposed = segments.contains { $0.mark != .none }
        if inline.isComposed {
            inline.segments = segments
        } else {
            inline.attributed = segments.first?.string ?? AttributedString()
        }
    }

    private static func display(_ span: MarkdownSpan) -> String {
        switch span.kind {
        case .image:
            return span.text.isEmpty ? "[image]" : "[\(span.text)]"
        default:
            return span.text
        }
    }

    private static func imageDestination(_ span: MarkdownSpan) -> String? {
        if case .image(let source) = span.kind, !source.isEmpty { return source }
        return nil
    }

    static func url(from destination: String) -> URL? {
        if let url = URL(string: destination) { return url }
        let allowed = CharacterSet.urlFragmentAllowed.union(.urlPathAllowed).union(CharacterSet(charactersIn: "#?:/"))
        return destination.addingPercentEncoding(withAllowedCharacters: allowed).flatMap(URL.init(string:))
    }

    // MARK: Code

    /// A highlighted listing. Comments are muted and italic, like the site's.
    static func highlighted(_ code: MarkdownCode) -> AttributedString {
        let language = CodeHighlighter.Language(info: code.language)
        var regular = AttributeContainer()
        regular.font = MarkdownStyle.listingFont
        var bold = AttributeContainer()
        bold.font = MarkdownStyle.listingFont.weight(.semibold)
        var comment = AttributeContainer()
        comment.font = MarkdownStyle.listingFont.italic()

        var out = AttributedString()
        for token in CodeHighlighter.tokens(code.code, language: language) {
            var attributes: AttributeContainer
            if token.kind == .comment {
                attributes = comment
            } else {
                attributes = MarkdownStyle.codeIsBold(token.kind) ? bold : regular
            }
            attributes.foregroundColor = MarkdownStyle.codeColor(token.kind)
            out.append(AttributedString(token.text, attributes: attributes))
        }
        return out
    }
}
