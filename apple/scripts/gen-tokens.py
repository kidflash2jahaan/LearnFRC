#!/usr/bin/env python3
"""Generate the app's Pit Lane tokens from the website's CSS.

    python3 apple/scripts/gen-tokens.py            # write the Swift file and the colour sets
    python3 apple/scripts/gen-tokens.py --check    # write nothing; exit 1 if anything is out of date

Reads only the first `:root { ... }` block of `src/app/globals.css`, and only the Pit Lane
tokens listed in `CSS_TOKENS` (the notebook compat aliases in the same block are ignored).
Light colours, radii, shadows, the tap size and the motion curves and durations come from
there. Dark, light high contrast and dark high contrast values, and the app-only tokens, live
in `APP_TABLE` below (spec 2.1).

Writes:
  - apple/Shared/PitTokens.generated.swift (compiled into the app and the widget)
  - apple/LearnFRC/Resources/Assets.xcassets/AccentColor.colorset (tint; mac idiom sidebarTint)
  - apple/LearnFRC/Resources/Assets.xcassets/LaunchBackground.colorset (ground)
  - apple/LearnFRCWidgets/Assets.xcassets/Pit/*.colorset (the widget's palette)
  - apple/LearnFRCWidgets/Assets.xcassets/WidgetBackground.colorset (ground)
  - apple/LearnFRCWidgets/Assets.xcassets/AccentColor.colorset (tint)

Exit codes: 0 fine, 1 `--check` found a difference (each one is printed), 2 a token could not
be read. Standard library only.
"""
import argparse, hashlib, json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
APPLE = os.path.normpath(os.path.join(HERE, ".."))
REPO = os.path.normpath(os.path.join(APPLE, ".."))
CSS = os.path.join(REPO, "src", "app", "globals.css")
SWIFT_OUT = os.path.join(APPLE, "Shared", "PitTokens.generated.swift")
APP_ASSETS = os.path.join(APPLE, "LearnFRC", "Resources", "Assets.xcassets")
WIDGET_ASSETS = os.path.join(APPLE, "LearnFRCWidgets", "Assets.xcassets")

# The only custom properties read from :root, in this order (also the hash order).
CSS_TOKENS = [
    "--ground", "--surface", "--sunk", "--line", "--line-strong", "--ink", "--muted",
    "--go", "--go-step", "--go-ink", "--go-soft", "--stop", "--stop-soft",
    "--night", "--night-2", "--night-line", "--night-muted",
    "--r-s", "--r-m", "--r-l", "--shadow-lift", "--shadow-float", "--tap",
    "--ease", "--ease-enter", "--spring", "--m-in", "--m-out", "--m-press", "--m-spring",
]

# Colour tokens: Swift name, CSS name (None = app-only), job.
COLOURS = [
    ("ground", "--ground", "Page background, launch screen, widget background."),
    ("surface", "--surface", "Cards, tiles, frames, inputs, quiz options, sheets of small content."),
    ("sunk", "--sunk", "Wells, chip fill, seg track, meter and ring track, skeleton, LED off, hover fill."),
    ("line", "--line", "1pt borders on containers and rules at rest."),
    ("lineStrong", "--line-strong", "Hover borders, dashed empty states, LED off ring, table head rule."),
    ("edge", None, "Resting boundary of a control: input, stepper box, checkbox, radio, switch-off ring, menu field."),
    ("ink", "--ink", "Text, ink button fill, selected edges, the \"learn\" of the wordmark."),
    ("muted", "--muted", "Secondary text, labels, placeholders."),
    ("go", "--go", "Go button, LED on, meter and ring fill, FRC box, checkbox on, switch on."),
    ("goStep", "--go-step", "Go button hover."),
    ("onGo", None, "Text and glyphs on `go` in every appearance."),
    ("goInk", "--go-ink", "Green text, links, LED on ring, focus ring, input focus border."),
    ("goSoft", "--go-soft", "Right-answer fill, LED halo, selected row fill, go chip fill, focus halo."),
    ("stop", "--stop", "Wrong answer, error text and border, danger button text, stop LED."),
    ("onStop", None, "Text on a `stop` fill."),
    ("stopSoft", "--stop-soft", "Wrong-answer fill, error box, danger hover."),
    ("stopRing", None, "Stop LED ring."),
    ("onInk", None, "Text on an ink button or ink tile."),
    ("inkHover", None, "Ink button hover."),
    ("lineHover", None, "Line button hover fill."),
    ("night", "--night", "Night band ground."),
    ("night2", "--night-2", "Raised surface on a night band."),
    ("nightLine", "--night-line", "Borders on a night band."),
    ("nightMuted", "--night-muted", "Secondary text on a night band."),
    ("nightText", None, "Text on a night band."),
    ("photoWell", None, "Behind a still or a remote thumbnail while it loads."),
    ("tint", None, "System tint on iPhone and iPad (no sidebar), alerts, native controls' accents."),
    ("sidebarTint", None, "iPad sidebar tint and the Mac AccentColor entries."),
]

