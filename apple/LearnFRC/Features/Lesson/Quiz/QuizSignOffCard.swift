import SwiftUI

/// The done card: what the quiz turns into once the lesson is done (the site's done panel).
///
/// A ring that fills (from empty only for a pass made just now, with the confetti and a firm
/// haptic), "That one is done", when it was done and what it earned, then one clear next
/// action, with "Mark it not done again" quiet under it. The XP, badges and counts are the
/// real ones from the completion response; a lesson finished in an earlier session shows the
/// XP it was awarded then. A pass made just now also folds away the reasoning behind each
/// answer, as the server sent it with the pass.
struct QuizSignOffCard: View {
    /// Everything the card shows, worked out by `QuizView`.
    struct Content {
        /// When the lesson was finished (today for a completion made on this screen).
        var completedOn: Date?
        var signedIn: Bool
        /// Lessons this person has finished (on this device for guests).
        var completedTotal: Int
        /// The completion made on this screen, if there was one.
        var session: CompletionResult?
        /// True from the moment the quiz was passed on this screen.
        var justPassed: Bool
        /// Saved on this device, waiting to sync.
        var isPending: Bool
        /// XP the server awarded when this lesson was finished before.
        var storedXP: Int
        /// The name of the five-lesson badge ("Warmed Up").
        var momentumBadge: String
        var nextTitle: String?
        var hasContinue: Bool
        /// The questions, for the recap's headings.
        var quiz: [QuizQuestion]
        /// Why each answer was right, one per question in order ("" when a question has
        /// none), from the server's pass. Empty unless the quiz was passed on this screen.
        var explanations: [String]
        var milestone: LessonMilestone?
        var username: String?
        var isSaving: Bool
        var ready: Bool
        var message: String?
    }

    let content: Content
    var onContinue: () -> Void
    var onMarkUnread: () -> Void
    var onDismissMilestone: () -> Void
    var onAccount: (LessonAccountRequest) -> Void

