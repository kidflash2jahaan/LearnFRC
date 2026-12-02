import SwiftUI
#if canImport(UIKit)
import UIKit
#elseif canImport(AppKit)
import AppKit
#endif

/// Pit Lane, the look learnfrc.com ships, translated for SwiftUI.
///
/// Content (cards, type, meters, LEDs) uses these tokens. Chrome (navigation bars, tab bars,
/// sidebars, sheets, menus, alerts) stays native and is only tinted with `LF.Palette.tint`.
/// Rules carried over from the site:
/// - One accent. `go` is a fill with ink text on it, or an LED. Green text is `goInk`.
/// - `stop` only for wrong answers, errors and destructive actions.
/// - Elevation is a 1pt border. No shadow at rest; `lift` on a hovered linked card, `float`
///   on things that float over content.
/// - Springs only on small parts, nothing moves because the page scrolled, and every motion
///   honours Reduce Motion.
///
/// Values come from `Shared/PitTokens.generated.swift` (`apple/scripts/gen-tokens.py`).
nonisolated enum LF {

    // MARK: Palette

    /// Dynamic colours over four appearances (light, dark, light and dark with Increase
    /// Contrast). Light values are the site's `:root` tokens; the rest are the app's
    /// (`gen-tokens.py`). The jobs are in spec section 2.1.
    enum Palette {
        /// Page background, launch screen, widget background.
        static let ground = Color.pit(PitTokens.Swatches.ground, name: "ground")
        /// Cards, tiles, frames, inputs, quiz options.
        static let surface = Color.pit(PitTokens.Swatches.surface, name: "surface")
        /// Wells, chip fill, tracks, skeletons, LED off, hover fill.
        static let sunk = Color.pit(PitTokens.Swatches.sunk, name: "sunk")
        /// 1pt borders on containers and rules at rest.
        static let line = Color.pit(PitTokens.Swatches.line, name: "line")
        /// Hover borders, dashed empty states, LED off ring, table head rule.
        static let lineStrong = Color.pit(PitTokens.Swatches.lineStrong, name: "lineStrong")
        /// The resting boundary of a control whose edge is what identifies it (3:1 or more).
        static let edge = Color.pit(PitTokens.Swatches.edge, name: "edge")
        /// Text, the ink button, selected edges.
        static let ink = Color.pit(PitTokens.Swatches.ink, name: "ink")
        /// Secondary text, labels, placeholders.
        static let muted = Color.pit(PitTokens.Swatches.muted, name: "muted")
        /// The one accent: go button, LED on, meter and ring fill. Never text.
        static let go = Color.pit(PitTokens.Swatches.go, name: "go")
        /// Go button hover.
        static let goStep = Color.pit(PitTokens.Swatches.goStep, name: "goStep")
        /// Text and glyphs on `go`.
        static let onGo = Color.pit(PitTokens.Swatches.onGo, name: "onGo")
        /// Green text, links, LED on ring, focus ring.
        static let goInk = Color.pit(PitTokens.Swatches.goInk, name: "goInk")
        /// Right-answer fill, LED halo, selected row, go chip, focus halo.
        static let goSoft = Color.pit(PitTokens.Swatches.goSoft, name: "goSoft")
        /// Wrong answers, errors, destructive actions.
        static let stop = Color.pit(PitTokens.Swatches.stop, name: "stop")
        /// Text on a `stop` fill.
        static let onStop = Color.pit(PitTokens.Swatches.onStop, name: "onStop")
        /// Wrong-answer fill, error box, danger hover.
        static let stopSoft = Color.pit(PitTokens.Swatches.stopSoft, name: "stopSoft")
        /// Stop LED ring.
        static let stopRing = Color.pit(PitTokens.Swatches.stopRing, name: "stopRing")
        /// Text on an ink button or ink tile.
        static let onInk = Color.pit(PitTokens.Swatches.onInk, name: "onInk")
        /// Ink button hover.
        static let inkHover = Color.pit(PitTokens.Swatches.inkHover, name: "inkHover")
        /// Line button hover fill.
        static let lineHover = Color.pit(PitTokens.Swatches.lineHover, name: "lineHover")
        /// Night band ground (dark in every appearance).
        static let night = Color.pit(PitTokens.Swatches.night, name: "night")
        /// Raised surface on a night band.
        static let night2 = Color.pit(PitTokens.Swatches.night2, name: "night2")
        /// Borders on a night band.
        static let nightLine = Color.pit(PitTokens.Swatches.nightLine, name: "nightLine")
        /// Secondary text on a night band.
        static let nightMuted = Color.pit(PitTokens.Swatches.nightMuted, name: "nightMuted")
        /// Text on a night band.
        static let nightText = Color.pit(PitTokens.Swatches.nightText, name: "nightText")
        /// Behind a still or a remote thumbnail while it loads.
        static let photoWell = Color.pit(PitTokens.Swatches.photoWell, name: "photoWell")
        /// System tint on iPhone, iPad without the sidebar, alerts and native controls.
        static let tint = Color.pit(PitTokens.Swatches.tint, name: "tint")
        /// The iPad sidebar's tint (it fills the selected row under a white label).
        static let sidebarTint = Color.pit(PitTokens.Swatches.sidebarTint, name: "sidebarTint")
        /// Stop text on a night band (#F19C8A).
        static let stopOnNight = Color.pit(PitTokens.Swatch(
            light: .hex(0xF19C8A), dark: .hex(0xF19C8A), lightHC: .hex(0xF19C8A), darkHC: .hex(0xF19C8A)), name: "stopOnNight")
        /// The LED off ring on a night band (#4C6055).
        static let nightRing = Color.pit(PitTokens.Swatch(
            light: .hex(0x4C6055), dark: .hex(0x4C6055), lightHC: .hex(0x4C6055), darkHC: .hex(0x4C6055)), name: "nightRing")

        /// The colours a primitive uses for its roles, re-pointed inside a `NightBand`
        /// (the site's `.band-night`).
        static func roles(onNight: Bool) -> Roles {
            onNight
                ? Roles(ink: nightText, muted: nightMuted, surface: night2, sunk: night2, line: nightLine,
                        lineStrong: nightRing, goInk: go, stop: stopOnNight)
                : Roles(ink: ink, muted: muted, surface: surface, sunk: sunk, line: line,
                        lineStrong: lineStrong, goInk: goInk, stop: stop)
        }

        struct Roles {
            let ink, muted, surface, sunk, line, lineStrong, goInk, stop: Color
        }
    }

    // MARK: Elevation

    /// The four shadows Pit Lane allows (spec 2.1). Radii are SwiftUI radii (about half the
    /// CSS blur). None of them sits under anything at rest.
    enum Elevation {
        /// A hovered linked card or tile, pointer only. None in dark.
        static let lift = Spec(color: shadowColor(light: 0.07, dark: 0, darkIsBlack: false, name: "lift"), radius: 12, y: 10)
        /// Things that float over content: the lesson bar, the tool readout, tooltips.
        static let float = Spec(color: shadowColor(light: 0.18, dark: 0.5, darkIsBlack: true, name: "float"), radius: 30, y: 24)
        /// The segmented control's selected pill. None in dark.
        static let segPill = Spec(color: shadowColor(light: 0.12, dark: 0, darkIsBlack: false, name: "segPill"), radius: 1, y: 1)
        /// The switch knob.
        static let knob = Spec(color: shadowColor(light: 0.2, dark: 0.4, darkIsBlack: true, name: "knob"), radius: 1, y: 1)

        struct Spec {
            let color: Color
            let radius: CGFloat
            let y: CGFloat
        }

        private static func shadowColor(light: Double, dark: Double, darkIsBlack: Bool, name: String) -> Color {
            let ink = PitTokens.RGBA.hex(0x14201A, alpha: light)
            let night = PitTokens.RGBA.hex(darkIsBlack ? 0x000000 : 0x14201A, alpha: dark)
            return Color.pit(PitTokens.Swatch(light: ink, dark: night, lightHC: ink, darkHC: night), name: "shadow.\(name)")
        }
    }

    // MARK: Type

    /// The bundled faces: Funnel Display 500 for headings and figures, Funnel Sans 400, 500
    /// and 600 (with real italics) for everything else, system mono for code. Every function
    /// scales with Dynamic Type through `relativeTo:`. If the bundled fonts failed to register,
    /// each falls back to the system font at the same size, weight and text style.
    enum Fonts {
        /// Funnel Display 500 at any size (no optical cuts).
        static func display(_ size: CGFloat, relativeTo: Font.TextStyle = .title) -> Font {
            FontFace.displayMedium.font(size: size, relativeTo: relativeTo)
        }

        /// Funnel Sans: regular 400, medium 500, semibold and heavier 600. The defaults are
        /// 1.0's, so call sites keep their size and scaling curve; `lfText(.body)` is the new
        /// 16pt body.
        static func body(_ size: CGFloat = 17, weight: Font.Weight = .regular, relativeTo: Font.TextStyle = .body) -> Font {
            face(for: weight, italic: false).font(size: size, relativeTo: relativeTo)
        }

        /// Funnel Sans italic, 400 or 600.
        static func italic(_ size: CGFloat = 17, weight: Font.Weight = .regular, relativeTo: Font.TextStyle = .body) -> Font {
            face(for: weight, italic: true).font(size: size, relativeTo: relativeTo)
        }

        /// The system monospaced face, for code only.
        static func code(_ style: Font.TextStyle = .subheadline) -> Font {
            .system(style, design: .monospaced)
        }

        /// The system face at a size that still scales with Dynamic Type (`figureUnit`:
        /// units are full of symbols Funnel doesn't have, so they are SF on purpose).
        static func system(_ size: CGFloat, weight: Font.Weight = .regular, relativeTo: Font.TextStyle = .body) -> Font {
            // An unknown custom name resolves to the system font at that size, still scaled.
            Font.custom("LFSystemFallback", size: size, relativeTo: relativeTo).weight(weight)
        }

        /// The heading levels at their compact size.
        static func title(_ level: TitleLevel) -> Font {
            display(level.size, relativeTo: level.textStyle)
        }

        static func face(for weight: Font.Weight, italic: Bool) -> FontFace {
            switch weight {
            case .ultraLight, .thin, .light, .regular:
                return italic ? .textItalic : .textRegular
            case .medium:
                return italic ? .textItalic : .textMedium
            default:
                return italic ? .textSemiBoldItalic : .textSemiBold
            }
        }
    }

    /// Every text style in the app (spec 2.3). Use `.lfText(_:color:)`.
    enum TextRole: Sendable, Hashable, CaseIterable {
        case h1, h2, h3, h4, h5, lessonTitle
        case lead, lessonLede, body, prose, small, label, fieldLabel
        case button, buttonSmall, buttonLarge, chip, chipButton
        case quizQuestion, quizOption
        case figureXL, figureL, figure, figureUnit
        case code

        enum Face: Sendable { case display, text400, text500, text600, system, mono }

        var face: Face {
            switch self {
            case .h1, .h2, .h3, .h4, .lessonTitle, .quizQuestion, .figureXL, .figureL, .figure: .display
            case .h5: .text600
            case .lead, .lessonLede, .body, .prose, .small, .quizOption: .text400
            case .label, .fieldLabel, .button, .buttonSmall, .buttonLarge, .chip, .chipButton: .text500
            case .figureUnit: .system
            case .code: .mono
            }
        }

        /// Point size at the default text size, below the 640pt content column.
        var compact: CGFloat {
            switch self {
            case .h1: 36
            case .h2: 28
            case .h3: 21
            case .h4: 18
            case .h5: 16
            case .lessonTitle: 34
            case .lead, .lessonLede: 18
            case .body: 16
            case .prose: 17
            case .small: 14
            case .label: 13
            case .fieldLabel: 14
            case .button: 16
            case .buttonSmall: 15
            case .buttonLarge: 17
            case .chip: 13
            case .chipButton: 14
            case .quizQuestion: 20
            case .quizOption: 16
            case .figureXL: 36
            case .figureL: 30
            case .figure: 20
            case .figureUnit: 16
            case .code: 14
            }
        }

        /// Point size at the default text size, at a 640pt content column or wider.
        var regular: CGFloat {
            switch self {
            case .h1: 52
            case .h2: 38
            case .h3: 24
            case .lessonTitle: 48
            case .lead, .lessonLede: 20
            case .prose: 18
            case .figureXL: 46
            case .figureUnit: 18
            default: compact
            }
        }

        func size(regular isRegular: Bool) -> CGFloat { isRegular ? regular : compact }

        var textStyle: Font.TextStyle {
            switch self {
            case .h1, .lessonTitle, .figureXL: .largeTitle
            case .h2, .figureL: .title
            case .h3: .title2
            case .h4, .quizQuestion, .figure: .title3
            case .h5: .headline
            case .lead, .lessonLede, .prose, .buttonLarge: .body
            case .body, .button, .quizOption, .figureUnit: .callout
            case .small, .fieldLabel, .buttonSmall, .chipButton, .code: .subheadline
            case .label, .chip: .footnote
            }
        }

        var lineHeight: CGFloat {
            switch self {
            case .h1: 1.04
            case .h2: 1.08
            case .h3: 1.2
            case .h4: 1.3
            case .h5: 1.35
            case .lessonTitle: 1.05
            case .lead, .lessonLede: 1.5
            case .body: 1.6
            case .prose: 1.7
            case .small: 1.45
            case .label: 1.3
            case .fieldLabel: 1.35
            case .button, .buttonSmall, .buttonLarge: 1.1
            case .chip, .chipButton: 1.2
            case .quizQuestion: 1.3
            case .quizOption: 1.35
            case .figureXL, .figureL, .figure, .figureUnit: 1.0
            case .code: 1.6
            }
        }

        /// Letter spacing in em.
        var tracking: CGFloat {
            switch self {
            case .h1: -0.03
            case .h2: -0.025
            case .h3: -0.012
            case .h4, .quizQuestion: -0.01
            case .lessonTitle: -0.028
            case .figureXL, .figureL: -0.025
            case .figure: -0.02
            default: 0
            }
        }

        var isHeading: Bool {
            switch self {
            case .h1, .h2, .h3, .h4, .h5, .lessonTitle: true
            default: false
            }
        }

        var isFigure: Bool {
            switch self {
            case .figureXL, .figureL, .figure: true
            default: false
            }
        }

        /// The colour when the call site doesn't give one.
        var mutedByDefault: Bool {
            switch self {
            case .lead, .small, .label, .figureUnit: true
            default: false
            }
        }

        func font(size: CGFloat) -> Font {
            let font = baseFont(size: size)
            // Figures are tabular (Funnel has `tnum`).
            return isFigure ? font.monospacedDigit() : font
        }

        private func baseFont(size: CGFloat) -> Font {
            switch face {
            case .display: FontFace.displayMedium.font(size: size, relativeTo: textStyle)
            case .text400: FontFace.textRegular.font(size: size, relativeTo: textStyle)
            case .text500: FontFace.textMedium.font(size: size, relativeTo: textStyle)
            case .text600: FontFace.textSemiBold.font(size: size, relativeTo: textStyle)
            case .system: Fonts.system(size, relativeTo: textStyle)
            case .mono: .system(textStyle, design: .monospaced)
            }
        }
    }

    /// h1, h2, h3 for `.lfTitle(_:)`, which forwards to `lfText`.
    enum TitleLevel: Sendable, Hashable, CaseIterable {
        case h1, h2, h3

        var role: TextRole {
            switch self {
            case .h1: .h1
            case .h2: .h2
            case .h3: .h3
            }
        }

        /// Compact point size at the default text size.
        var size: CGFloat { role.compact }

        var textStyle: Font.TextStyle { role.textStyle }
    }

    // MARK: Spacing

    /// The site's Tailwind steps (`mt-6` is `LF.Space.x6`).
    enum Space {
        static let x1: CGFloat = 4
        static let x1_5: CGFloat = 6
        static let x2: CGFloat = 8
        static let x2_5: CGFloat = 10
        static let x3: CGFloat = 12
        static let x3_5: CGFloat = 14
        static let x4: CGFloat = 16
        static let x5: CGFloat = 20
        static let x6: CGFloat = 24
        static let x7: CGFloat = 28
        static let x9: CGFloat = 36
        static let x10: CGFloat = 40
        static let x12: CGFloat = 48
        static let x14: CGFloat = 56
        static let x16: CGFloat = 64
        static let x20: CGFloat = 80
        static let x24: CGFloat = 96
    }

    /// Corner radii, always on `RoundedRectangle(style: .continuous)`.
    enum Radius {
        /// Menu rows, letter keys, skeletons (`--r-s`).
        static let s: CGFloat = PitTokens.Radius.s
        /// Buttons, inputs, quiz options, wells, menus, code blocks (`--r-m`).
        static let m: CGFloat = PitTokens.Radius.m
        /// Cards, tiles, frames, stills, empty states, floating bars (`--r-l`).
        static let l: CGFloat = PitTokens.Radius.l
        /// Small buttons, icon buttons, the segmented track, stepper buttons.
        static let smallControl: CGFloat = 12
        /// Segments and the selected pill.
        static let segment: CGFloat = 9
        /// The quiz option key.
        static let key: CGFloat = 8
        /// Checkbox, the prose ordered-list square.
        static let check: CGFloat = 7
        /// Inline code chip, kbd.
        static let micro: CGFloat = 6
        /// Certificate and week pips.
        static let pip: CGFloat = 5
        /// Quiz pips.
        static let quizPip: CGFloat = 3
        /// Page-tab indicator, lane connector, scroll readout.
        static let bar: CGFloat = 2
    }

    // MARK: Motion

    /// The site's curves and durations (spec 2.7). Springs only on small parts. Pair with
    /// `.lfAnimation(_:value:)` or `LF.Motion.perform` so Reduce Motion is honoured.
    enum Motion {
        enum Curve {
            /// Hover, press, colour.
            static let ease = PitTokens.Curve.ease
            /// Things arriving.
            static let easeEnter = PitTokens.Curve.easeEnter
            /// Small parts only (overshoots, on purpose).
            static let spring = PitTokens.Curve.spring
            /// The Home path card arriving and its steps.
            static let springSoft = PitTokens.Bezier(x1: 0.3, y1: 1.25, x2: 0.5, y2: 1)
        }

        /// Pointer enters (150ms).
        static let hoverIn = timing(Curve.ease, PitTokens.Duration.hoverIn)
        /// Pointer leaves, and the default colour change (120ms).
        static let hoverOut = timing(Curve.ease, PitTokens.Duration.hoverOut)
        /// Pressed (90ms).
        static let press = timing(Curve.ease, PitTokens.Duration.press)
        /// Tile hover: rise, border, `lift` shadow (180ms).
        static let lift = timing(Curve.ease, 0.18)
        /// LED pop, checkbox tick, switch knob, quiz key (spring 320ms).
        static let led = timing(Curve.spring, PitTokens.Duration.spring)
        /// Segmented pill slide, page-tab bar (spring 260ms).
        static let indicator = timing(Curve.spring, 0.26)
        /// Meter width, only when the value changes (600ms).
        static let meter = timing(Curve.easeEnter, 0.6)
        /// Progress ring trim (900ms).
        static let ring = timing(Curve.easeEnter, 0.9)
        /// Floating surfaces in (180ms).
        static let menu = timing(Curve.easeEnter, 0.18)
        /// Disclosure height and opacity (320ms).
        static let accordion = timing(Curve.easeEnter, 0.32)
        /// Quiz explanation rising in (360ms).
        static let reveal = timing(Curve.easeEnter, 0.36)
        /// Quiz tick drawing (420ms after 80ms).
        static let markDraw = timing(Curve.easeEnter, 0.42).delay(0.08)
        /// Quiz pip settling (spring 380ms).
        static let pip = timing(Curve.spring, 0.38)
        /// Live LED halo (2.4s, forever).
        static let pulse = timing(Curve.easeEnter, 2.4).repeatForever(autoreverses: false)
        /// Skeleton breathing (1.4s, back and forth, forever).
        static let skeleton = Animation.easeInOut(duration: 1.4).repeatForever(autoreverses: true)
        /// What Reduce Motion uses for things that would otherwise move (opacity only).
        static let reduced = Animation.linear(duration: 0.12)

        static func timing(_ c: PitTokens.Bezier, _ duration: Double) -> Animation {
            .timingCurve(c.x1, c.y1, c.x2, c.y2, duration: duration)
        }

        /// `animation`, or nil when the person has Reduce Motion on.
        static func respecting(_ reduceMotion: Bool, _ animation: Animation) -> Animation? {
            reduceMotion ? nil : animation
        }

        /// Whether Reduce Motion is on right now, for imperative code.
        @MainActor static var isReduced: Bool {
            #if canImport(UIKit)
            UIAccessibility.isReduceMotionEnabled
            #else
            NSWorkspace.shared.accessibilityDisplayShouldReduceMotion
            #endif
        }

        /// `withAnimation` that skips the animation under Reduce Motion.
        @MainActor static func perform<Result>(_ animation: Animation, _ body: () throws -> Result) rethrows -> Result {
            if isReduced { return try body() }
            return try withAnimation(animation, body)
        }
    }

    // MARK: Metrics

    /// Layout values. The static constants hold the compact value (1.0's names keep compiling
    /// and keep their meaning); `Sized` holds both columns, read through `\.pitMetrics`.
    enum Metrics {
        /// The floor of `gutter(for:)` and the compact gutter.
        static let gutter: CGFloat = 16
        /// Page content never gets wider than this.
        static let maxContentWidth: CGFloat = 1280
        /// Under the nav bar.
        static let pageTop: CGFloat = 16
        static let pageBottom: CGFloat = 64
        static let sectionGap: CGFloat = 56
        static let headingToContent: CGFloat = 24
        static let leadBelowH1: CGFloat = 16
        static let actionsBelowLead: CGFloat = 28
        /// Between cards in a grid.
        static let cardGap: CGFloat = 16
        /// Inside a card.
        static let cardPadding: CGFloat = 20
        static let tilePaddingVertical: CGFloat = 20
        static let tilePaddingHorizontal: CGFloat = 22
        static let frameBarHeight: CGFloat = 52
        static let frameBarPadding: CGFloat = 20
        static let frameBody: CGFloat = 18
        static let frameFootHeight: CGFloat = 56
        static let frameFootLeading: CGFloat = 18
        static let frameFootTrailing: CGFloat = 14
        static let wellPaddingVertical: CGFloat = 14
        static let wellPaddingHorizontal: CGFloat = 16
        static let emptyPaddingVertical: CGFloat = 22
        static let emptyPaddingHorizontal: CGFloat = 24
        static let rowMinHeight: CGFloat = 56
        /// Minimum touch target.
        static let tap: CGFloat = PitTokens.Layout.tap
        /// The prose column (66ch at 18px): fixed, and never wider than the column.
        static let measure: CGFloat = 640
        /// The content column at which type and spacing switch to their regular sizes.
        static let regularColumn: CGFloat = 640

        /// The page gutter for a container this wide: 4% of the width, at least 16, at most 64.
        static func gutter(for width: CGFloat) -> CGFloat {
            min(max(width * 0.04, gutter), 64)
        }

        /// A page's leading and trailing margins: `gutter(for:)` on both sides, except next to
        /// iPhone Duo's vertical bar. There the system's container margins
        /// (`contentMargins(for: .container)`, iOS 27.1) come out asymmetric, 20 on the open
        /// side and 0 against the bar, because the bar already stands off the content. That
        /// side takes the system's value, and the open side the larger of the two, so the cover
        /// screen stops losing 16pt of a 382pt column. Pass `container` from
        /// `GeometryProxy.lfContainerMargins` (nil before 27.1 and on the Mac gives the gutter
        /// on both sides), or read `GeometryProxy.lfPageMargins` for both at once.
        static func pageMargins(for width: CGFloat, container: EdgeInsets? = nil) -> PageMargins {
            let gutter = gutter(for: width)
            // Symmetric margins (every other device) keep the site's gutter, as before.
            guard let container, abs(container.leading - container.trailing) >= 1 else {
                return PageMargins(leading: gutter, trailing: gutter)
            }
            return container.trailing < container.leading
                ? PageMargins(leading: max(gutter, container.leading), trailing: max(0, container.trailing))
                : PageMargins(leading: max(0, container.leading), trailing: max(gutter, container.trailing))
        }

        /// Whether a page this wide gets the regular sizes (its column after the gutters is
        /// 640pt or wider).
        static func isRegular(pageWidth width: CGFloat) -> Bool {
            width - 2 * gutter(for: width) >= regularColumn
        }

        /// Every value that has a compact and a regular size.
        struct Sized: Sendable, Hashable {
            let regular: Bool
            var pageTop: CGFloat
            var pageBottom: CGFloat
            var sectionGap: CGFloat
            var headingToContent: CGFloat
            var leadBelowH1: CGFloat
            var actionsBelowLead: CGFloat
            var cardGap: CGFloat
            var cardPadding: CGFloat
            var frameBody: CGFloat
            var frameFootLeading: CGFloat
            var frameFootTrailing: CGFloat
            var bandPadding: CGFloat
        }

        static func sized(regular: Bool) -> Sized {
            regular
                ? Sized(regular: true, pageTop: 32, pageBottom: 96, sectionGap: 80, headingToContent: 40,
                        leadBelowH1: 24, actionsBelowLead: 40, cardGap: 24, cardPadding: 28, frameBody: 28,
                        frameFootLeading: 28, frameFootTrailing: 20, bandPadding: 80)
                : Sized(regular: false, pageTop: pageTop, pageBottom: pageBottom, sectionGap: sectionGap,
                        headingToContent: headingToContent, leadBelowH1: leadBelowH1, actionsBelowLead: actionsBelowLead,
                        cardGap: cardGap, cardPadding: cardPadding, frameBody: frameBody,
                        frameFootLeading: frameFootLeading, frameFootTrailing: frameFootTrailing, bandPadding: 56)
        }
    }

    /// A page's horizontal margins (`Metrics.pageMargins(for:container:)`).
    struct PageMargins: Equatable, Sendable {
        var leading: CGFloat
        var trailing: CGFloat

        /// Both together: what the margins take out of the page's width.
        var total: CGFloat { leading + trailing }
        /// As padding: `.padding(margins.insets)`.
        var insets: EdgeInsets { EdgeInsets(top: 0, leading: leading, bottom: 0, trailing: trailing) }
    }
}

