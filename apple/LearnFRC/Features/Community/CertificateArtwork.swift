import SwiftUI
import UniformTypeIdentifiers
import ImageIO

/// What a certificate says. The name is the signed-in learner's own (full name, else
/// username); nobody else's name is ever printed.
struct CertificateContent: Hashable, Sendable {
    let name: String
    let departmentName: String
    let departmentSlug: String
    let lessonCount: Int
    let moduleCount: Int
    /// The last completion in the department.
    let awardedOn: Date
    let teamNumber: Int?
    /// `LFRC-{SLG}-{lessons}{yy}`, the site's format.
    let credentialID: String

    var year: Int { Calendar.current.component(.year, from: awardedOn) }
    var dateText: String { awardedOn.formatted(date: .long, time: .omitted) }
    /// "LearnFRC Programming certificate"
    var fileBaseName: String {
        let short = CommunityFormat.subteamLabel(departmentName)
        return "LearnFRC \(short) certificate"
    }
}

/// The certificate itself, ported from the site's `/certificate/[department]` and `_seal.tsx`:
/// a surface sheet with a fine double rule, the seal in its corner, the name set large. The
/// same drawing shows on screen (`.screen`, sized by its width, Dynamic Type) and goes into the
/// exported image and PDF (`.page`, a fixed US Letter landscape sheet, light, at `.large`).
struct CertificateArtwork: View {
    enum Mode: Hashable {
        /// On screen, at this width.
        case screen(width: CGFloat)
        /// The exported sheet, 792 x 612 points.
        case page
    }

    static let pageSize = CGSize(width: 792, height: 612)

    let content: CertificateContent
    var mode: Mode

    private var isPage: Bool { mode == .page }

    /// The certificate's own width, which picks its spacing the way the site's `clamp()`s do.
    private var width: CGFloat {
        switch mode {
        case .page: Self.pageSize.width - 2 * 24
        case .screen(let width): width
        }
    }

    /// Room for the three signature cells side by side and the seal in the corner (the
    /// site's `sm` breakpoint). Below it the seal sits centred on top.
    private var isRoomy: Bool { isPage || width >= 560 }

    /// `clamp(low, width * fraction, high)`.
    private func fluid(_ low: CGFloat, _ fraction: CGFloat, _ high: CGFloat) -> CGFloat {
        min(max(width * fraction, low), high)
    }

    var body: some View {
        if isPage {
            ZStack {
                LF.Palette.ground
                sheet
                    .padding(24)
            }
            .frame(width: Self.pageSize.width, height: Self.pageSize.height)
            .environment(\.pitRegular, true)
        } else {
            sheet
        }
    }

    // MARK: The sheet

    /// The outer surface (1pt line, radius 22) around the inner frame (1pt lineStrong, 14).
    private var sheet: some View {
        frameContent
            .padding(.horizontal, isPage ? 48 : fluid(20, 0.06, 64))
            .padding(.top, isPage ? 36 : fluid(28, 0.06, 60))
            .padding(.bottom, isPage ? 30 : fluid(28, 0.055, 52))
            .frame(maxWidth: .infinity)
            .overlay(alignment: .topTrailing) {
                if isRoomy {
                    seal
                        .padding(.top, isPage ? 22 : fluid(20, 0.035, 36))
                        .padding(.trailing, isPage ? 24 : fluid(20, 0.035, 36))
                }
            }
            .overlay {
                RoundedRectangle(cornerRadius: LF.Radius.m, style: .continuous)
                    .strokeBorder(LF.Palette.lineStrong, lineWidth: 1)
                    .accessibilityHidden(true)
            }
            .padding(isPage ? 12 : fluid(8, 0.014, 14))
            .background(LF.Palette.surface, in: RoundedRectangle(cornerRadius: LF.Radius.l, style: .continuous))
            .overlay {
                RoundedRectangle(cornerRadius: LF.Radius.l, style: .continuous)
                    .strokeBorder(LF.Palette.line, lineWidth: 1)
                    .accessibilityHidden(true)
            }
            .accessibilityElement(children: .contain)
    }