    @State private var showReasons = false
    /// The confetti. Starts at 1 so the animator is already in place (at rest) and fires on
    /// the change to 2, once the card is on screen.
    @State private var burst = 1
    @State private var didBurst = false
    /// Set once a completion made on this screen has come back: the firm haptic fires on it.
    @State private var landed = false
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.dynamicTypeSize) private var typeSize

    /// The number that predicts whether someone sticks around (`MOMENTUM_TARGET`).
    static let momentumTarget = 5

    var body: some View {
        PitCard {
            headline
            if let result = content.session, result.delivery == .server, result.xpAwarded > 0 {
                Text("\(result.xp.formatted()) XP in all, level \(result.level)")
                    .lfText(.small)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.top, 12)
                    .accessibilityLabel("Plus \(result.xpAwarded) XP. \(result.xp) XP in all, level \(result.level).")
            }
            if let unlocked = content.session?.newAchievements, !unlocked.isEmpty {
                badges(unlocked)
                    .padding(.top, 20)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .overlay(alignment: .top) { Rule() }
                    .padding(.top, 20)
            }
            if showMomentum {
                momentum
                    .padding(.top, 20)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .overlay(alignment: .top) { Rule() }
                    .padding(.top, 20)
            }
            if !content.signedIn {
                guestAsk
                    .padding(.top, 20)
            }
            if content.hasContinue {
                if content.nextTitle == nil {
                    Button(action: onContinue) {
                        Text("Back to the department")
                    }
                    .buttonStyle(.lineFull)
                    .padding(.top, 24)
                } else {
                    Button(action: onContinue) {
                        Label {
                            Text("Next lesson")
                        } icon: {
                            PitArrow()
                        }
                        .labelStyle(TrailingIconLabelStyle())
                    }
                    .buttonStyle(.goLargeFull)
                    .accessibilityHint(content.nextTitle.map { "Opens \($0)" } ?? "")
                    .padding(.top, 24)
                }
            }
            Button(content.isSaving ? "Saving…" : "Mark it not done again", action: onMarkUnread)
                .buttonStyle(.ghostSmall)
                .disabled(content.isSaving || !content.ready)
                .padding(.top, 8)
                .padding(.leading, -16)
            if let message = content.message {
                PitNotice(kind: .error, title: "Couldn't save", message: message)
                    .accessibilityElement(children: .combine)
                    .accessibilityLabel("Couldn't save. \(message)")
                    .padding(.top, 8)
            }
            if let milestone = content.milestone, let username = content.username {
                LessonMilestoneCard(milestone: milestone, username: username, onDismiss: onDismissMilestone)
                    .padding(.top, 20)
            }
            if content.justPassed, !recap.isEmpty {
                reasons
                    .padding(.top, 16)
            }
        }
        .sensoryFeedback(.impact(weight: .heavy, intensity: 0.9), trigger: landed) { _, new in new }
        .task(id: content.session != nil) {
            // Only for a completion made on this screen, and only once.
            guard content.session != nil, content.justPassed, !didBurst else { return }
            didBurst = true
            landed = true
            guard !reduceMotion else { return }
            await Task.yield()
            burst += 1
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Lesson complete")
    }

    // MARK: Pieces

    /// The ring (full, filling from empty for a pass made just now), the heading, when it was
    /// done and what it earned, and what that means for where it's saved.
    private var headline: some View {
        let layout = typeSize.isAccessibilitySize
            ? AnyLayout(VStackLayout(alignment: .leading, spacing: 14))
            : AnyLayout(HStackLayout(alignment: .center, spacing: 20))
        return layout {
            PitRing(value: 1, max: 1, size: 64, label: "Lesson complete", fresh: content.justPassed && !reduceMotion)
                .overlay { PitConfetti(trigger: burst) }
            VStack(alignment: .leading, spacing: 4) {
                Text("That one is done")
                    .lfText(.h3)
                    .fixedSize(horizontal: false, vertical: true)
                if let caption {
                    LabelText(caption)
                        .fixedSize(horizontal: false, vertical: true)
                }
                Text(status)
                    .lfText(.small)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.top, 2)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }

    /// When it was done, and what it earned or where it waits: "1 Dec 2026, +10 XP", "Will
    /// sync when you're online". While the save is in flight the card can appear a moment
    /// before the result; the caption waits for the result so it carries the real figure.
    private var caption: String? {
        if content.justPassed && content.session == nil { return nil }
        let date = content.session != nil ? Date.now : content.completedOn
        let parts = [date?.formatted(.dateTime.day().month(.abbreviated).year()), captionNote].compactMap { $0 }
        let joined = parts.joined(separator: ", ")
        guard !joined.isEmpty else { return nil }
        return joined.prefix(1).uppercased() + joined.dropFirst()
    }

    private var captionNote: String? {
        if let result = content.session {
            switch result.delivery {
            case .server: return result.xpAwarded > 0 ? "+\(result.xpAwarded) XP" : nil
            case .queued: return "will sync when you're online"
            case .guest: return "saved on this device"
            }
        }
        if content.isPending { return "will sync when you're online" }
        return content.storedXP > 0 ? "+\(content.storedXP) XP" : nil
    }

    private var status: String {
        if content.signedIn {
            if content.isPending || content.session?.delivery == .queued {
                return "Saved on this device. It goes to your account as soon as you're back online."
            }
            return "Your progress is saved to your account."
        }
        return content.completedTotal > 1
            ? "That's \(content.completedTotal) lessons finished on this device."
            : "Saved on this device. No account needed."
    }

    private func badges(_ unlocked: [UnlockedAchievement]) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            LabelText(unlocked.count == 1 ? "Badge unlocked" : "\(unlocked.count) badges unlocked")
            ForEach(unlocked) { badge in
                HStack(alignment: .firstTextBaseline, spacing: 12) {
                    LED(true)
                        .alignmentGuide(.firstTextBaseline) { d in d[VerticalAlignment.center] + 5 }
                    VStack(alignment: .leading, spacing: 2) {
                        Text(badge.name)
                            .font(LF.Fonts.body(16, weight: .medium, relativeTo: .callout))
                            .foregroundStyle(LF.Palette.ink)
                        if !badge.description.isEmpty {
                            Text(badge.description)
                                .lfText(.small)
                                .fixedSize(horizontal: false, vertical: true)
                        }
                    }
                }
                .accessibilityElement(children: .combine)
                .accessibilityLabel("Badge unlocked: \(badge.name). \(badge.description)")
            }
        }
    }

    /// Honest or absent: it needs a real signed-in count and retires past the threshold.
    private var showMomentum: Bool {
        content.signedIn && content.completedTotal >= 1 && content.completedTotal <= Self.momentumTarget
    }

    private var momentum: some View {
        let done = content.completedTotal
        let toGo = Self.momentumTarget - done
        return VStack(alignment: .leading, spacing: 12) {
            PitPips(count: Self.momentumTarget, on: done, columns: Self.momentumTarget)
                .frame(maxWidth: 256)
            Text("\(Text("\(done) of \(Self.momentumTarget)").font(LF.Fonts.body(15, weight: .medium, relativeTo: .subheadline)).monospacedDigit().foregroundStyle(LF.Palette.ink)) \(Text(toGo > 0 ? "lessons. \(toGo) more and the \(content.momentumBadge) badge is yours." : "lessons. \(content.momentumBadge) unlocked.").foregroundStyle(LF.Palette.muted))")
                .font(LF.Fonts.body(15, relativeTo: .subheadline))
                .fixedSize(horizontal: false, vertical: true)
        }
        .accessibilityElement(children: .combine)
    }

    /// Sized to what a guest has actually built, framed around what an account adds.
    @ViewBuilder
    private var guestAsk: some View {
        let done = content.completedTotal
        if done > 1 {
            PitWell {
                Text("\(Text("\(done) lessons done, saved on this device.").font(LF.Fonts.body(15, weight: .medium, relativeTo: .subheadline))) A free account gives them a permanent home, worth at least +\(done * 10) XP with the dates you actually earned them, and your progress follows you onto any device from then on.")
                    .foregroundStyle(LF.Palette.ink)
                    .fixedSize(horizontal: false, vertical: true)
                Button("Claim my \(done) lessons") { onAccount(.signUp) }
                    .buttonStyle(.lineSmall)
                    .padding(.top, 6)
            }
        } else {
            LessonSentenceWithLink(
                "Keep going, there's nothing to sign up for.",
                link: "Or make it permanent."
            ) {
                onAccount(.signUp)
            }
            .font(LF.Fonts.body(15, relativeTo: .subheadline))
        }
    }

    /// Each question with its explanation from the server's pass, skipping the ones that have
    /// none.
    private var recap: [(question: String, explanation: String)] {
        zip(content.quiz, content.explanations)
            .filter { !$0.1.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }
            .map { (question: $0.0.question, explanation: $0.1) }
    }

    /// The reward for passing: the reasoning behind every question. Folded away, below the
    /// primary action, so it informs without standing between the reader and the next lesson.
    private var reasons: some View {
        VStack(alignment: .leading, spacing: 0) {
            Rule()
            PitDisclosureRow(title: "Why those answers were right", isOpen: $showReasons)
                .accessibilityHint(showReasons ? "Hides the explanations" : "Shows the explanation for each question")

            if showReasons {
                VStack(alignment: .leading, spacing: 16) {
                    ForEach(Array(recap.enumerated()), id: \.offset) { _, item in
                        VStack(alignment: .leading, spacing: 4) {
                            Text(LessonText.inline(item.question, size: 15, weight: .medium, relativeTo: .subheadline))
                                .foregroundStyle(LF.Palette.ink)
                            Text(LessonText.inline(item.explanation, size: 15, relativeTo: .subheadline))
                                .foregroundStyle(LF.Palette.muted)
                                .lineSpacing(15 * 0.35)
                        }
                        .fixedSize(horizontal: false, vertical: true)
                        .accessibilityElement(children: .combine)
                    }
                }
                .padding(.top, 14)
                .textSelection(.enabled)
                .transition(.opacity)
            }
        }
    }
}

