"""The garage: a coupe with its hood up, the engine on a hoist, and the tools."""

import math

from common import _finish, ball, box, cut, cyl, main, mat, mesh, pivot, torus, tube
from person import person

WHEELS = (1.32, -1.3)
WHEEL_R = 0.33


def curve_linear(x, points):
    points = sorted(points)
    for (x0, a), (x1, b) in zip(points, points[1:]):
        if x <= x1:
            return a + (b - a) * max(0, (x - x0) / (x1 - x0))
    return points[-1][1]


def curve(x, points):
    """Smooth interpolation through (x, value) points."""
    points = sorted(points)
    if x <= points[0][0]:
        return points[0][1]
    for (x0, a), (x1, b) in zip(points, points[1:]):
        if x <= x1:
            t = (x - x0) / (x1 - x0)
            t = t * t * (3 - 2 * t)
            return a + (b - a) * t
    return points[-1][1]


HALF_WIDTH = [(-2.16, 0.70), (-1.95, 0.80), (-1.3, 0.875), (0, 0.86), (1.3, 0.865), (1.9, 0.78), (2.16, 0.64)]
TOP = [(-2.16, 0.86), (-1.9, 0.92), (-1.2, 0.93), (0.0, 0.885), (0.8, 0.86), (1.5, 0.78), (2.0, 0.69), (2.16, 0.62)]
BOTTOM = [(-2.16, 0.36), (-1.9, 0.24), (-1.5, 0.19), (1.5, 0.18), (1.95, 0.2), (2.16, 0.27)]


def body_section(x):
    w, t, b = curve(x, HALF_WIDTH), curve(x, TOP), curve(x, BOTTOM)
    h = t - b
    half = [
        (0, b), (w * 0.86, b), (w * 0.95, b + 0.05), (w * 0.985, b + h * 0.3), (w, b + h * 0.55),
        (w * 0.99, b + h * 0.68), (w * 0.965, b + h * 0.72), (w * 0.94, t - 0.05), (w * 0.86, t - 0.008), (w * 0.5, t + 0.018), (0, t + 0.028),
    ]
    return half


def loft(stations, section, material, parent, smooth=32, cap=True):
    verts, faces = [], []
    ring = None
    for x in stations:
        half = section(x)
        full = [(y, z) for y, z in half] + [(-y, z) for y, z in half[-2:0:-1]]
        ring = len(full)
        verts += [(x, y, z) for y, z in full]
    for i in range(len(stations) - 1):
        for j in range(ring):
            a, b = i * ring + j, i * ring + (j + 1) % ring
            faces.append((a, b, b + ring, a + ring))
    if cap:
        faces.append(tuple(range(ring)))
        faces.append(tuple(range((len(stations) - 1) * ring, len(stations) * ring)))
    return mesh(verts, faces, material, parent, smooth)


def spread(a, b, n):
    return [a + (b - a) * i / (n - 1) for i in range(n)]


def wheel(name, at, side, parent):
    rubber = mat("rubber", "#1c1d1f", 0.85)
    alloy = mat("alloy", "#c9ccd0", 0.28, 0.9)
    dark = mat("dark", "#141518", 0.6)
    p = pivot(name, at, parent)
    torus(WHEEL_R - 0.075, 0.078, (0, 0, 0), rubber, "y", p, 40, 12)
    cyl(WHEEL_R - 0.03, 0.17, (0, 0, 0), rubber, "y", sides=40, bev=0.02, parent=p)
    cyl(0.225, 0.02, (0, side * 0.083, 0), dark, "y", sides=32, parent=p)
    torus(0.222, 0.016, (0, side * 0.092, 0), alloy, "y", p, 36, 8)
    for i in range(5):
        a = i * math.tau / 5
        for d in (-0.17, 0.17):
            box((0.03, 0.022, 0.2), (math.sin(a + d * 0.55) * 0.122, side * 0.097, math.cos(a + d * 0.55) * 0.122), alloy, 0.006, p, (0, a + d * 0.35, 0), 1)
    cyl(0.045, 0.035, (0, side * 0.1, 0), alloy, "y", sides=20, bev=0.008, parent=p)


