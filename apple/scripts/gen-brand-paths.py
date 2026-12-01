#!/usr/bin/env python3
"""Generate the wordmark and department pictogram paths from the website's components.

    python3 apple/scripts/gen-brand-paths.py            # write apple/Shared/BrandPaths.generated.swift
    python3 apple/scripts/gen-brand-paths.py --check    # write nothing; exit 1 if it is out of date

Reads `WORDMARK` from `src/components/wordmark.tsx` and `PICTOS` from
`src/components/guides/dept-visuals.tsx`, turns every SVG element into SwiftUI `Path` code
(arcs become cubics through fontTools' SVG path parser) and writes one Swift file that the app
and the widget both compile. Everything stays in source units: the wordmark in its
410.7 x 85 box, each pictogram on its 40 x 40 grid. Views scale with a transform.

Pictogram roles come from each element's className, as on the site:
  {GO}             fill: filled go, stroked ink (the one go part)
  fill-surface     surface: filled surface, stroked ink
  stroke-go-ink    goInkStroke: stroked goInk at 2.4
  (none)           stroke: stroked ink at 1.7

Needs fontTools (no brotli). Exit codes: 0 fine, 1 `--check` found a difference, 2 a source
could not be read.
"""
import argparse, os, re, sys

from fontTools.pens.basePen import BasePen
from fontTools.pens.recordingPen import RecordingPen
from fontTools.svgLib.path import parse_path

HERE = os.path.dirname(os.path.abspath(__file__))
APPLE = os.path.normpath(os.path.join(HERE, ".."))
REPO = os.path.normpath(os.path.join(APPLE, ".."))
WORDMARK_TSX = os.path.join(REPO, "src", "components", "wordmark.tsx")
PICTOS_TSX = os.path.join(REPO, "src", "components", "guides", "dept-visuals.tsx")
OUT = os.path.join(APPLE, "Shared", "BrandPaths.generated.swift")

ROLES = ("stroke", "surface", "fill", "goInkStroke")


class SourceError(Exception):
    pass


def num(x):
    """A short Swift number literal."""
    x = round(float(x), 4)
    if x == int(x):
        return str(int(x))
    return f"{x:g}"


def pt(p):
    return f"CGPoint(x: {num(p[0])}, y: {num(p[1])})"


class SwiftPen(BasePen):
    """Writes path-building statements for `p`, one per segment."""

    def __init__(self):
        super().__init__(None)
        self.lines = []

    def _moveTo(self, p):
        self.lines.append(f"p.move(to: {pt(p)})")

    def _lineTo(self, p):
        self.lines.append(f"p.addLine(to: {pt(p)})")

    def _curveToOne(self, p1, p2, p3):
        self.lines.append(f"p.addCurve(to: {pt(p3)}, control1: {pt(p1)}, control2: {pt(p2)})")

    def _qCurveToOne(self, p1, p2):
        self.lines.append(f"p.addQuadCurve(to: {pt(p2)}, control: {pt(p1)})")

    def _closePath(self):
        self.lines.append("p.closeSubpath()")

    def _endPath(self):
        pass


def svg_path_lines(d):
    rec = RecordingPen()
    parse_path(d, rec)
    pen = SwiftPen()
    rec.replay(pen)
    return pen.lines


def element_lines(name, a):
    """Statements adding one SVG element to `p`."""
    f = lambda k: float(a[k])
    if name == "path":
        return svg_path_lines(a["d"])
    if name == "circle":
        cx, cy, r = f("cx"), f("cy"), f("r")
        return [f"p.addEllipse(in: CGRect(x: {num(cx - r)}, y: {num(cy - r)}, width: {num(2 * r)}, height: {num(2 * r)}))"]
    if name == "ellipse":
        cx, cy, rx, ry = f("cx"), f("cy"), f("rx"), f("ry")
        return [f"p.addEllipse(in: CGRect(x: {num(cx - rx)}, y: {num(cy - ry)}, width: {num(2 * rx)}, height: {num(2 * ry)}))"]
    if name == "rect":
        rect = f"CGRect(x: {num(f('x'))}, y: {num(f('y'))}, width: {num(f('width'))}, height: {num(f('height'))})"
        rx = float(a.get("rx", 0) or 0)
        if rx:
            return [f"p.addRoundedRect(in: {rect}, cornerSize: CGSize(width: {num(rx)}, height: {num(rx)}), style: .circular)"]
        return [f"p.addRect({rect})"]
    raise SourceError(f"unsupported element <{name}>")