// MARK: - Fonts

/// The bundled faces and their PostScript names (see `FontRegistry`).
nonisolated enum FontFace: String, CaseIterable, Sendable {
    case displayMedium = "LFFunnelDisplay-Medium"
    case textRegular = "LFFunnelSans-Regular"
    case textMedium = "LFFunnelSans-Medium"
    case textSemiBold = "LFFunnelSans-SemiBold"
    case textItalic = "LFFunnelSans-Italic"
    case textSemiBoldItalic = "LFFunnelSans-SemiBoldItalic"

    var postScriptName: String { rawValue }

    /// What the system font should look like if this face isn't available.
    var fallbackWeight: Font.Weight {
        switch self {
        case .textRegular, .textItalic: .regular
        case .displayMedium, .textMedium: .medium
        case .textSemiBold, .textSemiBoldItalic: .semibold
        }
    }

    var isItalic: Bool { self == .textItalic || self == .textSemiBoldItalic }

    func font(size: CGFloat, relativeTo style: Font.TextStyle) -> Font {
        if FontRegistry.isAvailable(self) {
            return .custom(postScriptName, size: size, relativeTo: style)
        }
        // An unknown custom name resolves to the system font at that size, still scaled
        // with Dynamic Type; weight and slant go on top.
        let fallback = Font.custom(postScriptName, size: size, relativeTo: style).weight(fallbackWeight)
        return isItalic ? fallback.italic() : fallback
    }
}

