import SwiftUI

/// Which of the site's profile-setup asks (the `/account/username` step, and
/// `getProfileSetupState` in `src/lib/onboarding-server.ts`, drawn by
/// `profile-setup-form.tsx`) the step shows.
enum UsernameSetupMode: Sendable {
    /// Username not chosen yet (a generated handle): the hard stop that covers the app
    /// (`Me.needsUsernameSetup`).
    case required
    /// A machine-made placeholder handle: the skippable "pick your own" card
    /// (`Me.isPlaceholderUsername`). Retired on the server 2026-11-11, which now always
    /// sends that false; kept for older servers.
    case soft
    /// A handle that's the account's own but no team number: the skippable team-only card
    /// (the site's `mode: "team"`).
    case team
}

/// The username gate (ARCHITECTURE 6.2, the site's `/account/username` step). A signed-in
/// account whose username was generated (Google sign-in) sees this before the rest of the
/// app: the username is the name on the leaderboard, the profile page and the team page.
/// Username starts as the current handle, never anything from the email. Save username saves
/// what's in the box; Keep @handle keeps the one the account has, like the site's two buttons.
/// Saving goes through `POST /api/app/profile/setup`, the same function the website calls.
///
///     if account.needsUsernameSetup { UsernameSetupView() }          // the shell's gate
///     UsernameSetupView(mode: .soft, onSkip: { ... })                 // a handle minted for them
///     UsernameSetupView(mode: .team, onSkip: { ... })                 // their own handle, no team
///
/// `.soft` (or `required: false`) is the retired softer ask for an account carrying a
/// machine-made placeholder handle, kept for older servers: the form alone, with "Skip for
/// now" and no sign-out line, and an empty Username, never the placeholder itself. `.team`
/// is the site's team-only card for an account whose handle is its own: just the team
/// number, required, saved through the same call with nothing else. The team box always
/// starts blank, like the site's.
///
/// A forms page like the site's: the heading and lead, then the fields and the buttons in a
/// column no wider than the site's form (`AccountForm.width`), no card around them.
struct UsernameSetupView: View {
    @Environment(AccountStore.self) private var account

    @State private var username: String
    @State private var teamNumber = ""
    @State private var error: String?
    @State private var usernameError: String?
    @State private var teamError: String?
    @State private var isSaving = false
    /// Which button is saving, so only that one says it's working.
    @State private var isKeeping = false
    @State private var isSigningOut = false
    @FocusState private var focus: Field?

    private let mode: UsernameSetupMode
    private let onFinished: (() -> Void)?
    private let onSkip: (() -> Void)?

    private enum Field: Hashable { case username, team }

    /// `required: true` is the gate, `false` the placeholder-handle card (`.soft`).
    init(required: Bool = true, onFinished: (() -> Void)? = nil, onSkip: (() -> Void)? = nil) {
        self.init(mode: required ? .required : .soft, onFinished: onFinished, onSkip: onSkip)
    }

    init(mode: UsernameSetupMode, onFinished: (() -> Void)? = nil, onSkip: (() -> Void)? = nil) {
        self.mode = mode
        self.onFinished = onFinished
        self.onSkip = onSkip
        _username = State(initialValue: "")
    }

    private var required: Bool { mode == .required }
    /// The form asks for a username (the site's `needsUsername`): every mode but `.team`.
    private var asksForUsername: Bool { mode != .team }

    /// The site's `maxLength={20}` on the username box.
    static let maxLength = 20

    /// The site's message for a team-only ask sent blank (`saveProfileSetupFields`).
    static let teamRequiredMessage = "Enter your team number, or choose Skip for now."

