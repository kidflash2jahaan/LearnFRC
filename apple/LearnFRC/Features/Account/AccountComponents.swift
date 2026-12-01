import Accessibility
import SwiftUI

// Small pieces the account screens share: the page frame, headings, form fields with the
// site's label, control and hint stack, notes, and the text button. Internal to the feature;
// the controls themselves (checkbox, switch, buttons) come from Design/.

// MARK: - Links

/// Pages on learnfrc.com the account screens point to. They open in the browser.
enum AccountLinks {
    static let site = AppConfig.webBase
    static let privacy = AppConfig.webBase.appending(path: "privacy")
    static let terms = AppConfig.webBase.appending(path: "terms")
    /// The contact form, for anyone who'd rather not email.
    static let contactPage = AppConfig.webBase.appending(path: "contact")
    /// The public contact address as text, and as a link that opens a new email to it.
    static let contactEmail = AppConfig.contactEmail
    static let contact = URL(string: "mailto:\(AppConfig.contactEmail)")!

    static func publicProfile(_ username: String) -> URL {
        AppConfig.webBase.appending(path: "u/\(username)")
    }
}

// MARK: - Terms

/// The line that makes signing up agreeing to the terms (App Review 1.2): what an account
/// agrees to, and the zero-tolerance rule, with the Terms of Service a tap away. The site's
/// sign-in and sign-up forms say the same (`auth-form.tsx`), in `small` under the form's
/// button.
struct TermsAgreementNote: View {
    var providers: [SignInProvider] = SignInProvider.offered

    var body: some View {
        Text(text)
            .lfText(.small)
            .tint(LF.Palette.goInk)
            .fixedSize(horizontal: false, vertical: true)
            .frame(maxWidth: .infinity, alignment: .leading)
    }

    private var names: String {
        providers.contains(.apple) ? "Apple or Google" : "Google"
    }

    private var text: AttributedString {
        let plain = "By creating an account or continuing with \(names), you agree to the Terms of Service. LearnFRC has zero tolerance for objectionable content and abuse."
        let markdown = "By creating an account or continuing with \(names), you agree to the [Terms of Service](\(AccountLinks.terms.absoluteString)). LearnFRC has zero tolerance for objectionable content and abuse."
        return (try? AttributedString(markdown: markdown)) ?? AttributedString(plain)
    }
}

// MARK: - Page

/// What an account screen lays itself out by (`AccountPage` hands it to the content).
struct AccountPageLayout: Equatable, Sendable {
    /// The width to choose between one column and two by: the column's, or half of it at the
    /// accessibility sizes (see `AccountPage`). Never for sizing anything.
    var width: CGFloat
    /// The two pages of an open iPhone Duo's inner screen, measured from the column's leading
    /// edge: the leading page, the fold's band, the trailing page. Only for a page that asked
    /// for a spread (`AccountPage.Fold.spread`); nil everywhere else.
    var pages: FoldColumns?

    /// Two pages, one each side of the fold.
    var isSpread: Bool { pages != nil }
}

/// The scrolling page every account screen sits on: the ground, a centred column no wider
/// than `maxWidth`, the page's margins for the window width (the site's gutter, or the
/// system's margin beside iPhone Duo's vertical bar), and the keyboard dismissed by dragging.
/// The column tells everything inside how wide it is (`pitWidth`), so type and spacing take
/// their compact or regular sizes by the column, never by the window. The content gets a width
/// to choose between one column and two: the column's, or half of it at the accessibility
/// sizes, where text is two to three times its usual size and a side column holds a word or
/// two a line. So every two-column page stacks there. Use it only for that choice, never to
/// size anything. Forms keep to `AccountForm.width` inside it, as the site's form pages do.
///
/// On an open iPhone Duo held upright the fold runs down the middle of the screen, and
/// nothing may sit across it. A page that passes `fold: .spread` gets the whole width and
/// `AccountPageLayout.pages`, and lays itself out as two pages (`FoldPages`); any other page
/// keeps to the leading page, as one column. At every text size: each page is about as wide
/// as a phone, which every account screen already fits.
///
/// When `resetKey` changes (sign in, sign out) the page goes back to the top, so the new
/// state never opens at the old one's scroll position. Anything inside can bring a view
/// into sight with `AccountScroller.reveal(_:)` (read it with
/// `@Environment(AccountScroller.self) private var scroller: AccountScroller?`).
///
/// A page with no text field passes `avoidsKeyboard: false`, so a keyboard inset can never
/// reach it (on iPad one once outlived the sign-in sheet and left a blank band at the bottom).
struct AccountPage<Content: View>: View {
    /// What the page does when a fold runs through it.
    enum Fold: Sendable {
        /// One column on the leading page.
        case leadingPage
        /// Two pages, laid out by the content from `AccountPageLayout.pages`.
        case spread
    }