// MARK: - Dynamic colours

extension PitTokens.Swatch {
    /// The value for one appearance.
    nonisolated func pick(dark: Bool, highContrast: Bool) -> PitTokens.RGBA {
        switch (dark, highContrast) {
        case (false, false): light
        case (true, false): self.dark
        case (false, true): lightHC
        case (true, true): darkHC
        }
    }
}

extension Color {
    /// A colour that follows the appearance (light or dark, with or without Increase
    /// Contrast) from a generated swatch. Built with a provider, so previews, tests and every
    /// appearance resolve without an asset catalog.
    nonisolated static func pit(_ swatch: PitTokens.Swatch, name: String) -> Color {
        #if canImport(UIKit)
        let provider = UIColor { traits in
            UIColor(swatch.pick(dark: traits.userInterfaceStyle == .dark,
                                highContrast: traits.accessibilityContrast == .high))
        }
        return Color(uiColor: provider)
        #elseif canImport(AppKit)
        let provider = NSColor(name: NSColor.Name("LF.\(name)")) { appearance in
            let match = appearance.bestMatch(from: [.aqua, .darkAqua, .accessibilityHighContrastAqua, .accessibilityHighContrastDarkAqua])
            let dark = match == .darkAqua || match == .accessibilityHighContrastDarkAqua
            let high = match == .accessibilityHighContrastAqua || match == .accessibilityHighContrastDarkAqua
            return NSColor(swatch.pick(dark: dark, highContrast: high))
        }
        return Color(nsColor: provider)
        #endif
    }
}

