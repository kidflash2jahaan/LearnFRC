import SwiftUI

/// Create an account (the site's `/signup`): Sign in with Apple and Continue with Google at the
/// top, like the site's (`ProviderSignInButtons`, carrying the invite), then full name, email,
/// username, optional team number, password, and the reminder-email box, unticked, with the
/// site's exact words. The form goes through `POST /api/app/auth/sign-up`, so the ban list,
/// profanity check, username rules and email consent are the website's. Afterwards the person
/// confirms by email (the link opens learnfrc.com) and signs in here. A Google or Apple account
/// is in at once, and picks its username next (the gate, or the profile setup step for a
/// made-up handle).
///
/// The site's page: a heading and one line, the form, and at 900pt and up the robot on the
/// field beside it (`robotOnField`, 4:5). On a regular column, three figures from the catalog
/// under it.
///
///     SignUpView()                                        // in any NavigationStack
///     SignUpView(referrer: "maya_builds", via: "team-invite")
///
/// Inside `AuthFlowView`, `onSignIn` switches to the sign-in screen (with the email
/// filled in when there is one); on its own it pushes `SignInView`.
struct SignUpView: View {
    @Environment(AccountStore.self) private var account
    @Environment(CatalogStore.self) private var catalog
    @Environment(\.dismiss) private var dismiss
    @Environment(\.isPresented) private var isPresented

    @State private var fullName = ""
    @State private var email = ""
    @State private var username = ""
    @State private var teamNumber = ""
    @State private var password = ""
    @State private var emailOptIn = false

    @State private var error: String?
    @State private var fieldErrors: [Field: String] = [:]
    @State private var isSubmitting = false
    /// Continue with Google or Sign in with Apple is running (its sheet, then the sign-in).
    @State private var isUsingProvider = false
    @State private var sentTo: String?
    @State private var existingEmail: String?
    @FocusState private var focus: Field?

    private let referrer: String?
    private let via: String?
    private let onSignIn: ((_ email: String?, _ notice: SignInView.Notice?) -> Void)?

    fileprivate enum Field: Hashable { case fullName, email, username, team, password }

    init(
        referrer: String? = nil,
        via: String? = nil,
        onSignIn: ((_ email: String?, _ notice: SignInView.Notice?) -> Void)? = nil
    ) {
        let ref = referrer.map(AccountStore.normalizeUsername)
        self.referrer = (ref?.isEmpty ?? true) ? nil : ref
        self.via = self.referrer == nil ? nil : via
        self.onSignIn = onSignIn
    }

    var body: some View {
        Group {
            if let sentTo {
                SignUpCheckInboxView(
                    email: sentTo,
                    onSignIn: { goToSignIn(email: sentTo, notice: .confirmed) },
                    onStartOver: {
                        LF.Motion.perform(LF.Motion.reveal) { self.sentTo = nil }
                        focus = .email
                    }
                )
                .transition(.opacity)
            } else {
                form
            }
        }
        .navigationTitle(sentTo == nil ? "Create an account" : "Check your email")
        #if os(iOS)
        .navigationBarTitleDisplayMode(.inline)
        #endif
        .navigationDestination(item: $existingEmail) { email in
            SignInView(identifier: email, notice: .exists)
        }
    }

    // MARK: The form page

    private var form: some View {
        AccountPage(maxWidth: 1080, fold: .spread) { page in
            if let pages = page.pages {
                // An open iPhone Duo: the form on the left page; the figures and the way out
                // on the right.
                FoldPages(pages) {
                    VStack(alignment: .leading, spacing: 0) {
                        header
                        fields.padding(.top, 28)
                    }
                } trailing: {
                    VStack(alignment: .leading, spacing: 0) {
                        figures(always: true)
                        lookFirst.padding(.top, 28)
                    }
                }
            } else {
                formSingle(width: page.width)
            }
        }
        #if os(macOS)
        .defaultFocus($focus, .fullName)
        #endif
    }