# App-only values (spec 2.1): light (only for app-only tokens), dark, light HC, dark HC.
APP_TABLE = {
    "ground":      {"dark": "#14201A", "lightHC": "#F3F6F4", "darkHC": "#101A15"},
    "surface":     {"dark": "#1E2C25", "lightHC": "#FFFFFF", "darkHC": "#1A2620"},
    "sunk":        {"dark": "#28382F", "lightHC": "#E1E8E4", "darkHC": "#26352D"},
    "line":        {"dark": "#33443B", "lightHC": "#7A8881", "darkHC": "#62786C"},
    "lineStrong":  {"dark": "#4C6055", "lightHC": "#5E6D65", "darkHC": "#7F9488"},
    "edge":        {"light": "#7A8881", "dark": "#6F8578", "lightHC": "#56645D", "darkHC": "#93A89C"},
    "ink":         {"dark": "#F3F6F4", "lightHC": "#0B1410", "darkHC": "#FFFFFF"},
    "muted":       {"dark": "#A9B8B0", "lightHC": "#36413B", "darkHC": "#CBD6D0"},
    "go":          {"dark": "#34C470", "lightHC": "#34C470", "darkHC": "#34C470"},
    "goStep":      {"dark": "#45CF7E", "lightHC": "#2DAE62", "darkHC": "#45CF7E"},
    "onGo":        {"light": "#14201A", "dark": "#14201A", "lightHC": "#0B1410", "darkHC": "#0B1410"},
    "goInk":       {"dark": "#3FCB7A", "lightHC": "#0D6634", "darkHC": "#5BDB91"},
    "goSoft":      {"dark": "#1D4630", "lightHC": "#DDF3E5", "darkHC": "#1D4630"},
    "stop":        {"dark": "#EF8B76", "lightHC": "#9A3324", "darkHC": "#F7A99A"},
    "onStop":      {"light": "#FFFFFF", "dark": "#14201A", "lightHC": "#FFFFFF", "darkHC": "#0B1410"},
    "stopSoft":    {"dark": "#4A2620", "lightHC": "#F8E6E2", "darkHC": "#4A2620"},
    "stopRing":    {"light": "#8A2F22", "dark": "#F19C8A", "lightHC": "#7A2519", "darkHC": "#F7A99A"},
    "onInk":       {"light": "#FFFFFF", "dark": "#14201A", "lightHC": "#FFFFFF", "darkHC": "#000000"},
    "inkHover":    {"light": "#2A3A31", "dark": "#DCE4DF", "lightHC": "#2A3A31", "darkHC": "#DCE4DF"},
    "lineHover":   {"light": "#FBFCFC", "dark": "#233229", "lightHC": "#FBFCFC", "darkHC": "#233229"},
    "night":       {"dark": "#0C1410", "lightHC": "#14201A", "darkHC": "#000000"},
    "night2":      {"dark": "#18231D", "lightHC": "#1E2C25", "darkHC": "#18231D"},
    "nightLine":   {"dark": "#33443B", "lightHC": "#4C6055", "darkHC": "#4C6055"},
    "nightMuted":  {"dark": "#A9B8B0", "lightHC": "#C9D4CE", "darkHC": "#C9D4CE"},
    "nightText":   {"light": "#FFFFFF", "dark": "#F3F6F4", "lightHC": "#FFFFFF", "darkHC": "#FFFFFF"},
    "photoWell":   {"light": "#1B2420", "dark": "#1B2420", "lightHC": "#1B2420", "darkHC": "#1B2420"},
    "tint":        {"light": "#137A40", "dark": "#3FCB7A", "lightHC": "#0D6634", "darkHC": "#5BDB91"},
    "sidebarTint": {"light": "#137A40", "dark": "#1E8047", "lightHC": "#0D6634", "darkHC": "#1E8047"},
}

