#if DEBUG
import SwiftUI

/// Every Pit Lane primitive on one page (spec 4.31): the QA surface for the design kit, and a
/// quick check that the app still matches learnfrc.com after `gen-tokens.py` runs. DEBUG only.
///
/// Launch with `-LFDesignGallery all` (or one page's name, such as `buttons`) to open it in
/// place of the app, and `-LFGalleryAppearance light`, `dark` or `both` to pick the columns.
/// Headless screenshots go page by page, so each page fits about one iPhone screen.
struct DesignGalleryView: View {
    enum Appearance: String, CaseIterable, Identifiable {
        case light = "Light", dark = "Dark", both = "Both"
        var id: Self { self }
    }

    /// The gallery's pages, in order.
    enum Page: String, CaseIterable, Identifiable, Sendable {
        case colour, type, surfaces, bands, buttons, actions, segmented, fields, toggles,
             meters, rings, status, quiz, brand
        var id: Self { self }

        var title: String {
            switch self {
            case .colour: "Colour"
            case .type: "Type"
            case .surfaces: "Surfaces"
            case .bands: "Night band and stills"
            case .buttons: "Buttons"
            case .actions: "Text actions, rows and chips"
            case .segmented: "Segmented and tabs"
            case .fields: "Fields"
            case .toggles: "Checkbox, radio, switch, stepper"
            case .meters: "Meters"
            case .rings: "Rings, pips and lane"
            case .status: "Status"
            case .quiz: "Quiz options"
            case .brand: "Brand"
            }
        }
    }

    @State private var appearance: Appearance
    @State private var width: CGFloat = 0
    let pages: [Page]

    init(pages: [Page] = Page.allCases, appearance: Appearance = .both) {
        self.pages = pages
        _appearance = State(initialValue: appearance)
    }

    /// The gallery as the launch arguments ask for it (`-LFDesignGallery`, `-LFGalleryAppearance`),
    /// or nil when they don't.
    static var fromLaunchArguments: DesignGalleryView? {
        let defaults = UserDefaults.standard
        guard let request = defaults.string(forKey: "LFDesignGallery") else { return nil }
        let pages = Page(rawValue: request).map { [$0] } ?? Page.allCases
        let appearance = defaults.string(forKey: "LFGalleryAppearance")
            .flatMap { Appearance(rawValue: $0.capitalized) } ?? .both
        return DesignGalleryView(pages: pages, appearance: appearance)
    }

    var body: some View {
        ScrollView {
            switch appearance {
            case .both:
                if width >= 760 {
                    HStack(alignment: .top, spacing: 0) {
                        GalleryColumn(scheme: .light, pages: pages)
                        GalleryColumn(scheme: .dark, pages: pages)
                    }
                } else {
                    VStack(spacing: 0) {
                        GalleryColumn(scheme: .light, pages: pages)
                        GalleryColumn(scheme: .dark, pages: pages)
                    }
                }
            case .light:
                GalleryColumn(scheme: .light, pages: pages)
            case .dark:
                GalleryColumn(scheme: .dark, pages: pages)
            }
        }
        .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { width = $0 }
        .background {
            LF.Palette.ground
                .ignoresSafeArea()
                .environment(\.colorScheme, appearance == .dark ? .dark : .light)
        }
        .navigationTitle("Design")
        #if os(iOS)
        .navigationBarTitleDisplayMode(.inline)
        #endif
        .toolbar {
            ToolbarItem(placement: .principal) {
                Picker("Appearance", selection: $appearance) {
                    ForEach(Appearance.allCases) { Text($0.rawValue).tag($0) }
                }
                .pickerStyle(.segmented)
                .fixedSize()
            }
        }
        .tint(LF.Palette.tint)
    }
}

// MARK: - Column

private struct GalleryColumn: View {
    let scheme: ColorScheme
    let pages: [DesignGalleryView.Page]

    var body: some View {
        VStack(alignment: .leading, spacing: 40) {
            ForEach(pages) { page in
                VStack(alignment: .leading, spacing: 18) {
                    Text(page.title).lfText(.h2)
                    GalleryPage(page: page)
                }
            }
        }
        .padding(.horizontal, LF.Metrics.gutter)
        .padding(.vertical, 20)
        .frame(maxWidth: .infinity, alignment: .topLeading)
        .pitRootWidth()
        .background(LF.Palette.ground)
        .environment(\.colorScheme, scheme)
    }
}

private struct GalleryPage: View {
    let page: DesignGalleryView.Page