    /// The form column, with the still beside it once the sheet is wide enough to give the
    /// photo room; below that, the form alone, centred. The figures go under either.
    @ViewBuilder
    private func formSingle(width: CGFloat) -> some View {
        let column = VStack(alignment: .leading, spacing: 0) {
            header
            fields.padding(.top, 28)
            lookFirst.padding(.top, 28)
        }
        if width >= AccountForm.stillWidth {
            VStack(alignment: .leading, spacing: 0) {
                HStack(alignment: .top, spacing: AccountForm.stillGap) {
                    column.frame(width: AccountForm.width)
                    StillView(.robotOnField, ratio: 4 / 5)
                        .frame(maxWidth: 480)
                }
                figures(always: false).padding(.top, 56)
            }
        } else {
            VStack(alignment: .leading, spacing: 0) {
                column
                figures(always: false).padding(.top, 48)
            }
            .frame(maxWidth: AccountForm.width, alignment: .leading)
            .frame(maxWidth: .infinity)
        }
    }

    @ViewBuilder
    private var header: some View {
        if let referrer {
            // The site's referral title and lead (`src/app/signup/page.tsx`).
            AccountHeader(
                title: "@\(referrer) invited you to LearnFRC",
                lede: "Sign up and you both get 25 XP the moment you confirm your email."
            )
        } else {
            AccountHeader(title: "Create your free account", lede: lede)
        }
    }

    /// The site's lead, with the catalog's own counts once it's loaded (never made-up ones).
    private var lede: String {
        let departments = catalog.departments.count
        let lessons = catalog.allLessons.count
        let tail = "An account keeps count of what you've passed and gives you a certificate when a department is done."
        guard departments > 0, lessons > 0 else { return "Every lesson is free. \(tail)" }
        return "\(lessons) lessons in \(departments) departments, free. \(tail)"
    }

    private var fields: some View {
        VStack(alignment: .leading, spacing: 20) {
            if let error {
                AccountErrorNotice(error)
            }

            // The terms line goes under Create my account, as on the site's form.
            ProviderSignInButtons(isWorking: $isUsingProvider, error: $error, referrer: referrer, via: via, showsTermsNote: false) {
                password = ""
                // In the sign-in sheet, the sheet closes on the account change; pushed on
                // its own, this screen goes back.
                if onSignIn == nil { dismiss() }
            }

            AccountField(
                "Full name", text: $fullName, kind: .name,
                focus: $focus, field: .fullName,
                hint: "Private, only on your certificate. Everyone on the site sees your username.",
                error: fieldErrors[.fullName],
                onSubmit: { focus = .email }
            )

            AccountField(
                "Email", text: $email, kind: .email,
                focus: $focus, field: .email,
                error: fieldErrors[.email],
                onSubmit: { focus = .username }
            )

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

            AccountField(
                "Password", text: $password, kind: .password(new: true),
                focus: $focus, field: .password,
                hint: "At least 8 characters, letters and numbers.",
                error: fieldErrors[.password],
                submitLabel: .join,
                onSubmit: submit
            )

            ReminderEmailConsent(isOn: $emailOptIn)

            Button(action: submit) {
                Text(isSubmitting ? "Creating your account" : "Create my account")
            }
            .buttonStyle(.goFull)
            .keyboardShortcut(.defaultAction)

            // App Review 1.2: making the account is agreeing to the terms, whichever way.
            TermsAgreementNote()

            VStack(alignment: .leading, spacing: 8) {
                Rule()
                // One line while it fits whole; the link under the question otherwise.
                ViewThatFits(in: .horizontal) {
                    HStack(spacing: 8) {
                        alreadyHaveOne.fixedSize()
                        signInLink.fixedSize()
                    }
                    VStack(alignment: .leading, spacing: 0) {
                        alreadyHaveOne
                        signInLink
                    }
                }
            }
        }
        .disabled(isSubmitting || isUsingProvider)
        .accountKeyboardBar($focus, order: [.fullName, .email, .username, .team, .password])
        .sensoryFeedback(.error, trigger: error) { old, new in old == nil && new != nil }
    }

    private var usernameField: some View {
        AccountField(
            "Username", text: $username, kind: .username,
            focus: $focus, field: .username,
            // The site's sign-up hint, word for word (auth-form.tsx), like the username step's.
            hint: "Public. Letters, numbers and underscores.",
            error: fieldErrors[.username],
            // The site's `maxLength`, with the "n of 20" counter under the box.
            maxLength: UsernameSetupView.maxLength,
            onSubmit: { focus = .team }
        )
    }

    private var teamField: some View {
        AccountField(
            "Team number (optional)", text: $teamNumber, kind: .teamNumber,
            focus: $focus, field: .team,
            hint: "Like 5835.",
            error: fieldErrors[.team],
            onSubmit: { focus = .password }
        )
    }

