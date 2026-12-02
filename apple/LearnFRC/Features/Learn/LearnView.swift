import SwiftUI

/// The Guides tab (learnfrc.com/guides), plus the paths, the video library, the articles, the
/// calculators and the resources.
///
/// Read top to bottom it answers one question, which department to open: the hero with two
/// ways in and the robot's mechanism beside it, the eleven department tiles with each
/// person's progress and the ink tile for anyone who doesn't know their job yet, the five
/// paths for anyone who'd rather be told an order, the other ways in as rows, and the closing
/// photo band with the totals.
struct LearnView: View {
    @Environment(AppModel.self) private var model
    @Environment(CatalogStore.self) private var catalog
    @Environment(ReferenceStore.self) private var reference
    @Environment(ProgressStore.self) private var progress
    @Environment(AccountStore.self) private var account
    @Environment(ResourcesStore.self) private var injectedResources: ResourcesStore?
    @Environment(\.pitMetrics) private var metrics

    private var resources: ResourcesStore { injectedResources ?? .shared }

    private var departments: [Department] { catalog.departments }
    private var totalModules: Int { departments.reduce(0) { $0 + $1.modules.count } }
    private var totalLessons: Int { departments.reduce(0) { $0 + $1.lessonCount } }
    private var gettingStarted: Department? { catalog.department(slug: "getting-started") }

    var body: some View {
        LearnScrollPage(title: "Guides", refresh: { await model.refreshAll() }, place: .root) { layout, proxy in
            if departments.isEmpty {
                hero(layout.column, proxy)
                    .learnColumn(layout)
                    .padding(.top, metrics.pageTop)
                emptyState(layout.column)
                    .learnColumn(layout)
                    .padding(.top, 32)
            } else if let pages = layout.pages {
                twoPages(layout, pages: pages, proxy: proxy)
            } else {
                hero(layout, proxy)
                    .learnColumn(layout)
                    .padding(.top, metrics.pageTop)
                wall(layout)
                    .learnColumn(layout)
                    .padding(.top, metrics.sectionGap)
                    .id(LearnAnchor.departments)
                if !reference.paths.isEmpty {
                    paths(layout, proxy: proxy)
                        .learnColumn(layout)
                        .padding(.top, metrics.sectionGap)
                        .id(LearnAnchor.routes)
                }
                moreWaysIn(layout)
                    .learnColumn(layout)
                    .padding(.top, metrics.sectionGap)
                closingBand(layout)
                    .padding(.top, metrics.sectionGap)
            }
        }
        // The resources row prints the shelf's link count; the cached copy is enough (no network).
        .task { await resources.loadCache() }
        #if os(macOS)
        .toolbar {
            ToolbarItem {
                Button {
                    Task { await model.refreshAll() }
                } label: {
                    Label("Refresh", systemImage: "arrow.clockwise")
                }
                // No shortcut here: View > Refresh owns Command-R.
                .disabled(model.isRefreshingAll)
                .help("Check learnfrc.com for new lessons and articles")
            }
        }
        #endif
    }

    // MARK: Two pages

    /// iPhone Duo's inner screen held upright: the hero and the paths on the leading page, the
    /// department tiles on the trailing page, so the whole screen is used and nothing sits on
    /// the crease. The photo band still runs edge to edge.
    @ViewBuilder
    private func twoPages(_ layout: LearnLayout, pages: FoldColumns, proxy: ScrollViewProxy) -> some View {
        let leading = LearnLayout.page(pages.leading)
        let trailing = LearnLayout.page(pages.trailing)
        LearnSpread(pages: pages) {
            VStack(alignment: .leading, spacing: 0) {
                hero(leading, proxy)
                if !reference.paths.isEmpty {
                    paths(leading, proxy: proxy)
                        .padding(.top, metrics.sectionGap)
                        .id(LearnAnchor.routes)
                }
            }
        } trailing: {
            wall(trailing)
                .id(LearnAnchor.departments)
        }
        .learnColumn(layout, spread: true)
        .padding(.top, metrics.pageTop)

        moreWaysIn(layout.column)
            .learnColumn(layout)
            .padding(.top, metrics.sectionGap)

        closingBand(layout)
            .padding(.top, metrics.sectionGap)
    }

