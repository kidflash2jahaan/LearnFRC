import SwiftUI
import UniformTypeIdentifiers

/// A department's certificate (the site's `/certificate/[department]`).
///
/// Not finished yet, it's a different page, not a certificate with the good bits greyed out:
/// how far is left, the seal's unearned state (a ring filling green), and the next lesson.
/// Finished, it's the certificate with the signed-in learner's own name, shared as an image or
/// a PDF (drawn with `ImageRenderer`) or saved as a PDF.
struct CertificateView: View {
    let departmentID: UUID

    @Environment(CatalogStore.self) private var catalog
    @Environment(ProgressStore.self) private var progress
    @Environment(AccountStore.self) private var account
    @Environment(AppModel.self) private var app

    /// The files drawn for the certificate, with the words they were drawn from. A link to
    /// another department can reuse this view, and it must never share the last one's files.
    @State private var rendered: Rendered?
    @State private var isSaving = false
    /// "Saved." (or why not) for the department it was said about.
    @State private var savedNote: (departmentID: UUID, text: String)?

    private struct Rendered {
        let content: CertificateContent
        let export: CertificateExport
    }

    init(departmentID: UUID) {
        self.departmentID = departmentID
    }

    private var department: Department? { catalog.department(id: departmentID) }

    /// The files for the certificate on screen, once they're drawn.
    private var export: CertificateExport? {
        guard let rendered, let content, rendered.content == content else { return nil }
        return rendered.export
    }

    /// The certificate's words, once it's earned and there's a signed-in learner to name.
    private var content: CertificateContent? {
        guard let department, let me = account.me, !me.isProvisional, isComplete(department) else { return nil }
        let awarded = progress.completionDate(of: department) ?? .now
        return CertificateContent(
            name: me.profile.certificateName,
            departmentName: department.name,
            departmentSlug: department.slug,
            lessonCount: department.lessonCount,
            moduleCount: department.modules.count,
            awardedOn: awarded,
            teamNumber: me.profile.teamNumber,
            credentialID: department.credentialID(issuedOn: awarded)
        )
    }

    private func isComplete(_ department: Department) -> Bool {
        let counts = progress.departmentProgress(department)
        return counts.total > 0 && counts.done >= counts.total
    }

    var body: some View {
        CommunityPage(refresh: { await app.refreshAll() }, place: .route(.certificate(departmentID))) { layout, _ in
            Group {
                if let department {
                    if let me = account.me, me.isProvisional, isComplete(department) {
                        PitEmptyState(
                            title: "Waiting for your account",
                            message: "This certificate carries the name on your account, and the app hasn't loaded it yet. Connect to the internet and \(CommunityCopy.refreshHintInSentence)."
                        )
                        .frame(maxWidth: 740, alignment: .leading)
                        .foldLeadingPage(layout.pages)
                        .padding(.top, 28)
                    } else if let content {
                        if let pages = layout.pages {
                            earnedSpread(content, pages: pages)
                        } else {
                            earned(content, layout: layout)
                        }
                    } else if isComplete(department) {
                        finishedAsGuest(department, pages: layout.pages)
                    } else {
                        notYet(department, layout: layout)
                    }
                } else if catalog.isLoaded {
                    PitEmptyState(
                        title: "Certificate not found",
                        message: "That department isn't in the guides any more. \(CommunityCopy.refreshHint), or pick another one in the guides.",
                        actionTitle: "Open the guides"
                    ) {
                        app.selectedTab = .learn
                    }
                    .frame(maxWidth: 740, alignment: .leading)
                    .foldLeadingPage(layout.pages)
                    .padding(.top, 28)
                } else {
                    VStack(alignment: .leading, spacing: 16) {
                        SkeletonBlock(height: 40, width: 300)
                        SkeletonBlock(height: 18, width: 240)
                        SkeletonBlock(height: 220).padding(.top, 12)
                    }
                    .foldLeadingPage(layout.pages)
                    .padding(.top, 28)
                    .accessibilityElement(children: .ignore)
                    .accessibilityLabel("Loading the certificate")
                }
            }
            .communityColumn(layout)
        }
        .communityNavigationTitle(department.map { "\(CommunityFormat.subteamLabel($0.name)) certificate" } ?? "Certificate")
        .toolbar {
            if let export, let content {
                ToolbarItem(placement: .primaryAction) {
                    Menu {
                        ShareLink(item: export.imageFile, subject: Text(shareSubject(content)), message: Text(shareMessage(content)), preview: SharePreview(content.fileBaseName, image: Image(decorative: export.previewImage.image, scale: 3))) {
                            Label("Share image", systemImage: "photo")
                        }
                        ShareLink(item: export.pdfFile, subject: Text(shareSubject(content)), message: Text(shareMessage(content)), preview: SharePreview("\(content.fileBaseName).pdf", image: Image(decorative: export.previewImage.image, scale: 3))) {
                            Label("Share PDF", systemImage: "doc.richtext")
                        }
                        Button {
                            isSaving = true
                        } label: {
                            Label("Save as PDF…", systemImage: "square.and.arrow.down")
                        }
                    } label: {
                        Label("Share certificate", systemImage: "square.and.arrow.up")
                    }
                    .help("Share or save the certificate")
                }
            }
        }
        .fileExporter(
            isPresented: $isSaving,
            item: export?.pdfFile,
            contentTypes: [.pdf],
            defaultFilename: content.map { "\($0.fileBaseName).pdf" },
            onCompletion: { result in
                switch result {
                case .success:
                    savedNote = (departmentID, "Saved.")
                    Haptics.success()
                case .failure(let error):
                    savedNote = (departmentID, "Couldn't save the PDF: \(error.localizedDescription)")
                }
            },
            onCancellation: {}
        )
        // A link or a search takes the window elsewhere: the save panel goes with the screen.
        .closesOnNavigation($isSaving)
        .task(id: content) {
            guard let content else {
                rendered = nil
                return
            }
            // Let the page draw first; rendering the sheet takes a moment.
            await Task.yield()
            rendered = CertificateExport.render(content).map { Rendered(content: content, export: $0) }
        }
    }

