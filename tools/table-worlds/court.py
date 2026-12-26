"""The court: a full pickleball court under lights, with two players."""

import math

import bpy

from common import ball, box, cyl, main, mat, pivot, tube
from person import person

# A real court is 13.41 x 6.1 m. This one is squeezed so people read at table size.
LENGTH, WIDTH, KITCHEN = 7.6, 3.5, 1.2


def paddle(parent, color, at=(0, 0, -0.33)):
    face = mat(f"paddle_{color}", color, 0.45)
    grip = mat("grip", "#1b1c20", 0.8)
    p = pivot(parent.name + "_paddle", at, parent)
    box((0.2, 0.025, 0.26), (0, 0, -0.24), face, 0.055, p, seg=4)
    box((0.17, 0.03, 0.22), (0, 0, -0.24), mat("paddle_face", "#26282d", 0.7), 0.045, p, seg=4)
    cyl(0.02, 0.15, (0, 0, -0.05), grip, sides=12, bev=0.004, parent=p)
    return p


def pickleball(parent, r=0.075):
    """Bigger than life, with the holes that make it a pickleball."""
    shell = mat("pickleball", "#dcf23c", 0.45, emit=0.12)
    hole = mat("hole", "#5d6b12", 0.9)
    ball(r, (0, 0, 0), shell, parent, seg=28, rings=18)
    n = 26
    for i in range(n):
        z = 1 - 2 * (i + 0.5) / n
        a = i * math.pi * (3 - math.sqrt(5))
        d = math.sqrt(1 - z * z)
        x, y = math.cos(a) * d, math.sin(a) * d
        cyl(r * 0.13, 0.006, (x * r * 0.985, y * r * 0.985, z * r * 0.985), hole, sides=10, parent=parent,
            rot=(0, math.acos(z), math.atan2(y, x)))


def ground():
    edge = mat("edge", "#c79a6b", 0.55)
    out = mat("court_out", "#3d7a5a", 0.85)
    play = mat("court_in", "#2f63a3", 0.8)
    kitchen = mat("court_kitchen", "#4a86c8", 0.8)
    line = mat("court_line", "#f4f1e8", 0.7)
    dark = mat("dark", "#1b1c20", 0.55)
    alloy = mat("alloy", "#c9ccd0", 0.28, 0.9)

    box((9.2, 4.7, 0.16), (0, 0, -0.1), edge, 0.05, seg=3)
    box((9.0, 4.5, 0.05), (0, 0, -0.025), out, 0.02)
    y0 = -0.2
    box((LENGTH, WIDTH, 0.006), (0, y0, 0.002), play, 0)
    box((KITCHEN * 2, WIDTH, 0.006), (0, y0, 0.004), kitchen, 0)
    w = 0.055
    for s in (-1, 1):
        box((LENGTH + w, w, 0.006), (0, y0 + s * WIDTH / 2, 0.007), line, 0)
        box((w, WIDTH, 0.006), (s * LENGTH / 2, y0, 0.007), line, 0)
        box((w, WIDTH, 0.006), (s * KITCHEN, y0, 0.007), line, 0)
        box((LENGTH / 2 - KITCHEN, w, 0.006), (s * (LENGTH / 2 + KITCHEN) / 2, y0, 0.007), line, 0)

    net = pivot("net", (0, y0, 0))
    for s in (-1, 1):
        cyl(0.035, 0.96, (0, s * (WIDTH / 2 + 0.12), 0.48), dark, sides=18, bev=0.008, parent=net)
    span = WIDTH + 0.24
    box((0.03, span, 0.06), (0, 0, 0.88), line, 0.008, net)
    for i in range(41):
        box((0.008, 0.008, 0.72), (0, -span / 2 + i * span / 40, 0.5), dark, 0, net)
    for i in range(9):
        box((0.008, span, 0.008), (0, 0, 0.16 + i * 0.086), dark, 0, net)

    back = pivot("wall_back", (0, 2.15, 0))
    for i in range(7):
        cyl(0.035, 1.5, (-4.35 + i * 1.45, 0, 0.75), dark, sides=14, bev=0.008, parent=back)
    for z in (0.08, 1.46):
        cyl(0.022, 8.7, (0, 0, z), dark, "x", sides=10, parent=back)
    # A windscreen hides the fence mesh and gives the players contrast.
    box((8.62, 0.02, 1.2), (0, -0.02, 0.76), mat("screen", "#23463a", 0.9), 0, back)
    for x in (-3.4, 3.4):
        lamp = pivot(f"floodlight_{'l' if x < 0 else 'r'}", (x, -0.05, 0), back)
        cyl(0.05, 2.7, (0, 0, 1.35), alloy, sides=16, r2=0.035, parent=lamp)
        box((0.9, 0.1, 0.07), (0, 0, 2.7), dark, 0.012, lamp)
        for i in range(3):
            box((0.24, 0.12, 0.2), (-0.3 + i * 0.3, -0.06, 2.62), dark, 0.02, lamp, (0.6, 0, 0))
            box((0.2, 0.02, 0.15), (-0.3 + i * 0.3, -0.13, 2.585), mat("flood", "#fff6df", 0.3, emit=2.5), 0.006, lamp, (0.6, 0, 0))

    seat = pivot("bench", (-2.0, 1.85, 0))
    for y in (-0.12, 0.0, 0.12):
        box((1.4, 0.09, 0.035), (0, y, 0.42), mat("wood", "#a9794c", 0.65), 0.008, seat)
    for x in (-0.55, 0.55):
        box((0.05, 0.32, 0.4), (x, 0, 0.2), dark, 0.008, seat)
    box((0.42, 0.22, 0.26), (0.25, 0, 0.56), mat("bag", "#c8452d", 0.8), 0.05, seat, seg=3)
    cyl(0.045, 0.22, (-0.25, 0, 0.54), mat("bottle", "#7fc4d8", 0.3), sides=18, bev=0.012, parent=seat)
    # A hopper of spare balls.
    hopper = pivot("hopper", (2.2, 1.8, 0))
    for i in range(12):
        a = i * math.tau / 12
        tube([(math.cos(a) * 0.17, math.sin(a) * 0.17, 0.05), (math.cos(a) * 0.23, math.sin(a) * 0.23, 0.5)], 0.007, alloy, hopper, smooth=False, sides=1)
    for i in range(16):
        a = i * 2.4
        d = 0.05 + 0.1 * ((i * 7) % 5) / 5
        ball(0.06, (math.cos(a) * d, math.sin(a) * d, 0.12 + i * 0.021), mat("pickleball", "#dcf23c"), hopper, seg=12, rings=8)


def build():
    ground()
    person((-2.6, -0.45, 0), short=True, top="#c8452d", legs="#23262c", rot=math.radians(90))
    person((2.6, 0.05, 0), "rival", short=True, top="#e9e4da", legs="#3f5f8a", shoes="#e0b23a", hair="#2a2320", skin="#a9714f", rot=math.radians(-90))
    paddle(bpy.data.objects["trev_forearm_r"], "#e0b23a")
    paddle(bpy.data.objects["rival_forearm_r"], "#7fc4d8")
    pickleball(pivot("ball", (-1.2, -0.3, 1.2)))


if __name__ == "__main__":
    main(build, "court")