    private var alreadyHaveOne: some View {
        Text("Already have an account?")
            .font(LF.Fonts.body(15, relativeTo: .subheadline))
            .foregroundStyle(LF.Palette.muted)
    }

    @ViewBuilder
    private var signInLink: some View {
        if let onSignIn {
            Button("Sign in") { onSignIn(nil, nil) }
                .buttonStyle(.textLinkGo)
        } else {
            NavigationLink("Sign in") { SignInView() }
                .buttonStyle(.textLinkGo)
        }
    }

    /// Looking first never needs an account (the site's line under its form), and the way out
    /// of the sheet without one.
    private var lookFirst: some View {
        PitWell {
            Text("Want to look first? Every lesson is open without an account. The team number is optional, so add it later if you don't know it.")
                .fixedSize(horizontal: false, vertical: true)
            if isPresented {
                Button("Open the guides first") { dismiss() }
                    .buttonStyle(.ghostSmall)
                    .padding(.leading, -16)
            }
        }
    }

    // MARK: The figures

    private func figures(always: Bool) -> some View {
        SignUpFigures(departments: catalog.departments.count, lessons: catalog.allLessons.count, always: always)
    }

    // MARK: Submit

    private func submit() {
        guard !isSubmitting, !isUsingProvider else { return }
        error = nil
        var errors: [Field: String] = [:]
        let emailValue = email.accountTrimmed
        if emailValue.isEmpty {
            errors[.email] = "Email and password are required."
        } else if !Self.looksLikeEmail(emailValue) {
            errors[.email] = "Enter a real email address."
        }
        let handle = AccountStore.normalizeUsername(username.accountTrimmed)
        if handle.count < 3 {
            errors[.username] = AccountStore.signUpUsernameRule
        }
        var team: Int?
        if !teamNumber.isEmpty {
            if let number = Int(teamNumber), (1...99_999).contains(number) {
                team = number
            } else {
                errors[.team] = AccountStore.teamNumberRule
            }
        }
        if password.isEmpty {
            errors[.password] = "Email and password are required."
        } else if password.count < 8 {
            errors[.password] = AccountStore.passwordRule
        }
        fieldErrors = errors
        if let first = [Field.email, .username, .team, .password].first(where: { errors[$0] != nil }) {
            focus = first
            accountAnnounce(errors[first] ?? "")
            return
        }

        focus = nil
        isSubmitting = true
        Task {
            defer { isSubmitting = false }
            do {
                let outcome = try await account.signUp(
                    email: emailValue, password: password, username: handle,
                    fullName: fullName.accountTrimmed.isEmpty ? nil : fullName.accountTrimmed,
                    teamNumber: team, emailOptIn: emailOptIn, ref: referrer, via: via
                )
                switch outcome {
                case .confirmEmail:
                    Haptics.success()
                    password = ""
                    LF.Motion.perform(LF.Motion.reveal) { sentTo = emailValue.lowercased() }
                    accountAnnounce("Account made. Check your inbox for the confirmation link.")
                case .exists:
                    password = ""
                    goToSignIn(email: emailValue.lowercased(), notice: .exists)
                }
            } catch {
                self.error = error.accountMessage
            }
        }
    }

    private func goToSignIn(email: String, notice: SignInView.Notice) {
        if let onSignIn {
            onSignIn(email, notice)
        } else {
            existingEmail = email
        }
    }

    static func looksLikeEmail(_ value: String) -> Bool {
        let parts = value.split(separator: "@", omittingEmptySubsequences: false)
        guard parts.count == 2, !parts[0].isEmpty, parts[1].contains(".") else { return false }
        return !value.contains(" ") && !parts[1].hasSuffix(".") && !parts[1].hasPrefix(".")
    }
}

/// What the account opens, as three figures between two rules: the catalog's departments and
/// lessons, and no paywall. On a regular column only (one idea per screen on a phone), or
/// `always` (a Duo's right-hand page). Nothing until the catalog has its counts.
private struct SignUpFigures: View {
    let departments: Int
    let lessons: Int
    var always: Bool

    @Environment(\.pitRegular) private var regular