#if canImport(UIKit)
private extension UIColor {
    nonisolated convenience init(_ c: PitTokens.RGBA) {
        self.init(red: c.red, green: c.green, blue: c.blue, alpha: c.alpha)
    }
}
#elseif canImport(AppKit)
private extension NSColor {
    nonisolated convenience init(_ c: PitTokens.RGBA) {
        self.init(srgbRed: c.red, green: c.green, blue: c.blue, alpha: c.alpha)
    }
}
#endif

// MARK: - Environment

extension EnvironmentValues {
    /// Set by `.buttonStyle(.tile)` while the tile is held down, so a `PitCard` inside it
    /// can press.
    @Entry var pitPressed: Bool = false
    /// Set by a linked card, a button or a row while a pointer is over it, so a `PitArrow`
    /// or a pictogram inside can nudge.
    @Entry var pitHovered: Bool = false
    /// Inside a `NightBand`: primitives swap to the night colours (`LF.Palette.roles`).
    @Entry var pitOnNight: Bool = false
    /// The content column is 640pt or wider: type and spacing take their regular sizes.
    /// Set with `.pitWidth(_:)` or `.pitRootWidth()`, never from a size class.
    @Entry var pitRegular: Bool = false

    /// Layout values for the current column (`LF.Metrics.Sized`).
    var pitMetrics: LF.Metrics.Sized { LF.Metrics.sized(regular: pitRegular) }
}

