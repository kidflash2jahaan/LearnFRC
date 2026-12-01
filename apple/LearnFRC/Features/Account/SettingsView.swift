import SwiftUI

/// Settings, the member's own page (the site's `/settings`), plus the things that only make
/// sense on a device: the daily study reminder and the appearance.
///
/// Signed in: the identity card, then a stack of cards 24 apart: profile, reminders,
/// appearance, blocked accounts, password, session, and account deletion with a typed
/// confirmation, then About. On a wide column the identity card and links to each card sit in
/// a rail on the left, and the cards on the right. Guest: what an account is for, with sign-in
/// and sign-up, then the device's own settings.
///
///     NavigationLink(value: AppRoute.settings)              // the shell maps it to SettingsView()
///     Settings { SettingsView(context: .window) }           // the Mac Settings window
///
/// In `.window` context there's no navigation stack, so links to other screens (your
/// public page) go through `AppModel.open(_:)`, which shows them in the main window.
struct SettingsView: View {
    enum Context: Hashable, Sendable {
        /// Pushed inside a `NavigationStack` with the shell's `AppRoute` destinations.
        case navigation
        /// The Mac `Settings` scene: no stack; routes open in the main window.
        case window
    }

    @Environment(AccountStore.self) private var account
    @Environment(ProgressStore.self) private var progress
    @Environment(AppModel.self) private var model

    @State private var authScreen: AuthFlowView.Screen?
    @State private var justDeleted = false
    @State private var justSignedOut = false

    private let context: Context

    init(context: Context = .navigation) {
        self.context = context
    }

    var body: some View {
        Group {
            #if os(macOS)
            if context == .window {
                macPanes
            } else {
                page
            }
            #else
            page
            #endif
        }
        .navigationTitle("Settings")
        #if os(iOS)
        .navigationBarTitleDisplayMode(.inline)
        #endif
        .authSheet(item: $authScreen)
        .refreshable {
            await account.refreshMe(force: true)
        }
        .onChange(of: account.isSignedIn) { wasSignedIn, isSignedIn in
            if isSignedIn {
                justSignedOut = false
                justDeleted = false
            } else if wasSignedIn {
                // Say it worked: the page jumps back to the top, where this note is.
                justSignedOut = true
            }
        }
    }

    /// Which account the page is showing; when it changes the page goes back to the top.
    private var authKey: String {
        switch account.state {
        case .signedIn(let me): "in-\(me.user.id.uuidString)"
        case .guest: "guest"
        case .loading: "loading"
        }
    }

    /// The whole page: iPhone, iPad, and the Mac's main window.
    private var page: some View {
        AccountPage(maxWidth: 1080, resetKey: authKey, place: .route(.settings), fold: .spread) { page in
            VStack(alignment: .leading, spacing: 0) {
                switch account.state {
                case .signedIn(let me):
                    signedIn(me, page: page)
                case .guest:
                    guest(page: page)
                case .loading:
                    loading
                        .foldLeadingPage(page.pages)
                }
            }
        }
    }

    // MARK: Signed in

    private var signedInHeader: some View {
        AccountHeader(title: "Settings", lede: "Your details, and who can see them")
    }

    /// Your record and your profile, then how the app reaches you and how you sign in. On an
    /// open iPhone Duo those are the two pages: the record on the left, the rest on the right.
    /// On a wide column, the rail and the cards; otherwise one stack.
    @ViewBuilder
    private func signedIn(_ me: Me, page: AccountPageLayout) -> some View {
        if let pages = page.pages {
            FoldPages(pages) {
                VStack(alignment: .leading, spacing: 0) {
                    signedInHeader
                    identity(me)
                        .padding(.top, 28)
                    profileCard(me)
                        .padding(.top, 24)
                }
            } trailing: {
                cards(me, includingProfile: false)
            }
        } else if page.width >= 860 {
            VStack(alignment: .leading, spacing: 0) {
                signedInHeader
                HStack(alignment: .top, spacing: 40) {
                    VStack(alignment: .leading, spacing: 0) {
                        identity(me)
                        SettingsSectionLinks()
                            .padding(.top, 20)
                    }
                    .frame(width: 300)
                    cards(me, includingProfile: true)
                        .frame(maxWidth: .infinity, alignment: .leading)
                }
                .padding(.top, 32)
            }
        } else {
            VStack(alignment: .leading, spacing: 0) {
                signedInHeader
                identity(me)
                    .padding(.top, 28)
                cards(me, includingProfile: true)
                    .padding(.top, 24)
            }
        }
    }

