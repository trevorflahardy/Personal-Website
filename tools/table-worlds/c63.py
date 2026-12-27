"""The car in the garage: a small W204 C63 AMG, Edition 507.

Drawn a little shorter and rounder than the real one, with everything that makes
the 507 a 507: the two hood vents, gloss black trim, the graphite stripe, the
black lip on the trunk, red brakes and the grey intake on its V8. The nose points
along +X. The hood and the engine hang from pivots that the site moves.
"""

import math

import bpy

from common import _finish, apply, ball, bevel, box, cut, cyl, mat, mesh, pivot, torus, tube

WHEELS = (1.36, -1.32)
WHEEL_R = 0.345
HINGE = (0.84, 0, 0.985)
NOSE = 2.05


def curve(x, points):
    """A smooth line through (x, value) points, without overshoot."""
    points = sorted(points)
    if x <= points[0][0]:
        return points[0][1]
    if x >= points[-1][0]:
        return points[-1][1]
    i = next(i for i in range(len(points) - 1) if x <= points[i + 1][0])

    def slope(k):
        if k in (0, len(points) - 1):
            return 0 if len(points) < 3 else (points[min(k + 1, len(points) - 1)][1] - points[max(k - 1, 0)][1]) / (points[min(k + 1, len(points) - 1)][0] - points[max(k - 1, 0)][0])
        a = (points[k][1] - points[k - 1][1]) / (points[k][0] - points[k - 1][0])
        b = (points[k + 1][1] - points[k][1]) / (points[k + 1][0] - points[k][0])
        return 0 if a * b <= 0 else 2 * a * b / (a + b)

    (x0, a), (x1, b) = points[i], points[i + 1]
    h = x1 - x0
    t = (x - x0) / h
    return a * (2 * t**3 - 3 * t**2 + 1) + slope(i) * h * (t**3 - 2 * t**2 + t) + b * (3 * t**2 - 2 * t**3) + slope(i + 1) * h * (t**3 - t**2)


def spread(a, b, n):
    return [a + (b - a) * i / (n - 1) for i in range(n)]


# Half width, and the heights of the crown, the shoulder and the floor.
WIDTH = [(-2.24, 0.70), (-2.16, 0.79), (-1.95, 0.865), (-1.32, 0.925), (-0.8, 0.885), (0, 0.88), (0.8, 0.888), (1.36, 0.935), (1.8, 0.89), (2.02, 0.80), (2.15, 0.69), (2.22, 0.58)]
TOP = [(-2.24, 0.93), (-2.12, 1.005), (-1.6, 1.035), (-0.6, 1.01), (0.84, 0.955), (1.4, 0.92), (1.85, 0.85), (2.08, 0.77), (2.22, 0.66)]
FLOOR = [(-2.24, 0.36), (-2.1, 0.25), (-1.7, 0.19), (1.75, 0.17), (2.1, 0.19), (2.22, 0.25)]
SHOULDER = [(-2.24, 0.86), (-1.32, 0.875), (0.84, 0.80), (1.85, 0.735), (2.22, 0.60)]


def section(x):
    w, t, b, s = (curve(x, p) for p in (WIDTH, TOP, FLOOR, SHOULDER))
    edge = t - 0.045
    return [
        (0, b), (w * 0.8, b), (w * 0.93, b + 0.035), (w * 0.985, b + 0.13), (w * 0.972, b + (s - b) * 0.6),
        (w, s - 0.004), (w * 0.975, s + 0.02), (w * 0.95, s + (edge - s) * 0.72), (w * 0.9, edge + 0.01),
        (w * 0.82, t - 0.012), (w * 0.62, t + 0.004), (w * 0.36, t + 0.022), (0, t + 0.028),
    ]


def loft(stations, shape, material, parent, smooth=30):
    verts, faces = [], []
    for x in stations:
        half = shape(x)
        ring = [(y, z) for y, z in half] + [(-y, z) for y, z in half[-2:0:-1]]
        verts += [(x, y, z) for y, z in ring]
    n = len(ring)
    for i in range(len(stations) - 1):
        faces += [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for j in range(n)]
    faces += [tuple(range(n)), tuple(range(len(verts) - n, len(verts)))]
    return mesh(verts, faces, material, parent, smooth)


