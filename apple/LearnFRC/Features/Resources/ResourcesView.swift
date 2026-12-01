import SwiftUI

/// The resources page, like learnfrc.com/resources: other people's manuals, software and
/// vendors.
///
/// Nobody reads this page; they come for a name they half-remember, find it and leave. So
/// it's drawn for scan-and-go, the way the site draws it: type-led, the contents list is the
/// first thing beside the hero, every link prints the host it goes to (the domain is how you
/// know a doc you trust), then the toolbox shelf by shelf, then the works cited, department
/// by department. Everything comes from `GET /api/app/resources` (`ResourcesStore`), kept on
/// the device, so it opens offline once it has loaded once. Links open in the in-app
/// browser, the way a lesson's links do.
struct ResourcesView: View {
    @Environment(ResourcesStore.self) private var injected: ResourcesStore?
    @Environment(\.pitMetrics) private var metrics

    private var store: ResourcesStore { injected ?? .shared }

    private static let webURL = AppConfig.webBase.appending(path: "resources")

    var body: some View {
        LearnScrollPage(title: "Resources", refresh: { await store.refresh() }, place: .route(.resources)) { layout, proxy in
            if let page = store.page {
                content(page, layout: layout, proxy: proxy)
            } else {
                Group {
                    if !store.isCacheLoaded || store.isRefreshing || store.lastError == nil {
                        ResourcesLoadingBlock()
                    } else {
                        LearnNotice(
                            title: "Resources didn't load",
                            message: "The resources aren't on this device yet. They download the first time the app has a connection, then work offline. \(store.lastError?.message ?? "")",
                            kind: .error
                        ) {
                            Button("Try again") {
                                Task { await store.refresh() }
                            }
                            .buttonStyle(.lineSmall)
                        }
                    }
                }
                .learnColumn(layout)
                .padding(.top, 24)
            }
        }
        // Every link on the page leaves LearnFRC: open it in the in-app browser, like a
        // lesson's links, rather than switching apps.
        .environment(\.openURL, OpenURLAction { url in
            let isWeb = ["http", "https"].contains(url.scheme?.lowercased() ?? "")
            return isWeb ? .systemAction(url, prefersInApp: true) : .systemAction(url)
        })
        .toolbar {
            ToolbarItem(placement: .primaryAction) {
                ShareLink(item: Self.webURL, subject: Text("FRC Resources: Tools, Docs & Links")) {
                    Label("Share", systemImage: "square.and.arrow.up")
                }
            }
            #if os(macOS)
            ToolbarItem {
                Button {
                    Task { await store.refresh() }
                } label: {
                    Label("Refresh", systemImage: "arrow.clockwise")
                }
                .disabled(store.isRefreshing)
                .help("Check learnfrc.com for new links")
            }
            #endif
        }
        .learnHandoff(Self.webURL, place: .route(.resources))
        .task { await store.load() }
    }

    // MARK: Page

    @ViewBuilder
    private func content(_ page: ResourcesPage, layout: LearnLayout, proxy: ScrollViewProxy) -> some View {
        // On iPhone Duo's two pages every section lays itself out across both (`layout.pages`),
        // its columns meeting either side of the crease.
        masthead(page, layout: layout, proxy: proxy)
            .learnColumn(layout, spread: true)
            .padding(.top, metrics.pageTop)
            .id(ResourcesAnchor.top)

        if !page.shelves.isEmpty {
            toolbox(page, layout: layout)
                .learnColumn(layout, spread: true)
                .padding(.top, metrics.sectionGap)
                .id(ResourcesAnchor.toolbox)
        }

        ResourcesWorksCited(page: page, layout: layout)
            .learnColumn(layout, spread: true)
            .padding(.top, metrics.sectionGap)
            .id(ResourcesAnchor.sources)

        suggest(layout)
            .learnColumn(layout)
            .padding(.top, metrics.sectionGap)
    }

    // MARK: Hero

    private func masthead(_ page: ResourcesPage, layout: LearnLayout, proxy: ScrollViewProxy) -> some View {
        let wide = layout.contentWidth >= LF.Metrics.regularColumn
        let lead = VStack(alignment: .leading, spacing: 0) {
            Text("The FRC docs, software and vendors worth bookmarking")
                .lfText(.h1)
                .fixedSize(horizontal: false, vertical: true)
                .frame(maxWidth: 640, alignment: .leading)
            LearnLede("\(LearnFormat.plural(page.totalLinks, "link", "links")) on \(LearnFormat.plural(page.shelves.count, "shelf", "shelves")): the official docs, the software your code depends on, the vendors you order from, and the two forums where the answers actually are.")
                .padding(.top, metrics.leadBelowH1)

            let buttons = Group {
                if !page.shelves.isEmpty {
                    Button("Open the toolbox") { jump(to: .toolbox, proxy) }
                        .buttonStyle(PitButtonStyle(.line, fullWidth: !wide))
                }
                Button("What the lessons cite") { jump(to: .sources, proxy) }
                    .buttonStyle(PitButtonStyle(.line, fullWidth: !wide))
            }
            // Side by side when both fit; stacked at large text sizes rather than wrapped.
            ViewThatFits(in: .horizontal) {
                if wide {
                    HStack(spacing: 12) { buttons }
                }
                VStack(alignment: .leading, spacing: 12) { buttons }
            }
            .padding(.top, metrics.actionsBelowLead)
        }

        let contents = Group {
            if !page.shelves.isEmpty {
                ResourcesShelfContents(shelves: page.shelves) { shelf in
                    jump(to: .shelf(shelf.slug), proxy)
                }
            }
        }

        return Group {
            if let pages = layout.pages {
                LearnSpread(pages: pages) {
                    lead
                } trailing: {
                    contents
                }
            } else if layout.isRegular {
                HStack(alignment: .top, spacing: layout.isWide ? 56 : 32) {
                    lead.frame(maxWidth: .infinity, alignment: .leading)
                    contents.frame(width: min(400, layout.contentWidth * 0.38), alignment: .leading)
                }
            } else {
                VStack(alignment: .leading, spacing: 40) {
                    lead
                    contents
                }
            }
        }
    }

