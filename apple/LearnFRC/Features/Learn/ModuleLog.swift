import SwiftUI

/// A department's modules as the site's accordion (`DepartmentModules`): each module is a row
/// with its LED (lit once every lesson in it is done), its title, how far in the reader is, a
/// meter on a wide column and a caret, and it opens into the overview link and the list of its
/// lessons. The first module starts open.
struct LearnModuleLog: View {
    let department: Department
    let layout: LearnLayout

    @State private var open: Set<UUID>
    /// The department `open` was kept for. A view reused for another department starts
    /// again from its first module rather than from the last one's choices.
    @State private var openDepartment: UUID
    @Environment(ProgressStore.self) private var progress
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

    init(department: Department, layout: LearnLayout) {
        self.department = department
        self.layout = layout
        _open = State(initialValue: Self.firstOpen(department))
        _openDepartment = State(initialValue: department.id)
    }

    private static func firstOpen(_ department: Department) -> Set<UUID> {
        Set(department.modules.prefix(1).map(\.id))
    }

    /// The modules showing their lessons in this department.
    private var openModules: Set<UUID> {
        openDepartment == department.id ? open : Self.firstOpen(department)
    }

    /// Prerequisite modules read `pre`; the rest are numbered 1..N.
    static func numbers(in department: Department) -> [UUID: String] {
        var labels: [UUID: String] = [:]
        var n = 0
        for module in department.modules {
            if module.isPrerequisite {
                labels[module.id] = "pre"
            } else {
                n += 1
                labels[module.id] = "\(n)"
            }
        }
        return labels
    }

    /// "Module 2. 3 of 5 lessons done", or "Recommended first. ..." for a prerequisite.
    static func standing(isPre: Bool, number: String, done: Int, total: Int) -> String {
        "\(isPre ? "Recommended first." : "Module \(number).") \(done) of \(LearnFormat.plural(total, "lesson", "lessons")) done"
    }

    var body: some View {
        let numbers = Self.numbers(in: department)
        VStack(alignment: .leading, spacing: 0) {
            Rule()
            ForEach(department.modules) { module in
                moduleSection(module, number: numbers[module.id] ?? "")
            }
        }
    }

    // MARK: A module

    private func moduleSection(_ module: Module, number: String) -> some View {
        let isOpen = openModules.contains(module.id)
        let counts = progress.moduleProgress(module)
        let isPre = module.isPrerequisite

        return VStack(alignment: .leading, spacing: 0) {
            Button {
                toggle(module.id)
            } label: {
                header(module, number: number, isPre: isPre, isOpen: isOpen,
                       done: counts.done, total: counts.total)
            }
            .buttonStyle(LearnWashButtonStyle())
            // A disclosure the way iOS reads one: what the row is, then its state as the
            // value ("Collapsed" / "Expanded"), then what activating it does. The caret is
            // drawn, not read, so the state isn't spoken twice.
            .accessibilityLabel("\(isPre ? "Start here: \(module.title)" : "Module \(number): \(module.title)"), \(counts.done) of \(LearnFormat.plural(counts.total, "lesson", "lessons")) done")
            .accessibilityValue(isOpen ? "Expanded" : "Collapsed")
            .accessibilityHint(isOpen ? "Hides this module's lessons" : "Shows this module's lessons")
            .accessibilityAddTraits(.isHeader)

            if isOpen {
                panel(module, number: number, isPre: isPre)
                    .transition(.opacity)
            }
            Rule()
        }
    }

