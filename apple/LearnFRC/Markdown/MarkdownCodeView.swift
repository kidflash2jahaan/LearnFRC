import SwiftUI
#if canImport(UIKit)
import UIKit
#elseif canImport(AppKit)
import AppKit
#endif

/// A code listing (`.prose pre`): the system monospaced face on a surface box with a 1pt
/// line border, radius 14, syntax coloured, long lines scrolling sideways. A header row
/// carries the language and a copy button.
struct MarkdownCodeView: View {
    let code: MarkdownCode

    @State private var copied = false
    @ScaledMetric(relativeTo: .subheadline) private var vertical: CGFloat = 18
    @ScaledMetric(relativeTo: .subheadline) private var horizontal: CGFloat = 20
    /// Line height 1.6 for the monospaced face (its own line is about 1.2em).
    @ScaledMetric(relativeTo: .subheadline) private var lineGap: CGFloat = 6
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: LF.Radius.m, style: .continuous)
        VStack(alignment: .leading, spacing: 0) {
            header
            Rule()
            ScrollView(.horizontal) {
                Text(code.attributed)
                    .lineSpacing(lineGap)
                    .fixedSize(horizontal: true, vertical: false)
                    .padding(.vertical, vertical)
                    .padding(.horizontal, horizontal)
                    .textSelection(.enabled)
            }
            .scrollBounceBehavior(.basedOnSize, axes: .horizontal)
            .moreToTheRightFade()
        }
        .background(LF.Palette.surface, in: shape)
        .clipShape(shape)
        .overlay { shape.strokeBorder(LF.Palette.line, lineWidth: 1) }
        .accessibilityElement(children: .contain)
        .accessibilityLabel(accessibilityTitle)
    }

    private var header: some View {
        HStack(spacing: 8) {
            LabelText(Self.languageName(code.displayLanguage))
                .accessibilityHidden(true)
            Spacer(minLength: 8)
            Button(action: copy) {
                Label(copied ? "Copied" : "Copy", systemImage: copied ? "checkmark" : "doc.on.doc")
                    .contentTransition(reduceMotion ? .identity : .symbolEffect(.replace))
            }
            .buttonStyle(.ghostSmall)
            .accessibilityLabel(copied ? "Code copied" : "Copy code")
        }
        .padding(.leading, horizontal)
        .padding(.trailing, 6)
        .padding(.vertical, 4)
    }

    /// The fence's language as people write it ("Java", "C++"), or "Text" when untagged.
    static func languageName(_ info: String?) -> String {
        guard let info, !info.isEmpty else { return "Text" }
        switch info.lowercased() {
        case "java": return "Java"
        case "c": return "C"
        case "cpp", "c++", "cc", "cxx", "h", "hpp": return "C++"
        case "js", "javascript", "jsx", "mjs": return "JavaScript"
        case "ts", "typescript", "tsx": return "TypeScript"
        case "py", "python", "python3", "py3": return "Python"
        case "bash": return "Bash"
        case "sh", "shell", "zsh", "console", "shellsession", "terminal": return "Shell"
        case "json": return "JSON"
        case "sql": return "SQL"
        case "yaml", "yml": return "YAML"
        case "kotlin", "kt": return "Kotlin"
        default: return info.prefix(1).uppercased() + info.dropFirst()
        }
    }

    private var accessibilityTitle: String {
        if code.displayLanguage != nil { return "\(Self.languageName(code.displayLanguage)) code" }
        return "Code"
    }

    private func copy() {
        #if canImport(UIKit)
        UIPasteboard.general.string = code.code
        #elseif canImport(AppKit)
        NSPasteboard.general.clearContents()
        NSPasteboard.general.setString(code.code, forType: .string)
        #endif
        Haptics.select()
        withAnimation(reduceMotion ? nil : LF.Motion.hoverIn) { copied = true }
        Task {
            try? await Task.sleep(for: .seconds(1.6))
            withAnimation(reduceMotion ? nil : LF.Motion.hoverOut) { copied = false }
        }
    }
}