    /// The identity card and, under it, the public page and the way to share it.
    private func identity(_ me: Me) -> some View {
        VStack(alignment: .leading, spacing: 16) {
            SettingsIdentityCard(me: me, xp: max(progress.xp, me.profile.xp))
            if let username = me.profile.username {
                ViewThatFits(in: .horizontal) {
                    HStack(spacing: 12) { publicPageButtons(username) }
                    VStack(alignment: .leading, spacing: 12) { publicPageButtons(username) }
                }
            }
        }
    }

    /// The stack of cards, 24 apart, each one an anchor for the rail's links.
    private func cards(_ me: Me, includingProfile: Bool) -> some View {
        VStack(alignment: .leading, spacing: 24) {
            if includingProfile {
                profileCard(me)
            }
            SettingsRemindersCard(me: me)
                .id(SettingsSection.reminders)
            SettingsAppearanceCard()
                .id(SettingsSection.appearance)
            SettingsBlockedAccountsCard()
                .id(SettingsSection.blocked)
            SettingsPasswordCard()
                .id(SettingsSection.password)
            SettingsSessionSection(me: me)
                .id(SettingsSection.session)
            SettingsDeleteAccountBox(onDeleted: { justDeleted = true })
                .id(SettingsSection.delete)
            SettingsAboutSection()
                .id(SettingsSection.about)
                .padding(.top, 16)
        }
    }

    /// The profile card: the form, or a note while this device is offline.
    private func profileCard(_ me: Me) -> some View {
        PitCard {
            AccountCardTitle("Profile")
            AccountSubText("Your full name is never shown publicly.")
                .padding(.top, 6)
            Group {
                if me.isProvisional {
                    PitNotice(kind: .offline, title: "You're offline",
                              message: "Your profile loads when this device is back online. Nothing you change elsewhere is lost.")
                } else {
                    SettingsProfileForm(me: me)
                        .id(me.user.id)
                }
            }
            .padding(.top, 20)
        }
        .id(SettingsSection.profile)
    }

    /// Side by side when both fit on one line (`ViewThatFits` checks their full width);
    /// stacked otherwise, where a label too long for the line wraps instead of running off it.
    @ViewBuilder
    private func publicPageButtons(_ username: String) -> some View {
        routeButton("Your public page", route: .profile(username))
            .fixedSize(horizontal: false, vertical: true)
        ShareLink(item: AccountLinks.publicProfile(username)) {
            Label("Share it", systemImage: "square.and.arrow.up")
        }
        .buttonStyle(.ghostSmall)
        .fixedSize(horizontal: false, vertical: true)
    }

    // MARK: Guest

    private var guestHeader: some View {
        AccountHeader(
            title: justDeleted ? "Your account is deleted." : "Settings",
            lede: justDeleted
                ? "Everything tied to it is gone from learnfrc.com. The guides and articles never needed an account, so keep reading whenever you like."
                : "You're reading as a guest. Reminders and appearance live on this device. An account adds a profile, certificates and your team's page."
        )
    }

    /// What an account is for, then the device's own settings. On an open iPhone Duo, the
    /// account on the left page and the device on the right.
    @ViewBuilder
    private func guest(page: AccountPageLayout) -> some View {
        FoldPages(page.pages, spacing: 24) {
            VStack(alignment: .leading, spacing: 0) {
                guestHeader

                if justSignedOut && !justDeleted {
                    signedOutNote.padding(.top, 28)
                }

                if !justDeleted {
                    guestCard.padding(.top, 28)
                }
            }
        } trailing: {
            VStack(alignment: .leading, spacing: 24) {
                SettingsRemindersCard(me: nil)
                SettingsAppearanceCard()
                SettingsAboutSection()
                    .padding(.top, 16)
            }
        }
        // A guest's few cards read best at a card's width, not stretched across a wide page.
        .frame(maxWidth: page.pages == nil ? 720 : .infinity, alignment: .leading)
    }

