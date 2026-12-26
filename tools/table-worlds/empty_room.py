"""Paints the coffee table out of the room pictures, for the view from above.

    pip install opencv-python-headless
    python3 empty_room.py <folder with AptDay.png and AptNight.png> <outdir>

The result is small, because it is only ever seen far out of focus.
"""

import os
import sys

import cv2
import numpy as np

source, out = sys.argv[1:3]
TABLE = [
    [300, 560], [335, 532], [420, 524], [840, 524], [920, 532], [960, 560], [960, 582],
    [890, 602], [890, 706], [375, 706], [375, 602], [300, 582],
]  # fmt: skip
SOFA_BOTTOM = 568

for name in ("Day", "Night"):
    image = cv2.imread(os.path.join(source, f"Apt{name}.png"))
    image = cv2.resize(image, (1280, 720), interpolation=cv2.INTER_AREA).astype(np.float32)
    mask = np.zeros((720, 1280), np.uint8)
    cv2.fillPoly(mask, [np.array(TABLE)], 255)
    filled = image.copy()
    for y in range(720):
        xs = np.where(mask[y])[0]
        if not len(xs):
            continue
        if y < SOFA_BOTTOM:
            # The front of the sofa carries on down.
            filled[y, xs] = image[505:520, xs].mean(0) * (1 - 0.25 * (y - 524) / 44)
            continue
        # The rug runs across from one side to the other.
        left = image[y, max(xs[0] - 24, 0) : xs[0] - 4].mean(0)
        right = image[y, xs[-1] + 4 : xs[-1] + 24].mean(0)
        t = ((xs - xs[0]) / len(xs))[:, None]
        filled[y, xs] = left * (1 - t) + right * t
        if y < 600:
            filled[y, xs] *= 0.55 + 0.45 * (y - SOFA_BOTTOM) / 32
    soft = cv2.GaussianBlur(mask, (0, 0), 3).astype(np.float32)[..., None] / 255
    result = cv2.GaussianBlur(image * (1 - soft) + filled * soft, (0, 0), 1.2)
    path = os.path.join(out, f"room-{name.lower()}.webp")
    cv2.imwrite(path, result.clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 94])
