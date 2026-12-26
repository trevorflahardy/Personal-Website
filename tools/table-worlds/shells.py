"""The outsides of the garage and the gym. The site lifts them off like lids.

    python3 shells.py <outdir> --font <Gabarito.ttf> [--preview]
"""

import sys

import bpy

from common import _finish, box, cyl, main, mat, pivot

FONT = sys.argv[sys.argv.index("--font") + 1] if "--font" in sys.argv else None


def sign(text, at, size, material, parent):
    c = bpy.data.curves.new(text, "FONT")
    c.body = text
    c.size = size
    c.extrude = 0.05
    c.bevel_depth = 0.008
    c.bevel_resolution = 0
    c.resolution_u = 3
    c.align_x = "CENTER"
    c.align_y = "CENTER"
    if FONT:
        c.font = bpy.data.fonts.load(FONT)
    o = bpy.data.objects.new(text, c)
    bpy.context.collection.objects.link(o)
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.convert(target="MESH")
    o = bpy.context.object
    o.rotation_euler = (1.5708, 0, 0)
    o.location = at
    return _finish(o, material, parent, 40)


def body(parent, wall, roof, trim, height):
    """Walls round the plot, a raised edge, and a flat roof set down inside it."""
    w, d = 9.24, 4.76
    box((w, d, height), (0, 0, height / 2), wall, 0.05, parent)
    box((w + 0.24, d + 0.24, 0.16), (0, 0, height + 0.02), trim, 0.03, parent)
    for y in (-d / 2 + 0.06, d / 2 - 0.06):
        box((w + 0.1, 0.16, 0.42), (0, y, height + 0.26), wall, 0.03, parent)
    for x in (-w / 2 + 0.06, w / 2 - 0.06):
        box((0.16, d + 0.1, 0.42), (x, 0, height + 0.26), wall, 0.03, parent)
    box((w - 0.3, d - 0.3, 0.06), (0, 0, height + 0.12), roof, 0, parent)
    return d / 2


def garage():
    root = pivot("garage_shell", (0, 0, 0))
    wall = mat("brick", "#b9553f", 0.85)
    cream = mat("cream", "#f2e6cf", 0.7)
    dark = mat("dark", "#2e3338", 0.6)
    door = mat("door", "#e7eaea", 0.5)
    glow = mat("glow", "#ffd58a", 0.3)
    h = 3.0
    front = -body(root, wall, mat("tar", "#7b8a93", 0.9), cream, h)
    for x in (-2.55, 0.55):
        box((2.75, 0.1, 2.35), (x, front - 0.02, 1.18), cream, 0.03, root)
        for i in range(5):
            box((2.45, 0.1, 0.41), (x, front - 0.06, 0.25 + i * 0.435), glow if i == 3 else door, 0.02, root)
    box((1.0, 0.1, 2.15), (2.95, front - 0.02, 1.08), cream, 0.02, root)
    box((0.82, 0.1, 2.0), (2.95, front - 0.05, 1.02), mat("teal", "#2f7f86", 0.5), 0.02, root)
    box((0.5, 0.1, 0.6), (2.95, front - 0.09, 1.5), glow, 0.01, root)
    box((0.62, 0.1, 0.9), (4.0, front - 0.03, 1.55), glow, 0.02, root)
    box((5.4, 0.16, 0.92), (-1.0, front - 0.06, h + 0.42), dark, 0.04, root)
    sign("Garage", (-1.0, front - 0.17, h + 0.42), 0.82, mat("sign", "#ffe7b0", 0.4), root)
    # Air handler, vent, and a stack of old tyres left on the roof.
    box((1.3, 0.9, 0.7), (2.9, 0.7, h + 0.5), mat("steel", "#cfd6d6", 0.5), 0.05, root)
    cyl(0.3, 0.06, (2.9, 0.7, h + 0.87), dark, parent=root)
    cyl(0.16, 0.8, (-3.4, 1.2, h + 0.5), mat("steel", "#cfd6d6", 0.5), parent=root, bev=0.02)
    for i in range(3):
        cyl(0.34, 0.2, (-2.4 + i * 0.03, 1.1, h + 0.25 + i * 0.2), dark, parent=root, bev=0.05)


def gym():
    root = pivot("gym_shell", (0, 0, 0))
    wall = mat("plaster", "#ece4d2", 0.8)
    red = mat("red", "#d1402f", 0.5)
    dark = mat("dark", "#2e3338", 0.6)
    glow = mat("glow", "#ffd58a", 0.3)
    h = 3.2
    front = -body(root, wall, mat("roof", "#55636d", 0.9), red, h)
    box((9.28, 0.06, 0.34), (0, front, 0.17), dark, 0.01, root)
    for x in (-3.3, -1.75, 1.75, 3.3):
        box((1.42, 0.1, 1.9), (x, front - 0.02, 1.35), dark, 0.02, root)
        box((1.26, 0.1, 1.74), (x, front - 0.05, 1.35), glow, 0.01, root)
    for x in (-0.47, 0.47):
        box((0.88, 0.1, 2.3), (x, front - 0.03, 1.15), dark, 0.02, root)
        box((0.68, 0.1, 1.9), (x, front - 0.06, 1.2), glow, 0.01, root)
    box((2.3, 0.9, 0.12), (0, front - 0.4, 2.55), red, 0.03, root)
    sign("Gym", (0, front - 0.1, h + 0.62), 1.15, red, root)
    # A giant dumbbell on the roof, so nobody can miss it.
    steel = mat("steel", "#cfd6d6", 0.4)
    cyl(0.12, 3.0, (0, 0.8, h + 1.05), steel, "x", parent=root)
    for s in (-1, 1):
        cyl(0.78, 0.34, (s * 1.25, 0.8, h + 1.05), dark, "x", parent=root, bev=0.05)
        cyl(0.55, 0.3, (s * 1.58, 0.8, h + 1.05), red, "x", parent=root, bev=0.05)
        box((0.16, 0.5, 0.5), (s * 0.7, 0.8, h + 0.35), steel, 0.02, root)
    box((1.1, 0.9, 0.6), (3.2, 0.9, h + 0.45), steel, 0.05, root)


def build():
    garage()
    gym()


if __name__ == "__main__":
    main(build, "shells")