    private var frameContent: some View {
        VStack(spacing: 0) {
            if !isRoomy {
                seal.padding(.bottom, 24)
            }
            Wordmark(height: 28, label: "LearnFRC")
            Text("Certificate of completion")
                .font(LF.Fonts.body(15, weight: .medium, relativeTo: .subheadline))
                .foregroundStyle(LF.Palette.muted)
                .padding(.top, isPage ? 28 : fluid(28, 0.045, 44))
            Text("This certifies that")
                .font(LF.Fonts.body(17, relativeTo: .body))
                .foregroundStyle(LF.Palette.muted)
                .padding(.top, isPage ? 22 : fluid(24, 0.04, 36))
            Text(content.name)
                .lfText(.h1)
                .multilineTextAlignment(.center)
                .lineLimit(isPage ? 2 : 3)
                .minimumScaleFactor(0.5)
                .padding(.top, 12)
            departmentRule
                .padding(.top, isPage ? 20 : fluid(20, 0.034, 30))
            summary
                .padding(.top, isPage ? 16 : fluid(16, 0.027, 24))
            signatures
                .padding(.top, isPage ? 28 : fluid(32, 0.05, 48))
            Text(content.credentialID)
                .font(.system(.footnote, design: .monospaced))
                .tracking(13 * 0.06)
                .foregroundStyle(LF.Palette.muted)
                .textSelection(.enabled)
                .padding(.top, isPage ? 20 : fluid(20, 0.034, 30))
                .accessibilityLabel("Credential \(content.credentialID)")
        }
        .multilineTextAlignment(.center)
        .frame(maxWidth: .infinity)
    }

    private var seal: some View {
        CertificateSeal(departmentName: content.departmentName, year: content.year, size: 124)
    }

    /// The department, set on its own fine rule.
    private var departmentRule: some View {
        let size: CGFloat = isPage ? 21 : (width >= 640 ? 21 : 18)
        return HStack(spacing: 16) {
            Rule(color: LF.Palette.lineStrong)
            Text(content.departmentName)
                .font(LF.Fonts.display(size, relativeTo: .title3))
                .tracking(size * -0.01)
                .foregroundStyle(LF.Palette.ink)
                .multilineTextAlignment(.center)
                .fixedSize(horizontal: false, vertical: true)
                .layoutPriority(1)
            Rule(color: LF.Palette.lineStrong)
        }
        .frame(maxWidth: 576)
    }

    private var summary: some View {
        let strong = LF.Fonts.body(17, weight: .semibold, relativeTo: .body)
        let lessons = Text(CommunityFormat.count(content.lessonCount, "lesson")).font(strong).foregroundStyle(LF.Palette.ink)
        let modules = Text(CommunityFormat.count(content.moduleCount, "module")).font(strong).foregroundStyle(LF.Palette.ink)
        return Text("has finished the whole \(content.departmentName) department on LearnFRC: \(lessons) across \(modules), every quiz passed.")
            .font(LF.Fonts.body(17, relativeTo: .body))
            .lineHeight(.multiple(factor: 1.6))
            .foregroundStyle(LF.Palette.muted)
            .multilineTextAlignment(.center)
            .frame(maxWidth: 540)
            .fixedSize(horizontal: false, vertical: true)
    }

    /// Who signed it, when, and for which team.
    @ViewBuilder
    private var signatures: some View {
        let cells = Group {
            cell(content.dateText, "Date awarded", alignment: .leading)
            if let team = content.teamNumber {
                cell("Team \(team)", "FRC team", alignment: isRoomy ? .center : .leading)
            } else if isRoomy {
                Color.clear.frame(height: 1).accessibilityHidden(true)
            }
            cell("Jahaan Pardhanani", "Founder, LearnFRC", alignment: isRoomy ? .trailing : .leading)
        }
        VStack(spacing: 0) {
            Rule()
            if isRoomy {
                HStack(alignment: .top, spacing: 32) { cells }
                    .padding(.top, 24)
            } else {
                VStack(alignment: .leading, spacing: 20) { cells }
                    .padding(.top, 24)
            }
        }
        .frame(maxWidth: 704)
    }