    // MARK: Hero

    /// The h1, the lead with the live counts, the two ways in, and the mechanism close-up: on
    /// the right five columns from 1024pt, under the actions below that.
    @ViewBuilder
    private func hero(_ layout: LearnLayout, _ proxy: ScrollViewProxy) -> some View {
        if layout.isSplit {
            let gap = metrics.cardGap
            HStack(alignment: .center, spacing: gap) {
                heroWords(layout, proxy)
                    .frame(width: layout.split(7, gap: gap), alignment: .leading)
                StillView(.robotMechanism, ratio: 4 / 3)
                    .frame(width: layout.split(5, gap: gap))
            }
        } else {
            VStack(alignment: .leading, spacing: 0) {
                heroWords(layout, proxy)
                if !departments.isEmpty {
                    StillView(.robotMechanism, ratio: layout.stackedStillRatio)
                        .padding(.top, 32)
                }
            }
        }
    }

    private func heroWords(_ layout: LearnLayout, _ proxy: ScrollViewProxy) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("Pick the department you work on")
                .lfText(.h1)
                .fixedSize(horizontal: false, vertical: true)
                .frame(maxWidth: 560, alignment: .leading)
            LearnLede(departments.isEmpty
                ? "Lessons for every job on an FRC team. Every lesson ends in a short quiz."
                : "\(LearnFormat.plural(totalLessons, "lesson", "lessons")) in \(LearnFormat.plural(departments.count, "department", "departments")), one for every job on an FRC team. Every lesson ends in a short quiz.")
                .padding(.top, metrics.leadBelowH1)

            heroActions(layout)
                .padding(.top, metrics.actionsBelowLead)