    var maxWidth: CGFloat
    var resetKey: AnyHashable?
    var avoidsKeyboard: Bool
    /// Which screen this is, so its scroll position comes back when the Mac builds the tab
    /// again (`remembersScroll`). Nil keeps nothing (the sign-in sheet, the username step).
    var place: ScreenPlace?
    var fold: Fold
    @ViewBuilder var content: (AccountPageLayout) -> Content

    @State private var geometry = AccountPageGeometry()
    @State private var scroller = AccountScroller()
    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.fold) private var windowFold
    @Environment(\.pitMetrics) private var metrics

    init(maxWidth: CGFloat = 760, resetKey: AnyHashable? = nil, avoidsKeyboard: Bool = true, place: ScreenPlace? = nil,
         fold: Fold = .leadingPage, @ViewBuilder content: @escaping (AccountPageLayout) -> Content) {
        self.maxWidth = maxWidth
        self.resetKey = resetKey
        self.avoidsKeyboard = avoidsKeyboard
        self.place = place
        self.fold = fold
        self.content = content
    }

    private var margins: LF.PageMargins { geometry.margins }
    /// The fold's pages across the content area, when both are wide enough to be a page.
    private var pages: FoldColumns? {
        geometry.fold.columns(from: margins.leading, to: geometry.width - margins.trailing)
    }
    /// How wide the column is: capped at `maxWidth`, the whole content area for a spread, the
    /// leading page on a fold otherwise.
    private var columnWidth: CGFloat {
        if let pages { return fold == .spread ? pages.leading + pages.gap + pages.trailing : pages.leading }
        return max(0, min(maxWidth, geometry.width - margins.total))
    }
    /// What the content chooses its columns by (see above). Each page of a spread is about a
    /// phone wide, so a spread's pages choose by the narrower one.
    private var layout: AccountPageLayout {
        if let pages, fold == .spread {
            return AccountPageLayout(width: min(pages.leading, pages.trailing), pages: pages)
        }
        return AccountPageLayout(width: typeSize.isAccessibilitySize && pages == nil ? columnWidth / 2 : columnWidth)
    }
    /// The column the type is sized by: a spread's narrower page, or the column.
    private var typeColumn: CGFloat {
        if let pages, fold == .spread { return min(pages.leading, pages.trailing) }
        return columnWidth
    }

    var body: some View {
        ScrollViewReader { proxy in
            ScrollView {
                VStack(spacing: 0) {
                    Color.clear
                        .frame(height: 0)
                        .id(AccountScroller.top)
                    content(layout)
                        // minWidth 0: the column takes the width it's given, so a child that
                        // can't shrink spills past the right edge instead of pushing the
                        // whole column (and its left gutter) off the page.
                        .frame(minWidth: 0, maxWidth: columnWidth, alignment: .leading)
                        .pitWidth(typeColumn)
                        // On a fold the column starts at the leading margin, so its pages
                        // line up with the fold; elsewhere it's centred. One chain of
                        // modifiers either way, so unfolding never rebuilds what's typed.
                        .padding(.leading, margins.leading)
                        .padding(.trailing, pages == nil ? margins.trailing : 0)
                        .padding(.top, metrics.pageTop)
                        .padding(.bottom, metrics.pageBottom)
                        .frame(maxWidth: .infinity, alignment: pages == nil ? .center : .leading)
                }
            }
            .scrollDismissesKeyboard(.interactively)
            .remembersScroll(place)
            .onChange(of: resetKey) { _, _ in
                proxy.scrollTo(AccountScroller.top, anchor: .top)
            }
            .onChange(of: scroller.request) { _, request in
                guard let request else { return }
                Task {
                    if request.delay > .zero { try? await Task.sleep(for: request.delay) }
                    // A newer request (another field, another save) wins.
                    guard scroller.request == request else { return }
                    LF.Motion.perform(LF.Motion.accordion) {
                        proxy.scrollTo(request.id, anchor: request.anchor)
                    }
                }
            }
        }
        .environment(scroller)
        .onGeometryChange(for: AccountPageGeometry.self) { [windowFold] proxy in
            AccountPageGeometry(proxy, window: windowFold)
        } action: { geometry = $0 }
        .groundBackground()
        #if os(iOS)
        .ignoresSafeArea(avoidsKeyboard ? [] : .keyboard, edges: .bottom)
        #endif
        .closesShareSheetsOnNavigation()
    }
}

