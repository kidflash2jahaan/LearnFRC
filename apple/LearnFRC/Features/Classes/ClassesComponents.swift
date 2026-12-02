import SwiftUI

// Live classes, the pieces other screens place: the Home card (`HomeLiveClassesCard`) and
// "Teach a live class" on the Apply screen (`ClassesTeachCard`), plus the row, the words and the
// Safari hand-off the classes list uses (`ClassesListView`). Each piece shows nothing until the
// site has said classes are open (`ClassesStore.isVisible`). Classes themselves are joined on
// learnfrc.com: every class opens in Safari, where the site's account, age step, parent OK and
// recording notice all live. The app has no video, camera or microphone.

// MARK: - Words and times

enum ClassesCopy {
    /// The site's homepage heading for classes.
    static let heading = "Learn it live, from FRC students."
    /// The site's /classes heading.
    static let listHeading = "Free live classes, taught by FRC students"
    /// The site's empty state (homepage and /classes).
    static let empty = "The first classes are being scheduled. Want to teach one?"
    /// What classes are, in the site's words on /classes.
    static let lede = "Free live classes on LearnFRC lessons, taught by students on FRC teams. Classes run 15 to 90 minutes, and every one is recorded on video and reviewed. Student cameras stay off, the class chat is filtered, and everyone in a class sees each other's usernames."
    /// Where a class actually happens.
    static let onTheWeb = "Signing up and joining happen on learnfrc.com: tap a class to open it in Safari. There's no video in the app."
    static let hidden = "Live classes aren't open yet."

    /// "6:00 PM", in the device's time zone.
    static func time(_ date: Date) -> String {
        date.formatted(date: .omitted, time: .shortened)
    }

    /// "Today", "Tomorrow", or "Thursday, November 20", for a day heading in the list.
    static func day(_ date: Date, now: Date = .now, calendar: Calendar = .current) -> String {
        if calendar.isDate(date, inSameDayAs: now) { return "Today" }
        if let tomorrow = calendar.date(byAdding: .day, value: 1, to: now), calendar.isDate(date, inSameDayAs: tomorrow) {
            return "Tomorrow"
        }
        return date.formatted(.dateTime.weekday(.wide).month(.wide).day())
    }

    /// "Today, 6:00 PM", "Tomorrow, 6:00 PM" or "Thu, Nov 20, 6:00 PM".
    static func when(_ date: Date, now: Date = .now, calendar: Calendar = .current) -> String {
        if calendar.isDate(date, inSameDayAs: now) { return "Today, \(time(date))" }
        if let tomorrow = calendar.date(byAdding: .day, value: 1, to: now), calendar.isDate(date, inSameDayAs: tomorrow) {
            return "Tomorrow, \(time(date))"
        }
        return date.formatted(.dateTime.weekday(.abbreviated).month(.abbreviated).day().hour().minute())
    }

    /// "today at 6:00 PM", "tomorrow at 6:00 PM" or "Thu, Nov 20 at 6:00 PM", inside a sentence.
    static func whenInSentence(_ date: Date, now: Date = .now, calendar: Calendar = .current) -> String {
        if calendar.isDate(date, inSameDayAs: now) { return "today at \(time(date))" }
        if let tomorrow = calendar.date(byAdding: .day, value: 1, to: now), calendar.isDate(date, inSameDayAs: tomorrow) {
            return "tomorrow at \(time(date))"
        }
        return "\(date.formatted(.dateTime.weekday(.abbreviated).month(.abbreviated).day())) at \(time(date))"
    }

    /// "6:00 PM to 6:45 PM", in the device's time zone.
    static func range(_ start: Date, _ end: Date) -> String {
        "\(time(start)) to \(time(end))"
    }

    /// "45 min", "1 hr", "1 hr 30 min".
    static func length(_ minutes: Int) -> String {
        guard minutes >= 60 else { return "\(max(minutes, 0)) min" }
        let hours = minutes / 60, rest = minutes % 60
        return rest == 0 ? "\(hours) hr" : "\(hours) hr \(rest) min"
    }

    /// "9 of 15 seats left", "1 seat left", "Full".
    static func seats(_ seats: LiveClass.Seats) -> String {
        if seats.isFull { return "Full" }
        if seats.capacity > 0, seats.left < seats.capacity {
            return "\(seats.left) of \(seats.capacity) seats left"
        }
        return seats.left == 1 ? "1 seat left" : "\(seats.left) seats left"
    }