    var body: some View {
        AccountPage(maxWidth: 640) { page in
            VStack(alignment: .leading, spacing: 0) {
                header
                form(width: page.width).padding(.top, 28)
                if required {
                    signedInAs.padding(.top, 32)
                }
            }
            .frame(maxWidth: AccountForm.width, alignment: .leading)
            .frame(maxWidth: .infinity)
        }
        .navigationTitle(asksForUsername ? "Your username" : "Your team number")
        #if os(iOS)
        .navigationBarTitleDisplayMode(.inline)
        #endif
        #if os(macOS)
        .defaultFocus($focus, asksForUsername ? .username : .team)
        #endif
        .task { prefillUsername() }
        // A gate drawn from a cached /me that had no username yet gets the handle once a
        // fresh /me brings it, so keeping it never means typing it back in.
        .onChange(of: account.profile?.username) { _, _ in prefillUsername() }
    }

    /// The current (generated) handle, as the site prefills it; never anything from the
    /// email, and never an old placeholder. Only into an empty box, so it never replaces
    /// what someone typed. The team box starts blank in every mode, like the site's (it
    /// never prefills the team).
    private func prefillUsername() {
        guard asksForUsername, username.isEmpty else { return }
        let current = account.profile?.username
        username = (account.me?.isPlaceholderUsername == true ? nil : current) ?? ""
    }

    /// The handle the account has now, for the gate's Keep @handle (the site's `handle`).
    private var currentHandle: String? {
        guard required, let current = account.profile?.username, !current.isEmpty else { return nil }
        return current
    }

    /// The site's lede on `/account/username`, naming the handle the account was given.
    private var requiredLede: String {
        let tail = "It's the name people see on the leaderboard, your profile page and your team page."
        guard let handle = account.profile?.username, !handle.isEmpty else { return tail }
        return "We gave your account the username @\(handle) so it works right away. Keep it, or pick one of your own. \(tail)"
    }

    // MARK: The form (the site's `ProfileSetupForm`, word for word)

    @ViewBuilder
    private var header: some View {
        switch mode {
        case .required:
            AccountHeader(title: "Pick a username", lede: requiredLede)
        case .soft:
            AccountHeader(title: "You're showing up under a name you didn't pick.", lede: explanation)
        case .team:
            AccountHeader(title: "Add your team number.", lede: explanation)
        }
    }

    private var explanation: String {
        switch mode {
        case .required: "Letters, numbers and _, 3 to 20 characters. Don't use your real name, email or school. The team number is optional and can wait."
        case .soft: "Your handle was minted for you, so it is not really yours. Pick one you would want next to your name on the leaderboard. The team number is optional."
        case .team: "Put your FRC team number in and you show up alongside your teammates on the team page and on the leaderboard."
        }
    }

    private func form(width: CGFloat) -> some View {
        VStack(alignment: .leading, spacing: 20) {
            if required {
                AccountSubText(explanation)
            }

            if let error {
                AccountErrorNotice(error)
            }

            if asksForUsername {
                ViewThatFits(in: .horizontal) {
                    HStack(alignment: .top, spacing: 16) {
                        usernameField
                        teamField.frame(width: 160)
                    }
                    .frame(minWidth: 400)
                    VStack(alignment: .leading, spacing: 20) {
                        usernameField
                        teamField
                    }
                }
            } else {
                // The site's lone team box is at most 13rem wide from its `sm` width up,
                // and the whole width on a phone (or at the larger text sizes).
                teamField
                    .frame(maxWidth: width >= 640 ? 208 : .infinity, alignment: .leading)
            }

            VStack(alignment: .leading, spacing: 12) {
                actions
            }
            .padding(.top, 4)
        }
        .disabled(isSaving)
        .accountKeyboardBar($focus, order: asksForUsername ? [.username, .team] : [.team], action: "Save", actionEnabled: !isSaving, perform: { save() })
        .sensoryFeedback(.error, trigger: error) { old, new in old == nil && new != nil }
    }

    /// The site's labels: "Save username" on the username forms, "Save it" on the team card.
    private var saveLabel: String {
        if isSaving, !isKeeping { return "Saving" }
        return asksForUsername ? "Save username" : "Save it"
    }

