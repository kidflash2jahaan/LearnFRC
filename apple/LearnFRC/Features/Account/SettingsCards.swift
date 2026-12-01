import SwiftUI

// The cards on the Settings page, each one self-contained: a `PitCard` with an h3, a `small`
// line under it, and its controls. The two reminder parts are drawn inside one card
// (`SettingsRemindersCard`), so they draw no card of their own.

// MARK: - Identity

/// The member record at the top of Settings (the site's `IdentityCard`): whose settings these
/// are, the chips, and the three facts people look settings up to check. Read-only, so it's a
/// record with rules rather than another form. Side by side when the card is wide, stacked in
/// the rail and on a phone.
struct SettingsIdentityCard: View {
    let me: Me
    var xp: Int

    var body: some View {
        PitCard(padding: 0) {
            ViewThatFits(in: .horizontal) {
                HStack(alignment: .center, spacing: 0) {
                    who.frame(maxWidth: .infinity, alignment: .leading)
                    Rule(.vertical)
                    facts.frame(width: 260)
                }
                .frame(minWidth: 560)
                VStack(alignment: .leading, spacing: 0) {
                    who
                    Rule()
                    facts
                }
            }
            .fixedSize(horizontal: false, vertical: true)
        }
    }

    private var p: Profile { me.profile }

    private var displayName: String {
        if let name = p.fullName?.accountTrimmed, !name.isEmpty { return name }
        return p.username ?? me.user.email ?? "Your account"
    }

    private var who: some View {
        VStack(alignment: .leading, spacing: 14) {
            HStack(spacing: 14) {
                InitialsAvatar(name: displayName, seed: p.username ?? me.user.email, imageURL: p.avatarURL, size: 56)
                VStack(alignment: .leading, spacing: 4) {
                    Text(displayName)
                        .lfText(.h4)
                        .lineLimit(2)
                    Text(p.handle ?? me.user.email ?? "")
                        .lfText(.small)
                        .lineLimit(1)
                        .truncationMode(.middle)
                }
            }
            // Wraps onto a second line at the largest text sizes instead of cutting the words.
            AccountFlowLayout(spacing: 8) {
                PitChip(p.roleKind == .other ? "Team member" : p.roleKind.displayName)
                PitChip(p.tier)
                // The site's filled "admin" tag, for site admins only (it's empty otherwise).
                AdminIdentityTag()
            }
        }
        .padding(20)
        .accessibilityElement(children: .combine)
    }

    private var facts: some View {
        VStack(alignment: .leading, spacing: 0) {
            fact("FRC team", value: p.teamNumber.map(String.init), missing: "None on file")
            Rule()
            fact("XP earned", value: xp.formatted(), missing: "")
            Rule()
            fact("Member since", value: p.createdAt?.formatted(.dateTime.month(.abbreviated).year()), missing: "Not recorded")
        }
        .padding(.horizontal, 20)
        .padding(.vertical, 6)
    }

    private func fact(_ label: String, value: String?, missing: String) -> some View {
        HStack(alignment: .firstTextBaseline, spacing: 12) {
            Text(label)
                .lfText(.small)
            Spacer(minLength: 8)
            if let value {
                Text(value)
                    .font(LF.Fonts.body(15, weight: .medium, relativeTo: .subheadline))
                    .monospacedDigit()
                    .foregroundStyle(LF.Palette.ink)
            } else {
                LabelText(missing)
            }
        }
        .padding(.vertical, 11)
        .accessibilityElement(children: .combine)
    }
}

// MARK: - Reminders

/// The reminders card: reminder emails (an account's, so only when signed in), then this
/// device's study reminder, under one h3.
struct SettingsRemindersCard: View {
    let me: Me?