class Skin:
    """Lays flat shapes onto the body, like lamps and stripes."""

    def __init__(self, body, root):
        self.body, self.root = body, root

    def lay(self, points, side, material, thick=0.012, lift=0.0, steps=5, mirror=True, smooth=40):
        """`points` run around the shape as seen from `side`: front, back, left
        or top. Two halves with the same number of points, along then back."""
        out = []
        for flip in (1, -1) if mirror else (1,):
            half = len(points) // 2
            near, far = points[:half], points[half:][::-1]
            verts, faces = [], []
            for i in range(steps + 1):
                t = i / steps
                for (a0, b0), (a1, b1) in zip(near, far):
                    a, b = a0 + (a1 - a0) * t, b0 + (b1 - b0) * t
                    verts.append({"front": (3, a * flip, b), "back": (-3, a * flip, b), "left": (a, 2 * flip, b), "top": (a, b * flip, 3)}[side])
            for i in range(steps):
                faces += [(i * half + j, i * half + j + 1, (i + 1) * half + j + 1, (i + 1) * half + j) for j in range(half - 1)]
            me = bpy.data.meshes.new("skin")
            me.from_pydata(verts, [], faces)
            o = bpy.data.objects.new("skin", me)
            bpy.context.collection.objects.link(o)
            o.parent = self.root
            bpy.context.view_layer.update()
            if steps > 1 and side != "left":
                sub = o.modifiers.new("fine", "SUBSURF")
                sub.subdivision_type = "SIMPLE"
                sub.levels = 1
            wrap = o.modifiers.new("wrap", "SHRINKWRAP")
            wrap.target = self.body
            wrap.wrap_method = "PROJECT"
            wrap.use_negative_direction = wrap.use_positive_direction = True
            wrap.use_project_x = side in ("front", "back")
            wrap.use_project_y = side == "left"
            wrap.use_project_z = side == "top"
            wrap.offset = lift
            apply(o)
            # Outward, whichever way the points ran.
            want = {"front": (0, 1), "back": (0, -1), "left": (1, flip), "top": (2, 1)}[side]
            if sum(p.normal[want[0]] for p in o.data.polygons) * want[1] < 0:
                o.data.flip_normals()
            solid = o.modifiers.new("thick", "SOLIDIFY")
            solid.thickness = thick * 2
            solid.offset = 0
            apply(o)
            out.append(_finish(o, material, None, smooth))
        return out


def star(r, at, material, parent, axis="x", tube_r=None):
    t = tube_r or r * 0.1
    p = pivot("star", at, parent, {"x": (0, 0, 0), "z": (0, -math.pi / 2, 0)}[axis])
    torus(r, t, (0, 0, 0), material, "x", p, 24, 6)
    for i in range(3):
        a = i * math.tau / 3
        tip = (0, math.sin(a) * r, math.cos(a) * r)
        side = (math.cos(a) * r * 0.13, -math.sin(a) * r * 0.13)
        mesh([(0, side[0], side[1]), (0, -side[0], -side[1]), (t, 0, 0), tip, (-t, 0, 0)],
             [(0, 2, 3), (2, 1, 3), (1, 4, 3), (4, 0, 3)], material, p, 0)
    return p


def wheel(name, at, side, parent):
    rubber = mat("rubber", "#1c1d1f", 0.85)
    black = mat("rim_black", "#1d1f22", 0.42, 0.4)
    bright = mat("alloy", "#c9ccd0", 0.28, 0.9)
    disc = mat("disc", "#8b9097", 0.35, 0.8)
    red = mat("caliper", "#d3231b", 0.4, coat=0.5)
    # The brake stays still behind the wheel.
    still = pivot(name + "_brake", at, parent)
    cyl(0.185, 0.03, (0, side * 0.03, 0), disc, "y", sides=32, parent=still)
    box((0.09, 0.07, 0.2), (0.15 if at[0] < 0 else -0.15, side * 0.045, 0.03), red, 0.02, still, seg=2)
    p = pivot(name, at, parent)
    torus(WHEEL_R - 0.052, 0.056, (0, side * 0.055, 0), rubber, "y", p, 32, 8)
    # An open barrel, so the brake shows between the spokes.
    r0, r1 = 0.246, WHEEL_R - 0.004
    n = 32
    verts, faces = [], []
    for y, r in ((side * 0.1, r0), (side * 0.095, r1 - 0.03), (side * 0.03, r1), (-side * 0.06, r1), (-side * 0.1, r1 - 0.03), (-side * 0.1, r0)):
        verts += [(math.sin(i / n * math.tau) * r, y, math.cos(i / n * math.tau) * r) for i in range(n)]
    for k in range(6):
        faces += [(k * n + i, k * n + (i + 1) % n, ((k + 1) % 6) * n + (i + 1) % n, ((k + 1) % 6) * n + i) for i in range(n)]
    mesh(verts, faces, rubber, p, 40)
    cyl(0.235, 0.01, (0, -side * 0.07, 0), black, "y", sides=32, parent=p)
    torus(0.25, 0.012, (0, side * 0.104, 0), bright, "y", p, 32, 6)
    # Five pairs of spokes, each a V from the hub.
    for i in range(5):
        a = i * math.tau / 5
        for d in (-0.2, 0.2):
            inner, outer = a + d * 0.45, a + d
            x0, z0, x1, z1 = math.sin(inner) * 0.05, math.cos(inner) * 0.05, math.sin(outer) * 0.24, math.cos(outer) * 0.24
            box((0.034, 0.03, math.hypot(x1 - x0, z1 - z0)), ((x0 + x1) / 2, side * 0.094, (z0 + z1) / 2), black, 0, p, (0, math.atan2(x1 - x0, z1 - z0), 0), 1)
    cyl(0.058, 0.045, (0, side * 0.092, 0), black, "y", sides=24, bev=0.008, parent=p)
    cyl(0.03, 0.05, (0, side * 0.094, 0), bright, "y", sides=20, bev=0.006, parent=p)