    /// The LED, the title with its "Start here" chip and its count, the meter on a wide column
    /// and the caret. At the accessibility sizes the meter goes under the title, so the title
    /// gets the full width instead of a column a few letters wide ("Cultur / e, Team / s").
    private func header(_ module: Module, number: String, isPre: Bool, isOpen: Bool,
                        done: Int, total: Int) -> some View {
        let complete = total > 0 && done >= total
        let titleBlock = VStack(alignment: .leading, spacing: 4) {
            LearnWholeWords(text: module.title) { string in
                Text(string)
                    .font(LF.Fonts.display(19, relativeTo: .title3))
                    .tracking(19 * -0.01)
                    .lineHeight(.multiple(factor: 1.25))
                    .foregroundStyle(LF.Palette.ink)
                    .multilineTextAlignment(.leading)
                    .fixedSize(horizontal: false, vertical: true)
            }
            if isPre {
                PitChip("Start here", tone: .go)
            }
            Text(Self.standing(isPre: isPre, number: number, done: done, total: total))
                .lfText(.small)
                .multilineTextAlignment(.leading)
                .fixedSize(horizontal: false, vertical: true)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        let meter = MeterBar(fraction: total > 0 ? Double(done) / Double(total) : 0, style: .slim)
        let caret = Image(systemName: "chevron.down")
            .font(.system(size: 15, weight: .medium))
            .foregroundStyle(LF.Palette.muted)
            .rotationEffect(.degrees(isOpen ? 180 : 0))
            .animation(reduceMotion ? nil : LF.Motion.indicator, value: isOpen)
            .frame(width: LF.Metrics.tap, height: LF.Metrics.tap)
            .accessibilityHidden(true)

        return HStack(alignment: .center, spacing: 16) {
            LED(complete)
                .frame(maxHeight: .infinity, alignment: .top)
                .padding(.top, 7)
            if dynamicTypeSize.isAccessibilitySize {
                VStack(alignment: .leading, spacing: 10) {
                    titleBlock
                    if layout.isRegular {
                        meter.frame(maxWidth: 200)
                    }
                }
            } else {
                titleBlock
                if layout.isRegular {
                    meter.frame(width: 96)
                }
            }
            caret
        }
        .padding(.vertical, 16)
        .frame(minHeight: 72)
        .contentShape(Rectangle())
    }

    // MARK: The open panel

    private func panel(_ module: Module, number: String, isPre: Bool) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            if let overview = module.overview, !overview.isEmpty {
                Text(HomeCopy.plain(overview))
                    .font(LF.Fonts.body(15, relativeTo: .subheadline))
                    .lineHeight(.multiple(factor: 1.45))
                    .foregroundStyle(LF.Palette.muted)
                    .fixedSize(horizontal: false, vertical: true)
                    .learnMeasure(62)
            }
            NavigationLink(value: AppRoute.module(module.id)) {
                Text("Read the module overview")
            }
            .buttonStyle(.textLinkGo)
            .padding(.top, 4)

            PitRows {
                ForEach(Array(module.lessons.enumerated()), id: \.element.id) { index, lesson in
                    LearnModuleLessonRow(lesson: lesson, label: "\(isPre ? "P" : number).\(index + 1)")
                }
            }
            .padding(.top, 8)
        }
        .padding(.leading, layout.isRegular ? 28 : 0)
        .padding(.bottom, 24)
    }

    private func toggle(_ id: UUID) {
        Haptics.select()
        LF.Motion.perform(LF.Motion.accordion) {
            var modules = openModules
            if modules.contains(id) { modules.remove(id) } else { modules.insert(id) }
            open = modules
            openDepartment = department.id
        }
    }
}

/// One lesson in a module's list: a small LED (lit when it's done, and only then), the
/// title, "Saved, will sync" when it is waiting to sync, and its minutes on the right. At the
/// accessibility sizes the minutes go under the title, so the title isn't squeezed into a
/// column two letters wide.
struct LearnModuleLessonRow: View {
    let lesson: LessonSummary
    /// Its number in the department ("2.3"), for VoiceOver.
    let label: String

    @Environment(ProgressStore.self) private var progress
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

