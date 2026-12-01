import Accessibility
import SwiftUI

/// A text input in the site's style (`.input`), spec 4.9: surface, radius 14, a 1pt `edge`
/// border (3.7:1, so the box itself shows where to type), `muted` under a pointer, `goInk` with
/// a 3pt `goSoft` halo while focused, `stop` when invalid (with a `stopSoft` halo while
/// focused), `sunk` and `line` when disabled. At least 48pt tall.
///
///     TextField("Email", text: $email)
///         .pitField(focused: focus == .email, invalid: emailError != nil)
///
/// Put a `FieldLabel` above (a placeholder is never the label) and a `FieldHint` or
/// `FieldError` below. `PitTextField` does the whole stack.
extension View {
    func pitField(focused: Bool = false, invalid: Bool = false) -> some View {
        modifier(PitFieldModifier(focused: focused, invalid: invalid))
    }

    /// 1.0's name for `pitField(focused:invalid:)`.
    func inkField(focused: Bool = false, invalid: Bool = false) -> some View {
        pitField(focused: focused, invalid: invalid)
    }
}

private struct PitFieldModifier: ViewModifier {
    let focused: Bool
    let invalid: Bool

    @Environment(\.isEnabled) private var isEnabled
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var isHovering = false
    @ScaledMetric(relativeTo: .callout) private var vertical: CGFloat = 11
    @ScaledMetric(relativeTo: .callout) private var horizontal: CGFloat = 14

    private var border: Color {
        if !isEnabled { return LF.Palette.line }
        if invalid { return LF.Palette.stop }
        if focused { return LF.Palette.goInk }
        return isHovering ? LF.Palette.muted : LF.Palette.edge
    }

    private var halo: Color? {
        guard isEnabled, focused else { return nil }
        return invalid ? LF.Palette.stopSoft : LF.Palette.goSoft
    }

    func body(content: Content) -> some View {
        let shape = RoundedRectangle(cornerRadius: LF.Radius.m, style: .continuous)
        content
            .textFieldStyle(.plain)
            .font(LF.Fonts.body(16, relativeTo: .callout))
            .foregroundStyle(isEnabled ? LF.Palette.ink : LF.Palette.muted)
            .tint(LF.Palette.goInk)
            .padding(.vertical, vertical)
            .padding(.horizontal, horizontal)
            .frame(minHeight: 48)
            .background { shape.fill(isEnabled ? LF.Palette.surface : LF.Palette.sunk) }
            .overlay { shape.strokeBorder(border, lineWidth: 1) }
            .overlay {
                if let halo {
                    RoundedRectangle(cornerRadius: LF.Radius.m + 3, style: .continuous)
                        .strokeBorder(halo, lineWidth: 3)
                        .padding(-3)
                        .allowsHitTesting(false)
                }
            }
            .onHover { isHovering = $0 }
            .animation(reduceMotion ? nil : LF.Motion.hoverOut, value: focused)
            .animation(reduceMotion ? nil : LF.Motion.hoverOut, value: invalid)
    }
}

/// The label above a control (`.label`): Funnel Sans 500 at 14, ink.
struct FieldLabel: View {
    let text: String
    init(_ text: String) { self.text = text }

    var body: some View {
        Text(text).lfText(.fieldLabel)
    }
}

/// The quiet line under a control that says what's expected: `small`, muted.
struct FieldHint: View {
    let text: String
    init(_ text: String) { self.text = text }

    var body: some View {
        Text(text)
            .lfText(.small)
            .fixedSize(horizontal: false, vertical: true)
    }
}

/// What's wrong with a field: 14pt medium in `stop`, no bar. Announced to VoiceOver when it
/// appears.
struct FieldError: View {
    let text: String
    init(_ text: String) { self.text = text }

    var body: some View {
        Text(text)
            .font(LF.Fonts.body(14, weight: .medium, relativeTo: .subheadline))
            .foregroundStyle(LF.Palette.stop)
            .fixedSize(horizontal: false, vertical: true)
            .accessibilityLabel("Error: \(text)")
            .onAppear {
                AccessibilityNotification.Announcement(text).post()
            }
    }
}

/// Label, field, then hint or error, stacked like the site's field (label 6 above, hint or
/// error 6 below). A secure field gets a show and hide button; `limit` adds a "12 of 20"
/// counter under the field.
///
///     PitTextField("Email", text: $email, hint: "We'll send a confirmation link.", error: emailError)
///         .textContentType(.emailAddress)
struct PitTextField: View {
    let label: String
    @Binding var text: String
    var prompt: String?
    var hint: String?
    var error: String?
    var secure: Bool
    var limit: Int?

    @FocusState private var focused: Bool
    @State private var reveals = false
    /// The box's vertical padding, which the tap bands cover.
    @ScaledMetric(relativeTo: .callout) private var boxPadding: CGFloat = 11

    init(_ label: String, text: Binding<String>, prompt: String? = nil, hint: String? = nil,
         error: String? = nil, secure: Bool = false, limit: Int? = nil) {
        self.label = label
        self._text = text
        self.prompt = prompt
        self.hint = hint
        self.error = error
        self.secure = secure
        self.limit = limit
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            FieldLabel(label)
            HStack(spacing: 4) {
                Group {
                    if secure && !reveals {
                        SecureField(label, text: $text, prompt: prompt.map { Text($0).foregroundStyle(LF.Palette.muted) })
                    } else {
                        TextField(label, text: $text, prompt: prompt.map { Text($0).foregroundStyle(LF.Palette.muted) })
                    }
                }
                .focused($focused)
                if secure {
                    Button {
                        reveals.toggle()
                    } label: {
                        Image(systemName: reveals ? "eye.slash" : "eye")
                    }
                    .buttonStyle(.iconGhost)
                    .accessibilityLabel(reveals ? "Hide password" : "Show password")
                    .padding(.vertical, -boxPadding)
                    .padding(.trailing, -10)
                }
            }
            .pitField(focused: focused, invalid: error != nil)
            .accessibilityHint(hint ?? "")
            .overlay { paddingTargets }
            HStack(alignment: .firstTextBaseline) {
                if let error {
                    FieldError(error)
                } else if let hint {
                    FieldHint(hint)
                        .accessibilityHidden(true)
                }
                if let limit {
                    Spacer(minLength: 8)
                    Text("\(text.count) of \(limit)").lfText(.label)
                }
            }
        }
        .sensoryFeedback(.error, trigger: error) { old, new in old == nil && new != nil }
    }

    /// The box's padding is drawn around the text view, not part of it, so on iOS a tap there
    /// has no direct target. These bands make the whole drawn box focus the field; the text view
    /// in the middle keeps its own touches (caret, selection).
    private var paddingTargets: some View {
        VStack(spacing: 0) {
            band
            Spacer(minLength: 0)
            band
        }
    }

    private var band: some View {
        Color.clear
            .frame(height: boxPadding)
            .contentShape(Rectangle())
            .onTapGesture { focused = true }
            // VoiceOver already has the field itself.
            .accessibilityHidden(true)
    }
}

/// 1.0's name for `PitTextField`.
typealias InkField = PitTextField