ROOF = [(-1.62, 1.01), (-1.08, 1.365), (-0.72, 1.452), (-0.25, 1.475), (0.12, 1.458), (0.37, 1.39), (1.02, 0.965)]


def straight(x, points):
    for (x0, a), (x1, b) in zip(points, points[1:]):
        if x <= x1:
            return a + (b - a) * max(0, (x - x0) / (x1 - x0))
    return points[-1][1]


def roof_at(x):
    """The roof line: straight glass at both ends and a soft arch between."""
    return straight(x, ROOF) * 0.35 + curve(x, ROOF) * 0.65


def cabin(inset):
    def shape(x):
        t = max(roof_at(x) - inset, 0.95)
        f = (t - 0.95) / 0.5
        rim = min(0.985, t - 0.004)
        low = 0.795 - inset - 0.03 * max(0, abs(x + 0.3) - 1)
        top = low - 0.2 * f
        return [(0, 0.93), (low, 0.93), (low, rim), (low - 0.1 * f, rim + (t - rim) * 0.5), (top + 0.022, t - 0.06 * f), (top - 0.02, t - 0.02 * f), (top - 0.1, t), (top * 0.45, t + 0.014 * f), (0, t + 0.02 * f)]
    return shape


def prism(outline, y0, y1):
    n = len(outline)
    return ([(x, y, z) for y in (y0, y1) for x, z in outline],
            [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)])


