import SwiftUI
import CoreImage
import CoreImage.CIFilterBuiltins
#if canImport(UIKit)
import UIKit
#elseif canImport(AppKit)
import AppKit
#endif

// Pieces the five community screens share: the page frame, running text, tables,
// people, invite controls and the states a remote value can be in.

// MARK: - Page frame

/// How wide the page is, so a screen can choose between its phone and wide layouts.
struct CommunityLayout: Equatable, Sendable {
    var width: CGFloat
    /// One of the accessibility text sizes. A side column (the standings frame, a profile's
    /// record) holds a word or two a line there, so heroes stay in one column however wide
    /// the window is.
    var isLargeText = false
    /// The page's own margins (`GeometryProxy.lfPageMargins`): asymmetric beside iPhone Duo's
    /// vertical bar. Nil uses the site's gutter on both sides.
    var pageMargins: LF.PageMargins?
    /// The two pages of an open iPhone Duo's inner screen, measured from the column's leading
    /// edge (`communityColumn`): the leading page, the fold's band, the trailing page. Nil on
    /// every other screen. Screens lay out as two pages whenever it's set, at every text
    /// size: each page is about a phone wide, which every community screen already fits.
    var pages: FoldColumns?

    /// Heroes split into two columns.
    var isWide: Bool { width >= 760 && !isLargeText }
    /// Tables show their secondary columns (level, members, xp); the podium stands in a row.
    var isRegular: Bool { width >= 540 }
    /// Tables show every column (lessons on the leaderboard).
    var isFull: Bool { width >= 700 }
    var gutter: CGFloat { LF.Metrics.gutter(for: width) }
    /// The leading and trailing margins around the column.
    var margins: LF.PageMargins { pageMargins ?? LF.PageMargins(leading: gutter, trailing: gutter) }
    /// The column's width (inside the margins, under the site's 1280pt wrap).
    var columnWidth: CGFloat { max(0, min(width, LF.Metrics.maxContentWidth) - margins.total) }
    /// The width type and spacing are chosen by: one page of a spread (each is about a phone
    /// wide), or the column.
    var typeColumn: CGFloat { pages.map { min($0.leading, $0.trailing) } ?? columnWidth }
    /// Spacing for this column (`LF.Metrics`, compact or regular).
    var metrics: LF.Metrics.Sized { LF.Metrics.sized(regular: typeColumn >= LF.Metrics.regularColumn) }
    /// Between the page's sections.
    var sectionGap: CGFloat { metrics.sectionGap }

    /// Two pages, one each side of the fold.
    var isSpread: Bool { pages != nil }

    /// The layout for something that sits on one page of a spread, `width` wide: it chooses
    /// its narrow arrangements, as on a phone, and has no fold of its own.
    func page(_ width: CGFloat) -> CommunityLayout {
        CommunityLayout(width: width, isLargeText: isLargeText, pageMargins: LF.PageMargins(leading: 0, trailing: 0))
    }

    /// The layout for the leading page, or this one when there's no fold.
    var leadingPage: CommunityLayout { pages.map { page($0.leading) } ?? self }
    /// The layout for the trailing page, or this one when there's no fold.
    var trailingPage: CommunityLayout { pages.map { page($0.trailing) } ?? self }

    /// Reads the page's width, margins and fold.
    init(width: CGFloat, isLargeText: Bool = false, pageMargins: LF.PageMargins? = nil, pages: FoldColumns? = nil) {
        self.width = width
        self.isLargeText = isLargeText
        self.pageMargins = pageMargins
        self.pages = pages
    }

    init(_ proxy: GeometryProxy, fold: FoldInfo, isLargeText: Bool) {
        let margins = proxy.lfPageMargins
        let width = proxy.size.width
        var pages: FoldColumns?
        // A column under the 1280pt wrap starts at the leading margin, so the fold's pages
        // can be measured from there (an iPhone Duo is 867pt wide; nothing wider folds).
        if width <= LF.Metrics.maxContentWidth {
            pages = fold.columns(from: margins.leading, to: width - margins.trailing)
        }
        self.init(width: width, isLargeText: isLargeText, pageMargins: margins, pages: pages)
    }
}