    var body: some View {
        PitCard {
            AccountCardTitle("Reminders")
            AccountSubText(me == nil ? "Off unless you say so." : "All of them off unless you say so.")
                .padding(.top, 6)

            if let me {
                SettingsEmailRemindersCard(me: me)
                    .id(me.user.id)
                    .padding(.top, 20)
                Rule()
                    .padding(.top, 20)
            }

            SettingsDailyReminderCard()
                .padding(.top, 20)
        }
    }
}

/// The reminder-email switch (the site's `EmailPrefsCard`). It saves the moment it's
/// flipped: the knob moves first and snaps back if the save fails. Drawn inside
/// `SettingsRemindersCard`.
struct SettingsEmailRemindersCard: View {
    let me: Me

    @Environment(AccountStore.self) private var account
    @State private var on: Bool
    @State private var isSaving = false
    @State private var error: String?

    init(me: Me) {
        self.me = me
        _on = State(initialValue: me.profile.emailOptIn)
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("Reminder emails")
                .lfText(.h4)
            AccountSubText(Text("Now and then we can email you a reminder about your next lesson, picked up from where you left off. They're off unless you turn them on, and every one has a one-click unsubscribe. Account emails like verification and password resets still come either way. [Privacy policy](https://learnfrc.com/privacy)."))
                .padding(.top, 6)

            Toggle(isOn: Binding(get: { on }, set: flip)) {
                VStack(alignment: .leading, spacing: 3) {
                    Text("Send me reminder emails")
                        .font(LF.Fonts.body(16, weight: .medium, relativeTo: .callout))
                        .foregroundStyle(LF.Palette.ink)
                    FieldHint(on ? "You can turn it off any time." : "Nothing but account emails.")
                }
            }
            .toggleStyle(.pitSwitch)
            .disabled(isSaving || me.isProvisional)
            .padding(.top, 14)
            if let error {
                FieldError(error)
                    .padding(.top, 8)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .onChange(of: me.profile.emailOptIn) { _, new in
            if !isSaving { on = new }
        }
    }

    private func flip(_ next: Bool) {
        guard !isSaving else { return }
        on = next
        error = nil
        isSaving = true
        Task {
            defer { isSaving = false }
            do {
                try await account.setEmailOptIn(next)
                accountAnnounce(next ? "Reminder emails are on." : "Reminder emails are off.")
            } catch {
                on = !next
                self.error = error.accountMessage
            }
        }
    }
}

// MARK: - Daily reminder (this device)

/// The on-device study reminder, driven by `ReminderScheduler` (Features/System), which owns
/// the choice, the permission prompt and the scheduling: at most one a day, at the time and on
/// the days the person picks. Drawn inside `SettingsRemindersCard`.
struct SettingsDailyReminderCard: View {
    @Bindable private var scheduler: ReminderScheduler
    @Environment(\.openURL) private var openURL
    @Environment(\.scenePhase) private var scenePhase

    init(scheduler: ReminderScheduler = .shared) {
        self.scheduler = scheduler
    }