def car(at, turn, paint="#eef0ee", matte=False):
    body_m = mat("paint", paint, 0.62 if matte else 0.26, 0.35 if matte else 0.0, coat=0.0 if matte else 1.0)
    glass = mat("car_glass", "#1a2228", 0.08, coat=1.0)
    gloss = mat("gloss_black", "#121316", 0.16, coat=1.0)
    dark = mat("dark", "#141518", 0.6)
    mesh_m = mat("grille", "#0c0d0f", 0.8)
    trim = mat("trim", "#26282c", 0.5)
    chrome = mat("chrome", "#dfe3e8", 0.14, 1.0)
    lens = mat("lens", "#39424a", 0.12, coat=1.0)
    lamp = mat("headlamp", "#fff6e2", 0.2, emit=0.8)
    tail = mat("taillamp", "#c9181a", 0.22, emit=0.35, coat=1.0)
    clear = mat("tail_clear", "#f2ded9", 0.25, emit=0.2)
    stripe = mat("stripe", "#4a4e54", 0.7)
    seat = mat("seat", "#2b2d31", 0.8)

    root = pivot("car", at, rot=(0, 0, math.radians(turn)))
    stations = spread(-2.24, -1.95, 6) + spread(-1.8, 1.7, 22) + spread(1.8, 2.22, 10)
    body = loft(stations, section, body_m, root)
    whole = body.copy()
    whole.data = body.data.copy()
    bpy.context.collection.objects.link(whole)
    whole.parent = root
    skin = Skin(whole, root)

    for x in WHEELS:
        for s in (-1, 1):
            tool = cyl(WHEEL_R + 0.045, 0.6, (x, s * 0.9, WHEEL_R + 0.005), None, "y", sides=48, parent=root)
            cut(body, tool)
    bay = box((0.95, 1.16, 0.62), (1.455, 0, 0.88), None, 0.05, root)
    cut(body, bay)
    # Holes for the grille and the intakes, and the trunk's shut line.
    _finish(body, None, None, 38)

    for x in WHEELS:
        for s in (-1, 1):
            cut(cyl(WHEEL_R + 0.05, 0.26, (x, s * 0.52, WHEEL_R), dark, "y", sides=24, parent=root), box((1, 0.5, 0.5), (x, s * 0.52, -0.03), None, 0, root))
            # A lip around the arch.
            a0, a1 = math.radians(-14), math.radians(194)
            pts = [(x + math.cos(a) * (WHEEL_R + 0.045), s * (curve(x + math.cos(a) * (WHEEL_R + 0.045), WIDTH) * 0.985), WHEEL_R + 0.005 + math.sin(a) * (WHEEL_R + 0.045)) for a in spread(a0, a1, 15)]
            tube([p for p in pts if p[2] > 0.27], 0.012, body_m, root, smooth=False, sides=1)

    # Engine bay.
    box((1.12, 1.26, 0.03), (1.42, 0, 0.555), dark, 0.01, root)
    for s in (-1, 1):
        box((1.02, 0.03, 0.2), (1.4, s * 0.585, 0.65), trim, 0.008, root)
        cyl(0.07, 0.07, (1.1, s * 0.5, 0.86), chrome, sides=20, bev=0.01, parent=root)
        torus(0.07, 0.012, (1.1, s * 0.5, 0.895), dark, "z", root, 20, 6)
    box((0.03, 1.2, 0.36), (0.88, 0, 0.72), trim, 0.008, root)
    box((0.09, 0.92, 0.05), (1.9, 0, 0.77), trim, 0.015, root)
    box((0.07, 0.9, 0.26), (1.86, 0, 0.67), mat("radiator", "#3a3d42", 0.4, 0.6), 0.01, root)
    box((0.22, 0.28, 0.2), (0.99, 0.4, 0.68), mat("battery", "#2b2f36", 0.6), 0.015, root)
    ball(0.085, (1.66, -0.47, 0.72), trim, root, (1, 1, 0.9))
    cyl(0.035, 0.05, (1.66, -0.47, 0.81), dark, sides=14, bev=0.006, parent=root)

    # Cabin: glass all round, with a painted roof and pillars over it.
    ends = (ROOF[0][0], ROOF[-1][0])
    inside = loft(spread(*ends, 26), cabin(0.014), glass, root, 34)
    shell = loft(spread(*ends, 26), cabin(0), body_m, root, 34)
    front_pane = [(-0.27, 1.005), (0.74, 1.005), (0.64, 1.09), (0.26, 1.345), (0.02, 1.388), (-0.27, 1.398)]
    rear_pane = [(-1.3, 1.03), (-0.355, 1.005), (-0.355, 1.398), (-0.7, 1.388), (-0.95, 1.33), (-1.22, 1.15)]
    for pane in (front_pane, rear_pane):
        for s in (-1, 1):
            cut(shell, mesh(*prism(pane, s * 0.45, s * 1.1), None, root))
            # Dark strip around the glass.
            ring = [(x, s * (0.8 - 0.4 * max(0, z - 0.985) + 0.004), z) for x, z in pane]
            tube(ring, 0.011, gloss, root, smooth=False, sides=1, closed=True)
    for pts in (((0.35, 1.365), (0.98, 0.955), (1.3, 1.1), (0.7, 1.7)), ((-1.06, 1.345), (-1.56, 1.01), (-1.9, 1.2), (-1.3, 1.7))):
        lo = 0.73
        cut(shell, mesh([(x, y * (0.55 if z > 1.25 else lo), z) for y in (-1, 1) for x, z in pts],
                        [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], None, root))
    _finish(shell, None, None, 34)
    # The dark strip between the hood and the glass.
    box((0.1, 1.38, 0.03), (0.93, 0, 0.95), dark, 0, root)
    for s in (-1, 1):
        box((0.17, 0.13, 0.05), (0.965, s * 0.75, 0.946), body_m, 0.012, root)
    for s in (-1, 1):
        box((0.075, 0.02, 0.4), (-0.31, s * 0.715, 1.19), gloss, 0.004, root, (s * 0.39, 0, 0))
        box((0.03, 0.02, 0.27), (-0.98, s * 0.735, 1.14), gloss, 0, root, (s * 0.39, 0, 0))
        # Wipers.
        tube([(1.0, s * 0.1, 0.985), (0.9, s * 0.1 - 0.34, 1.04)], 0.008, dark, root, smooth=False, sides=1)
    # Shark fin.
    mesh([(-0.98, 0, 1.4), (-0.8, 0.02, 1.445), (-0.8, -0.02, 1.445), (-0.96, 0, 1.485)], [(0, 1, 3), (0, 3, 2), (1, 2, 3), (0, 2, 1)], body_m, root, 0)

    # Doors, handles and mirrors.
    for x0, z0, x1, z1 in ((0.78, 0.96, 0.8, 0.34), (-0.31, 1.0, -0.31, 0.3), (-1.42, 0.99, -1.1, 0.71)):
        pts = [(x0 + (x1 - x0) * t - 0.006, z0 + (z1 - z0) * t) for t in spread(0, 1, 25)]
        skin.lay(pts + [(x + 0.012, z) for x, z in reversed(pts)], "left", dark, 0.003, 0.001, steps=1)
    skin.lay([(-0.92, 0.283), (0.0, 0.283), (0.8, 0.283), (0.8, 0.293), (0.0, 0.293), (-0.92, 0.293)], "left", dark, 0.002, steps=1)
    for s in (-1, 1):
        for x in (-0.14, -1.1):
            box((0.2, 0.03, 0.034), (x, s * 0.9, 0.86), body_m, 0.014, root)
            box((0.17, 0.012, 0.01), (x, s * 0.914, 0.86), chrome, 0.004, root)
        # Gloss black mirrors on a small foot.
        box((0.15, 0.23, 0.13), (0.68, s * 0.94, 1.045), gloss, 0.05, root, (0, 0, s * -0.14), 2)
        box((0.08, 0.1, 0.04), (0.66, s * 0.86, 1.0), gloss, 0.012, root)
        box((0.012, 0.19, 0.09), (0.606, s * 0.935, 1.045), chrome, 0.02, root, (0, 0, s * -0.14))
        # The fender's blade, with the engine's name on the real one.
        box((0.17, 0.012, 0.022), (0.93, s * 0.905, 0.765), chrome, 0.005, root)
        # Side skirts.
        box((1.86, 0.05, 0.10), (0.02, s * 0.845, 0.215), body_m, 0.02, root)
        box((1.8, 0.03, 0.03), (0.02, s * 0.845, 0.16), gloss, 0.008, root)

    # The 507's stripe above the skirts. It breaks into slashes before the rear
    # wheel and goes on behind it.
    low, high = 0.315, 0.385
    skin.lay([(-0.4, low), (0.2, low), (0.96, low), (0.96, high), (0.2, high), (-0.37, high)], "left", stripe, 0.003, steps=2)
    for i in range(4):
        x = -0.455 - i * 0.065
        skin.lay([(x, low), (x + 0.028, low), (x + 0.058, high), (x + 0.03, high)], "left", stripe, 0.003, steps=1)
    skin.lay([(-0.92, low), (-0.72, low), (-0.69, high), (-0.89, high)], "left", stripe, 0.003, steps=1)
    skin.lay([(-1.95, 0.35), (-1.735, 0.335), (-1.725, 0.4), (-1.98, 0.4)], "left", stripe, 0.003, steps=2)

    # Nose. The grille leans back, wide at the top.
    grille = [(-0.46, 0.765), (0, 0.79), (0.46, 0.765), (0.39, 0.565), (0, 0.505), (-0.39, 0.565)]
    skin.lay(grille, "front", mesh_m, 0.006, 0.0, 6, False)
    frame = [(-0.46, 0.765), (-0.2, 0.785), (0, 0.79), (0.2, 0.785), (0.46, 0.765), (0.45, 0.66), (0.39, 0.565), (0.2, 0.535), (0, 0.505), (-0.2, 0.535), (-0.39, 0.565), (-0.45, 0.66)]
    hug(skin.body, root, frame, 0.017, gloss, True)
    hug(skin.body, root, [(-0.41, 0.672), (-0.2, 0.657), (0, 0.651), (0.2, 0.657), (0.41, 0.672)], 0.014, chrome, lift=0.01)
    star(0.098, (2.262, 0, 0.655), chrome, root, tube_r=0.011)

    lights = [(0.485, 0.55), (0.62, 0.562), (0.76, 0.585), (0.835, 0.625), (0.855, 0.775), (0.77, 0.785), (0.63, 0.735), (0.51, 0.655)]
    skin.lay(lights, "front", lens, 0.012, 0.004, 6)
    for s in (-1, 1):
        y, z, r = 0.755, 0.69, 0.06
        hit = touch(skin.body, (y * s, z)) + 0.02
        torus(r, 0.01, (hit + 0.018, y * s, z), chrome, "x", root, 20, 6)
        cyl(r * 0.8, 0.05, (hit, y * s, z), lamp, "x", sides=16, bev=0.012, parent=root)
        hug(skin.body, root, [(s * 0.515, 0.578), (s * 0.62, 0.587), (s * 0.75, 0.607), (s * 0.83, 0.64)], 0.012, lamp, lift=0.016)

    # Bumper: a wide mouth, two side intakes with day lights, a black splitter.
    skin.lay([(-0.42, 0.43), (0, 0.44), (0.42, 0.43), (0.49, 0.26), (0, 0.25), (-0.49, 0.26)], "front", mesh_m, 0.006, 0.0, 5, False)
    hug(skin.body, root, [(-0.42, 0.345), (0, 0.35), (0.42, 0.345)], 0.01, trim)
    skin.lay([(0.535, 0.43), (0.68, 0.435), (0.835, 0.45), (0.775, 0.31), (0.70, 0.30), (0.625, 0.30)], "front", mesh_m, 0.006, 0.0, 4)
    for s in (-1, 1):
        hug(skin.body, root, [(s * 0.535, 0.43), (s * 0.68, 0.435), (s * 0.835, 0.45)], 0.02, gloss)
        hug(skin.body, root, [(s * 0.60, 0.432), (s * 0.68, 0.435), (s * 0.77, 0.444)], 0.013, lamp, lift=0.016)
    splitter = [(2.15, -0.56), (2.225, -0.47), (2.245, 0), (2.225, 0.47), (2.15, 0.56), (1.9, 0.5), (1.9, -0.5)]
    n = len(splitter)
    mesh([(x, y, z) for z in (0.2, 0.25) for x, y in splitter],
         [tuple(reversed(range(n))), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], gloss, root, 20)

    # Tail.
    rear = [(0.43, 0.715), (0.58, 0.715), (0.72, 0.745), (0.835, 0.85), (0.83, 0.925), (0.75, 0.93), (0.64, 0.925), (0.545, 0.915)]
    skin.lay(rear, "back", tail, 0.014, 0.004, 6)
    skin.lay([(0.485, 0.80), (0.6, 0.80), (0.735, 0.81), (0.765, 0.85), (0.62, 0.845), (0.505, 0.843)], "back", clear, 0.02, 0.008, 5)
    # Where the trunk lid and the bumper meet.
    hug(skin.body, root, [(y, 0.655 + 0.02 * y * y) for y in spread(-0.66, 0.66, 9)], 0.006, dark, side=-1)
    skin.lay([(-0.34, 0.86), (0, 0.865), (0.34, 0.86), (0.34, 0.835), (0, 0.84), (-0.34, 0.835)], "back", gloss, 0.014, 0.004, 2, False)
    star(0.058, (-2.245, 0, 0.905), chrome, root, tube_r=0.007)
    box((0.02, 0.44, 0.115), (-2.245, 0, 0.745), mat("plate", "#eeeae0", 0.5), 0.008, root)
    text(root, "507", (-2.257, 0, 0.71), 0.1, dark, 0)
    skin.lay([(-0.60, 0.40), (0, 0.42), (0.60, 0.40), (0.70, 0.235), (0, 0.235), (-0.70, 0.235)], "back", gloss, 0.012, 0.004, 4, False)
    for y in (-0.24, -0.08, 0.08, 0.24):
        box((0.12, 0.016, 0.12), (-2.17, y, 0.30), gloss, 0.004, root)
    for s in (-1, 1):
        for y in (0.42, 0.555):
            c = cyl(0.05, 0.16, (-2.235, s * y, 0.31), chrome, "x", sides=20, bev=0.008, parent=root)
            c.scale = (1, 1.12, 0.86)
            cyl(0.04, 0.165, (-2.24, s * y, 0.31), mesh_m, "x", sides=16, parent=root).scale = (1, 1.12, 0.86)
    # The lip on the trunk, higher in the middle than at its ends.
    ys = spread(-0.72, 0.72, 17)
    verts, faces = [], []
    for y in ys:
        k = 1 - (abs(y) / 0.74) ** 3
        x = -2.13 + 0.1 * (y / 0.74) ** 2
        z = 1.0 - 0.03 * (y / 0.74) ** 2
        verts += [(x + 0.1, y, z + 0.012), (x - 0.045, y, z + 0.022 + 0.045 * k), (x - 0.05, y, z + 0.008 + 0.04 * k), (x + 0.02, y, z - 0.01)]
    for i in range(len(ys) - 1):
        faces += [(i * 4 + j, i * 4 + (j + 1) % 4, (i + 1) * 4 + (j + 1) % 4, (i + 1) * 4 + j) for j in range(4)]
    faces += [(0, 1, 2, 3), tuple(range(len(verts) - 4, len(verts)))]
    mesh(verts, faces, gloss, root, 40)

    hood(root, body_m, dark, gloss, trim, chrome)
    for i, (x, s) in enumerate(((WHEELS[0], -1), (WHEELS[0], 1), (WHEELS[1], -1), (WHEELS[1], 1))):
        wheel(f"wheel_{i}", (x, s * 0.785, WHEEL_R), s, root)
    for s in (-1, 1):
        box((0.12, 0.42, 0.5), (-0.4, s * 0.34, 1.02), seat, 0.05, root, (0, -0.2, 0))
    bpy.data.objects.remove(whole)
    return root