    /// "Taught by @maya" signed in; the site's "Taught by an FRC student" signed out.
    static func teacher(_ item: LiveClass) -> String {
        item.teacherUsername.map { "Taught by @\($0)" } ?? item.teacherLabel
    }
}

/// Opens a class page, or the teach page, in Safari (the Mac's browser), never in an in-app
/// browser: the site's sign-in, the age step, the parent OK and the class room all live in the
/// person's real browser session.
@MainActor
func openClassesPageInSafari(_ url: URL) {
    SystemServices.openInBrowser(url)
}

// MARK: - A class row

/// One class in the list (the site's `ClassRow`): when and how long, the title, what it's on,
/// who teaches, the seats, and whether you have one. The whole row opens the class on
/// learnfrc.com; the trailing menu holds Report and Block (or, for a guest, Sign in to report or
/// block), as App Review 1.2 asks of anything another member wrote.
struct ClassRow: View {
    let item: LiveClass
    /// Report and block (nil: nothing to offer, like your own class).
    let safety: ClassRowSafety?

    @Environment(\.pitRegular) private var regular
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

    var body: some View {
        HStack(alignment: .top, spacing: 4) {
            Button {
                openClassesPageInSafari(item.webURL)
            } label: {
                details
                    .frame(maxWidth: .infinity, minHeight: 88 - 20, alignment: .leading)
                    .padding(.vertical, 10)
                    .padding(.horizontal, 4)
                    .contentShape(Rectangle())
            }
            .buttonStyle(ClassRowButtonStyle())
            .accessibilityElement(children: .combine)
            .accessibilityLabel(Text(verbatim: item.title))
            .accessibilityValue(Text(verbatim: spoken))
            .accessibilityHint("Opens the class on learnfrc.com in Safari")
            .modifier(ClassRowActions(safety: safety))

            if let safety {
                ClassRowMenu(safety: safety)
                    .padding(.top, 16)
            }
        }
        .contextMenu {
            if let safety { ClassRowMenuItems(safety: safety) }
        }
    }

    /// The time column beside the rest from 640pt (192pt wide), above it on a phone.
    @ViewBuilder
    private var details: some View {
        if regular && !dynamicTypeSize.isAccessibilitySize {
            HStack(alignment: .top, spacing: 24) {
                when.frame(width: 192, alignment: .leading)
                what.frame(maxWidth: .infinity, alignment: .leading)
                seats.padding(.top, 2)
            }
        } else {
            VStack(alignment: .leading, spacing: 8) {
                when
                what
                seats
            }
        }
    }

    /// "6:00 PM to 6:45 PM" (the day is the heading above), or "Started 5:48 PM" for a class
    /// that's live, over its length.
    private var when: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(item.isLive ? "Started \(ClassesCopy.time(item.startsAt))" : ClassesCopy.range(item.startsAt, item.endsAt))
                .font(LF.Fonts.body(15, weight: .medium, relativeTo: .subheadline))
                .foregroundStyle(LF.Palette.ink)
                .fixedSize(horizontal: false, vertical: true)
            LabelText(ClassesCopy.length(item.durationMinutes))
        }
    }

    private var what: some View {
        VStack(alignment: .leading, spacing: 4) {
            ClassRowTitle(title: item.title)
            if let topic = item.topic {
                Text(verbatim: "On \(topic.title)")
                    .lfText(.small)
                    .multilineTextAlignment(.leading)
                    .fixedSize(horizontal: false, vertical: true)
            }
            Text(ClassesCopy.teacher(item))
                .font(LF.Fonts.body(14, relativeTo: .subheadline))
                .foregroundStyle(LF.Palette.ink)
                .fixedSize(horizontal: false, vertical: true)
            if item.isLive || item.enrolled == true {
                HStack(spacing: 8) {
                    if item.isLive {
                        ClassesLiveChip()
                    }
                    if item.enrolled == true {
                        PitChip("You're in", tone: .go)
                    }
                }
                .padding(.top, 4)
            }
        }
    }

    private var seats: some View {
        HStack(spacing: 6) {
            LabelText(ClassesCopy.seats(item.seats))
            PitArrow(.out, size: 15)
                .foregroundStyle(LF.Palette.muted)
        }
        .fixedSize()
    }

    /// What VoiceOver reads after the title.
    private var spoken: String {
        var parts: [String] = []
        parts.append(item.isLive ? "Live now" : ClassesCopy.when(item.startsAt))
        parts.append("\(item.durationMinutes) minutes")
        if let topic = item.topic { parts.append("on \(topic.title)") }
        parts.append(ClassesCopy.teacher(item))
        parts.append(ClassesCopy.seats(item.seats))
        if item.enrolled == true { parts.append("You have a seat") }
        return parts.joined(separator: ", ")
    }
}

