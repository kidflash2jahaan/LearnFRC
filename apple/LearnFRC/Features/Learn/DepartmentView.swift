import SwiftUI

/// One department (learnfrc.com/guides/{department}).
///
/// The hero names it and offers the one action that fits where the reader is (start, continue
/// or review), with every figure printed once under it and the department's still beside it
/// (or a type-led hero for a department no still shows). Once every lesson is done, a full
/// ring says so and points at the certificate. Then the modules as an accordion, with the
/// reader's week, the next lesson and the next badge, and the notes, in the aside.
struct DepartmentView: View {
    let departmentID: UUID

    @Environment(CatalogStore.self) private var catalog
    @Environment(ProgressStore.self) private var progress
    @Environment(AccountStore.self) private var account
    @Environment(AppModel.self) private var model
    @Environment(\.pitMetrics) private var metrics

    /// The module whose lessons the trailing page shows on iPhone Duo's inner screen. Nil
    /// until one is picked: the module with the next lesson in it, or the first.
    @State private var chosenModule: UUID?

    init(departmentID: UUID) {
        self.departmentID = departmentID
    }

    var body: some View {
        if let department = catalog.department(id: departmentID) {
            content(department)
        } else {
            LearnScrollPage(title: "Department", refresh: { await model.refreshAll() }, place: .route(.department(departmentID))) { layout, _ in
                Group {
                    if !catalog.isLoaded {
                        LearnLoadingBlock(rows: 3)
                    } else {
                        LearnNotice(title: "Department not found",
                                    message: "This department isn't in the guides on this device. \(LearnFormat.checkSite) for changes.")
                    }
                }
                .learnColumn(layout)
                .padding(.top, 24)
            }
        }
    }

    // MARK: Progress

    private struct Standing {
        let done: Int
        let total: Int
        let tracked: Bool
        let next: LessonLocation?
        /// The next lesson's place in the department, 1 up.
        let nextNumber: Int?

        var percent: Int { total > 0 ? Int((Double(done) / Double(total) * 100).rounded()) : 0 }
        var fraction: Double { total > 0 ? Double(done) / Double(total) : 0 }
        var isComplete: Bool { total > 0 && done >= total }

        /// Never "Start here" to someone forty lessons in.
        var action: String {
            if done == 0 { return "Start here" }
            if isComplete { return "Review" }
            return nextNumber.map { "Continue at lesson \($0)" } ?? "Continue"
        }
    }

    private func standing(of department: Department) -> Standing {
        let lessons = catalog.lessons(in: department)
        let done = lessons.reduce(0) { $0 + (progress.isCompleted($1.id) ? 1 : 0) }
        let nextIndex = lessons.firstIndex { !progress.isCompleted($0.id) }
        let next = nextIndex.map { lessons[$0] } ?? lessons.first
        return Standing(done: done, total: lessons.count,
                        tracked: account.isSignedIn || progress.completedTotal > 0, next: next,
                        nextNumber: nextIndex.map { $0 + 1 } ?? (lessons.isEmpty ? nil : 1))
    }

    // MARK: Content

    private func content(_ department: Department) -> some View {
        let standing = standing(of: department)
        let chosen = chosenModule(in: department, standing: standing)
        return LearnScrollPage(title: department.name, refresh: { await model.refreshAll() },
                               place: .route(.department(departmentID)),
                               companionAxes: chosen != nil || hasMargin(department) ? .horizontal : []) { layout, proxy in
            hero(department, standing: standing, layout: layout.column)
                .learnColumn(layout)
                .padding(.top, metrics.pageTop)

            if standing.isComplete {
                finished(department)
                    .learnColumn(layout)
                    .padding(.top, metrics.headingToContent)
            }

            modulesAndAside(department, standing: standing, layout: layout, chosen: chosen, proxy: proxy)
                .learnColumn(layout)
                .padding(.top, metrics.sectionGap)
        } companion: { layout in
            // iPhone Duo's trailing page: the chosen module's lessons, then the notes and the
            // sources, which are the department's aside anyway.
            VStack(alignment: .leading, spacing: 0) {
                Color.clear
                    .frame(height: 0)
                    .id(LearnAnchor.companionTop)
                if let chosen {
                    LearnModulePage(department: department, module: chosen)
                        .id(chosen.id)
                        .transition(.opacity)
                }
                if hasNotes(department) {
                    LearnFieldNotes(department: department)
                        .padding(.top, 44)
                }
                if !department.sources.isEmpty {
                    LearnDepartmentSources(department: department)
                        .padding(.top, 44)
                }
            }
            .learnColumn(layout)
            .padding(.top, metrics.pageTop)
        }
        .toolbar {
            ToolbarItem(placement: .primaryAction) {
                ShareLink(item: department.webURL, subject: Text(department.name),
                          message: Text(department.tagline ?? "Free FRC lessons on LearnFRC")) {
                    Label("Share", systemImage: "square.and.arrow.up")
                }
            }
        }
        .learnHandoff(department.webURL, place: .route(.department(departmentID)))
    }

