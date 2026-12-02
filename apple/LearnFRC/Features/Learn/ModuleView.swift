import SwiftUI

/// One module (learnfrc.com/guides/{department}/{module}).
///
/// The hero says where the module sits, what it is and the way in, with the department's
/// still beside it on a wide page. Then the lessons as rows, the module before and after, and
/// the extras the site prints: the glossary terms this module leans on, other departments
/// with a module of the same name, articles that go deeper, and every module in the
/// department with "You're here" on this one.
struct ModuleView: View {
    let moduleID: UUID

    @Environment(CatalogStore.self) private var catalog
    @Environment(ReferenceStore.self) private var reference
    @Environment(ProgressStore.self) private var progress
    @Environment(AppModel.self) private var model
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    @Environment(\.pitMetrics) private var metrics

    /// Worked out once per module, off the render path (it runs a few hundred matches).
    @State private var extras: Extras?

    init(moduleID: UUID) {
        self.moduleID = moduleID
    }

    private struct Extras: Equatable {
        var moduleID: UUID
        var terms: [GlossaryTerm]
        var twins: [Twin]
        var articles: [Article]

        struct Twin: Equatable, Identifiable {
            let departmentName: String
            let moduleID: UUID
            let lessons: Int
            var id: UUID { moduleID }
        }
    }

    var body: some View {
        if let module = catalog.module(id: moduleID), let department = catalog.department(ofModule: moduleID) {
            content(module, department)
                .task(id: TaskKey(moduleID: moduleID, glossary: reference.glossary.count, articles: catalog.articles.count)) {
                    computeExtras(module, department)
                }
        } else {
            LearnScrollPage(title: "Module", refresh: { await model.refreshAll() }, place: .route(.module(moduleID))) { layout, _ in
                Group {
                    if !catalog.isLoaded {
                        LearnLoadingBlock(rows: 2)
                    } else {
                        LearnNotice(title: "Module not found",
                                    message: "This module isn't in the guides on this device. \(LearnFormat.checkSite) for changes.")
                    }
                }
                .learnColumn(layout)
                .padding(.top, 24)
            }
        }
    }

    private struct TaskKey: Equatable {
        let moduleID: UUID
        let glossary: Int
        let articles: Int
    }

    private func computeExtras(_ module: Module, _ department: Department) {
        let twins = ModuleInsights.twins(of: module, in: department, catalog: catalog.departments).map {
            Extras.Twin(departmentName: $0.department.name, moduleID: $0.module.id, lessons: $0.module.lessons.count)
        }
        extras = Extras(
            moduleID: module.id,
            terms: ModuleInsights.terms(for: module, glossary: reference.glossary),
            twins: twins,
            articles: ModuleInsights.articles(for: module, articles: catalog.articles)
        )
    }

    // MARK: Content