    private var isOn: Binding<Bool> {
        Binding(
            get: { scheduler.isEnabled },
            set: { on in
                Task {
                    let worked = await scheduler.setEnabled(on)
                    if on, worked { accountAnnounce("Reminders on. \(scheduler.scheduleSummary).") }
                }
            }
        )
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("Study reminders")
                .lfText(.h4)
            AccountSubText(ReminderScheduler.footnote)
                .padding(.top, 6)

            VStack(alignment: .leading, spacing: 14) {
                Toggle(isOn: isOn) {
                    VStack(alignment: .leading, spacing: 3) {
                        Text("Remind me to study")
                            .font(LF.Fonts.body(16, weight: .medium, relativeTo: .callout))
                            .foregroundStyle(LF.Palette.ink)
                        FieldHint(scheduler.isEnabled ? "\(scheduler.scheduleSummary)." : "No notifications from LearnFRC.")
                    }
                }
                .toggleStyle(.pitSwitch)
                .disabled(scheduler.isWorking)

                if scheduler.isEnabled {
                    ViewThatFits(in: .horizontal) {
                        HStack(alignment: .top, spacing: 16) {
                            timeField
                            daysField
                        }
                        .frame(minWidth: 440)
                        VStack(alignment: .leading, spacing: 14) {
                            timeField
                            daysField
                        }
                    }
                    .transition(.opacity)

                    if let status = scheduler.statusLine, scheduler.permission != .denied {
                        HStack(alignment: .firstTextBaseline, spacing: 8) {
                            if scheduler.hasNothingToRemind {
                                CheckGlyph(size: 13)
                            } else {
                                LED(true, size: .small)
                            }
                            LabelText(status)
                                .fixedSize(horizontal: false, vertical: true)
                        }
                        .accessibilityElement(children: .combine)
                    }
                }

                if scheduler.permission == .denied {
                    PitNotice(
                        kind: .info,
                        title: "Notifications are off",
                        message: "Notifications are off for LearnFRC, so reminders can't arrive. You can turn them on in Settings."
                    ) {
                        if let url = ReminderScheduler.systemSettingsURL {
                            Button("Open notification settings") { openURL(url) }
                        }
                    }
                }
            }
            .padding(.top, 14)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .lfAnimation(LF.Motion.hoverIn, value: scheduler.isEnabled)
        .task { await scheduler.refreshPermission() }
        .onChange(of: scenePhase) { _, phase in
            guard phase == .active else { return }
            Task { await scheduler.refreshPermission() }
        }
    }

    private var timeField: some View {
        VStack(alignment: .leading, spacing: 6) {
            FieldLabel("Time")
                .accessibilityHidden(true)
            // A native picker: it follows the app's tint.
            DatePicker("Reminder time", selection: $scheduler.time, displayedComponents: .hourAndMinute)
                .labelsHidden()
                #if os(macOS)
                .datePickerStyle(.stepperField)
                #endif
                .frame(minHeight: LF.Metrics.tap, alignment: .leading)
        }
    }

    private var daysField: some View {
        VStack(alignment: .leading, spacing: 6) {
            FieldLabel("Days")
                .accessibilityHidden(true)
            PitMenuField(scheduler.daysSummary) {
                Section {
                    preset("Every day", ReminderScheduler.everyDay)
                    preset("Weekdays", ReminderScheduler.weekdaysOnly)
                    preset("Weekends", ReminderScheduler.weekendsOnly)
                }
                Section("Pick days") {
                    ForEach(scheduler.orderedWeekdays, id: \.self) { day in
                        Toggle(Self.dayName(day), isOn: Binding(
                            get: { scheduler.weekdays.contains(day) },
                            set: { _ in scheduler.toggleWeekday(day) }
                        ))
                        // The last day can't be unticked; switch reminders off instead.
                        .disabled(scheduler.weekdays == [day])
                    }
                }
                #if os(iOS)
                .menuActionDismissBehavior(.disabled)   // tick several days without the menu closing
                #endif
            }
            .accessibilityLabel("Days")
            .accessibilityValue(scheduler.daysSummary)
        }
    }

    private func preset(_ title: String, _ days: Set<Int>) -> some View {
        Button {
            scheduler.setWeekdays(days)
        } label: {
            if scheduler.weekdays == days {
                Label(title, systemImage: "checkmark")
            } else {
                Text(title)
            }
        }
    }

    private static func dayName(_ weekday: Int) -> String {
        let symbols = Calendar.current.weekdaySymbols
        return (1...7).contains(weekday) ? symbols[weekday - 1] : ""
    }
}

// MARK: - Appearance

/// Match the device, Light or Dark, as three tiles to pick from (spec 4.27): side by side when
/// the card has room for all three, otherwise one per row with the preview beside its name
/// (the smallest iPhone, large text), and at the accessibility sizes each preview above its
/// name so the name gets the whole width. Nothing in a tile has a fixed width, so the card
/// never pushes the page past its gutters, and the choice of layout comes from the width the
/// card is offered (`ViewThatFits`), never from a width measured into state.
struct SettingsAppearanceCard: View {
    @AppStorage(AppearancePreference.storageKey) private var raw = AppearancePreference.system.rawValue
    @Environment(\.dynamicTypeSize) private var typeSize
    /// The narrowest a tile can be with its name on one line; grows with the text size.
    @ScaledMetric(relativeTo: .body) private var minTileWidth: CGFloat = 112