/// The scrolling page every community screen sits on: the plain ground, a content column
/// capped like the site's wrap, pull to refresh on iPhone and iPad. Type and spacing take
/// their regular sizes when the column (or, on an open iPhone Duo, each page) is 640pt or
/// wider.
struct CommunityPage<Content: View>: View {
    var refresh: (@MainActor () async -> Void)?
    /// Which screen this is, so its scroll position comes back when the Mac builds the tab
    /// again (`remembersScroll`). Nil keeps nothing.
    var place: ScreenPlace?
    /// The page ends on a night band, which runs to the bottom with no ground under it.
    var endsOnBand: Bool
    @ViewBuilder var content: (CommunityLayout, ScrollViewProxy) -> Content
    @Environment(\.dynamicTypeSize) private var typeSize

    init(refresh: (@MainActor () async -> Void)? = nil,
         place: ScreenPlace? = nil,
         endsOnBand: Bool = false,
         @ViewBuilder content: @escaping (CommunityLayout, ScrollViewProxy) -> Content) {
        self.refresh = refresh
        self.place = place
        self.endsOnBand = endsOnBand
        self.content = content
    }

    var body: some View {
        // The width and the fold are read in the same layout pass, so a wide window never
        // flashes the phone layout.
        FoldReader { geometry, fold in
            let layout = CommunityLayout(geometry, fold: fold, isLargeText: typeSize.isAccessibilitySize)
            ScrollViewReader { proxy in
                ScrollView {
                    VStack(alignment: .leading, spacing: 0) {
                        content(layout, proxy)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.top, 8)
                    .padding(.bottom, endsOnBand ? 0 : layout.metrics.pageBottom)
                }
                .remembersScroll(place)
                .refreshable { await refresh?() }
                .groundBackground()
            }
            .pitWidth(layout.typeColumn)
        }
        // Nothing on a community page takes typing, so the keyboard never insets it. On iPad
        // a keyboard inset once outlived its sheet (sign-in) and left a 324pt blank band
        // under the last card of every tab; this keeps these pages out of it.
        #if os(iOS)
        .ignoresSafeArea(.keyboard, edges: .bottom)
        #endif
        .closesShareSheetsOnNavigation()
    }
}

extension View {
    /// One column of page content: capped at the site's 1280pt wrap (or narrower), centred,
    /// inside the page's margins (the site's fluid gutter, or the system's margin beside
    /// iPhone Duo's vertical bar).
    func communityColumn(_ layout: CommunityLayout, maxWidth: CGFloat = LF.Metrics.maxContentWidth) -> some View {
        self
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.leading, layout.margins.leading)
            .padding(.trailing, layout.margins.trailing)
            .frame(maxWidth: maxWidth)
            .frame(maxWidth: .infinity)
    }

    /// Your own row in a table (the site's `isYou` row): a `sunk` fill at 55%. The row also
    /// carries a lit LED and a "You" chip, so it's findable without colour; never a side bar.
    func communityOwnRow(_ isYours: Bool) -> some View {
        background {
            if isYours {
                LF.Palette.sunk.opacity(0.55)
                    .accessibilityHidden(true)
            }
        }
    }

    /// A table row that isn't a link: the row style's height and padding, without the button,
    /// so it lines up with the linked rows around it.
    func communityStaticRow() -> some View {
        self
            .padding(.vertical, 10)
            .frame(maxWidth: .infinity, minHeight: LF.Metrics.rowMinHeight, alignment: .leading)
    }
}

// MARK: - Running text

/// The lead paragraph under a page title (`lead`): 18 or 20pt, muted.
struct CommunityLede: View {
    let text: String
    init(_ text: String) { self.text = text }

    var body: some View {
        Text(text)
            .lfText(.lead)
            .frame(maxWidth: 560, alignment: .leading)
            .fixedSize(horizontal: false, vertical: true)
    }
}

/// A muted paragraph inside a card or a section (the site's 15pt body at 1.55).
struct CommunitySub: View {
    let text: String
    var size: CGFloat
    init(_ text: String, size: CGFloat = 15) {
        self.text = text
        self.size = size
    }