def car():
    paint = mat("paint", "#c8452d", 0.32, 0.0, coat=1.0)
    glass = mat("car_glass", "#1a2228", 0.08, 0.0, coat=1.0)
    dark = mat("dark", "#141518", 0.6)
    trim = mat("trim", "#26282c", 0.5)
    chrome = mat("alloy", "#c9ccd0", 0.28, 0.9)
    lamp = mat("headlamp", "#fff3d6", 0.2, emit=0.6)
    tail = mat("taillamp", "#d42a1e", 0.25, emit=0.5)
    amber = mat("amber", "#f0932b", 0.3)
    seat = mat("seat", "#6d4a33", 0.8)

    root = pivot("car", (-1.35, -0.35, 0.0), rot=(0, 0, math.radians(-14)))
    body = loft(spread(-2.16, 2.16, 46), body_section, paint, root)
    for x in WHEELS:
        for s in (-1, 1):
            tool = cyl(0.395, 0.5, (x, s * 0.82, WHEEL_R), None, "y", sides=40)
            tool.location = (x, s * 0.82, WHEEL_R)
            tool.parent = root
            cut(body, tool)
    bay = box((1.16, 1.24, 0.62), (1.32, 0, 0.8), None, 0.06, root)
    cut(body, bay)
    _finish(body, None, None, 32)

    for x in WHEELS:
        for s in (-1, 1):
            cyl(0.4, 0.3, (x, s * 0.58, WHEEL_R), dark, "y", sides=32, parent=root)
    box((1.2, 1.26, 0.03), (1.32, 0, 0.505), dark, 0.01, root)
    for s in (-1, 1):
        box((1.16, 0.03, 0.3), (1.32, s * 0.615, 0.62), trim, 0.008, root)
        cyl(0.075, 0.09, (0.98, s * 0.5, 0.74), chrome, sides=20, bev=0.01, parent=root)
    box((0.03, 1.2, 0.3), (0.75, 0, 0.64), trim, 0.008, root)
    # Radiator and battery stay behind when the engine lifts out.
    box((0.07, 0.86, 0.26), (1.83, 0, 0.6), mat("radiator", "#3a3d42", 0.4, 0.6), 0.01, root)
    box((0.2, 0.26, 0.2), (0.93, 0.42, 0.64), mat("battery", "#2b5f8c", 0.6), 0.015, root)

    # Cabin: glass all round, with a painted roof and pillars over it.
    roof_top = [(-1.42, 0.93), (-0.78, 1.25), (-0.35, 1.305), (0.05, 1.27), (0.72, 0.885)]

    def cabin(inset):
        def section(x):
            t = max(curve_linear(x, roof_top) - inset, 0.86)
            f = (t - 0.86) / 0.44
            low = curve(x, HALF_WIDTH) * 0.9 - inset
            top = low - 0.2 * f
            return [(0, 0.84), (low, 0.84), (low, 0.885), (top + 0.015, t - 0.05 * f - 0.002), (top - 0.05, t - 0.004), (top * 0.5, t + 0.012 * f), (0, t + 0.016 * f)]
        return section

    loft(spread(-1.42, 0.72, 40), cabin(0.012), glass, root, 30)
    shell = loft(spread(-1.42, 0.72, 40), cabin(0), paint, root, 30)
    # Open the side windows, windscreen and back glass out of the painted shell.
    for s in (-1, 1):
        win = mesh(
            [(x, y, z) for y in (s * 0.45, s * 1.1) for x, z in ((-0.93, 0.93), (0.44, 0.93), (0.0, 1.2), (-0.6, 1.215))],
            [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], None, root)
        cut(shell, win)
    for pts in (((0.08, 1.215), (0.62, 0.9), (0.9, 1.0), (0.3, 1.5)), ((-0.84, 1.18), (-1.32, 0.94), (-1.6, 1.0), (-1.0, 1.5))):
        win = mesh([(x, y * (0.52 if z > 1.1 else 0.66), z) for y in (-1, 1) for x, z in pts],
                   [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], None, root)
        cut(shell, win)
    _finish(shell, None, None, 30)
    for s in (-1, 1):
        box((0.045, 0.03, 0.3), (-0.2, s * 0.688, 1.05), trim, 0.006, root, (s * 0.42, 0, 0))

    # Doors, handles, mirrors and side trim.
    for s in (-1, 1):
        for x in (0.5, -0.62):
            box((0.009, 0.012, 0.52), (x, s * 0.852, 0.6), dark, 0, root, (s * 0.02, 0, 0))
        box((1.12, 0.012, 0.009), (-0.06, s * 0.853, 0.34), dark, 0, root)
        box((2.0, 0.018, 0.035), (0.0, s * 0.866, 0.52), trim, 0.006, root)
        box((0.14, 0.022, 0.03), (-0.44, s * 0.846, 0.76), trim, 0.008, root)
        box((0.13, 0.15, 0.09), (0.45, s * 0.86, 0.95), paint, 0.03, root)
        box((0.06, 0.1, 0.06), (0.41, s * 0.865, 0.95), chrome, 0.01, root)
        box((0.02, 0.2, 0.075), (2.125, s * 0.4, 0.575), lamp, 0.02, root, (0, -0.1, s * -0.2))
        cyl(0.062, 0.05, (2.135, s * 0.4, 0.4), lamp, "x", sides=20, bev=0.01, parent=root)
        box((0.05, 0.1, 0.055), (2.05, s * 0.605, 0.57), amber, 0.015, root, (0, 0, s * -0.55))
        box((0.03, 0.34, 0.1), (-2.145, s * 0.42, 0.74), tail, 0.02, root, (0, 0.06, s * 0.12))
        cyl(0.032, 0.14, (-2.16, s * 0.46, 0.29), chrome, "x", sides=16, parent=root)
    box((0.03, 0.5, 0.075), (2.15, 0, 0.555), dark, 0.012, root)
    box((0.035, 0.74, 0.11), (2.14, 0, 0.36), dark, 0.02, root)
    box((0.09, 1.3, 0.05), (2.125, 0, 0.475), trim, 0.02, root)
    box((0.08, 1.34, 0.06), (-2.14, 0, 0.55), trim, 0.02, root)
    box((0.015, 0.36, 0.11), (-2.17, 0, 0.64), mat("plate", "#eeeae0", 0.5), 0.008, root)
    # Ducktail spoiler.
    box((0.2, 1.36, 0.035), (-1.98, 0, 0.965), paint, 0.014, root, (0, 0.16, 0))

    # The hood hinges at the windscreen and lifts toward the viewer's right.
    hood = pivot("hood", (0.74, 0, 0.872), root)

    def panel(x, z):
        return [(x - 0.74, y, curve(x, TOP) - 0.872 + z + 0.028 * (1 - (y / 0.8) ** 2)) for y in spread(-0.655, 0.655, 9)]

    xs = spread(0.74, 1.93, 12)
    verts = [v for x in xs for v in panel(x, 0.012)] + [v for x in xs for v in panel(x, -0.016)]
    n, k = 9, 12 * 9
    faces = []
    for i in range(11):
        for j in range(8):
            a = i * n + j
            faces += [(a, a + 1, a + n + 1, a + n), (k + a, k + a + n, k + a + n + 1, k + a + 1)]
    for i in range(11):
        for j in (0, 8):
            a = i * n + j
            faces.append((a, a + n, k + a + n, k + a))
    for j in range(8):
        for i in (0, 11):
            a = i * n + j
            faces.append((a, k + a, k + a + 1, a + 1))
    mesh(verts, faces, paint, hood, 40)
    for s in (-1, 1):
        for i in range(4):
            box((0.03, 0.2, 0.01), (0.36 + i * 0.07, s * 0.3, 0.018 - i * 0.004), dark, 0.003, hood)

    for i, (x, s) in enumerate(((WHEELS[0], -1), (WHEELS[0], 1), (WHEELS[1], -1), (WHEELS[1], 1))):
        wheel(f"wheel_{i}", (x, s * 0.76, WHEEL_R), s, root)

    # Seats and steering wheel, seen faintly through the glass.
    for s in (-1, 1):
        box((0.12, 0.42, 0.5), (-0.45, s * 0.34, 0.98), seat, 0.05, root, (0, -0.2, 0))
    return root


