import SwiftUI

// The small admin pieces other screens place: the You tab's admin card and "Teach a live class"
// row, the Settings identity card's "Admin" chip, and the Go menu's items. Each draws nothing
// unless the server has said this account holds the role (or, for the teach row, that classes
// are open), and each keeps that fresh for the signed-in account on its own.

// MARK: - You tab

/// The You tab's "Site admin" card: Admin (the numbers and the feedback inbox) for admins, and
/// Admin team for super admins. Nothing for everyone else.
struct AdminYouSection: View {
    /// Space above the card when it shows (it draws nothing, and takes no room, otherwise).
    var topPadding: CGFloat = 36

    @Environment(AdminStore.self) private var injected: AdminStore?
    @Environment(AccountStore.self) private var account
    @Environment(\.scenePhase) private var scenePhase

    private var admin: AdminStore { injected ?? .shared }

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            if admin.isAdmin {
                box.padding(.top, topPadding)
            }
        }
        .task(id: account.userID) {
            await admin.sync(userID: account.userID)
        }
        .onChange(of: scenePhase) { _, phase in
            guard phase == .active else { return }
            Task { await admin.sync(userID: account.userID) }
        }
    }

    private var box: some View {
        let summary = admin.summary
        return PitCard {
            Text("Site admin")
                .lfText(.h4)
            PitRows {
                AdminLink(to: .dashboard) {
                    row(
                        title: "Admin",
                        detail: "The numbers and the feedback inbox.",
                        badge: summary.flatMap { $0.openFeedback > 0 ? "\($0.openFeedback) open" : nil }
                    )
                }
                .buttonStyle(.row)
                .accessibilityHint("Opens the admin panel")
                if admin.isSuperAdmin {
                    AdminLink(to: .team) {
                        row(title: "Admin team", detail: waitingLine(summary?.pendingApplications), badge: nil)
                    }
                    .buttonStyle(.row)
                    .accessibilityHint("Opens the admin team desk")
                }
            }
            .padding(.top, 12)
        }
    }

    private func waitingLine(_ count: Int?) -> String {
        switch count {
        case nil: "Applications, the team, and every decision."
        case 0: "Nobody is waiting."
        case 1: "1 application waiting"
        default: "\(count ?? 0) applications waiting"
        }
    }

    private func row(title: String, detail: String, badge: String?) -> some View {
        HStack(alignment: .center, spacing: 12) {
            VStack(alignment: .leading, spacing: 3) {
                AdminFlowLayout(spacing: 10, lineSpacing: 6) {
                    Text(title)
                        .font(LF.Fonts.body(16, weight: .medium, relativeTo: .callout))
                        .foregroundStyle(LF.Palette.ink)
                    if let badge { PitChip(badge) }
                }
                Text(detail)
                    .lfText(.small)
                    .multilineTextAlignment(.leading)
                    .fixedSize(horizontal: false, vertical: true)
            }
            Spacer(minLength: 0)
            PitArrow(.forward, size: 16)
                .foregroundStyle(LF.Palette.muted)
        }
        .accessibilityElement(children: .combine)
    }
}

/// "Teach a live class": a quiet row on the You tab to the Apply screen, the site footer's
/// "Teach a class". Shown only while the site says classes are open, to anyone, guests included
/// (the site asks a guest to sign in first); it takes no room otherwise. Teaching is the only
/// application LearnFRC takes.
struct ApplyLinkRow: View {
    var topPadding: CGFloat = 36

    @Environment(ClassesStore.self) private var injected: ClassesStore?
    @Environment(AccountStore.self) private var account

    private var classes: ClassesStore { injected ?? .shared }

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            if classes.isVisible {
                PitRows {
                    AdminLink(to: .apply) {
                        HStack(alignment: .center, spacing: 12) {
                            Text("Teach a live class")
                                .font(LF.Fonts.body(16, weight: .medium, relativeTo: .callout))
                                .foregroundStyle(LF.Palette.ink)
                                .frame(maxWidth: .infinity, alignment: .leading)
                            PitArrow(.forward, size: 16)
                                .foregroundStyle(LF.Palette.muted)
                        }
                        .accessibilityElement(children: .combine)
                    }
                    .buttonStyle(.row)
                    .accessibilityHint("What teaching a live class involves, and how to apply")
                }
                .padding(.top, topPadding)
            }
        }
        .task(id: account.isLoading ? nil : (account.userID?.uuidString ?? "guest")) {
            guard !account.isLoading else { return }
            await classes.load(userID: account.userID)
        }
    }
}

// MARK: - Settings

/// The identity card's "Admin" tag, an ink chip. Nothing unless this account is an admin.
struct AdminIdentityTag: View {
    @Environment(AdminStore.self) private var injected: AdminStore?
    @Environment(AccountStore.self) private var account

    private var admin: AdminStore { injected ?? .shared }

    var body: some View {
        HStack(spacing: 0) {
            if admin.isAdmin {
                PitChip("Admin", tone: .ink)
                    .accessibilityLabel("Site admin")
            }
        }
        .task(id: account.userID) {
            await admin.sync(userID: account.userID)
        }
    }
}

// MARK: - Go menu

/// The Go menu's admin items (Mac and iPad): "Admin" for admins, "Admin team" for super
/// admins, nothing for anyone else. `open` navigates the target window (`AppCommands`).
struct AdminMenuItems: View {
    let open: @MainActor (AdminDestination) -> Void

    private var admin: AdminStore { .shared }

    var body: some View {
        if admin.isAdmin {
            Divider()
            Button(AdminDestination.dashboard.title) { open(.dashboard) }
            if admin.isSuperAdmin {
                Button(AdminDestination.team.title) { open(.team) }
            }
        }
    }
}

// MARK: - Previews

#Preview("You tab admin box", traits: .fixedLayout(width: 393, height: 520)) {
    ScrollView {
        VStack(alignment: .leading, spacing: 0) {
            AdminYouSection(topPadding: 0)
            ApplyLinkRow()
            HStack {
                Text("Identity card tag").lfText(.body)
                AdminIdentityTag()
            }
            .padding(.top, 24)
        }
        .padding(LF.Metrics.gutter)
    }
    .groundBackground()
    .environment(ClassesStore.preview(.preview(signedIn: true)))
    .adminStore(.preview(role: .superadmin, summary: AdminPreviewData.dashboard.summary))
    .appEnvironment(.preview(signedIn: true))
}
