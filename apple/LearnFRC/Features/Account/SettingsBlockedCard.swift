import SwiftUI

/// Everyone this account has blocked, each with Unblock: the site's Settings card of the same
/// name (`BlockedAccountsCard`), word for word, read from `SafetyStore` (`GET /api/app/blocks`).
/// A card with avatar rows between rules.
struct SettingsBlockedAccountsCard: View {
    @Environment(SafetyStore.self) private var injected: SafetyStore?
    @Environment(AccountStore.self) private var account
    @State private var error: String?

    private var safety: SafetyStore { injected ?? .shared }

    var body: some View {
        PitCard {
            AccountCardTitle("Blocked accounts")
            AccountSubText(Text("People you block are hidden from you: their profile, their rows on the leaderboards, their row on your team sheet and their suggestions on the change log. They aren't told, and you can unblock them here any time."))
                .padding(.top, 6)

            VStack(alignment: .leading, spacing: 0) {
                if safety.blocked.isEmpty {
                    Text(emptyText)
                        .lfText(.small)
                        .fixedSize(horizontal: false, vertical: true)
                } else {
                    Rule()
                    ForEach(safety.blocked) { account in
                        row(account)
                        Rule()
                    }
                }
                if let error {
                    FieldError(error).padding(.top, 12)
                }
            }
            .padding(.top, 16)
        }
        .task(id: account.userID) { await safety.sync(userID: account.userID) }
    }

    private var emptyText: String {
        if !safety.hasLoaded, safety.isLoading { return "Loading the accounts you've blocked." }
        if !safety.hasLoaded, let failure = safety.lastError { return failure.message }
        return "You haven't blocked anyone. To block someone, open their profile and choose Block from the menu at the top."
    }

    private func row(_ blocked: BlockedAccount) -> some View {
        let name = blocked.username ?? ""
        let busy = safety.isChanging(name)
        return HStack(spacing: 12) {
            CommunityAvatar(name: name, imageURL: blocked.avatarURL, size: 36)
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 2) {
                Text("@\(name)")
                    .font(LF.Fonts.body(16, weight: .medium, relativeTo: .callout))
                    .foregroundStyle(LF.Palette.ink)
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)
                if let when = blocked.blockedAt {
                    LabelText("Blocked \(CommunityFormat.shortDate(when))")
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .accessibilityElement(children: .combine)
            Button(busy ? "Unblocking" : "Unblock") {
                Task {
                    do {
                        try await safety.unblock(name)
                        error = nil
                        accountAnnounce("You unblocked @\(name).")
                    } catch {
                        self.error = APIError.from(error).message
                    }
                }
            }
            .buttonStyle(.lineSmall)
            .disabled(busy)
            .accessibilityLabel("Unblock @\(name)")
        }
        .padding(.vertical, 10)
    }
}

#Preview("Blocked accounts", traits: .fixedLayout(width: 393, height: 560)) {
    SettingsBlockedAccountsCard()
        .padding(LF.Metrics.gutter)
        .frame(maxHeight: .infinity, alignment: .top)
        .groundBackground()
        // Inside appEnvironment, so it wins over the shared store that injects.
        .environment(SafetyStore.preview(blocked: ["kai_cad", "rookie_rae"]))
        .appEnvironment(.preview)
}