/// The widths the sign-in, sign-up, reset and username pages lay themselves out by.
enum AccountForm {
    /// The widest a form column gets (the site's form pages).
    static let width: CGFloat = 460
    /// From this content width up, the auth pages put a still beside the form (spec 5.9).
    static let stillWidth: CGFloat = 900
    /// Between the form column and the still.
    static let stillGap: CGFloat = 56
}

/// What `AccountPage` measures of itself: its width, its margins, and where a fold crosses it.
private struct AccountPageGeometry: Equatable, Sendable {
    var width: CGFloat = 390
    var margins = LF.PageMargins(leading: LF.Metrics.gutter, trailing: LF.Metrics.gutter)
    /// Only the band's position across the page, so nothing changes as the hinge moves.
    var fold = FoldInfo.none

    init() {}

    init(_ proxy: GeometryProxy, window: FoldInfo) {
        width = proxy.size.width
        margins = proxy.lfPageMargins
        var fold = FoldInfo.reading(proxy, window: window).acrossOnly
        fold.hinge = nil
        self.fold = fold
    }
}

// MARK: - Two pages

/// Two views, one each side of an open iPhone Duo's fold, with the gap exactly on the band:
/// the first on the leading page, the second on the trailing page, each as wide as its page,
/// tops aligned. With no pages (every other screen, and the Duo's cover) it stacks them, the
/// first above the second, `spacing` apart.
///
/// The same two views either way, so unfolding the phone mid-edit keeps what's typed, the
/// focus and the scroll position. `pages` comes from the screen's page frame
/// (`AccountPageLayout.pages`, `CommunityLayout.pages`), measured from where this view starts.
///
///     FoldPages(page.pages) {
///         AccountCard()
///     } trailing: {
///         RemindersCard()
///     }
struct FoldPages<Leading: View, Trailing: View>: View {
    var pages: FoldColumns?
    var spacing: CGFloat
    var leading: Leading
    var trailing: Trailing

    init(_ pages: FoldColumns?, spacing: CGFloat = 0, @ViewBuilder leading: () -> Leading, @ViewBuilder trailing: () -> Trailing) {
        self.pages = pages
        self.spacing = spacing
        self.leading = leading()
        self.trailing = trailing()
    }

    var body: some View {
        // Each side in a stack of its own, so the layout always gets exactly two views, even
        // when a side is empty or several views long.
        FoldPagesLayout(pages: pages, spacing: spacing) {
            VStack(alignment: .leading, spacing: 0) { leading }
            VStack(alignment: .leading, spacing: 0) { trailing }
        }
    }
}

/// The layout behind `FoldPages`: two subviews side by side at the pages' widths with the
/// band between them, or stacked.
struct FoldPagesLayout: Layout {
    var pages: FoldColumns?
    var spacing: CGFloat = 0

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        if let pages, subviews.count == 2 {
            let first = subviews[0].sizeThatFits(ProposedViewSize(width: pages.leading, height: nil))
            let second = subviews[1].sizeThatFits(ProposedViewSize(width: pages.trailing, height: nil))
            return CGSize(width: proposal.width ?? (pages.leading + pages.gap + pages.trailing),
                          height: max(first.height, second.height))
        }
        var height: CGFloat = 0
        var width: CGFloat = 0
        for subview in subviews {
            let size = subview.sizeThatFits(ProposedViewSize(width: proposal.width, height: nil))
            if size.height > 0, height > 0 { height += spacing }
            height += size.height
            width = max(width, size.width)
        }
        return CGSize(width: proposal.width ?? width, height: height)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        if let pages, subviews.count == 2 {
            subviews[0].place(at: bounds.origin, anchor: .topLeading,
                              proposal: ProposedViewSize(width: pages.leading, height: nil))
            subviews[1].place(at: CGPoint(x: bounds.minX + pages.leading + pages.gap, y: bounds.minY), anchor: .topLeading,
                              proposal: ProposedViewSize(width: pages.trailing, height: nil))
            return
        }
        var y = bounds.minY
        var placedAny = false
        for subview in subviews {
            let proposal = ProposedViewSize(width: bounds.width, height: nil)
            let size = subview.sizeThatFits(proposal)
            if size.height > 0, placedAny { y += spacing }
            subview.place(at: CGPoint(x: bounds.minX, y: y), anchor: .topLeading, proposal: proposal)
            if size.height > 0 { placedAny = true }
            y += size.height
        }
    }
}

extension View {
    /// Keeps this to the leading page on a fold (`pages`), so it never sits across it; as it
    /// was everywhere else. For a card or a note on a page that has nothing for the other page.
    func foldLeadingPage(_ pages: FoldColumns?) -> some View {
        frame(maxWidth: pages?.leading ?? .infinity, alignment: .leading)
    }
}