// MARK: - Page margins

extension GeometryProxy {
    /// The system's container margins for this view (iOS 27.1), asymmetric next to iPhone
    /// Duo's vertical bar. Nil before iOS 27.1 and on the Mac, whose 27.0 SDK lacks them.
    var lfContainerMargins: EdgeInsets? {
        #if os(iOS)
        if #available(iOS 27.1, *), DuoAPIs.areAvailable {
            return contentMargins(for: .container)
        }
        #endif
        return nil
    }

    /// This page's horizontal margins for its width (`LF.Metrics.pageMargins(for:container:)`).
    /// Read it where the page measures its width, outside the scroll view.
    var lfPageMargins: LF.PageMargins {
        LF.Metrics.pageMargins(for: size.width, container: lfContainerMargins)
    }
}

// MARK: - View helpers

extension View {
    /// Text in one of the app's roles: face, size (compact or regular by the column, never by
    /// size class), tracking, line height, colour, the header trait for h1 to h5 and tabular
    /// figures for the figure roles. `color` nil uses the role's own (ink or muted, re-pointed
    /// on a night band).
    func lfText(_ role: LF.TextRole, color: Color? = nil) -> some View {
        modifier(PitTextModifier(role: role, color: color))
    }

    /// A heading at h1, h2 or h3 (`lfText` with that role).
    func lfTitle(_ level: LF.TitleLevel, color: Color = LF.Palette.ink) -> some View {
        lfText(level.role, color: color)
    }

