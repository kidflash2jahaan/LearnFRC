import SwiftUI

/// Renders a lesson or article body as the site's `.prose`.
///
///     LessonMarkdownView(markdown: body.content, glossary: reference.glossary) { route in
///         path.append(route)
///     }
///
/// - Headings, paragraphs, nested lists, block quotes, callouts (a quote that opens
///   with bold text), syntax-highlighted code, GFM tables and rules, like `.prose`.
/// - Links to learnfrc.com guides, articles, the glossary and paths call `onOpen`
///   with the matching `AppRoute`; anything else opens in the browser.
/// - The first mention of up to four glossary terms becomes a quiet dotted link
///   that opens a definition card (a popover on iPad and Mac, a sheet on iPhone),
///   following the website's auto-link rules exactly. The card closes as soon as the
///   window navigates anywhere (`closesOnNavigation`), and its "Open in the glossary"
///   goes through `onOpen`, which should push onto the screen's own tab.
/// - Text is selectable and every size follows Dynamic Type. The text is 17pt in a
///   compact column and 18pt in a regular one (`\.pitRegular`, set by the page's
///   `.pitWidth(_:)`).
///
/// It is not a scroll view: put it inside the screen's `ScrollView`. Each heading
/// carries its anchor as its `.id`, so `ScrollViewProxy.scrollTo(heading.id)` works
/// with `LessonMarkdownView.headings(in:)`. The view caps itself at the prose
/// measure (`LF.Metrics.measure`, 640pt); align it with the parent's stack.
struct LessonMarkdownView: View {
    let markdown: String
    let glossary: [GlossaryTerm]
    let onOpen: (AppRoute) -> Void

    private let entries: [GlossaryLinkEntry]
    private let termsBySlug: [String: GlossaryTerm]

    @State private var presentedTerm: String?
    @Environment(CatalogStore.self) private var catalog: CatalogStore?
    @Environment(\.pitRegular) private var regular

    init(markdown: String, glossary: [GlossaryTerm] = [], onOpen: @escaping (AppRoute) -> Void = { _ in }) {
        self.markdown = markdown
        self.glossary = glossary
        self.onOpen = onOpen
        self.entries = glossary.map(GlossaryLinkEntry.init)
        self.termsBySlug = Dictionary(glossary.map { ($0.slug, $0) }, uniquingKeysWith: { first, _ in first })
    }

    private var proseSize: MarkdownProseSize { MarkdownProseSize(regular: regular) }

    /// A cache lookup: the document was parsed once, the first time it was shown
    /// at this column size (or ahead of time by `prepare`).
    private var document: MarkdownDocument {
        MarkdownDocumentCache.shared.document(for: markdown, glossary: entries, size: proseSize)
    }

    var body: some View {
        ScrollViewReader { proxy in
            MarkdownBlocksView(blocks: document.blocks, context: context, nesting: .root)
                .frame(maxWidth: LF.Metrics.measure, alignment: .leading)
                .textSelection(.enabled)
                .environment(\.openURL, OpenURLAction { url in
                    handle(url, proxy: proxy)
                })
        }
        // A link, a search request or a tab switch takes the window somewhere else: the
        // glossary card goes with the page it belongs to, rather than floating over another
        // screen where "Open in the glossary" would push onto the wrong tab.
        .closesOnNavigation($presentedTerm)
    }

    private var context: MarkdownRenderContext {
        MarkdownRenderContext(
            terms: termsBySlug,
            presentedTerm: $presentedTerm,
            open: onOpen,
            surface: .ground,
            proseSize: proseSize
        )
    }

    // MARK: Links

    private func handle(_ url: URL, proxy: ScrollViewProxy) -> OpenURLAction.Result {
        switch MarkdownLinks.target(for: url) {
        case .glossaryCard(let slug):
            if termsBySlug[slug] != nil {
                presentedTerm = slug
            } else {
                onOpen(.glossaryTerm(slug))
            }
            return .handled

        case .anchor(let id):
            LF.Motion.perform(LF.Motion.accordion) {
                proxy.scrollTo(id, anchor: .top)
            }
            return .handled

        case .site(let path, _, let siteURL):
            if let route = catalog?.route(for: siteURL) ?? Self.routeWithoutCatalog(path) {
                onOpen(route)
                return .handled
            }
            return .systemAction(siteURL, prefersInApp: true)

        case .external(let external):
            let isWeb = ["http", "https"].contains(external.scheme?.lowercased() ?? "")
            return isWeb ? .systemAction(external, prefersInApp: true) : .systemAction(external)
        }
    }

    /// Routes that need no catalog lookup (previews, or before the catalog loads).
    nonisolated static func routeWithoutCatalog(_ path: [String]) -> AppRoute? {
        guard let first = path.first?.lowercased() else { return nil }
        let second = path.count > 1 ? path[1] : nil
        switch first {
        case "blog": return second.map(AppRoute.article)
        case "glossary": return second.map(AppRoute.glossaryTerm)
        case "paths": return second.map(AppRoute.path)
        case "u": return second.map(AppRoute.profile)
        case "leaderboard": return .leaderboard
        case "videos": return .videos
        case "achievements": return .achievements
        case "bookmarks": return .bookmarks
        case "tools": return second.map { $0.isEmpty ? .tools : .tool($0) } ?? .tools
        case "resources": return .resources
        case "settings": return .settings
        case "teams", "team": return .team
        default: return nil
        }
    }
}

extension LessonMarkdownView {
    /// The ## and ### headings with the website's anchor ids, for an "on this page" list.
    nonisolated static func headings(in markdown: String) -> [LessonMarkdownHeading] {
        MarkdownParser.headings(in: markdown)
    }

    /// The body as plain text (Markdown removed), for read-aloud and search.
    /// Safe to call off the main thread.
    nonisolated static func plainText(of markdown: String, glossary: [GlossaryTerm] = []) -> String {
        MarkdownDocumentCache.shared.document(for: markdown, glossary: glossary.map(GlossaryLinkEntry.init)).plainText
    }

    /// Parses a body ahead of time, off the main thread, so opening it is instant.
    /// Call it for the next lesson while the current one is on screen; pass whether
    /// the page's column is regular (`\.pitRegular`) so it's styled at the size the
    /// page will show it.
    static func prepare(_ markdown: String, glossary: [GlossaryTerm] = [], regular: Bool = false) async {
        let entries = glossary.map(GlossaryLinkEntry.init)
        let size = MarkdownProseSize(regular: regular)
        guard !MarkdownDocumentCache.shared.contains(markdown, glossary: entries, size: size) else { return }
        await Task.detached(priority: .utility) {
            _ = MarkdownDocumentCache.shared.document(for: markdown, glossary: entries, size: size)
        }.value
    }
}

// MARK: - Render context

/// What every block needs from the document view: the glossary, the presented
/// term, the route handler, the surface it sits on and the prose size its strings
/// were styled for.
struct MarkdownRenderContext {
    /// The page's ground, or a raised surface (a well or a card).
    enum Surface { case ground, surface }

    var terms: [String: GlossaryTerm]
    var presentedTerm: Binding<String?>
    var open: (AppRoute) -> Void
    var surface: Surface
    var proseSize: MarkdownProseSize

    func on(_ surface: Surface) -> MarkdownRenderContext {
        var copy = self
        copy.surface = surface
        return copy
    }
}