    private var signedOutNote: some View {
        AccountNote("This device is signed out. Your progress, XP and certificates are still on your account; sign in on any device to pick them back up.",
                    title: "Signed out")
    }

    private var guestCard: some View {
        PitCard {
            AccountCardTitle("Keep your progress everywhere.")
            AccountPitchList()
                .padding(.top, 16)
            ViewThatFits(in: .horizontal) {
                HStack(spacing: 12) { guestButtons }
                VStack(alignment: .leading, spacing: 12) { guestButtons }
            }
            .padding(.top, 20)
        }
    }

    @ViewBuilder
    private var guestButtons: some View {
        Button("Create a free account") { authScreen = .signUp }
            .buttonStyle(.ink)
        Button("Sign in") { authScreen = .signIn }
            .buttonStyle(.line)
    }

    // MARK: The Mac Settings window

    #if os(macOS)
    /// The Settings window (⌘,): a few short panes in a narrow column instead of the one long
    /// iPhone page, each a stack of the same cards. The first pane has no text field, so the
    /// window never opens with a field focused and its text selected.
    private var macPanes: some View {
        TabView {
            Tab("Account", systemImage: "person.crop.circle") {
                macPane { macAccountPane }
            }
            Tab("Profile", systemImage: "pencil") {
                macPane { macProfilePane }
            }
            Tab("Reminders", systemImage: "bell") {
                macPane {
                    SettingsRemindersCard(me: account.me)
                }
            }
            Tab("Appearance", systemImage: "circle.lefthalf.filled") {
                macPane {
                    SettingsAppearanceCard()
                }
            }
            Tab("Blocked", systemImage: "hand.raised") {
                macPane { macBlockedPane }
            }
        }
        .tabViewStyle(.automatic)
        .frame(width: 600)
        .frame(minHeight: 560)
    }

    private func macPane<Content: View>(@ViewBuilder _ content: () -> Content) -> some View {
        let content = content()
        return AccountPage(maxWidth: 560, resetKey: authKey) { _ in
            VStack(alignment: .leading, spacing: 24) {
                content
            }
        }
    }

    @ViewBuilder
    private var macAccountPane: some View {
        switch account.state {
        case .signedIn(let me):
            identity(me)
            SettingsSessionSection(me: me)
            SettingsPasswordCard()
            SettingsDeleteAccountBox(onDeleted: { justDeleted = true })
            SettingsAboutSection()
                .padding(.top, 8)
        case .guest:
            guestHeader
            if justSignedOut && !justDeleted { signedOutNote }
            if !justDeleted { guestCard }
            SettingsAboutSection()
                .padding(.top, 8)
        case .loading:
            loading
        }
    }

    @ViewBuilder
    private var macProfilePane: some View {
        switch account.state {
        case .signedIn(let me):
            profileCard(me)
        case .guest:
            AccountNote("A profile belongs to an account: your username, team number and the bio on your public page. Sign in or make one under Account.",
                        title: "No account on this device")
        case .loading:
            loading
        }
    }

    @ViewBuilder
    private var macBlockedPane: some View {
        switch account.state {
        case .signedIn:
            SettingsBlockedAccountsCard()
        case .guest:
            AccountNote("Blocking belongs to an account. Sign in under Account to see who you've blocked.",
                        title: "No account on this device")
        case .loading:
            loading
        }
    }
    #endif

    // MARK: Loading

