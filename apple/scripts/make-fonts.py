# makes the app's static Funnel instances (latin + latin-ext) from the site's next/font woff2 files
import sys, glob, os, argparse, tempfile
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.merge import Merger, Options

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
ap = argparse.ArgumentParser()
ap.add_argument('--src', default='/Users/jahaan/Desktop/learnfrc/.next/dev/static/media')
SRC = ap.parse_args().src.rstrip('/') + '/'
APP = ROOT + '/apple/LearnFRC/Resources/Fonts/'
WIDGET = ROOT + '/apple/LearnFRCWidgets/Fonts/'

# find the latin and latin-ext variable files by name table
def sources():
    found = {}
    for p in glob.glob(SRC + '*.woff2'):
        f = TTFont(p)
        fam = (f['name'].getDebugName(1) or '').replace(' Light', '')
        italic = bool(f['head'].macStyle & 2)
        if fam.startswith('Funnel'):
            part = 'latin' if 0x61 in f.getBestCmap() else 'ext'
            found.setdefault((fam, italic, part), p)
    return found

# family, italic, weight, new family, style, postscript, also in widget
JOBS = [
    ('Funnel Display', False, 500, 'LF Funnel Display', 'Medium', 'LFFunnelDisplay-Medium', True),
    ('Funnel Sans', False, 400, 'LF Funnel Sans', 'Regular', 'LFFunnelSans-Regular', True),
    ('Funnel Sans', False, 500, 'LF Funnel Sans', 'Medium', 'LFFunnelSans-Medium', True),
    ('Funnel Sans', False, 600, 'LF Funnel Sans', 'SemiBold', 'LFFunnelSans-SemiBold', False),
    ('Funnel Sans', True, 400, 'LF Funnel Sans', 'Italic', 'LFFunnelSans-Italic', False),
    ('Funnel Sans', True, 600, 'LF Funnel Sans', 'SemiBold Italic', 'LFFunnelSans-SemiBoldItalic', False),
]

# cut static latin and latin-ext instances, merge them, rename the result
def cut(latin, ext, weight, family, style, ps):
    parts = []
    with tempfile.TemporaryDirectory() as tmp:
        for i, path in enumerate((latin, ext)):
            g = instantiateVariableFont(TTFont(path), {'wght': weight})
            g.flavor = None
            parts.append(f'{tmp}/{i}.ttf')
            g.save(parts[-1])
        f = Merger(options=Options(drop_tables=['vhea', 'vmtx'])).merge(parts)
    n = f['name']
    for rec in list(n.names):
        if rec.nameID in (1, 2, 3, 4, 6, 16, 17, 25):
            n.removeNames(nameID=rec.nameID)
    for nid, val in ((1, family), (2, style), (3, ps), (4, f'{family} {style}'), (6, ps)):
        n.setName(val, nid, 3, 1, 0x409)
    f['OS/2'].usWeightClass = weight
    f.flavor = None
    return f

src = sources()
missing = {(j[0], j[1], part) for j in JOBS for part in ('latin', 'ext')} - set(src)
if missing:
    sys.exit(f'missing woff2 for {missing} in {SRC}: run the site once with `npm run dev` in the main checkout and open a page')
for fam, italic, w, nfam, style, ps, widget in JOBS:
    f = cut(src[(fam, italic, 'latin')], src[(fam, italic, 'ext')], w, nfam, style, ps)
    f.save(APP + ps + '.ttf')
    if widget:
        f.save(WIDGET + ps + '.ttf')
    print(ps, os.path.getsize(APP + ps + '.ttf'))