    var body: some View {
        Text(text)
            .font(LF.Fonts.body(size, relativeTo: .callout))
            .lineHeight(.multiple(factor: 1.55))
            .foregroundStyle(LF.Palette.muted)
            .frame(maxWidth: 620, alignment: .leading)
            .fixedSize(horizontal: false, vertical: true)
    }
}

/// A section heading with a short line under it and an optional figure on the right
/// (wraps under on narrow widths). An h1 gets a lead; the rest a `small` line.
struct CommunitySectionHeader<Trailing: View>: View {
    let title: String
    var sub: String?
    var level: LF.TitleLevel
    @ViewBuilder var trailing: Trailing

    @Environment(\.pitMetrics) private var metrics

    init(_ title: String, sub: String? = nil, level: LF.TitleLevel = .h2, @ViewBuilder trailing: () -> Trailing = { EmptyView() }) {
        self.title = title
        self.sub = sub
        self.level = level
        self.trailing = trailing()
    }

    var body: some View {
        ViewThatFits(in: .horizontal) {
            HStack(alignment: .bottom, spacing: 24) {
                heading
                Spacer(minLength: 0)
                trailing
            }
            VStack(alignment: .leading, spacing: 14) {
                heading
                trailing
            }
        }
    }

    private var heading: some View {
        VStack(alignment: .leading, spacing: level == .h1 ? metrics.leadBelowH1 : 10) {
            Text(title)
                .lfTitle(level)
                .fixedSize(horizontal: false, vertical: true)
            if let sub {
                Text(sub)
                    .lfText(level == .h1 ? .lead : .small)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
        .frame(maxWidth: 640, alignment: .leading)
    }
}

// MARK: - Tables

/// When a table gives up its columns and prints each row as a short stack of lines: at the
/// accessibility sizes everywhere, and from xxxLarge on a phone-width column, where the fixed
/// figure columns would leave the name a few characters.
enum CommunityTableStyle {
    static func stacks(_ size: DynamicTypeSize, _ layout: CommunityLayout) -> Bool {
        size.isAccessibilitySize || (size >= .xxxLarge && !layout.isRegular)
    }

    /// The side padding of a boxed table's cells.
    static let inset: CGFloat = 20
}

/// A boxed table (`.card--flush` with `.table--boxed`): a surface card with no padding, its
/// caption printed over the head row. Rows inside take `CommunityTableStyle.inset` at the
/// sides and a `Rule()` between them; the box's own edge closes the last one.
struct CommunityTableBox<Content: View>: View {
    let caption: String
    @ViewBuilder var content: Content

    init(caption: String, @ViewBuilder content: () -> Content) {
        self.caption = caption
        self.content = content()
    }

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: LF.Radius.l, style: .continuous)
        VStack(alignment: .leading, spacing: 0) {
            LabelText(caption)
                .fixedSize(horizontal: false, vertical: true)
                .padding(.horizontal, CommunityTableStyle.inset)
                .padding(.top, 16)
                .padding(.bottom, 12)
                .accessibilityAddTraits(.isHeader)
            content
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(LF.Palette.surface)
        .clipShape(shape)
        .overlay { shape.strokeBorder(LF.Palette.line, lineWidth: 1).accessibilityHidden(true) }
    }
}

/// The head row of a table: `label` words in sentence case over a 1pt `lineStrong` rule.
struct CommunityTableHeader<Content: View>: View {
    @ViewBuilder var content: Content

    var body: some View {
        VStack(spacing: 0) {
            HStack(alignment: .lastTextBaseline, spacing: 12) { content }
                .lfText(.label)
                // A column heading is one word: it shrinks a little before it would break mid-word.
                .lineLimit(1)
                .minimumScaleFactor(0.7)
                .padding(.horizontal, CommunityTableStyle.inset)
                .padding(.bottom, 10)
            Rule(color: LF.Palette.lineStrong)
        }
        .accessibilityHidden(true)
    }
}

/// A right-aligned figure cell in a table: 15pt tabular, ink.
struct CommunityFigureCell: View {
    let text: String
    var width: CGFloat
    var bold: Bool
    @ScaledMetric(relativeTo: .subheadline) private var scale: CGFloat = 1

    init(_ text: String, width: CGFloat, bold: Bool = false) {
        self.text = text
        self.width = width
        self.bold = bold
    }