/// A button label with its icon after the words ("Next lesson" and its arrow), 10 apart.
private struct TrailingIconLabelStyle: LabelStyle {
    func makeBody(configuration: Configuration) -> some View {
        HStack(spacing: 10) {
            configuration.title
            configuration.icon
        }
    }
}

// MARK: - The milestone share

/// A one-time referral ask, spent only on a milestone (first lesson ever, or reaching ten),
/// so a build-season evening of lessons doesn't turn it into spam.
struct LessonMilestone: Hashable, Sendable {
    enum Key: String, Hashable, Sendable {
        case firstLesson = "first-lesson"
        case tenLessons = "ten-lessons"
    }

    let key: Key
    /// The true lifetime lesson count when it fired.
    let total: Int

    /// Lifetime count at which the second (and last) rung fires.
    static let deepIn = 10

    private static func defaultsKey(_ key: Key) -> String { "lf_milestone_share_\(key.rawValue)" }

    static func hasSeen(_ key: Key) -> Bool {
        UserDefaults.standard.bool(forKey: defaultsKey(key))
    }

    static func remember(_ key: Key) {
        UserDefaults.standard.set(true, forKey: defaultsKey(key))
    }

    /// The rung a completion just reached, if it hasn't been shown on this device before.
    static func resolve(total: Int) -> LessonMilestone? {
        let key: Key? = total == 1 ? .firstLesson : (total >= deepIn ? .tenLessons : nil)
        guard let key, !hasSeen(key) else { return nil }
        return LessonMilestone(key: key, total: total)
    }

    var title: String { key == .firstLesson ? "Bring your team along" : "Worth passing to your team" }

    var body: String {
        key == .firstLesson
            ? "It's free for them too. Your link drops a teammate into the same lessons, and you both pick up +25 XP when they join."
            : "You've covered \(total) lessons. Your link starts a teammate where you started, and you both pick up +25 XP when they join."
    }

    var shareText: String {
        key == .firstLesson
            ? "I'm learning FRC on LearnFRC, free lessons for every subteam, from CAD to scouting. Here's my link if you want in:"
            : "I've done \(total) lessons on LearnFRC, free FRC guides for every subteam. Here's my link if you want in:"
    }
}

/// The milestone ask: a well under the done card's actions, with the share and "Not now".
private struct LessonMilestoneCard: View {
    let milestone: LessonMilestone
    let username: String
    let onDismiss: () -> Void

    var body: some View {
        PitWell {
            Text(milestone.title)
                .lfText(.h4)
                .fixedSize(horizontal: false, vertical: true)
            Text(milestone.body)
                .foregroundStyle(LF.Palette.muted)
                .fixedSize(horizontal: false, vertical: true)
            LessonFlowLayout(spacing: 8, lineSpacing: 8, alignment: .center) {
                ShareLink(
                    item: LessonLinks.referral(username: username),
                    subject: Text("LearnFRC"),
                    message: Text(milestone.shareText)
                ) {
                    Text("Send to a teammate")
                }
                .buttonStyle(.lineSmall)
                Button("Not now") {
                    LessonMilestone.remember(milestone.key)
                    onDismiss()
                }
                .buttonStyle(.ghostSmall)
            }
            .padding(.top, 6)
        }
    }
}