/// Scrolls an `AccountPage` to one of its views: a focused field once the keyboard is up,
/// a save result that landed below the fold, or a Settings section picked from the rail.
/// Mark the target with `.id(_:)`.
@MainActor
@Observable
final class AccountScroller {
    struct Request: Equatable {
        let id: AnyHashable
        let anchor: UnitPoint?
        let delay: Duration
        let serial: Int
    }

    /// The top of the page.
    nonisolated static let top = "account-page-top"

    private(set) var request: Request?
    @ObservationIgnored private var serial = 0

    /// Brings the view with this id into sight. `anchor` nil scrolls only as far as needed.
    /// `afterKeyboard` waits for the keyboard to finish rising first.
    func reveal(_ id: some Hashable, anchor: UnitPoint? = nil, afterKeyboard: Bool = false) {
        serial += 1
        request = Request(id: AnyHashable(id), anchor: anchor, delay: afterKeyboard ? .milliseconds(350) : .zero, serial: serial)
    }
}

// MARK: - Headings

/// The headline and lead at the top of a page (the site's `h2` or `h1` and `.lead`). No
/// eyebrow over it: Pit Lane has none.
///
///     AccountHeader(title: "Pick up where you left off", lede: "Your lessons, XP ...")
///     AccountHeader(title: "You're reading as a guest.", lede: "...", level: .h1)
struct AccountHeader: View {
    let title: Text
    var lede: String?
    var level: LF.TextRole

    @Environment(\.pitMetrics) private var metrics

    init(title: Text, lede: String? = nil, level: LF.TextRole = .h2) {
        self.title = title
        self.lede = lede
        self.level = level
    }

    init(title: String, lede: String? = nil, level: LF.TextRole = .h2) {
        self.init(title: Text(title), lede: lede, level: level)
    }

    /// 1.0's signature, kept for the screens that still pass a marker. The marker is ignored.
    init(marker: String, title: Text, lede: String? = nil) {
        self.init(title: title, lede: lede)
    }

    /// 1.0's signature, kept for the screens that still pass a marker. The marker is ignored.
    init(marker: String, title: String, lede: String? = nil) {
        self.init(title: Text(title), lede: lede)
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            title
                .lfText(level)
                .fixedSize(horizontal: false, vertical: true)
            if let lede {
                Text(lede)
                    .lfText(.lead)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.top, metrics.leadBelowH1)
            }
        }
        .frame(maxWidth: 620, alignment: .leading)
    }
}

/// A section heading (`h3`), with an optional short label on the right that wraps under it
/// when there isn't room.
struct AccountSectionHeading: View {
    let title: String
    var note: String?

    init(title: String, note: String? = nil) {
        self.title = title
        self.note = note
    }

    var body: some View {
        ViewThatFits(in: .horizontal) {
            HStack(alignment: .firstTextBaseline, spacing: 16) {
                heading
                Spacer(minLength: 0)
                if let note { LabelText(note).fixedSize() }
            }
            VStack(alignment: .leading, spacing: 6) {
                heading
                if let note {
                    LabelText(note)
                        .fixedSize(horizontal: false, vertical: true)
                }
            }
        }
    }

    private var heading: some View {
        Text(title)
            .lfText(.h3)
            .fixedSize(horizontal: false, vertical: true)
    }
}

/// A card's heading (`h3`).
struct AccountCardTitle: View {
    let text: String
    var color: Color?

    init(_ text: String, color: Color? = nil) {
        self.text = text
        self.color = color
    }

    var body: some View {
        Text(text)
            .lfText(.h3, color: color)
            .fixedSize(horizontal: false, vertical: true)
    }
}

/// Running text inside a card or under a heading (`small`: 14, muted). Links in it are goInk.
struct AccountSubText: View {
    let text: Text
    init(_ text: String) { self.text = Text(text) }
    init(_ text: Text) { self.text = text }

    var body: some View {
        text
            .lfText(.small)
            .tint(LF.Palette.goInk)
            .fixedSize(horizontal: false, vertical: true)
    }
}

/// 1.0's slug line at the top of a sheet. Pit Lane has no slugs: it draws a plain label until
/// its last caller converts (spec 5.9, 6.2), then cleanup deletes it.
@available(*, deprecated, message: "Pit Lane: no slug lines; see .claude-scratch/app-redesign/spec.md 5.9")
struct AccountSheetSlug: View {
    let text: String
    init(_ text: String) { self.text = text }

    var body: some View {
        LabelText(text)
            .fixedSize(horizontal: false, vertical: true)
    }
}