    var body: some View {
        Text(text)
            .font(LF.Fonts.body(15, weight: bold ? .medium : .regular, relativeTo: .subheadline).monospacedDigit())
            .foregroundStyle(LF.Palette.ink)
            .lineLimit(1)
            .minimumScaleFactor(0.8)
            .frame(width: width * scale, alignment: .trailing)
    }
}

/// The name in a table row, with the lit LED and the "You" chip on your own.
struct CommunityRowName: View {
    let name: String
    var isYou: Bool
    var chip: String = "You"

    var body: some View {
        HStack(spacing: 8) {
            if isYou { LED(true, size: .small) }
            Text(name)
                .font(LF.Fonts.body(16, weight: .medium, relativeTo: .callout))
                .foregroundStyle(LF.Palette.ink)
                .lineLimit(1)
            if isYou { PitChip(chip, tone: .ink) }
        }
    }
}

// MARK: - People

/// A person's avatar, with your own ringed in `goInk` (2pt, 2pt outside) so you can find
/// yourself in a stack.
struct CommunityAvatar: View {
    let name: String
    var imageURL: URL?
    var isYou: Bool = false
    var size: CGFloat = 36

    var body: some View {
        InitialsAvatar(name: name, seed: name, imageURL: imageURL, size: size)
            .overlay {
                if isYou {
                    Circle()
                        .strokeBorder(LF.Palette.goInk, lineWidth: 2)
                        .padding(-4)
                        .accessibilityHidden(true)
                }
            }
    }
}

/// Overlapping avatars, then "+3" when there are more than fit. A picture of a group:
/// hidden from VoiceOver, because the same people are listed by name nearby.
struct CommunityAvatarStack: View {
    struct Person: Hashable {
        let name: String
        var imageURL: URL?
        var isYou: Bool
    }

    let people: [Person]
    var total: Int
    var limit: Int
    var size: CGFloat

    init(_ people: [Person], total: Int? = nil, limit: Int = 6, size: CGFloat = 44) {
        self.people = people
        self.total = total ?? people.count
        self.limit = limit
        self.size = size
    }

    var body: some View {
        let shown = Array(people.prefix(limit))
        let overflow = max(0, total - shown.count)
        HStack(spacing: -size * 0.22) {
            ForEach(Array(shown.enumerated()), id: \.offset) { index, person in
                CommunityAvatar(name: person.name, imageURL: person.imageURL, isYou: person.isYou, size: size)
                    .overlay { separator }
                    .zIndex(Double(shown.count - index))
            }
            if overflow > 0 {
                Text(verbatim: "+\(overflow)")
                    .font(LF.Fonts.body(max(12, size * 0.3), weight: .semibold, relativeTo: .caption).monospacedDigit())
                    .foregroundStyle(LF.Palette.ink)
                    .frame(width: size, height: size)
                    .background(Circle().fill(LF.Palette.sunk))
                    .overlay(Circle().strokeBorder(LF.Palette.line, lineWidth: 1))
                    .overlay { separator }
            }
        }
        // The "+3" sits in the same fixed circle as the initials.
        .dynamicTypeSize(...DynamicTypeSize.xxxLarge)
        .padding(.horizontal, 4)
        .accessibilityHidden(true)
    }

    /// A 2pt surface ring around each circle, so the overlaps read as separate people.
    private var separator: some View {
        Circle().strokeBorder(LF.Palette.surface, lineWidth: 2).padding(-2)
    }
}

// MARK: - States

/// What to say when a fetch fails: the site's sentence, plus a way to try again. With a
/// saved copy on screen it's one quiet line; with nothing to show it's a notice.
struct CommunityLoadNote<Value: Sendable>: View {
    let state: CommunityLoad<Value>
    var retry: () -> Void

    var body: some View {
        if let error = state.error {
            if state.hasValue {
                ViewThatFits(in: .horizontal) {
                    HStack(alignment: .center, spacing: 12) {
                        staleText(error)
                        Spacer(minLength: 0)
                        retryButton
                    }
                    VStack(alignment: .leading, spacing: 8) {
                        staleText(error)
                        retryButton
                    }
                }
                .accessibilityElement(children: .contain)
            } else {
                notice(error)
                    .frame(maxWidth: 740, alignment: .leading)
            }
        }
    }

