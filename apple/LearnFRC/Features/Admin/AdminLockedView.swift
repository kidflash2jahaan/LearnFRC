import SwiftUI

/// What a signed-in account sees on an admin screen it doesn't hold the role for: the site's
/// words, as an empty state with one way out (a small line button, as every empty state has). Nothing is wrong with the account and it stays
/// signed in.
struct AdminLockedView<Action: View>: View {
    let title: String
    let message: String
    @ViewBuilder var action: Action

    var body: some View {
        PitEmptyState(title: title, message: message) {
            action
        }
        .frame(maxWidth: 560, alignment: .leading)
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

/// /admin (and the feedback inbox) for an account that isn't an admin.
struct AdminLockedDashboardCard: View {
    var body: some View {
        AdminLockedView(
            title: "Admins only",
            message: AdminError.adminOnly
        ) {
            AdminBackToDashboardButton()
        }
    }
}

/// /admin/team for an admin who isn't a super admin.
struct AdminLockedTeamCard: View {
    var body: some View {
        AdminLockedView(
            title: "This one stays with the super admins",
            message: "Admins open /admin and work the numbers, the feedback inbox and the edit queue. Deciding who else gets that access is a super admin’s job, and this account isn’t one. Nothing is wrong with it."
        ) {
            AdminBackToPanelButton()
        }
    }
}

/// "Back to the admin panel".
struct AdminBackToPanelButton: View {
    var body: some View {
        AdminLink(to: .dashboard) { Text("Back to the admin panel") }
            .buttonStyle(.lineSmall)
    }
}

/// "Back to your dashboard": the site's /dashboard is the app's Home.
struct AdminBackToDashboardButton: View {
    @Environment(AppModel.self) private var app: AppModel?
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        Button("Back to your dashboard") {
            if let app {
                app.popToRoot()
                app.selectedTab = .home
            } else {
                dismiss()
            }
        }
        .buttonStyle(.lineSmall)
    }
}

/// An admin screen opened while signed out (a link, Handoff): the site sends people to sign
/// in first, so this asks for that, and the screen fills in once they have.
struct AdminSignedOutCard: View {
    let destination: AdminDestination
    @State private var authScreen: AuthFlowView.Screen?

    var body: some View {
        PitEmptyState(
            title: destination == .team ? "This one stays with the super admins" : "Admins only",
            message: "The admin panel is open to administrators only, so it needs you signed in first."
        ) {
            Button("Sign in") { authScreen = .signIn }
                .buttonStyle(.lineSmall)
        }
        .frame(maxWidth: 560, alignment: .leading)
        .frame(maxWidth: .infinity, alignment: .leading)
        .authSheet(item: $authScreen)
    }
}

#Preview("Locked cards", traits: .fixedLayout(width: 393, height: 852)) {
    NavigationStack {
        ScrollView {
            VStack(spacing: 48) {
                AdminLockedDashboardCard()
                AdminLockedTeamCard()
                AdminSignedOutCard(destination: .dashboard)
            }
            .padding(LF.Metrics.gutter)
            .padding(.top, 24)
        }
        .groundBackground()
    }
    .appEnvironment(.preview(signedIn: true))
}
