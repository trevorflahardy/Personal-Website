"""Nantucket homes and shops for the coffee table town: `python3 homes.py out_dir`.

Each model hangs from its own pivot at the origin, front door facing -Y. Walls
and roofs are laid in shallow saw-tooth courses of mixed greys, so they read as
weathered shingle without textures.
"""

import math
import random

import bpy
from mathutils import Vector

from common import _finish, main, mat, pivot

V = Vector
T = 0.26  # roof slab thickness, measured vertically

PALETTE = {
    "shingle_a": "#a09b92",
    "shingle_b": "#8f8b84",
    "shingle_c": "#afaa9f",
    "roof_a": "#6e6b67",
    "roof_b": "#5f5d5b",
    "trim": "#f5f2ea",
    "glow": "#2e3a4a",
    "brick": "#a35c45",
    "wood": "#b99a72",
    "navy": "#3f5f7d",
    "sage": "#76937f",
    "red": "#d06d6c",
    "leaf": "#4a6b3f",
    "bloom_a": "#7580d2",
    "bloom_b": "#a59fe6",
    "stone": "#ddd6c6",
    "pool": "#58c4d6",
}
WALL = ("shingle_a", "shingle_a", "shingle_b", "shingle_c")
ROOF = ("roof_a", "roof_a", "roof_b")

FACES = {}
rng = random.Random(7)


# --- faces -----------------------------------------------------------------


def face(m, pts, out):
    """One flat face, wound so that it looks towards `out`."""
    pts = [V(p) for p in pts]
    n = V((0, 0, 0))
    for a, b in zip(pts, pts[1:] + pts[:1]):
        n += a.cross(b)
    if n.length < 1e-7:
        return
    if n.dot(V(out)) < 0:
        pts.reverse()
    FACES.setdefault(m, []).append(pts)


def centre():
    """Moves the collected faces so that the footprint sits on the origin."""
    pts = [p for faces in FACES.values() for f in faces for p in f]
    dx, dy = (-(min(p[i] for p in pts) + max(p[i] for p in pts)) / 2 for i in (0, 1))
    for p in pts:
        p.x += dx
        p.y += dy


def flush(parent):
    """Turns the collected faces into one mesh per material."""
    for m, faces in FACES.items():
        verts, idx = [], []
        for f in faces:
            idx.append(range(len(verts), len(verts) + len(f)))
            verts += f
        me = bpy.data.meshes.new(m)
        me.from_pydata(verts, [], idx)
        o = bpy.data.objects.new(m, me)
        bpy.context.collection.objects.link(o)
        _finish(o, mat(m, PALETTE[m], rough=0.35 if m == "glow" else 0.85), parent, smooth=0)
    FACES.clear()


class Frame:
    """A flat work surface: `a` runs along it, `b` up it and `d` out of it."""

    def __init__(self, o, u, v, n):
        self.o, self.u, self.v, self.n = V(o), V(u), V(v), V(n)

    def p(self, a, b, d=0.0):
        return self.o + self.u * a + self.v * b + self.n * d


def south(y):
    return Frame((0, y, 0), (1, 0, 0), (0, 0, 1), (0, -1, 0))


def north(y):
    return Frame((0, y, 0), (1, 0, 0), (0, 0, 1), (0, 1, 0))


def east(x):
    return Frame((x, 0, 0), (0, 1, 0), (0, 0, 1), (1, 0, 0))


def west(x):
    return Frame((x, 0, 0), (0, 1, 0), (0, 0, 1), (-1, 0, 0))


def slab(f, m, a0, a1, b0, b1, d0, d1, back=False, top=True, bottom=True, ends=True):
    """A block standing on a frame, without the face that touches it."""
    p, u, v, n = f.p, f.u, f.v, f.n
    face(m, [p(a0, b0, d1), p(a1, b0, d1), p(a1, b1, d1), p(a0, b1, d1)], n)
    if back:
        face(m, [p(a0, b0, d0), p(a1, b0, d0), p(a1, b1, d0), p(a0, b1, d0)], -n)
    if ends:
        face(m, [p(a0, b0, d0), p(a0, b1, d0), p(a0, b1, d1), p(a0, b0, d1)], -u)
        face(m, [p(a1, b0, d0), p(a1, b1, d0), p(a1, b1, d1), p(a1, b0, d1)], u)
    if top:
        face(m, [p(a0, b1, d0), p(a1, b1, d0), p(a1, b1, d1), p(a0, b1, d1)], v)
    if bottom:
        face(m, [p(a0, b0, d0), p(a1, b0, d0), p(a1, b0, d1), p(a0, b0, d1)], -v)


FLOOR = Frame((0, 0, 0), (1, 0, 0), (0, 1, 0), (0, 0, 1))


def block(m, x0, x1, y0, y1, z0, z1, bottom=False, top=True):
    slab(FLOOR, m, x0, x1, y0, y1, z0, z1, back=bottom)
    if not top:
        FACES[m].pop(-6 if bottom else -5)


def beam(m, a, b, w, h, up=(0, 0, 1), ends=True):
    """A square bar from a to b."""
    a, b = V(a), V(b)
    u = (b - a).normalized()
    s = V(up).cross(u).normalized()
    t = u.cross(s)
    f = Frame(a - t * h / 2 - s * w / 2, u, s, t)
    slab(f, m, 0, (b - a).length, 0, w, 0, h, back=True, ends=ends)


def lathe(m, at, axis, rings, sides=6, turn=0.0):
    """Rings of (radius, height) along `axis`; a zero radius closes the end."""
    at, w = V(at), V(axis).normalized()
    s = w.cross(V((0, 1, 0)) if abs(w.y) < 0.9 else V((1, 0, 0))).normalized()
    t = w.cross(s)
    way = lambda i: s * math.cos(turn + math.tau * i / sides) + t * math.sin(turn + math.tau * i / sides)
    for (r0, h0), (r1, h1) in zip(rings, rings[1:]):
        for i in range(sides):
            p, q = way(i), way(i + 1)
            pts = [at + p * r0 + w * h0, at + q * r0 + w * h0, at + q * r1 + w * h1, at + p * r1 + w * h1]
            if not r1:
                pts.pop()
            if not r0:
                pts.pop(0)
            face(m, pts, (p + q) * (h1 - h0) + w * (r0 - r1) * 2)


# --- shingles, roofs and walls -----------------------------------------------


