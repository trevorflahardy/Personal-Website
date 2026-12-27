"""The garage: a car with its hood up, the engine on a hoist, and the tools."""

import math

from c63 import car, engine
from common import ball, box, cyl, main, mat, pivot, torus, tube
from person import person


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
    h = pivot("hoist", (1.29, -0.69, 0))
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
    engine(car((-1.35, -0.35, 0.0), -14))
    hoist()
    person((2.1, -1.15, 0), rot=math.radians(-62))


if __name__ == "__main__":
    main(build, "garage")
