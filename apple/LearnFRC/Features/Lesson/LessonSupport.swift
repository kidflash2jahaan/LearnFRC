import SwiftUI

// Small helpers the lesson screen and the quiz share. Everything here is private to the
// Lesson feature; anything worth promoting is listed in the feature's summary.

// MARK: - Asking the shell for the account screens

/// The account screens a guest can ask for from a lesson (the sign-up hook, the
/// "claim my lessons" note on the done card).
enum LessonAccountRequest: Hashable, Sendable {
    case signUp
    case signIn
}

/// What the shell does when a lesson asks for an account screen.
struct LessonAccountAction: Sendable {
    let handler: @MainActor @Sendable (LessonAccountRequest) -> Void

    init(_ handler: @escaping @MainActor @Sendable (LessonAccountRequest) -> Void) {
        self.handler = handler
    }

    @MainActor func callAsFunction(_ request: LessonAccountRequest) {
        handler(request)
    }
}

extension LessonAccountAction: Equatable {
    /// Set once by the shell and never meaningfully replaced, so any two compare equal and
    /// a new closure on a redraw doesn't invalidate every lesson view.
    static func == (lhs: LessonAccountAction, rhs: LessonAccountAction) -> Bool { true }
}

extension EnvironmentValues {
    /// Set once by the app shell to present `SignUpView` or `SignInView`:
    ///
    ///     .environment(\.lessonAccountRequest, LessonAccountAction { request in sheet = request })
    ///
    /// When nobody sets it, a lesson opens learnfrc.com's sign-up or log-in page in the
    /// browser instead, so the button always does something.
    @Entry var lessonAccountRequest: LessonAccountAction? = nil
}

// MARK: - Text

/// Wording and formatting rules copied from the website's lesson page.
enum LessonText {
    /// Words per minute behind the site's "reading time" (`max(1, round(words / 200))`).
    static let wordsPerMinute = 200

    /// The lesson page's reading time, from the body's word count (the site's rule).
    static func readingMinutes(_ markdown: String) -> Int {
        let words = markdown.split(whereSeparator: { $0.isWhitespace }).count
        return max(1, Int((Double(words) / Double(wordsPerMinute)).rounded()))
    }

    /// A source's hostname without a leading `www.` (`provenance.tsx`'s `hostOf`).
    static func host(of url: URL) -> String {
        let host = url.host() ?? ""
        return host.hasPrefix("www.") ? String(host.dropFirst(4)) : host
    }

    /// How many lines a clipped teaser (a summary or description on a card) gets: `lines` at
    /// the regular sizes, more as the text grows, so a large size still shows a sentence
    /// rather than three words and an ellipsis.
    static func teaserLines(_ lines: Int, at size: DynamicTypeSize) -> Int {
        if size.isAccessibilitySize { return lines + 3 }
        return size >= .xxLarge ? lines + 1 : lines
    }

    /// "s" when `count` isn't one.
    static func plural(_ count: Int, _ suffix: String = "s") -> String {
        count == 1 ? "" : suffix
    }