def courses(f, poly, mats, step=0.42, lip=0.055, base=0.0, ends=False, patch=2.0):
    """Covers a convex outline in overlapping courses, patched in close greys."""

    def span(b):
        xs = []
        for (a0, b0), (a1, b1) in zip(poly, poly[1:] + poly[:1]):
            if min(b0, b1) - 1e-6 <= b <= max(b0, b1) + 1e-6:
                xs += [a0, a1] if abs(b1 - b0) < 1e-6 else [a0 + (a1 - a0) * (b - b0) / (b1 - b0)]
        return min(xs), max(xs)

    lo, hi = min(b for _, b in poly), max(b for _, b in poly)
    n = max(1, round((hi - lo) / step))
    step = (hi - lo) / n
    marks = {round(lo + i * step, 5) for i in range(n + 1)}
    marks |= {round(b, 5) for _, b in poly if min(abs(b - k) for k in marks) > 0.03}
    marks = sorted(marks)
    depth = lambda b, i: base + lip * (1 - (b - lo - i * step) / step)
    last = None
    for b0, b1 in zip(marks, marks[1:]):
        i = int(((b0 + b1) / 2 - lo) / step)
        eps = 1e-5
        (l0, r0), (l1, r1) = span(min(b0 + eps, b1)), span(max(b1 - eps, b0))
        d0, d1 = depth(b0, i), depth(b1, i)
        cuts = []
        x = max(l0, l1) + patch * rng.uniform(0.35, 1.1)
        while x < min(r0, r1) - patch * 0.3:
            cuts.append(x)
            x += patch * rng.uniform(0.6, 1.4)
        lows, highs = [l0, *cuts, r0], [l1, *cuts, r1]
        for k in range(len(lows) - 1):
            m = last = rng.choice([c for c in mats if c != last] or mats)
            face(m, [f.p(lows[k], b0, d0), f.p(lows[k + 1], b0, d0), f.p(highs[k + 1], b1, d1), f.p(highs[k], b1, d1)], f.n)
        if abs(b0 - lo - i * step) < 1e-3:
            under = 0 if i == 0 else base
            face(mats[-1] if mats is ROOF else "shingle_b", [f.p(l0, b0, under), f.p(r0, b0, under), f.p(r0, b0, d0), f.p(l0, b0, d0)], -f.v)
        if ends:
            face(mats[-1], [f.p(l0, b0), f.p(l1, b1), f.p(l1, b1, d1), f.p(l0, b0, d0)], -f.u)
            face(mats[-1], [f.p(r0, b0), f.p(r1, b1), f.p(r1, b1, d1), f.p(r0, b0, d0)], f.u)


def gable(s0, s1, z, k, over=0.22):
    """Roof outline whose top passes `z` at both walls and climbs at slope `k`."""
    h = (s1 - s0) / 2
    return [(s0 - over, z - over * k), (s0 + h, z + h * k), (s1 + over, z - over * k)]


def height(profile, s):
    for (s0, z0), (s1, z1) in zip(profile, profile[1:]):
        if s0 <= s <= s1:
            return z0 + (z1 - z0) * (s - s0) / (s1 - s0)
    return profile[0][1] if s < profile[0][0] else profile[-1][1]


def roof(profile, r0, r1, axis="x", patch=2.2, step=0.42, cap=True):
    """A roof extruded along `axis` between r0 and r1, with white rakes."""
    at = (lambda r, s, z: V((r, s, z))) if axis == "x" else (lambda r, s, z: V((s, r, z)))
    along = at(1, 0, 0)
    for (s0, z0), (s1, z1) in zip(profile, profile[1:]):
        (sl, zl), (sh, zh) = ((s0, z0), (s1, z1)) if z0 <= z1 else ((s1, z1), (s0, z0))
        up = at(0, sh - sl, zh - zl)
        n = at(0, -(z1 - z0), s1 - s0).normalized()
        f = Frame(at(0, sl, zl), along, up.normalized(), n)
        L = up.length
        courses(f, [(r0, 0), (r1, 0), (r1, L), (r0, L)], ROOF, step=step, base=0.02, ends=True, patch=patch)
        face("trim", [at(r0, s0, z0 - T), at(r1, s0, z0 - T), at(r1, s1, z1 - T), at(r0, s1, z1 - T)], -n)
        for r, o in ((r0, -along), (r1, along)):
            face("trim", [at(r, s0, z0), at(r, s1, z1), at(r, s1, z1 - T), at(r, s0, z0 - T)], o)
    for (s, z), o in ((profile[0], at(0, -1, 0)), (profile[-1], at(0, 1, 0))):
        face("trim", [at(r0, s, z), at(r1, s, z), at(r1, s, z - T), at(r0, s, z - T)], o)
    if not cap:
        s, z = max(profile, key=lambda q: q[1])
        face("roof_b", [at(r0, s, z), at(r1, s, z), at(r1, s, z + 0.03), at(r0, s, z + 0.03)], at(0, 1, 0))
    if cap:
        for s, z in profile[1:-1]:
            if z == max(q for _, q in profile):
                beam("shingle_b", at(r0 - 0.02, s, z + 0.02), at(r1 + 0.02, s, z + 0.02), 0.26, 0.14)
            else:
                beam("roof_b", at(r0 + 0.01, s, z), at(r1 - 0.01, s, z), 0.12, 0.12)


def shell(r0, r1, s0, s1, z0, profile, axis="x", walls="0101", rake=0.14, base=True, posts=True, patch=2.0, step=0.42, z_base=None):
    """Shingled walls under a roof. `walls`: low s, high r, high s, low r."""
    A = axis == "x"
    top = lambda s: height(profile, s) - T * 0.5
    side = (south, north) if A else (west, east)
    end = (west, east) if A else (south, north)
    foot = z0 + (0.2 if base else 0)
    for on, make, s in ((walls[0], side[0], s0), (walls[2], side[1], s1)):
        if on == "1":
            f = make(s)
            courses(f, [(r0, foot), (r1, foot), (r1, top(s)), (r0, top(s))], WALL, patch=patch, step=step)
            slab(f, "trim", r0, r1, top(s) - T * 0.5 - 0.2, top(s), 0, 0.085, top=False, ends=False)
    mids = [(s, top(s)) for s, _ in profile if s0 < s < s1]
    for on, make, r in ((walls[3], end[0], r0), (walls[1], end[1], r1)):
        if on == "1":
            courses(make(r), [(s0, foot), (s1, foot), (s1, top(s1)), *reversed(mids), (s0, top(s0))], WALL, patch=patch, step=step)
    x0, x1, y0, y1 = (r0, r1, s0, s1) if A else (s0, s1, r0, r1)
    if base:
        block("trim", x0 - 0.075, x1 + 0.075, y0 - 0.075, y1 + 0.075, z0, z0 + 0.2, bottom=True)
        if z_base is None:
            block("brick", x0 - 0.02, x1 + 0.02, y0 - 0.02, y1 + 0.02, -0.05, z0 + 0.02, top=False)
    if posts:
        w, o = 0.17, 0.1
        steep = profile[1][1] - profile[0][1] > 1.2 * (profile[1][0] - profile[0][0])
        for s, g in ((s0, -1), (s1, 1)):
            for r, h in ((r0, -1), (r1, 1)):
                on = (walls[0 if g < 0 else 2], walls[3 if h < 0 else 1])
                if "1" not in on:
                    continue
                a, b = sorted((r + h * o, r - h * w))
                c, d = sorted((s + g * o, s - g * w))
                q = (a, b, c, d) if A else (c, d, a, b)
                block("trim", *q, z0 - 0.01 if base else z0, height(profile, s + g * o) - T * 0.15, bottom=base, top=steep)
    roof(profile, r0 - rake, r1 + rake, axis, step=step)