/// A status in a well (the site's `.well`): an optional title, one plain sentence, and a lit
/// LED when it reports something that went right (saved, sent, confirmed). Not an error; an
/// error is `AccountErrorNotice`.
///
///     AccountNote("Your public profile and presence are up to date.", title: "Saved", lit: true)
struct AccountNote: View {
    let title: String?
    let text: Text
    var lit: Bool

    init(_ text: String, title: String? = nil, lit: Bool = false) {
        self.init(text: Text(text), title: title, lit: lit)
    }

    init(text: Text, title: String? = nil, lit: Bool = false) {
        self.title = title
        self.text = text
        self.lit = lit
    }

    var body: some View {
        PitWell(led: lit ? .on : nil) {
            if let title {
                Text(title)
                    .font(LF.Fonts.body(15, weight: .semibold, relativeTo: .subheadline))
                    .foregroundStyle(LF.Palette.ink)
                    .fixedSize(horizontal: false, vertical: true)
            }
            text
                .tint(LF.Palette.goInk)
                .fixedSize(horizontal: false, vertical: true)
        }
        .accessibilityElement(children: .combine)
    }
}

/// A form's own error (sign in, sign up, reset, a save that failed): the site's `stopSoft` box
/// with a stop LED and the message. Announced to VoiceOver when it appears, like `FieldError`.
struct AccountErrorNotice: View {
    let message: String

    init(_ message: String) {
        self.message = message
    }

    var body: some View {
        PitNotice(kind: .error, title: message)
            .accessibilityElement(children: .combine)
            .accessibilityLabel("Error: \(message)")
            .onAppear {
                AccessibilityNotification.Announcement(message).post()
            }
    }
}

// MARK: - Fields

/// What a field holds, which sets its keyboard, AutoFill and capitalisation.
enum AccountFieldKind: Hashable {
    case text
    /// A person's own name (private).
    case name
    /// An email that is also the sign-in identifier (AutoFill saves it with the password).
    case email
    /// "Email or username" on the sign-in screen.
    case identifier
    /// The public handle (`nickname`, so AutoFill doesn't drop the login email in here).
    case username
    case teamNumber
    case url
    case password(new: Bool)
    /// Typed confirmations like DELETE.
    case confirmation

    var isPassword: Bool {
        if case .password = self { return true }
        return false
    }
}

#if os(iOS)
private typealias AccountContentType = UITextContentType
#else
private typealias AccountContentType = NSTextContentType
#endif

private struct AccountFieldTraits: ViewModifier {
    let kind: AccountFieldKind

    private var contentType: AccountContentType? {
        switch kind {
        case .name: .name
        case .email, .identifier: .username
        case .username: .nickname
        case .url: .URL
        case .password(let new): new ? .newPassword : .password
        case .text, .teamNumber, .confirmation: nil
        }
    }

    func body(content: Content) -> some View {
        content
            .textContentType(contentType)
            .autocorrectionDisabled(kind != .text)
            #if os(iOS)
            .keyboardType(keyboard)
            .textInputAutocapitalization(capitalization)
            #endif
    }

    #if os(iOS)
    private var keyboard: UIKeyboardType {
        switch kind {
        case .email: .emailAddress
        case .identifier, .username: .asciiCapable
        case .teamNumber: .numberPad
        case .url: .URL
        default: .default
        }
    }

    private var capitalization: TextInputAutocapitalization {
        switch kind {
        case .name: .words
        case .text: .sentences
        case .confirmation: .characters
        default: .never
        }
    }
    #endif
}

/// One field (the site's `.field`): the label above the control, the input, then the hint or
/// the error under it, and a "12 of 20" counter at the trailing end when there's a limit.
/// Passwords get a show and hide button at the trailing end of the box, a real 44pt button
/// with its own focus stop that sits over the box's tap bands, never under them.
struct AccountField<Focus: Hashable>: View {
    let label: String
    @Binding var text: String
    let kind: AccountFieldKind
    let focus: FocusState<Focus?>.Binding
    let field: Focus
    var prompt: String?
    var hint: String?
    var error: String?
    var submitLabel: SubmitLabel
    /// A multi-line field that grows between these line counts (the bio).
    var lines: ClosedRange<Int>?
    /// Characters allowed; also prints "n of max" under the field.
    var maxLength: Int?
    var onSubmit: () -> Void

    @State private var revealed = false
    @Environment(AccountScroller.self) private var scroller: AccountScroller?
    /// `pitField`'s padding above and below the text (the same scaled 11pt).
    @ScaledMetric(relativeTo: .callout) private var boxPadding: CGFloat = 11