/// A class's title as an h4 that underlines under a pointer (the row's `\.pitHovered`).
private struct ClassRowTitle: View {
    let title: String
    @Environment(\.pitHovered) private var hovered

    var body: some View {
        Text(title)
            .lfText(.h4)
            .underline(hovered, color: LF.Palette.ink)
            .multilineTextAlignment(.leading)
            .fixedSize(horizontal: false, vertical: true)
    }
}

/// The go chip for a class that's on now, its LED pulsing (hidden under Reduce Motion).
struct ClassesLiveChip: View {
    @ScaledMetric(relativeTo: .footnote) private var height: CGFloat = 28

    var body: some View {
        HStack(spacing: 6) {
            LED(true, size: .small, pulse: true)
            Text("Live now")
                .lineLimit(1)
        }
        .lfText(.chip, color: LF.Palette.ink)
        .dynamicTypeSize(...DynamicTypeSize.accessibility3)
        .padding(.horizontal, 10)
        .frame(minHeight: height)
        .background(LF.Palette.goSoft, in: Capsule())
        .accessibilityElement(children: .combine)
    }
}

/// A class row as the button: `sunk` at 40% under a pointer (70% while held), the focus ring,
/// and `\.pitHovered` for the title's underline and the arrow's nudge.
private struct ClassRowButtonStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        ClassRowButton(configuration: configuration)
    }
}

private struct ClassRowButton: View {
    let configuration: ButtonStyleConfiguration
    @Environment(\.isFocused) private var isFocused
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var isHovering = false

    private var wash: Double {
        if configuration.isPressed { return 0.7 }
        return isHovering ? 0.4 : 0
    }

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: LF.Radius.s, style: .continuous)
        configuration.label
            .environment(\.pitHovered, isHovering)
            .background { shape.fill(LF.Palette.sunk.opacity(wash)) }
            .overlay {
                if isFocused {
                    shape.inset(by: 2).strokeBorder(LF.Palette.goInk, lineWidth: 2)
                }
            }
            .onHover { isHovering = $0 }
            #if os(macOS)
            .pointerStyle(.link)
            #else
            .hoverEffectDisabled()
            #endif
            .focusEffectDisabled()
            .animation(reduceMotion ? nil : (isHovering ? LF.Motion.hoverIn : LF.Motion.hoverOut), value: isHovering)
    }
}

/// What a class row can do besides opening: report the class or block its teacher (signed
/// in), or sign in first (a guest). Built by the list for each row.
struct ClassRowSafety {
    enum Kind {
        /// Signed in, looking at someone else's class.
        case member(teacher: String, isBlocked: Bool)
        /// A guest: reporting and blocking need an account.
        case guest
    }

    let kind: Kind
    var report: () -> Void = {}
    var block: () -> Void = {}
    var unblock: () -> Void = {}
    var signIn: () -> Void = {}
}

/// The menu items, for the row's menu button and its context menu.
struct ClassRowMenuItems: View {
    let safety: ClassRowSafety

    var body: some View {
        switch safety.kind {
        case .member(let teacher, let isBlocked):
            Button(action: safety.report) {
                Label("Report this class…", systemImage: "flag")
            }
            if isBlocked {
                Button(action: safety.unblock) {
                    Label("Unblock @\(teacher)", systemImage: "person.crop.circle.badge.checkmark")
                }
            } else {
                Button(role: .destructive, action: safety.block) {
                    Label("Block @\(teacher)", systemImage: "person.crop.circle.badge.xmark")
                }
            }
        case .guest:
            Button(action: safety.signIn) {
                Label("Sign in to report or block", systemImage: "person.crop.circle")
            }
        }
    }
}