    private func jump(to anchor: ResourcesAnchor, _ proxy: ScrollViewProxy) {
        LF.Motion.perform(LF.Motion.accordion) {
            proxy.scrollTo(anchor, anchor: .top)
        }
    }

    // MARK: The toolbox

    private func toolbox(_ page: ResourcesPage, layout: LearnLayout) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            LearnSectionHeader(
                title: "\(LearnFormat.spelledCount(page.shelves.count)) \(page.shelves.count == 1 ? "shelf" : "shelves"), filed the way a pit is",
                lead: "Each shelf holds the links for one job, so the one you want is where you would reach for it. \(ResourcesCopy.leavesTheApp)"
            )
            .frame(maxWidth: layout.pages?.leading ?? .infinity, alignment: .leading)

            if let pages = layout.pages {
                // A shelf on each page, each going under whichever page is shorter so the two
                // end together; the gap between them is the crease.
                let bin = LearnLayout.page(min(pages.leading, pages.trailing))
                LearnFoldColumns(pages: pages, fill: .balanced, spacing: 24) {
                    ForEach(Array(page.shelves.enumerated()), id: \.element.id) { index, shelf in
                        ResourcesShelfBin(shelf: shelf, index: index, layout: bin)
                            .id(ResourcesAnchor.shelf(shelf.slug))
                    }
                }
                .padding(.top, metrics.headingToContent)
            } else {
                VStack(alignment: .leading, spacing: metrics.cardGap) {
                    ForEach(Array(page.shelves.enumerated()), id: \.element.id) { index, shelf in
                        ResourcesShelfBin(shelf: shelf, index: index, layout: layout)
                            .id(ResourcesAnchor.shelf(shelf.slug))
                    }
                }
                .frame(maxWidth: 900, alignment: .leading)
                .padding(.top, metrics.headingToContent)
            }
        }
    }

    // MARK: Suggest a link

    /// The only thing on the page that asks the reader for something, so it is last and small.
    private func suggest(_ layout: LearnLayout) -> some View {
        PitWell {
            Text("Missing a link worth having? If a doc, a tool or a forum thread belongs on one of these shelves, say so on learnfrc.com. Naming the shelf is what turns a suggestion into a to-do.")
                .fixedSize(horizontal: false, vertical: true)
            Link(destination: Self.webURL.withFragment("suggest")) {
                Text("Suggest a link")
            }
            .buttonStyle(.inkSmall)
            .accessibilityHint("Opens the suggestion form on learnfrc.com")
            .padding(.top, 6)
        }
        .frame(maxWidth: 620, alignment: .leading)
    }
}

/// In-page jumps on the resources page.
enum ResourcesAnchor: Hashable {
    case top
    case toolbox
    case sources
    case shelf(String)
}

// MARK: - Wording

/// Copy rules the resources page applies on top of what the site sends.
enum ResourcesCopy {
    /// The site's "Every link leaves this site and opens in a new tab", said for the app.
    static var leavesTheApp: String {
        #if os(macOS)
        "Every link leaves the app and opens in your browser."
        #else
        "Every link leaves the app and opens in the in-app browser."
        #endif
    }
}

private extension URL {
    /// This URL with `#fragment` on the end.
    func withFragment(_ fragment: String) -> URL {
        var components = URLComponents(url: self, resolvingAgainstBaseURL: false)
        components?.fragment = fragment
        return components?.url ?? self
    }
}

// MARK: - Previews

#Preview("Resources, iPhone", traits: .fixedLayout(width: 393, height: 3200)) {
    NavigationStack { ResourcesView() }
        .appEnvironment(.preview)
        .environment(ResourcesStore.preview(ResourcesPreviewData.page))
}

#Preview("Resources, iPhone, dark", traits: .fixedLayout(width: 393, height: 3200)) {
    NavigationStack { ResourcesView() }
        .appEnvironment(.preview(signedIn: false))
        .environment(ResourcesStore.preview(ResourcesPreviewData.page))
        .environment(\.colorScheme, .dark)
}

#Preview("Resources, iPad", traits: .fixedLayout(width: 1180, height: 2600)) {
    NavigationStack { ResourcesView() }
        .appEnvironment(.preview)
        .environment(ResourcesStore.preview(ResourcesPreviewData.page))
}

#Preview("Resources, not loaded", traits: .fixedLayout(width: 393, height: 700)) {
    NavigationStack { ResourcesView() }
        .appEnvironment(.preview)
        .environment(ResourcesStore.preview(nil, error: .network))
}

#Preview("Resources, large type", traits: .fixedLayout(width: 393, height: 5200)) {
    NavigationStack { ResourcesView() }
        .appEnvironment(.preview)
        .environment(ResourcesStore.preview(ResourcesPreviewData.page))
        .dynamicTypeSize(.accessibility3)
}

#if DEBUG
#Preview("Resources, Duo book, whole page", traits: .fixedLayout(width: 867, height: 3600)) {
    NavigationStack { ResourcesView() }
        .appEnvironment(.preview)
        .environment(ResourcesStore.preview(ResourcesPreviewData.page))
        .previewFold(.previewFlat)
}
#endif
