import SwiftUI

/// One learning path, opened (learnfrc.com/paths/{slug}).
///
/// It does one job: show the order, and get the reader into step one. A hero that names the
/// path and its size, with the wide field beside it; the steps on a lane, each a card with the
/// reader's progress in it; what you can do at the end; and the way in on a night band. For
/// someone already partway along, the next unfinished lesson on the path is named up top.
struct PathView: View {
    let slug: String

    @Environment(ReferenceStore.self) private var reference
    @Environment(CatalogStore.self) private var catalog
    @Environment(ProgressStore.self) private var progress
    @Environment(AccountStore.self) private var account
    @Environment(AppModel.self) private var model
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    @Environment(\.pitMetrics) private var metrics

    init(slug: String) {
        self.slug = slug
    }

    var body: some View {
        if let path = reference.path(slug: slug) {
            content(path)
        } else {
            LearnScrollPage(title: "Path", refresh: { await model.refreshAll() }, place: .route(.path(slug))) { layout, _ in
                Group {
                    if !reference.isLoaded && reference.lastError == nil {
                        LearnLoadingBlock(rows: 2)
                    } else {
                        LearnNotice(title: "Path not found",
                                    message: "This path isn't on this device. It may have been renamed on learnfrc.com.") {
                            Link(destination: AppConfig.webBase.appending(path: "paths")) {
                                LearnLinkLabel(title: "See the paths on learnfrc.com", systemImage: "arrow.up.right")
                            }
                            .buttonStyle(.plain)
                        }
                    }
                }
                .learnColumn(layout)
                .padding(.top, 24)
            }
        }
    }

    // MARK: Content

    private func content(_ path: LearningPath) -> some View {
        let stops = reference.departments(in: path)
        let uniqueDepartments = stops.reduce(into: [Department]()) { list, stop in
            if !list.contains(where: { $0.id == stop.department.id }) { list.append(stop.department) }
        }
        let minutes = uniqueDepartments.reduce(0) { $0 + $1.totalMinutes }
        let hours = max(1, Int((Double(minutes) / 60).rounded(.up)))
        let tracked = account.isSignedIn || progress.completedTotal > 0
        let pathLessons = uniqueDepartments.flatMap { catalog.lessons(in: $0) }
        let started = pathLessons.contains { progress.isCompleted($0.id) }
        let next = pathLessons.first { !progress.isCompleted($0.id) }
        let first = stops.first?.department

        return LearnScrollPage(title: path.title, refresh: { await model.refreshAll() }, place: .route(.path(slug))) { layout, proxy in
            if let pages = layout.pages {
                // iPhone Duo's inner screen held upright: the path and the way in on the
                // leading page, the steps in order on the trailing page.
                let leading = LearnLayout.page(pages.leading)
                let trailing = LearnLayout.page(pages.trailing)
                LearnSpread(pages: pages) {
                    hero(path, hours: hours, first: first, layout: leading, proxy: proxy,
                         resume: started ? next : nil)
                } trailing: {
                    steps(path, tracked: tracked, layout: trailing)
                }
                .learnColumn(layout, spread: true)
                .padding(.top, metrics.pageTop)
            } else {
                hero(path, hours: hours, first: first, layout: layout, proxy: proxy,
                     resume: started ? next : nil)
                    .learnColumn(layout)
                    .padding(.top, metrics.pageTop)

                steps(path, tracked: tracked, layout: layout)
                    .learnColumn(layout)
                    .padding(.top, metrics.sectionGap)
            }

            if !path.outcomes.isEmpty {
                outcomes(path)
                    .learnColumn(layout)
                    .padding(.top, metrics.sectionGap)
                    .id(LearnAnchor.outcomes)
            }

            if let first {
                payoff(path, first: first, last: stops.last?.department ?? first, layout: layout)
                    .padding(.top, metrics.sectionGap)
            }
        }
        .toolbar {
            ToolbarItem(placement: .primaryAction) {
                ShareLink(item: path.webURL, subject: Text(path.title), message: Text(path.description)) {
                    Label("Share", systemImage: "square.and.arrow.up")
                }
            }
        }
        .learnHandoff(path.webURL, place: .route(.path(slug)))
    }

