import Foundation

// Dash-free display text: the site's `undash` (src/components/guides/undash.ts).
//
// The catalogue (lesson bodies, takeaways, titles, glossary definitions) was written with em
// and en dashes (U+2014, U+2013), and the copy rule is that none show. This rewrites them for
// DISPLAY only: stored text, slugs, heading anchors and search matching keep the original.
//
// - a range ("9", en dash, "12") becomes 9-12
// - a pair of dashes around an aside becomes brackets: run your team (and fund it) like
// - a short label before a dash becomes a title: Project 1: Make a NEO spin
// - any other dash becomes a comma, or a colon when a list follows it
//
// `String.undashed` is for plain strings. `Undash.spans` (Markdown/) is the same rules over
// one paragraph's runs, where a dash can sit next to bold text or a link.

nonisolated enum Undash {
    /// Any en or em dash.
    static func hasDash(_ s: String) -> Bool {
        s.contains("\u{2013}") || s.contains("\u{2014}")
    }

    /// The whole rewrite for one plain string.
    static func plain(_ s: String) -> String {
        guard hasDash(s) else { return s }
        var v = pairs(ranges(s))
        v = trimLead(v, with: "")
        v = trimTrail(v, with: "")
        v = single(label(v))
        return tidy(v).trimmingCharacters(in: .whitespacesAndNewlines)
    }

    // MARK: The rules, in the site's order

    /// Ranges: an en dash between two word characters, or any dash between digits.
    static func ranges(_ s: String) -> String {
        var v = replace(s, #"([A-Za-z0-9_])\u2013([A-Za-z0-9_])"#, with: "$1-$2")
        v = replace(v, #"([0-9])\s*[\u2013\u2014]\s*([0-9])"#, with: "$1-$2")
        return v
    }

    /// A pair of dashes around an aside, inside one sentence, becomes brackets.
    static func pairs(_ s: String) -> String {
        replace(s, #"\s*[\u2013\u2014]\s*([^\u2013\u2014.!?;:\n()]{1,80}?)\s*[\u2013\u2014]\s*"#, with: " ($1) ")
    }

    /// A short label before the first dash reads as a title: "Project 1: ...".
    static func label(_ s: String) -> String {
        guard let match = firstMatch(#"^([^,\u2013\u2014]{1,40}?)\s*[\u2013\u2014]\s*"#, in: s),
              let whole = Range(match.range, in: s),
              let leftRange = Range(match.range(at: 1), in: s) else { return s }
        let left = s[leftRange].trimmingCharacters(in: .whitespacesAndNewlines)
        let words = left.split(whereSeparator: { $0.isWhitespace }).count
        guard words <= 3 else { return s }
        return s.replacingCharacters(in: whole, with: "\(left): ")
    }

    /// A lone dash: a colon when a list follows it, otherwise a comma.
    static func single(_ s: String) -> String {
        guard let regex = regex(#"\s*[\u2013\u2014]\s*"#) else { return s }
        let ns = s as NSString
        var out = ""
        var cursor = 0
        for match in regex.matches(in: s, range: NSRange(location: 0, length: ns.length)) {
            out += ns.substring(with: NSRange(location: cursor, length: match.range.location - cursor))
            let after = ns.substring(from: match.range.location + match.range.length)
            let rest = after.split(omittingEmptySubsequences: false, whereSeparator: { ".!?;".contains($0) }).first ?? ""
            out += rest.filter { $0 == "," }.count >= 2 ? ": " : ", "
            cursor = match.range.location + match.range.length
        }
        out += ns.substring(from: cursor)
        return out
    }

    /// Tidies the punctuation the swaps leave behind.
    static func tidy(_ s: String) -> String {
        var v = replace(s, #",\s*,"#, with: ",")
        v = replace(v, #"\s+,"#, with: ",")
        v = replace(v, #",\s*([.!?;:)])"#, with: "$1")
        v = replace(v, #"\(\s+"#, with: "(")
        v = replace(v, #"\s+\)"#, with: ")")
        v = replace(v, #"\s+([.!?;:])"#, with: "$1")
        v = replace(v, " {2,}", with: " ")
        return v
    }

    // MARK: Leading and trailing dashes

    static let leadPattern = #"^\s*[\u2013\u2014]\s*"#
    static let trailPattern = #"\s*[\u2013\u2014]\s*$"#

    static func hasLead(_ s: String) -> Bool { firstMatch(leadPattern, in: s) != nil }
    static func hasTrail(_ s: String) -> Bool { firstMatch(trailPattern, in: s) != nil }

    static func trimLead(_ s: String, with replacement: String) -> String {
        replace(s, leadPattern, with: NSRegularExpression.escapedTemplate(for: replacement))
    }

    static func trimTrail(_ s: String, with replacement: String) -> String {
        replace(s, trailPattern, with: NSRegularExpression.escapedTemplate(for: replacement))
    }

    // MARK: Regex helpers

    private static let cache = RegexCache()

    static func regex(_ pattern: String) -> NSRegularExpression? {
        cache.regex(pattern)
    }

    static func replace(_ s: String, _ pattern: String, with template: String) -> String {
        guard let regex = regex(pattern) else { return s }
        return regex.stringByReplacingMatches(in: s, range: NSRange(s.startIndex..., in: s), withTemplate: template)
    }

    static func firstMatch(_ pattern: String, in s: String) -> NSTextCheckingResult? {
        regex(pattern)?.firstMatch(in: s, range: NSRange(s.startIndex..., in: s))
    }

    /// Compiled patterns, shared across threads (search runs off the main thread).
    private final class RegexCache: @unchecked Sendable {
        private var compiled: [String: NSRegularExpression] = [:]
        private let lock = NSLock()

        func regex(_ pattern: String) -> NSRegularExpression? {
            lock.lock()
            defer { lock.unlock() }
            if let hit = compiled[pattern] { return hit }
            guard let made = try? NSRegularExpression(pattern: pattern) else { return nil }
            compiled[pattern] = made
            return made
        }
    }
}

extension String {
    /// This text as the site shows it, with no em or en dashes (`Undash.plain`).
    nonisolated var undashed: String { Undash.plain(self) }
}

extension Optional where Wrapped == String {
    /// `undashed`, keeping nil.
    nonisolated var undashed: String? { map(Undash.plain) }
}