    private func content(_ module: Module, _ department: Department) -> some View {
        let modules = department.modules
        let index = modules.firstIndex { $0.id == module.id } ?? 0
        let labels = ModuleInsights.labels(for: modules)
        let label = labels[index]
        let prev = index > 0 ? modules[index - 1] : nil
        let next = index < modules.count - 1 ? modules[index + 1] : nil
        let extras = extras?.moduleID == module.id ? extras : nil

        return LearnScrollPage(title: module.title, refresh: { await model.refreshAll() },
                               place: .route(.module(moduleID))) { layout, _ in
            hero(module, department, label: label, layout: layout.column)
                .learnColumn(layout)
                .padding(.top, metrics.pageTop)

            if layout.role == .leadingPage {
                // iPhone Duo's leading page: the module and where it sits among the others.
                // Its lessons, the way on, and the articles are on the next page.
                if modules.count > 1 {
                    departmentIndex(department, current: module, labels: labels)
                        .learnColumn(layout)
                        .padding(.top, metrics.sectionGap)
                }
                if let extras, !extras.terms.isEmpty {
                    jargon(extras.terms, layout: layout)
                        .learnColumn(layout)
                        .padding(.top, metrics.sectionGap)
                }
                if let extras, !extras.twins.isEmpty {
                    twins(extras.twins, module: module, department: department, layout: layout)
                        .learnColumn(layout)
                        .padding(.top, metrics.sectionGap)
                }
            } else {
                lessons(module, department, layout: layout)
                    .learnColumn(layout)
                    .padding(.top, metrics.sectionGap)

                pagination(department, prev: prev, next: next, layout: layout)
                    .learnColumn(layout)
                    .padding(.top, 48)

                if let extras, !extras.terms.isEmpty {
                    jargon(extras.terms, layout: layout)
                        .learnColumn(layout)
                        .padding(.top, metrics.sectionGap)
                }

                if let extras, !extras.twins.isEmpty {
                    twins(extras.twins, module: module, department: department, layout: layout)
                        .learnColumn(layout)
                        .padding(.top, metrics.sectionGap)
                }

                if let extras, !extras.articles.isEmpty {
                    longerReads(extras.articles)
                        .learnColumn(layout)
                        .padding(.top, metrics.sectionGap)
                }

                whereItSits(module, department, labels: labels)
                    .learnColumn(layout)
                    .padding(.top, metrics.sectionGap)
            }
        } companion: { layout in
            // iPhone Duo's trailing page: the lessons, the modules either side, and the
            // articles that go deeper.
            VStack(alignment: .leading, spacing: 0) {
                lessons(module, department, layout: layout)
                pagination(department, prev: prev, next: next, layout: layout)
                    .padding(.top, 48)
                if let extras, !extras.articles.isEmpty {
                    longerReads(extras.articles)
                        .padding(.top, metrics.sectionGap)
                }
            }
            .learnColumn(layout)
            .padding(.top, metrics.pageTop)
        }
        .toolbar {
            ToolbarItem(placement: .primaryAction) {
                ShareLink(item: moduleURL(module, department), subject: Text(module.title),
                          message: Text("\(module.title), from the \(department.name) guide on LearnFRC")) {
                    Label("Share", systemImage: "square.and.arrow.up")
                }
            }
        }
        .learnHandoff(moduleURL(module, department), place: .route(.module(moduleID)))
    }

    private func moduleURL(_ module: Module, _ department: Department) -> URL {
        AppConfig.webBase.appending(path: "guides/\(department.slug)/\(module.slug)")
    }

    // MARK: Hero

    /// The words, with the department's still at 4:3 on the right five columns from 1024pt,
    /// as a 21:9 strip under the words on a regular column below that (iPad portrait), and
    /// none on a phone or for a department no still shows.
    @ViewBuilder
    private func hero(_ module: Module, _ department: Department, label: String, layout: LearnLayout) -> some View {
        let words = heroWords(module, department, label: label, layout: layout)
        let still = Still.department(department.slug)
        if layout.isSplit {
            let gap = metrics.cardGap
            if let still {
                HStack(alignment: .center, spacing: gap) {
                    words.frame(width: layout.split(7, gap: gap), alignment: .leading)
                    StillView(still, ratio: 4 / 3)
                        .frame(width: layout.split(5, gap: gap))
                }
            } else {
                words.frame(width: layout.contentWidth * 8 / 12, alignment: .leading)
            }
        } else if layout.isRegular, let still {
            VStack(alignment: .leading, spacing: 0) {
                words
                StillView(still, ratio: layout.stackedStillRatio)
                    .padding(.top, 32)
            }
        } else {
            words
        }
    }