    /// Takeaways, quiz questions and options are plain strings that sometimes carry inline
    /// Markdown (`code`, **bold**). This renders that inline Markdown in the Pit Lane faces:
    /// code in the system monospaced face, bold as Funnel Sans 600, the rest in Funnel Sans
    /// (or Funnel Display with `display`, for a quiz question). Anything it can't parse stays
    /// literal. Colour is left to the view, so `.foregroundStyle` and `.lfText` apply.
    static func inline(
        _ text: String,
        size: CGFloat = 17,
        weight: Font.Weight = .regular,
        relativeTo style: Font.TextStyle = .body,
        display: Bool = false
    ) -> AttributedString {
        let options = AttributedString.MarkdownParsingOptions(interpretedSyntax: .inlineOnlyPreservingWhitespace)
        var out = (try? AttributedString(markdown: text, options: options)) ?? AttributedString(text)
        let strong: Font.Weight = weight == .regular || weight == .medium ? .semibold : weight
        // Inline code at about 0.88em, on the text style nearest that size so it still scales.
        let code = Font.system(size >= 18 ? .callout : (size >= 16 ? .subheadline : .footnote), design: .monospaced)
        for run in out.runs {
            let intent = run.inlinePresentationIntent ?? []
            if intent.contains(.code) {
                out[run.range].font = weight == .regular ? code : code.weight(.semibold)
            } else if display {
                // Funnel Display has one weight: bold inside a question reads by its words.
                out[run.range].font = LF.Fonts.display(size, relativeTo: style)
            } else if intent.contains(.stronglyEmphasized) {
                out[run.range].font = LF.Fonts.body(size, weight: strong, relativeTo: style)
            } else if intent.contains(.emphasized) {
                out[run.range].font = LF.Fonts.italic(size, weight: weight, relativeTo: style)
            } else {
                out[run.range].font = LF.Fonts.body(size, weight: weight, relativeTo: style)
            }
            // These strings are labels, not documents: links inside them stay text.
            out[run.range].link = nil
        }
        return out
    }

    /// The same string with inline Markdown removed, for VoiceOver labels and read-aloud.
    static func plain(_ text: String) -> String {
        String(inline(text).characters)
    }
}

// MARK: - Links out

/// Where a lesson sends people on the website.
enum LessonLinks {
    /// `https://learnfrc.com/signup?next=<lesson path>&ref=<surface>`
    static func signUp(next location: LessonLocation, ref: String) -> URL {
        var components = URLComponents(url: AppConfig.webBase.appending(path: "signup"), resolvingAgainstBaseURL: false)
        components?.queryItems = [
            URLQueryItem(name: "next", value: path(of: location)),
            URLQueryItem(name: "ref", value: ref),
        ]
        return components?.url ?? AppConfig.webBase
    }

    /// `https://learnfrc.com/login?next=<lesson path>`
    static func logIn(next location: LessonLocation) -> URL {
        var components = URLComponents(url: AppConfig.webBase.appending(path: "login"), resolvingAgainstBaseURL: false)
        components?.queryItems = [URLQueryItem(name: "next", value: path(of: location))]
        return components?.url ?? AppConfig.webBase
    }

    /// `/guides/{dept}/{module}/{lesson}`
    static func path(of location: LessonLocation) -> String {
        "/guides/\(location.department.slug)/\(location.module.slug)/\(location.lesson.slug)"
    }

    /// The site's public corrections log.
    static let corrections = AppConfig.webBase.appending(path: "corrections")

    /// The video on youtube.com (opens outside the app, never in an in-app browser).
    static func youTube(_ videoID: String) -> URL {
        URL(string: "https://www.youtube.com/watch?v=\(videoID)") ?? AppConfig.webBase
    }

    /// A referral link for the milestone share card.
    static func referral(username: String) -> URL {
        var components = URLComponents(url: AppConfig.webBase.appending(path: "signup"), resolvingAgainstBaseURL: false)
        components?.queryItems = [
            URLQueryItem(name: "ref", value: username),
            URLQueryItem(name: "via", value: "lesson-milestone"),
        ]
        return components?.url ?? AppConfig.webBase
    }
}

// MARK: - Layout

