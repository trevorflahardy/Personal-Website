"""The gym: a deadlift platform whose plates slide on one by one."""

import math

from common import ball, box, cyl, main, mat, pivot, torus, tube
from person import person

PLATES = (("#c23a32", 0.225, 0.07), ("#2f5f9e", 0.225, 0.055), ("#e0b23a", 0.225, 0.045), ("#3f8a5c", 0.17, 0.04))


def plate(r, depth, material, parent, at=(0, 0, 0), axis="x"):
    alloy = mat("alloy", "#c9ccd0", 0.28, 0.9)
    cyl(r, depth, at, material, axis, sides=44, bev=0.012, parent=parent)
    cyl(r * 0.36, depth + 0.012, at, alloy, axis, sides=28, bev=0.004, parent=parent)
    torus(r * 0.72, 0.008, at, material, axis, parent, 40, 6)


def floor():
    edge = mat("edge", "#c79a6b", 0.55)
    rubber = mat("mat_floor", "#33363b", 0.95)
    wood = mat("platform", "#c08a55", 0.5, coat=0.3)
    line = mat("floor_paint", "#e8e3d8", 0.7)
    wall = mat("gym_wall", "#d9d2c4", 0.85)
    dark = mat("dark", "#1b1c20", 0.55)
    red = mat("plate_0", PLATES[0][0], 0.6)

    box((9.2, 4.7, 0.16), (0, 0, -0.1), edge, 0.05, seg=3)
    box((9.0, 4.5, 0.05), (0, 0, -0.025), rubber, 0.02)
    # Interlocking tile seams.
    for x in range(-3, 5):
        box((0.012, 4.4, 0.004), (x - 0.5, 0, 0.001), dark, 0)
    for y in (-1.1, 0.0, 1.1):
        box((8.9, 0.012, 0.004), (0, y, 0.001), dark, 0)
    box((3.0, 2.1, 0.05), (0, -0.6, 0.025), wood, 0.012)
    for x in (-1.15, 1.15):
        box((0.66, 2.1, 0.02), (x, -0.6, 0.056), rubber, 0.006)

    back = pivot("wall_back", (0, 2.2, 0))
    box((9.0, 0.1, 2.5), (0, 0, 1.25), wall, 0.02, back)
    box((9.0, 0.12, 0.62), (0, -0.01, 0.31), dark, 0.01, back)
    box((9.0, 0.13, 0.05), (0, -0.015, 0.66), red, 0.006, back)
    for x in (-3.05, -1.65):
        box((1.3, 0.03, 1.3), (x, -0.07, 1.45), mat("mirror", "#b9cbd3", 0.08, 0.95), 0.01, back)
    # Clock over the platform.
    cyl(0.27, 0.06, (0.25, -0.07, 1.85), dark, "y", sides=40, bev=0.01, parent=back)
    cyl(0.235, 0.065, (0.25, -0.075, 1.85), line, "y", sides=40, parent=back)
    box((0.018, 0.02, 0.17), (0.25, -0.115, 1.93), dark, 0.003, back)
    box((0.13, 0.02, 0.018), (0.31, -0.115, 1.85), red, 0.003, back)
    for i in range(3):
        cyl(0.05, 0.03, (0.95 + i * 0.2, -0.07, 1.95), dark, "y", sides=14, parent=back)
        torus(0.13, 0.018, (0.95 + i * 0.2, -0.1, 1.8), mat(f"band_{i}", ("#e0b23a", "#3f8a5c", "#2f5f9e")[i], 0.7), "y", back, 26, 8)


def rack():
    steel = mat("rack", "#24272c", 0.45, 0.3)
    alloy = mat("alloy", "#c9ccd0", 0.28, 0.9)
    red = mat("plate_0", PLATES[0][0], 0.6)
    r = pivot("rack", (2.75, 1.1, 0))
    for x in (-0.6, 0.6):
        for y in (-0.5, 0.5):
            box((0.09, 0.09, 2.2), (x, y, 1.1), steel, 0.01, r)
            for i in range(12):
                cyl(0.012, 0.094, (x, y, 0.45 + i * 0.13), alloy, "y", sides=8, parent=r)
        box((0.09, 1.0, 0.09), (x, 0, 0.05), steel, 0.01, r)
        box((0.09, 1.0, 0.09), (x, 0, 2.16), steel, 0.01, r)
        box((0.05, 0.16, 0.05), (x, -0.6, 1.32), red, 0.01, r)
        box((0.05, 0.03, 0.1), (x, -0.67, 1.36), red, 0.008, r)
    box((1.2, 0.09, 0.12), (0, 0.5, 2.16), steel, 0.01, r)
    cyl(0.022, 1.2, (0, -0.5, 2.16), alloy, "x", sides=14, parent=r)
    cyl(0.02, 2.1, (0, -0.62, 1.37), alloy, "x", sides=14, parent=r)
    for s in (-1, 1):
        plate(0.225, 0.05, mat("plate_iron", "#2c2e33", 0.6), r, (s * 0.8, -0.62, 1.37))
    bench = pivot("bench", (0, -0.35, 0), r)
    box((0.3, 1.1, 0.09), (0, 0, 0.44), mat("pad", "#8f2f2a", 0.55), 0.035, bench, seg=3)
    for y in (-0.4, 0.4):
        box((0.07, 0.07, 0.4), (0, y, 0.2), steel, 0.008, bench)
        box((0.42, 0.07, 0.05), (0, y, 0.03), steel, 0.01, bench)