    private var selection: AppearancePreference { AppearancePreference(rawValue: raw) ?? .system }

    private static let spacing: CGFloat = 12

    var body: some View {
        PitCard {
            AccountCardTitle("Appearance")
            AccountSubText("Light, dark, or whatever your device is set to. This only changes this device.")
                .padding(.top, 6)

            Group {
                if typeSize.isAccessibilitySize {
                    VStack(spacing: 10) { tiles(.stacked) }
                } else {
                    // Side by side only when every tile gets at least `minTileWidth`.
                    ViewThatFits(in: .horizontal) {
                        HStack(alignment: .top, spacing: Self.spacing) { tiles(.column) }
                        VStack(spacing: 10) { tiles(.row) }
                    }
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.top, 18)
        }
        .sensoryFeedback(.selection, trigger: raw)
    }

    @ViewBuilder
    private func tiles(_ style: AppearanceTile.Style) -> some View {
        ForEach(AppearancePreference.allCases) { option in
            Button {
                raw = option.rawValue
            } label: {
                AppearanceTile(option: option, selected: option == selection, style: style)
            }
            .buttonStyle(.plain)
            // A side-by-side tile asks for its narrowest width, which is what ViewThatFits checks.
            .frame(minWidth: style == .column ? minTileWidth : nil, idealWidth: style == .column ? minTileWidth : nil, maxWidth: .infinity)
            .accessibilityLabel("\(option.title), \(option.caption)")
            .accessibilityAddTraits(option == selection ? [.isSelected] : [])
        }
    }
}

/// One appearance choice (spec 4.27): a 1pt line border at radius 14, a mini Pit Lane page,
/// the name with an LED before it (lit when chosen) and its caption. Chosen: a 1.5pt ink
/// border as well, so the choice never rests on the LED alone.
private struct AppearanceTile: View {
    enum Style: Hashable {
        /// Side by side: the preview on top, the name under it.
        case column
        /// One per row: the preview on the left, the name and caption beside it.
        case row
        /// One per row at the accessibility sizes: a short preview across the top, the name under it.
        case stacked
    }

    let option: AppearancePreference
    let selected: Bool
    var style: Style = .column

    @State private var isHovering = false
    @ScaledMetric(relativeTo: .body) private var swatchHeight: CGFloat = 70
    @ScaledMetric(relativeTo: .body) private var rowSwatchWidth: CGFloat = 84

    /// The thumbnail stops growing past the largest standard size: it's a picture, and the
    /// room is better spent on the name.
    private var rowPageWidth: CGFloat { min(rowSwatchWidth, 112) }
    private var stackedPageHeight: CGFloat { min(swatchHeight, 92) }

    private var kind: PitAppearancePreview.Kind {
        switch option {
        case .system: .system
        case .paper: .light
        case .night: .dark
        }
    }

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: LF.Radius.m, style: .continuous)
        Group {
            switch style {
            case .row:
                HStack(alignment: .center, spacing: 14) {
                    preview
                        .frame(width: rowPageWidth, height: rowPageWidth * 0.75)
                    label
                        .frame(maxWidth: .infinity, alignment: .leading)
                }
                .frame(minHeight: LF.Metrics.tap)
            case .stacked:
                VStack(alignment: .leading, spacing: 10) {
                    preview
                        .frame(height: stackedPageHeight)
                        .frame(maxWidth: .infinity)
                    label
                        .frame(maxWidth: .infinity, alignment: .leading)
                }
            case .column:
                VStack(alignment: .leading, spacing: 10) {
                    preview
                        .frame(height: swatchHeight)
                        .frame(maxWidth: .infinity)
                    label
                }
            }
        }
        .padding(10)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(LF.Palette.surface, in: shape)
        .overlay {
            shape.strokeBorder(selected ? LF.Palette.ink : (isHovering ? LF.Palette.lineStrong : LF.Palette.line),
                               lineWidth: selected ? 1.5 : 1)
        }
        .contentShape(shape)
        .onHover { isHovering = $0 }
    }