# --- joinery ---------------------------------------------------------------


def panes(f, a0, a1, b0, b1, cols, rows, d, bar=0.055):
    w, h = (a1 - a0 - bar * (cols - 1)) / cols, (b1 - b0 - bar * (rows - 1)) / rows
    for i in range(cols):
        for j in range(rows):
            a, b = a0 + i * (w + bar), b0 + j * (h + bar)
            face("glow", [f.p(a, b, d), f.p(a + w, b, d), f.p(a + w, b + h, d), f.p(a, b + h, d)], f.n)


def window(f, a, b, w=1.0, h=1.5, shutters=None, cols=3, rows=2, sill=True):
    """A 6-over-6 sash window centred on `a`, standing at `b`."""
    c, l, r = 0.12, a - w / 2, a + w / 2
    slab(f, "trim", l, r, b, b + h, 0, 0.1, top=not sill, bottom=not sill)
    mid = b + h / 2
    panes(f, l + c, r - c, b + c * 0.8, mid - 0.04, cols, rows, 0.12)
    panes(f, l + c, r - c, mid + 0.04, b + h - c, cols, rows, 0.12)
    if sill:
        slab(f, "trim", l - 0.08, r + 0.08, b - 0.09, b, 0, 0.18)
        slab(f, "trim", l - 0.06, r + 0.06, b + h, b + h + 0.1, 0, 0.15)
    if shutters:
        for x in (l - 0.4, r + 0.04):
            slab(f, shutters, x, x + 0.36, b + 0.02, b + h - 0.02, 0, 0.11, bottom=False)


def door(f, a, b, m, w=1.0, h=2.05, transom=True, lights=0):
    """A panelled door with a transom, and `lights` panes down each side."""
    j = 0.16
    wide = w / 2 + j + (0.42 if lights else 0)
    top = b + h + (0.5 if transom else j)
    slab(f, "trim", a - wide, a + wide, b, top, 0, 0.12, bottom=False)
    slab(f, "trim", a - wide - 0.1, a + wide + 0.1, top, top + 0.16, 0, 0.24)
    slab(f, m, a - w / 2, a + w / 2, b + 0.02, b + h, 0.12, 0.15, bottom=False)
    for s in (-1, 1):
        for lo, hi in ((0.1, 0.42), (0.52, 0.93)):
            c = a + s * w * 0.23
            slab(f, m, c - w * 0.16, c + w * 0.16, b + h * lo, b + h * hi, 0.15, 0.185)
        if lights:
            c = a + s * (w / 2 + 0.29)
            panes(f, c - 0.13, c + 0.13, b + 0.5, b + h, 1, lights, 0.14)
    if transom:
        panes(f, a - wide + j, a + wide - j, b + h + 0.12, top - 0.1, 4 if not lights else 6, 1, 0.14)
    slab(f, "wood", a + w * 0.38, a + w * 0.47, b + h * 0.44, b + h * 0.5, 0.15, 0.22)


def chimney(x, y, z0, z1, w=0.95, d=0.8):
    a, b = w / 2, d / 2
    block("brick", x - a, x + a, y - b, y + b, z0, z1 - 0.3, top=False)
    block("brick", x - a - 0.09, x + a + 0.09, y - b - 0.09, y + b + 0.09, z1 - 0.3, z1, bottom=True)
    block("shingle_b", x - a + 0.03, x + a - 0.03, y - b + 0.03, y + b - 0.03, z1, z1 + 0.08)
    for s in (-1, 1):
        lathe("brick", (x + s * w * 0.22, y, z1 + 0.08), (0, 0, 1), [(0.15, 0), (0.12, 0.3), (0, 0.3)], 6)


def railing(p, q, h=0.9, gap=0.3, m="trim", posts=True):
    p, q = V(p), V(q)
    n = max(2, round((q - p).length / gap))
    up = V((0, 0, h))
    beam(m, p + up, q + up, 0.12, 0.09)
    low = V((0, 0, 0.14))
    beam(m, p + low, q + low, 0.07, 0.07, ends=False)
    for i in range(1, n):
        c = p.lerp(q, i / n)
        lathe(m, c + low, (0, 0, 1), [(0.045, 0), (0.045, h - 0.17)], 4, math.pi / 4)
    if posts:
        for c in (p, q):
            block(m, c.x - 0.08, c.x + 0.08, c.y - 0.08, c.y + 0.08, c.z, c.z + h + 0.14)


def fence(p, q, gap=0.25, h=0.85, ends=(True, True)):
    """Pointed white pickets on two rails."""
    p, q = V(p), V(q)
    u = (q - p).normalized()
    n = u.cross(V((0, 0, 1)))
    f = Frame(p, u, (0, 0, 1), n)
    L = (q - p).length
    for b in (0.2, 0.56):
        slab(f, "trim", 0, L, b, b + 0.09, -0.05, 0.0, back=True, ends=False)
    count = round(L / gap)
    for i in range(1, count):
        a, w = L * i / count, 0.06
        shape = [(a - w, 0.06), (a + w, 0.06), (a + w, h - 0.1), (a, h), (a - w, h - 0.1)]
        for d, o in ((0.045, n), (0.0, -n)):
            face("trim", [f.p(x, y, d) for x, y in shape], o)
        for k, o in ((1, u), (2, u + f.v), (3, f.v - u), (4, -u)):
            (x0, y0), (x1, y1) = shape[k], shape[(k + 1) % 5]
            face("trim", [f.p(x0, y0, 0), f.p(x1, y1, 0), f.p(x1, y1, 0.045), f.p(x0, y0, 0.045)], o)
    for on, c in zip(ends, (p, q)):
        if on:
            lathe("trim", c, (0, 0, 1), [(0.11, 0), (0.11, h + 0.06), (0, h + 0.2)], 4, math.pi / 4)


# --- planting ----------------------------------------------------------------


def tuft(m, at, out, r, sides=5, tall=0.9):
    lathe(m, at, out, [(r * 0.85, -r * 0.35), (r, r * tall * 0.3), (0, r * tall)], sides, rng.random() * 6)