    @ViewBuilder
    private var actions: some View {
        Button {
            save()
        } label: {
            Text(saveLabel)
        }
        .buttonStyle(.goFull)
        .keyboardShortcut(.defaultAction)
        if let handle = currentHandle {
            Button {
                save(keeping: true)
            } label: {
                Text(isSaving && isKeeping ? "Keeping" : "Keep @\(handle)")
            }
            .buttonStyle(.lineFull)
        }
        if !required {
            Button("Skip for now") { onSkip?() }
                .buttonStyle(.lineFull)
        }
    }

    private var usernameField: some View {
        AccountField(
            "Username", text: $username, kind: .username,
            focus: $focus, field: .username,
            hint: "Public. Letters, numbers and underscores.",
            error: usernameError,
            onSubmit: { focus = .team }
        )
        // Like the site's box, it stops taking characters at 20, except for the handle the
        // account already has: a few older ones are longer, and cutting one short would
        // turn keeping it into a rename.
        .onChange(of: username) { _, new in
            if new.count > Self.maxLength, new != account.profile?.username {
                username = String(new.prefix(Self.maxLength))
            }
        }
    }

    private var teamField: some View {
        AccountField(
            asksForUsername ? "Team number (optional)" : "Team number", text: $teamNumber, kind: .teamNumber,
            focus: $focus, field: .team,
            hint: "Like 5835.",
            error: teamError,
            submitLabel: .done,
            onSubmit: { save() }
        )
    }

    private var signedInAs: some View {
        VStack(alignment: .leading, spacing: 0) {
            Rule()
            if let email = account.me?.user.email {
                Text("Signed in as \(Text(email).font(LF.Fonts.body(14, weight: .medium, relativeTo: .subheadline)).foregroundStyle(LF.Palette.ink)).")
                    .lfText(.small)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.top, 16)
            }
            Button(isSigningOut ? "Signing out" : "Sign out") {
                isSigningOut = true
                Task {
                    await account.signOut()
                    isSigningOut = false
                }
            }
            .buttonStyle(.textLinkMuted)
            .disabled(isSigningOut || isSaving)
        }
    }

    /// Saves what's in the box, or with `keeping` the handle the account already has (the
    /// site's Keep @handle, which needs nothing typed).
    private func save(keeping: Bool = false) {
        guard !isSaving else { return }
        error = nil
        usernameError = nil
        teamError = nil
        if !asksForUsername {
            saveTeamNumber()
            return
        }
        let handle: String
        if keeping, let current = currentHandle {
            handle = current
        } else {
            handle = AccountStore.normalizeUsername(username.accountTrimmed)
            if handle.count < 3 {
                usernameError = AccountStore.usernameRule
                focus = .username
                return
            }
        }
        var team: Int?
        if !teamNumber.isEmpty {
            guard let number = Int(teamNumber), (1...99_999).contains(number) else {
                teamError = AccountStore.teamNumberRule
                focus = .team
                return
            }
            team = number
        }
        focus = nil
        isSaving = true
        isKeeping = keeping
        Task {
            defer {
                isSaving = false
                isKeeping = false
            }
            do {
                try await account.setupUsername(handle, teamNumber: team)
                Haptics.success()
                accountAnnounce("Saved. Your username is \(handle).")
                onFinished?()
            } catch {
                self.error = error.accountMessage
            }
        }
    }

    /// The team-only card: the team number, required, through the same
    /// `POST /api/app/profile/setup` as the site's card, with only the team number
    /// (`AccountStore.setupTeamNumber`).
    private func saveTeamNumber() {
        let typed = teamNumber.accountTrimmed
        guard !typed.isEmpty else {
            teamError = Self.teamRequiredMessage
            focus = .team
            return
        }
        guard let number = Int(typed), (1...99_999).contains(number) else {
            teamError = AccountStore.teamNumberRule
            focus = .team
            return
        }
        focus = nil
        isSaving = true
        Task {
            defer { isSaving = false }
            do {
                try await account.setupTeamNumber(number)
                Haptics.success()
                accountAnnounce("Saved. Your team number is \(number).")
                onFinished?()
            } catch {
                self.error = error.accountMessage
            }
        }
    }
}