def engine(parent):
    """An inline four, small enough to lift through the hood opening."""
    iron = mat("iron", "#5b6066", 0.45, 0.7)
    cover = mat("cam_cover", "#b7392a", 0.45)
    alloy = mat("alloy", "#c9ccd0", 0.28, 0.9)
    dark = mat("dark", "#141518", 0.6)
    brass = mat("brass", "#c99a45", 0.35, 0.8)
    copper = mat("header", "#a9764f", 0.4, 0.8)
    e = pivot("engine", (1.3, 0, 0.62), parent)
    box((0.74, 0.34, 0.3), (0, 0, 0), iron, 0.025, e)
    box((0.62, 0.26, 0.12), (0, 0, -0.19), dark, 0.03, e)
    box((0.72, 0.36, 0.12), (0, 0, 0.2), alloy, 0.02, e)
    box((0.7, 0.3, 0.09), (0, 0, 0.3), cover, 0.035, e, seg=3)
    for i in range(6):
        box((0.6, 0.012, 0.014), (0, -0.1 + i * 0.04, 0.348), cover, 0.004, e, seg=1)
    for i in range(4):
        x = -0.255 + i * 0.17
        cyl(0.022, 0.05, (x, 0, 0.36), dark, sides=12, parent=e)
        tube([(x, 0, 0.38), (x + 0.02, 0.1, 0.42), (x * 0.6, 0.2, 0.36), (x * 0.4 - 0.05, 0.22, 0.24)], 0.011, dark, e, sides=1)
        # Exhaust headers face the viewer, intake runners the back.
        tube([(x, -0.17, 0.19), (x, -0.27, 0.17), (x * 0.7 - 0.06, -0.3, 0.02), (x * 0.35 - 0.12, -0.27, -0.17)], 0.026, copper, e, sides=2)
        tube([(x, 0.17, 0.2), (x, 0.28, 0.24), (x, 0.32, 0.16)], 0.03, alloy, e, sides=2)
        for z in (-0.07, 0.07):
            cyl(0.02, 0.02, (x + 0.085, -0.175, z), brass, "y", sides=10, parent=e)
    cyl(0.055, 0.66, (0, 0.33, 0.14), alloy, "x", sides=20, bev=0.02, parent=e)
    cyl(0.026, 0.05, (0.2, -0.05, 0.37), brass, sides=16, bev=0.006, parent=e)
    cyl(0.055, 0.12, (-0.16, -0.21, -0.1), mat("filter", "#e8b430", 0.5), "y", sides=20, bev=0.01, parent=e)
    # Pulleys and belt on the nose.
    for y, z, r, name in ((0, -0.08, 0.105, "crank"), (-0.13, 0.1, 0.06, None), (0.14, 0.12, 0.07, None)):
        p = pivot("pulley_" + (name or str(int(z * 100))), (0.4, y, z), e)
        cyl(r, 0.045, (0, 0, 0), alloy, "x", sides=28, bev=0.008, parent=p)
        for i in range(3):
            a = i * math.tau / 3
            cyl(r * 0.22, 0.05, (0, math.sin(a) * r * 0.56, math.cos(a) * r * 0.56), dark, "x", sides=10, parent=p)
    tube([(0.41, 0.09, -0.15), (0.41, -0.09, -0.15), (0.41, -0.2, 0.1), (0.41, -0.12, 0.18), (0.41, 0.15, 0.2), (0.41, 0.215, 0.1)], 0.011, dark, e, sides=1, closed=True)
    # Lifting eyes and chain, up to the hook at the pivot of the hoist.
    for s in (-1, 1):
        torus(0.026, 0.008, (s * 0.3, 0, 0.36), alloy, "y", e, 14, 6)
        tube([(s * 0.3, 0, 0.38), (0, 0, 0.72)], 0.009, alloy, e, smooth=False, sides=1)
    torus(0.04, 0.012, (0, 0, 0.75), brass, "y", e, 16, 6)
    return e