    private func staleText(_ error: APIError) -> some View {
        Text(staleLine(error))
            .lfText(.small)
            .fixedSize(horizontal: false, vertical: true)
    }

    private var retryButton: some View {
        Button("Try again", action: retry)
            .buttonStyle(.lineSmall)
    }

    @ViewBuilder
    private func notice(_ error: APIError) -> some View {
        if error == .network {
            PitNotice(kind: .offline, title: "You're offline", message: error.message) {
                Button("Try again", action: retry)
            }
        } else {
            PitNotice(kind: .error, title: "Couldn't load this", message: error.message) {
                Button("Try again", action: retry)
            }
        }
    }

    private func staleLine(_ error: APIError) -> String {
        let when = state.fetchedAt.map { CommunityFormat.updated($0) } ?? "saved earlier"
        switch error {
        case .network: return "Offline. Showing the copy \(when)."
        default: return "Couldn't refresh. Showing the copy \(when)."
        }
    }
}

/// A card that asks a guest to sign in, for screens that only make sense with an account.
/// Both actions open the You tab, where signing in and signing up live.
struct CommunitySignInCard: View {
    let title: String
    let message: String

    @Environment(AppModel.self) private var app

    var body: some View {
        PitCard {
            Text(title)
                .lfText(.h3)
                .fixedSize(horizontal: false, vertical: true)
            CommunitySub(message, size: 16)
                .padding(.top, 10)
            ViewThatFits(in: .horizontal) {
                HStack(spacing: 12) { buttons }
                VStack(alignment: .leading, spacing: 12) { buttons }
            }
            .padding(.top, 22)
        }
        .frame(maxWidth: 700, alignment: .leading)
    }

    @ViewBuilder
    private var buttons: some View {
        Button("Sign in") { app.selectedTab = .profile }
            .buttonStyle(.go)
        Button("Create a free account") { app.selectedTab = .profile }
            .buttonStyle(.line)
    }
}

// MARK: - Invite controls

/// The invite link written out in full in a sunk well, with a Copy button beside it. Shown
/// whole so it can be read off a screen and typed onto a whiteboard.
struct CommunityCopyLink: View {
    let url: URL
    var label: String = "Invite link"

    @Environment(\.dynamicTypeSize) private var typeSize
    @State private var copied = false
    @State private var resetTask: Task<Void, Never>?

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            FieldLabel(label)
            ViewThatFits(in: .horizontal) {
                HStack(spacing: 8) {
                    linkText
                    copyButton
                }
                .padding(6)
                .padding(.leading, 10)
                VStack(alignment: .leading, spacing: 8) {
                    linkText
                    copyButton
                }
                .padding(10)
            }
            .background(LF.Palette.sunk, in: RoundedRectangle(cornerRadius: LF.Radius.m, style: .continuous))
        }
        .sensoryFeedback(.success, trigger: copied) { _, new in new }
        // "Copied" is about this link; a reused view showing another one starts fresh.
        .onChange(of: url) {
            resetTask?.cancel()
            copied = false
        }
    }

    private var linkText: some View {
        Text(CommunityInviteLink.display(url))
            .font(LF.Fonts.code())
            .foregroundStyle(LF.Palette.ink)
            .textSelection(.enabled)
            // Two lines, cut in the middle, at the standard sizes; the whole link at the
            // accessibility sizes, where two lines hold only a few characters.
            .lineLimit(typeSize.isAccessibilitySize ? nil : 2)
            .truncationMode(.middle)
            .fixedSize(horizontal: false, vertical: true)
            .frame(maxWidth: .infinity, minHeight: LF.Metrics.tap, alignment: .leading)
            .accessibilityLabel("\(label): \(CommunityInviteLink.display(url))")
    }

    private var copyButton: some View {
        Button {
            copy()
        } label: {
            Text(copied ? "Copied" : "Copy")
                .frame(minWidth: 56)
        }
        .buttonStyle(.lineSmall)
        .accessibilityLabel(copied ? "Copied" : "Copy \(label.lowercased())")
    }

    private func copy() {
        #if canImport(UIKit)
        UIPasteboard.general.url = url
        #elseif canImport(AppKit)
        NSPasteboard.general.clearContents()
        NSPasteboard.general.setString(url.absoluteString, forType: .string)
        #endif
        copied = true
        AccessibilityNotification.Announcement("Link copied").post()
        resetTask?.cancel()
        resetTask = Task {
            try? await Task.sleep(for: .seconds(2))
            if !Task.isCancelled { copied = false }
        }
    }
}