def touch(body, at, side=1):
    """How far forward the body is at a point seen from the front."""
    ok, hit, _, _ = body.ray_cast((4 * side, at[0], at[1]), (-side, 0, 0))
    return hit.x if ok else 2.0 * side


def hug(body, root, points, r, material, closed=False, lift=0.0, side=1):
    """A round bar along the front, through (y, z) points."""
    fine = []
    count = len(points) if closed else len(points) - 1
    for i in range(count):
        a, b = points[i], points[(i + 1) % len(points)]
        fine += [(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) for t in (0, 0.5)]
    if not closed:
        fine.append(points[-1])
    return tube([(touch(body, p, side) + lift * side, *p) for p in fine], r, material, root, smooth=False, sides=2, closed=closed)


def text(root, words, at, size, material, side):
    """Raised letters on the left (1), the right (-1) or the back (0)."""
    c = bpy.data.curves.new("text", "FONT")
    c.body = words
    c.size = size
    c.extrude = 0.003
    c.align_x = "CENTER"
    c.resolution_u = 2
    o = bpy.data.objects.new("text", c)
    bpy.context.collection.objects.link(o)
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.convert(target="MESH")
    o = bpy.context.object
    o.rotation_euler = {1: (math.pi / 2, 0, math.pi), -1: (math.pi / 2, 0, 0), 0: (math.pi / 2, 0, -math.pi / 2)}[side]
    o.location = at
    return _finish(o, material, root, 0)


