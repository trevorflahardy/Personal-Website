"""The small figure of Trev that appears in every world.

Each limb hangs from its own pivot, so the site can pose it. A limb points down
its pivot's -Z at rest. Lengths are in LIMBS and are repeated in rig.ts.
"""

from common import ball, box, cyl, mat, pivot, torus

LIMBS = {"thigh": 0.44, "shin": 0.44, "upper_arm": 0.29, "forearm": 0.27, "torso": 0.52}


def person(at=(0, 0, 0), name="trev", top="#46523f", legs="#2d3340", shoes="#e9e6df", hair="#4a3222", skin="#e2b291", rot=0, short=False):
    skin_m = mat(f"{name}_skin", skin, 0.7)
    top_m = mat(f"{name}_top", top, 0.85)
    leg_m = mat(f"{name}_legs", legs, 0.85)
    shoe_m = mat(f"{name}_shoes", shoes, 0.6)
    hair_m = mat(f"{name}_hair", hair, 0.9)
    eye_m = mat("eye", "#1d1a18", 0.3)
    L = LIMBS

    root = pivot(name, at, rot=(0, 0, rot))
    hips = pivot(f"{name}_hips", (0, 0, L["thigh"] + L["shin"] + 0.08), root)
    ball(0.17, (0, 0, 0.02), leg_m, hips, (1.0, 0.74, 0.7))

    torso = pivot(f"{name}_torso", (0, 0, 0.04), hips)
    ball(0.2, (0, 0, 0.32), top_m, torso, (1.06, 0.7, 1.2))
    ball(0.165, (0, 0, 0.09), top_m, torso, (1.02, 0.76, 0.95))
    cyl(0.06, 0.12, (0, 0, L["torso"] + 0.05), skin_m, parent=torso, sides=16)

    head = pivot(f"{name}_head", (0, 0, L["torso"] + 0.1), torso)
    ball(0.135, (0, 0, 0.13), skin_m, head, (0.92, 0.96, 1.12), 24, 16)
    ball(0.028, (0, -0.128, 0.115), skin_m, head, (0.8, 0.9, 1))
    for s in (-1, 1):
        ball(0.016, (s * 0.048, -0.117, 0.145), eye_m, head, (1, 0.5, 1.25), 10, 8)
        ball(0.03, (s * 0.123, 0.0, 0.125), skin_m, head, (0.5, 0.9, 1.2), 10, 8)
    # Loose curls: a cap with a crown of smaller balls around it.
    ball(0.137, (0, 0.022, 0.172), hair_m, head, (0.98, 0.96, 0.92))
    curls = [(-0.09, -0.07, 0.235, 0.05), (-0.03, -0.1, 0.255, 0.055), (0.04, -0.1, 0.258, 0.055), (0.095, -0.06, 0.232, 0.05),
             (-0.115, 0.02, 0.215, 0.05), (0.115, 0.02, 0.215, 0.05), (-0.05, -0.02, 0.295, 0.06), (0.05, -0.01, 0.295, 0.06),
             (0, 0.07, 0.28, 0.065), (-0.09, 0.09, 0.2, 0.055), (0.09, 0.09, 0.2, 0.055)]
    for x, y, z, r in curls:
        ball(r, (x, y, z), hair_m, head, seg=12, rings=8)

    for side, s in (("l", 1), ("r", -1)):
        arm = pivot(f"{name}_arm_{side}", (s * 0.215, 0, 0.43), torso)
        ball(0.072, (0, 0, 0), top_m, arm, seg=14, rings=10)
        cyl(0.064, L["upper_arm"], (0, 0, -L["upper_arm"] / 2), top_m, r2=0.066, parent=arm, sides=16)
        fore = pivot(f"{name}_forearm_{side}", (0, 0, -L["upper_arm"]), arm)
        ball(0.06, (0, 0, 0), skin_m if short else top_m, fore, seg=14, rings=10)
        cyl(0.043, L["forearm"], (0, 0, -L["forearm"] / 2), skin_m if short else top_m, r2=0.056, parent=fore, sides=16)
        ball(0.055, (0, 0, -L["forearm"] - 0.02), skin_m, fore, (0.85, 1, 1.15), 14, 10)

        leg = pivot(f"{name}_leg_{side}", (s * 0.095, 0, 0), hips)
        cyl(0.075, L["thigh"], (0, 0, -L["thigh"] / 2), leg_m, r2=0.095, parent=leg, sides=16)
        shin = pivot(f"{name}_shin_{side}", (0, 0, -L["thigh"]), leg)
        ball(0.076, (0, 0, 0), leg_m, shin, seg=14, rings=10)
        cyl(0.056, L["shin"], (0, 0, -L["shin"] / 2), leg_m, r2=0.074, parent=shin, sides=16)
        foot = pivot(f"{name}_foot_{side}", (0, 0, -L["shin"]), shin)
        box((0.12, 0.29, 0.1), (0, -0.055, -0.03), shoe_m, 0.045, foot, seg=3)
    return root