    private func cell(_ value: String, _ label: String, alignment: HorizontalAlignment) -> some View {
        let text: TextAlignment = alignment == .center ? .center : (alignment == .trailing ? .trailing : .leading)
        return VStack(alignment: alignment, spacing: 4) {
            Text(value)
                .font(LF.Fonts.body(16, weight: .medium, relativeTo: .callout))
                .foregroundStyle(LF.Palette.ink)
            LabelText(label)
        }
        .multilineTextAlignment(text)
        .frame(maxWidth: .infinity, alignment: Alignment(horizontal: alignment, vertical: .top))
        .accessibilityElement(children: .combine)
    }
}

// MARK: - The seal

/// The certificate's mark (`CertificateSeal` in `_seal.tsx`), drawn cleanly: a surface disc
/// with an ink edge, two fine `lineStrong` rings, the words set around the band between them,
/// and in the middle the `go` disc with an ink tick, the same "on, done" the LED means
/// everywhere else. No tilt, no ink effects. Drawn in a 140 x 140 box scaled to `size`.
struct CertificateSeal: View {
    let departmentName: String
    let year: Int
    var size: CGFloat = 124

    /// The band's words, once around the circle.
    private var band: String { "LearnFRC certified \u{00B7} \(year) \u{00B7} LearnFRC certified \u{00B7} \(year) \u{00B7} " }

    var body: some View {
        let characters = Array(band)
        let font = Self.bandFont(size: 10.5 * size / 140)
        Canvas { context, canvasSize in
            let s = canvasSize.width / 140
            let center = CGPoint(x: 70 * s, y: 70 * s)

            func circle(_ r: CGFloat) -> Path {
                Path(ellipseIn: CGRect(x: center.x - r * s, y: center.y - r * s, width: 2 * r * s, height: 2 * r * s))
            }

            // The disc, its edge and the two rings of the band.
            context.fill(circle(68), with: .color(LF.Palette.surface))
            context.stroke(circle(68), with: .color(LF.Palette.ink), lineWidth: 1.5 * s)
            context.stroke(circle(62.5), with: .color(LF.Palette.lineStrong), lineWidth: 1 * s)
            context.stroke(circle(44), with: .color(LF.Palette.lineStrong), lineWidth: 1 * s)

            // The band: each character at an equal angle, upright to the circle, centred in
            // the band between r44 and r62.5.
            let step = 360.0 / Double(max(characters.count, 1))
            for (index, character) in characters.enumerated() where character != " " {
                var glyph = context
                glyph.translateBy(x: center.x, y: center.y)
                glyph.rotate(by: .degrees(Double(index) * step))
                let resolved = glyph.resolve(Text(String(character)).font(font).foregroundStyle(LF.Palette.ink))
                glyph.draw(resolved, at: CGPoint(x: 0, y: -53.25 * s), anchor: .center)
            }

            // The centre: the go disc with its goInk edge, and the ink tick.
            context.fill(circle(36), with: .color(LF.Palette.go))
            context.stroke(circle(36), with: .color(LF.Palette.goInk), lineWidth: 1.5 * s)
            var tick = Path()
            tick.move(to: CGPoint(x: 54.5 * s, y: 70.5 * s))
            tick.addLine(to: CGPoint(x: 65 * s, y: 81 * s))
            tick.addLine(to: CGPoint(x: 86 * s, y: 59 * s))
            context.stroke(tick, with: .color(LF.Palette.ink),
                           style: StrokeStyle(lineWidth: 4.5 * s, lineCap: .round, lineJoin: .round))
        }
        .frame(width: size, height: size)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Seal: LearnFRC certified, \(departmentName), \(String(year))")
        .accessibilityAddTraits(.isImage)
    }

    /// Funnel Sans 500 at a fixed size: the seal is a drawing, so its words don't grow with
    /// the text size.
    private static func bandFont(size: CGFloat) -> Font {
        if FontRegistry.isAvailable(.textMedium) {
            return .custom(FontFace.textMedium.postScriptName, fixedSize: size)
        }
        return .system(size: size, weight: .medium)
    }
}

// MARK: - Export

/// The certificate as files: a US Letter landscape PDF and a 3x PNG, drawn with
/// `ImageRenderer` from the same view that's on screen, always in the light appearance.
struct CertificateExport: Sendable {
    let pdf: Data
    let png: Data
    let baseName: String
    let previewImage: CGImageBox