def hood(root, paint, dark, gloss, trim, chrome):
    """Hinged at the windscreen, with the Black Series vents and two ridges."""
    h = pivot("hood", HINGE, root)
    rows, columns = 10, 17

    def half(x):
        return curve(x, [(0.84, 0.745), (1.4, 0.715), (1.85, 0.675), (NOSE, 0.61)])

    def height(x, y):
        v = abs(y) / half(x)
        flat = curve(x, TOP) + 0.03 * (1 - v * v) - 0.005 * v**6
        # Two ridges that run from the pillars to the grille.
        ridge = curve(x, [(0.84, 0.5), (1.5, 0.42), (NOSE, 0.36)])
        return flat + 0.016 * math.exp(-(((abs(y) - ridge) / 0.05) ** 2))

    top, faces = [], []
    xs = spread(0.965, NOSE, rows)
    for x in xs:
        for v in spread(-1, 1, columns):
            y = v * half(x)
            edge = 0.03 * v * v if x > 1.9 else 0
            top.append((x - edge - HINGE[0], y, height(x, y) - HINGE[2] + 0.012))
    under = [(x, y * 0.98, z - 0.03) for x, y, z in top]
    k = rows * columns
    for i in range(rows - 1):
        for j in range(columns - 1):
            a = i * columns + j
            faces += [(a, a + columns, a + columns + 1, a + 1), (k + a, k + a + 1, k + a + columns + 1, k + a + columns)]
    ring = [j for j in range(columns)] + [i * columns + columns - 1 for i in range(1, rows)] + [(rows - 1) * columns + j for j in range(columns - 2, -1, -1)] + [i * columns for i in range(rows - 2, 0, -1)]
    faces += [(a, b, k + b, k + a) for a, b in zip(ring, ring[1:] + ring[:1])]
    mesh(top + under, faces, paint, h, 45)
    # The lining that shows when it is open.
    inner = [i * columns + j for i in range(2, rows - 2) for j in range(3, columns - 3)]
    w = columns - 6
    mesh([(top[a][0], top[a][1], top[a][2] - 0.036) for a in inner], [(i * w + j, i * w + j + 1, (i + 1) * w + j + 1, (i + 1) * w + j) for i in range(rows - 5) for j in range(w - 1)], dark, h, 45)
    for s in (-1, 1):
        # Vents: one flush dark blade that leans in towards the nose.
        quad = [(1.42, 0.30), (1.39, 0.17), (1.67, 0.07), (1.70, 0.19)]
        lay = [(x - HINGE[0], s * y, height(x, y) - HINGE[2] + 0.017) for x, y in quad]
        mesh(lay, [(0, 1, 2, 3)], gloss, h, 0)
    cyl(0.024, 0.012, (NOSE - 0.07 - HINGE[0], 0, height(NOSE - 0.07, 0) - HINGE[2] + 0.014), chrome, sides=16, parent=h, rot=(0, 0.35, 0))
    return h