    /// Running text: Funnel Sans 400 at line height 1.7 by default.
    func lfProse(_ size: CGFloat = 17, lineHeight: CGFloat = 1.7, color: Color = LF.Palette.ink) -> some View {
        self
            .font(LF.Fonts.body(size))
            .lineHeight(.multiple(factor: lineHeight))
            .foregroundStyle(color)
    }

    /// Animates changes to `value` with `animation`, or not at all under Reduce Motion.
    func lfAnimation<V: Equatable>(_ animation: Animation, value: V) -> some View {
        modifier(ReduceMotionAnimation(animation: animation, value: value))
    }

    /// Tells everything inside that its content column is `contentWidth` wide, which picks
    /// compact or regular type and spacing (640pt and up is regular). Page layouts that
    /// compute their column call this on it.
    func pitWidth(_ contentWidth: CGFloat) -> some View {
        environment(\.pitRegular, contentWidth >= LF.Metrics.regularColumn)
    }

    /// Measures this view (a window's root, a sheet's root) and sets `\.pitRegular` from its
    /// width less the page gutters. Stores only the Bool, so it changes only when the window
    /// crosses the line.
    func pitRootWidth() -> some View {
        modifier(PitRootWidth())
    }
}

private struct PitTextModifier: ViewModifier {
    let role: LF.TextRole
    let color: Color?