/// Lays its children out left to right and wraps onto new lines, aligning each line's
/// children at the bottom like the site's `flex-wrap items-end` fact row.
struct LessonFlowLayout: Layout {
    var spacing: CGFloat = 20
    var lineSpacing: CGFloat = 14
    /// Where items of different heights sit within a line.
    var alignment: VerticalAlignment = .bottom

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let lines = arrange(width: proposal.width ?? .infinity, subviews: subviews)
        let width = lines.map(\.width).max() ?? 0
        let height = lines.reduce(0) { $0 + $1.height } + lineSpacing * CGFloat(max(0, lines.count - 1))
        return CGSize(width: proposal.width.map { min($0, width) } ?? width, height: height)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        let lines = arrange(width: bounds.width, subviews: subviews)
        var y = bounds.minY
        for line in lines {
            var x = bounds.minX
            for item in line.items {
                let offset: CGFloat
                switch alignment {
                case .top: offset = 0
                case .center: offset = (line.height - item.size.height) / 2
                default: offset = line.height - item.size.height
                }
                subviews[item.index].place(
                    at: CGPoint(x: x, y: y + offset),
                    proposal: ProposedViewSize(item.size)
                )
                x += item.size.width + spacing
            }
            y += line.height + lineSpacing
        }
    }

    private struct Line {
        var items: [(index: Int, size: CGSize)] = []
        var width: CGFloat = 0
        var height: CGFloat = 0
    }

    private func arrange(width maxWidth: CGFloat, subviews: Subviews) -> [Line] {
        var lines: [Line] = []
        var line = Line()
        for index in subviews.indices {
            // Natural width first (so a capped frame doesn't claim its whole cap), then the
            // height at the width it will actually get (so wrapped text is measured wrapped).
            let ideal = subviews[index].sizeThatFits(.unspecified)
            let width = min(ideal.width, maxWidth)
            var size = subviews[index].sizeThatFits(ProposedViewSize(width: width, height: nil))
            size.width = min(max(size.width, 0), width)
            let needed = line.items.isEmpty ? size.width : line.width + spacing + size.width
            if !line.items.isEmpty, needed > maxWidth {
                lines.append(line)
                line = Line()
            }
            line.width = line.items.isEmpty ? size.width : line.width + spacing + size.width
            line.height = max(line.height, size.height)
            line.items.append((index, size))
        }
        if !line.items.isEmpty { lines.append(line) }
        return lines
    }
}

// MARK: - Page frame

/// Takes exactly the width it's offered, whatever its content asks for, and lays the content
/// out in a column no wider than `maxWidth`, centered in that width.
///
/// A block that comes out a fraction of a point wider than its column (text and frames are
/// rounded to the pixel grid) would otherwise widen the scroll view, and with it the width
/// the page measures; the gutter (4% of that width) then grows, the column changes, the
/// block rounds the other way, and layout never settles (the iPad portrait freeze).
struct LessonPageFrame: Layout {
    let maxWidth: CGFloat

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let width = proposal.width ?? min(maxWidth, subviews.map { $0.sizeThatFits(.unspecified).width }.max() ?? 0)
        let inner = ProposedViewSize(width: min(width, maxWidth), height: nil)
        let height = subviews.map { $0.sizeThatFits(inner).height }.max() ?? 0
        return CGSize(width: width, height: height)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        let inner = min(bounds.width, maxWidth)
        let origin = CGPoint(x: bounds.minX + (bounds.width - inner) / 2, y: bounds.minY)
        for subview in subviews {
            subview.place(at: origin, anchor: .topLeading, proposal: ProposedViewSize(width: inner, height: nil))
        }
    }
}

/// `LessonPageFrame` as a modifier, for one view.
struct LessonOfferedWidthModifier: ViewModifier {
    let maxWidth: CGFloat

    func body(content: Content) -> some View {
        LessonPageFrame(maxWidth: maxWidth) { content }
    }
}

// MARK: - Small drawn pieces

/// A link in running text ("Give it a permanent home.", "Log in"): `goInk` at 500 with a 1pt
/// underline at 32%, in whatever size the surrounding text sets. At least 44 by 44pt to tap,
/// though it reads as part of the sentence: a short word keeps its place after the text
/// before it, and the spare width trails it.
struct LessonTextLink: View {
    let title: String
    let action: () -> Void

    @Environment(\.pitOnNight) private var onNight
    @State private var hovering = false

    init(_ title: String, action: @escaping () -> Void) {
        self.title = title
        self.action = action
    }