    var body: some View {
        switch page {
        case .colour: ColourSamples()
        case .type: TypeSamples()
        case .surfaces: SurfaceSamples()
        case .bands: BandSamples()
        case .buttons: ButtonSamples()
        case .actions: ActionSamples()
        case .segmented: SegmentedSamples()
        case .fields: FieldSamples()
        case .toggles: ToggleSamples()
        case .meters: MeterSamples()
        case .rings: RingSamples()
        case .status: StatusSamples()
        case .quiz: QuizSamples()
        case .brand: BrandSamples()
        }
    }
}

private struct Caption: View {
    let text: String
    init(_ text: String) { self.text = text }
    var body: some View { LabelText(text) }
}

// MARK: - Colour

private struct ColourSamples: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.colorSchemeContrast) private var contrast

    private static let swatches: [(String, PitTokens.Swatch)] = [
        ("ground", PitTokens.Swatches.ground), ("surface", PitTokens.Swatches.surface),
        ("sunk", PitTokens.Swatches.sunk), ("line", PitTokens.Swatches.line),
        ("lineStrong", PitTokens.Swatches.lineStrong), ("edge", PitTokens.Swatches.edge),
        ("ink", PitTokens.Swatches.ink), ("muted", PitTokens.Swatches.muted),
        ("go", PitTokens.Swatches.go), ("goStep", PitTokens.Swatches.goStep),
        ("onGo", PitTokens.Swatches.onGo), ("goInk", PitTokens.Swatches.goInk),
        ("goSoft", PitTokens.Swatches.goSoft), ("stop", PitTokens.Swatches.stop),
        ("onStop", PitTokens.Swatches.onStop), ("stopSoft", PitTokens.Swatches.stopSoft),
        ("stopRing", PitTokens.Swatches.stopRing), ("onInk", PitTokens.Swatches.onInk),
        ("inkHover", PitTokens.Swatches.inkHover), ("lineHover", PitTokens.Swatches.lineHover),
        ("night", PitTokens.Swatches.night), ("night2", PitTokens.Swatches.night2),
        ("nightLine", PitTokens.Swatches.nightLine), ("nightMuted", PitTokens.Swatches.nightMuted),
        ("nightText", PitTokens.Swatches.nightText), ("photoWell", PitTokens.Swatches.photoWell),
        ("tint", PitTokens.Swatches.tint), ("sidebarTint", PitTokens.Swatches.sidebarTint),
    ]

    private func hex(_ swatch: PitTokens.Swatch) -> String {
        let c = swatch.pick(dark: scheme == .dark, highContrast: contrast == .increased)
        return String(format: "#%02X%02X%02X", Int((c.red * 255).rounded()), Int((c.green * 255).rounded()), Int((c.blue * 255).rounded()))
    }

    var body: some View {
        LazyVGrid(columns: [GridItem(.flexible(), spacing: 12), GridItem(.flexible(), spacing: 12)], alignment: .leading, spacing: 10) {
            ForEach(Self.swatches, id: \.0) { name, swatch in
                HStack(spacing: 10) {
                    RoundedRectangle(cornerRadius: LF.Radius.micro, style: .continuous)
                        .fill(Color.pit(swatch, name: name))
                        .overlay {
                            RoundedRectangle(cornerRadius: LF.Radius.micro, style: .continuous)
                                .strokeBorder(LF.Palette.line, lineWidth: 1)
                        }
                        .frame(width: 32, height: 32)
                    VStack(alignment: .leading, spacing: 0) {
                        Text(name).lfText(.label, color: LF.Palette.ink)
                        Text(hex(swatch)).font(LF.Fonts.code(.caption)).foregroundStyle(LF.Palette.muted)
                    }
                }
            }
        }
    }
}

// MARK: - Type

private struct TypeSamples: View {
    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            ForEach(LF.TextRole.allCases, id: \.self) { role in
                HStack(alignment: .firstTextBaseline, spacing: 10) {
                    Text(sample(role)).lfText(role)
                    Spacer(minLength: 4)
                    Caption("\(String(describing: role)) \(Int(role.compact))")
                }
            }
        }
    }

    private func sample(_ role: LF.TextRole) -> String {
        switch role {
        case .figureXL, .figureL, .figure: "1,284"
        case .figureUnit: "lb·in"
        case .code: "drive.arcade(x, z)"
        case .h1, .h2, .lessonTitle: "Pit lane"
        default: "Build the robot"
        }
    }
}

// MARK: - Surfaces

