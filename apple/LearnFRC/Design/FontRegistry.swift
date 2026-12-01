import CoreText
import Foundation
import OSLog

/// Registers the bundled fonts for this process.
///
/// Call `FontRegistry.registerAll()` once at launch (the app's `init`). It's also run lazily the
/// first time any `LF.Fonts` function is used, so previews and tests get the fonts without
/// calling it. Uses `CTFontManagerRegisterFontsForURL` with process scope, which works the same
/// on iOS and macOS and needs no `UIAppFonts` / `ATSApplicationFontsPath` Info.plist keys.
///
/// The faces in `Resources/Fonts` (SIL Open Font License 1.1, `Funnel-OFL.txt` alongside), static
/// instances cut from the site's Funnel variable fonts by `apple/scripts/make-fonts.py`, each the
/// latin and latin-ext subsets merged:
/// - Funnel Display 500 (family "LF Funnel Display"): headings, figures, the quiz question.
/// - Funnel Sans 400, 500 and 600, with real italics at 400 and 600 (family "LF Funnel Sans"):
///   everything else.
/// Code uses the system monospaced face. Every face has an app-private "LF" name so a copy of
/// Funnel installed on a Mac can't shadow the bundled one.
nonisolated enum FontRegistry {
    struct Report: Sendable {
        /// PostScript names that are usable right now.
        let available: Set<String>
        /// Bundled files that failed to register, with the reason.
        let failures: [String: String]

        var isComplete: Bool { FontFace.allCases.allSatisfy { available.contains($0.postScriptName) } }
    }

    /// Registers every bundled font (once; later calls return the same report).
    @discardableResult
    static func registerAll() -> Report { report }

    /// Whether a face can be used by name. Falls back to the system font when it can't.
    static func isAvailable(_ face: FontFace) -> Bool {
        report.available.contains(face.postScriptName)
    }

    /// Registers font files from an explicit list of URLs (tools and tests).
    @discardableResult
    static func register(urls: [URL]) -> Report {
        var failures: [String: String] = [:]
        for url in urls {
            var error: Unmanaged<CFError>?
            if !CTFontManagerRegisterFontsForURL(url as CFURL, .process, &error) {
                let cfError = error?.takeRetainedValue()
                let code = cfError.map { CFErrorGetCode($0) } ?? 0
                // Already registered (a second call, or a preview reusing the process) is fine.
                if code != CTFontManagerError.alreadyRegistered.rawValue {
                    failures[url.lastPathComponent] = cfError.map { CFErrorCopyDescription($0) as String } ?? "unknown error"
                }
            }
        }
        return Report(available: availableFaces(), failures: failures)
    }

    // MARK: - Private

    /// Lazily initialised exactly once, thread-safely (Swift global/static `let` semantics).
    private static let report: Report = {
        let report = register(urls: bundledFontURLs())
        if !report.isComplete || !report.failures.isEmpty {
            let missing = FontFace.allCases.map(\.postScriptName).filter { !report.available.contains($0) }
            Logger(subsystem: "com.learnfrc.app", category: "fonts")
                .error("Bundled fonts not fully registered. Missing: \(missing.joined(separator: ", "), privacy: .public). Failures: \(report.failures.description, privacy: .public). Using system fonts for those.")
        }
        return report
    }()

    private static func bundledFontURLs() -> [URL] {
        var urls: [URL] = []
        for bundle in [Bundle.main, Bundle(for: BundleToken.self)] {
            for ext in ["ttf", "otf"] {
                // Synced folders copy resources flat into the bundle root; a folder reference
                // would keep them under Fonts/. Look in both.
                urls += bundle.urls(forResourcesWithExtension: ext, subdirectory: nil) ?? []
                urls += bundle.urls(forResourcesWithExtension: ext, subdirectory: "Fonts") ?? []
            }
        }
        var seen = Set<String>()
        return urls.filter { $0.lastPathComponent.hasPrefix("LF") && seen.insert($0.standardizedFileURL.path).inserted }
    }

    private static func availableFaces() -> Set<String> {
        var available = Set<String>()
        for face in FontFace.allCases {
            let descriptor = CTFontDescriptorCreateWithAttributes([kCTFontNameAttribute: face.postScriptName] as CFDictionary)
            if let match = CTFontDescriptorCreateMatchingFontDescriptor(descriptor, nil),
               let name = CTFontDescriptorCopyAttribute(match, kCTFontNameAttribute) as? String,
               name == face.postScriptName {
                available.insert(face.postScriptName)
            }
        }
        return available
    }

    private final class BundleToken {}
}