# The widget's colour sets (spec 2.8): set name, token.
WIDGET_SETS = [
    ("Ground", "ground"), ("Surface", "surface"), ("Sunk", "sunk"), ("Line", "line"),
    ("LineStrong", "lineStrong"), ("Ink", "ink"), ("Muted", "muted"), ("Go", "go"),
    ("OnGo", "onGo"), ("GoInk", "goInk"), ("GoSoft", "goSoft"), ("Stop", "stop"),
]


class TokenError(Exception):
    pass


# ---------------------------------------------------------------- CSS reading

def root_block(css):
    """Declarations of the first `:root { ... }` rule, comments removed."""
    css = re.sub(r"/\*.*?\*/", "", css, flags=re.S)
    m = re.search(r"(^|[}\s;]):root\s*\{([^{}]*)\}", css, flags=re.M)
    if not m:
        raise TokenError("no `:root { ... }` rule in globals.css")
    out = {}
    for part in m.group(2).split(";"):
        if ":" in part:
            k, v = part.split(":", 1)
            k = k.strip()
            if k not in out:
                out[k] = " ".join(v.split())
    return out


def read_tokens():
    with open(CSS, encoding="utf-8") as f:
        decls = root_block(f.read())
    values = {}
    for name in CSS_TOKENS:
        if name not in decls:
            raise TokenError(f"{name} is missing from :root in globals.css")
        values[name] = decls[name]
    return values


def parse_hex(token, value):
    m = re.fullmatch(r"#([0-9A-Fa-f]{6})", value.strip())
    if not m:
        raise TokenError(f"{token}: expected #RRGGBB, got `{value}`")
    return "#" + m.group(1).upper()


def parse_px(token, value):
    m = re.fullmatch(r"(\d+(?:\.\d+)?)px", value.strip())
    if not m:
        raise TokenError(f"{token}: expected Npx, got `{value}`")
    return float(m.group(1))


def parse_ms(token, value):
    m = re.fullmatch(r"(\d+(?:\.\d+)?)ms", value.strip())
    if not m:
        raise TokenError(f"{token}: expected Nms, got `{value}`")
    return float(m.group(1)) / 1000


def parse_bezier(token, value):
    m = re.fullmatch(r"cubic-bezier\(\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)\s*\)", value.strip())
    if not m:
        raise TokenError(f"{token}: expected cubic-bezier(a, b, c, d), got `{value}`")
    return tuple(float(x) for x in m.groups())


def parse_shadow(token, value):
    m = re.fullmatch(
        r"0(?:px)?\s+(\d+(?:\.\d+)?)px\s+(\d+(?:\.\d+)?)px\s+rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*([\d.]+)\s*\)",
        value.strip())
    if not m:
        raise TokenError(f"{token}: expected `0 Ypx Bpx rgba(r, g, b, a)`, got `{value}`")
    y, blur, r, g, b, a = m.groups()
    return float(y), float(blur), (int(r), int(g), int(b)), float(a)


# ---------------------------------------------------------------- model

def rgb(hex_value):
    h = hex_value.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def build_model(values):
    swatches = []
    for name, css_name, job in COLOURS:
        app = APP_TABLE.get(name)
        if app is None:
            raise TokenError(f"{name} has no row in APP_TABLE")
        if css_name:
            light = parse_hex(css_name, values[css_name])
        else:
            light = app["light"]
        swatches.append({
            "name": name, "css": css_name, "job": job,
            "light": light, "dark": app["dark"], "lightHC": app["lightHC"], "darkHC": app["darkHC"],
        })
    model = {
        "swatches": swatches,
        "radius": {k: parse_px(f"--r-{k}", values[f"--r-{k}"]) for k in ("s", "m", "l")},
        "curves": {
            "ease": parse_bezier("--ease", values["--ease"]),
            "easeEnter": parse_bezier("--ease-enter", values["--ease-enter"]),
            "spring": parse_bezier("--spring", values["--spring"]),
        },
        "durations": {
            "hoverIn": parse_ms("--m-in", values["--m-in"]),
            "hoverOut": parse_ms("--m-out", values["--m-out"]),
            "press": parse_ms("--m-press", values["--m-press"]),
            "spring": parse_ms("--m-spring", values["--m-spring"]),
        },
        "shadows": {
            "lift": parse_shadow("--shadow-lift", values["--shadow-lift"]),
            "float": parse_shadow("--shadow-float", values["--shadow-float"]),
        },
        "tap": parse_px("--tap", values["--tap"]),
    }
    return model