            if account.isSignedIn, progress.completedTotal == 0, !departments.isEmpty {
                PitWell(led: .on) {
                    Text("You're signed in, but nothing is done yet. Pick a path and these \(totalLessons.formatted()) lessons narrow down to one reading order for the job you want.")
                        .fixedSize(horizontal: false, vertical: true)
                    if !reference.paths.isEmpty {
                        Button("See the paths") {
                            LF.Motion.perform(LF.Motion.accordion) {
                                proxy.scrollTo(LearnAnchor.routes, anchor: .top)
                            }
                        }
                        .buttonStyle(.textLink)
                    }
                }
                .frame(maxWidth: 544, alignment: .leading)
                .padding(.top, 28)
            }
        }
    }

    /// "Start with the basics" (the screen's one go) and "Decode the acronyms": side by side
    /// while both fit, full width and stacked on a phone.
    @ViewBuilder
    private func heroActions(_ layout: LearnLayout) -> some View {
        let wide = layout.contentWidth >= LF.Metrics.regularColumn
        let buttons = Group {
            if let gettingStarted {
                NavigationLink(value: AppRoute.department(gettingStarted.id)) {
                    HStack(spacing: 10) {
                        Text("Start with the basics")
                        PitArrow(.forward, size: 18)
                    }
                }
                .buttonStyle(PitButtonStyle(.go, fullWidth: !wide))
            }
            NavigationLink(value: AppRoute.glossaryIndex) {
                Text("Decode the acronyms")
            }
            .buttonStyle(PitButtonStyle(.line, fullWidth: !wide))
        }
        ViewThatFits(in: .horizontal) {
            if wide {
                HStack(spacing: 12) { buttons }
            }
            VStack(alignment: .leading, spacing: 12) { buttons }
        }
    }

    // MARK: The departments

    private func wall(_ layout: LearnLayout) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            LearnSectionHeader(
                title: "All \(departments.count) departments",
                lead: "Each one is split into modules of short lessons. Start with any of them: nothing is locked."
            )
            LearnDepartmentWall(departments: departments, layout: layout) {
                if let gettingStarted {
                    inkTile(gettingStarted)
                }
            }
            .padding(.top, metrics.headingToContent)
        }
    }

    /// The twelfth cell: the note for someone who doesn't know which job they have yet. Its
    /// LED stands in the pictogram's slot, so its words start on the same line as every name.
    private func inkTile(_ department: Department) -> some View {
        NavigationLink(value: AppRoute.department(department.id)) {
            PitCard(linked: true, tone: .ink, arrow: metrics.regular) {
                VStack(alignment: .leading, spacing: 0) {
                    LED(true)
                        .padding(.top, 4)
                        .frame(height: metrics.regular ? 52 : 44, alignment: .top)
                    Text("Not sure where you fit?")
                        .font(LF.Fonts.body(metrics.regular ? 17 : 15.5, weight: .medium, relativeTo: .headline))
                        .lineHeight(.multiple(factor: 1.25))
                        .fixedSize(horizontal: false, vertical: true)
                        .padding(.top, metrics.regular ? 20 : 16)
                        .padding(.trailing, metrics.regular ? 24 : 0)
                    Text("Start with \(department.name). It walks the whole map.")
                        .font(LF.Fonts.body(14, relativeTo: .subheadline))
                        .lineHeight(.multiple(factor: 1.45))
                        .fixedSize(horizontal: false, vertical: true)
                        .padding(.top, 2)
                }
                .foregroundStyle(LF.Palette.onInk)
                .frame(maxWidth: .infinity, minHeight: (metrics.regular ? 168 : 136) - 2 * LF.Metrics.cardPadding,
                       maxHeight: .infinity, alignment: .topLeading)
            }
        }
        .buttonStyle(.tile)
        .accessibilityLabel("Not sure where you fit?")
        .accessibilityHint("Opens \(department.name). It walks the whole map.")
    }

    // MARK: Paths

    private func paths(_ layout: LearnLayout, proxy: ScrollViewProxy) -> some View {
        let paths = reference.paths
        let columns = layout.contentWidth >= LF.Metrics.regularColumn ? 3 : 1
        // An ink cell closes the last row when the grid would leave a gap.
        let leftover = paths.count % columns
        return VStack(alignment: .leading, spacing: 0) {
            LearnSectionHeader(
                title: "\(LearnFormat.spelledCount(paths.count)) \(paths.count == 1 ? "path" : "paths")",
                lead: "Each path is a reading order for one job: five or six departments, in the order that stops them being confusing."
            )
            LearnGridLayout(columns: columns, spacing: metrics.cardGap, rowSpacing: metrics.cardGap) {
                ForEach(paths) { path in
                    pathTile(path)
                }
                if columns > 1 && leftover != 0 {
                    Button {
                        LF.Motion.perform(LF.Motion.accordion) {
                            proxy.scrollTo(LearnAnchor.departments, anchor: .top)
                        }
                    } label: {
                        PitCard(linked: true, tone: .ink, arrow: true) {
                            VStack(alignment: .leading, spacing: 12) {
                                LED(true)
                                Text("None of these fit? Open a department.")
                                    .font(LF.Fonts.body(17, weight: .medium, relativeTo: .headline))
                                    .lineHeight(.multiple(factor: 1.25))
                                    .fixedSize(horizontal: false, vertical: true)
                                    .padding(.trailing, 24)
                            }
                            .foregroundStyle(LF.Palette.onInk)
                            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                        }
                    }
                    .buttonStyle(.tile)
                    .accessibilityHint("Goes back up to the departments")
                }
            }
            .padding(.top, metrics.headingToContent)
        }
    }

    /// One path as a tile: its size, its title, its steps on a lane (step one lit), and the
    /// way in. The whole tile is the link.
    private func pathTile(_ path: LearningPath) -> some View {
        let steps = path.steps.enumerated().map { index, step in
            PitLane.Step(title: step.label,
                         detail: catalog.department(slug: step.deptSlug)?.name,
                         lit: index == 0)
        }
        return NavigationLink(value: AppRoute.path(path.slug)) {
            PitCard(linked: true) {
                VStack(alignment: .leading, spacing: 0) {
                    LabelText("\(LearnFormat.plural(path.steps.count, "step", "steps")), \(LearnFormat.plural(path.outcomes.count, "skill", "skills")) at the end")
                        .fixedSize(horizontal: false, vertical: true)
                    Text(path.title)
                        .lfText(.h3)
                        .multilineTextAlignment(.leading)
                        .fixedSize(horizontal: false, vertical: true)
                        .padding(.top, 10)
                    PitLane(steps: steps)
                        .padding(.top, 20)
                    Spacer(minLength: 0)
                    HStack(spacing: 6) {
                        Text("Open the path")
                        PitArrow(.forward, size: 16)
                    }
                    .font(LF.Fonts.body(16, weight: .medium, relativeTo: .callout))
                    .foregroundStyle(LF.Palette.goInk)
                    .frame(minHeight: LF.Metrics.tap)
                    .padding(.top, 12)
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            }
        }
        .buttonStyle(.tile)
        .accessibilityLabel("Path: \(path.title)")
        .accessibilityValue("\(LearnFormat.plural(path.steps.count, "step", "steps")), \(LearnFormat.plural(path.outcomes.count, "skill", "skills"))")
        .accessibilityHint(path.description)
    }

    // MARK: More ways in

    private func moreWaysIn(_ layout: LearnLayout) -> some View {
        let videos = catalog.videoLessons.count
        let articles = catalog.articles.count
        let minutes = catalog.articles.reduce(0) { $0 + $1.readMins }
        let tools = ToolCatalog.all.count
        let links = resources.page?.totalLinks ?? 0
        let terms = reference.glossary.count
        return VStack(alignment: .leading, spacing: 0) {
            LearnSectionHeader(title: "More ways in")
            PitRows {
                if videos > 0 {
                    wayIn(.videos, title: "Videos",
                          meta: "\(LearnFormat.plural(videos, "narrated video", "narrated videos")), in course order")
                }
                if articles > 0 {
                    wayIn(.articlesIndex, title: "Articles",
                          meta: "\(LearnFormat.plural(articles, "article", "articles")), \(minutes.formatted()) minutes of reading")
                }
                // The site's "Tools" and "Resources", each opened on its own page.
                wayIn(.tools, title: "Tools",
                      meta: "\(LearnFormat.spelledCount(tools)) calculators for robot math")
                wayIn(.resources, title: "Resources",
                      meta: links > 0
                        ? "\(LearnFormat.plural(links, "link", "links")): the official docs, software, vendors and forums"
                        : "The official docs, software, vendors and forums")
                wayIn(.glossaryIndex, title: "Glossary",
                      meta: terms > 0
                        ? "\(LearnFormat.plural(terms, "term", "terms")), every acronym on an FRC team"
                        : "Every acronym on an FRC team")
            }
            .padding(.top, metrics.headingToContent)
        }
    }

    private func wayIn(_ route: AppRoute, title: String, meta: String) -> some View {
        NavigationLink(value: route) {
            HStack(alignment: .center, spacing: 16) {
                VStack(alignment: .leading, spacing: 2) {
                    Text(title)
                        .font(LF.Fonts.body(16, weight: .medium, relativeTo: .callout))
                        .foregroundStyle(LF.Palette.ink)
                    Text(meta)
                        .lfText(.small)
                        .multilineTextAlignment(.leading)
                        .fixedSize(horizontal: false, vertical: true)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                PitArrow(.forward)
                    .foregroundStyle(LF.Palette.muted)
            }
            .padding(.horizontal, 4)
        }
        .buttonStyle(.row)
        .accessibilityElement(children: .combine)
        .accessibilityHint("Opens \(title)")
    }

    // MARK: The close

    /// The lit robot as the page's one photo band: free to read, and the totals.
    private func closingBand(_ layout: LearnLayout) -> some View {
        NightBand(still: .robotOnField, tint: 0.4, bleed: layout.bleed) {
            Text("Free to read, all of it")
                .lfText(.h2)
                .fixedSize(horizontal: false, vertical: true)
            Text(tallyLine)
                .lfText(.lead)
                .fixedSize(horizontal: false, vertical: true)
            let figures = Group {
                Figure(value: departments.count.formatted(), label: "Departments", size: .l)
                Figure(value: totalModules.formatted(), label: "Modules", size: .l)
                Figure(value: totalLessons.formatted(), label: "Lessons", size: .l)
            }
            ViewThatFits(in: .horizontal) {
                HStack(alignment: .top, spacing: 28) { figures }
                VStack(alignment: .leading, spacing: 20) { figures }
            }
            .padding(.top, 16)
        }
        .learnColumn(layout, spread: true)
        .learnBand()
    }

    private var tallyLine: String {
        if account.isSignedIn {
            let done = progress.completedTotal
            return done == 0
                ? "Nothing done yet. Every lesson ends with a short quiz, and passing it marks the lesson done."
                : "\(done.formatted()) of \(LearnFormat.plural(totalLessons, "lesson", "lessons")) done so far."
        }
        // Guests already keep progress on this device, so the pitch is only what an account
        // adds on top (the site's perks list).
        return "No account needed to read a lesson or pass its quiz, and this device keeps your progress. A free account carries it to every device and adds XP, a leaderboard rank and the department certificate."
    }

    // MARK: Empty and error

    @ViewBuilder
    private func emptyState(_ layout: LearnLayout) -> some View {
        if catalog.isRefreshing || !catalog.isLoaded && catalog.lastError == nil {
            LearnLoadingBlock()
        } else {
            LearnNotice(
                title: "The guides didn't load",
                message: catalog.lastError?.message
                    ?? "The guides aren't on this device yet. They download the first time the app has a connection, then work offline.",
                kind: .error
            ) {
                Button("Try again") {
                    Task { await model.refreshAll() }
                }
                .buttonStyle(.lineSmall)
            }
        }
    }
}

/// Anchors for in-page jumps.
enum LearnAnchor: Hashable {
    case routes
    case departments
    case outcomes
    case department(String)
    case desk(String)
    case top
    /// The top of a screen's companion page on iPhone Duo (`LearnScrollPage`).
    case companionTop
}

// MARK: - Previews

#Preview("Guides, iPhone", traits: .fixedLayout(width: 393, height: 2400)) {
    NavigationStack { LearnView() }
        .appEnvironment(LearnPreviewCatalog.model())
}