    @Environment(\.pitRegular) private var regular
    @Environment(\.pitOnNight) private var onNight

    func body(content: Content) -> some View {
        let size = role.size(regular: regular)
        let roles = LF.Palette.roles(onNight: onNight)
        content
            .font(role.font(size: size))
            .tracking(size * role.tracking)
            .lineHeight(.multiple(factor: role.lineHeight))
            .modifier(DescenderRoom(factor: role.lineHeight, size: size, style: role.textStyle,
                                    reserve: role.isHeading, active: role.needsDescenderRoom))
            .foregroundStyle(color ?? (role.mutedByDefault ? roles.muted : roles.ink))
            .accessibilityAddTraits(role.isHeading ? .isHeader : [])
    }
}

extension LF.TextRole {
    /// Roles set tighter than the face's descenders (h1 at 1.04, buttons at 1.1): their last
    /// line needs room below the line box or its g, j, p, q and y are cut off.
    var needsDescenderRoom: Bool {
        guard face != .system, face != .mono, !isFigure else { return false }
        return DescenderRoom.overflow(factor: lineHeight) > 0.02
    }
}

extension View {
    /// Tight leading without clipped descenders, for Funnel text set below 1.21 (see
    /// `DescenderRoom`). `reserve` adds the room to the layout too (headings).
    func lfDescenderRoom(factor: CGFloat, size: CGFloat, relativeTo style: Font.TextStyle, reserve: Bool = true) -> some View {
        modifier(DescenderRoom(factor: factor, size: size, style: style, reserve: reserve,
                               active: DescenderRoom.overflow(factor: factor) > 0.02))
    }
}