    init(
        _ label: String, text: Binding<String>, kind: AccountFieldKind = .text,
        focus: FocusState<Focus?>.Binding, field: Focus,
        prompt: String? = nil, hint: String? = nil, error: String? = nil,
        submitLabel: SubmitLabel = .next, lines: ClosedRange<Int>? = nil, maxLength: Int? = nil,
        onSubmit: @escaping () -> Void = {}
    ) {
        self.label = label
        self._text = text
        self.kind = kind
        self.focus = focus
        self.field = field
        self.prompt = prompt
        self.hint = hint
        self.error = error
        self.submitLabel = submitLabel
        self.lines = lines
        self.maxLength = maxLength
        self.onSubmit = onSubmit
    }

    private var isFocused: Bool { focus.wrappedValue == field }

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            FieldLabel(label)
                .fixedSize(horizontal: false, vertical: true)
                .accessibilityHidden(true)
            input
                .modifier(AccountFieldTraits(kind: kind))
                .focused(focus, equals: field)
                // Room at the trailing end for the show and hide button.
                .padding(.trailing, kind.isPassword ? 32 : 0)
                .pitField(focused: isFocused, invalid: error != nil)
                .submitLabel(submitLabel)
                .onSubmit(onSubmit)
                .accessibilityLabel(label)
                .accessibilityHint(error == nil ? (hint ?? "") : "")
                .overlay { paddingTargets }
                .overlay(alignment: .trailing) { revealButton }
            if error != nil || hint != nil || maxLength != nil {
                HStack(alignment: .firstTextBaseline, spacing: 8) {
                    if let error {
                        FieldError(error)
                    } else if let hint {
                        FieldHint(hint)
                            .accessibilityHidden(true)
                    }
                    if let maxLength {
                        Spacer(minLength: 8)
                        Text("\(text.count) of \(maxLength)")
                            .lfText(.label)
                            .monospacedDigit()
                            .fixedSize()
                            .accessibilityLabel("\(text.count) of \(maxLength) characters")
                    }
                }
            }
        }
        .id(AnyHashable(field))
        #if os(iOS)
        .onChange(of: isFocused) { _, focused in
            // Label, field and hint in sight above the keyboard (the number pad included).
            // Centred, so the keyboard bar floating over the content never sits on the hint.
            if focused { scroller?.reveal(AnyHashable(field), anchor: .center, afterKeyboard: true) }
        }
        .onChange(of: error) { _, new in
            // An error on the field already being typed in (Save from the keyboard bar).
            if new != nil, isFocused { scroller?.reveal(AnyHashable(field), anchor: .center) }
        }
        #endif
        .onChange(of: text) { _, new in
            if let maxLength, new.count > maxLength {
                text = String(new.prefix(maxLength))
            } else if kind == .teamNumber {
                let digits = String(new.filter(\.isASCII).filter(\.isNumber).prefix(5))
                if digits != new { text = digits }
            } else if kind == .username {
                let cleaned = AccountStore.normalizeUsername(new)
                if cleaned != new { text = cleaned }
            }
        }
    }

    /// Show or hide the password: a 44pt icon button inside the box's trailing end.
    @ViewBuilder
    private var revealButton: some View {
        if kind.isPassword {
            Button {
                revealed.toggle()
                // The secure and plain fields are different views; keep the caret.
                if isFocused {
                    Task { @MainActor in focus.wrappedValue = field }
                }
            } label: {
                Image(systemName: revealed ? "eye.slash" : "eye")
            }
            .buttonStyle(.iconGhost)
            .padding(.trailing, 2)
            .accessibilityLabel(revealed ? "Hide password" : "Show password")
        }
    }

    /// The box's padding is drawn around the text view, not part of it, so a tap there had
    /// no direct target and iOS gave it to the nearest button. These bands make the padding
    /// focus the field. The text view in the middle keeps its own touches (caret, selection),
    /// and the show and hide button sits above them.
    private var paddingTargets: some View {
        VStack(spacing: 0) {
            band
            Spacer(minLength: 0)
            band
        }
    }

    private var band: some View {
        Color.clear
            .frame(height: boxPadding)
            .contentShape(Rectangle())
            .onTapGesture { focus.wrappedValue = field }
            // VoiceOver already has the field itself.
            .accessibilityHidden(true)
    }

    @ViewBuilder
    private var input: some View {
        // The label sits above the field, so with no prompt the field stays empty rather
        // than repeating its own label as a placeholder.
        let promptText = Text(prompt ?? "").foregroundStyle(LF.Palette.muted)
        if kind.isPassword && !revealed {
            SecureField(label, text: $text, prompt: promptText)
        } else if let lines {
            TextField(label, text: $text, prompt: promptText, axis: .vertical)
                .lineLimit(lines)
        } else {
            TextField(label, text: $text, prompt: promptText)
        }
    }
}