    private func heroWords(_ module: Module, _ department: Department, label: String, layout: LearnLayout) -> some View {
        let lessons = module.lessons
        let counts = progress.moduleProgress(module)
        let nextUp = lessons.firstIndex { !progress.isCompleted($0.id) }

        return VStack(alignment: .leading, spacing: 0) {
            LearnTrail(parts: ["Guides", department.name])
            LearnWholeWords(text: module.title) { string in
                Text(string)
                    .lfText(.h1)
                    .fixedSize(horizontal: false, vertical: true)
            }
            .frame(maxWidth: 640, alignment: .leading)
            .padding(.top, 8)
            LearnLede(ModuleInsights.overview(for: module, in: department, label: label))
                .padding(.top, metrics.leadBelowH1)

            meta(module, department, label: label)
                .padding(.top, 20)

            if let first = lessons.first {
                let wide = layout.contentWidth >= LF.Metrics.regularColumn
                let buttons = Group {
                    if counts.done > 0, counts.done < counts.total, let nextUp {
                        NavigationLink(value: AppRoute.lesson(lessons[nextUp].id)) {
                            HStack(spacing: 10) {
                                Text("Continue at lesson \(nextUp + 1)")
                                PitArrow(.forward, size: 18)
                            }
                        }
                        .buttonStyle(PitButtonStyle(.go, fullWidth: !wide))
                        .accessibilityHint(lessons[nextUp].title)
                    } else {
                        NavigationLink(value: AppRoute.lesson(first.id)) {
                            HStack(spacing: 10) {
                                Text(lessons.count == 1 ? "Open the lesson" : "Start with lesson 1")
                                PitArrow(.forward, size: 18)
                            }
                        }
                        .buttonStyle(PitButtonStyle(.go, fullWidth: !wide))
                        .accessibilityHint(first.title)
                    }
                    NavigationLink(value: AppRoute.department(department.id)) {
                        Text("All of \(department.name)")
                    }
                    .buttonStyle(PitButtonStyle(.line, fullWidth: !wide))
                }
                ViewThatFits(in: .horizontal) {
                    if wide {
                        HStack(spacing: 12) { buttons }
                    }
                    VStack(alignment: .leading, spacing: 12) { buttons }
                }
                .padding(.top, metrics.actionsBelowLead)
            }
        }
        // Held to the column: nothing in the words may widen it past the screen.
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    /// "Module 2 of 6, 5 lessons, About 40 min", with a small lit LED for a prerequisite (and
    /// none otherwise: an unlit light that can never switch on reads as a radio button).
    private func meta(_ module: Module, _ department: Department, label: String) -> some View {
        let place = module.isPrerequisite
            ? "Start here, before the numbered modules"
            : "Module \(label) of \(department.modules.count)"
        let lessons = LearnFormat.plural(module.lessons.count, "lesson", "lessons")
        let minutes = module.totalMinutes > 0 ? "About \(module.totalMinutes) min" : nil
        let parts = Group {
            HStack(spacing: 8) {
                if module.isPrerequisite {
                    LED(true, size: .small)
                }
                Text(place)
            }
            Text(lessons)
            if let minutes { Text(minutes) }
        }
        return ViewThatFits(in: .horizontal) {
            HStack(spacing: 20) { parts }
            VStack(alignment: .leading, spacing: 4) { parts }
        }
        .font(LF.Fonts.body(15, relativeTo: .subheadline))
        .foregroundStyle(LF.Palette.muted)
        .accessibilityElement(children: .combine)
    }

    // MARK: Lessons

    private func lessons(_ module: Module, _ department: Department, layout: LearnLayout) -> some View {
        let lessons = module.lessons
        return VStack(alignment: .leading, spacing: 0) {
            LearnSectionHeader(
                title: "\(LearnFormat.plural(lessons.count, "lesson", "lessons")), in order",
                lead: lessons.count > 1 ? "You can read them out of order. Nothing is locked." : nil
            )

            if lessons.isEmpty {
                PitEmptyState(title: "No lessons here yet",
                              message: "This module has no published lessons. The rest of the department is ready to read while it gets written.")
                    .padding(.top, metrics.headingToContent)
            } else {
                PitRows {
                    ForEach(Array(lessons.enumerated()), id: \.element.id) { index, lesson in
                        lessonRow(lesson, index: index)
                    }
                }
                .padding(.top, metrics.headingToContent)
            }
        }
    }

    private func lessonRow(_ lesson: LessonSummary, index: Int) -> some View {
        let done = progress.isCompleted(lesson.id)
        let pending = progress.isPending(lesson.id)
        let minutes = lesson.estimatedMinutes > 0 ? "\(lesson.estimatedMinutes) min" : nil
        return NavigationLink(value: AppRoute.lesson(lesson.id)) {
            HStack(alignment: .top, spacing: 14) {
                LED(done)
                    .padding(.top, 6)
                VStack(alignment: .leading, spacing: 6) {
                    LearnRowText(title: lesson.title, summary: lesson.summary)
                    if pending {
                        PitChip("Saved, will sync")
                    }
                    if dynamicTypeSize.isAccessibilitySize, let minutes {
                        LabelText(minutes)
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                HStack(spacing: 16) {
                    if !dynamicTypeSize.isAccessibilitySize, let minutes {
                        LabelText(minutes).fixedSize()
                    }
                    PitArrow(.forward)
                        .foregroundStyle(LF.Palette.muted)
                }
                .padding(.top, 3)
            }
            .padding(.vertical, 10)
            .padding(.horizontal, 4)
        }
        .buttonStyle(.row)
        .accessibilityLabel("Lesson \(index + 1): \(lesson.title)")
        .accessibilityValue(LearnFormat.lessonState(done: done, pending: pending, minutes: lesson.estimatedMinutes))
        .accessibilityHint(lesson.summary ?? "")
    }

    // MARK: Pagination

    /// The module before and the one after, as two linked cards side by side (stacked on a
    /// phone). At either end the card goes back to the department.
    private func pagination(_ department: Department, prev: Module?, next: Module?, layout: LearnLayout) -> some View {
        let before = paginationCard(
            route: prev.map { AppRoute.module($0.id) } ?? .department(department.id),
            label: prev == nil ? "Up to the department" : "Previous module",
            title: prev?.title ?? department.name,
            trailing: false)
        let after = paginationCard(
            route: next.map { AppRoute.module($0.id) } ?? .department(department.id),
            label: next == nil ? "Back to the department" : "Next module",
            title: next?.title ?? department.name,
            trailing: true)
        return Group {
            if layout.contentWidth >= LF.Metrics.regularColumn && !dynamicTypeSize.isAccessibilitySize {
                HStack(alignment: .top, spacing: 16) {
                    before
                    after
                }
                .fixedSize(horizontal: false, vertical: true)
            } else {
                VStack(alignment: .leading, spacing: 16) {
                    before
                    after
                }
            }
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Module pagination")
    }

    private func paginationCard(route: AppRoute, label: String, title: String, trailing: Bool) -> some View {
        NavigationLink(value: route) {
            PitCard(linked: true, alignment: trailing ? .trailing : .leading) {
                VStack(alignment: trailing ? .trailing : .leading, spacing: 6) {
                    HStack(spacing: 6) {
                        if !trailing { PitArrow(.back, size: 15) }
                        LabelText(label)
                        if trailing { PitArrow(.forward, size: 15) }
                    }
                    .foregroundStyle(LF.Palette.muted)
                    LearnWholeWords(text: title) { string in
                        Text(string)
                            .font(LF.Fonts.display(18, relativeTo: .title3))
                            .tracking(18 * -0.01)
                            .lineHeight(.multiple(factor: 1.3))
                            .foregroundStyle(LF.Palette.ink)
                            .multilineTextAlignment(trailing ? .trailing : .leading)
                            .fixedSize(horizontal: false, vertical: true)
                    }
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: trailing ? .topTrailing : .topLeading)
            }
        }
        .buttonStyle(.tile)
        .accessibilityLabel("\(label): \(title)")
    }

    // MARK: Jargon

    /// The terms the module's own text uses without explaining: two columns on a wide page,
    /// each the term as a link, its abbreviation in a chip, and the first sentence of it.
    private func jargon(_ terms: [GlossaryTerm], layout: LearnLayout) -> some View {
        let columns = layout.contentWidth >= LF.Metrics.regularColumn && !dynamicTypeSize.isAccessibilitySize ? 2 : 1
        return VStack(alignment: .leading, spacing: 0) {
            LearnSectionHeader(
                title: terms.count == 1 ? "The term to look up first" : "The terms to look up first",
                lead: terms.count == 1 ? "A word this module uses without stopping to explain." : "Words this module uses without stopping to explain."
            )
            VStack(spacing: 0) {
                Rule()
                LearnGridLayout(columns: columns, spacing: 24, rowSpacing: 0) {
                    ForEach(terms) { term in
                        termRow(term)
                    }
                }
            }
            .padding(.top, metrics.headingToContent)
        }
    }

    private func termRow(_ term: GlossaryTerm) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            HStack(alignment: .center, spacing: 10) {
                NavigationLink(value: AppRoute.glossaryTerm(term.slug)) {
                    Text(term.term)
                }
                .buttonStyle(.textLink)
                .accessibilityLabel(term.displayTitle)
                .accessibilityValue(ModuleInsights.shortDefinition(term.definition))
                .accessibilityHint("Opens the glossary entry")
                if ModuleInsights.showsAbbreviation(term), let abbr = term.abbr {
                    PitChip(abbr, tone: .line)
                        .accessibilityHidden(true)
                }
            }
            Text(Undash.plain(ModuleInsights.shortDefinition(term.definition)))
                .lfText(.small)
                .multilineTextAlignment(.leading)
                .fixedSize(horizontal: false, vertical: true)
                .learnMeasure(46)
                .accessibilityHidden(true)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .padding(.vertical, 12)
        .overlay(alignment: .bottom) { Rule() }
    }

    // MARK: Twins

    /// "Landed on the wrong one?": the same module name in other departments, as rows.
    private func twins(_ twins: [Extras.Twin], module: Module, department: Department, layout: LearnLayout) -> some View {
        let count = module.lessons.count
        let minutes = module.totalMinutes
        let words = VStack(alignment: .leading, spacing: 0) {
            LearnWholeWords(text: twins.count == 1 ? "One other department uses this module name" : "\(twins.count) other departments use this module name") { string in
                Text(string)
                    .lfText(.h3)
                    .fixedSize(horizontal: false, vertical: true)
            }
            Text("This is the \(department.name) one: \(LearnFormat.plural(count, "lesson", "lessons"))\(minutes > 0 ? ", about \(minutes) minutes" : ""). The \(twins.count == 1 ? "module" : "modules") below share the name over completely different material.")
                .lfText(.small)
                .fixedSize(horizontal: false, vertical: true)
                .learnMeasure(46)
                .padding(.top, 12)
        }
        let rows = PitRows {
            ForEach(twins) { twin in
                NavigationLink(value: AppRoute.module(twin.moduleID)) {
                    // The department's whole name, and its count beside it while there's room;
                    // under it at the accessibility sizes.
                    let name = LearnWholeWords(text: twin.departmentName) { string in
                        Text(string)
                            .font(LF.Fonts.body(16, weight: .medium, relativeTo: .callout))
                            .foregroundStyle(LF.Palette.ink)
                            .multilineTextAlignment(.leading)
                            .fixedSize(horizontal: false, vertical: true)
                    }
                    let lessons = LabelText(LearnFormat.plural(twin.lessons, "lesson", "lessons"))
                    HStack(alignment: .center, spacing: 16) {
                        if dynamicTypeSize.isAccessibilitySize {
                            VStack(alignment: .leading, spacing: 4) {
                                name
                                lessons
                            }
                            .frame(maxWidth: .infinity, alignment: .leading)
                        } else {
                            name.frame(maxWidth: .infinity, alignment: .leading)
                            lessons.fixedSize()
                        }
                        PitArrow(.forward)
                            .foregroundStyle(LF.Palette.muted)
                    }
                    .padding(.horizontal, 4)
                }
                .buttonStyle(.row)
            }
        }
        return Group {
            if layout.isSplit {
                HStack(alignment: .top, spacing: layout.contentWidth / 12) {
                    words.frame(width: layout.split(5, gap: 0), alignment: .leading)
                    rows.frame(maxWidth: .infinity)
                }
            } else {
                VStack(alignment: .leading, spacing: 24) {
                    words
                    rows
                }
            }
        }
    }

    // MARK: Longer reads

    private func longerReads(_ articles: [Article]) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            LearnSectionHeader(
                title: articles.count == 1 ? "An article that goes deeper on this" : "Articles that go deeper on this",
                lead: "When it breaks, not just how it works."
            )
            PitRows {
                ForEach(articles) { article in
                    NavigationLink(value: AppRoute.article(article.slug)) {
                        HStack(alignment: .top, spacing: 16) {
                            LearnRowText(title: article.title, summary: article.description)
                                .frame(maxWidth: .infinity, alignment: .leading)
                            HStack(spacing: 16) {
                                if !dynamicTypeSize.isAccessibilitySize {
                                    LabelText("\(article.readMins) min read").fixedSize()
                                }
                                PitArrow(.forward)
                                    .foregroundStyle(LF.Palette.muted)
                            }
                            .padding(.top, 3)
                        }
                        .padding(.vertical, 10)
                        .padding(.horizontal, 4)
                    }
                    .buttonStyle(.row)
                    .accessibilityLabel(article.title)
                    .accessibilityValue("Article, \(article.readMins) minute read")
                }
            }
            .padding(.top, metrics.headingToContent)
        }
    }

    // MARK: Where it sits

    /// Every module in the department, as rows, with this one marked; or, for a department of
    /// one module, the sentence about where it sits.
    @ViewBuilder
    private func whereItSits(_ module: Module, _ department: Department, labels: [String]) -> some View {
        if department.modules.count > 1 {
            departmentIndex(department, current: module, labels: labels)
        } else {
            Text(ModuleInsights.fit(for: module, in: department))
                .lfText(.lead)
                .fixedSize(horizontal: false, vertical: true)
                .learnMeasure(60)
        }
    }

    /// The department's modules as rows: the label ("Start here", 1 to N), the title and the
    /// lesson count. The current row is marked three ways (a `goSoft` fill, a 600 title and
    /// the words "You're here"), never by an LED, which here means done and only done.
    private func departmentIndex(_ department: Department, current: Module, labels: [String]) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            LearnSectionHeader(
                title: "All \(department.modules.count) modules in \(department.name)",
                lead: ModuleInsights.fit(for: current, in: department)
            )

            VStack(spacing: 0) {
                // The column heads. At the accessibility sizes each row spells out its own
                // count ("4 lessons") instead, so the heads would only overflow.
                if !dynamicTypeSize.isAccessibilitySize {
                    HStack(spacing: 0) {
                        LabelText("Module").frame(width: 92, alignment: .leading)
                        LabelText("Title")
                        Spacer()
                        LabelText("Lessons")
                    }
                    .padding(.horizontal, 12)
                    .padding(.vertical, 10)
                    .accessibilityHidden(true)
                    Rule(color: LF.Palette.lineStrong)
                } else {
                    Rule()
                }
                ForEach(Array(department.modules.enumerated()), id: \.element.id) { index, module in
                    indexRow(module, label: labels[index], isCurrent: module.id == current.id)
                    Rule()
                }
            }
            .padding(.top, metrics.headingToContent)

            NavigationLink(value: AppRoute.department(department.id)) {
                Text("Department overview")
            }
            .buttonStyle(.textLink)
            .padding(.top, 8)
        }
    }

    @ViewBuilder
    private func indexRow(_ module: Module, label: String, isCurrent: Bool) -> some View {
        let counts = progress.moduleProgress(module)
        let complete = counts.total > 0 && counts.done >= counts.total
        let title = LearnWholeWords(text: module.title) { string in
            Text(string)
                .font(LF.Fonts.body(15, weight: isCurrent ? .semibold : .regular, relativeTo: .subheadline))
                .lineHeight(.multiple(factor: 1.35))
                .foregroundStyle(LF.Palette.ink)
                .multilineTextAlignment(.leading)
                .fixedSize(horizontal: false, vertical: true)
        }
        let here = LabelText("You're here", color: LF.Palette.ink)
        let titleBlock = HStack(alignment: .firstTextBaseline, spacing: 12) {
            LED(complete)
                .alignmentGuide(.firstTextBaseline) { d in d[VerticalAlignment.center] + 4 }
            VStack(alignment: .leading, spacing: 4) {
                title
                if isCurrent { here }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        let row = Group {
            if dynamicTypeSize.isAccessibilitySize {
                // Label and count on one line, the title under them at full width, so
                // neither the title nor the count is pushed off the page.
                VStack(alignment: .leading, spacing: 6) {
                    HStack(alignment: .firstTextBaseline) {
                        LabelText(label)
                        Spacer(minLength: 12)
                        LabelText(LearnFormat.plural(module.lessons.count, "lesson", "lessons"))
                    }
                    titleBlock
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            } else {
                HStack(alignment: .firstTextBaseline, spacing: 0) {
                    LabelText(label).frame(width: 92, alignment: .leading)
                    titleBlock
                    Text(module.lessons.count.formatted())
                        .font(LF.Fonts.body(15, relativeTo: .subheadline))
                        .monospacedDigit()
                        .foregroundStyle(LF.Palette.ink)
                        .padding(.leading, 12)
                }
            }
        }
        .padding(.vertical, 12)
        .padding(.horizontal, 12)
        .frame(minHeight: LF.Metrics.tap)

        if isCurrent {
            row
                .background(LF.Palette.goSoft, in: RoundedRectangle(cornerRadius: LF.Radius.s, style: .continuous))
                .accessibilityElement(children: .ignore)
                .accessibilityLabel("\(module.title), you're here")
                .accessibilityValue(LearnFormat.plural(module.lessons.count, "lesson", "lessons"))
                .accessibilityAddTraits(.isSelected)
        } else {
            NavigationLink(value: AppRoute.module(module.id)) { row }
                .buttonStyle(.row)
                .accessibilityLabel(module.title)
                .accessibilityValue(complete
                    ? "\(LearnFormat.plural(module.lessons.count, "lesson", "lessons")), done"
                    : LearnFormat.plural(module.lessons.count, "lesson", "lessons"))
        }
    }
}

// MARK: - Previews

#Preview("Module, iPhone", traits: .fixedLayout(width: 393, height: 2200)) {
    NavigationStack { ModuleView(moduleID: PreviewData.module.id) }
        .appEnvironment(.preview)
}

#Preview("Module, iPhone, dark", traits: .fixedLayout(width: 393, height: 2200)) {
    NavigationStack { ModuleView(moduleID: PreviewData.businessDepartment.modules[0].id) }
        .appEnvironment(.preview(signedIn: false))
        .environment(\.colorScheme, .dark)
}

#Preview("Module, iPad", traits: .fixedLayout(width: 1180, height: 2200)) {
    NavigationStack { ModuleView(moduleID: PreviewData.module.id) }
        .appEnvironment(.preview)
}

#Preview("Module, iPad, dark", traits: .fixedLayout(width: 834, height: 2200)) {
    NavigationStack { ModuleView(moduleID: PreviewData.department.modules[3].id) }
        .appEnvironment(.preview)
        .environment(\.colorScheme, .dark)
}

#Preview("Module, iPhone, AX3", traits: .fixedLayout(width: 393, height: 3400)) {
    NavigationStack { ModuleView(moduleID: PreviewData.module.id) }
        .appEnvironment(.preview)
        .dynamicTypeSize(.accessibility3)
}

#if DEBUG
#Preview("Module, Duo book", traits: .fixedLayout(width: 867, height: 2000)) {
    NavigationStack { ModuleView(moduleID: PreviewData.module.id) }
        .appEnvironment(.preview)
        .previewFold(.previewBook)
}
#endif