def role(class_value):
    if class_value is None:
        return "stroke"
    if class_value.strip() == "GO":
        return "fill"
    if "fill-surface" in class_value:
        return "surface"
    if "stroke-go-ink" in class_value:
        return "goInkStroke"
    raise SourceError(f"unknown pictogram className `{class_value}`")


# ---------------------------------------------------------------- sources

def read_wordmark():
    with open(WORDMARK_TSX, encoding="utf-8") as f:
        src = f.read()
    m = re.search(r"export const WORDMARK = \{(.*?)\}\s*as const;", src, flags=re.S)
    if not m:
        raise SourceError("no `export const WORDMARK = { ... } as const;` in wordmark.tsx")
    body = m.group(1)

    def field(key, pattern):
        fm = re.search(rf"\b{key}:\s*{pattern}", body, flags=re.S)
        if not fm:
            raise SourceError(f"WORDMARK.{key} not found")
        return fm.group(1)

    return {
        "width": float(field("width", r"([\d.]+)")),
        "height": float(field("height", r"([\d.]+)")),
        "learn": field("learn", r'"([^"]+)"'),
        "box": field("box", r'"([^"]+)"'),
        "frc": field("frc", r'"([^"]+)"'),
        "frcStroke": float(field("frcStroke", r"([\d.]+)")),
    }


def read_pictos():
    with open(PICTOS_TSX, encoding="utf-8") as f:
        src = f.read()
    m = re.search(r"const PICTOS[^=]*=\s*\{(.*?)\n\};", src, flags=re.S)
    if not m:
        raise SourceError("no `const PICTOS = { ... };` in dept-visuals.tsx")
    body = m.group(1)
    entries = re.findall(r'(?:"([\w-]+)"|([A-Za-z]\w*)):\s*\(\s*<>(.*?)</>\s*\)', body, flags=re.S)
    if not entries:
        raise SourceError("PICTOS has no entries")
    pictos = []
    for quoted, bare, inner in entries:
        slug = quoted or bare
        parts = {r: [] for r in ROLES}
        for tag_m in re.finditer(r"<(path|circle|rect|ellipse)\b(.*?)/>", inner, flags=re.S):
            name, tag = tag_m.group(1), tag_m.group(2)
            # attribute="value" or attribute={value}
            found = {k: (w if w else v) for k, v, w in
                     re.findall(r'([A-Za-z][\w-]*)\s*=\s*(?:"([^"]*)"|\{([^}]*)\})', tag)}
            cls = found.pop("className", None)
            parts[role(cls)].append((name, found))
        if not parts["stroke"] and not parts["fill"]:
            raise SourceError(f"pictogram {slug} has no parts")
        pictos.append((slug, parts))
    return pictos


def camel(slug):
    head, *rest = slug.split("-")
    return head + "".join(w.capitalize() for w in rest)


# ---------------------------------------------------------------- Swift

def path_decl(name, statement_lines, indent="    "):
    out = [f"{indent}static let {name} = Path {{ p in"]
    out += [f"{indent}    {line}" for line in statement_lines]
    out.append(f"{indent}}}")
    return out