    var body: some View {
        let done = progress.isCompleted(lesson.id)
        let pending = progress.isPending(lesson.id)
        let title = LearnWholeWords(text: lesson.title) { string in
            Text(string)
                .font(LF.Fonts.body(16, weight: .medium, relativeTo: .callout))
                .lineHeight(.multiple(factor: 1.35))
                .foregroundStyle(LF.Palette.ink)
                .multilineTextAlignment(.leading)
                .fixedSize(horizontal: false, vertical: true)
        }
        let minutes = lesson.estimatedMinutes > 0 ? "\(lesson.estimatedMinutes) min" : nil
        NavigationLink(value: AppRoute.lesson(lesson.id)) {
            HStack(alignment: .firstTextBaseline, spacing: 12) {
                LED(done, size: .small)
                    .alignmentGuide(.firstTextBaseline) { d in d[VerticalAlignment.center] + 4 }
                VStack(alignment: .leading, spacing: 4) {
                    title
                    if pending {
                        PitChip("Saved, will sync")
                    }
                    if dynamicTypeSize.isAccessibilitySize, let minutes {
                        LabelText(minutes)
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                if !dynamicTypeSize.isAccessibilitySize, let minutes {
                    LabelText(minutes)
                        .fixedSize()
                }
            }
            .padding(.horizontal, 4)
        }
        .buttonStyle(.row)
        .accessibilityLabel("Lesson \(label): \(lesson.title)")
        .accessibilityValue(LearnFormat.lessonState(done: done, pending: pending, minutes: lesson.estimatedMinutes))
    }
}

// MARK: - Two pages

/// The department's modules as a list to choose from, on iPhone Duo's leading page: picking
/// one shows its lessons on the next page (`LearnModulePage`). Each row is the accordion's
/// header without the caret: the LED (lit when the module is done, and only then), the title
/// and its count. The chosen one is marked three ways (a `goSoft` fill, a 600 title and the
/// words "Lessons on the next page"), so the state never rests on colour alone.
struct LearnModuleIndex: View {
    let department: Department
    let selected: UUID?
    let onSelect: (Module) -> Void

    @Environment(ProgressStore.self) private var progress

    var body: some View {
        let numbers = LearnModuleLog.numbers(in: department)
        VStack(alignment: .leading, spacing: 0) {
            Rule()
            ForEach(department.modules) { module in
                row(module, number: numbers[module.id] ?? "")
                Rule()
            }
        }
    }

    private func row(_ module: Module, number: String) -> some View {
        let isSelected = module.id == selected
        let counts = progress.moduleProgress(module)
        let isPre = module.isPrerequisite
        let complete = counts.total > 0 && counts.done >= counts.total
        let titleBlock = VStack(alignment: .leading, spacing: 4) {
            LearnWholeWords(text: module.title) { string in
                Text(string)
                    .font(isSelected
                          ? LF.Fonts.body(18, weight: .semibold, relativeTo: .title3)
                          : LF.Fonts.display(19, relativeTo: .title3))
                    .lineHeight(.multiple(factor: 1.25))
                    .foregroundStyle(LF.Palette.ink)
                    .multilineTextAlignment(.leading)
                    .fixedSize(horizontal: false, vertical: true)
            }
            if isPre {
                PitChip("Start here", tone: .go)
            }
            Text(LearnModuleLog.standing(isPre: isPre, number: number, done: counts.done, total: counts.total))
                .lfText(.small)
                .multilineTextAlignment(.leading)
                .fixedSize(horizontal: false, vertical: true)
            if isSelected {
                LabelText("Lessons on the next page", color: LF.Palette.ink)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)

        return Button {
            onSelect(module)
        } label: {
            HStack(alignment: .top, spacing: 14) {
                LED(complete)
                    .padding(.top, 7)
                titleBlock
                PitArrow(.forward)
                    .foregroundStyle(isSelected ? LF.Palette.ink : LF.Palette.muted)
                    .padding(.top, 4)
            }
            .padding(.vertical, 16)
            .padding(.horizontal, 12)
            .background {
                if isSelected {
                    RoundedRectangle(cornerRadius: LF.Radius.s, style: .continuous)
                        .fill(LF.Palette.goSoft)
                }
            }
            .frame(minHeight: LF.Metrics.tap)
            .contentShape(Rectangle())
        }
        .buttonStyle(LearnWashButtonStyle())
        .accessibilityLabel("\(isPre ? "Start here: \(module.title)" : "Module \(number): \(module.title)"), \(counts.done) of \(LearnFormat.plural(counts.total, "lesson", "lessons")) done")
        .accessibilityAddTraits(isSelected ? .isSelected : [])
        .accessibilityHint(isSelected ? "Its lessons are on the next page" : "Shows its lessons on the next page")
    }
}

/// One module's lessons as a page of their own: iPhone Duo's trailing page beside the
/// department's list of modules (`LearnModuleIndex`). Where the module sits, its name, how
/// far in the reader is, the overview, the way to the module's own page, and the lessons.
struct LearnModulePage: View {
    let department: Department
    let module: Module

    @Environment(ProgressStore.self) private var progress

    var body: some View {
        let number = LearnModuleLog.numbers(in: department)[module.id] ?? ""
        let isPre = module.isPrerequisite
        let counts = progress.moduleProgress(module)
        VStack(alignment: .leading, spacing: 0) {
            LearnWholeWords(text: module.title) { string in
                Text(string)
                    .lfTitle(.h2)
                    .fixedSize(horizontal: false, vertical: true)
            }
            if isPre {
                PitChip("Start here", tone: .go)
                    .padding(.top, 10)
            }
            MeterView(value: counts.total > 0 ? Double(counts.done) / Double(counts.total) : 0,
                      label: isPre ? "Recommended first" : "Module \(number) of \(department.modules.count)",
                      valueText: "\(counts.done) of \(counts.total) done")
                .padding(.top, 16)
            if let overview = module.overview, !overview.isEmpty {
                Text(HomeCopy.plain(overview))
                    .font(LF.Fonts.body(15, relativeTo: .subheadline))
                    .lineHeight(.multiple(factor: 1.45))
                    .foregroundStyle(LF.Palette.muted)
                    .fixedSize(horizontal: false, vertical: true)
                    .learnMeasure(62)
                    .padding(.top, 16)
            }
            NavigationLink(value: AppRoute.module(module.id)) {
                Text("Read the module overview")
            }
            .buttonStyle(.textLinkGo)
            .padding(.top, 4)

            if module.lessons.isEmpty {
                PitEmptyState(title: "No lessons here yet",
                              message: "This module has no published lessons yet. The rest of the department is ready to read.")
                    .padding(.top, 14)
            } else {
                PitRows {
                    ForEach(Array(module.lessons.enumerated()), id: \.element.id) { index, lesson in
                        LearnModuleLessonRow(lesson: lesson, label: "\(isPre ? "P" : number).\(index + 1)")
                    }
                }
                .padding(.top, 10)
            }
        }
        .accessibilityElement(children: .contain)
    }
}

/// A full-width disclosure or chooser row: `sunk` at 40% under a pointer (70% while held),
/// radius 10, no slide (it doesn't go anywhere, it opens), and the keyboard focus ring.
struct LearnWashButtonStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        LearnWashButton(configuration: configuration)
    }
}

private struct LearnWashButton: View {
    let configuration: ButtonStyleConfiguration
    @State private var isHovering = false
    @Environment(\.isFocused) private var isFocused
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    private var wash: Double {
        if configuration.isPressed { return 0.7 }
        return isHovering ? 0.4 : 0
    }

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: LF.Radius.s, style: .continuous)
        configuration.label
            .foregroundStyle(LF.Palette.ink)
            .environment(\.pitHovered, isHovering)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background { shape.fill(LF.Palette.sunk.opacity(wash)) }
            .overlay {
                if isFocused {
                    shape.inset(by: 2).strokeBorder(LF.Palette.goInk, lineWidth: 2)
                }
            }
            .contentShape(Rectangle())
            .onHover { isHovering = $0 }
            #if os(iOS)
            .hoverEffectDisabled()
            #endif
            .focusEffectDisabled()
            .animation(reduceMotion ? nil : (isHovering ? LF.Motion.hoverIn : LF.Motion.hoverOut), value: isHovering)
    }
}

#Preview("Module log, iPhone", traits: .fixedLayout(width: 393, height: 1100)) {
    NavigationStack {
        ScrollView {
            LearnModuleLog(department: PreviewData.department, layout: LearnLayout(width: 393))
                .learnColumn(LearnLayout(width: 393))
                .padding(.vertical, 20)
        }
        .groundBackground()
    }
    .appEnvironment(.preview)
}

#Preview("Module log, iPad, dark", traits: .fixedLayout(width: 834, height: 1000)) {
    NavigationStack {
        ScrollView {
            LearnModuleLog(department: PreviewData.businessDepartment, layout: LearnLayout(width: 834))
                .learnColumn(LearnLayout(width: 834))
                .padding(.vertical, 20)
        }
        .groundBackground()
    }
    .appEnvironment(.preview)
    .environment(\.colorScheme, .dark)
}