def bush(x, y, r=0.55, heads=9, sides=8, z=0.0, size=0.21):
    """A hydrangea: a dark mound with fat blue-violet heads."""
    tall = r * 1.75
    lathe("leaf", (x, y, z), (0, 0, 1), [(r * 0.78, 0), (r, tall * 0.35), (r * 0.78, tall * 0.72), (0, tall * 0.96)], sides, rng.random())
    for i in range(heads):
        t = (i + 0.4) / heads
        a = i * 2.39996 + x
        e = math.asin(1 - t * 0.92)
        d = V((math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e)))
        at = V((x, y, z + tall * 0.36)) + V((d.x * r * 0.92, d.y * r * 0.92, d.z * tall * 0.54))
        m = "bloom_b" if i % 3 == 1 else "bloom_a"
        q = size * rng.uniform(0.88, 1.15)
        lathe(m, at, d, [(q * 0.9, -q * 0.3), (q * 0.85, q * 0.45), (0, q * 0.85)], 5, i)


def roses(f, spots, r=0.3, flowers=2, d=0.12):
    """Climbing roses: leafy tufts at (a, b) on a wall, each with a few blooms."""
    for a, b in spots:
        q = r * rng.uniform(0.8, 1.2)
        tuft("leaf", f.p(a, b, d), f.n + f.v * 0.3, q, 5, 0.7)
        for _ in range(flowers):
            t, e = math.tau * (_ + rng.random() * 0.6) / flowers, q * rng.uniform(0.35, 0.95)
            at = f.p(a + math.cos(t) * e, b + math.sin(t) * e, d + q * 0.62 - e * 0.3)
            lathe("red", at, f.n + f.v * 0.4, [(0.125, 0), (0, 0.12)], 5, t)


def ladder(f, a0, a1, b0, b1, rungs, bars=3):
    """A white trellis panel held just off the wall."""
    for i in range(bars):
        a = a0 + (a1 - a0) * i / (bars - 1)
        slab(f, "trim", a - 0.03, a + 0.03, b0, b1, 0.06, 0.12)
    for j in range(rungs):
        b = b0 + 0.2 + (b1 - b0 - 0.3) * j / (rungs - 1)
        slab(f, "trim", a0 - 0.08, a1 + 0.08, b - 0.03, b + 0.03, 0.06, 0.14)


# --- the homes ---------------------------------------------------------------


def home_cape():
    y0, y1, x = -1.9, 3.8, 4.4
    prof = gable(y0, y1, 3.15, 1.0)
    shell(-x, x, y0, y1, 0.3, prof, walls="1111")
    f = south(y0)
    for a in (-3.2, -1.65, 1.65, 3.2):
        window(f, a, 1.0, 0.95, 1.45,)
    door(f, 0, 0.32, "red", transom=True, h=1.85, w=0.95)
    block("wood", -0.8, 0.8, y0 - 0.75, y0 - 0.05, 0, 0.28)
    block("brick", -0.5, 0.5, -3.9, y0 - 0.75, -0.02, 0.05)
    for dx in (-2.1, 2.1):
        dy = -1.4
        dp = gable(dx - 0.85, dx + 0.85, 5.1, 0.9, 0.16)
        shell(dy, 1.0, dx - 0.85, dx + 0.85, 3.45, dp, "y", "1011", base=False, rake=0.16, patch=1.2)
        window(south(dy), dx, 3.82, 0.95, 1.15)
    chimney(0, 0.95, 5.2, 7.35, 1.35, 0.95)
    for f, s in ((west(-x), -1), (east(x), 1)):
        for a in (-0.4, 2.3):
            window(f, a, 1.0, 0.95, 1.45)
        window(f, 0.95, 3.75, 0.9, 1.25)
    f = north(y1)
    for a in (-3, 3):
        window(f, a, 1.0, 0.95, 1.45)
    door(f, 0, 0.32, "sage", transom=False)
    for a in (-3.75, -2.45, 2.45, 3.75):
        bush(a, y0 - 0.6, 0.55, 7, 7)
    fy = -3.75
    fence((-4.5, fy, 0), (-0.75, fy, 0))
    fence((0.75, fy, 0), (4.5, fy, 0))
    fence((-4.5, y0 - 0.2, 0), (-4.5, fy, 0), ends=(True, False))
    fence((4.5, fy, 0), (4.5, y0 - 0.2, 0), ends=(False, True))


def home_captain():
    y0, y1, x = -2.45, 3.75, 4.9
    prof = gable(y0, y1, 6.2, 0.78)
    shell(-x, x, y0, y1, 0.5, prof, walls="1111", step=0.5, patch=3.4)
    f = south(y0)
    for a in (-3.85, -1.95, 0, 1.95, 3.85):
        window(f, a, 4.12, 0.98, 1.48, "navy")
        if a:
            window(f, a, 1.15, 0.98, 1.65, "navy")
    door(f, 0, 0.55, "navy", w=1.0, h=1.95, lights=3)
    # portico
    p0 = y0 - 1.35
    block("wood", -1.45, 1.45, p0 - 0.05, y0 - 0.04, 0, 0.5)
    block("brick", -1.0, 1.0, p0 - 0.35, p0 - 0.05, 0, 0.32)
    block("brick", -1.0, 1.0, p0 - 0.65, p0 - 0.35, 0, 0.16)
    for a in (-1.2, 1.2):
        lathe("trim", (a, p0 + 0.2, 0.5), (0, 0, 1), [(0.2, 0), (0.2, 0.12), (0.14, 0.12), (0.12, 2.4), (0.19, 2.46), (0.19, 2.6)], 8)
    block("trim", -1.45, 1.45, p0 - 0.02, y0, 3.08, 3.3, bottom=True)
    pp = gable(-1.45, 1.45, 3.5, 0.32, 0.1)
    face("trim", [(-1.45, p0, 3.3), (1.45, p0, 3.3), (0, p0, 3.8)], (0, -1, 0))
    roof(pp, p0 - 0.1, y0 + 0.05, "y")
    # roof walk
    zr = prof[1][1]
    c, z = prof[1][0], zr + 0.32
    block("wood", -2.35, 2.35, c - 1.05, c + 1.05, z - 0.1, z)
    block("trim", -2.4, 2.4, c - 1.1, c + 1.1, z - 0.24, z - 0.1, bottom=True)
    for a in (-2.2, 0, 2.2):
        for s in (-1, 1):
            block("trim", a - 0.07, a + 0.07, c + s * 0.95 - 0.07, c + s * 0.95 + 0.07, zr - 0.85, z - 0.24, top=False)
    q = [(-2.3, c - 1, z), (2.3, c - 1, z), (2.3, c + 1, z), (-2.3, c + 1, z)]
    railing(q[0], q[1], gap=0.46)
    railing(q[2], q[3], gap=0.46)
    railing(q[1], q[2], gap=0.5, posts=False)
    railing(q[3], q[0], gap=0.5, posts=False)
    for a in (-3.45, 3.45):
        chimney(a, c, zr - 1, zr + 1.75, 1.0, 1.1)
    for f in (west(-x), east(x)):
        for a in (-1.1, 2.4):
            window(f, a, 1.15, 0.98, 1.65)
            window(f, a, 4.12, 0.98, 1.48)
        window(f, c, 6.35, 0.8, 1.05, cols=2, rows=1)
    f = north(y1)
    for a in (-3.4, 0, 3.4):
        window(f, a, 4.12, 0.98, 1.48, cols=2, rows=1)
        window(f, a, 1.15, 0.98, 1.65, cols=2, rows=1)
    for a in (-3.9, -2.3, 2.3, 3.9):
        bush(a, y0 - 0.65, 0.6, 7, 7)