private struct SurfaceSamples: View {
    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            PitCard {
                Text("A card").lfText(.h4)
                Text("Surface, a 1pt line, radius 22, no shadow at rest.").lfText(.small).padding(.top, 4)
            }
            HStack(spacing: 12) {
                Button {} label: {
                    PitCard(linked: true, arrow: true) {
                        Text("Linked tile").lfText(.h5)
                        Text("Hover lifts it").lfText(.small).padding(.top, 2)
                    }
                }
                .buttonStyle(.tile)
                Button {} label: {
                    PitCard(linked: true, tone: .ink, arrow: true) {
                        Text("Ink tile").lfText(.h5, color: LF.Palette.onInk)
                        Text("One per grid").font(LF.Fonts.body(14)).foregroundStyle(LF.Palette.nightMuted).padding(.top, 2)
                    }
                }
                .buttonStyle(.tile)
            }
            PitFrame(title: "This week", note: "3 of 5") {
                Text("A frame's body holds wells, figures and controls.").lfText(.body)
            } footer: {
                LabelText("Updated today")
                Spacer()
                Button("See all") {}.buttonStyle(.lineSmall)
            }
            PitWell(led: .on) {
                Text("A well with a lit LED. Wells sit in cards and frames.")
            }
            PitEmptyState(title: "No bookmarks yet",
                          message: "Save a lesson and it shows up here.",
                          actionTitle: "Browse the guides") {}
        }
    }
}

private struct BandSamples: View {
    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            NightBand(bleed: LF.Metrics.gutter) {
                Text("Every job on a team").lfText(.h3)
                Text("A night band for the one moment that stands apart.").lfText(.small)
                HStack {
                    Button("Start learning") {}.buttonStyle(.go)
                    Button("Browse") {}.buttonStyle(.line)
                }
            }
            NightBand(still: .robotOnField, tint: 0.35, bleed: LF.Metrics.gutter) {
                Text("With a still").lfText(.h4)
                Text("Compact puts the photo on top at 16:10.").lfText(.small)
            }
            HStack(alignment: .top, spacing: 12) {
                StillView(.robotMechanism, ratio: 4 / 3)
                StillView(.robotOnField, ratio: 16 / 10)
            }
        }
    }
}

// MARK: - Buttons

private struct ButtonSamples: View {
    private let variants: [(String, PitButtonStyle.Variant)] = [
        ("Go", .go), ("Ink", .ink), ("Line", .line), ("Ghost", .ghost), ("Danger", .danger),
    ]

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            ForEach(variants, id: \.0) { name, variant in
                HStack(spacing: 8) {
                    Button("\(name)") {}.buttonStyle(PitButtonStyle(variant, size: .small))
                    Button("\(name)") {}.buttonStyle(PitButtonStyle(variant))
                    Button {} label: { Image(systemName: "plus") }
                        .buttonStyle(PitButtonStyle(variant, size: .icon))
                        .accessibilityLabel("Add")
                }
            }
            Button {} label: { Label("Next lesson", systemImage: "arrow.right") }
                .buttonStyle(.goLargeFull)
            HStack(spacing: 8) {
                Button("Disabled") {}.buttonStyle(.ink).disabled(true)
                Button("Disabled") {}.buttonStyle(.line).disabled(true)
            }
            NightBand(bleed: LF.Metrics.gutter) {
                HStack(spacing: 8) {
                    Button("Ink") {}.buttonStyle(.ink)
                    Button("Night") {}.buttonStyle(.night)
                    Button("Off") {}.buttonStyle(.ink).disabled(true)
                }
            }
            Caption("Focus rings show with a hardware keyboard.")
        }
    }
}

// MARK: - Actions

private struct ActionSamples: View {
    @State private var mech = true
    @State private var cad = false

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            HStack(spacing: 18) {
                Button("Read more") {}.buttonStyle(.textLink)
                Button("Open") {}.buttonStyle(.textLinkGo)
                Button("Skip") {}.buttonStyle(.textLinkMuted)
            }
            PitRows {
                row("Wiring a CAN bus", meta: "8 min", done: true)
                row("Picking a motor controller", meta: "6 min", done: false)
            }
            HStack(spacing: 6) {
                PitChip("Team 254")
                PitChip("Abbr.", tone: .line)
                PitChip("Done", tone: .go)
            }
            HStack(spacing: 6) {
                PitChip("Blocked", tone: .stop, led: true)
                PitChip("You", tone: .ink)
                PitChip("Mentor", systemImage: "person")
            }
            HStack(spacing: 8) {
                Toggle(isOn: $mech) { Text("Mechanical") }.toggleStyle(.filterChip)
                Toggle(isOn: $cad) { Text("CAD") }.toggleStyle(.filterChip)
            }
        }
    }

    private func row(_ title: String, meta: String, done: Bool) -> some View {
        Button {} label: {
            HStack(spacing: 14) {
                LED(done)
                VStack(alignment: .leading, spacing: 2) {
                    Text(title).font(LF.Fonts.body(16, weight: .medium, relativeTo: .callout))
                    Text(meta).lfText(.small)
                }
                Spacer()
                PitArrow().foregroundStyle(LF.Palette.muted)
            }
            .padding(.horizontal, 8)
        }
        .buttonStyle(.row)
    }
}