    // MARK: Earned

    @ViewBuilder
    private func earned(_ content: CertificateContent, layout: CommunityLayout) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            CertificateArtwork(content: content, mode: .screen(width: min(layout.columnWidth, 896)))
                .frame(maxWidth: 896)
                .frame(maxWidth: .infinity)
                .padding(.top, layout.isWide ? 28 : 16)

            actions(content)
                .frame(maxWidth: 896, alignment: .leading)
                .frame(maxWidth: .infinity)
                .padding(.top, 28)

            if let username = account.profile?.username {
                challenge(content, username: username)
                    .frame(maxWidth: 896)
                    .frame(maxWidth: .infinity)
                    .padding(.top, 32)
            }

            Text("Share it as an image, or save the PDF to print it.")
                .lfText(.small)
                .multilineTextAlignment(.center)
                .frame(maxWidth: .infinity)
                .padding(.top, 28)
        }
    }

    /// An open iPhone Duo: the certificate on the left page; sharing, saving and the
    /// challenge on the right.
    private func earnedSpread(_ content: CertificateContent, pages: FoldColumns) -> some View {
        FoldPages(pages) {
            CertificateArtwork(content: content, mode: .screen(width: pages.leading))
        } trailing: {
            VStack(alignment: .leading, spacing: 0) {
                actions(content)
                Text("Share it as an image, or save the PDF to print it.")
                    .lfText(.small)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.top, 14)
                if let username = account.profile?.username {
                    challenge(content, username: username)
                        .padding(.top, 32)
                }
            }
            .padding(.top, 12)
        }
        .padding(.top, 28)
    }

    private func actions(_ content: CertificateContent) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            ViewThatFits(in: .horizontal) {
                HStack(spacing: 12) { actionButtons(content) }
                VStack(alignment: .leading, spacing: 10) { actionButtons(content) }
            }
            if let savedNote, savedNote.departmentID == departmentID {
                Text(savedNote.text)
                    .lfText(.small)
                    .fixedSize(horizontal: false, vertical: true)
                    .accessibilityAddTraits(.updatesFrequently)
            }
        }
    }

    @ViewBuilder
    private func actionButtons(_ content: CertificateContent) -> some View {
        if let export {
            ShareLink(
                item: export.imageFile,
                subject: Text(shareSubject(content)),
                message: Text(shareMessage(content)),
                preview: SharePreview(content.fileBaseName, image: Image(decorative: export.previewImage.image, scale: 3))
            ) {
                Label("Share image", systemImage: "square.and.arrow.up")
            }
            .buttonStyle(.ink)
            ShareLink(
                item: export.pdfFile,
                subject: Text(shareSubject(content)),
                message: Text(shareMessage(content)),
                preview: SharePreview("\(content.fileBaseName).pdf", image: Image(decorative: export.previewImage.image, scale: 3))
            ) {
                Label("Share PDF", systemImage: "doc.richtext")
            }
            .buttonStyle(.line)
            Button {
                isSaving = true
            } label: {
                Label("Save as PDF", systemImage: "square.and.arrow.down")
            }
            .buttonStyle(.lineSmall)
            .keyboardShortcut("s", modifiers: .command)
        } else {
            HStack(spacing: 10) {
                ProgressView().controlSize(.small)
                Text("Getting the files ready").lfText(.small)
            }
            .frame(minHeight: LF.Metrics.tap)
        }
    }

    private func challenge(_ content: CertificateContent, username: String) -> some View {
        PitWell {
            ViewThatFits(in: .horizontal) {
                HStack(alignment: .center, spacing: 20) {
                    challengeText.frame(maxWidth: .infinity, alignment: .leading)
                    challengeButton(username)
                }
                VStack(alignment: .leading, spacing: 12) {
                    challengeText
                    challengeButton(username)
                }
            }
        }
    }

    private var challengeText: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text("Challenge your team")
                .font(LF.Fonts.body(15, weight: .semibold, relativeTo: .subheadline))
                .accessibilityAddTraits(.isHeader)
            Text("They learn free, you both get +25 XP, and one of you gets the bragging rights.")
                .fixedSize(horizontal: false, vertical: true)
        }
    }

    private func challengeButton(_ username: String) -> some View {
        ShareLink(
            item: CommunityInviteLink.signup(ref: username, via: "certificate"),
            subject: Text("Join me on LearnFRC"),
            message: Text("I'm learning every part of FRC, free, on LearnFRC. Think you can keep up? Join me:")
        ) {
            Label("Send it", systemImage: "paperplane")
        }
        .buttonStyle(.lineSmall)
    }

    private func shareSubject(_ content: CertificateContent) -> String {
        "\(content.departmentName) certificate, LearnFRC"
    }

    private func shareMessage(_ content: CertificateContent) -> String {
        let link = account.profile?.username.map { CommunityInviteLink.signup(ref: $0, via: "certificate") } ?? AppConfig.webBase
        return "I just earned the \(content.departmentName) certificate on LearnFRC, free FRC training for every seat on the team. Earn yours: \(link.absoluteString)"
    }

    // MARK: Not yet

    private func notYet(_ department: Department, layout: CommunityLayout) -> some View {
        let counts = progress.departmentProgress(department)
        let remaining = max(0, counts.total - counts.done)
        let percent = CommunityFormat.percent(counts.done, of: counts.total)
        let lessons = catalog.lessons(in: department)
        let next = lessons.first { !progress.isCompleted($0.lesson.id) } ?? lessons.first

        let intro = VStack(alignment: .leading, spacing: 0) {
            NavigationLink(value: AppRoute.department(department.id)) {
                HStack(spacing: 6) {
                    PitArrow(.back, size: 16)
                    Text("Back to \(CommunityFormat.subteamLabel(department.name))")
                }
            }
            .buttonStyle(PitTextLinkStyle(tone: .muted, arrow: nil))
            Text("\(CommunityFormat.subteamLabel(department.name)) certificate")
                .lfText(.h1)
                .frame(maxWidth: 620, alignment: .leading)
                .fixedSize(horizontal: false, vertical: true)
                .padding(.top, 12)
            CommunityLede(counts.total == 0
                ? "This department has no lessons yet."
                : "\(CommunityFormat.count(remaining, "lesson")) left to earn it. Finish every lesson in \(department.name) and this page turns into a certificate with your name on it, ready to share or save as a PDF for the pit wall or a college application. There's one per department, not per lesson.")
                .padding(.top, layout.metrics.leadBelowH1)
        }

        return Group {
            if let pages = layout.pages {
                // An open iPhone Duo: what's left on the left page, the progress frame on the right.
                FoldPages(pages) {
                    intro
                } trailing: {
                    VStack(alignment: .leading, spacing: 0) {
                        notYetFrame(counts: counts, percent: percent, next: next, department: department)
                            .padding(.top, 12)
                        guestNote
                    }
                }
                .padding(.top, 28)
            } else if layout.isWide {
                VStack(alignment: .leading, spacing: 0) {
                    HStack(alignment: .center, spacing: 48) {
                        intro.frame(maxWidth: .infinity, alignment: .leading)
                        notYetFrame(counts: counts, percent: percent, next: next, department: department)
                            .frame(width: min(440, layout.width * 0.42))
                    }
                    .padding(.top, 28)
                    guestNote
                }
            } else {
                VStack(alignment: .leading, spacing: 0) {
                    intro
                        .padding(.top, 12)
                    notYetFrame(counts: counts, percent: percent, next: next, department: department)
                        .frame(maxWidth: 740, alignment: .leading)
                        .padding(.top, 32)
                    guestNote
                }
            }
        }
    }

    /// The seal before it's earned (the site's `SealProgress`): a ring that fills green as the
    /// lessons are finished, the figure beside it, and the way to the next lesson.
    @ViewBuilder
    private func notYetFrame(counts: (done: Int, total: Int), percent: Int, next: LessonLocation?, department: Department) -> some View {
        let note = "\(counts.done) of \(counts.total)"
        if let next {
            PitFrame(title: department.name, note: note) {
                progressFigures(counts: counts, percent: percent)
            } footer: {
                ViewThatFits(in: .horizontal) {
                    HStack(spacing: 12) {
                        nextLine(next)
                        Spacer(minLength: 0)
                        nextButton(next)
                    }
                    VStack(alignment: .leading, spacing: 8) {
                        nextLine(next)
                        nextButton(next)
                    }
                    .padding(.vertical, 6)
                }
            }
        } else {
            PitFrame(title: department.name, note: note) {
                progressFigures(counts: counts, percent: percent)
            }
        }
    }

    private func progressFigures(counts: (done: Int, total: Int), percent: Int) -> some View {
        ViewThatFits(in: .horizontal) {
            HStack(alignment: .center, spacing: 28) {
                ring(counts: counts, percent: percent)
                figure(counts)
            }
            VStack(alignment: .leading, spacing: 20) {
                ring(counts: counts, percent: percent)
                figure(counts)
            }
        }
    }

    private func ring(counts: (done: Int, total: Int), percent: Int) -> some View {
        PitRing(
            value: Double(counts.done),
            max: Double(max(counts.total, 1)),
            size: 128,
            stroke: 8,
            label: "Not earned yet, \(counts.done) of \(counts.total) lessons finished"
        ) {
            HStack(alignment: .firstTextBaseline, spacing: 1) {
                Text(verbatim: "\(percent)")
                    .font(LF.Fonts.display(28, relativeTo: .title).monospacedDigit())
                    .foregroundStyle(LF.Palette.ink)
                Text(verbatim: "%")
                    .font(LF.Fonts.body(15, relativeTo: .subheadline))
                    .foregroundStyle(LF.Palette.muted)
            }
            // The ring is a fixed drawing, so its figure stops growing where it would spill.
            .dynamicTypeSize(...DynamicTypeSize.xxxLarge)
        }
    }

    private func figure(_ counts: (done: Int, total: Int)) -> some View {
        Figure(value: "\(counts.done)", unit: "of \(counts.total)", label: "Lessons finished", size: .xl)
    }

    private func nextLine(_ next: LessonLocation) -> some View {
        Text("Next: \(next.lesson.title)")
            .lfText(.small)
            .fixedSize(horizontal: false, vertical: true)
    }

    private func nextButton(_ next: LessonLocation) -> some View {
        NavigationLink(value: AppRoute.lesson(next.lesson.id)) {
            HStack(spacing: 8) {
                Text("Read the next one")
                PitArrow(.forward, size: 16)
            }
        }
        .buttonStyle(.goSmall)
        .accessibilityHint(next.lesson.title)
    }

    @ViewBuilder
    private var guestNote: some View {
        if account.isGuest {
            PitWell {
                Text("A certificate carries your name, so it lives on an account. The lessons you finish on this device move into it when you sign in.")
                    .fixedSize(horizontal: false, vertical: true)
                Button("Sign in or create an account") { app.selectedTab = .profile }
                    .buttonStyle(.lineSmall)
                    .padding(.top, 6)
            }
            .frame(maxWidth: 740, alignment: .leading)
            .padding(.top, 28)
        }
    }

    // MARK: Finished on this device, no account

    private func finishedAsGuest(_ department: Department, pages: FoldColumns?) -> some View {
        // An open iPhone Duo: the done mark on the left page, the ask on the right.
        FoldPages(pages, spacing: 24) {
            VStack(alignment: .leading, spacing: 16) {
                PitRing(value: 1, max: 1, size: 64, label: "\(department.name), every lesson finished")
                DoneMark(title: "Department finished", caption: "On this device")
            }
            .padding(.top, 28)
        } trailing: {
            CommunitySignInCard(
                title: "You've finished every lesson in \(department.name).",
                message: "A certificate carries your name, so it needs an account. Sign in or create one and the lessons you finished here move into it, then this page turns into your certificate."
            )
            .padding(.top, pages == nil ? 0 : 28)
        }
    }
}