def home_saltbox():
    x0, x1, y0, y1 = -4.9, 1.7, -3.1, 3.7
    ridge, zf, k = -0.9, 5.45, 0.92
    zr = zf + (ridge - y0) * k
    zb = 2.75
    kb = (zr - zb) / (y1 - ridge)
    prof = [(y0 - 0.2, zf - 0.2 * k), (ridge, zr), (y1 + 0.25, zb - 0.25 * kb)]
    shell(x0, x1, y0, y1, 0.3, prof, walls="1111", patch=3.0, step=0.46)
    f = south(y0)
    c = (x0 + x1) / 2
    for a in (c - 2.25, c, c + 2.25):
        window(f, a, 3.45, 0.98, 1.45)
    for a in (c - 2.35, c + 2.35):
        window(f, a, 1.0, 0.98, 1.5)
    door(f, c, 0.32, "sage", h=1.9)
    block("wood", c - 0.75, c + 0.75, y0 - 0.7, y0 - 0.05, 0, 0.28)
    chimney(c, ridge + 0.1, zr - 0.9, zr + 1.35, 1.4, 1.0)
    # roses beside and over the door
    for s in (-1, 1):
        ladder(f, c + s * 1.25 - 0.3, c + s * 1.25 + 0.3, 0.3, 3.0, 5)
    slab(f, "trim", c - 1.7, c + 1.7, 2.98, 3.06, 0.05, 0.42)
    spots = [(c - 1.3 + rng.uniform(-0.2, 0.2), 0.5 + i * 0.4) for i in range(6)]
    spots += [(c + 1.3 + rng.uniform(-0.2, 0.2), 0.5 + i * 0.4) for i in range(6)]
    roses(f, spots, 0.27, 4)
    roses(f, [(c - 1.55 + i * 0.44, 3.12 + rng.uniform(-0.06, 0.12)) for i in range(8)], 0.27, 4, 0.26)
    roses(f, [(c - 1.75, 3.55), (c - 1.2, 3.65), (c - 1.45, 4.1)], 0.25, 4)
    # ell
    e1, a0, a1 = 4.9, -1.5, 2.3
    ep = gable(a0, a1, 2.85, 0.92)
    shell(x1 + 0.1, e1, a0, a1, 0.3, ep, walls="1110", rake=0.14)
    window(south(a0), 2.6, 1.0, 0.95, 1.4)
    window(south(a0), 4.0, 1.0, 0.95, 1.4)
    window(east(e1), 0.4, 1.0, 0.95, 1.4)
    chimney(4.1, 0.4, 3.9, 5.5, 0.75, 0.7)
    f = west(x0)
    for a in (-1.8, 0.9):
        window(f, a, 1.0, 0.98, 1.5)
    window(f, -1.0, 3.45, 0.98, 1.45)
    window(east(x1), -1.0, 4.6, 0.9, 1.3)
    f = north(y1)
    for a in (-3.6, 0.4):
        window(f, a, 0.95, 0.95, 1.2, cols=2, rows=1)
    bush(x0 + 0.55, y0 - 0.6, 0.55, 7, 7)
    bush(x1 - 0.55, y0 - 0.6, 0.6, 7, 7)
    bush(3.3, a0 - 0.6, 0.6, 8, 7)
    bush(4.5, a0 - 0.55, 0.5, 7, 7)


def surfboard(m, foot, head, w=0.56, face_to=(0, -1, 0), stripe="trim"):
    """A leaning board: a pointed outline with a stringer stripe."""
    foot, head = V(foot), V(head)
    v = (head - foot).normalized()
    n = V(face_to)
    n = (n - v * n.dot(v)).normalized()
    f = Frame(foot, v.cross(n), v, n)
    L = (head - foot).length
    half = [(0.22, 0), (0.42, 0.12), (0.5, 0.4), (0.46, 0.68), (0.28, 0.9), (0.0, 1.0)]
    out = [(a * w, b * L) for a, b in half] + [(-a * w, b * L) for a, b in reversed(half[:-1])]
    for d, o in ((0.08, n), (0.0, -n)):
        face(m, [f.p(a, b, d) for a, b in out], o)
    for (a0, b0), (a1, b1) in zip(out, out[1:] + out[:1]):
        o = f.u * (a0 + a1) + f.v * ((b0 + b1) / 2 - L / 2) * 0.2
        face(stripe, [f.p(a0, b0, 0), f.p(a1, b1, 0), f.p(a1, b1, 0.08), f.p(a0, b0, 0.08)], o)
    face(stripe, [f.p(-0.045, 0.02, 0.1), f.p(0.045, 0.02, 0.1), f.p(0.045, L * 0.9, 0.1), f.p(-0.045, L * 0.9, 0.1)], n)


def chair(x, y, z, m):
    """An Adirondack chair looking at the sea."""
    beam(m, (x, y - 0.42, z + 0.4), (x, y + 0.22, z + 0.26), 0.56, 0.06)
    beam(m, (x, y + 0.16, z + 0.24), (x, y + 0.48, z + 1.12), 0.56, 0.06)
    for s in (-1, 1):
        beam(m, (x + s * 0.36, y - 0.46, z + 0.62), (x + s * 0.36, y + 0.4, z + 0.62), 0.15, 0.05)
        beam(m, (x + s * 0.34, y - 0.38, z), (x + s * 0.34, y - 0.38, z + 0.6), 0.09, 0.08, up=(0, 1, 0))