    var body: some View {
        let color = LF.Palette.roles(onNight: onNight).goInk
        Button(action: action) {
            Text(title)
                .fontWeight(.medium)
                .foregroundStyle(color)
                .underline(true, color: color.opacity(hovering ? 1 : 0.32))
                .multilineTextAlignment(.leading)
                .fixedSize(horizontal: false, vertical: true)
                .frame(minWidth: LF.Metrics.tap, minHeight: LF.Metrics.tap, alignment: .leading)
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .onHover { hovering = $0 }
        #if os(macOS)
        .pointerStyle(.link)
        #endif
    }
}

/// A short sentence followed by a link, set as one run of text: the link sits on the
/// sentence's line when it fits and starts the next line when it doesn't. Takes its font from
/// the environment.
///
///     LessonSentenceWithLink("Saved on this device.", link: "Give it a permanent home.") { ... }
struct LessonSentenceWithLink: View {
    let sentence: String
    let link: String
    var color: Color
    let action: () -> Void

    init(_ sentence: String, link: String, color: Color = LF.Palette.muted, action: @escaping () -> Void) {
        self.sentence = sentence
        self.link = link
        self.color = color
        self.action = action
    }

    var body: some View {
        LessonFlowLayout(spacing: 4, lineSpacing: 0, alignment: .center) {
            Text(sentence)
                .foregroundStyle(color)
                .fixedSize(horizontal: false, vertical: true)
            LessonTextLink(link, action: action)
        }
    }
}

/// A row in one of the lesson's lists of lessons (the margin, the contents): a lit LED when
/// the lesson is done and only then, the title, and for the lesson on screen a `goSoft` fill,
/// ink 600 and the words "You're here" (never the light, never colour alone). The others are
/// muted and fill with `sunk` under a pointer. 44pt tall at least, radius 12.
struct LessonListRow: View {
    let title: String
    let isCurrent: Bool
    let isDone: Bool
    var size: CGFloat = 15
    let action: () -> Void

    @State private var hovering = false

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: LF.Radius.smallControl, style: .continuous)
        Button(action: action) {
            HStack(alignment: .firstTextBaseline, spacing: 12) {
                LED(isDone, size: .small)
                    .alignmentGuide(.firstTextBaseline) { d in d[VerticalAlignment.center] + 4.5 }
                Text(title)
                    .font(LF.Fonts.body(size, weight: isCurrent ? .semibold : .regular, relativeTo: .subheadline))
                    .lineSpacing(size * 0.1)
                    .foregroundStyle(isCurrent || hovering ? LF.Palette.ink : LF.Palette.muted)
                    .multilineTextAlignment(.leading)
                    .fixedSize(horizontal: false, vertical: true)
                    .frame(maxWidth: .infinity, alignment: .leading)
                if isCurrent {
                    LabelText("You're here", color: LF.Palette.ink)
                        .fixedSize()
                }
            }
            .padding(.horizontal, 10)
            .padding(.vertical, 10)
            .frame(maxWidth: .infinity, minHeight: LF.Metrics.tap, alignment: .leading)
            .background {
                shape.fill(isCurrent ? LF.Palette.goSoft : (hovering ? LF.Palette.sunk : .clear))
            }
            .contentShape(shape)
        }
        .buttonStyle(.plain)
        .onHover { hovering = $0 }
        #if os(macOS)
        .pointerStyle(.link)
        #else
        .hoverEffectDisabled()
        #endif
        .accessibilityLabel("\(isDone ? "Done" : "Not done yet"): \(title)")
        .accessibilityValue(isCurrent ? "You're here" : "")
        .accessibilityAddTraits(isCurrent ? .isSelected : [])
    }
}

// MARK: - Accessibility

/// Posts a VoiceOver announcement (no-op when VoiceOver is off).
@MainActor
func lessonAnnounce(_ text: String) {
    AccessibilityNotification.Announcement(text).post()
}
