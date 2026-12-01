import SwiftUI

/// The feedback inbox (the Feedback drawer on /admin): what people wrote in, newest first, and
/// the box to write back from.
///
/// One message per ruled row: whether it can be answered (or that it has been), the page it
/// came from and when, as chips and a quiet line above it, and the message itself at reading
/// size. Every state is a word ("Anonymous, no reply possible", "Replied"), never an icon. The
/// sender's address never reaches the app: the server looks it up again by the message's id
/// when a reply goes out.
struct AdminFeedbackView: View {
    @Environment(AdminStore.self) private var injected: AdminStore?
    @Environment(AccountStore.self) private var account
    @State private var isOnScreen = false

    private var admin: AdminStore { injected ?? .shared }

    var body: some View {
        AdminPage(avoidsKeyboard: true, refresh: { await admin.loadFeedback() }) { layout in
            content(layout)
        }
        .navigationTitle(AdminDestination.feedback.title)
        #if os(iOS)
        .toolbarTitleDisplayMode(.inline)
        #endif
        .adminRefreshControl(isLoading: admin.feedback.isLoading) {
            Task { await admin.loadFeedback() }
        }
        .adminHandoff(.feedback, isOnShow: isOnScreen && admin.isAdmin)
        .onAppear { isOnScreen = true }
        .onDisappear { isOnScreen = false }
        .task(id: account.userID) {
            await admin.sync(userID: account.userID)
            await admin.loadFeedback()
        }
    }

    @ViewBuilder
    private func content(_ layout: AdminLayout) -> some View {
        let remote = admin.feedback
        VStack(alignment: .leading, spacing: 0) {
            header(remote.value)
                .adminLeadingPage(layout)

            Group {
                if !account.isSignedIn, !account.isLoading {
                    AdminSignedOutCard(destination: .feedback)
                        .adminLeadingPage(layout)
                        .padding(.top, 24)
                } else if remote.locked != nil, remote.value == nil {
                    AdminLockedDashboardCard()
                        .adminLeadingPage(layout)
                        .padding(.top, 24)
                } else if let page = remote.value {
                    if let error = remote.error {
                        AdminLoadError(error: error, hasCopy: true) { Task { await admin.loadFeedback() } }
                            .adminLeadingPage(layout)
                            .padding(.bottom, 16)
                    }
                    inbox(page, layout: layout)
                } else if let error = remote.error {
                    AdminLoadError(error: error, hasCopy: false) { Task { await admin.loadFeedback() } }
                        .adminLeadingPage(layout)
                } else {
                    AdminLoadingBlock(lines: 8)
                        .adminLeadingPage(layout)
                }
            }
            .padding(.top, 28)
        }
        // The site's reading width; on an open iPhone Duo, both pages.
        .frame(maxWidth: layout.isFoldSplit ? .infinity : 860, alignment: .leading)
        .adminColumn(layout)
        .padding(.top, 12)
    }

    private func header(_ page: AdminFeedbackPage?) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            AdminFlowLayout(spacing: 14, lineSpacing: 8) {
                Text("Feedback")
                    .lfText(.h1)
                    .fixedSize(horizontal: false, vertical: true)
                if let page, page.openCount > 0 {
                    PitChip("\(page.openCount) open")
                }
            }
            if let page {
                LabelText("\(page.total.formatted()) received in total")
            }
        }
    }

    @ViewBuilder
    private func inbox(_ page: AdminFeedbackPage, layout: AdminLayout) -> some View {
        if page.items.isEmpty {
            PitEmptyState(title: "Nothing in the inbox", message: "Feedback lands here the moment someone sends it.")
                .adminLeadingPage(layout)
        } else {
            // One ruled log, newest first. On an open iPhone Duo it reads like a book: down the
            // left page, then on down the right, and no message sits across the fold. The same
            // two halves either way, so unfolding mid-reply keeps what's written.
            let split = (page.items.count + 1) / 2
            FoldPages(layout.pages) {
                log(Array(page.items.prefix(split)), isWide: layout.isRegular)
            } trailing: {
                log(Array(page.items.dropFirst(split)), isWide: layout.isRegular)
                olderLine(page)
            }
        }
    }

    /// Messages, one per row, ruled above and between.
    @ViewBuilder
    private func log(_ items: [AdminFeedbackItem], isWide: Bool) -> some View {
        if !items.isEmpty {
            VStack(alignment: .leading, spacing: 0) {
                Rule()
                ForEach(Array(items.enumerated()), id: \.element.id) { index, item in
                    if index > 0 { Rule() }
                    AdminFeedbackRow(item: item, isWide: isWide)
                        .padding(.vertical, 20)
                }
            }
        }
    }

    @ViewBuilder
    private func olderLine(_ page: AdminFeedbackPage) -> some View {
        let older = page.total - page.items.count
        if older > 0 {
            Rule()
            Text("\(older) older \(older == 1 ? "message" : "messages") not shown")
                .lfText(.small)
                .padding(.top, 14)
        }
    }
}

/// One message, its line of chips, and (when it can be answered) the reply box.
struct AdminFeedbackRow: View {
    let item: AdminFeedbackItem
    var isWide: Bool

    @State private var isComposing = false
    @State private var sentNow = false

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            if isWide {
                HStack(alignment: .top, spacing: 16) {
                    message.frame(maxWidth: .infinity, alignment: .leading)
                    replyToggle
                }
            } else {
                message
                if item.canReply {
                    replyToggle.padding(.top, 12)
                }
            }

            if sentNow {
                AdminStatusLine("Reply sent")
                    .padding(.top, 12)
            }