def values_hash(values):
    lines = "\n".join(f"{k}={values[k]}" for k in CSS_TOKENS)
    return hashlib.sha256(lines.encode("utf-8")).hexdigest()[:16]


# ---------------------------------------------------------------- Swift

def num(x):
    """A number literal: whole numbers bare, others to 4 decimal places."""
    if abs(x - round(x)) < 1e-9:
        return f"{int(round(x))}"
    return f"{round(x, 4):g}"


def rgba_literal(hex_value, alpha=1.0):
    r, g, b = rgb(hex_value)
    return f"RGBA(red: {num(r / 255)}, green: {num(g / 255)}, blue: {num(b / 255)}, alpha: {num(alpha)})"


def swift(model, digest):
    out = []
    w = out.append
    w(f"// Generated by apple/scripts/gen-tokens.py from src/app/globals.css (:root values sha256 {digest}). Do not edit.")
    w("")
    w("import CoreGraphics")
    w("")
    w("/// The Pit Lane tokens. Light colours, radii, shadows, curves and durations are the site's")
    w("/// `:root` values; the dark and high-contrast columns and the app-only tokens come from the")
    w("/// table in `apple/scripts/gen-tokens.py`. Views use `LF.*` (app) or `WidgetPit.*` (widget).")
    w("nonisolated enum PitTokens {")
    w("    struct RGBA: Sendable, Hashable {")
    w("        let red, green, blue, alpha: Double")
    w("")
    w("        init(red: Double, green: Double, blue: Double, alpha: Double = 1) {")
    w("            self.red = red")
    w("            self.green = green")
    w("            self.blue = blue")
    w("            self.alpha = alpha")
    w("        }")
    w("")
    w("        /// `0xRRGGBB` at `alpha`.")
    w("        static func hex(_ value: UInt32, alpha: Double = 1) -> RGBA {")
    w("            RGBA(red: Double((value >> 16) & 0xFF) / 255,")
    w("                 green: Double((value >> 8) & 0xFF) / 255,")
    w("                 blue: Double(value & 0xFF) / 255,")
    w("                 alpha: alpha)")
    w("        }")
    w("    }")
    w("")
    w("    /// One colour in the four appearances the app supports.")
    w("    struct Swatch: Sendable, Hashable {")
    w("        let light, dark, lightHC, darkHC: RGBA")
    w("    }")
    w("")
    w("    struct Bezier: Sendable, Hashable {")
    w("        let x1, y1, x2, y2: Double")
    w("    }")
    w("")
    w("    /// A CSS box shadow: offset y and blur in points, colour with its alpha. SwiftUI's")
    w("    /// shadow radius is about half the CSS blur (`radius`).")
    w("    struct ShadowSpec: Sendable, Hashable {")
    w("        let y: CGFloat")
    w("        let blur: CGFloat")
    w("        let color: RGBA")
    w("")
    w("        var alpha: Double { color.alpha }")
    w("        var radius: CGFloat { blur / 2 }")
    w("    }")
    w("")
    w("    enum Swatches {")
    for s in model["swatches"]:
        src = f"`{s['css']}` {s['light']}" if s["css"] else f"app-only, light {s['light']}"
        w(f"        /// {s['job']} ({src}; dark {s['dark']}, light HC {s['lightHC']}, dark HC {s['darkHC']})")
        w(f"        static let {s['name']} = Swatch(")
        w(f"            light: {rgba_literal(s['light'])},")
        w(f"            dark: {rgba_literal(s['dark'])},")
        w(f"            lightHC: {rgba_literal(s['lightHC'])},")
        w(f"            darkHC: {rgba_literal(s['darkHC'])})")
    w("    }")
    w("")
    w("    /// `--r-s`, `--r-m`, `--r-l`.")
    w("    enum Radius {")
    for k in ("s", "m", "l"):
        w(f"        static let {k}: CGFloat = {num(model['radius'][k])}")
    w("    }")
    w("")
    w("    /// `--ease`, `--ease-enter`, `--spring`.")
    w("    enum Curve {")
    for k, v in model["curves"].items():
        w(f"        static let {k} = Bezier(x1: {num(v[0])}, y1: {num(v[1])}, x2: {num(v[2])}, y2: {num(v[3])})")
    w("    }")
    w("")
    w("    /// `--m-in`, `--m-out`, `--m-press`, `--m-spring`, in seconds.")
    w("    enum Duration {")
    for k, v in model["durations"].items():
        w(f"        static let {k}: Double = {num(v)}")
    w("    }")
    w("")
    w("    /// `--shadow-lift`, `--shadow-float` (light; the dark values are the app's, in `LF`).")
    w("    enum Shadow {")
    for k, (y, blur, (r, g, b), a) in model["shadows"].items():
        hex_value = "#%02X%02X%02X" % (r, g, b)
        w(f"        static let {k} = ShadowSpec(y: {num(y)}, blur: {num(blur)}, color: {rgba_literal(hex_value, a)})")
    w("    }")
    w("")
    w("    enum Layout {")
    w("        /// `--tap`, the minimum touch target.")
    w(f"        static let tap: CGFloat = {num(model['tap'])}")
    w("    }")
    w("}")
    w("")
    return "\n".join(out)


