import Foundation

// The site's `rehypeUndash` over one inline container's runs (a paragraph, a heading, a
// list item's text, a table cell). Runs before glossary linking, as on the site, and never
// touches code. Heading anchors come from the raw source, so every anchor stays put.
//
// The site works on an HTML tree; here the runs are flat. A run's "level" is its traits and
// link, so plain text around **bold** or a link counts as siblings with that element between.

extension Undash {
    /// Every `.text` run of one container, dash free.
    nonisolated static func spans(_ spans: [MarkdownSpan]) -> [MarkdownSpan] {
        guard spans.contains(where: { $0.kind == .text && hasDash($0.text) }) else { return spans }
        var kids = spans
        for i in kids.indices {
            guard kids[i].kind == .text, hasDash(kids[i].text) else { continue }
            var v = pairs(ranges(kids[i].text))

            // A dash just before bold text or a link: close it after, or keep going.
            if hasTrail(v) {
                let j = nextSibling(kids, after: i)
                let next = j.map { kids[$0].text } ?? ""
                if let j, let match = firstMatch(#"^([^\u2013\u2014.!?;:\n()]{0,80}?)\s*[\u2013\u2014]\s*"#, in: next),
                   let whole = Range(match.range, in: next),
                   let asideRange = Range(match.range(at: 1), in: next) {
                    v = trimTrail(v, with: " (")
                    let aside = next[asideRange]
                    let rest = next[whole.upperBound...]
                    kids[j].text = "\(aside))\(rest.isEmpty ? "" : " ")\(rest)"
                } else {
                    v = trimTrail(v, with: i == kids.count - 1 ? "" : ", ")
                }
            }

            // A dash just after bold text reads as a definition: "**Term**: what it is".
            if hasLead(v) {
                let afterEmphasis = i > 0 && isEmphasis(kids[i - 1], around: kids[i])
                v = trimLead(v, with: i == 0 ? "" : (afterEmphasis ? ": " : ", "))
            }

            if i == 0 { v = label(v) }
            kids[i].text = tidy(single(v))
        }
        return kids
    }

    /// The next run at the same level, with only other runs (inline elements) in between;
    /// nil when the very next run is already at this level or none is within four.
    private nonisolated static func nextSibling(_ kids: [MarkdownSpan], after i: Int) -> Int? {
        var j = i + 1
        while j < kids.count, j <= i + 4 {
            if kids[j].kind == .text, sameLevel(kids[j], kids[i]) { return j == i + 1 ? nil : j }
            j += 1
        }
        return nil
    }

    private nonisolated static func sameLevel(_ a: MarkdownSpan, _ b: MarkdownSpan) -> Bool {
        a.traits == b.traits && a.link == b.link
    }

    /// `prev` is bold or italic text wrapped around nothing else (not a link, not code).
    private nonisolated static func isEmphasis(_ prev: MarkdownSpan, around span: MarkdownSpan) -> Bool {
        prev.kind == .text && prev.link == span.link && prev.traits != span.traits
            && !prev.traits.intersection([.bold, .italic]).isEmpty
    }
}
