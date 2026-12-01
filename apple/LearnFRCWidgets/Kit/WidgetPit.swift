import CoreText
import OSLog
import SwiftUI
import WidgetKit

/// Pit Lane, cut down for the widget extension.
///
/// The extension compiles only `LearnFRCWidgets/` and `Shared/`, not `LearnFRC/Design/`, so this
/// mirrors the parts of `LF` the widgets need. Colours come from this folder's asset catalog
/// (`Assets.xcassets/Pit`, written by `apple/scripts/gen-tokens.py` from the same table as the
/// app's palette), because named catalog colours are the one kind WidgetKit re-resolves when
/// the person switches between light and dark. Radii come from `PitTokens` (`Shared/`).
nonisolated enum WidgetPit {

    enum Palette {
        /// The page ground, behind every widget.
        static let ground = Color("Ground")
        /// Raised surfaces.
        static let surface = Color("Surface")
        /// Tracks, empty days, the LED off.
        static let sunk = Color("Sunk")
        /// 1pt rules and the edge of an empty day.
        static let line = Color("Line")
        /// The LED's off ring and the dashed outline of a day still to come.
        static let lineStrong = Color("LineStrong")
        /// Text.
        static let ink = Color("Ink")
        /// Secondary text and labels.
        static let muted = Color("Muted")
        /// The one accent: a fill (meter, studied day, LED on, the go button), never text.
        static let go = Color("Go")
        /// Text and glyphs on `go`.
        static let onGo = Color("OnGo")
        /// Green text, the LED on ring, the go edge with Increase Contrast.
        static let goInk = Color("GoInk")
        /// The LED's halo and the "Goal met" chip.
        static let goSoft = Color("GoSoft")
        /// Reserved for a stop LED.
        static let stop = Color("Stop")
    }

    enum Radius {
        /// `--r-s`: day cells at size.
        static let s: CGFloat = PitTokens.Radius.s
        /// `--r-m`.
        static let m: CGFloat = PitTokens.Radius.m
        /// `--r-l`.
        static let l: CGFloat = PitTokens.Radius.l
        /// Small buttons (the go face).
        static let control: CGFloat = 12
        /// Week pips.
        static let pip: CGFloat = 5
    }
}

// MARK: - Rendering modes

/// How Pit Lane draws itself in the current widget rendering mode.
///
/// - Full colour: ground, surface, ink, the go accent and its LED halo.
/// - Accented (tinted and clear Home Screens) and vibrant (Lock Screen, Mac desktop while
///   another app is in front): the system throws the background away and flattens every colour
///   to the tint, so nothing is filled except the parts in the accent group
///   (`widgetAccentable()`): a lit LED is a filled circle, an unlit one a stroked circle in
///   secondary, a meter is a 30% primary track with an accentable fill, rules are primary at 30%.
nonisolated struct PitStyle: Hashable, Sendable {
    var isFullColor: Bool = true
    var isDark: Bool = false
    var highContrast: Bool = false

    var ink: Color { isFullColor ? WidgetPit.Palette.ink : .primary }
    var muted: Color { isFullColor ? WidgetPit.Palette.muted : .secondary }
    /// A go fill (accentable outside full colour).
    var go: Color { isFullColor ? WidgetPit.Palette.go : .primary }
    var onGo: Color { isFullColor ? WidgetPit.Palette.onGo : .primary }
    var goInk: Color { isFullColor ? WidgetPit.Palette.goInk : .primary }
    /// The empty part of a meter, an empty day.
    var track: Color { isFullColor ? WidgetPit.Palette.sunk : Color.primary.opacity(0.3) }
    var line: Color { isFullColor ? WidgetPit.Palette.line : Color.primary.opacity(0.3) }
    var lineStrong: Color { isFullColor ? WidgetPit.Palette.lineStrong : Color.primary.opacity(0.3) }
}

extension EnvironmentValues {
    @Entry var pitStyle = PitStyle()
}

extension View {
    /// Reads the widget's rendering mode, colour scheme and contrast once and hands every
    /// component below the matching `PitStyle`.
    func pitStyled() -> some View {
        modifier(PitStyleReader())
    }
}

private struct PitStyleReader: ViewModifier {
    @Environment(\.widgetRenderingMode) private var mode
    @Environment(\.colorScheme) private var scheme
    @Environment(\.colorSchemeContrast) private var contrast