def weights():
    steel = mat("rack", "#24272c", 0.45, 0.3)
    alloy = mat("alloy", "#c9ccd0", 0.28, 0.9)
    dark = mat("plate_iron", "#2c2e33", 0.6)
    d = pivot("dumbbells", (-2.9, 1.55, 0))
    for z in (0.42, 0.8):
        box((2.2, 0.36, 0.05), (0, 0, z), steel, 0.01, d, (0.22, 0, 0))
    for x in (-1.05, 1.05):
        box((0.07, 0.5, 0.06), (x, 0, 0.03), steel, 0.01, d)
        box((0.07, 0.07, 0.9), (x, 0.1, 0.45), steel, 0.01, d)
    for row, z in enumerate((0.5, 0.88)):
        for i in range(7):
            x = -0.87 + i * 0.29
            r = (0.095 if row == 0 else 0.07) - i * 0.003
            cyl(0.017, 0.34, (x, -0.03, z), alloy, "y", sides=10, parent=d)
            for y in (-0.15, 0.09):
                cyl(r, 0.095, (x, y, z), dark, "y", sides=8, bev=0.01, parent=d)
    for i, (x, r, c) in enumerate(((-3.7, 0.15, "#c23a32"), (-3.28, 0.13, "#2f5f9e"), (-2.92, 0.115, "#e0b23a"))):
        k = pivot(f"kettlebell_{i}", (x, -1.25 + i * 0.13, 0))
        ball(r, (0, 0, r * 0.92), mat(f"kettle_{i}", c, 0.5), k)
        tube([(-r * 0.6, 0, r * 1.5), (-r * 0.55, 0, r * 2.3), (r * 0.55, 0, r * 2.3), (r * 0.6, 0, r * 1.5)], 0.024, dark, k, sides=2)
    # Plate tree.
    t = pivot("tree", (-1.15, 1.6, 0))
    box((0.6, 0.6, 0.05), (0, 0, 0.03), steel, 0.01, t)
    box((0.08, 0.08, 1.15), (0, 0, 0.6), steel, 0.01, t)
    for z, r, c in ((0.36, 0.225, "plate_1"), (0.84, 0.19, "plate_2")):
        plate(r, 0.06, mat(c, "#2f5f9e"), t, (0, -0.1, z), "y")
        plate(r, 0.06, mat(c, "#2f5f9e"), t, (0, -0.18, z), "y")
    # Medicine balls and a chalk stand.
    for x, r, c in ((3.95, 0.2, "#c08a55"), (4.05, 0.16, "#3f8a5c")):
        ball(r, (x, -0.4 - (r < 0.2) * 0.5, r), mat(f"ball_{r}", c, 0.8))
    chalk = pivot("chalk", (2.0, -1.25, 0))
    cyl(0.16, 0.04, (0, 0, 0.02), steel, sides=28, parent=chalk)
    cyl(0.025, 0.62, (0, 0, 0.33), steel, sides=12, parent=chalk)
    cyl(0.17, 0.09, (0, 0, 0.67), steel, r2=0.21, sides=28, parent=chalk)
    cyl(0.17, 0.02, (0, 0, 0.71), mat("chalk", "#f5f3ee", 0.95), sides=28, parent=chalk)


def barbell():
    """The bar's pivot is its centre. Each `plate_N` pivot holds a pair, and
    slides in from both ends through its `_l` and `_r` children."""
    alloy = mat("alloy", "#c9ccd0", 0.28, 0.9)
    bar = pivot("bar", (0, -0.75, 0.29))
    cyl(0.017, 1.34, (0, 0, 0), alloy, "x", sides=16, parent=bar)
    for s in (-1, 1):
        cyl(0.028, 0.46, (s * 0.89, 0, 0), alloy, "x", sides=18, bev=0.005, parent=bar)
        cyl(0.045, 0.03, (s * 0.665, 0, 0), alloy, "x", sides=18, bev=0.005, parent=bar)
    x = 0.69
    for i, (color, r, depth) in enumerate(PLATES):
        for s, side in ((-1, "l"), (1, "r")):
            p = pivot(f"plate_{i}_{side}", (s * (x + depth / 2), 0, 0), bar)
            plate(r, depth, mat(f"plate_{i}", color, 0.6), p)
        x += depth + 0.004


def build():
    floor()
    rack()
    weights()
    barbell()
    person((0, -0.62, 0.05), short=True, top="#e9e4da", legs="#23262c", shoes="#c23a32")


if __name__ == "__main__":
    main(build, "gym")