    private var preview: some View {
        PitAppearancePreview(kind)
            .frame(minWidth: 0, maxWidth: .infinity, minHeight: 0, maxHeight: .infinity)
    }

    private var label: some View {
        VStack(alignment: .leading, spacing: 4) {
            HStack(alignment: .firstTextBaseline, spacing: 8) {
                LED(selected)
                    .alignmentGuide(.firstTextBaseline) { d in d[VerticalAlignment.center] + 4 }
                Text(option.title)
                    .font(LF.Fonts.body(15, weight: selected ? .semibold : .medium, relativeTo: .subheadline))
                    .foregroundStyle(LF.Palette.ink)
                    .fixedSize(horizontal: false, vertical: true)
            }
            LabelText(option.caption)
                .fixedSize(horizontal: false, vertical: true)
        }
    }
}

// MARK: - Password

/// Change the password while signed in. It's the same password on learnfrc.com. The form
/// opens under a disclosure row.
struct SettingsPasswordCard: View {
    @Environment(AccountStore.self) private var account

    @State private var isOpen = false
    @State private var password = ""
    @State private var confirm = ""
    @State private var error: String?
    @State private var passwordError: String?
    @State private var confirmError: String?
    @State private var isSaving = false
    @State private var done = false
    @FocusState private var focus: Field?

    private enum Field: Hashable { case password, confirm }

    /// The disclosure row's state: opening it starts afresh and puts the caret in the box;
    /// closing it is Cancel.
    private var openBinding: Binding<Bool> {
        Binding(
            get: { isOpen },
            set: { open in
                if open {
                    done = false
                    isOpen = true
                    focus = .password
                } else {
                    reset()
                    isOpen = false
                }
            }
        )
    }

    var body: some View {
        PitCard {
            AccountCardTitle("Password")
            AccountSubText("One password for the app and learnfrc.com. Changing it here changes it everywhere you sign in.")
                .padding(.top, 6)

            VStack(alignment: .leading, spacing: 16) {
                if done {
                    AccountNote("Use the new one next time you sign in, here or on learnfrc.com.", title: "Password changed", lit: true)
                }
                PitDisclosureRow(title: "Change my password", isOpen: openBinding)
                if isOpen {
                    VStack(alignment: .leading, spacing: 20) {
                        if let error { AccountErrorNotice(error) }
                        AccountField(
                            "New password", text: $password, kind: .password(new: true),
                            focus: $focus, field: .password,
                            hint: "At least 8 characters, letters and numbers.",
                            error: passwordError,
                            onSubmit: { focus = .confirm }
                        )
                        AccountField(
                            "Type it again", text: $confirm, kind: .password(new: true),
                            focus: $focus, field: .confirm,
                            error: confirmError,
                            submitLabel: .done,
                            onSubmit: save
                        )
                        HStack(spacing: 12) {
                            Button(action: save) { Text(isSaving ? "Updating" : "Update") }
                                .buttonStyle(.ink)
                            Button("Cancel", action: close)
                                .buttonStyle(.ghostSmall)
                        }
                        .disabled(isSaving)
                    }
                    .transition(.opacity)
                }
            }
            .padding(.top, 14)
        }
        .accountKeyboardBar($focus, order: [.password, .confirm], action: "Update", actionEnabled: !isSaving, perform: save)
        .sensoryFeedback(.error, trigger: error) { old, new in old == nil && new != nil }
    }