    var body: some View {
        if (regular || always), departments > 0, lessons > 0 {
            VStack(spacing: 0) {
                Rule()
                FigureStrip(figures: [
                    FigureStrip.Item(value: departments.formatted(), label: "Departments, one per job on a team"),
                    FigureStrip.Item(value: lessons.formatted(), label: "Lessons, readable right now"),
                    FigureStrip.Item(value: "0", label: "Paywalls, trials or card fields"),
                ])
                Rule()
            }
        }
    }
}

// MARK: - Reminder email consent

/// The unticked box from the site's sign-up form, with its exact words. The privacy
/// policy link sits on its own line inside the same row so tapping it never ticks the box.
struct ReminderEmailConsent: View {
    @Binding var isOn: Bool

    var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            Toggle(isOn: $isOn) {
                Text("Email me the occasional reminder about my next lesson. Optional, and you can change it in Settings.")
            }
            .toggleStyle(.pitCheckbox)

            // One line while it fits whole; the link under "Here's the" otherwise, never
            // the words squeezed into columns.
            ViewThatFits(in: .horizontal) {
                HStack(spacing: 0) {
                    Text("Here's the ").fixedSize()
                    privacyLink.fixedSize()
                    Text(".").fixedSize()
                }
                VStack(alignment: .leading, spacing: 0) {
                    Text("Here's the")
                    HStack(spacing: 0) {
                        privacyLink
                        Text(".")
                    }
                }
            }
            .font(LF.Fonts.body(15, relativeTo: .subheadline))
            .foregroundStyle(LF.Palette.ink)
            // Level with the sentence above, past the 22pt box and its 12pt gap.
            .padding(.leading, 34)
            .accessibilityElement(children: .contain)
        }
    }

    private var privacyLink: some View {
        Link("privacy policy", destination: AccountLinks.privacy)
            .buttonStyle(AccountTextButtonStyle(size: 15))
    }
}

// MARK: - Check your email

/// After sign-up: where the link went, what to do when it doesn't arrive, and the way back
/// to sign in (the site's `/auth/verify-email`).
struct SignUpCheckInboxView: View {
    let email: String
    var onSignIn: () -> Void
    var onStartOver: () -> Void

    @Environment(AccountStore.self) private var account
    @State private var resend: ResendState = .idle
    @State private var resendError: String?

    enum ResendState { case idle, sending, sent }

    /// The site's three checks, word for word (`src/app/auth/verify-email/page.tsx`).
    private let checks: [(term: String, text: String)] = [
        ("Wait a minute", "Mail is queued, not instant. A minute or two is normal, and refreshing the inbox doesn't make it faster."),
        ("Search for it", "Search your mail for LearnFRC instead of scrolling. New mail doesn't always sort to the top, especially on a school account."),
        ("Check spam", "Then check spam and any Promotions tab. A first message from an address you've never written to is exactly what those filters catch."),
    ]

    var body: some View {
        AccountPage(maxWidth: 1080, fold: .spread) { page in
            if let pages = page.pages {
                // An open iPhone Duo: where the link went and what to do on the left page,
                // what to check when it doesn't arrive on the right.
                FoldPages(pages) {
                    VStack(alignment: .leading, spacing: 0) {
                        header
                        actions.padding(.top, 28)
                    }
                } trailing: {
                    checklist
                }
            } else {
                VStack(alignment: .leading, spacing: 0) {
                    header
                    actions.padding(.top, 28)
                    checklist.padding(.top, 48)
                }
                .frame(maxWidth: AccountForm.width, alignment: .leading)
                .frame(maxWidth: .infinity)
            }
        }
    }

    private var header: some View {
        VStack(alignment: .leading, spacing: 12) {
            AccountHeader(title: "Check your email", lede: "We sent a link to \(email).")
                .textSelection(.enabled)
            AccountSubText("One tap confirms the address is yours. The link opens learnfrc.com; after that, come back here and sign in with the same email and password.")
                .frame(maxWidth: 620, alignment: .leading)
        }
    }