/// The row's visible "..." menu, so Report and Block don't depend on a long press.
private struct ClassRowMenu: View {
    let safety: ClassRowSafety

    var body: some View {
        Menu {
            ClassRowMenuItems(safety: safety)
        } label: {
            Image(systemName: "ellipsis")
                .font(.system(size: 17, weight: .medium))
                .foregroundStyle(LF.Palette.muted)
        }
        .menuStyle(.button)
        .buttonStyle(.iconGhost)
        .menuIndicator(.hidden)
        .fixedSize()
        .accessibilityLabel(menuLabel)
        .help(menuLabel)
    }

    private var menuLabel: String {
        switch safety.kind {
        case .member(let teacher, _): "Report this class or block @\(teacher)"
        case .guest: "Sign in to report or block"
        }
    }
}

/// The same choices as accessibility actions on the row itself.
private struct ClassRowActions: ViewModifier {
    let safety: ClassRowSafety?

    func body(content: Content) -> some View {
        switch safety?.kind {
        case .member(let teacher, let isBlocked)?:
            content
                .accessibilityAction(named: "Report this class") { safety?.report() }
                .accessibilityAction(named: isBlocked ? "Unblock @\(teacher)" : "Block @\(teacher)") {
                    if isBlocked { safety?.unblock() } else { safety?.block() }
                }
        case .guest?:
            content
                .accessibilityAction(named: "Sign in to report or block") { safety?.signIn() }
        case nil:
            content
        }
    }
}

// MARK: - Home

/// Home's "Live classes" card: what's on now or next, and the way to the list. Home only places
/// it once the site says classes are open. It names no teacher and quotes no class title (only
/// the LearnFRC lesson a class is on), so it needs no report button of its own; the list does.
struct HomeLiveClassesCard: View {
    let feed: ClassesFeed
    /// The rows Home would show (blocked teachers already left off).
    let classes: [LiveClass]

    private var live: [LiveClass] { classes.filter(\.isLive) }
    private var next: LiveClass? { classes.first { !$0.isLive } }

    var body: some View {
        PitCard {
            Text("Live classes")
                .lfText(.h3)
                .fixedSize(horizontal: false, vertical: true)
            if !live.isEmpty {
                HStack(spacing: 10) {
                    LED(true, pulse: true)
                    LabelText("\(live.count) on now", color: LF.Palette.ink)
                }
                .padding(.top, 10)
                .accessibilityElement(children: .combine)
            }
            Text(summary)
                .lfText(.small)
                .fixedSize(horizontal: false, vertical: true)
                .padding(.top, 10)
            HomeFlowLayout(spacing: 10, lineSpacing: 10) {
                NavigationLink(value: AppRoute.classes) {
                    Text(classes.isEmpty ? "About classes" : "See all classes")
                }
                .buttonStyle(.lineSmall)
                if let teach = feed.teachURL {
                    Button("Teach a class") { openClassesPageInSafari(teach) }
                        .buttonStyle(.lineSmall)
                        .accessibilityHint("Opens learnfrc.com in Safari")
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.top, 18)
        }
    }

    private var summary: String {
        if classes.isEmpty { return ClassesCopy.empty }
        var lines: [String] = []
        if !live.isEmpty {
            lines.append(live.count == 1 ? "A class is live right now." : "\(live.count) classes are live right now.")
        }
        if let next {
            let on = next.topic.map { " on \($0.title)" } ?? ""
            lines.append("Next up: a class\(on), \(ClassesCopy.whenInSentence(next.startsAt)).")
        }
        lines.append("Taught by FRC students, free, and joined on learnfrc.com.")
        return lines.joined(separator: " ")
    }
}

// MARK: - Teach a class

/// The full-season rule for teaching (FULL_SEASON_SENTENCE in src/lib/classes/teacher-rules.ts).
enum ClassesTeachCopy {
    static let eligibility = "Students who've finished at least one full FRC season (a build season and at least one official event) can teach a free live class on a LearnFRC lesson or module. FTC or FLL alone doesn't count. Every class is recorded on video and reviewed, the first one included. You apply on learnfrc.com, where we ask one quick question about your age first, and it takes about 30 to 45 minutes."
}

/// Teach a live class, on the Apply screen. Nothing until the site says classes are open.
/// Applying happens on learnfrc.com/apply/teach, in Safari.
struct ClassesTeachCard: View {
    var topPadding: CGFloat = 28
    /// The card's heading. The Apply screen's own title is "Teach a live class", so there the
    /// card says who can.
    var title = "Teach a live class"

