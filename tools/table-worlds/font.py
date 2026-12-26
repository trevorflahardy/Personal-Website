"""Converts Inter into the typeface JSON that three.js extrudes into 3D text.

`python font.py <inter-latin-opsz-normal.woff2> <out.json>` (needs fonttools and brotli).
"""

import json
import sys

from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

CHARACTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 .,'!?&-+:"

font = instancer.instantiateVariableFont(TTFont(sys.argv[1]), {"wght": 620, "opsz": 32})
glyph_set, cmap = font.getGlyphSet(), font.getBestCmap()
glyphs = {}
for character in CHARACTERS:
    name = cmap[ord(character)]
    pen = DecomposingRecordingPen(glyph_set)
    glyph_set[name].draw(pen)
    out = []
    for verb, points in pen.value:
        if verb in ("moveTo", "lineTo"):
            out += ["m" if verb == "moveTo" else "l", *points[0]]
        elif verb == "qCurveTo":
            # Split into single curves. three.js wants the end point first.
            controls, end = list(points[:-1]), points[-1]
            for i, c in enumerate(controls):
                if i + 1 < len(controls):
                    n = controls[i + 1]
                    stop = ((c[0] + n[0]) / 2, (c[1] + n[1]) / 2)
                else:
                    stop = end
                out += ["q", *stop, *c]
        elif verb == "curveTo":
            c1, c2, end = points
            out += ["b", *end, *c1, *c2]
    glyphs[character] = {"ha": glyph_set[name].width, "o": " ".join(str(round(v)) if not isinstance(v, str) else v for v in out)}

head, hhea = font["head"], font["hhea"]
json.dump(
    {
        "glyphs": glyphs,
        "familyName": "Inter",
        "resolution": head.unitsPerEm,
        "boundingBox": {"xMin": head.xMin, "yMin": head.yMin, "xMax": head.xMax, "yMax": head.yMax},
        "ascender": hhea.ascent,
        "descender": hhea.descent,
        "underlinePosition": 0,
        "underlineThickness": 0,
    },
    open(sys.argv[2], "w"),
    separators=(",", ":"),
)