    func body(content: Content) -> some View {
        content.environment(\.pitStyle, PitStyle(isFullColor: mode == .fullColor,
                                                 isDark: scheme == .dark,
                                                 highContrast: contrast == .increased))
    }
}

// MARK: - Fonts

/// The bundled faces the widgets use (a subset of the app's `FontFace`, same PostScript names).
/// The files live in `LearnFRCWidgets/Fonts` and are declared in the extension's Info.plist
/// (`UIAppFonts`, `ATSApplicationFontsPath`) so the system process that draws widgets can
/// find them; `WidgetFonts.register()` also registers them for this process.
nonisolated enum WidgetFace: String, CaseIterable, Sendable {
    case displayMedium = "LFFunnelDisplay-Medium"
    case textRegular = "LFFunnelSans-Regular"
    case textMedium = "LFFunnelSans-Medium"

    /// What the system font should look like if this face isn't available.
    var fallbackWeight: Font.Weight {
        switch self {
        case .textRegular: .regular
        case .displayMedium, .textMedium: .medium
        }
    }

    func font(size: CGFloat, relativeTo style: Font.TextStyle) -> Font {
        if WidgetFonts.isAvailable(self) {
            return .custom(rawValue, size: size, relativeTo: style)
        }
        // An unknown custom name resolves to the system font at that size, still scaled with
        // Dynamic Type; the weight goes on top.
        return Font.custom(rawValue, size: size, relativeTo: style).weight(fallbackWeight)
    }
}

/// Type for the widgets: Funnel Display 500 for figures and titles, Funnel Sans 400 and 500
/// for the rest. Every function scales with Dynamic Type through `relativeTo:`.
nonisolated enum WidgetFonts {
    /// Funnel Display 500 at any size.
    static func display(_ size: CGFloat, relativeTo style: Font.TextStyle = .headline) -> Font {
        WidgetFace.displayMedium.font(size: size, relativeTo: style)
    }

    /// Funnel Sans, 400, or 500 for medium and heavier.
    static func body(_ size: CGFloat, weight: Font.Weight = .regular, relativeTo style: Font.TextStyle = .body) -> Font {
        let medium = [Font.Weight.medium, .semibold, .bold, .heavy, .black].contains(weight)
        return (medium ? WidgetFace.textMedium : .textRegular).font(size: size, relativeTo: style)
    }

    /// The site's `label`: Funnel Sans 500 at 13.
    static func label(_ size: CGFloat = 13, relativeTo style: Font.TextStyle = .footnote) -> Font {
        WidgetFace.textMedium.font(size: size, relativeTo: style)
    }

    /// Registers the bundled faces for this process (once).
    @discardableResult
    static func register() -> Set<String> { available }

    static func isAvailable(_ face: WidgetFace) -> Bool {
        available.contains(face.rawValue)
    }

    private static let available: Set<String> = {
        let urls = ["ttf", "otf"].flatMap { ext in
            (Bundle.main.urls(forResourcesWithExtension: ext, subdirectory: nil) ?? [])
                + (Bundle.main.urls(forResourcesWithExtension: ext, subdirectory: "Fonts") ?? [])
        }
        for url in urls where url.lastPathComponent.hasPrefix("LF") {
            // Already registered (Info.plist, or a preview reusing the process) is fine.
            CTFontManagerRegisterFontsForURL(url as CFURL, .process, nil)
        }
        var found = Set<String>()
        for face in WidgetFace.allCases {
            let descriptor = CTFontDescriptorCreateWithAttributes([kCTFontNameAttribute: face.rawValue] as CFDictionary)
            if let match = CTFontDescriptorCreateMatchingFontDescriptor(descriptor, nil),
               let name = CTFontDescriptorCopyAttribute(match, kCTFontNameAttribute) as? String,
               name == face.rawValue {
                found.insert(face.rawValue)
            }
        }
        if found.count < WidgetFace.allCases.count {
            let missing = WidgetFace.allCases.map(\.rawValue).filter { !found.contains($0) }
            Logger(subsystem: "com.learnfrc.app.widgets", category: "fonts")
                .error("Widget fonts missing: \(missing.joined(separator: ", "), privacy: .public). Using system fonts for those.")
        }
        return found
    }()
}

// MARK: - Text helpers

extension View {
    /// A heading or a title in the site's style: Funnel Display 500, tracking -0.02em.
    func widgetTitle(_ size: CGFloat, relativeTo style: Font.TextStyle = .headline) -> some View {
        font(WidgetFonts.display(size, relativeTo: style))
            .tracking(size * -0.02)
    }
}