    // MARK: Hero

    /// The words, with the wide field at 4:3 on the right five columns from 1024pt, or at
    /// 16:10 under the words below that.
    @ViewBuilder
    private func hero(_ path: LearningPath, hours: Int, first: Department?, layout: LearnLayout,
                      proxy: ScrollViewProxy, resume: LessonLocation?) -> some View {
        let words = heroWords(path, hours: hours, first: first, layout: layout, proxy: proxy, resume: resume)
        if layout.isSplit {
            let gap = metrics.cardGap
            HStack(alignment: .center, spacing: gap) {
                words.frame(width: layout.split(7, gap: gap), alignment: .leading)
                StillView(.fieldWide, ratio: 4 / 3)
                    .frame(width: layout.split(5, gap: gap))
            }
        } else {
            VStack(alignment: .leading, spacing: 0) {
                words
                StillView(.fieldWide, ratio: layout.stackedStillRatio)
                    .padding(.top, 32)
            }
        }
    }

    private func heroWords(_ path: LearningPath, hours: Int, first: Department?, layout: LearnLayout,
                           proxy: ScrollViewProxy, resume: LessonLocation?) -> some View {
        let wide = layout.contentWidth >= LF.Metrics.regularColumn
        return VStack(alignment: .leading, spacing: 0) {
            Text(path.title)
                .lfText(.h1)
                .fixedSize(horizontal: false, vertical: true)
                .frame(maxWidth: 600, alignment: .leading)
            LearnLede(Undash.plain(path.description))
                .padding(.top, metrics.leadBelowH1)
            // The size of the path, under the intro: nothing sits above the h1.
            LabelText("\(LearnFormat.plural(path.steps.count, "step", "steps")), about \(LearnFormat.plural(hours, "hour", "hours")) of reading")
                .fixedSize(horizontal: false, vertical: true)
                .padding(.top, 12)

            let buttons = Group {
                if let first {
                    NavigationLink(value: AppRoute.department(first.id)) {
                        HStack(spacing: 10) {
                            Text("Start step one")
                            PitArrow(.forward, size: 18)
                        }
                    }
                    .buttonStyle(PitButtonStyle(.go, fullWidth: !wide))
                    .accessibilityHint(first.name)
                }
                if !path.outcomes.isEmpty {
                    Button("What you'll be able to do") {
                        LF.Motion.perform(LF.Motion.accordion) {
                            proxy.scrollTo(LearnAnchor.outcomes, anchor: .top)
                        }
                    }
                    .buttonStyle(PitButtonStyle(.line, fullWidth: !wide))
                }
            }
            // Side by side when both fit; stacked rather than squeezed into two lines each.
            ViewThatFits(in: .horizontal) {
                if wide {
                    HStack(spacing: 12) { buttons }
                }
                VStack(alignment: .leading, spacing: 12) { buttons }
            }
            .padding(.top, metrics.actionsBelowLead)

            if let resume {
                LearnResumeBar(location: resume, kicker: "Next on this path", action: "Continue")
                    .frame(maxWidth: 640, alignment: .leading)
                    .padding(.top, 28)
            }
        }
    }

    // MARK: Steps