// MARK: - Segmented

private struct SegmentedSamples: View {
    @State private var board = "weekly"
    @State private var unit = "in"
    @State private var tab = 0

    var body: some View {
        VStack(alignment: .leading, spacing: 18) {
            PitSegmented(selection: $board, options: [("weekly", "This week"), ("all", "All time"), ("teams", "Teams")],
                         mode: .tabs, label: "Leaderboard")
            PitSegmented(selection: $unit, options: [("in", "Inches"), ("mm", "Millimetres")], mode: .radio, label: "Units")
            NightBand(bleed: LF.Metrics.gutter) {
                PitSegmented(selection: $board, options: [("weekly", "This week"), ("all", "All time")], label: "On night")
            }
            PitTabs(selection: $tab, tabs: [(0, "Overview"), (1, "Lessons"), (2, "Videos")])
        }
    }
}

// MARK: - Fields

private struct FieldSamples: View {
    @State private var name = "jahaan"
    @State private var team = "58355"
    @State private var password = "hunter22"
    @State private var bio = ""
    @State private var role = "Student"

    var body: some View {
        VStack(alignment: .leading, spacing: 20) {
            PitTextField("Username", text: $name, hint: "Letters, numbers and underscores.", limit: 20)
            PitTextField("Team number", text: $team, error: "Team numbers are 1 to 5 digits.")
            PitTextField("Password", text: $password, secure: true)
            VStack(alignment: .leading, spacing: 6) {
                FieldLabel("Focused")
                TextField("Focused", text: $bio, prompt: Text("Placeholder").foregroundStyle(LF.Palette.muted))
                    .pitField(focused: true)
            }
            VStack(alignment: .leading, spacing: 6) {
                FieldLabel("Disabled")
                TextField("Disabled", text: .constant("Can't change this")).pitField().disabled(true)
            }
            VStack(alignment: .leading, spacing: 6) {
                FieldLabel("Role")
                PitMenuField(role) {
                    Button("Student") { role = "Student" }
                    Button("Mentor") { role = "Mentor" }
                }
            }
            PitNotice(kind: .error, title: "Couldn't sign in", message: "That email and password don't match.") {
                Button("Try again") {}
            }
        }
    }
}

// MARK: - Toggles

private struct ToggleSamples: View {
    @State private var agree = true
    @State private var news = false
    @State private var reason = 0
    @State private var reminders = true
    @State private var off = false
    @State private var goal = 5
    @State private var open = true

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            Toggle("I agree to the terms", isOn: $agree).toggleStyle(.pitCheckbox)
            Toggle("Send me the newsletter", isOn: $news).toggleStyle(.pitCheckbox)
            Toggle("Spam", isOn: Binding(get: { reason == 0 }, set: { if $0 { reason = 0 } })).toggleStyle(.pitRadio)
            Toggle("Harassment", isOn: Binding(get: { reason == 1 }, set: { if $0 { reason = 1 } })).toggleStyle(.pitRadio)
            Toggle("Daily reminder", isOn: $reminders).toggleStyle(.pitSwitch)
            Toggle("Weekly email", isOn: $off).toggleStyle(.pitSwitch)
            PitStepper(value: $goal, range: 1...7, label: "Lessons a week")
            PitDisclosureRow(title: "Sources and assumptions", isOpen: $open, trailing: "3")
            if open {
                Text("Values from the vendor's datasheet at 12 V.").lfText(.small)
                    .transition(.opacity)
            }
        }
    }
}

// MARK: - Progress

private struct MeterSamples: View {
    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            ForEach([MeterView.Style.slim, .regular, .large], id: \.self) { style in
                VStack(alignment: .leading, spacing: 10) {
                    MeterView(value: 0, style: style)
                    MeterView(value: 0.4, label: "Progress", style: style)
                    MeterView(value: 1, label: "This week", valueText: "5 of 5", style: style)
                }
            }
        }
    }
}

private struct RingSamples: View {
    @State private var fresh = 0