def home_beach():
    x, y0, y1, z = 3.45, -0.9, 3.85, 1.15
    prof = gable(-x, x, 4.05, 0.86, 0.28)
    shell(y0, y1, -x, x, z, prof, "y", "1111", rake=0.3, z_base=0)
    d0 = -3.3
    # deck and the piles under everything
    block("trim", -x - 0.02, x + 0.02, d0, y0 - 0.08, z - 0.3, z - 0.08, bottom=True, top=False)
    block("wood", -x - 0.08, x + 0.08, d0 - 0.06, y0 - 0.08, z - 0.08, z, bottom=True)
    for a in (-3.2, -1.1, 1.1, 3.2):
        for b, top in ((d0 + 0.2, z - 0.3), (y0 + 0.25, z), (y1 - 0.25, z)):
            lathe("wood", (a, b, -0.05), (0, 0, 1), [(0.16, 0), (0.14, top + 0.05)], 6)
    for a in (-3.2, 3.2):
        beam("wood", (a, y0 + 0.3, 0.1), (a, y1 - 0.3, z - 0.1), 0.08, 0.14, ends=False)
    # porch roof
    zp = z + 2.35
    top, low = zp + 0.95, zp + 0.1
    pr = [(d0 - 0.3, low), (y0 + 0.12, top)]
    roof(pr, -x - 0.1, x + 0.1, "x", cap=False)
    for a in (-3.3, -1.15, 1.15, 3.3):
        block("trim", a - 0.1, a + 0.1, d0 + 0.02, d0 + 0.22, z, zp + 0.05)
    slab(south(d0 + 0.05), "trim", -3.4, 3.4, zp - 0.24, zp - 0.03, -0.12, 0.0, back=True)
    # railings and steps
    e = d0 + 0.12
    railing((-3.3, e, z), (-1.15, e, z), 0.85, 0.27, posts=False)
    railing((1.15, e, z), (3.3, e, z), 0.85, 0.27, posts=False)
    railing((-3.3, e, z), (-3.3, y0 - 0.1, z), 0.85, 0.27, posts=False)
    railing((3.3, y0 - 0.1, z), (3.3, e, z), 0.85, 0.27, posts=False)
    n = 4
    for i in range(n):
        s = d0 - 0.06 - 0.27 * i
        h = z - (i + 1) * z / (n + 1)
        block("wood", -0.95, 0.95, s - 0.29, s - 0.01 if i else s, h - 0.09, h, bottom=True)
    end = d0 - 0.06 - 0.27 * n
    for a in (-1.03, 1.03):
        beam("trim", (a, d0 - 0.05, z - 0.15), (a, end, 0.06), 0.08, 0.24)
        beam("trim", (a, d0 + 0.0, z + 0.85), (a, end + 0.05, 0.95), 0.1, 0.09)
        block("trim", a - 0.08, a + 0.08, end - 0.02, end + 0.14, 0, 1.05)
    # front wall
    f = south(y0)
    door(f, 0, z + 0.2, "navy", h=1.8, transom=False)
    for a in (-2.15, 2.15):
        window(f, a, z + 0.6, 1.25, 1.4)
    window(f, 0, 4.85, 1.0, 1.25, "navy")
    for f in (west(-x), east(x)):
        for a in (0.4, 2.6):
            window(f, a, z + 0.65, 0.98, 1.4)
    f = north(y1)
    for a in (-1.9, 1.9):
        window(f, a, z + 0.65, 0.98, 1.4)
    window(f, 0, 4.6, 0.98, 1.3)
    lathe("brick", (-1.7, 2.2, 5.2), (0, 0, 1), [(0.3, 0), (0.3, 1.75), (0.38, 1.75), (0.38, 1.95), (0, 1.95)], 4, math.pi / 4)
    # beach things
    surfboard("red", (2.3, -4.05, 0.0), (2.42, -3.42, 2.45))
    surfboard("navy", (2.98, -4.0, 0.0), (2.98, -3.42, 2.2))
    chair(-2.2, -2.2, z, "red")
    bush(-2.9, -4.0, 0.5, 7, 7)
    bush(-1.9, -3.95, 0.42, 6, 7)


def home_gambrel():
    x0, x1, y0, y1 = -5.0, 1.1, -3.3, 3.5
    c, h = (x0 + x1) / 2, (x1 - x0) / 2
    prof = [(x0 - 0.42, 2.72), (x0 + 0.02, 3.1), (c - 1.75, 6.0), (c, 7.15), (c + 1.75, 6.0), (x1 - 0.02, 3.1), (x1 + 0.42, 2.72)]
    prof = [prof[0], prof[2], prof[3], prof[4], prof[6]]
    shell(y0, y1, x0, x1, 0.3, prof, "y", "1111", rake=0.2)
    f = south(y0)
    for a in (c - 2.0, c + 2.0):
        window(f, a, 1.0, 0.98, 1.5)
    door(f, c, 0.32, "sage", h=1.9)
    # hood over the door
    block("wood", c - 0.85, c + 0.85, y0 - 0.85, y0 - 0.05, 0, 0.28)
    roof(gable(c - 0.95, c + 0.95, 3.12, 0.55, 0.1), y0 - 0.85, y0 + 0.02, "y")
    face("trim", [(c - 0.9, y0 - 0.7, 2.9), (c + 0.9, y0 - 0.7, 2.9), (c, y0 - 0.7, 3.42)], (0, -1, 0))
    for s in (-1, 1):
        beam("trim", (c + s * 0.8, y0 - 0.02, 2.2), (c + s * 0.8, y0 - 0.7, 2.86), 0.1, 0.1)
    for a in (c - 0.95, c + 0.95):
        window(f, a, 3.95, 0.98, 1.4)
    slab(f, "trim", c - 0.36, c + 0.36, 5.85, 6.45, 0, 0.1)
    panes(f, c - 0.27, c + 0.27, 5.94, 6.36, 2, 2, 0.12)
    chimney(c, 1.6, 6.3, 8.5, 1.0, 0.85)
    # garage
    e1, a0, a1 = 4.95, -1.7, 2.7
    gp = gable(a0, a1, 3.0, 0.85)
    shell(x1 + 0.1, e1, a0, a1, 0.12, gp, walls="1110")
    f = south(a0)
    g, w = 3.2, 1.3
    slab(f, "trim", g - w - 0.16, g + w + 0.16, 0.02, 2.42, 0, 0.12, bottom=False)
    for s in (-1, 1):
        l, r = sorted((g + s * 0.03, g + s * w))
        slab(f, "sage", l, r, 0.06, 2.26, 0.12, 0.15, bottom=False)
        slab(f, "trim", l + 0.1, r - 0.1, 1.45, 2.14, 0.15, 0.17)
        panes(f, l + 0.17, r - 0.17, 1.52, 2.07, 3, 2, 0.19)
        k, m = l + 0.14, r - 0.14
        b = 0.16
        for p, q in (((k, b), (m, 1.3)),) if s > 0 else (((m, b), (k, 1.3)),):
            beam("trim", f.p(*p, 0.165), f.p(*q, 0.165), 0.1, 0.05, up=f.n)
        for v in (b, 1.3):
            slab(f, "trim", l + 0.08, r - 0.08, v - 0.05, v + 0.05, 0.15, 0.2)
    block("brick", g - w - 0.1, g + w + 0.1, a0 - 1.7, a0 - 0.1, -0.02, 0.04)
    window(east(e1), 0.5, 1.0, 0.98, 1.4)
    # cupola with a weathervane
    u, v, zc = 3.1, gp[1][0], gp[1][1]
    block("trim", u - 0.42, u + 0.42, v - 0.42, v + 0.42, zc - 0.45, zc + 0.75, top=False)
    for fr, a in ((south(v - 0.42), u), (north(v + 0.42), u), (east(u + 0.42), v), (west(u - 0.42), v)):
        panes(fr, a - 0.24, a + 0.24, zc + 0.2, zc + 0.62, 2, 1, 0.02)
    lathe("roof_a", (u, v, zc + 0.73), (0, 0, 1), [(0, 0), (0.82, 0), (0.78, 0.08), (0, 0.72)], 4, math.pi / 4)
    lathe("navy", (u, v, zc + 1.38), (0, 0, 1), [(0.025, 0), (0.025, 0.62)], 4)
    beam("navy", (u - 0.36, v, zc + 1.82), (u + 0.3, v, zc + 1.82), 0.05, 0.05)
    lathe("navy", (u - 0.46, v, zc + 1.82), (1, 0, 0), [(0, 0), (0.17, 0), (0, 0.3)], 4)
    f = west(x0)
    for a in (-1.6, 1.8):
        window(f, a, 0.85, 0.98, 1.35)
    f = north(y1)
    for a in (c - 1.8, c + 1.8):
        window(f, a, 1.0, 0.98, 1.5)
    window(f, c, 3.95, 0.98, 1.4)
    for a in (x0 + 0.5, x0 + 1.55, x1 - 1.55, x1 - 0.45):
        bush(a, y0 - 0.6, 0.52, 7, 7)


