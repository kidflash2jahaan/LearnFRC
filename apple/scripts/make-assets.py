#!/usr/bin/env python3
"""Makes the app's bundled pictures: the five trailer stills, the app icon fallback PNGs and the
Icon Composer bundle's one layer.

    /usr/bin/python3 apple/scripts/make-assets.py [--stills DIR]

`--stills` defaults to the main checkout's public/images/trailer. Writes into the checkout this
script lives in:
  - LearnFRC/Resources/Assets.xcassets/Stills/Still<Name>.imageset (spec 4.17)
  - LearnFRC/Resources/Assets.xcassets/AppIcon.appiconset/*.png (spec 5.13)
  - LearnFRC/Resources/AppIcon.icon/Assets/f.svg and icon.json (spec 5.13)
Needs PIL (Pillow). Run once by the integrator; everyone else uses the committed files.
"""
import argparse, json, os, shutil

from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
APPLE = os.path.normpath(os.path.join(HERE, ".."))
RES = os.path.join(APPLE, "LearnFRC", "Resources")
ASSETS = os.path.join(RES, "Assets.xcassets")
ICON = os.path.join(RES, "AppIcon.icon")

GO = (0x34, 0xC4, 0x70, 255)
INK = (0x14, 0x20, 0x1A, 255)
NIGHT = (0x14, 0x20, 0x1A, 255)

# asset name, source file, crop box or None
STILLS = [
    ("StillRobotOnField", "robot-on-field.jpg", None),
    ("StillRobotMechanism", "robot-mechanism.jpg", None),
    ("StillRobotWithPhone", "robot-with-phone.jpg", None),
    ("StillFieldWide", "field-wide.jpg", None),
    # removes the burned-in "can bus" label
    ("StillCanWiring", "can-wiring.jpg", (248, 279, 1352, 900)),
]

# the font F from .claude-scratch/redesign/brand/opt/apple-A.svg, scaled 1024/180
F_PATH = "M466.5 750.9H371.5V295.8H698V379H466.5V480.1H678.9V563.3H466.5Z"
F_POINTS = [(466.5, 750.9), (371.5, 750.9), (371.5, 295.8), (698, 295.8), (698, 379),
            (466.5, 379), (466.5, 480.1), (678.9, 480.1), (678.9, 563.3), (466.5, 563.3)]

INFO = {"author": "xcode", "version": 1}


def write_json(path, data):
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2)
        f.write("\n")


# ---------------------------------------------------------------- stills

def make_stills(src_dir):
    folder = os.path.join(ASSETS, "Stills")
    os.makedirs(folder, exist_ok=True)
    write_json(os.path.join(folder, "Contents.json"), {"info": INFO})
    for name, file, crop in STILLS:
        imageset = os.path.join(folder, f"{name}.imageset")
        if os.path.isdir(imageset):
            shutil.rmtree(imageset)
        os.makedirs(imageset)
        out = os.path.join(imageset, f"{name}.jpg")
        src = os.path.join(src_dir, file)
        if crop is None:
            shutil.copyfile(src, out)
        else:
            Image.open(src).convert("RGB").crop(crop).save(out, "JPEG", quality=85, optimize=True)
        write_json(os.path.join(imageset, "Contents.json"), {
            "images": [{"filename": f"{name}.jpg", "idiom": "universal"}],
            "info": INFO,
        })
        print(name, Image.open(out).size, os.path.getsize(out))


# ---------------------------------------------------------------- icon

SS = 4  # supersampling for anti-aliased edges


def f_polygon(scale, dx=0.0, dy=0.0):
    return [(dx + x * scale, dy + y * scale) for x, y in F_POINTS]


def square(size, ground, mark):
    """A full-bleed square with the F (the iOS 1024 icons)."""
    big = Image.new("RGBA", (size * SS, size * SS), ground)
    ImageDraw.Draw(big).polygon(f_polygon(size * SS / 1024), fill=mark)
    return big.resize((size, size), Image.LANCZOS)


def mac_master():
    """1024 canvas: an 824 squircle-ish rounded rect at (100, 100), radius 185, the F scaled to it."""
    n = 1024 * SS
    big = Image.new("RGBA", (n, n), (0, 0, 0, 0))
    d = ImageDraw.Draw(big)
    d.rounded_rectangle((100 * SS, 100 * SS, 924 * SS - 1, 924 * SS - 1), radius=185 * SS, fill=GO)
    body = 824 / 1024
    d.polygon(f_polygon(body * SS, 100 * SS, 100 * SS), fill=INK)
    return big.resize((1024, 1024), Image.LANCZOS)


