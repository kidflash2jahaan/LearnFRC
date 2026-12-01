import SwiftUI

/// Sign in with Apple or Google, or with an email or a username and a password (the site's
/// `/login`).
///
/// The site's page: a heading and one line, the form, and at 900pt and up the phone leaning on
/// the robot beside it (`robotWithPhone`, 4:5). Under the form, one well says reading never
/// needs an account. Sign in with Apple and Continue with Google sit at the top of the form,
/// like the site's (`ProviderSignInButtons`); usernames go through
/// `POST /api/app/auth/sign-in`; emails sign in with Supabase directly.
///
///     SignInView()                                         // in any NavigationStack
///     SignInView(identifier: email, notice: .exists)       // after sign-up found the email
///
/// Inside `AuthFlowView` the callbacks switch screens and close the sheet; on its own it
/// pushes `SignUpView` and `PasswordResetView` onto the surrounding stack.
struct SignInView: View {
    /// A note above the fields.
    enum Notice: Hashable, Sendable {
        /// Sign-up found that email already has an account.
        case exists
        /// The person came back from the "check your email" screen.
        case confirmed
    }

    @Environment(AccountStore.self) private var account
    @Environment(\.dismiss) private var dismiss
    @Environment(\.isPresented) private var isPresented

    @State private var identifier: String
    @State private var password = ""
    @State private var error: String?
    @State private var identifierError: String?
    @State private var passwordError: String?
    @State private var isSubmitting = false
    /// Continue with Google or Sign in with Apple is running (its sheet, then the sign-in).
    @State private var isUsingProvider = false
    @FocusState private var focus: Field?

    private let notice: Notice?
    private let onCreateAccount: (() -> Void)?
    private let onForgotPassword: ((String) -> Void)?
    private let onSignedIn: (() -> Void)?

    private enum Field: Hashable { case identifier, password }

    init(
        identifier: String = "",
        notice: Notice? = nil,
        onCreateAccount: (() -> Void)? = nil,
        onForgotPassword: ((String) -> Void)? = nil,
        onSignedIn: (() -> Void)? = nil
    ) {
        _identifier = State(initialValue: identifier)
        self.notice = notice
        self.onCreateAccount = onCreateAccount
        self.onForgotPassword = onForgotPassword
        self.onSignedIn = onSignedIn
    }

    private var busy: Bool { isSubmitting || isUsingProvider }

    var body: some View {
        AccountPage(maxWidth: 1080, fold: .spread) { page in
            if let pages = page.pages {
                // A sheet across an open iPhone Duo: the form on the left page, the note on
                // the right.
                FoldPages(pages) {
                    VStack(alignment: .leading, spacing: 0) {
                        header
                        form.padding(.top, 28)
                    }
                } trailing: {
                    aside
                }
            } else {
                single(width: page.width)
            }
        }
        .navigationTitle("Sign in")
        #if os(iOS)
        .navigationBarTitleDisplayMode(.inline)
        #endif
        #if os(macOS)
        .defaultFocus($focus, identifier.isEmpty ? .identifier : .password)
        #endif
    }

    private var header: some View {
        // The site's visible title and lead (`src/app/login/page.tsx`).
        AccountHeader(
            title: "Pick up where you left off",
            lede: "Your lessons, XP, certificates and team are saved to your account, so they follow you to any computer in the shop."
        )
    }

    /// The form column, and the still beside it once the sheet is wide enough to give the
    /// photo room. Below that, the form alone, centred.
    @ViewBuilder
    private func single(width: CGFloat) -> some View {
        let column = VStack(alignment: .leading, spacing: 0) {
            header
            form.padding(.top, 28)
            aside.padding(.top, 28)
        }
        if width >= AccountForm.stillWidth {
            HStack(alignment: .top, spacing: AccountForm.stillGap) {
                column.frame(width: AccountForm.width)
                StillView(.robotWithPhone, ratio: 4 / 5)
                    .frame(maxWidth: 480)
            }
        } else {
            column
                .frame(maxWidth: AccountForm.width, alignment: .leading)
                .frame(maxWidth: .infinity)
        }
    }

    // MARK: The form

    private var form: some View {
        VStack(alignment: .leading, spacing: 20) {
            if let notice {
                noticeView(notice)
            }
            if let error {
                AccountErrorNotice(error)
            }

            // The terms line goes under Sign in, as on the site's form.
            ProviderSignInButtons(isWorking: $isUsingProvider, error: $error, showsTermsNote: false) {
                password = ""
                finishSignedIn()
            }

            AccountField(
                "Email or username", text: $identifier, kind: .identifier,
                focus: $focus, field: .identifier,
                hint: "Either one works.",
                error: identifierError,
                onSubmit: { focus = .password }
            )

            VStack(alignment: .leading, spacing: 2) {
                AccountField(
                    "Password", text: $password, kind: .password(new: false),
                    focus: $focus, field: .password,
                    error: passwordError,
                    submitLabel: .go,
                    onSubmit: submit
                )
                forgotPasswordLink
            }

            Button(action: submit) {
                Text(isSubmitting ? "Signing you in" : "Sign in")
            }
            .buttonStyle(.goFull)
            .keyboardShortcut(.defaultAction)
            .disabled(busy)
            .accessibilityHint(isSubmitting ? "Working" : "")

            // App Review 1.2: Google and Apple make an account the first time, so the terms
            // are here too.
            TermsAgreementNote()

            VStack(alignment: .leading, spacing: 8) {
                Rule()
                // One line while it fits whole; the link under the question otherwise.
                ViewThatFits(in: .horizontal) {
                    HStack(spacing: 8) {
                        firstTimeHere.fixedSize()
                        createAccountLink.fixedSize()
                    }
                    VStack(alignment: .leading, spacing: 0) {
                        firstTimeHere
                        createAccountLink
                    }
                }
            }
        }
        .disabled(busy)
        .accountKeyboardBar($focus, order: [.identifier, .password])
        .sensoryFeedback(.error, trigger: error) { old, new in old == nil && new != nil }
    }