    /// The module shown on the trailing page: the one picked, else the one holding the next
    /// lesson, else the first.
    private func chosenModule(in department: Department, standing: Standing) -> Module? {
        if let id = chosenModule, let module = department.modules.first(where: { $0.id == id }) {
            return module
        }
        if let next = standing.next, let module = department.modules.first(where: { $0.id == next.module.id }) {
            return module
        }
        return department.modules.first
    }

    private func hasNotes(_ department: Department) -> Bool {
        !department.whatYoullLearn.isEmpty || !department.tools.isEmpty || !department.prerequisites.isEmpty
    }

    private func hasMargin(_ department: Department) -> Bool {
        hasNotes(department) || !department.sources.isEmpty
    }

    // MARK: Hero

    /// The words (trail, h1, lead, the way in, the figures) with the department's still on
    /// the right five columns from 1024pt, or under the figures at 16:10 below that. Only
    /// Mechanical has one (`Still.department(_:)`); every other department gets its words on
    /// eight columns and no picture.
    @ViewBuilder
    private func hero(_ department: Department, standing: Standing, layout: LearnLayout) -> some View {
        let still = Still.department(department.slug)
        let words = heroWords(department, standing: standing, layout: layout)
        if layout.isSplit {
            let gap = metrics.cardGap
            if let still {
                HStack(alignment: .center, spacing: gap) {
                    words.frame(width: layout.split(7, gap: gap), alignment: .leading)
                    StillView(still, ratio: 4 / 5)
                        .frame(width: layout.split(5, gap: gap))
                }
            } else {
                words.frame(width: layout.contentWidth * 8 / 12, alignment: .leading)
            }
        } else {
            VStack(alignment: .leading, spacing: 0) {
                words
                if let still {
                    StillView(still, ratio: layout.stackedStillRatio)
                        .padding(.top, 32)
                }
            }
        }
    }