// MARK: - Previews

extension PreviewCommunity {
    /// Signed in, with every Business lesson finished, so its certificate is earned.
    @MainActor
    static func certificateModel(signedIn: Bool = true) -> AppModel {
        let model = AppModel.preview(signedIn: signedIn)
        let lessons = PreviewData.businessDepartment.lessons
        let completions = lessons.enumerated().map { index, lesson in
            Completion(lessonID: lesson.id, completedAt: PreviewData.now.addingTimeInterval(Double(index - lessons.count) * 86_400), xpAwarded: 12)
        }
        if signedIn {
            let base = PreviewData.progress(.goalMet)
            let snapshot = ProgressSnapshot(
                completions: completions, bookmarks: base.bookmarks, earnedAchievements: base.earnedAchievements,
                xp: base.xp, level: base.level, rhythm: base.rhythm, rhythmCopy: base.rhythmCopy, nextUnlock: base.nextUnlock
            )
            model.progress.applyPreview(account: snapshot, userID: PreviewData.userID)
        } else {
            model.progress.applyPreview(account: nil, userID: nil, guestCompletions: completions.map { GuestCompletion(lessonID: $0.lessonID, completedAt: $0.completedAt) })
        }
        return model
    }
}

#Preview("Certificate earned, iPhone", traits: .fixedLayout(width: 393, height: 1500)) {
    CommunityPreviewHost(model: PreviewCommunity.certificateModel()) {
        CertificateView(departmentID: PreviewData.businessDepartment.id)
    }
    .environment(\.colorScheme, .light)
}