/// A read-only value drawn as a disabled field (the sign-in email in Settings). One line,
/// cut in the middle, at the standard sizes; at the accessibility sizes it wraps, so the
/// whole address can still be read.
struct AccountReadOnlyField: View {
    let label: String
    let value: String
    var hint: String?

    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            FieldLabel(label)
            Text(value)
                .lineLimit(typeSize.isAccessibilitySize ? nil : 1)
                .truncationMode(.middle)
                .fixedSize(horizontal: false, vertical: true)
                .textSelection(.enabled)
                .frame(maxWidth: .infinity, alignment: .leading)
                .pitField()
                .disabled(true)
            if let hint { FieldHint(hint) }
        }
        .accessibilityElement(children: .combine)
    }
}

// MARK: - Buttons

/// A link inside running text (the site's `.link`): goInk, Funnel Sans 500, a 1pt underline
/// in goInk at 32% (full while pressed), sized for a finger without changing the line it
/// sits on. On a night band it's `go`.
///
/// The extra height of the 44pt target goes both ways by default. Beside a text field it
/// grows away from it instead, so a tap on the field's edge always lands in the field:
/// `.up` for a button just above a field, `.down` for one just under it.
struct AccountTextButtonStyle: ButtonStyle {
    enum Reach: Sendable {
        /// 12pt above and below the label.
        case both
        /// The target ends at the label's bottom edge and grows up to 44pt.
        case up
        /// The target starts at the label's top edge and grows down to 44pt.
        case down
    }

    var size: CGFloat = 15
    var reach: Reach = .both

    init(size: CGFloat = 15, reach: Reach = .both) {
        self.size = size
        self.reach = reach
    }

    func makeBody(configuration: Configuration) -> some View {
        AccountTextButton(configuration: configuration, size: size, reach: reach)
    }
}

private struct AccountTextButton: View {
    let configuration: ButtonStyleConfiguration
    let size: CGFloat
    let reach: AccountTextButtonStyle.Reach
    @Environment(\.isEnabled) private var isEnabled
    @Environment(\.pitOnNight) private var onNight
    /// The label's own height, so a one-way target is 44pt at every text size. The padding
    /// below takes back exactly what it adds, so this never changes the label's layout.
    @State private var labelHeight: CGFloat = 0

    private var grow: (top: CGFloat, bottom: CGFloat) {
        let rest = max(0, LF.Metrics.tap - labelHeight)
        return switch reach {
        case .both: (12, 12)
        case .up: (rest, 0)
        case .down: (0, rest)
        }
    }

    var body: some View {
        let grow = grow
        let link = LF.Palette.roles(onNight: onNight).goInk
        configuration.label
            .font(LF.Fonts.body(size, weight: .medium, relativeTo: size < 15 ? .subheadline : .callout))
            .foregroundStyle(isEnabled ? link : LF.Palette.roles(onNight: onNight).muted)
            .underline(true, color: link.opacity(configuration.isPressed ? 1 : 0.32))
            .opacity(configuration.isPressed ? 0.7 : 1)
            .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { labelHeight = $0 }
            // A 44pt target that doesn't push the label row apart.
            .padding(.top, grow.top)
            .padding(.bottom, grow.bottom)
            .padding(.horizontal, 6)
            .contentShape(Rectangle())
            .padding(.top, -grow.top)
            .padding(.bottom, -grow.bottom)
            .padding(.horizontal, -6)
            #if os(macOS)
            .pointerStyle(.link)
            #endif
    }
}

// MARK: - Keyboard bar

extension View {
    /// The bar above the iPhone and iPad keyboard for a form: previous and next field, an
    /// optional action (Save) so it stays reachable while the keyboard covers the form's own
    /// button, and Done. The number pad has no return key, so without this it traps focus.
    /// Only shows while one of `order` is focused. Nothing on the Mac.
    func accountKeyboardBar<Focus: Hashable>(
        _ focus: FocusState<Focus?>.Binding,
        order: [Focus],
        action: String? = nil,
        actionEnabled: Bool = true,
        perform: @escaping () -> Void = {}
    ) -> some View {
        modifier(AccountKeyboardBar(focus: focus, order: order, action: action, actionEnabled: actionEnabled, perform: perform))
    }
}

private struct AccountKeyboardBar<Focus: Hashable>: ViewModifier {
    let focus: FocusState<Focus?>.Binding
    let order: [Focus]
    let action: String?
    let actionEnabled: Bool
    let perform: () -> Void