    private func heroWords(_ department: Department, standing: Standing, layout: LearnLayout) -> some View {
        let hours = LearnFormat.hours(fromMinutes: department.totalMinutes)
        return VStack(alignment: .leading, spacing: 0) {
            LearnTrail(parts: ["Guides", department.name])
            // Never split mid-word: at the largest sizes "Mechanical," alone is wider than a
            // phone, so the name steps down a size until its longest word fits.
            LearnWholeWords(text: department.name.undashed) { string in
                Text(string)
                    .lfText(.h1)
                    .fixedSize(horizontal: false, vertical: true)
            }
            .frame(maxWidth: 640, alignment: .leading)
            .padding(.top, 8)
            if let tagline = department.tagline, !tagline.isEmpty {
                LearnLede(Undash.plain(tagline))
                    .padding(.top, metrics.leadBelowH1)
            }
            ctaRow(department, standing: standing, layout: layout)
                .padding(.top, metrics.actionsBelowLead)
            // Every figure on this page, printed once: at 30 on a wide column, where 20 under
            // a 52pt heading read like table text.
            LearnFigureRule(figures: [
                ("Modules", department.modules.count.formatted(), nil),
                ("Lessons", department.lessonCount.formatted(), nil),
                ("Reading time", hours.formatted(), hours == 1 ? "hour" : "hours"),
                ("Done", "\(standing.percent)%", nil),
            ], layout: layout, size: layout.isRegular ? .l : .m)
            .padding(.top, metrics.sectionGap / 1.4)
        }
        // Held to the column: nothing in the words may widen it past the screen.
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    /// The way in (the screen's one go) and, for an account, the certificate.
    @ViewBuilder
    private func ctaRow(_ department: Department, standing: Standing, layout: LearnLayout) -> some View {
        let wide = layout.contentWidth >= LF.Metrics.regularColumn
        let buttons = Group {
            if let next = standing.next {
                NavigationLink(value: AppRoute.lesson(next.lesson.id)) {
                    HStack(spacing: 10) {
                        Text(standing.action)
                        PitArrow(.forward, size: 18)
                    }
                }
                .buttonStyle(PitButtonStyle(.go, fullWidth: !wide))
                .accessibilityLabel(standing.action)
                .accessibilityHint(next.lesson.title)
            }
            if account.isSignedIn {
                NavigationLink(value: AppRoute.certificate(department.id)) {
                    Text("Certificate")
                }
                .buttonStyle(PitButtonStyle(.line, fullWidth: !wide))
            }
        }
        if wide {
            ViewThatFits(in: .horizontal) {
                HStack(spacing: 12) { buttons }
                VStack(alignment: .leading, spacing: 12) { buttons }
            }
        } else {
            VStack(alignment: .leading, spacing: 12) { buttons }
        }
    }

    // MARK: Finished

    /// Every lesson done: the full ring, "Department finished", and the certificate.
    private func finished(_ department: Department) -> some View {
        HStack(alignment: .center, spacing: 20) {
            PitRing(value: 1, max: 1, size: 64, label: "Department finished")
            VStack(alignment: .leading, spacing: 2) {
                Text("Department finished")
                    .lfText(.h4)
                    .fixedSize(horizontal: false, vertical: true)
                if account.isSignedIn {
                    NavigationLink(value: AppRoute.certificate(department.id)) {
                        Text("View your certificate")
                    }
                    .buttonStyle(.textLinkGo)
                } else {
                    Text("Every lesson is done on this device.")
                        .lfText(.small)
                        .fixedSize(horizontal: false, vertical: true)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }

    // MARK: Progress stack

    /// Where am I this week, what do I press now, what's next to earn. Only for someone with
    /// progress to show; a reader with no history isn't shown empty slots.
    @ViewBuilder
    private func progressStack(_ standing: Standing, width: CGFloat, stacked: Bool) -> some View {
        let showResume = standing.done > 0 && !standing.isComplete && standing.next != nil
        let rhythm = account.isSignedIn ? progress.rhythm : nil
        let unlock = account.isSignedIn ? progress.nextUnlock : nil
        if showResume || rhythm != nil || unlock != nil {
            VStack(alignment: .leading, spacing: 16) {
                if showResume, let next = standing.next {
                    LearnResumeBar(location: next, kicker: "Pick up where you left off", action: "Continue",
                                   number: standing.nextNumber, stacked: stacked)
                }
                if let rhythm {
                    LearnWeekMeter(rhythm: rhythm, copy: progress.rhythmCopy, onDevice: progress.rhythmIsOnDevice)
                }
                if let unlock {
                    LearnNextUnlockCard(unlock: unlock, layout: LearnLayout.page(width))
                }
            }
        }
    }

    private func hasProgressStack(_ standing: Standing) -> Bool {
        (standing.done > 0 && !standing.isComplete && standing.next != nil)
            || (account.isSignedIn && (progress.rhythm != nil || progress.nextUnlock != nil))
    }

    // MARK: Modules, and the aside

    @ViewBuilder
    private func modulesAndAside(_ department: Department, standing: Standing, layout: LearnLayout,
                                 chosen: Module?, proxy: ScrollViewProxy) -> some View {
        if layout.role == .leadingPage {
            // iPhone Duo's leading page: the reader's week, then the modules to choose from.
            // The chosen one's lessons, the notes and the sources are on the next page.
            VStack(alignment: .leading, spacing: 0) {
                if hasProgressStack(standing) {
                    progressStack(standing, width: layout.contentWidth, stacked: false)
                        .padding(.bottom, metrics.sectionGap)
                }
                modulesHeader(department)
                LearnModuleIndex(department: department, selected: chosen?.id) { module in
                    choose(module, proxy: proxy)
                }
                .padding(.top, metrics.headingToContent)
            }
        } else if layout.isSplit {
            let aside = max(260, layout.contentWidth * 0.27)
            HStack(alignment: .top, spacing: 48) {
                VStack(alignment: .leading, spacing: 0) {
                    modulesHeader(department)
                    LearnModuleLog(department: department, layout: layout)
                        .padding(.top, metrics.headingToContent)
                    if !department.sources.isEmpty {
                        LearnDepartmentSources(department: department)
                            .padding(.top, metrics.sectionGap)
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                VStack(alignment: .leading, spacing: 40) {
                    progressStack(standing, width: aside, stacked: true)
                    if hasNotes(department) {
                        LearnFieldNotes(department: department)
                    }
                }
                .frame(width: aside, alignment: .leading)
                .padding(.top, 8)
            }
        } else {
            VStack(alignment: .leading, spacing: 0) {
                if hasProgressStack(standing) {
                    progressStack(standing, width: layout.contentWidth, stacked: false)
                        .frame(maxWidth: 720, alignment: .leading)
                        .padding(.bottom, metrics.sectionGap)
                }
                modulesHeader(department)
                LearnModuleLog(department: department, layout: layout)
                    .padding(.top, metrics.headingToContent)
                if hasNotes(department) {
                    Rule()
                        .padding(.top, metrics.sectionGap)
                    LearnFieldNotes(department: department)
                        .frame(maxWidth: 640, alignment: .leading)
                        .padding(.top, 40)
                }
                if !department.sources.isEmpty {
                    LearnDepartmentSources(department: department)
                        .padding(.top, metrics.sectionGap)
                }
            }
        }
    }

    private func modulesHeader(_ department: Department) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("Modules and lessons")
                .lfText(.h2)
                .fixedSize(horizontal: false, vertical: true)
            if let description = department.description, !description.isEmpty {
                Text(Undash.plain(description))
                    .lfText(.lead)
                    .fixedSize(horizontal: false, vertical: true)
                    .learnMeasure(62)
                    .padding(.top, 16)
            }
        }
    }

    /// Shows `module`'s lessons on the trailing page, from its top.
    private func choose(_ module: Module, proxy: ScrollViewProxy) {
        guard module.id != chosenModule else { return }
        Haptics.select()
        LF.Motion.perform(LF.Motion.reveal) {
            chosenModule = module.id
        }
        proxy.scrollTo(LearnAnchor.companionTop, anchor: .top)
    }
}

// MARK: - Notes

/// The department's aside: what you'll learn (with checks), the tools you'll touch (a muted
/// parts list) and what to know before you start (small LEDs), each under an h4.
struct LearnFieldNotes: View {
    let department: Department

    var body: some View {
        VStack(alignment: .leading, spacing: 40) {
            if !department.whatYoullLearn.isEmpty {
                section("What you'll learn") {
                    VStack(alignment: .leading, spacing: 12) {
                        ForEach(Array(department.whatYoullLearn.enumerated()), id: \.offset) { _, point in
                            HStack(alignment: .firstTextBaseline, spacing: 12) {
                                Image(systemName: "checkmark.circle")
                                    .font(.system(size: 17, weight: .medium))
                                    .foregroundStyle(LF.Palette.goInk)
                                    .accessibilityHidden(true)
                                    .alignmentGuide(.firstTextBaseline) { d in d[VerticalAlignment.center] + 5 }
                                line(Undash.plain(point), color: LF.Palette.ink)
                            }
                        }
                    }
                }
            }
            // A parts list: real part numbers ("REV Power Distribution Hub (PDH,
            // REV-11-1850)"), so they wrap rather than sit in chips that run off the column.
            if !department.tools.isEmpty {
                section("Tools you'll touch") {
                    VStack(alignment: .leading, spacing: 8) {
                        ForEach(Array(department.tools.enumerated()), id: \.offset) { _, tool in
                            line(Undash.plain(tool), color: LF.Palette.muted)
                        }
                    }
                }
            }
            if !department.prerequisites.isEmpty {
                section("Before you start") {
                    VStack(alignment: .leading, spacing: 10) {
                        ForEach(Array(department.prerequisites.enumerated()), id: \.offset) { _, prerequisite in
                            HStack(alignment: .firstTextBaseline, spacing: 12) {
                                LED(false, size: .small)
                                    .alignmentGuide(.firstTextBaseline) { d in d[VerticalAlignment.center] + 5 }
                                line(Undash.plain(prerequisite), color: LF.Palette.ink)
                            }
                        }
                    }
                }
            }
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel("About this department")
    }

    private func section<Content: View>(_ title: String, @ViewBuilder content: () -> Content) -> some View {
        VStack(alignment: .leading, spacing: 16) {
            Text(title)
                .lfText(.h4)
                .fixedSize(horizontal: false, vertical: true)
            content()
        }
    }

    private func line(_ text: String, color: Color) -> some View {
        LearnWholeWords(text: text) { string in
            Text(string)
                .font(LF.Fonts.body(15, relativeTo: .subheadline))
                .lineHeight(.multiple(factor: 1.4))
                .foregroundStyle(color)
                .fixedSize(horizontal: false, vertical: true)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

/// "Where this comes from": the department's sources as rows, the host beside each one and
/// the out arrow, the way a lesson lists its sources.
struct LearnDepartmentSources: View {
    let department: Department

    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("Where this comes from")
                .lfText(.h3)
                .fixedSize(horizontal: false, vertical: true)
            PitRows {
                ForEach(Array(department.sources.prefix(8).enumerated()), id: \.element.id) { _, source in
                    Link(destination: source.url) {
                        let title = LearnWholeWords(text: Undash.plain(source.title)) { string in
                            Text(string)
                                .font(LF.Fonts.body(15, weight: .medium, relativeTo: .subheadline))
                                .lineHeight(.multiple(factor: 1.35))
                                .foregroundStyle(LF.Palette.ink)
                                .multilineTextAlignment(.leading)
                                .fixedSize(horizontal: false, vertical: true)
                        }
                        HStack(alignment: .firstTextBaseline, spacing: 16) {
                            if dynamicTypeSize.isAccessibilitySize {
                                // The host under the title: beside it, a host held to one line
                                // was wider than a phone and pushed the whole page off screen.
                                VStack(alignment: .leading, spacing: 4) {
                                    title
                                    if let host = Self.host(source.url) {
                                        LearnWholeWordLabel(text: host)
                                    }
                                }
                                .frame(maxWidth: .infinity, alignment: .leading)
                            } else {
                                title
                                    .frame(maxWidth: .infinity, alignment: .leading)
                                if let host = Self.host(source.url) {
                                    LabelText(host)
                                        .fixedSize()
                                }
                            }
                            PitArrow(.out, size: 16)
                                .foregroundStyle(LF.Palette.muted)
                        }
                        .padding(.horizontal, 4)
                    }
                    .buttonStyle(.row)
                    .accessibilityHint("Opens in your browser")
                }
            }
            .padding(.top, 16)
        }
    }

    /// "docs.wpilib.org", without a leading "www.".
    static func host(_ url: URL) -> String? {
        guard let host = url.host(), !host.isEmpty else { return nil }
        return host.hasPrefix("www.") ? String(host.dropFirst(4)) : host
    }
}

// MARK: - Previews

#Preview("Department, iPhone", traits: .fixedLayout(width: 393, height: 2200)) {
    NavigationStack { DepartmentView(departmentID: PreviewData.department.id) }
        .appEnvironment(.preview)
}

#Preview("Department, iPhone, guest, dark", traits: .fixedLayout(width: 393, height: 2200)) {
    NavigationStack { DepartmentView(departmentID: PreviewData.businessDepartment.id) }
        .appEnvironment(.preview(signedIn: false, phase: .new))
        .environment(\.colorScheme, .dark)
}

#Preview("Department, iPad", traits: .fixedLayout(width: 1180, height: 2000)) {
    NavigationStack { DepartmentView(departmentID: PreviewData.department.id) }
        .appEnvironment(.preview(phase: .goalMet))
}

#Preview("Department, iPad, dark", traits: .fixedLayout(width: 834, height: 2000)) {
    NavigationStack { DepartmentView(departmentID: PreviewData.businessDepartment.id) }
        .appEnvironment(.preview)
        .environment(\.colorScheme, .dark)
}

#Preview("Department, iPhone, AX3", traits: .fixedLayout(width: 393, height: 3200)) {
    NavigationStack { DepartmentView(departmentID: PreviewData.department.id) }
        .appEnvironment(.preview)
        .dynamicTypeSize(.accessibility3)
}

#if DEBUG
#Preview("Department, Duo book", traits: .fixedLayout(width: 867, height: 2400)) {
    NavigationStack { DepartmentView(departmentID: PreviewData.department.id) }
        .appEnvironment(.preview)
        .previewFold(.previewBook)
}

#Preview("Department, Duo book, dark", traits: .duoBook) {
    NavigationStack { DepartmentView(departmentID: PreviewData.businessDepartment.id) }
        .appEnvironment(.preview(signedIn: false, phase: .new))
        .previewFold(.previewBook)
        .environment(\.colorScheme, .dark)
}
#endif