/// An account carrying a minted handle, for the soft step's previews.
private let previewPlaceholderMe = Me(
    user: Me.User(id: UUID(uuidString: "6c1f0a52-3b7e-4d19-9a2e-1f4b7c8d9e03")!, email: "riley.chen@example.com"),
    profile: Profile(id: UUID(uuidString: "6c1f0a52-3b7e-4d19-9a2e-1f4b7c8d9e03")!, username: "cosmic_builder_77", teamNumber: 9765, createdAt: PreviewData.now),
    needsUsernameSetup: false,
    isPlaceholderUsername: true
)

/// An account with its own handle and no team number, for the team-only card's previews.
private let previewTeamlessMe = Me(
    user: Me.User(id: UUID(uuidString: "0d9b6c3e-71a4-4f2b-8e55-3c2a9f17b604")!, email: "sam.okafor@example.com"),
    profile: Profile(id: UUID(uuidString: "0d9b6c3e-71a4-4f2b-8e55-3c2a9f17b604")!, username: "sam_builds", teamNumber: nil, createdAt: PreviewData.now),
    needsUsernameSetup: false,
    isPlaceholderUsername: false
)

#Preview("Team number, iPhone", traits: .fixedLayout(width: 393, height: 900)) {
    NavigationStack { UsernameSetupView(mode: .team, onSkip: {}) }
        .appEnvironment(.preview(me: previewTeamlessMe))
}

#Preview("Team number, iPhone, dark, AX5", traits: .fixedLayout(width: 393, height: 2200)) {
    NavigationStack { UsernameSetupView(mode: .team, onSkip: {}) }
        .appEnvironment(.preview(me: previewTeamlessMe))
        .environment(\.colorScheme, .dark)
        .environment(\.dynamicTypeSize, .accessibility5)
}

#Preview("Team number, iPad", traits: .fixedLayout(width: 1024, height: 800)) {
    NavigationStack { UsernameSetupView(mode: .team, onSkip: {}) }
        .appEnvironment(.preview(me: previewTeamlessMe))
}

#Preview("Username gate, iPhone", traits: .fixedLayout(width: 393, height: 900)) {
    NavigationStack { UsernameSetupView() }
        .appEnvironment(.preview(me: PreviewData.meNeedsUsername))
}

#Preview("Username gate, iPhone, dark", traits: .fixedLayout(width: 393, height: 900)) {
    NavigationStack { UsernameSetupView() }
        .appEnvironment(.preview(me: PreviewData.meNeedsUsername))
        .environment(\.colorScheme, .dark)
}

#Preview("Username gate, iPad, dark", traits: .fixedLayout(width: 1024, height: 800)) {
    NavigationStack { UsernameSetupView() }
        .appEnvironment(.preview(me: PreviewData.meNeedsUsername))
        .environment(\.colorScheme, .dark)
}

#Preview("Placeholder handle, iPhone", traits: .fixedLayout(width: 393, height: 900)) {
    NavigationStack { UsernameSetupView(required: false, onSkip: {}) }
        .appEnvironment(.preview(me: previewPlaceholderMe))
}

#Preview("Placeholder handle, iPhone, AX5", traits: .fixedLayout(width: 393, height: 2600)) {
    NavigationStack { UsernameSetupView(required: false, onSkip: {}) }
        .appEnvironment(.preview(me: previewPlaceholderMe))
        .environment(\.dynamicTypeSize, .accessibility5)
}

#Preview("Placeholder handle, iPad", traits: .fixedLayout(width: 1024, height: 800)) {
    NavigationStack { UsernameSetupView(required: false, onSkip: {}) }
        .appEnvironment(.preview(me: previewPlaceholderMe))
}

#Preview("Placeholder handle, iPad, dark, AX5", traits: .fixedLayout(width: 1024, height: 1800)) {
    NavigationStack { UsernameSetupView(required: false, onSkip: {}) }
        .appEnvironment(.preview(me: previewPlaceholderMe))
        .environment(\.colorScheme, .dark)
        .environment(\.dynamicTypeSize, .accessibility5)
}