def room():
    slab = mat("slab", "#8d8f90", 0.8)
    edge = mat("edge", "#c79a6b", 0.55)
    wall = mat("wall", "#41505a", 0.85)
    panel_m = mat("pegboard", "#d7b489", 0.8)
    red = mat("chest", "#b8382b", 0.4, coat=0.5)
    alloy = mat("alloy", "#c9ccd0", 0.28, 0.9)
    dark = mat("dark", "#141518", 0.6)
    wood = mat("wood", "#a9794c", 0.65)
    yellow = mat("yellow", "#e9b12c", 0.5)
    rubber = mat("rubber", "#1c1d1f", 0.85)
    stripe = mat("floor_line", "#e4c04b", 0.7)

    box((9.2, 4.7, 0.16), (0, 0, -0.1), edge, 0.05, seg=3)
    box((9.0, 4.5, 0.05), (0, 0, -0.025), slab, 0.02)
    for x in (-4.1, 1.35):
        box((0.06, 2.9, 0.006), (x, -0.45, 0.002), stripe, 0)
    box((5.51, 0.06, 0.006), (-1.375, 1.0, 0.002), stripe, 0)

    back = pivot("wall_back", (0, 2.2, 0))
    box((9.0, 0.1, 2.5), (0, 0, 1.25), wall, 0.02, back)
    box((9.0, 0.13, 0.3), (0, -0.005, 0.15), mat("skirting", "#2c373f", 0.8), 0.01, back)
    box((3.3, 0.04, 1.05), (1.9, -0.075, 1.62), panel_m, 0.01, back)
    # Tools on the pegboard, largest to smallest.
    for i in range(7):
        h = 0.62 - i * 0.055
        x = 0.5 + i * 0.13
        box((0.032, 0.02, h), (x, -0.105, 1.98 - h / 2), alloy, 0.006, back, seg=1)
        torus(0.034, 0.012, (x, -0.105, 1.98), alloy, "y", back, 14, 6)
        torus(0.03, 0.012, (x, -0.105, 1.98 - h), alloy, "y", back, 14, 6)
    for i in range(4):
        x = 1.62 + i * 0.16
        cyl(0.03, 0.17, (x, -0.11, 1.96), (yellow, red)[i % 2], sides=12, bev=0.008, parent=back)
        cyl(0.01, 0.3, (x, -0.11, 1.73), alloy, sides=8, parent=back)
    box((0.05, 0.03, 0.46), (2.42, -0.11, 1.7), wood, 0.012, back)
    box((0.25, 0.06, 0.09), (2.42, -0.12, 1.96), dark, 0.015, back)
    torus(0.17, 0.02, (2.85, -0.11, 1.78), dark, "y", back, 28, 8)
    torus(0.17, 0.02, (2.88, -0.14, 1.74), dark, "y", back, 28, 8)
    box((0.42, 0.05, 0.12), (1.0, -0.11, 1.2), dark, 0.02, back)
    # A window that glows at night, and a sign.
    box((1.7, 0.06, 0.85), (-2.5, -0.04, 1.62), mat("frame", "#efe9dc", 0.6), 0.02, back)
    for i in range(2):
        for j in range(2):
            box((0.75, 0.02, 0.35), (-2.9 + i * 0.8, -0.075, 1.43 + j * 0.39), mat("window", "#a9cfe0", 0.2, emit=0.35), 0.005, back)

    lampp = pivot("wall_lamp", (0, 0, 0), back)
    for x in (-1.2, 2.0):
        tube([(x, 0, 2.38), (x, -0.5, 2.42), (x, -1.0, 2.3)], 0.018, dark, lampp, sides=2)
        cyl(0.24, 0.16, (x, -1.02, 2.2), mat("shade", "#2f6b5e", 0.4, coat=0.6), r2=0.07, sides=28, parent=lampp)
        ball(0.075, (x, -1.02, 2.14), mat("bulb", "#ffe2a8", 0.3, emit=3.0), lampp, seg=14, rings=10)

    bench = pivot("bench", (1.9, 1.75, 0))
    box((3.2, 0.66, 0.08), (0, 0, 0.86), wood, 0.015, bench)
    for x in (-1.5, 1.5):
        for y in (-0.26, 0.26):
            box((0.09, 0.09, 0.82), (x, y, 0.41), wood, 0.01, bench)
    box((3.0, 0.5, 0.05), (0, 0, 0.28), wood, 0.01, bench)
    box((0.2, 0.16, 0.14), (-1.15, -0.2, 0.97), mat("vise", "#2b5f8c", 0.45), 0.02, bench)
    cyl(0.015, 0.3, (-1.15, -0.34, 0.98), alloy, "x", sides=8, parent=bench)
    for i, c in enumerate(("#d9c9a3", "#b8382b", "#3f7a68")):
        cyl(0.08, 0.2, (0.5 + i * 0.22, 0.12, 1.0), mat(f"can_{i}", c, 0.5), sides=20, bev=0.008, parent=bench)
    box((0.5, 0.26, 0.2), (1.2, 0, 1.0), red, 0.02, bench)
    tube([(1.05, 0, 1.1), (1.1, 0, 1.18), (1.3, 0, 1.18), (1.35, 0, 1.1)], 0.012, alloy, bench, sides=1)
    box((0.6, 0.4, 0.26), (-0.8, 0, 0.44), mat("carton", "#c49a68", 0.9), 0.01, bench)
    for x in (0.2, 0.62):
        torus(0.15, 0.055, (x, -0.02, 0.36), rubber, "z", bench, 24, 10)

    chest = pivot("chest", (3.95, 1.0, 0))
    box((0.72, 0.6, 0.86), (0, 0, 0.56), red, 0.025, chest)
    for i, h in enumerate((0.24, 0.16, 0.12, 0.12, 0.1)):
        z = (0.27, 0.49, 0.65, 0.79, 0.92)[i]
        box((0.64, 0.02, h - 0.02), (0, -0.305, z), red, 0.008, chest)
        box((0.5, 0.03, 0.018), (0, -0.325, z + h * 0.22), alloy, 0.006, chest)
    for x in (-0.28, 0.28):
        for y in (-0.22, 0.22):
            cyl(0.06, 0.05, (x, y, 0.06), rubber, "x", sides=16, parent=chest)

    tires = pivot("tires", (-4.0, 1.55, 0))
    for i in range(3):
        torus(0.25, 0.085, (0.02 * (-1) ** i, 0.015 * i, 0.09 + i * 0.165), rubber, "z", tires, 32, 12)
        torus(0.17, 0.02, (0.02 * (-1) ** i, 0.015 * i, 0.09 + i * 0.165), alloy, "z", tires, 24, 6)
    drum = pivot("drum", (-3.3, 1.75, 0))
    cyl(0.27, 0.84, (0, 0, 0.42), mat("drum", "#2f6b8c", 0.5), sides=32, bev=0.015, parent=drum)
    for z in (0.28, 0.56):
        torus(0.272, 0.012, (0, 0, z), mat("drum", "#2f6b8c"), "z", drum, 32, 6)

    # Low toolbox and tray in front.
    tray = pivot("tray", (2.7, -1.6, 0))
    box((0.5, 0.26, 0.2), (0, 0, 0.12), mat("toolbox", "#3a6f60", 0.45), 0.025, tray, (0, 0, 0.3))
    tube([(-0.14, -0.04, 0.22), (-0.1, -0.03, 0.31), (0.1, 0.03, 0.31), (0.14, 0.04, 0.22)], 0.012, alloy, tray, sides=1)
    box((0.34, 0.03, 0.02), (0.55, -0.1, 0.02), alloy, 0.006, tray, (0, 0, -0.5))