# ---------------------------------------------------------------- colour sets

def component(v):
    return f"{v / 255:.3f}"


def colour_entry(hex_value, idiom, dark=False, high=False):
    r, g, b = rgb(hex_value)
    entry = {}
    appearances = []
    if dark:
        appearances.append({"appearance": "luminosity", "value": "dark"})
    if high:
        appearances.append({"appearance": "contrast", "value": "high"})
    if appearances:
        entry["appearances"] = appearances
    entry["color"] = {
        "color-space": "srgb",
        "components": {"red": component(r), "green": component(g), "blue": component(b), "alpha": "1.000"},
    }
    entry["idiom"] = idiom
    return entry


def four(swatch, idiom="universal"):
    return [
        colour_entry(swatch["light"], idiom),
        colour_entry(swatch["dark"], idiom, dark=True),
        colour_entry(swatch["lightHC"], idiom, high=True),
        colour_entry(swatch["darkHC"], idiom, dark=True, high=True),
    ]


INFO = {"author": "xcode", "version": 1}


def colour_set(entries):
    return json.dumps({"colors": entries, "info": INFO}, indent=2) + "\n"


def outputs(model, digest):
    by_name = {s["name"]: s for s in model["swatches"]}
    files = {SWIFT_OUT: swift(model, digest)}
    files[os.path.join(APP_ASSETS, "AccentColor.colorset", "Contents.json")] = colour_set(
        four(by_name["tint"]) + four(by_name["sidebarTint"], idiom="mac"))
    files[os.path.join(APP_ASSETS, "LaunchBackground.colorset", "Contents.json")] = colour_set(four(by_name["ground"]))
    files[os.path.join(WIDGET_ASSETS, "Pit", "Contents.json")] = json.dumps({"info": INFO}, indent=2) + "\n"
    for set_name, token in WIDGET_SETS:
        files[os.path.join(WIDGET_ASSETS, "Pit", f"{set_name}.colorset", "Contents.json")] = colour_set(four(by_name[token]))
    files[os.path.join(WIDGET_ASSETS, "WidgetBackground.colorset", "Contents.json")] = colour_set(four(by_name["ground"]))
    files[os.path.join(WIDGET_ASSETS, "AccentColor.colorset", "Contents.json")] = colour_set(four(by_name["tint"]))
    return files


# ---------------------------------------------------------------- main

def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--check", action="store_true", help="write nothing; exit 1 if any output differs")
    args = ap.parse_args()
    try:
        values = read_tokens()
        model = build_model(values)
    except TokenError as e:
        print(f"gen-tokens: {e}", file=sys.stderr)
        return 2
    files = outputs(model, values_hash(values))
    stale = []
    for path, text in files.items():
        try:
            with open(path, encoding="utf-8") as f:
                current = f.read()
        except FileNotFoundError:
            current = None
        if current != text:
            stale.append(path)
            if not args.check:
                os.makedirs(os.path.dirname(path), exist_ok=True)
                with open(path, "w", encoding="utf-8") as f:
                    f.write(text)
    rel = lambda p: os.path.relpath(p, REPO)
    if args.check:
        for p in stale:
            print(f"out of date: {rel(p)}")
        if stale:
            print("gen-tokens: run python3 apple/scripts/gen-tokens.py", file=sys.stderr)
            return 1
        print(f"gen-tokens: {len(files)} outputs up to date")
        return 0
    for p in stale:
        print(f"wrote {rel(p)}")
    if not stale:
        print(f"gen-tokens: {len(files)} outputs already up to date")
    return 0


if __name__ == "__main__":
    sys.exit(main())