    private func steps(_ path: LearningPath, tracked: Bool, layout: LearnLayout) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            LearnSectionHeader(
                title: "The order to read it in",
                lead: "Every step is a department guide you can also reach on its own. Nothing here is locked and nothing needs an account to read."
            )
            VStack(alignment: .leading, spacing: 12) {
                ForEach(Array(path.steps.enumerated()), id: \.offset) { index, step in
                    stepRow(index: index, step: step, department: catalog.department(slug: step.deptSlug),
                            tracked: tracked, isLast: index == path.steps.count - 1, layout: layout)
                }
            }
            .padding(.top, metrics.headingToContent)
        }
    }

    /// One step on the lane: its LED in the gutter (step one lit, and every finished step),
    /// joined to the next by a 2pt line, and the step as a linked card beside it.
    @ViewBuilder
    private func stepRow(index: Int, step: LearningPath.Step, department: Department?,
                         tracked: Bool, isLast: Bool, layout: LearnLayout) -> some View {
        let counts = department.map { progress.departmentProgress($0) }
        let done = counts.map { $0.total > 0 && $0.done >= $0.total } ?? false
        let word: String? = done ? "Done" : (index == 0 ? "Start here" : nil)
        let card = PitCard(linked: department != nil) {
            stepCard(step: step, department: department, counts: tracked ? counts : nil, word: word, layout: layout)
        }
        HStack(alignment: .top, spacing: 14) {
            LED(done || index == 0)
                .padding(.top, 26)
            if let department {
                NavigationLink(value: AppRoute.department(department.id)) { card }
                    .buttonStyle(.tile)
                    .accessibilityLabel("Step \(index + 1), \(step.label), in \(department.name)")
                    .accessibilityValue(word ?? "")
                    .accessibilityHint(step.note)
            } else {
                card
                    .accessibilityElement(children: .combine)
            }
        }
        .overlay(alignment: .topLeading) {
            if !isLast {
                RoundedRectangle(cornerRadius: LF.Radius.bar, style: .continuous)
                    .fill(LF.Palette.line)
                    .frame(width: 2)
                    .frame(maxHeight: .infinity)
                    .padding(.top, 26 + 18)
                    .padding(.bottom, -(12 + 20))
                    .offset(x: 5)
                    .accessibilityHidden(true)
            }
        }
    }

    /// The step's name and department (with the reader's progress in it) on five columns, and
    /// why it comes here on seven; stacked on a phone.
    @ViewBuilder
    private func stepCard(step: LearningPath.Step, department: Department?,
                          counts: (done: Int, total: Int)?, word: String?, layout: LearnLayout) -> some View {
        let left = VStack(alignment: .leading, spacing: 6) {
            HStack(alignment: .firstTextBaseline, spacing: 10) {
                LearnWholeWords(text: step.label) { string in
                    Text(string)
                        .lfText(.h3)
                        .multilineTextAlignment(.leading)
                        .fixedSize(horizontal: false, vertical: true)
                }
                if let word {
                    LabelText(word, color: LF.Palette.goInk)
                        .fixedSize()
                }
            }
            LabelText(department?.name ?? step.deptSlug)
            if let counts {
                MeterView(value: counts.total > 0 ? Double(counts.done) / Double(counts.total) : 0,
                          label: "Your progress here",
                          valueText: "\(counts.done) of \(counts.total)",
                          style: .slim)
                    .frame(maxWidth: 320)
                    .padding(.top, 8)
            }
        }
        let right = Text(Undash.plain(step.note))
            .lfText(.small)
            .multilineTextAlignment(.leading)
            .fixedSize(horizontal: false, vertical: true)
        if layout.contentWidth >= LF.Metrics.regularColumn && !dynamicTypeSize.isAccessibilitySize {
            HStack(alignment: .top, spacing: 24) {
                left.frame(maxWidth: .infinity, alignment: .leading)
                    .layoutPriority(5)
                right.frame(maxWidth: .infinity, alignment: .leading)
                    .layoutPriority(7)
            }
        } else {
            VStack(alignment: .leading, spacing: 12) {
                left
                right
            }
        }
    }

    // MARK: Outcomes

    private func outcomes(_ path: LearningPath) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            LearnSectionHeader(
                title: "What you'll be able to do",
                lead: "Not topics covered. These are the jobs you can be handed on a real team once the path is behind you."
            )
            VStack(alignment: .leading, spacing: 14) {
                ForEach(Array(path.outcomes.enumerated()), id: \.offset) { _, outcome in
                    HStack(alignment: .firstTextBaseline, spacing: 12) {
                        Image(systemName: "checkmark.circle")
                            .font(.system(size: 18, weight: .medium))
                            .foregroundStyle(LF.Palette.goInk)
                            .alignmentGuide(.firstTextBaseline) { d in d[VerticalAlignment.center] + 5 }
                            .accessibilityHidden(true)
                        Text(Undash.plain(outcome))
                            .font(LF.Fonts.body(17, relativeTo: .body))
                            .lineHeight(.multiple(factor: 1.5))
                            .foregroundStyle(LF.Palette.ink)
                            .fixedSize(horizontal: false, vertical: true)
                            .learnMeasure(60)
                    }
                    .accessibilityElement(children: .combine)
                }
            }
            .padding(.top, metrics.headingToContent)
        }
    }

    // MARK: Payoff

    /// The way in, on the screen's one night band: where the path starts and ends, the go
    /// to step one (the hero's go is off screen by now), and the way back to the guides.
    private func payoff(_ path: LearningPath, first: Department, last: Department, layout: LearnLayout) -> some View {
        let note = path.steps.first.map { Undash.plain($0.note) } ?? ""
        return NightBand(bleed: layout.bleed) {
            Text("It starts in \(first.name)")
                .lfText(.h2)
                .fixedSize(horizontal: false, vertical: true)
                .frame(maxWidth: 640, alignment: .leading)
            Text("\(note)\(note.isEmpty ? "" : " ")From there the path works down to \(last.name), and you can stop at any step and stay in that department for the rest of the season.")
                .lfText(.lead)
                .fixedSize(horizontal: false, vertical: true)
                .learnMeasure(52)
            let buttons = Group {
                NavigationLink(value: AppRoute.department(first.id)) {
                    HStack(spacing: 10) {
                        Text("Start step one")
                        PitArrow(.forward, size: 18)
                    }
                }
                .buttonStyle(.go)
                .accessibilityHint(first.name)
                Button("Browse the guides") {
                    model.popToRoot(.learn)
                    model.selectedTab = .learn
                }
                .buttonStyle(.night)
            }
            ViewThatFits(in: .horizontal) {
                HStack(spacing: 12) { buttons }
                VStack(alignment: .leading, spacing: 12) { buttons }
            }
            .padding(.top, 12)
        }
        .learnColumn(layout, spread: true)
        .learnBand()
    }
}

