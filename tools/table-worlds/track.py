"""Finds people's joints in a stretch of video. See strokes.md.

python3 track.py game.webm pose_landmarker_heavy.task 188 199 out.npy
Needs `pip install mediapipe opencv-python-headless`. Each row of the result is
the frame, then x, y and visibility of 33 joints in the picture, then the same
joints in metres from the middle of the hips.
"""

import sys

import cv2
import mediapipe as mp
import numpy as np
from mediapipe.tasks.python import BaseOptions, vision

FPS = 25


def track(video, model, start, end):
    options = vision.PoseLandmarkerOptions(
        base_options=BaseOptions(model_asset_path=model),
        running_mode=vision.RunningMode.VIDEO,
        min_pose_detection_confidence=0.4,
        min_tracking_confidence=0.4,
        num_poses=3,
    )
    clip = cv2.VideoCapture(video)
    first, last = int(start * FPS), int(end * FPS)
    for _ in range(first):
        clip.grab()
    rows = []
    with vision.PoseLandmarker.create_from_options(options) as finder:
        for frame in range(first, last):
            ok, picture = clip.read()
            if not ok:
                break
            image = mp.Image(image_format=mp.ImageFormat.SRGB, data=cv2.cvtColor(picture, cv2.COLOR_BGR2RGB))
            found = finder.detect_for_video(image, (frame - first) * 1000 // FPS)
            for flat, deep in zip(found.pose_landmarks, found.pose_world_landmarks):
                rows.append([frame, *(v for p in flat for v in (p.x, p.y, p.visibility)), *(v for p in deep for v in (p.x, p.y, p.z))])
    return np.array(rows)


if __name__ == "__main__":
    video, model, start, end, out = sys.argv[1:]
    np.save(out, track(video, model, float(start), float(end)))