            if item.isReplied, let reply = item.replyBody {
                PitWell {
                    Text("What you sent back")
                        .lfText(.label)
                    Text(reply)
                        .font(LF.Fonts.body(15, relativeTo: .subheadline))
                        .lineHeight(.multiple(factor: 1.5))
                        .foregroundStyle(LF.Palette.ink)
                        .textSelection(.enabled)
                        .fixedSize(horizontal: false, vertical: true)
                }
                .frame(maxWidth: LF.Metrics.measure, alignment: .leading)
                .padding(.top, 14)
                .accessibilityElement(children: .combine)
            }

            if item.canReply, isComposing {
                AdminReplyComposer(item: item) {
                    isComposing = false
                    sentNow = true
                }
                .padding(.top, 16)
            }
        }
        .animation(nil, value: isComposing)
    }

    private var message: some View {
        VStack(alignment: .leading, spacing: 10) {
            AdminFlowLayout(spacing: 12, lineSpacing: 8) {
                if item.isReplied {
                    PitChip("Replied", tone: .go)
                } else if item.hasReplyAddress {
                    PitChip("Can be answered", tone: .line)
                } else {
                    PitChip("Anonymous, no reply possible")
                }
                if let page = item.page {
                    Text("From \(page)")
                        .lfText(.small)
                        .lineLimit(1)
                        .truncationMode(.middle)
                }
                Text(AdminText.ago(item.createdAt, ago: true))
                    .lfText(.small)
            }
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(stampSpoken)

            Text(item.message)
                .font(LF.Fonts.body(16, relativeTo: .callout))
                .lineHeight(.multiple(factor: 1.55))
                .foregroundStyle(LF.Palette.ink)
                .textSelection(.enabled)
                .frame(maxWidth: LF.Metrics.measure, alignment: .leading)
                .fixedSize(horizontal: false, vertical: true)
        }
    }

    private var stampSpoken: String {
        var parts = [item.hasReplyAddress ? "Can be answered" : "Anonymous, no reply possible"]
        if let page = item.page { parts.append("from page \(page)") }
        parts.append(AdminText.spokenAgo(item.createdAt))
        if item.isReplied { parts.append("replied") }
        return parts.joined(separator: ", ")
    }

    @ViewBuilder
    private var replyToggle: some View {
        if item.canReply {
            Button(isComposing ? "Cancel" : "Reply") {
                isComposing.toggle()
                if isComposing { sentNow = false }
            }
            .buttonStyle(.lineSmall)
            .accessibilityHint(isComposing ? "Closes the reply box" : "Opens a box to write back to the sender")
        }
    }
}

/// The reply box: the site's label and hint, the error printed against the field, and one
/// button. The text stays if a send fails, so nothing written is lost.
struct AdminReplyComposer: View {
    let item: AdminFeedbackItem
    let onSent: () -> Void

    @Environment(AdminStore.self) private var injected: AdminStore?
    @State private var text = ""
    @State private var isSending = false
    @State private var error: String?
    @FocusState private var focused: Bool

    private var admin: AdminStore { injected ?? .shared }

    /// The site's limits, checked here as a courtesy; the server checks them again.
    private static let minimum = 2
    private static let maximum = 4000

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            FieldLabel("Reply to the sender")
            TextField("", text: $text, axis: .vertical)
                .lineLimit(4...14)
                .focused($focused)
                .pitField(focused: focused, invalid: error != nil)
                .disabled(isSending)
                .accessibilityLabel("Reply to the sender")
                .accessibilityHint("It goes straight to their inbox from LearnFRC. There’s no thread on the site, so this row is the whole conversation.")
            FieldHint("It goes straight to their inbox from LearnFRC. There’s no thread on the site, so this row is the whole conversation.")
                .accessibilityHidden(true)
            if let error {
                FieldError(error)
            }
            Button(isSending ? "Sending" : "Send reply") { send() }
                .buttonStyle(.ink)
                .disabled(isSending)
                .padding(.top, 8)
        }
        .frame(maxWidth: LF.Metrics.measure, alignment: .leading)
        .onAppear { focused = true }
        .sensoryFeedback(.error, trigger: error) { old, new in old == nil && new != nil }
    }

    private func send() {
        let body = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard body.count >= Self.minimum else {
            error = "Write a reply first."
            return
        }
        guard body.count <= Self.maximum else {
            error = "That reply is too long."
            return
        }
        error = nil
        isSending = true
        Task {
            do throws(AdminError) {
                _ = try await admin.reply(to: item.id, text: body)
                isSending = false
                text = ""
                onSent()
            } catch {
                isSending = false
                self.error = error.message
            }
        }
    }
}

// MARK: - Previews

#Preview("Inbox, iPhone") {
    NavigationStack {
        AdminFeedbackView()
    }
    .adminStore(.preview(role: .admin, feedback: AdminPreviewData.feedback))
    .appEnvironment(.preview(signedIn: true))
}

#Preview("Inbox, iPad, dark", traits: .fixedLayout(width: 1024, height: 768)) {
    NavigationStack {
        AdminFeedbackView()
    }
    .adminStore(.preview(role: .admin, feedback: AdminPreviewData.feedback))
    .appEnvironment(.preview(signedIn: true))
    .preferredColorScheme(.dark)
}

#Preview("Inbox, empty") {
    NavigationStack {
        AdminFeedbackView()
    }
    .adminStore(.preview(role: .admin, feedback: AdminFeedbackPage(items: [], openCount: 0, total: 0)))
    .appEnvironment(.preview(signedIn: true))
}

#Preview("Inbox, iPhone Duo open", traits: .fixedLayout(width: DuoPreview.innerContent.width, height: 1600)) {
    NavigationStack {
        AdminFeedbackView()
    }
    .adminStore(.preview(role: .admin, feedback: AdminPreviewData.feedback))
    .appEnvironment(.preview(signedIn: true))
    .previewFold(.previewBook)
}