    private func reset() {
        password = ""
        confirm = ""
        error = nil
        passwordError = nil
        confirmError = nil
        focus = nil
    }

    private func close() {
        reset()
        LF.Motion.perform(LF.Motion.accordion) { isOpen = false }
    }

    private func save() {
        guard !isSaving else { return }
        error = nil
        passwordError = nil
        confirmError = nil
        if password.count < 8 {
            passwordError = AccountStore.passwordRule
            focus = .password
            return
        }
        if password != confirm {
            confirmError = "Those passwords don't match."
            focus = .confirm
            return
        }
        focus = nil
        isSaving = true
        Task {
            defer { isSaving = false }
            do {
                try await account.changePassword(password)
                close()
                done = true
                Haptics.success()
                accountAnnounce("Password changed.")
            } catch {
                self.error = error.accountMessage
            }
        }
    }
}

// MARK: - Session

/// Who's signed in here, and Sign out, which clears this device only.
struct SettingsSessionSection: View {
    let me: Me

    @Environment(AccountStore.self) private var account
    @Environment(ProgressStore.self) private var progress
    @State private var isSigningOut = false
    @State private var confirming = false

    var body: some View {
        PitCard {
            AccountCardTitle("Session")
            VStack(alignment: .leading, spacing: 16) {
                explanation
                signOutButton
            }
            .padding(.top, 10)
        }
        .confirmationDialog("Sign out of LearnFRC?", isPresented: $confirming, titleVisibility: .visible) {
            Button("Sign out", role: .destructive, action: signOut)
            Button("Stay signed in", role: .cancel) {}
        } message: {
            Text(pendingMessage)
        }
        // A link or a search takes the window elsewhere: the question goes with the screen.
        .closesOnNavigation($confirming)
    }

    private var pendingCount: Int { progress.pendingLessonIDs.count }

    private var pendingMessage: String {
        let lessons = pendingCount == 1 ? "1 lesson" : "\(pendingCount) lessons"
        return "\(lessons) finished offline haven't reached learnfrc.com yet. They stay on this device and send the next time you sign in here."
    }

    private var explanation: some View {
        Text("Signed in as \(Text(me.user.email ?? "this account").font(LF.Fonts.body(14, weight: .medium, relativeTo: .subheadline)).foregroundStyle(LF.Palette.ink)). Signing out clears this device only. Your progress, XP and certificates stay exactly where they are.")
            .lfText(.small)
            .fixedSize(horizontal: false, vertical: true)
            .frame(maxWidth: 520, alignment: .leading)
    }

    private var signOutButton: some View {
        Button(isSigningOut ? "Signing out" : "Sign out") {
            if pendingCount > 0 { confirming = true } else { signOut() }
        }
        .buttonStyle(.line)
        .disabled(isSigningOut)
        .fixedSize()
    }

    private func signOut() {
        isSigningOut = true
        Task {
            await account.signOut()
            isSigningOut = false
            accountAnnounce("Signed out.")
        }
    }
}

// MARK: - Delete account

/// Account deletion behind a typed confirmation (the site's `DangerZone`). It takes the
/// profile, progress, XP and bookmarks with it on learnfrc.com, and there's no undo. The
/// heading stays ink; the one red thing on the page is Permanently delete.
struct SettingsDeleteAccountBox: View {
    var onDeleted: () -> Void

    @Environment(AccountStore.self) private var account
    @State private var confirming = false
    @State private var typed = ""
    @State private var isDeleting = false
    @State private var error: String?
    @FocusState private var focus: Field?

    private enum Field: Hashable { case confirm }