    private var firstTimeHere: some View {
        Text("First time here?")
            .font(LF.Fonts.body(15, relativeTo: .subheadline))
            .foregroundStyle(LF.Palette.muted)
    }

    @ViewBuilder
    private func noticeView(_ notice: Notice) -> some View {
        switch notice {
        case .exists:
            AccountNote("Sign in below and you're straight back where you were.",
                        title: "That email already has an account.", lit: true)
        case .confirmed:
            AccountNote("Once the link in your email has opened learnfrc.com, sign in here with the same email and password.",
                        lit: true)
        }
    }

    @ViewBuilder
    private var forgotPasswordLink: some View {
        if let onForgotPassword {
            Button("Forgot your password?") { onForgotPassword(prefillEmail) }
                .buttonStyle(.textLinkMuted)
        } else {
            NavigationLink("Forgot your password?") { PasswordResetView(email: prefillEmail) }
                .buttonStyle(.textLinkMuted)
        }
    }

    @ViewBuilder
    private var createAccountLink: some View {
        if let onCreateAccount {
            Button("Create a free account", action: onCreateAccount)
                .buttonStyle(.textLinkGo)
        } else {
            NavigationLink("Create a free account") { SignUpView() }
                .buttonStyle(.textLinkGo)
        }
    }

    /// The reset form only takes an email, so pass one along only if that's what was typed.
    private var prefillEmail: String {
        identifier.contains("@") ? identifier.accountTrimmed : ""
    }

    // MARK: The note under the form

    /// Reading never needs an account (the site's "Just here to read?" line), and the way out
    /// of the sheet without one.
    private var aside: some View {
        PitWell {
            Text("Reading never needs an account. An account keeps your progress, certificates and team.")
                .fixedSize(horizontal: false, vertical: true)
            if isPresented {
                Button("Keep reading without an account") { dismiss() }
                    .buttonStyle(.ghostSmall)
                    .padding(.leading, -16)
            }
        }
    }

    // MARK: Submit

    /// Signed in, by either door: the flow closes the sheet itself; on its own this screen
    /// goes back.
    private func finishSignedIn() {
        if let onSignedIn { onSignedIn() } else { dismiss() }
    }

    private func submit() {
        guard !busy else { return }
        identifierError = nil
        passwordError = nil
        error = nil
        let id = identifier.accountTrimmed
        if id.isEmpty || password.isEmpty {
            // The site's sentence, against the field that's missing.
            if id.isEmpty { identifierError = "Please enter your email or username and password." }
            else { passwordError = "Please enter your email or username and password." }
            focus = id.isEmpty ? .identifier : .password
            return
        }
        focus = nil
        isSubmitting = true
        Task {
            defer { isSubmitting = false }
            do {
                try await account.signIn(identifier: id, password: password)
                Haptics.success()
                accountAnnounce("Signed in.")
                password = ""
                finishSignedIn()
            } catch {
                self.error = error.accountMessage
                focus = .password
            }
        }
    }
}

// MARK: - Previews

#Preview("Sign in, iPhone", traits: .fixedLayout(width: 393, height: 1100)) {
    NavigationStack { SignInView() }
        .appEnvironment(.preview(signedIn: false))
}

#Preview("Sign in, iPhone, dark", traits: .fixedLayout(width: 393, height: 1100)) {
    NavigationStack { SignInView(identifier: "maya@example.com", notice: .exists) }
        .appEnvironment(.preview(signedIn: false))
        .environment(\.colorScheme, .dark)
}

#Preview("Sign in, iPhone, AX3", traits: .fixedLayout(width: 393, height: 2200)) {
    NavigationStack { SignInView() }
        .appEnvironment(.preview(signedIn: false))
        .environment(\.dynamicTypeSize, .accessibility3)
}

#Preview("Sign in, iPad", traits: .fixedLayout(width: 1024, height: 900)) {
    NavigationStack { SignInView() }
        .appEnvironment(.preview(signedIn: false))
}

#Preview("Sign in, iPad, dark", traits: .fixedLayout(width: 1024, height: 900)) {
    NavigationStack { SignInView() }
        .appEnvironment(.preview(signedIn: false))
        .environment(\.colorScheme, .dark)
}

#Preview("Sign in, iPhone Duo open", traits: .fixedLayout(width: DuoPreview.innerContent.width, height: 1100)) {
    NavigationStack { SignInView() }
        .appEnvironment(.preview(signedIn: false))
        .previewFold(.previewBook)
}