// MARK: - Handoff

extension View {
    /// Advertises the matching learnfrc.com page for Handoff, so the page opens in a
    /// browser on the person's other devices. Only while `place` is the screen on show in its
    /// window: a hidden tab or a screen under a pushed one stays quiet (ARCHITECTURE 6.6).
    func learnHandoff(_ url: URL?, place: ScreenPlace) -> some View {
        screenHandoff(place, url: url)
    }
}

// MARK: - Previews

#Preview("Path, iPhone", traits: .fixedLayout(width: 393, height: 2400)) {
    NavigationStack { PathView(slug: PreviewData.path.slug) }
        .appEnvironment(.preview)
}

#Preview("Path, iPhone, dark", traits: .fixedLayout(width: 393, height: 2400)) {
    NavigationStack { PathView(slug: PreviewData.paths[1].slug) }
        .appEnvironment(.preview)
        .environment(\.colorScheme, .dark)
}

#Preview("Path, iPad", traits: .fixedLayout(width: 1180, height: 2000)) {
    NavigationStack { PathView(slug: PreviewData.path.slug) }
        .appEnvironment(LearnPreviewCatalog.model())
}

#Preview("Path, iPad, dark", traits: .fixedLayout(width: 834, height: 2000)) {
    NavigationStack { PathView(slug: PreviewData.path.slug) }
        .appEnvironment(.preview(signedIn: false))
        .environment(\.colorScheme, .dark)
}

#Preview("Path, iPhone, AX3", traits: .fixedLayout(width: 393, height: 3600)) {
    NavigationStack { PathView(slug: PreviewData.path.slug) }
        .appEnvironment(.preview)
        .dynamicTypeSize(.accessibility3)
}

#if DEBUG
#Preview("Path, Duo book, whole page", traits: .fixedLayout(width: 867, height: 2600)) {
    NavigationStack { PathView(slug: PreviewData.path.slug) }
        .appEnvironment(LearnPreviewCatalog.model())
        .previewFold(.previewBook)
}
#endif