    var body: some View {
        PitCard {
            AccountCardTitle("Delete your account", color: LF.Palette.ink)
            AccountSubText("This removes your profile, your progress, your XP and your bookmarks from learnfrc.com. Certificates you have already saved stay on your device, but nothing here can be restored.")
                .padding(.top, 6)

            if confirming {
                VStack(alignment: .leading, spacing: 20) {
                    if let error { AccountErrorNotice(error) }
                    AccountField(
                        "Type DELETE to confirm", text: $typed, kind: .confirmation,
                        focus: $focus, field: .confirm,
                        prompt: "DELETE",
                        submitLabel: .done,
                        onSubmit: delete
                    )
                    .frame(maxWidth: 320, alignment: .leading)
                    ViewThatFits(in: .horizontal) {
                        HStack(spacing: 12) { deleteButtons }
                        VStack(alignment: .leading, spacing: 12) { deleteButtons }
                    }
                }
                .padding(.top, 20)
                .transition(.opacity)
            } else {
                Button("Delete my account") {
                    LF.Motion.perform(LF.Motion.hoverIn) { confirming = true }
                    focus = .confirm
                }
                .buttonStyle(.line)
                .padding(.top, 20)
            }
        }
        .sensoryFeedback(.error, trigger: error) { old, new in old == nil && new != nil }
    }

    @ViewBuilder
    private var deleteButtons: some View {
        Button(isDeleting ? "Deleting" : "Permanently delete", action: delete)
            .buttonStyle(.danger)
            .disabled(isDeleting || typed != "DELETE")
            .accessibilityHint(typed == "DELETE" ? "Deletes the account. This can't be undone." : "Type DELETE first.")
        Button("Keep my account") {
            typed = ""
            error = nil
            focus = nil
            LF.Motion.perform(LF.Motion.hoverIn) { confirming = false }
        }
        .buttonStyle(.ghost)
        .disabled(isDeleting)
    }

    private func delete() {
        guard typed == "DELETE", !isDeleting else { return }
        error = nil
        focus = nil
        isDeleting = true
        Task {
            defer { isDeleting = false }
            do {
                // The cached team sheet goes with the account: `deleteAccount` removes the
                // community files and `AppModel` forgets this session's copies on `.deleted`.
                try await account.deleteAccount()
                accountAnnounce("Account deleted.")
                onDeleted()
            } catch {
                self.error = error.accountMessage
            }
        }
    }
}

// MARK: - About

/// The policies and the site, opened in the browser; the contact address, which opens a new
/// email; and FIRST's trademark notice under the version. Ruled rows, no card.
struct SettingsAboutSection: View {
    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            AccountSectionHeading(title: "About")
            PitRows {
                row("Privacy policy", detail: "learnfrc.com/privacy", url: AccountLinks.privacy)
                row("Terms of Service", detail: "learnfrc.com/terms", url: AccountLinks.terms)
                row("LearnFRC on the web", detail: "learnfrc.com", url: AccountLinks.site)
                // The public contact address, the same one the site prints everywhere
                // (App Review 1.2 asks for contact details people can find).
                row("Contact", detail: AccountLinks.contactEmail, url: AccountLinks.contact, hint: "Writes an email")
                row("Contact form", detail: "learnfrc.com/contact", url: AccountLinks.contactPage)
            }
            .padding(.top, 12)
            LabelText("LearnFRC \(AppConfig.appVersion)")
                .padding(.top, 16)
                .textSelection(.enabled)
            // FIRST's trademark notice, as the site's footer carries it.
            FieldHint(AppConfig.firstTrademarkNotice)
                .padding(.top, 6)
        }
    }

    private func row(_ title: String, detail: String, url: URL, hint: String = "Opens in your browser") -> some View {
        Link(destination: url) {
            HStack(spacing: 12) {
                VStack(alignment: .leading, spacing: 2) {
                    Text(title)
                        .font(LF.Fonts.body(16, weight: .medium, relativeTo: .callout))
                        .foregroundStyle(LF.Palette.ink)
                    LabelText(detail)
                }
                Spacer(minLength: 8)
                PitArrow(.out)
                    .foregroundStyle(LF.Palette.muted)
            }
        }
        .buttonStyle(.row)
        .accessibilityHint(hint)
    }
}