    func body(content: Content) -> some View {
        #if os(iOS)
        content.toolbar {
            if let current = focus.wrappedValue, let index = order.firstIndex(of: current) {
                ToolbarItemGroup(placement: .keyboard) {
                    Button {
                        focus.wrappedValue = order[index - 1]
                    } label: {
                        Label("Previous field", systemImage: "chevron.up")
                    }
                    .disabled(index == 0)
                    Button {
                        focus.wrappedValue = order[index + 1]
                    } label: {
                        Label("Next field", systemImage: "chevron.down")
                    }
                    .disabled(index >= order.count - 1)
                    Spacer()
                    if let action {
                        Button(action, action: perform)
                            .disabled(!actionEnabled)
                    }
                    Button("Done") { focus.wrappedValue = nil }
                        .fontWeight(.semibold)
                }
            }
        }
        #else
        content
        #endif
    }
}

// MARK: - Settings link

/// A link to Settings. On iPhone and iPad it pushes the Settings screen onto the current
/// stack; on the Mac it opens the Settings window (⌘,), so there's only ever one Settings.
struct AccountSettingsLink<Label: View>: View {
    @ViewBuilder var label: Label

    init(@ViewBuilder label: () -> Label) {
        self.label = label()
    }

    var body: some View {
        #if os(macOS)
        SettingsLink { label }
        #else
        NavigationLink(value: AppRoute.settings) { label }
        #endif
    }
}

extension AccountSettingsLink where Label == Text {
    init(_ title: String) {
        self.init { Text(title) }
    }
}

// MARK: - Definition lists

/// A ruled list of terms (the site's `dl`): each term in Funnel Sans 500 over its sentence in
/// `small`, a 1pt rule above every row.
struct AccountDefinitionList: View {
    let items: [(term: String, text: String)]

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            ForEach(items.indices, id: \.self) { index in
                let item = items[index]
                VStack(alignment: .leading, spacing: 0) {
                    Rule()
                    VStack(alignment: .leading, spacing: 4) {
                        Text(item.term)
                            .font(LF.Fonts.body(15, weight: .medium, relativeTo: .subheadline))
                            .foregroundStyle(LF.Palette.ink)
                            .fixedSize(horizontal: false, vertical: true)
                        Text(item.text)
                            .lfText(.small)
                            .fixedSize(horizontal: false, vertical: true)
                            .frame(maxWidth: 520, alignment: .leading)
                    }
                    .padding(.vertical, 14)
                }
                .accessibilityElement(children: .combine)
            }
        }
    }
}

/// What an account keeps, in the site's words (`SignInAside`).
enum AccountPitch {
    static let keeps: [(term: String, text: String)] = [
        ("Progress", "Every lesson you have passed, counted per department, so you always know which one you are mid-way through."),
        ("Certificates", "Clear a department's quizzes and it prints you a certificate with your name on it."),
        ("Team", "Your team page fills in as your teammates sign up, and the leaderboard starts counting."),
    ]
}

/// `AccountPitch.keeps` as three lines, each with the site's CheckCircle in goInk.
struct AccountPitchList: View {
    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            ForEach(AccountPitch.keeps, id: \.term) { item in
                HStack(alignment: .firstTextBaseline, spacing: 12) {
                    Image(systemName: PitIcon.checkCircle.systemName)
                        .font(.system(size: 17, weight: .medium))
                        .foregroundStyle(LF.Palette.goInk)
                        .accessibilityHidden(true)
                    VStack(alignment: .leading, spacing: 2) {
                        Text(item.term)
                            .font(LF.Fonts.body(15, weight: .medium, relativeTo: .subheadline))
                            .foregroundStyle(LF.Palette.ink)
                        Text(item.text)
                            .lfText(.small)
                            .fixedSize(horizontal: false, vertical: true)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
                .accessibilityElement(children: .combine)
            }
        }
    }
}

// MARK: - Grids

/// `count` equal flexible columns, top-aligned.
func accountColumns(_ count: Int, spacing: CGFloat) -> [GridItem] {
    Array(repeating: GridItem(.flexible(), spacing: spacing, alignment: .top), count: max(1, count))
}

// MARK: - Errors

extension Error {
    /// The data layer's own sentence for this failure.
    var accountMessage: String { APIError.from(self).message }
}

extension String {
    var accountTrimmed: String { trimmingCharacters(in: .whitespacesAndNewlines) }
}

/// Posts a VoiceOver announcement (saved, switched on, sent).
@MainActor
func accountAnnounce(_ message: String) {
    AccessibilityNotification.Announcement(message).post()
}
