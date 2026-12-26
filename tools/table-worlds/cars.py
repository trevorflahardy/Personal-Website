"""Tiny cars for the town's roads: `python3 cars.py out_dir`.

A rear-engined coupe, a German sports sedan, a wedge supercar and a kei truck,
each true to size but folded from a few flat panels. The nose points along -Y,
which glTF turns into +Z. Wheels hang from pivots so that the site can turn them.
"""

import math

from common import box, cut, cyl, main, mat, mesh, pivot


def along(x, points):
    """Straight lines through (x, value) points."""
    points = sorted(points)
    if x <= points[0][0]:
        return points[0][1]
    for (x0, a), (x1, b) in zip(points, points[1:]):
        if x <= x1:
            return a + (b - a) * (x - x0) / (x1 - x0)
    return points[-1][1]


class Car:
    """Measured from the middle of the car: `f` forward, `s` to its left."""

    def __init__(self, name, paint, wheels, radius, track):
        self.root = pivot(name)
        self.paint = mat(f"{name}_paint", paint, 0.3)
        self.black = mat("car_black", "#202328", 0.6)
        self.glass = mat("car_glass", "#27323c", 0.12)
        self.silver = mat("car_silver", "#c8ccd1", 0.35)
        self.lamp = mat("car_lamp", "#fff4d8", 0.2)
        self.tail = mat("car_tail", "#c8281f", 0.3)
        self.wheels, self.radius, self.track = wheels, radius, track

    @staticmethod
    def at(f, s, z):
        return (s, -f, z)

    def body(self, stations, width, top, bottom, fender=((0, 0),), shoulder=0.62, tuck=0.84, crown=0.02):
        """`fender` lifts the top edge over the wheels, above the hood between them."""
        verts, faces = [], []
        for f in stations:
            w, t, b, up = (along(f, p) for p in (width, top, bottom, fender))
            half = [(w * 0.9, b), (w, b + 0.1), (w, b + (t - b) * shoulder), (w * (tuck + 0.06), t + up), (w * tuck * 0.72, t + crown + up * 0.25)]
            verts += [self.at(f, s, z) for s, z in half + [(-s, z) for s, z in reversed(half)]]
        n = 10
        for i in range(len(stations) - 1):
            faces += [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for j in range(n)]
        faces += [tuple(range(n)), tuple(range(len(verts) - n, len(verts)))]
        o = mesh(verts, faces, self.paint, self.root, 0)
        for f in self.wheels:
            for s in (-1, 1):
                tool = cyl(self.radius + 0.055, 0.5, self.at(f, s * (self.track + 0.08), self.radius), self.black, "x", sides=18)
                tool.parent = self.root
                cut(o, tool)
        # Dark wells, so nobody sees through the arches.
        for f in self.wheels:
            roof = min(self.radius * 1.85, along(f, top) - 0.04)
            box((self.track * 2 - 0.34, self.radius * 2 + 0.06, roof - 0.12), self.at(f, 0, roof / 2 + 0.06), self.black, 0, self.root)
        for i, f in enumerate(self.wheels):
            for s in (-1, 1):
                self.wheel(f"wheel_{i}{'l' if s > 0 else 'r'}", f, s)

    def wheel(self, name, f, s):
        p = pivot(name, self.at(f, s * self.track, self.radius), self.root)
        r = self.radius
        cyl(r, 0.23, (0, 0, 0), self.black, "x", sides=18, bev=0.025, parent=p)
        cyl(r * 0.7, 0.02, (s * 0.112, 0, 0), mat("car_disc", "#4a4f55", 0.5), "x", sides=18, parent=p)
        for i in range(5):
            a = i * math.tau / 5
            box((0.03, 0.065, r * 0.64), (s * 0.125, math.sin(a) * r * 0.34, math.cos(a) * r * 0.34), self.rim, 0, p, (-a, 0, 0))
        cyl(r * 0.16, 0.05, (s * 0.125, 0, 0), self.rim, "x", sides=8, parent=p)

    rim = property(lambda self: self.silver)

    def cabin(self, line, windows, screens, roof=None):
        """`line` is the roof seen from the side as (f, z, half width), rear to
        front. `windows` are side panes as (f, z) corners, and `screens` are
        spans of the line that are glass from side to side."""
        n = len(line)
        verts = [self.at(f, s * w, z) for s in (1, -1) for f, z, w in line]
        faces = [tuple(range(n)), tuple(range(n, 2 * n))]
        faces += [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
        mesh(verts, faces, roof or self.paint, self.root, 0)
        low = min(z for _, z, _ in line)
        high = max(z for _, z, _ in line)
        base = max(w for _, z, w in line if z < low + 0.02)
        lid = min(w for _, z, w in line if z > high - 0.06)

        def side(z):
            return base + (lid - base) * (z - low) / (high - low)

        for pane in windows:
            for s in (-1, 1):
                self.pane([self.at(f, s * (side(z) + 0.012), z) for f, z in pane], self.glass)
        for i, (a, b) in screens:
            (f0, z0, w0), (f1, z1, w1) = line[i], line[i + 1]
            out = math.copysign(1, (f0 + f1))
            slope = math.hypot(f1 - f0, z1 - z0)
            df, dz = abs(z1 - z0) / slope * 0.014 * out, abs(f1 - f0) / slope * 0.014
            pts = []
            for t, sides in ((a, (1, -1)), (b, (-1, 1))):
                w = (w0 + (w1 - w0) * t) * 0.89
                pts += [self.at(f0 + (f1 - f0) * t + df, s * w, z0 + (z1 - z0) * t + dz) for s in sides]
            self.pane(pts, self.glass)

    def pane(self, pts, material):
        """A thin plate that can be seen from both sides."""
        n = len(pts)
        mesh(pts, [tuple(range(n))], material, self.root, 0)
        mesh([(x, y, z - 0.0005) for x, y, z in pts], [tuple(reversed(range(n)))], material, self.root, 0)

    def block(self, size, f, s, z, material, rot=(0, 0, 0), bev=0.0, both=False):
        """`size` is long, wide and high. `rot` is roll, pitch and yaw."""
        for side in (1, -1) if both else (1,):
            box((size[1], size[0], size[2]), self.at(f, s * side, z), material, bev, self.root, (rot[1], rot[0] * side, rot[2] * side), 1)

    def mirrors(self, f, s, z):
        self.block((0.1, 0.2, 0.12), f, s, z, self.paint, bev=0.02, both=True)

    def plate(self, f, z):
        self.block((0.02, 0.42, 0.11), f, 0, z, mat("car_plate", "#f1eee4", 0.6))


def coupe():
    """Rear engine, round eyes, a roof that runs down to the tail, a ducktail."""
    c = Car("coupe", "#39a9dc", (1.24, -1.21), 0.345, 0.8)
    c.body(
        (-2.24, -2.12, -1.75, -1.21, -0.7, 0.3, 0.8, 1.24, 1.6, 1.88, 2.08, 2.2),
        [(-2.24, 0.74), (-2.12, 0.86), (-1.75, 0.95), (-1.21, 0.965), (-0.7, 0.89), (0.3, 0.86), (0.8, 0.88), (1.24, 0.91), (1.6, 0.89), (1.88, 0.82), (2.08, 0.7), (2.2, 0.54)],
        [(-2.24, 0.72), (-2.12, 0.82), (-1.75, 0.87), (-1.21, 0.87), (-0.7, 0.8), (0.3, 0.77), (0.8, 0.77), (1.24, 0.71), (1.6, 0.65), (1.88, 0.59), (2.08, 0.52), (2.2, 0.44)],
        [(-2.24, 0.36), (-2.0, 0.22), (1.9, 0.17), (2.2, 0.22)],
        fender=((-1.75, 0.02), (-1.21, 0.05), (-0.7, 0.02), (0.8, 0.03), (1.24, 0.12), (1.6, 0.15), (1.88, 0.12), (2.08, 0.02), (2.2, 0)),
        shoulder=0.66,
    )
    c.cabin(
        [(-2.0, 0.82, 0.66), (-1.5, 1.04, 0.62), (-0.98, 1.2, 0.59), (-0.5, 1.285, 0.56), (-0.08, 1.3, 0.55), (0.2, 1.26, 0.56), (0.82, 0.79, 0.74)],
        [[(-1.2, 0.93), (0.52, 0.86), (0.16, 1.17), (-0.14, 1.23), (-0.52, 1.215), (-0.92, 1.11)]],
        [(5, (0.06, 0.92)), (1, (0.2, 0.97)), (2, (0.02, 0.62))],
    )
    for s in (-1, 1):
        # Eyes that lie back in the fenders.
        cyl(0.158, 0.1, c.at(1.93, s * 0.625, 0.615), c.black, sides=16, parent=c.root, rot=(math.radians(52), 0, s * 0.14))
        cyl(0.132, 0.13, c.at(1.935, s * 0.625, 0.62), c.lamp, sides=16, parent=c.root, rot=(math.radians(52), 0, s * 0.14))
        cyl(0.055, 0.12, c.at(-2.26, s * 0.14, 0.33), c.silver, "y", sides=10, parent=c.root)
    c.block((0.05, 1.44, 0.07), -2.22, 0, 0.69, c.tail)
    c.block((0.3, 1.36, 0.045), -2.12, 0, 0.9, c.paint, (0, 0.42, 0), 0.012)
    for i in range(3):
        c.block((0.05, 0.86, 0.02), -1.62 - i * 0.1, 0, 1.0 - i * 0.044, c.black, (0, -0.42, 0))
    c.block((0.05, 0.94, 0.1), 2.195, 0, 0.3, c.black)
    c.block((0.05, 0.34, 0.13), 2.12, 0.64, 0.31, c.black, (0, 0, 0.72), both=True)
    c.block((0.05, 1.1, 0.14), -2.225, 0, 0.37, c.black)
    c.block((1.5, 0.04, 0.06), 0.0, 0.885, 0.2, c.black, both=True)
    c.block((0.012, 0.012, 0.5), -0.52, 0.882, 0.56, c.black, both=True)
    c.block((0.15, 0.02, 0.03), -0.36, 0.888, 0.72, c.paint, both=True)
    c.plate(-2.25, 0.54)
    c.mirrors(0.5, 0.93, 0.92)


def sedan():
    """Four doors, a bonnet with two ridges, flared arches and four pipes."""
    c = Car("sedan", "#f3f4f2", (1.44, -1.32), 0.335, 0.79)
    c.body(
        (-2.32, -2.2, -1.75, -1.32, -0.85, 0.9, 1.44, 1.95, 2.25, 2.36),
        [(-2.32, 0.74), (-2.2, 0.84), (-1.75, 0.89), (-1.32, 0.915), (-0.85, 0.88), (0.9, 0.88), (1.44, 0.915), (1.95, 0.87), (2.25, 0.78), (2.36, 0.68)],
        [(-2.32, 0.94), (-2.2, 1.0), (-1.75, 1.01), (-0.85, 0.96), (0.9, 0.93), (1.44, 0.89), (1.95, 0.83), (2.25, 0.76), (2.36, 0.68)],
        [(-2.32, 0.3), (-2.2, 0.21), (2.2, 0.17), (2.36, 0.2)],
        shoulder=0.72, tuck=0.88,
    )
    c.cabin(
        [(-1.72, 0.98, 0.7), (-1.02, 1.37, 0.6), (-0.3, 1.44, 0.6), (0.22, 1.41, 0.6), (1.02, 0.92, 0.77)],
        [[(-0.32, 1.03), (0.66, 1.0), (0.14, 1.34), (-0.32, 1.36)], [(-1.26, 1.06), (-0.4, 1.03), (-0.4, 1.36), (-0.98, 1.31)]],
        [(3, (0.08, 0.93)), (0, (0.18, 0.92))],
    )
    c.block((0.95, 0.12, 0.03), 1.5, 0.26, 0.905, c.paint, (0, 0.1, 0), 0.01, both=True)
    c.block((0.05, 0.6, 0.2), 2.345, 0, 0.62, c.black)
    c.block((0.04, 0.6, 0.03), 2.375, 0, 0.62, c.silver)
    cyl(0.075, 0.04, c.at(2.385, 0, 0.625), c.silver, "y", sides=14, parent=c.root)
    c.block((0.14, 0.34, 0.15), 2.26, 0.53, 0.69, c.black, (0, 0, 0.42), both=True)
    c.block((0.14, 0.3, 0.1), 2.275, 0.53, 0.695, c.lamp, (0, 0, 0.42), both=True)
    c.block((0.05, 0.62, 0.17), 2.36, 0, 0.32, c.black)
    c.block((0.06, 0.3, 0.17), 2.27, 0.56, 0.34, c.black, (0, 0, 0.4), both=True)
    c.block((0.12, 0.42, 0.17), -2.25, 0.62, 0.82, c.tail, (0, 0, -0.3), both=True)
    c.block((0.04, 0.6, 0.16), -2.315, 0, 0.7, c.silver)
    c.block((0.05, 1.1, 0.16), -2.31, 0, 0.32, c.black)
    for s in (-0.62, -0.48, 0.48, 0.62):
        cyl(0.052, 0.12, c.at(-2.34, s, 0.33), c.silver, "y", sides=10, parent=c.root)
    c.block((0.14, 1.2, 0.03), -2.18, 0, 1.03, c.black, (0, 0.12, 0))
    c.plate(-2.34, 0.7)
    c.mirrors(0.76, 0.92, 1.03)
    c.block((0.16, 0.02, 0.03), 0.02, 0.892, 0.84, c.silver, both=True)
    c.block((0.16, 0.02, 0.03), -0.88, 0.892, 0.84, c.silver, both=True)
    c.block((0.012, 0.01, 0.6), -0.36, 0.882, 0.62, c.black, both=True)


def wedge():
    """Mid engine, one line from nose to roof, side scoops and a wing."""
    c = Car("super", "#ff7a1c", (1.35, -1.27), 0.335, 0.83)
    c.body(
        (-2.2, -2.05, -1.7, -1.27, -0.75, -0.2, 0.7, 1.35, 1.8, 2.2),
        [(-2.2, 0.8), (-2.05, 0.9), (-1.7, 0.95), (-1.27, 0.97), (-0.75, 0.93), (-0.2, 0.85), (0.7, 0.89), (1.35, 0.94), (1.8, 0.88), (2.2, 0.66)],
        [(-2.2, 0.76), (-2.05, 0.8), (-1.27, 0.83), (-0.75, 0.78), (-0.2, 0.7), (0.7, 0.66), (1.35, 0.61), (1.8, 0.5), (2.2, 0.34)],
        [(-2.2, 0.32), (-2.05, 0.18), (2.0, 0.13), (2.2, 0.15)],
        fender=((-2.05, 0), (-1.27, 0.03), (-0.2, 0), (0.7, 0.04), (1.35, 0.17), (1.8, 0.1), (2.2, 0)),
        shoulder=0.6,
    )
    c.cabin(
        [(-1.75, 0.8, 0.56), (-0.62, 1.12, 0.52), (-0.18, 1.165, 0.52), (0.12, 1.14, 0.52), (1.12, 0.64, 0.74)],
        [[(-0.5, 0.82), (0.66, 0.78), (0.08, 1.06), (-0.2, 1.09), (-0.46, 1.06)]],
        [(3, (0.08, 0.93))],
    )
    for i in range(4):
        c.block((0.09, 0.8 - i * 0.06, 0.02), -0.86 - i * 0.2, 0, 1.07 - i * 0.057, c.black, (0, -0.28, 0))
    # Slashed eyes, open jaws, scoops ahead of the rear wheels.
    c.block((0.32, 0.17, 0.05), 1.9, 0.62, 0.54, c.black, (0.1, 0.36, 0.5), both=True)
    c.block((0.26, 0.09, 0.055), 1.905, 0.62, 0.55, c.lamp, (0.1, 0.36, 0.5), both=True)
    c.block((0.1, 0.46, 0.15), 2.13, 0.42, 0.24, c.black, (0, 0, 0.42), both=True)
    c.block((0.2, 1.3, 0.03), 2.18, 0, 0.13, c.black)
    c.block((0.42, 0.05, 0.26), -0.66, 0.915, 0.55, c.black, (0, 0, -0.16), both=True)
    c.block((1.5, 0.04, 0.07), 0.03, 0.88, 0.17, c.black, both=True)
    c.block((0.05, 1.3, 0.2), -2.19, 0, 0.6, c.black)
    c.block((0.04, 0.4, 0.05), -2.22, 0.5, 0.64, c.tail, (0.25, 0, 0), both=True)
    c.block((0.05, 1.3, 0.15), -2.17, 0, 0.27, c.black)
    for s in (-0.14, 0.14):
        cyl(0.075, 0.1, c.at(-2.21, s, 0.45), c.silver, "y", sides=6, parent=c.root)
    c.block((0.3, 1.66, 0.035), -2.02, 0, 1.07, c.black, (0, 0.12, 0))
    c.block((0.16, 0.035, 0.28), -1.98, 0.5, 0.93, c.black, both=True)
    c.mirrors(0.6, 0.94, 0.84)


def kei():
    """A cab over its front wheels and a drop-side bed, off to the beach."""
    c = Car("kei", "#f6f4ec", (1.12, -0.82), 0.26, 0.6)
    c.body(
        (-1.68, -1.6, 0.55, 1.12, 1.55, 1.66),
        [(-1.68, 0.66), (-1.6, 0.68), (0.55, 0.7), (1.12, 0.735), (1.55, 0.72), (1.66, 0.64)],
        [(-1.68, 0.56), (0.44, 0.56), (0.55, 0.94), (1.66, 0.94)],
        [(-1.68, 0.36), (1.5, 0.24), (1.66, 0.3)],
        shoulder=0.8, tuck=0.94, crown=0.0,
    )
    c.cabin(
        [(0.5, 0.92, 0.7), (0.52, 1.74, 0.63), (0.62, 1.8, 0.6), (1.16, 1.78, 0.6), (1.28, 1.7, 0.63), (1.62, 0.92, 0.7)],
        [[(0.68, 1.02), (1.44, 1.02), (1.2, 1.62), (0.68, 1.66)]],
        [(4, (0.06, 0.88)), (0, (0.3, 0.9))],
    )
    bed = mat("car_bed", "#dfe5e2", 0.6)
    deck = mat("car_deck", "#8f9a98", 0.8)
    c.block((2.08, 1.42, 0.06), -0.62, 0, 0.63, deck)
    c.block((2.1, 0.05, 0.3), -0.62, 0.71, 0.76, bed, both=True)
    c.block((0.05, 1.47, 0.3), -1.67, 0, 0.76, bed)
    c.block((0.05, 1.47, 0.52), 0.4, 0, 0.88, bed)
    for f in (-1.2, -0.62, -0.04):
        c.block((0.04, 0.03, 0.3), f, 0.74, 0.76, c.paint, both=True)
    for s in (-1, 1):
        cyl(0.1, 0.05, c.at(1.655, s * 0.48, 0.72), c.silver, "y", sides=14, parent=c.root)
        cyl(0.08, 0.07, c.at(1.66, s * 0.48, 0.72), c.lamp, "y", sides=14, parent=c.root)
    c.block((0.04, 0.6, 0.07), 1.655, 0, 0.73, c.black)
    c.block((0.08, 1.32, 0.13), 1.65, 0, 0.42, c.silver, bev=0.02)
    c.block((0.04, 0.12, 0.09), -1.7, 0.56, 0.5, c.tail, both=True)
    c.block((0.04, 0.1, 0.2), 1.5, 0.8, 1.24, c.black, both=True)
    c.plate(1.695, 0.42)
    # Two surfboards, a cool box and a crate of flowers.
    for s, color, stripe in ((0.3, "#ffd166", "#ef6f5e"), (-0.02, "#7fd1c7", "#f6f4ec")):
        pts = [(-1.0, 0), (-0.8, 0.13), (-0.3, 0.22), (0.4, 0.22), (0.85, 0.13), (1.08, 0)]
        ring = pts + [(f, -w) for f, w in reversed(pts[1:-1])]
        n = len(ring)
        verts = [c.at(-0.42 + f, s + w, 0.93 + f * 0.24 + z - s * 0.12) for z in (0, 0.06) for f, w in ring]
        mesh(verts, [tuple(range(n)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], mat(f"board_{color}", color, 0.4), c.root, 0)
        c.block((1.9, 0.05, 0.02), -0.4, s, 1.005 - s * 0.12, mat(f"stripe_{stripe}", stripe, 0.4), (0, -0.236, 0))
    c.block((0.46, 0.34, 0.3), -1.3, -0.44, 0.82, mat("car_cooler", "#4f8fc0", 0.5), bev=0.03)
    c.block((0.47, 0.35, 0.07), -1.3, -0.44, 0.99, c.paint, bev=0.02)
    c.block((0.5, 0.36, 0.2), -0.66, -0.46, 0.77, mat("car_crate", "#b98a56", 0.8))
    for i in range(6):
        cyl(0.11, 0.16, c.at(-0.82 + (i % 3) * 0.16, -0.54 + (i // 3) * 0.17, 0.93), mat(f"bloom_{i % 2}", ("#7580d2", "#a59fe6")[i % 2], 0.8), sides=6, r2=0.05, parent=c.root)


def build():
    coupe()
    sedan()
    wedge()
    kei()


if __name__ == "__main__":
    main(build, "cars")