    @Environment(ClassesStore.self) private var injected: ClassesStore?
    @Environment(AccountStore.self) private var account

    private var store: ClassesStore { injected ?? .shared }

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            if store.isVisible, let teach = store.feed?.teachURL {
                PitCard {
                    Text(title)
                        .lfText(.h3)
                        .fixedSize(horizontal: false, vertical: true)
                    Text(ClassesTeachCopy.eligibility)
                        .lfText(.small)
                        .fixedSize(horizontal: false, vertical: true)
                        .padding(.top, 10)
                    Button("Apply to teach on learnfrc.com") { openClassesPageInSafari(teach) }
                        .buttonStyle(.inkSmall)
                        .accessibilityHint("Opens learnfrc.com in Safari")
                        .padding(.top, 18)
                }
                .frame(maxWidth: 640, alignment: .leading)
                .padding(.top, topPadding)
            }
        }
        .task(id: account.isLoading ? nil : (account.userID?.uuidString ?? "guest")) {
            guard !account.isLoading else { return }
            await store.load(userID: account.userID)
        }
    }
}

// MARK: - Previews

extension ClassesFeed {
    /// Two live-looking rows and three upcoming ones, for previews.
    static func preview(signedIn: Bool, now: Date = .now) -> ClassesFeed {
        func row(_ n: Int, _ title: String, startsIn minutes: Int, length: Int, live: Bool = false, topic: String?, teacher: String, taken: Int, enrolled: Bool = false) -> LiveClass {
            let starts = now.addingTimeInterval(TimeInterval(minutes * 60))
            return LiveClass(
                id: UUID(uuidString: String(format: "00000000-0000-4000-8000-%012d", n))!,
                title: title,
                description: nil,
                startsAt: starts,
                endsAt: starts.addingTimeInterval(TimeInterval(length * 60)),
                durationMinutes: length,
                status: live ? .live : .scheduled,
                teacherUsername: signedIn ? teacher : nil,
                topic: topic.map { .init(kind: "lesson", id: nil, title: $0, url: nil) },
                seats: .init(capacity: 15, taken: taken, left: 15 - taken),
                enrolled: signedIn ? enrolled : nil
            )
        }
        let classes = [
            row(1, "Wiring a CAN bus without the guesswork", startsIn: -12, length: 60, live: true, topic: "CAN Bus Wiring", teacher: "maya", taken: 9),
            row(2, "Your first command-based robot", startsIn: 90, length: 45, topic: "Command-Based Programming", teacher: "kai_cad", taken: 15),
            row(3, "Swerve modules, piece by piece", startsIn: 26 * 60, length: 90, topic: "Swerve Drive Basics", teacher: "ren_builds", taken: 4, enrolled: true),
            row(4, "Scouting that actually helps strategy", startsIn: 74 * 60, length: 30, topic: nil, teacher: "jo_scouts", taken: 0),
        ]
        return ClassesFeed(visible: true, classes: classes, liveNow: 1, teachURL: AppConfig.webBase.appending(path: "apply/teach"), version: "1")
    }
}

#Preview("Home card", traits: .fixedLayout(width: 393, height: 420)) {
    NavigationStack {
        let feed = ClassesFeed.preview(signedIn: true)
        HomeLiveClassesCard(feed: feed, classes: feed.classes)
            .padding(LF.Metrics.gutter)
            .frame(maxHeight: .infinity, alignment: .top)
            .groundBackground()
    }
    .appEnvironment(.preview)
}

#Preview("Teach card", traits: .fixedLayout(width: 393, height: 360)) {
    ClassesTeachCard(topPadding: 0)
        .padding(LF.Metrics.gutter)
        .frame(maxHeight: .infinity, alignment: .top)
        .groundBackground()
        .environment(ClassesStore.preview(.preview(signedIn: true)))
        .appEnvironment(.preview)
}