/// A QR code for the invite link, black on a pure white plate in every appearance (the plate
/// is the scanner's quiet zone, not decoration): 1pt line, radius 14, padding 12.
struct CommunityQRCode: View {
    let url: URL
    var size: CGFloat = 168

    @State private var image: CGImage?

    var body: some View {
        VStack(spacing: 12) {
            ZStack {
                Color.white
                if let image {
                    Image(decorative: image, scale: 1)
                        .interpolation(.none)
                        .resizable()
                        .scaledToFit()
                }
            }
            .frame(width: size, height: size)
            .padding(12)
            .background(Color.white, in: RoundedRectangle(cornerRadius: LF.Radius.m, style: .continuous))
            .overlay {
                RoundedRectangle(cornerRadius: LF.Radius.m, style: .continuous)
                    .strokeBorder(LF.Palette.line, lineWidth: 1)
            }
            Text("The same link as a code. Put it on the projector at a meeting.")
                .lfText(.small)
                .multilineTextAlignment(.center)
                .frame(maxWidth: size + 24)
                .fixedSize(horizontal: false, vertical: true)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("QR code for \(CommunityInviteLink.display(url))")
        .accessibilityAddTraits(.isImage)
        .task(id: url) { image = Self.render(url.absoluteString) }
    }

    nonisolated static func render(_ text: String) -> CGImage? {
        let filter = CIFilter.qrCodeGenerator()
        filter.message = Data(text.utf8)
        filter.correctionLevel = "M"
        guard let output = filter.outputImage else { return nil }
        let scaled = output.transformed(by: CGAffineTransform(scaleX: 12, y: 12))
        return CIContext(options: [.useSoftwareRenderer: false]).createCGImage(scaled, from: scaled.extent)
    }
}

// MARK: - Shared helpers

extension View {
    /// The inline toolbar title used on every pushed community screen: the h1 lives in content.
    func communityNavigationTitle(_ title: String) -> some View {
        self
            .navigationTitle(title)
            #if os(iOS)
            .toolbarTitleDisplayMode(.inline)
            #endif
    }

    /// On the Mac (no pull to refresh there): a refresh toolbar button, and View > Refresh
    /// (Command-R, which belongs to the menu) reloads this screen too while it's on screen.
    /// Nothing extra on iPhone and iPad, where the page pulls to refresh.
    func communityRefreshButton(isLoading: Bool, action: @escaping () -> Void) -> some View {
        modifier(CommunityRefreshControl(isLoading: isLoading, action: action))
    }
}

private struct CommunityRefreshControl: ViewModifier {
    let isLoading: Bool
    let action: () -> Void

    #if os(macOS)
    @Environment(AppModel.self) private var app
    @State private var isOnScreen = false
    #endif

    func body(content: Content) -> some View {
        #if os(macOS)
        content
            .toolbar {
                ToolbarItem(placement: .primaryAction) {
                    Button(action: action) {
                        Label("Refresh", systemImage: "arrow.clockwise")
                    }
                    .disabled(isLoading || !app.connectivity.isOnline)
                    .help("Refresh (Command-R)")
                }
            }
            .onAppear { isOnScreen = true }
            .onDisappear { isOnScreen = false }
            .onChange(of: app.isRefreshingAll) { _, refreshing in
                if refreshing, isOnScreen, !isLoading { action() }
            }
        #else
        content
        #endif
    }
}

/// Words the community screens share.
enum CommunityCopy {
    /// How to ask for a fresh copy on this device.
    static var refreshHint: String {
        #if os(macOS)
        "Press Command-R"
        #else
        "Pull to refresh"
        #endif
    }

    /// The same, mid-sentence ("Connect, then press Command-R.").
    static var refreshHintInSentence: String {
        #if os(macOS)
        "press Command-R"
        #else
        "pull to refresh"
        #endif
    }
}