def engine(parent):
    """The 6.2 litre V8, with the grey intake that marks the 507."""
    iron = mat("iron", "#5b6066", 0.45, 0.7)
    titan = mat("titanium", "#8f949b", 0.42, 0.55)
    alloy = mat("alloy", "#c9ccd0", 0.28, 0.9)
    dark = mat("dark", "#141518", 0.6)
    chrome = mat("chrome", "#dfe3e8", 0.14, 1.0)
    brass = mat("brass", "#c99a45", 0.35, 0.8)
    copper = mat("header", "#a9764f", 0.4, 0.8)
    e = pivot("engine", (1.3, 0, 0.62), parent)
    box((0.68, 0.3, 0.26), (0, 0, -0.04), iron, 0.03, e)
    box((0.58, 0.28, 0.12), (0, 0, -0.2), dark, 0.03, e)
    lean = math.radians(45)
    for s in (-1, 1):
        # A bank of four, leaning out.
        b = pivot(f"bank_{s}", (s * -0.02, 0, 0), e, (-s * lean, 0, 0))
        box((0.68, 0.18, 0.2), (0, 0, 0.17), iron, 0.02, b)
        box((0.7, 0.2, 0.09), (0, 0, 0.3), dark, 0.03, b, seg=3)
        for i in range(4):
            x = -0.255 + i * 0.17
            cyl(0.02, 0.03, (x, 0, 0.35), brass, sides=10, parent=b)
            # Headers sweep down and back.
            tube([(x, s * 0.26, 0.1), (x - 0.01, s * 0.35, 0.05), (x * 0.7 - 0.06, s * 0.34, -0.08), (x * 0.35 - 0.12, s * 0.27, -0.2)], 0.024, copper, e, sides=2)
    # Intake: a ribbed middle between two long arms that meet at the front.
    box((0.5, 0.3, 0.1), (-0.06, 0, 0.26), dark, 0.03, e, seg=3)
    for i in range(6):
        torus(0.1, 0.012, (-0.24 + i * 0.07, 0, 0.27), dark, "x", e, 20, 6)
    for s in (-1, 1):
        verts, faces = [], []
        line = [(-0.36, 0.21, 0.29), (-0.05, 0.19, 0.33), (0.2, 0.13, 0.335), (0.36, 0.05, 0.31)]
        for x, y, z in line:
            verts += [(x, s * (y - 0.055), z), (x, s * (y + 0.055), z), (x, s * (y + 0.062), z - 0.07), (x, s * (y - 0.062), z - 0.07)]
        for i in range(3):
            faces += [(i * 4 + j, i * 4 + (j + 1) % 4, (i + 1) * 4 + (j + 1) % 4, (i + 1) * 4 + j) for j in range(4)]
        faces += [(0, 1, 2, 3), (12, 13, 14, 15)]
        bevel(mesh(verts, faces, titan, e, 0), 0.012, 2)
        cyl(0.045, 0.12, (-0.4, s * 0.2, 0.27), dark, "x", sides=18, bev=0.008, parent=e)
    box((0.12, 0.3, 0.06), (0.34, 0, 0.285), titan, 0.025, e, seg=3)
    star(0.042, (0.345, 0, 0.322), chrome, e, "z", 0.005)
    cyl(0.05, 0.12, (0.2, -0.24, -0.14), mat("filter", "#e8b430", 0.5), "y", sides=20, bev=0.01, parent=e)
    # Pulleys and belt on the nose.
    for y, z, r, name in ((0, -0.08, 0.105, "crank"), (-0.15, 0.1, 0.06, None), (0.16, 0.12, 0.07, None)):
        p = pivot("pulley_" + (name or str(int(z * 100))), (0.38, y, z), e)
        cyl(r, 0.045, (0, 0, 0), alloy, "x", sides=28, bev=0.008, parent=p)
        for i in range(3):
            a = i * math.tau / 3
            cyl(r * 0.22, 0.05, (0, math.sin(a) * r * 0.56, math.cos(a) * r * 0.56), dark, "x", sides=10, parent=p)
    tube([(0.39, 0.09, -0.15), (0.39, -0.09, -0.15), (0.39, -0.22, 0.1), (0.39, -0.14, 0.18), (0.39, 0.16, 0.2), (0.39, 0.235, 0.1)], 0.011, dark, e, sides=1, closed=True)
    # Lifting eyes and chain, up to the hook at the pivot of the hoist.
    for s in (-1, 1):
        torus(0.026, 0.008, (s * 0.28, 0, 0.36), alloy, "y", e, 14, 6)
        tube([(s * 0.28, 0, 0.38), (0, 0, 0.72)], 0.009, alloy, e, smooth=False, sides=1)
    torus(0.04, 0.012, (0, 0, 0.75), brass, "y", e, 16, 6)
    return e