    var pdfFile: CertificatePDF { CertificatePDF(data: pdf, name: baseName) }
    var imageFile: CertificateImage { CertificateImage(data: png, name: baseName) }

    @MainActor
    static func render(_ content: CertificateContent) -> CertificateExport? {
        let page = CertificateArtwork(content: content, mode: .page)
            .environment(\.colorScheme, .light)
            .environment(\.dynamicTypeSize, .large)
        let renderer = ImageRenderer(content: page)
        renderer.proposedSize = ProposedViewSize(CertificateArtwork.pageSize)

        // PDF: one vector page.
        let pdfData = NSMutableData()
        var rendered = false
        renderer.render { size, draw in
            var box = CGRect(origin: .zero, size: size)
            guard let consumer = CGDataConsumer(data: pdfData as CFMutableData) else { return }
            let info: [String: Any] = [
                kCGPDFContextTitle as String: "\(content.departmentName) certificate",
                kCGPDFContextCreator as String: "LearnFRC",
                kCGPDFContextAuthor as String: "LearnFRC",
            ]
            guard let pdf = CGContext(consumer: consumer, mediaBox: &box, info as CFDictionary) else { return }
            pdf.beginPDFPage(nil)
            draw(pdf)
            pdf.endPDFPage()
            pdf.closePDF()
            rendered = true
        }
        guard rendered else { return nil }

        // PNG at 3x (2376 x 1836), for messages and photos.
        renderer.scale = 3
        renderer.isOpaque = true
        guard let image = renderer.cgImage, let png = Self.pngData(image) else { return nil }
        return CertificateExport(pdf: pdfData as Data, png: png, baseName: content.fileBaseName, previewImage: CGImageBox(image))
    }

    private static func pngData(_ image: CGImage) -> Data? {
        let data = NSMutableData()
        guard let destination = CGImageDestinationCreateWithData(data as CFMutableData, UTType.png.identifier as CFString, 1, nil) else { return nil }
        CGImageDestinationAddImage(destination, image, nil)
        guard CGImageDestinationFinalize(destination) else { return nil }
        return data as Data
    }
}

/// A CGImage that can cross into the share sheet's preview.
struct CGImageBox: @unchecked Sendable {
    let image: CGImage
    init(_ image: CGImage) { self.image = image }
}

/// The certificate PDF, for the share sheet and Save as PDF.
struct CertificatePDF: Transferable, Sendable {
    let data: Data
    let name: String

    static var transferRepresentation: some TransferRepresentation {
        DataRepresentation(exportedContentType: .pdf) { $0.data }
            .suggestedFileName { "\($0.name).pdf" }
    }
}

/// The certificate image, for messages, photos and social posts.
struct CertificateImage: Transferable, Sendable {
    let data: Data
    let name: String

    static var transferRepresentation: some TransferRepresentation {
        DataRepresentation(exportedContentType: .png) { $0.data }
            .suggestedFileName { "\($0.name).png" }
    }
}

// MARK: - Previews

#Preview("Certificate page (export)", traits: .fixedLayout(width: 792, height: 612)) {
    CertificateArtwork(content: .preview, mode: .page)
    .environment(\.colorScheme, .light)
}

#Preview("Certificate, iPhone, dark", traits: .fixedLayout(width: 393, height: 900)) {
    ScrollView {
        CertificateArtwork(content: .preview, mode: .screen(width: 361))
            .padding(16)
    }
    .groundBackground()
    .environment(\.colorScheme, .dark)
}

#Preview("Seal", traits: .fixedLayout(width: 200, height: 200)) {
    CertificateSeal(departmentName: "Programming", year: 2026)
        .padding(38)
        .groundBackground()
}

extension CertificateContent {
    static var preview: CertificateContent {
        let department = PreviewData.businessDepartment
        let date = PreviewData.now
        return CertificateContent(
            name: PreviewData.profile.certificateName,
            departmentName: department.name,
            departmentSlug: department.slug,
            lessonCount: department.lessonCount,
            moduleCount: department.modules.count,
            awardedOn: date,
            teamNumber: PreviewData.teamNumber,
            credentialID: department.credentialID(issuedOn: date)
        )
    }
}
