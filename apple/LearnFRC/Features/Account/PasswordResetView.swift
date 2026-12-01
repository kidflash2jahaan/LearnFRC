import SwiftUI

/// "Reset your password" (the site's `/forgot-password`). One field; the link that arrives
/// finishes the reset on learnfrc.com, and then the person signs in here with the new
/// password. Like the site, it never says whether an address has an account. Under the form,
/// the three reasons a link doesn't arrive, as a plain ruled list.
struct PasswordResetView: View {
    @Environment(AccountStore.self) private var account

    @State private var email: String
    @State private var error: String?
    @State private var isSending = false
    @State private var sent = false
    @FocusState private var focus: Field?

    private let onBackToSignIn: (() -> Void)?

    private enum Field: Hashable { case email }

    /// The site's three snags, word for word (`src/app/forgot-password/page.tsx`), naming
    /// Apple too once Sign in with Apple is on.
    private let snags: [(term: String, text: String)] = [
        ("It hasn't turned up", "Mail is queued, not instant. Give it a couple of minutes, then search your inbox for LearnFRC instead of scrolling, because a new message doesn't always land at the top."),
        ("The link says expired", "Links last an hour and open once. If you asked twice, only the newest one works. Come back here and send another."),
        AppConfig.isAppleSignInEnabled
            ? ("You signed up with Google or Apple", "Then the account has no password to reset and no email is coming. Use the Google or Apple button on the sign-in page and you're in.")
            : ("You signed up with Google", "Then the account has no password to reset and no email is coming. Use Continue with Google on the sign-in page and you're in."),
    ]

    init(email: String = "", onBackToSignIn: (() -> Void)? = nil) {
        _email = State(initialValue: email)
        self.onBackToSignIn = onBackToSignIn
    }

    var body: some View {
        AccountPage(maxWidth: 1080, fold: .spread) { page in
            if let pages = page.pages {
                // An open iPhone Duo: the form on the left page, what to check on the right.
                FoldPages(pages) {
                    VStack(alignment: .leading, spacing: 0) {
                        header
                        form.padding(.top, 28)
                    }
                } trailing: {
                    snagList
                }
            } else {
                VStack(alignment: .leading, spacing: 0) {
                    VStack(alignment: .leading, spacing: 0) {
                        header
                        form.padding(.top, 28)
                    }
                    .frame(maxWidth: AccountForm.width, alignment: .leading)
                    snagList
                        .padding(.top, 56)
                }
                .frame(maxWidth: 760, alignment: .leading)
                .frame(maxWidth: .infinity)
            }
        }
        .navigationTitle("Reset password")
        #if os(iOS)
        .navigationBarTitleDisplayMode(.inline)
        #endif
        #if os(macOS)
        .defaultFocus($focus, .email)
        #endif
    }

    private var header: some View {
        // The site's title and lead.
        AccountHeader(
            title: "Reset your password",
            lede: "We'll email you a link that lets you pick a new one. Your progress, certificates and team stay exactly where they are."
        )
    }

    private var snagList: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("Nothing in the inbox?")
                .lfText(.h3)
            AccountSubText("Work down these three. The last one is the one that catches people out, and no amount of resending fixes it.")
                .frame(maxWidth: 560, alignment: .leading)
                .padding(.top, 8)
            AccountDefinitionList(items: snags)
                .padding(.top, 16)
        }
    }

    @ViewBuilder
    private var form: some View {
        VStack(alignment: .leading, spacing: 20) {
            if sent {
                sentView
            } else {
                if let error {
                    AccountErrorNotice(error)
                }
                AccountField(
                    "Email", text: $email, kind: .email,
                    focus: $focus, field: .email,
                    hint: "The address you signed up with. A username won't work here, the link has to have somewhere to go.",
                    submitLabel: .send,
                    onSubmit: send
                )
                Button(action: send) {
                    Text(isSending ? "Sending the link" : "Send reset link")
                }
                .buttonStyle(.goFull)
                .keyboardShortcut(.defaultAction)
                .disabled(isSending)
                backLink
            }
        }
        .sensoryFeedback(.error, trigger: error) { old, new in old == nil && new != nil }
    }

    private var sentView: some View {
        VStack(alignment: .leading, spacing: 16) {
            AccountNote("The link works for one hour.", title: "Check your email.", lit: true)
            AccountSubText("If that address has an account, the link is on its way. Open it on any device, phone included. It takes you to learnfrc.com to pick a new password. Then come back and sign in here with it.")
            backLink
        }
    }

    private var backLink: some View {
        VStack(alignment: .leading, spacing: 8) {
            Rule()
            // One line while it fits whole; the link under the question otherwise.
            ViewThatFits(in: .horizontal) {
                HStack(spacing: 8) {
                    backQuestion.fixedSize()
                    backAction.fixedSize()
                }
                VStack(alignment: .leading, spacing: 0) {
                    backQuestion
                    backAction
                }
            }
        }
    }

    private var backQuestion: some View {
        Text(sent ? "Got the new password set?" : "Remembered it?")
            .font(LF.Fonts.body(15, relativeTo: .subheadline))
            .foregroundStyle(LF.Palette.muted)
    }

    @ViewBuilder
    private var backAction: some View {
        if let onBackToSignIn {
            Button("Back to sign in", action: onBackToSignIn)
                .buttonStyle(PitTextLinkStyle(tone: .go, arrow: nil))
        } else {
            BackButton()
        }
    }

    private func send() {
        guard !isSending else { return }
        error = nil
        let value = email.accountTrimmed.lowercased()
        guard value.contains("@") else {
            error = "Enter the email address you signed up with."
            focus = .email
            return
        }
        focus = nil
        isSending = true
        Task {
            defer { isSending = false }
            do {
                try await account.resetPassword(email: value)
                markSent()
            } catch {
                switch APIError.from(error) {
                case .rateLimited:
                    self.error = "Too many attempts. Wait a minute and try again."
                case .network:
                    self.error = APIError.network.message
                default:
                    // Like the site: never reveal whether the address has an account.
                    markSent()
                }
            }
        }
    }

    private func markSent() {
        LF.Motion.perform(LF.Motion.reveal) { sent = true }
        accountAnnounce("If that address has an account, the reset link is on its way.")
    }
}

/// "Back to sign in" when this screen was pushed: pops the stack.
private struct BackButton: View {
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        Button("Back to sign in") { dismiss() }
            .buttonStyle(PitTextLinkStyle(tone: .go, arrow: nil))
    }
}

#Preview("Reset, iPhone", traits: .fixedLayout(width: 393, height: 1100)) {
    NavigationStack { PasswordResetView(email: "maya@example.com") }
        .appEnvironment(.preview(signedIn: false))
}

#Preview("Reset, iPad, dark", traits: .fixedLayout(width: 1024, height: 900)) {
    NavigationStack { PasswordResetView() }
        .appEnvironment(.preview(signedIn: false))
        .environment(\.colorScheme, .dark)
}

#Preview("Reset, iPhone, dark", traits: .fixedLayout(width: 393, height: 1100)) {
    NavigationStack { PasswordResetView() }
        .appEnvironment(.preview(signedIn: false))
        .environment(\.colorScheme, .dark)
}

#Preview("Reset, iPad", traits: .fixedLayout(width: 1024, height: 900)) {
    NavigationStack { PasswordResetView(email: "maya@example.com") }
        .appEnvironment(.preview(signedIn: false))
}