/// Room for the last line's descenders when the line height is tighter than the font.
/// Funnel's baseline sits 1.0em into each line box and its descenders reach 0.21em below
/// it, so at 1.04 the last line's descenders hang 0.17em past the text's frame, which iOS
/// clips. The lines keep their tight spacing; the drawing area always grows to fit, and with
/// `reserve` the layout grows by the overhang too, so nothing below can touch it.
private struct DescenderRoom: ViewModifier {
    let factor: CGFloat
    let size: CGFloat
    let style: Font.TextStyle
    let reserve: Bool
    let active: Bool

    @Environment(\.dynamicTypeSize) private var typeSize

    /// Funnel's ascent and deepest descender, in em.
    nonisolated private static let ascent: CGFloat = 1.0
    nonisolated private static let descender: CGFloat = 0.21

    /// How far, in em, the descenders reach past a line box of `factor`.
    nonisolated static func overflow(factor: CGFloat) -> CGFloat {
        max(0, ascent + descender - factor)
    }

    func body(content: Content) -> some View {
        if active {
            let room = (Self.overflow(factor: factor) * scaledSize).rounded(.up)
            content.textRenderer(Renderer(layoutRoom: reserve ? room : 0, drawRoom: room + 4))
        } else {
            content
        }
    }

    /// The point size after Dynamic Type, as `Font.custom(_:size:relativeTo:)` scales it.
    private var scaledSize: CGFloat {
        #if canImport(UIKit)
        let traits = UITraitCollection(preferredContentSizeCategory: UIContentSizeCategory(typeSize))
        return UIFontMetrics(forTextStyle: style.uiKit).scaledValue(for: size, compatibleWith: traits)
        #else
        return size
        #endif
    }

    private struct Renderer: TextRenderer {
        var layoutRoom: CGFloat
        var drawRoom: CGFloat

        /// Above and below only: side padding widens the layout and moves centred lines.
        var displayPadding: EdgeInsets {
            EdgeInsets(top: drawRoom, leading: 0, bottom: drawRoom, trailing: 0)
        }

        func sizeThatFits(proposal: ProposedViewSize, text: TextProxy) -> CGSize {
            var fitted = text.sizeThatFits(proposal)
            fitted.height += layoutRoom
            return fitted
        }

        func draw(layout: Text.Layout, in context: inout GraphicsContext) {
            for line in layout { context.draw(line) }
        }
    }
}

#if canImport(UIKit)
private extension Font.TextStyle {
    var uiKit: UIFont.TextStyle {
        switch self {
        case .largeTitle: .largeTitle
        case .title: .title1
        case .title2: .title2
        case .title3: .title3
        case .headline: .headline
        case .subheadline: .subheadline
        case .callout: .callout
        case .footnote: .footnote
        case .caption: .caption1
        case .caption2: .caption2
        case .body: .body
        @unknown default: .body
        }
    }
}
#endif

private struct PitRootWidth: ViewModifier {
    @State private var regular = false

    func body(content: Content) -> some View {
        content
            .environment(\.pitRegular, regular)
            .onGeometryChange(for: Bool.self) { proxy in
                LF.Metrics.isRegular(pageWidth: proxy.size.width)
            } action: { isRegular in
                regular = isRegular
            }
    }
}

private struct ReduceMotionAnimation<V: Equatable>: ViewModifier {
    let animation: Animation
    let value: V
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    func body(content: Content) -> some View {
        content.animation(reduceMotion ? nil : animation, value: value)
    }
}