    var body: some View {
        VStack(alignment: .leading, spacing: 18) {
            HStack(spacing: 16) {
                PitRing(value: 0, max: 100, label: "Empty")
                PitRing(value: 60, max: 100, label: "Lesson") {
                    Text("60%").font(LF.Fonts.display(15, relativeTo: .callout).monospacedDigit())
                }
                PitRing(value: 100, max: 100, label: "Done")
                PitRing(value: 100, max: 100, size: 56, label: "Fresh", fresh: true).id(fresh)
            }
            Button("Fill again") { fresh += 1 }.buttonStyle(.lineSmall)
            PitPips(count: 20, on: 7, columns: 10)
            QuizPips(states: [.right, .wrong, .now, .idle, .idle])
            PitLane(steps: [
                .init(title: "What FRC is", detail: "Getting started", lit: true, word: "Done"),
                .init(title: "Your first robot", detail: "Mechanical and build", lit: true, word: "Next"),
                .init(title: "Wiring basics", detail: "Electrical and wiring"),
            ])
        }
    }
}

// MARK: - Status

private struct StatusSamples: View {
    @State private var on = true
    @State private var confetti = 0

    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            HStack(spacing: 18) {
                LED(false)
                LED(true)
                LED(true, tone: .stop)
                LED(true, pulse: true)
                LED(true, size: .small)
                LED(on)
                Button(on ? "Turn off" : "Turn on") { on.toggle() }.buttonStyle(.ghostSmall)
            }
            HStack(spacing: 16) {
                DoneMark(title: "Done", caption: "Finished today")
                CheckGlyph()
            }
            VStack(alignment: .leading, spacing: 8) {
                SkeletonBlock(height: 22, width: 220)
                SkeletonBlock()
                SkeletonBlock(height: 64)
            }
            PitNotice(kind: .offline, title: "You're offline", message: "Showing the copy saved on this device.")
            PitNotice(kind: .info, title: "Saved", message: "It's in your bookmarks.", lit: true)
            HStack {
                Button("Finish the quiz") { confetti += 1 }.buttonStyle(.go)
                Spacer()
            }
            .overlay { PitConfetti(trigger: confetti) }
        }
    }
}

// MARK: - Quiz

private struct QuizSamples: View {
    private let states: [(String, QuizOptionState, String)] = [
        ("A", .idle, "A gear ratio of 10:1"),
        ("B", .picked, "Picked, not checked yet"),
        ("C", .right, "The right answer"),
        ("D", .wrong, "A wrong answer"),
        ("E", .dimmed, "Another option once checked"),
    ]

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("Which ratio gives the most torque?").lfText(.quizQuestion)
            ForEach(states, id: \.0) { letter, state, text in
                Button {} label: { Text(text) }
                    .buttonStyle(QuizOptionStyle(letter: letter, state: state))
            }
            PitWell {
                Text("\(Text("Right.").fontWeight(.semibold)) More reduction trades speed for torque.")
            }
        }
    }
}

// MARK: - Brand

private struct BrandSamples: View {
    var body: some View {
        VStack(alignment: .leading, spacing: 18) {
            Wordmark(height: 28, label: "LearnFRC")
            NightBand(bleed: LF.Metrics.gutter) {
                Wordmark(height: 28)
            }
            LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 8), count: 4), spacing: 12) {
                ForEach(BrandPaths.Pictogram.allCases, id: \.self) { picto in
                    VStack(spacing: 4) {
                        DeptPictogram(slug: picto.rawValue, size: 44)
                        Text(picto.rawValue).font(LF.Fonts.body(10)).foregroundStyle(LF.Palette.muted).lineLimit(1)
                    }
                }
            }
            HStack(alignment: .bottom, spacing: 10) {
                ForEach([36.0, 40, 44, 48, 64, 80], id: \.self) { size in
                    InitialsAvatar(name: "Ada Lovelace", size: size)
                }
            }
        }
    }
}

// MARK: - Previews

#Preview("Gallery, iPhone") {
    NavigationStack { DesignGalleryView(appearance: .light) }
}

#Preview("Gallery, iPhone, dark") {
    NavigationStack { DesignGalleryView(appearance: .dark) }
}

#Preview("Gallery, iPad", traits: .landscapeLeft) {
    NavigationStack { DesignGalleryView(appearance: .both) }
}

#Preview("Gallery, AX2") {
    NavigationStack { DesignGalleryView(appearance: .light) }
        .dynamicTypeSize(.accessibility2)
}

#Preview("Gallery, AX5") {
    NavigationStack { DesignGalleryView(appearance: .light) }
        .dynamicTypeSize(.accessibility5)
}
#endif