def buoy(at, m, band, r=0.13, s=1.0):
    ax = V((0, 0, -1))
    at = V(at)
    lathe("wood", at, ax, [(0, -0.14 * s), (0.03, -0.14 * s), (0.03, 0.02)], 3)
    lathe(m, at, ax, [(0, 0), (r, 0.12 * s), (r, 0.2 * s)], 6)
    lathe(band, at, ax, [(r, 0.2 * s), (r, 0.34 * s)], 6)
    lathe(m, at, ax, [(r, 0.34 * s), (r * 0.9, 0.46 * s), (0, 0.58 * s)], 6)


def shack():
    x, y0, y1 = 1.55, -1.05, 1.35
    prof = gable(-x, x, 2.35, 1.0, 0.16)
    shell(y0, y1, -x, x, 0.12, prof, "y", "1111", rake=0.14, step=0.46, patch=2.0)
    f = south(y0)
    slab(f, "trim", -0.98, 0.02, 0.16, 2.12, 0, 0.11, bottom=False)
    slab(f, "navy", -0.86, -0.1, 0.18, 2.0, 0.11, 0.15, bottom=False)
    panes(f, -0.72, -0.24, 1.3, 1.8, 2, 2, 0.17)
    window(f, 0.75, 1.0, 0.8, 0.95, cols=2, rows=1)
    window(west(-x), 0.3, 1.0, 0.8, 0.95, cols=2, rows=1, sill=False)
    block("wood", -1.0, 0.05, y0 - 0.5, y0 - 0.09, 0, 0.13)
    for i, (m, b) in enumerate((("red", "trim"), ("navy", "red"), ("trim", "navy"))):
        buoy((x + 0.2, -0.55 + i * 0.6, 1.92 - (i % 2) * 0.22), m, b, 0.15, 1.25)
    for a, b, m, k in ((-0.32, 2.98, "red", "trim"), (0.12, 2.9, "trim", "navy")):
        buoy((a, y0 - 0.2, b), m, k, 0.14, 1.1)
    # lobster pot: a slatted half-round crate
    px, py, w, r = 0.95, -1.7, 0.5, 0.36
    block("wood", px - w, px + w, py - r, py + r, 0.0, 0.08)
    arc = [(math.cos(math.pi * i / 4) * r, 0.1 + math.sin(math.pi * i / 4) * r * 1.35) for i in range(5)]
    for e, o in ((px - w + 0.05, -1), (px + w - 0.05, 1)):
        face("roof_b", [(e, py + a, b) for a, b in arc], (o, 0, 0))
    for (s0, t0), (s1, t1) in zip(arc, arc[1:]):
        face("roof_b", [(px - w + 0.05, py + s0, t0), (px + w - 0.05, py + s0, t0), (px + w - 0.05, py + s1, t1), (px - w + 0.05, py + s1, t1)], (0, s0 + s1, t0 + t1 - 0.2))
        a, b = (s0 + s1) / 2, (t0 + t1) / 2
        beam("wood", (px - w, py + a, b), (px + w, py + a, b), 0.09, 0.05, up=(0, a, b - 0.1))
    lathe("roof_b", (-0.85, 0.7, 2.7), (0, 0, 1), [(0.1, 0), (0.1, 1.05), (0.19, 1.05), (0, 1.22)], 6)


def hydrangea():
    bush(0, 0, 0.44, 17, 9, size=0.17)


def picket():
    fence((-1.422, 0, 0), (1.422, 0, 0), gap=0.2)


# --- Main Street ------------------------------------------------------------


def awning(f, a0, a1, b, m, out=1.15, drop=0.6):
    """Striped canvas, held out over the pavement."""
    n = max(4, round((a1 - a0) / 0.42))
    w = (a1 - a0) / n
    for i in range(n):
        l, r = a0 + i * w, a0 + (i + 1) * w
        c = m if i % 2 == 0 else "trim"
        face(c, [f.p(l, b, 0.05), f.p(r, b, 0.05), f.p(r, b - drop, out), f.p(l, b - drop, out)], f.n + f.v)
        face(c, [f.p(l, b - drop, out), f.p(r, b - drop, out), f.p(r, b - drop - 0.24, out), f.p(l, b - drop - 0.24, out)], f.n)
        face("roof_b", [f.p(l, b - 0.02, 0.05), f.p(r, b - 0.02, 0.05), f.p(r, b - drop - 0.02, out - 0.02), f.p(l, b - drop - 0.02, out - 0.02)], -f.v)