#Preview("Guides, iPhone, guest, dark", traits: .fixedLayout(width: 393, height: 2400)) {
    NavigationStack { LearnView() }
        .appEnvironment(LearnPreviewCatalog.model(signedIn: false))
        .environment(\.colorScheme, .dark)
}

#Preview("Guides, iPad", traits: .fixedLayout(width: 1180, height: 2200)) {
    NavigationStack { LearnView() }
        .appEnvironment(LearnPreviewCatalog.model())
}

#Preview("Guides, iPad, dark", traits: .fixedLayout(width: 834, height: 2200)) {
    NavigationStack { LearnView() }
        .appEnvironment(LearnPreviewCatalog.model())
        .environment(\.colorScheme, .dark)
}

#Preview("Guides, iPhone, AX3", traits: .fixedLayout(width: 393, height: 3200)) {
    NavigationStack { LearnView() }
        .appEnvironment(LearnPreviewCatalog.model())
        .dynamicTypeSize(.accessibility3)
}

#if DEBUG
#Preview("Guides, Duo book", traits: .duoBook) {
    NavigationStack { LearnView() }
        .appEnvironment(LearnPreviewCatalog.model())
        .previewFold(.previewBook)
}

#Preview("Guides, Duo book, whole page", traits: .fixedLayout(width: 867, height: 3400)) {
    NavigationStack { LearnView() }
        .appEnvironment(LearnPreviewCatalog.model())
        .previewFold(.previewFlat)
}

#Preview("Guides, Duo cover", traits: .duoCover) {
    NavigationStack { LearnView() }
        .appEnvironment(LearnPreviewCatalog.model(signedIn: false))
        .previewFold(.previewClosed)
}
#endif