#Preview("Certificate earned, iPad, dark", traits: .fixedLayout(width: 1180, height: 1100)) {
    CommunityPreviewHost(model: PreviewCommunity.certificateModel()) {
        CertificateView(departmentID: PreviewData.businessDepartment.id)
    }
    .environment(\.colorScheme, .dark)
}

#Preview("Certificate not yet, iPhone, dark", traits: .fixedLayout(width: 393, height: 852)) {
    CommunityPreviewHost(model: .preview(phase: .building)) {
        CertificateView(departmentID: PreviewData.department.id)
    }
    .environment(\.colorScheme, .dark)
}

#Preview("Certificate not yet, iPad", traits: .fixedLayout(width: 834, height: 1100)) {
    CommunityPreviewHost(model: .preview(signedIn: false)) {
        CertificateView(departmentID: PreviewData.department.id)
    }
    .environment(\.colorScheme, .light)
}

#Preview("Certificate finished, guest", traits: .fixedLayout(width: 393, height: 852)) {
    CommunityPreviewHost(model: PreviewCommunity.certificateModel(signedIn: false)) {
        CertificateView(departmentID: PreviewData.businessDepartment.id)
    }
    .environment(\.colorScheme, .light)
}

#Preview("Certificate earned, iPhone Duo open", traits: .fixedLayout(width: DuoPreview.innerContent.width, height: 1000)) {
    CommunityPreviewHost(model: PreviewCommunity.certificateModel()) {
        CertificateView(departmentID: PreviewData.businessDepartment.id)
    }
    .previewFold(.previewBook)
    .environment(\.colorScheme, .light)
}

#Preview("Certificate not yet, iPhone Duo open, dark", traits: .fixedLayout(width: DuoPreview.innerContent.width, height: 900)) {
    CommunityPreviewHost(model: .preview(signedIn: false)) {
        CertificateView(departmentID: PreviewData.department.id)
    }
    .previewFold(.previewFlat)
    .environment(\.colorScheme, .dark)
}