def mac_pixel(size):
    """16, 32 and 64 px: the site's pixel-grid F (src/app/icon.svg, 32 grid) with its edges on whole pixels."""
    origin = 100 / 1024 * size
    body = 824 / 1024 * size
    radius = 185 / 1024 * size
    # the rounded body, anti-aliased
    big = Image.new("RGBA", (size * SS, size * SS), (0, 0, 0, 0))
    ImageDraw.Draw(big).rounded_rectangle(
        (origin * SS, origin * SS, (origin + body) * SS - 1, (origin + body) * SS - 1), radius=radius * SS, fill=GO)
    img = big.resize((size, size), Image.LANCZOS)
    # M10 6h14v4H14v4h8v4h-8v8h-4z on the 32 grid, snapped: one stem width everywhere
    k = body / 32
    stem = max(1, round(4 * k))
    x0 = round(origin + 10 * k)
    y0 = round(origin + 6 * k)
    height = round(20 * k)
    top = round(14 * k)
    mid = round(12 * k)
    mid_y = y0 + round(8 * k)
    d = ImageDraw.Draw(img)
    d.rectangle((x0, y0, x0 + stem - 1, y0 + height - 1), fill=INK)
    d.rectangle((x0, y0, x0 + top - 1, y0 + stem - 1), fill=INK)
    d.rectangle((x0, mid_y, x0 + mid - 1, mid_y + stem - 1), fill=INK)
    return img


def make_appiconset():
    folder = os.path.join(ASSETS, "AppIcon.appiconset")
    square(1024, GO, INK).convert("RGB").save(os.path.join(folder, "AppIcon-iOS.png"))
    square(1024, NIGHT, GO).convert("RGB").save(os.path.join(folder, "AppIcon-iOS-dark.png"))
    square(1024, (0, 0, 0, 255), (255, 255, 255, 255)).convert("RGB").save(os.path.join(folder, "AppIcon-iOS-tinted.png"))
    master = mac_master()
    for points in (16, 32, 128, 256, 512):
        for scale in (1, 2):
            px = points * scale
            img = mac_pixel(px) if px <= 64 else (master if px == 1024 else master.resize((px, px), Image.LANCZOS))
            img.save(os.path.join(folder, f"AppIcon-mac-{points}@{scale}x.png"))
    print("app icon PNGs:", sorted(f for f in os.listdir(folder) if f.endswith(".png")))


def make_icon_bundle():
    assets = os.path.join(ICON, "Assets")
    for f in os.listdir(assets):
        os.remove(os.path.join(assets, f))
    with open(os.path.join(assets, "f.svg"), "w", encoding="utf-8") as f:
        f.write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><path d="{F_PATH}" fill="#000"/></svg>\n')
    go = "srgb:0.20392,0.76863,0.43922,1.00000"
    ink = "srgb:0.07843,0.12549,0.10196,1.00000"
    icon = {
        "fill-specializations": [
            {"value": {"solid": go}},
            {"appearance": "dark", "value": {"solid": ink}},
        ],
        "groups": [
            {
                "name": "Mark",
                "layers": [
                    {
                        "image-name": "f.svg",
                        "name": "f",
                        "glass": False,
                        "fill-specializations": [
                            {"value": {"solid": ink}},
                            {"appearance": "dark", "value": {"solid": go}},
                            {"appearance": "tinted", "value": {"solid": "extended-gray:1.00000,1.00000"}},
                        ],
                    }
                ],
                "shadow": {"kind": "neutral", "opacity": 0},
                "specular": False,
                "translucency": {"enabled": False, "value": 0.5},
            }
        ],
        "supported-platforms": {"squares": "shared"},
    }
    write_json(os.path.join(ICON, "icon.json"), icon)
    print("AppIcon.icon:", os.listdir(assets))


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--stills", default="/Users/jahaan/Desktop/learnfrc/public/images/trailer")
    args = ap.parse_args()
    make_stills(args.stills)
    make_appiconset()
    make_icon_bundle()


if __name__ == "__main__":
    main()