def swift(wordmark, pictos):
    out = []
    w = out.append
    w("// Generated by apple/scripts/gen-brand-paths.py from src/components/wordmark.tsx and")
    w("// src/components/guides/dept-visuals.tsx. Do not edit.")
    w("")
    w("import SwiftUI")
    w("")
    w("/// The site's vector brand art, in source units: the wordmark in its")
    w(f"/// {num(wordmark['width'])} x {num(wordmark['height'])} box and each department pictogram on a 40 x 40 grid.")
    w("/// Views scale them with a `CGAffineTransform` (`Wordmark`, `DeptPictogram`, `WidgetWordmark`).")
    w("nonisolated enum BrandPaths {")
    w(f"    static let wordmarkSize = CGSize(width: {num(wordmark['width'])}, height: {num(wordmark['height'])})")
    w("    /// The FRC letters' stroke, in wordmark units.")
    w(f"    static let frcStroke: CGFloat = {num(wordmark['frcStroke'])}")
    w("")
    w("    /// \"learn\", filled ink (night text on a night band).")
    out += path_decl("learn", svg_path_lines(wordmark["learn"]))
    w("")
    w("    /// The rounded box, filled go.")
    out += path_decl("box", svg_path_lines(wordmark["box"]))
    w("")
    w("    /// \"FRC\", filled and stroked in `onGo`.")
    out += path_decl("frc", svg_path_lines(wordmark["frc"]))
    w("")
    w("    /// A department's pictogram. Unknown slugs fall back to Getting Started (`named(_:)`).")
    w("    enum Pictogram: String, CaseIterable, Sendable {")
    for slug, _ in pictos:
        w(f"        case {camel(slug)} = \"{slug}\"")
    w("")
    w("        /// The pictogram for a department slug, or Getting Started's.")
    w("        static func named(_ slug: String) -> Pictogram {")
    w("            Pictogram(rawValue: slug) ?? .gettingStarted")
    w("        }")
    w("")
    for role_name, doc, optional in (
        ("stroke", "Parts stroked in ink at 1.7 units.", False),
        ("fill", "The one go part: filled go, stroked ink.", False),
        ("surface", "Parts filled surface and stroked ink (Scouting's clip).", True),
        ("goInkStroke", "Parts stroked goInk at 2.4 units (Scouting's tick).", True),
    ):
        w(f"        /// {doc}")
        w(f"        var {role_name}: Path{'?' if optional else ''} {{")
        w("            switch self {")
        for slug, parts in pictos:
            if parts[role_name]:
                w(f"            case .{camel(slug)}: Self.{camel(slug)}_{role_name}")
            else:
                w(f"            case .{camel(slug)}: {'nil' if optional else 'Path()'}")
        w("            }")
        w("        }")
        w("")
    for slug, parts in pictos:
        for role_name in ROLES:
            if not parts[role_name]:
                continue
            lines = []
            for name, a in parts[role_name]:
                lines += element_lines(name, a)
            out += [line.replace("static let", "private static let", 1) if i == 0 else line
                    for i, line in enumerate(path_decl(f"{camel(slug)}_{role_name}", lines, indent="        "))]
    w("    }")
    w("}")
    w("")
    return "\n".join(out)


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--check", action="store_true", help="write nothing; exit 1 if the output differs")
    args = ap.parse_args()
    try:
        text = swift(read_wordmark(), read_pictos())
    except (SourceError, KeyError, ValueError) as e:
        print(f"gen-brand-paths: {e}", file=sys.stderr)
        return 2
    try:
        with open(OUT, encoding="utf-8") as f:
            current = f.read()
    except FileNotFoundError:
        current = None
    rel = os.path.relpath(OUT, REPO)
    if current == text:
        print(f"gen-brand-paths: {rel} up to date")
        return 0
    if args.check:
        print(f"out of date: {rel}")
        print("gen-brand-paths: run python3 apple/scripts/gen-brand-paths.py", file=sys.stderr)
        return 1
    with open(OUT, "w", encoding="utf-8") as f:
        f.write(text)
    print(f"wrote {rel}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
