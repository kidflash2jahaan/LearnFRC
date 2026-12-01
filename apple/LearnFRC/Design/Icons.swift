import SwiftUI

/// The site's small UI icons as SF Symbols at 17pt, weight medium (close to its 1.8 stroke).
/// Tab bar and sidebar icons stay `AppTab.systemImage`; department pictograms are drawn
/// (`DeptPictogram`).
enum PitIcon: String, CaseIterable, Sendable {
    case arrow = "arrow.right"
    case arrowBack = "arrow.left"
    case arrowOut = "arrow.up.right"
    case caret = "chevron.down"
    case search = "magnifyingglass"
    case menu = "line.3.horizontal"
    case close = "xmark"
    case play = "play.fill"
    case checkCircle = "checkmark.circle"
    case minus = "minus"
    case plus = "plus"
    case clock = "clock"

    var systemName: String { rawValue }

    /// The symbol at the icon size. `checkCircle` is `goInk`; the rest take the foreground.
    @MainActor func image(size: CGFloat = 17) -> some View {
        Image(systemName: rawValue)
            .font(.system(size: size, weight: .medium))
            .foregroundStyle(self == .checkCircle ? AnyShapeStyle(LF.Palette.goInk) : AnyShapeStyle(ForegroundStyle()))
    }
}

/// An arrow that nudges 3pt in its direction while its button, row or tile is under a pointer
/// (`\.pitHovered`): forward to the right, back to the left, out up and to the right.
struct PitArrow: View {
    enum Kind: Sendable, Hashable { case forward, back, out }

    var kind: Kind
    var size: CGFloat

    @Environment(\.pitHovered) private var hovered
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    init(_ kind: Kind = .forward, size: CGFloat = 17) {
        self.kind = kind
        self.size = size
    }

    private var symbol: String {
        switch kind {
        case .forward: "arrow.right"
        case .back: "arrow.left"
        case .out: "arrow.up.right"
        }
    }

    private var nudge: CGSize {
        guard hovered, !reduceMotion else { return .zero }
        switch kind {
        case .forward: return CGSize(width: 3, height: 0)
        case .back: return CGSize(width: -3, height: 0)
        case .out: return CGSize(width: 2, height: -2)
        }
    }

    var body: some View {
        Image(systemName: symbol)
            .font(.system(size: size, weight: .medium))
            .offset(nudge)
            .animation(hovered ? LF.Motion.hoverIn : LF.Motion.hoverOut, value: hovered)
            .accessibilityHidden(true)
    }
}