def hoist():
    """An engine crane. The boom tips at its top joint as the engine rises."""
    yellow = mat("yellow", "#e9b12c", 0.5)
    dark = mat("dark", "#141518", 0.6)
    alloy = mat("alloy", "#c9ccd0", 0.28, 0.9)
    h = pivot("hoist", (1.17, -0.66, 0))
    for y in (-0.42, 0.42):
        box((1.5, 0.09, 0.09), (-0.5, y, 0.13), yellow, 0.012, h)
        for x in (-1.18, 0.2):
            cyl(0.06, 0.05, (x, y, 0.06), dark, "y", sides=16, parent=h)
    box((0.1, 0.92, 0.09), (0.2, 0, 0.13), yellow, 0.012, h)
    box((0.12, 0.12, 1.62), (0.2, 0, 0.93), yellow, 0.014, h)
    boom = pivot("boom", (0.2, 0, 1.74), h)
    box((1.55, 0.1, 0.1), (-0.72, 0, 0), yellow, 0.014, boom)
    cyl(0.05, 0.16, (0, 0, 0), dark, "y", sides=18, parent=boom)
    cyl(0.035, 0.1, (-1.46, 0, -0.07), alloy, sides=12, parent=boom)
    cyl(0.04, 0.8, (-0.12, 0, 1.18), dark, sides=16, parent=h, rot=(0, -0.42, 0))


def build():
    room()
    c = car()
    engine(c)
    hoist()
    person((2.1, -1.15, 0), rot=math.radians(-62))


if __name__ == "__main__":
    main(build, "garage")