    private var checklist: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("Nothing there yet?")
                .lfText(.h3)
            AccountSubText("Work down these in order. Most of the time it's the third one.")
                .padding(.top, 8)
            AccountStepList(steps: checks)
                .padding(.top, 20)
        }
    }

    private var actions: some View {
        VStack(alignment: .leading, spacing: 12) {
            Button("I've confirmed it, sign me in", action: onSignIn)
                .buttonStyle(.goFull)
            Button(resendLabel, action: sendAgain)
                .buttonStyle(.lineFull)
                .disabled(resend != .idle)
            if let resendError {
                AccountErrorNotice(resendError)
            }
            VStack(alignment: .leading, spacing: 0) {
                Text("Typed the address wrong?")
                    .lfText(.small)
                Button("Use a different email", action: onStartOver)
                    .buttonStyle(.textLinkMuted)
                Text("Nothing is lost, the half-made account just never gets used.")
                    .lfText(.small)
                    .fixedSize(horizontal: false, vertical: true)
            }
            .padding(.top, 8)
        }
    }

    private var resendLabel: String {
        switch resend {
        case .idle: "Send it again"
        case .sending: "Sending"
        case .sent: "Sent again"
        }
    }

    private func sendAgain() {
        resend = .sending
        resendError = nil
        Task {
            do {
                try await account.resendConfirmation(email: email)
                resend = .sent
                accountAnnounce("Verification email sent again.")
            } catch {
                resend = .idle
                resendError = error.accountMessage
            }
        }
    }
}

/// Steps to work down in order, drawn like the site's lane (`.lane`): an LED column joined by
/// a 2pt line, each step's name over its sentence. The first is lit: start here.
private struct AccountStepList: View {
    let steps: [(term: String, text: String)]

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            ForEach(steps.indices, id: \.self) { index in
                let step = steps[index]
                HStack(alignment: .top, spacing: 14) {
                    LED(index == 0)
                        .padding(.top, 4)
                    VStack(alignment: .leading, spacing: 4) {
                        Text(step.term)
                            .font(LF.Fonts.body(15, weight: .medium, relativeTo: .subheadline))
                            .foregroundStyle(LF.Palette.ink)
                            .fixedSize(horizontal: false, vertical: true)
                        Text(step.text)
                            .lfText(.small)
                            .fixedSize(horizontal: false, vertical: true)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.bottom, 16)
                }
                .overlay(alignment: .topLeading) {
                    if index < steps.count - 1 {
                        RoundedRectangle(cornerRadius: LF.Radius.bar, style: .continuous)
                            .fill(LF.Palette.line)
                            .frame(width: 2)
                            .frame(maxHeight: .infinity)
                            .padding(.top, 20)
                            .padding(.bottom, -6)
                            .offset(x: 5)
                            .accessibilityHidden(true)
                    }
                }
                .accessibilityElement(children: .combine)
            }
        }
    }
}

// MARK: - Previews

#Preview("Sign up, iPhone", traits: .fixedLayout(width: 393, height: 1500)) {
    NavigationStack { SignUpView() }
        .appEnvironment(.preview(signedIn: false))
}

#Preview("Sign up, invited, dark", traits: .fixedLayout(width: 393, height: 1500)) {
    NavigationStack { SignUpView(referrer: "kai_cad", via: "team-invite") }
        .appEnvironment(.preview(signedIn: false))
        .environment(\.colorScheme, .dark)
}

#Preview("Sign up, iPad", traits: .fixedLayout(width: 1024, height: 1400)) {
    NavigationStack { SignUpView() }
        .appEnvironment(.preview(signedIn: false))
}

#Preview("Sign up, iPad, dark", traits: .fixedLayout(width: 1024, height: 1400)) {
    NavigationStack { SignUpView() }
        .appEnvironment(.preview(signedIn: false))
        .environment(\.colorScheme, .dark)
}

#Preview("Sign up, iPhone, AX3", traits: .fixedLayout(width: 393, height: 3200)) {
    NavigationStack { SignUpView() }
        .appEnvironment(.preview(signedIn: false))
        .environment(\.dynamicTypeSize, .accessibility3)
}

#Preview("Check your email, iPhone", traits: .fixedLayout(width: 393, height: 1200)) {
    NavigationStack {
        SignUpCheckInboxView(email: "maya@example.com", onSignIn: {}, onStartOver: {})
    }
    .appEnvironment(.preview(signedIn: false))
}

#Preview("Check your email, iPad, dark", traits: .fixedLayout(width: 1024, height: 900)) {
    NavigationStack {
        SignUpCheckInboxView(email: "maya@example.com", onSignIn: {}, onStartOver: {})
    }
    .appEnvironment(.preview(signedIn: false))
    .environment(\.colorScheme, .dark)
}