def storefront(f, a0, a1, m, cloth, at):
    """Big shop windows either side of a door at `at`, under a signboard."""
    slab(f, m, a0, a1, 0.05, 3.3, 0, 0.12)
    slab(f, "trim", a0 - 0.08, a1 + 0.08, 3.3, 3.46, 0, 0.26)
    slab(f, "trim", a0 + 0.35, a1 - 0.35, 2.82, 3.2, 0.12, 0.17)
    for l, r in ((a0 + 0.3, at - 0.75), (at + 0.75, a1 - 0.3)):
        if r - l < 0.7:
            continue
        slab(f, "trim", l, r, 0.62, 2.6, 0.12, 0.17)
        panes(f, l + 0.1, r - 0.1, 0.74, 2.48, max(2, round((r - l) / 0.85)), 2, 0.19)
    slab(f, "trim", at - 0.6, at + 0.6, 0.08, 2.6, 0.12, 0.16, bottom=False)
    slab(f, "wood", at - 0.48, at + 0.48, 0.1, 2.15, 0.16, 0.2, bottom=False)
    panes(f, at - 0.33, at + 0.33, 0.95, 2.0, 2, 2, 0.22)
    panes(f, at - 0.48, at + 0.48, 2.24, 2.5, 3, 1, 0.18)
    awning(f, a0 + 0.2, a1 - 0.2, 2.86, cloth)


def brick_shop(w, d, h, shutters, m, cloth, at, cols):
    x, y = w / 2, d / 2
    block("brick", -x, x, -y, y, -0.05, h, top=False)
    block("roof_b", -x + 0.2, x - 0.2, -y + 0.2, y - 0.2, h - 0.5, h - 0.4)
    f = south(-y)
    slab(f, "trim", -x - 0.12, x + 0.12, h - 0.62, h - 0.3, 0, 0.3)
    slab(f, "trim", -x - 0.2, x + 0.2, h - 0.3, h - 0.08, 0, 0.46)
    for o in (north(y - 0.3), east(x - 0.3), west(-x + 0.3)):
        e = x if o.u.x else y
        slab(o, "trim", -e + 0.12, e - 0.12, h - 0.13, h + 0.05, 0, 0.38, back=True)
    slab(f, "trim", -x - 0.06, x + 0.06, h - 0.12, h + 0.06, -0.3, 0.1, back=True)
    storefront(f, -x + 0.2, x - 0.2, m, cloth, at)
    for i in range(cols):
        window(f, -x + w * (i + 0.5) / cols, 4.0, 1.05, 1.6, shutters)
    for o in (east(x), west(-x)):
        for a in (-y / 2, y / 2):
            window(o, a, 4.0, 0.95, 1.5)
    window(north(y), 0, 4.0, 1.0, 1.5)
    chimney(x - 0.9, y - 0.9, h - 0.6, h + 1.3, 0.8, 0.7)


def shop_brick():
    brick_shop(8.4, 6.4, 6.6, "roof_b", "navy", "navy", 0.0, 4)


def shop_corner():
    brick_shop(5.6, 6.2, 7.1, None, "sage", "sage", 1.5, 3)


def shop_shingle():
    x, y0, y1 = 3.1, -3.1, 3.1
    prof = gable(-x, x, 5.3, 1.0, 0.3)
    shell(y0, y1, -x, x, 0.1, prof, "y", "1111", rake=0.2)
    f = south(y0)
    storefront(f, -x + 0.25, x - 0.25, "trim", "red", -1.4)
    for a in (-1.5, 1.5):
        window(f, a, 3.95, 0.98, 1.45, "red")
    slab(f, "trim", -0.5, 0.5, 6.0, 7.0, 0, 0.1)
    panes(f, -0.38, 0.38, 6.12, 6.88, 2, 2, 0.12)
    for o in (east(x), west(-x)):
        for a in (-1.4, 1.4):
            window(o, a, 3.4, 0.95, 1.3)


def pier():
    """A jetty 12 m long, running out along Y."""
    for i in range(24):
        block("wood" if i % 3 else "shingle_c", -1.2, 1.2, -6 + i * 0.5, -5.53 + i * 0.5, 0.5, 0.6, bottom=True)
    for y in (-5.6, -2.8, 0, 2.8, 5.6):
        for s in (-1, 1):
            block("roof_b", s * 1.2 - 0.13, s * 1.2 + 0.13, y - 0.13, y + 0.13, -1.2, 1.15)
            block("trim", s * 1.2 - 0.15, s * 1.2 + 0.15, y - 0.15, y + 0.15, 1.15, 1.25, bottom=True)


def pool():
    """A garden pool, 6 by 3, in a stone terrace, with steps and a ladder."""
    x, y = 3.0, 1.5
    for x0, x1, y0, y1 in ((-x - 1.5, x + 1.1, -y - 1.9, -y), (-x - 1.5, x + 1.1, y, y + 0.9), (-x - 1.5, -x, -y, y), (x, x + 1.1, -y, y)):
        block("stone", x0, x1, y0, y1, -0.3, 0.1)
    for x0, x1, y0, y1 in ((-x - 0.2, x + 0.2, -y - 0.2, -y + 0.06), (-x - 0.2, x + 0.2, y - 0.06, y + 0.2), (-x - 0.2, -x + 0.06, -y, y), (x - 0.06, x + 0.2, -y, y)):
        block("trim", x0, x1, y0, y1, 0.0, 0.17)
    # Water in facets, so that it glitters.
    n, m = 8, 4
    pts = [[V((-x + 2 * x * i / n + (rng.uniform(-0.2, 0.2) if 0 < i < n else 0), -y + 2 * y * j / m + (rng.uniform(-0.15, 0.15) if 0 < j < m else 0), 0.06 + rng.uniform(-0.03, 0.03))) for j in range(m + 1)] for i in range(n + 1)]
    for i in range(n):
        for j in range(m):
            a, b, c, d = pts[i][j], pts[i + 1][j], pts[i + 1][j + 1], pts[i][j + 1]
            face("pool", (a, b, c), (0, 0, 1))
            face("pool", (a, c, d), (0, 0, 1))
    for i in range(2):
        block("trim", -x, -x + 0.35 + 0.35 * (1 - i), -y, y, 0.0, 0.07 + i * 0.05)
    for s in (-0.25, 0.25):
        beam("roof_a", (x + 0.35, s, 0.1), (x + 0.3, s, 0.75), 0.06, 0.06, (1, 0, 0))
        beam("roof_a", (x + 0.3, s, 0.75), (x - 0.12, s, 0.75), 0.06, 0.06)
        beam("roof_a", (x - 0.12, s, 0.75), (x - 0.12, s, 0.05), 0.06, 0.06, (1, 0, 0))


def hedge():
    """Four metres of clipped privet."""
    for i in range(5):
        x = -2 + i * 0.8
        w, h = 0.38 + rng.uniform(-0.03, 0.03), 1.05 + rng.uniform(-0.06, 0.06)
        block("leaf", x, x + 0.8, -w, w, 0, h)


MODELS = (home_cape, home_captain, home_saltbox, home_beach, home_gambrel, shack, shop_brick, shop_corner, shop_shingle, pier, hydrangea, picket, pool, hedge)


def build():
    for make in MODELS:
        rng.seed(make.__name__)
        make()
        centre()
        flush(pivot(make.__name__))


if __name__ == "__main__":
    main(build, "homes")