    private var loading: some View {
        VStack(alignment: .leading, spacing: 14) {
            SkeletonBlock(height: 40, width: 260)
            SkeletonBlock(height: 18)
            SkeletonBlock(height: 140)
                .padding(.top, 14)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Loading your settings")
    }

    // MARK: Pieces

    @ViewBuilder
    private func routeButton(_ title: String, route: AppRoute) -> some View {
        switch context {
        case .navigation:
            NavigationLink(title, value: route)
                .buttonStyle(.lineSmall)
        case .window:
            Button(title) { model.open(route) }
                .buttonStyle(.lineSmall)
        }
    }
}

/// The Settings cards, as anchors the rail links to.
enum SettingsSection: String, CaseIterable, Hashable, Sendable {
    case profile, reminders, appearance, blocked, password, session, delete, about

    var title: String {
        switch self {
        case .profile: "Profile"
        case .reminders: "Reminders"
        case .appearance: "Appearance"
        case .blocked: "Blocked accounts"
        case .password: "Password"
        case .session: "Session"
        case .delete: "Delete your account"
        case .about: "About"
        }
    }
}

/// The rail's links on a wide Settings page: one muted text link per card, each scrolling the
/// page to it.
private struct SettingsSectionLinks: View {
    @Environment(AccountScroller.self) private var scroller: AccountScroller?

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            ForEach(SettingsSection.allCases, id: \.self) { section in
                Button(section.title) {
                    scroller?.reveal(section, anchor: .top)
                }
                .buttonStyle(.textLinkMuted)
                .accessibilityHint("Scrolls to \(section.title)")
            }
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Sections")
    }
}

// MARK: - Previews

private struct SettingsPreviewHost: View {
    var body: some View {
        NavigationStack {
            SettingsView()
                .navigationDestination(for: AppRoute.self) { route in
                    Text(String(describing: route))
                }
        }
    }
}

#Preview("Settings, iPhone", traits: .fixedLayout(width: 393, height: 3400)) {
    SettingsPreviewHost()
        .appEnvironment(.preview)
}

#Preview("Settings, iPhone, dark", traits: .fixedLayout(width: 393, height: 3400)) {
    SettingsPreviewHost()
        .appEnvironment(.preview)
        .environment(\.colorScheme, .dark)
}

#Preview("Settings, iPad", traits: .fixedLayout(width: 1024, height: 3000)) {
    SettingsPreviewHost()
        .appEnvironment(.preview)
}

#Preview("Settings, iPad, dark", traits: .fixedLayout(width: 1024, height: 3000)) {
    SettingsPreviewHost()
        .appEnvironment(.preview)
        .environment(\.colorScheme, .dark)
}

#Preview("Settings, guest", traits: .fixedLayout(width: 393, height: 1800)) {
    SettingsPreviewHost()
        .appEnvironment(.preview(signedIn: false))
}

#Preview("Settings, small iPhone, largest text", traits: .fixedLayout(width: 375, height: 4200)) {
    SettingsPreviewHost()
        .appEnvironment(.preview)
        .environment(\.dynamicTypeSize, .xxxLarge)
}

#Preview("Settings, small iPhone, dark", traits: .fixedLayout(width: 375, height: 3400)) {
    SettingsPreviewHost()
        .appEnvironment(.preview)
        .environment(\.colorScheme, .dark)
}

#Preview("Settings, iPhone Duo open", traits: .fixedLayout(width: DuoPreview.innerContent.width, height: 2000)) {
    SettingsPreviewHost()
        .appEnvironment(.preview)
        .previewFold(.previewBook)
}

#Preview("Settings, iPhone Duo open, guest, dark", traits: .fixedLayout(width: DuoPreview.innerContent.width, height: 1400)) {
    SettingsPreviewHost()
        .appEnvironment(.preview(signedIn: false))
        .previewFold(.previewFlat)
        .environment(\.colorScheme, .dark)
}

#Preview("Settings, iPhone Duo cover", traits: .duoCover) {
    SettingsPreviewHost()
        .appEnvironment(.preview)
        .previewFold(.previewClosed)
}

#if os(macOS)
#Preview("Settings window, Mac", traits: .fixedLayout(width: 600, height: 700)) {
    SettingsView(context: .window)
        .appEnvironment(.preview)
}
#endif
