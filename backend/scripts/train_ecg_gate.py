"""
Train and evaluate the binary "ECG vs. Non-ECG" gate classifier (ECGGateNet).

Uses real WFDB recordings from data/sample_ecg/, real ECG images from
data/sample_images/, and diverse procedurally rendered positive & negative
distributions (including portraits/selfies, natural scenes, UI/text pages,
non-ECG charts, gradients, and noise) so the gate robustly filters out
unrelated uploads before the 15-class EfficientNet-B0 classifier runs.

Usage:
    python backend/scripts/train_ecg_gate.py
"""

import io
import json
import random
import sys
from pathlib import Path
from typing import List, Tuple

import cv2
import numpy as np
import torch
import torch.nn as nn
from PIL import Image, ImageDraw
from sklearn.metrics import accuracy_score, f1_score, precision_score, recall_score, roc_auc_score
from torch.utils.data import DataLoader, TensorDataset
import wfdb

BACKEND_DIR = Path(__file__).resolve().parents[1]
REPO_ROOT = BACKEND_DIR.parent
sys.path.insert(0, str(BACKEND_DIR))

from app.ml.ecg_gate import (  # noqa: E402
    DEFAULT_GATE_THRESHOLD,
    ECGGateNet,
    FEATURE_DIM,
    GATE_IMAGE_SIZE,
    extract_ecg_gate_features,
    preprocess_gate_image,
)


def set_seed(seed: int = 42):
    random.seed(seed)
    np.random.seed(seed)
    torch.manual_seed(seed)


def _load_real_wfdb_leads() -> List[np.ndarray]:
    sample_dir = REPO_ROOT / "data" / "sample_ecg"
    leads: List[np.ndarray] = []
    for hea_path in sorted(sample_dir.glob("*.hea")):
        rec_name = str(hea_path.with_suffix(""))
        record = wfdb.rdrecord(rec_name)
        sig = record.p_signal.astype(np.float32)  # (N, C)
        for ch in range(sig.shape[1]):
            s = sig[:, ch]
            if np.std(s) > 1e-4:
                leads.append(s)
    return leads


def _synth_ecg_1d(rng: np.random.Generator, length: int = 1000, fs: float = 100.0) -> np.ndarray:
    bpm = rng.uniform(48.0, 145.0)
    rr = 60.0 / bpm
    t = np.arange(length, dtype=np.float32) / fs
    y = np.zeros_like(t)

    # Slight baseline wander + EMG micro-noise
    y += rng.uniform(0.0, 0.06) * np.sin(2 * np.pi * rng.uniform(0.15, 0.45) * t + rng.uniform(0, 6.28))

    p_amp = rng.uniform(0.05, 0.16) * (0.0 if rng.random() < 0.12 else 1.0)
    q_amp = rng.uniform(-0.22, -0.04)
    r_amp = rng.uniform(0.65, 1.35) * (-1.0 if rng.random() < 0.15 else 1.0)
    s_amp = rng.uniform(-0.35, -0.06)
    t_amp = rng.uniform(-0.18, 0.35)
    qrs_w = rng.uniform(0.011, 0.024)

    beat_t = rng.uniform(0.05, 0.35)
    while beat_t < t[-1] + 0.3:
        jitter = rng.uniform(-0.08, 0.08) * rr if rng.random() < 0.25 else 0.0
        bt = beat_t + jitter
        if p_amp != 0:
            y += p_amp * np.exp(-((t - (bt - 0.16)) ** 2) / (2 * 0.028 ** 2))
        y += q_amp * np.exp(-((t - (bt - 0.028)) ** 2) / (2 * (qrs_w * 0.8) ** 2))
        y += r_amp * np.exp(-((t - bt) ** 2) / (2 * qrs_w ** 2))
        y += s_amp * np.exp(-((t - (bt + 0.032)) ** 2) / (2 * (qrs_w * 0.9) ** 2))
        y += t_amp * np.exp(-((t - (bt + 0.24)) ** 2) / (2 * 0.052 ** 2))
        beat_t += rr
    y += rng.normal(0.0, rng.uniform(0.004, 0.02), size=length).astype(np.float32)
    return y


def _apply_camera_augmentations(img: Image.Image, rng: np.random.Generator, allow_photo_artifacts: bool = True) -> Image.Image:
    arr = np.asarray(img.convert("RGB"), dtype=np.float32)
    h, w = arr.shape[:2]

    # Mild affine rotation/perspective (phone photo of ECG printout)
    if allow_photo_artifacts and rng.random() < 0.55:
        angle = float(rng.uniform(-7.0, 7.0))
        scale = float(rng.uniform(0.92, 1.06))
        m = cv2.getRotationMatrix2D((w / 2.0, h / 2.0), angle, scale)
        border_val = tuple(float(x) for x in np.median(arr.reshape(-1, 3), axis=0))
        arr = cv2.warpAffine(arr, m, (w, h), borderValue=border_val)

    # Uneven lighting vignette
    if allow_photo_artifacts and rng.random() < 0.55:
        yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
        cx = rng.uniform(0.2 * w, 0.8 * w)
        cy = rng.uniform(0.2 * h, 0.8 * h)
        dist = np.sqrt(((xx - cx) / w) ** 2 + ((yy - cy) / h) ** 2)
        shade = np.clip(1.0 - rng.uniform(0.12, 0.32) * dist, 0.6, 1.08)[:, :, None]
        arr = arr * shade

    # Contrast/brightness shift
    arr = arr * rng.uniform(0.85, 1.15) + rng.uniform(-14.0, 14.0)
    arr = np.clip(arr, 0, 255).astype(np.uint8)

    if allow_photo_artifacts and rng.random() < 0.3:
        k = int(rng.choice([3, 5]))
        arr = cv2.GaussianBlur(arr, (k, k), sigmaX=float(rng.uniform(0.4, 1.1)))

    out = Image.fromarray(arr, "RGB")
    if allow_photo_artifacts and rng.random() < 0.5:
        buf = io.BytesIO()
        out.save(buf, format="JPEG", quality=int(rng.integers(48, 88)))
        buf.seek(0)
        out = Image.open(buf).convert("RGB")
    return out


def _draw_grid(arr: np.ndarray, minor: int, major: int, minor_col: Tuple[int, int, int], major_col: Tuple[int, int, int]):
    h, w = arr.shape[:2]
    for x in range(0, w, minor):
        arr[:, x] = minor_col
    for y in range(0, h, minor):
        arr[y, :] = minor_col
    for x in range(0, w, major):
        arr[:, x] = major_col
    for y in range(0, h, major):
        arr[y, :] = major_col


def render_ecg_sample(
    rng: np.random.Generator,
    real_leads: List[np.ndarray],
    sample_images: List[Image.Image],
) -> Image.Image:
    mode = rng.choice(["grid_12lead", "grid_strip", "white_strip", "dark_monitor", "real_crop"], p=[0.26, 0.25, 0.20, 0.14, 0.15])

    if mode == "real_crop" and sample_images:
        src = sample_images[int(rng.integers(0, len(sample_images)))].convert("RGB")
        sw, sh = src.size
        crop_scale = rng.uniform(0.45, 1.0)
        cw, ch = max(180, int(sw * crop_scale)), max(120, int(sh * crop_scale))
        x0 = int(rng.integers(0, max(1, sw - cw + 1)))
        y0 = int(rng.integers(0, max(1, sh - ch + 1)))
        cropped = src.crop((x0, y0, min(sw, x0 + cw), min(sh, y0 + ch)))
        return _apply_camera_augmentations(cropped, rng)

    # Choose canvas size matching typical ECG aspect ratios
    if mode == "grid_12lead":
        w, h = int(rng.integers(560, 860)), int(rng.integers(320, 500))
    elif mode == "white_strip" and rng.random() < 0.45:
        w, h = int(rng.integers(240, 360)), int(rng.integers(200, 320))
    else:
        w, h = int(rng.integers(480, 820)), int(rng.integers(220, 380))

    if mode == "dark_monitor":
        bg_c = np.array([rng.integers(4, 18), rng.integers(8, 28), rng.integers(14, 38)], dtype=np.uint8)
        canvas = np.tile(bg_c, (h, w, 1))
        if rng.random() < 0.7:
            _draw_grid(canvas, minor=max(12, w // 40), major=max(48, w // 10), minor_col=(14, 42, 56), major_col=(22, 68, 86))
        trace_colors = [(52, 211, 153), (34, 211, 238), (74, 222, 128), (250, 204, 21)]
        trace_col = trace_colors[int(rng.integers(0, len(trace_colors)))]
    elif mode == "white_strip":
        v = int(rng.integers(240, 255))
        canvas = np.full((h, w, 3), v, dtype=np.uint8)
        if rng.random() < 0.55:
            _draw_grid(canvas, minor=max(10, w // 32), major=max(40, w // 8), minor_col=(236, 238, 242), major_col=(210, 216, 224))
        trace_col = (int(rng.integers(10, 40)), int(rng.integers(10, 45)), int(rng.integers(15, 70)))
    else:
        # Pink/orange/blue clinical ECG paper
        palette = rng.choice(["pink", "pink", "orange", "blue"])
        if palette == "pink":
            canvas = np.full((h, w, 3), (255, 248, 248), dtype=np.uint8)
            _draw_grid(canvas, minor=6, major=30, minor_col=(252, 215, 215), major_col=(244, 165, 165))
        elif palette == "orange":
            canvas = np.full((h, w, 3), (255, 250, 244), dtype=np.uint8)
            _draw_grid(canvas, minor=6, major=30, minor_col=(250, 222, 198), major_col=(240, 175, 130))
        else:
            canvas = np.full((h, w, 3), (246, 250, 255), dtype=np.uint8)
            _draw_grid(canvas, minor=6, major=30, minor_col=(214, 228, 248), major_col=(165, 196, 238))
        trace_col = (int(rng.integers(8, 36)), int(rng.integers(8, 36)), int(rng.integers(8, 36)))

    pil = Image.fromarray(canvas, "RGB")
    draw = ImageDraw.Draw(pil)

    def get_trace(num_pts: int) -> np.ndarray:
        if real_leads and rng.random() < 0.65:
            raw = real_leads[int(rng.integers(0, len(real_leads)))]
            start = int(rng.integers(0, max(1, len(raw) - 250)))
            seg_len = int(rng.integers(200, len(raw) - start + 1))
            seg = raw[start : start + seg_len]
        else:
            seg = _synth_ecg_1d(rng, length=int(rng.integers(350, 1000)))
        seg = seg - np.median(seg)
        scale = max(float(np.percentile(np.abs(seg), 99)), 1e-3)
        seg = np.clip(seg / scale, -1.25, 1.25)
        x_old = np.linspace(0, 1, len(seg))
        x_new = np.linspace(0, 1, num_pts)
        return np.interp(x_new, x_old, seg)

    thickness = int(rng.choice([1, 2, 2, 3]))
    if mode == "grid_12lead":
        rows = int(rng.choice([3, 4]))
        cols = int(rng.choice([3, 4]))
        pad_x, pad_y = int(w * 0.03), int(h * 0.06)
        cell_w = (w - 2 * pad_x) // cols
        row_h = (h - 2 * pad_y) // rows
        labels = ["I", "aVR", "V1", "V4", "II", "aVL", "V2", "V5", "III", "aVF", "V3", "V6"]
        for r in range(rows):
            cy = pad_y + r * row_h + row_h // 2
            if r == 3:  # rhythm strip across full width
                sig = get_trace(w - 2 * pad_x)
                xs = np.arange(pad_x, w - pad_x)
                ys = cy - sig * (row_h * 0.38)
                pts = list(zip(xs.tolist(), ys.tolist()))
                draw.line(pts, fill=trace_col, width=thickness)
            else:
                for c in range(cols):
                    x0 = pad_x + c * cell_w
                    sig = get_trace(cell_w - 6)
                    xs = np.arange(x0 + 3, x0 + 3 + len(sig))
                    ys = cy - sig * (row_h * 0.36)
                    draw.line(list(zip(xs.tolist(), ys.tolist())), fill=trace_col, width=thickness)
                    lbl_idx = r * cols + c
                    if lbl_idx < len(labels):
                        draw.text((x0 + 6, cy - row_h // 2 + 4), labels[lbl_idx], fill=trace_col)
    else:
        n_rows = int(rng.choice([1, 1, 1, 2]))
        pad_x = int(w * 0.03)
        row_h = h // n_rows
        for r in range(n_rows):
            cy = r * row_h + row_h // 2
            sig = get_trace(w - 2 * pad_x)
            xs = np.arange(pad_x, w - pad_x)
            amp = row_h * rng.uniform(0.28, 0.42)
            ys = cy - sig * amp
            draw.line(list(zip(xs.tolist(), ys.tolist())), fill=trace_col, width=thickness)

    return _apply_camera_augmentations(pil, rng)


def render_non_ecg_sample(rng: np.random.Generator) -> Image.Image:
    kind = rng.choice(
        ["portrait", "landscape", "document", "chart_non_ecg", "gradient_texture", "dark_or_minimal_photo"],
        p=[0.26, 0.22, 0.16, 0.12, 0.10, 0.14],
    )
    w, h = int(rng.integers(240, 640)), int(rng.integers(240, 640))

    if kind == "portrait":
        # Rich synthetic human selfie / portrait proxy with realistic skin gradients, face geometry, hair, clothing
        yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
        bg1 = rng.integers(30, 220, size=3).astype(np.float32)
        bg2 = rng.integers(30, 220, size=3).astype(np.float32)
        alpha = (yy / h * 0.7 + xx / w * 0.3)[:, :, None]
        arr = bg1 * (1 - alpha) + bg2 * alpha
        # Bokeh blobs in background
        for _ in range(int(rng.integers(4, 12))):
            cx, cy = rng.uniform(0, w), rng.uniform(0, h)
            rad = rng.uniform(25, 110)
            col = rng.integers(40, 245, size=3).astype(np.float32)
            mask = np.exp(-(((xx - cx) ** 2 + (yy - cy) ** 2) / (2 * rad ** 2)))[:, :, None]
            arr = arr * (1 - 0.35 * mask) + col * (0.35 * mask)
        img = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), "RGB")
        draw = ImageDraw.Draw(img)

        # Skin palette across diverse tones
        base_skin = np.array([rng.integers(145, 240), rng.integers(100, 195), rng.integers(78, 170)], dtype=np.int32)
        shirt_col = tuple(int(c) for c in rng.integers(20, 220, size=3))
        hair_col = tuple(int(c) for c in rng.integers(15, 90, size=3))
        face_cx = int(w * rng.uniform(0.38, 0.62))
        face_cy = int(h * rng.uniform(0.32, 0.52))
        fw = int(w * rng.uniform(0.22, 0.34))
        fh = int(fw * rng.uniform(1.15, 1.35))

        # Shoulders / shirt
        draw.ellipse([face_cx - int(fw * 1.6), face_cy + int(fh * 0.65), face_cx + int(fw * 1.6), h + fh], fill=shirt_col)
        # Hair behind head
        draw.ellipse([face_cx - int(fw * 1.05), face_cy - int(fh * 0.95), face_cx + int(fw * 1.05), face_cy + int(fh * 0.7)], fill=hair_col)
        # Neck & Head
        skin_t = tuple(int(c) for c in base_skin)
        neck_t = tuple(int(max(0, c - 18)) for c in base_skin)
        draw.rectangle([face_cx - fw // 3, face_cy + fh // 2, face_cx + fw // 3, face_cy + fh], fill=neck_t)
        draw.ellipse([face_cx - fw // 2, face_cy - fh // 2, face_cx + fw // 2, face_cy + fh // 2], fill=skin_t)
        # Eyes, brows, mouth
        eye_y = face_cy - fh // 10
        eye_dx = fw // 4
        draw.ellipse([face_cx - eye_dx - 10, eye_y - 6, face_cx - eye_dx + 10, eye_y + 6], fill=(35, 30, 28))
        draw.ellipse([face_cx + eye_dx - 10, eye_y - 6, face_cx + eye_dx + 10, eye_y + 6], fill=(35, 30, 28))
        draw.arc([face_cx - fw // 5, face_cy + fh // 8, face_cx + fw // 5, face_cy + fh // 3], start=15, end=165, fill=(140, 65, 65), width=3)

        # Smooth natural blur & camera shading
        arr2 = cv2.GaussianBlur(np.asarray(img, dtype=np.uint8), (7, 7), sigmaX=1.8)
        arr2 = np.clip(arr2.astype(np.float32) + rng.normal(0, 6, size=arr2.shape), 0, 255).astype(np.uint8)
        out = Image.fromarray(arr2, "RGB")
        buf = io.BytesIO()
        out.save(buf, format="JPEG", quality=int(rng.integers(55, 92)))
        buf.seek(0)
        return Image.open(buf).convert("RGB")

    if kind == "landscape":
        yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
        horizon = rng.uniform(0.35, 0.7) * h
        sky_top = rng.integers(40, 230, size=3).astype(np.float32)
        sky_bot = rng.integers(120, 250, size=3).astype(np.float32)
        ground_top = rng.integers(25, 160, size=3).astype(np.float32)
        ground_bot = rng.integers(15, 110, size=3).astype(np.float32)
        arr = np.zeros((h, w, 3), dtype=np.float32)
        sky_mask = yy <= horizon
        t_sky = np.clip(yy / max(horizon, 1.0), 0, 1)[:, :, None]
        t_gnd = np.clip((yy - horizon) / max(h - horizon, 1.0), 0, 1)[:, :, None]
        arr[sky_mask] = (sky_top * (1 - t_sky) + sky_bot * t_sky)[sky_mask]
        arr[~sky_mask] = (ground_top * (1 - t_gnd) + ground_bot * t_gnd)[~sky_mask]
        # Random clouds/trees/buildings
        img = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), "RGB")
        draw = ImageDraw.Draw(img)
        for _ in range(int(rng.integers(5, 18))):
            x0, y0 = int(rng.integers(0, w - 30)), int(rng.integers(0, h - 30))
            rw, rh = int(rng.integers(25, w // 2)), int(rng.integers(20, h // 2))
            col = tuple(int(c) for c in rng.integers(20, 240, size=3))
            if rng.random() < 0.5:
                draw.rectangle([x0, y0, min(w, x0 + rw), min(h, y0 + rh)], fill=col)
            else:
                draw.ellipse([x0, y0, min(w, x0 + rw), min(h, y0 + rh)], fill=col)
        arr2 = cv2.GaussianBlur(np.asarray(img, dtype=np.uint8), (5, 5), sigmaX=1.2)
        return Image.fromarray(arr2, "RGB")

    if kind == "document":
        dark = rng.random() < 0.35
        bg = (18, 24, 38) if dark else (248, 250, 252)
        fg = (210, 222, 240) if dark else (35, 42, 55)
        accent = (34, 211, 238) if dark else (37, 99, 235)
        img = Image.new("RGB", (w, h), bg)
        draw = ImageDraw.Draw(img)
        # Header card
        draw.rectangle([20, 20, w - 20, 68], fill=accent)
        y = 90
        while y < h - 30:
            x = 24
            while x < w - 50:
                word_w = int(rng.integers(22, 80))
                draw.rectangle([x, y, min(w - 24, x + word_w), y + 8], fill=fg)
                x += word_w + int(rng.integers(8, 16))
            y += int(rng.integers(18, 26))
        return img

    if kind == "chart_non_ecg":
        img = Image.new("RGB", (w, h), (255, 255, 255))
        draw = ImageDraw.Draw(img)
        subtype = rng.choice(["bars", "pie", "sine_smooth"])
        if subtype == "bars":
            n_bars = int(rng.integers(5, 12))
            bw = max(12, (w - 60) // (n_bars * 2))
            for i in range(n_bars):
                bh = int(rng.integers(30, h - 70))
                x0 = 35 + i * bw * 2
                col = tuple(int(c) for c in rng.integers(40, 220, size=3))
                draw.rectangle([x0, h - 35 - bh, x0 + bw, h - 35], fill=col)
        elif subtype == "pie":
            cx, cy, r = w // 2, h // 2, min(w, h) // 3
            start = 0
            while start < 360:
                span = int(rng.integers(35, 110))
                col = tuple(int(c) for c in rng.integers(40, 230, size=3))
                draw.pieslice([cx - r, cy - r, cx + r, cy + r], start=start, end=min(360, start + span), fill=col)
                start += span
        else:
            # Smooth non-ECG sine / parabola curves across axis
            xs = np.linspace(20, w - 20, 200)
            freq = rng.uniform(1.0, 4.0)
            ys = h / 2 - (h * 0.28) * np.sin(freq * 2 * np.pi * (xs - 20) / max(w - 40, 1))
            draw.line(list(zip(xs.tolist(), ys.tolist())), fill=(37, 99, 235), width=4)
        return img

    if kind == "dark_or_minimal_photo":
        # Low-key dark photos / dark silhouettes / bright objects on uniform dark or light backdrop
        dark_bg = rng.random() < 0.65
        base_col = rng.integers(2, 24, size=3) if dark_bg else rng.integers(228, 252, size=3)
        img = Image.new("RGB", (w, h), tuple(int(c) for c in base_col))
        draw = ImageDraw.Draw(img)
        n_objs = int(rng.integers(1, 5))
        for _ in range(n_objs):
            cx, cy = int(rng.uniform(0.2 * w, 0.8 * w)), int(rng.uniform(0.2 * h, 0.8 * h))
            rx, ry = int(rng.uniform(0.08 * w, 0.30 * w)), int(rng.uniform(0.08 * h, 0.32 * h))
            col = tuple(int(c) for c in rng.integers(40, 235, size=3))
            if rng.random() < 0.5:
                draw.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=col)
            else:
                draw.rectangle([cx - rx, cy - ry, cx + rx, cy + ry], fill=col)
        arr2 = cv2.GaussianBlur(np.asarray(img, dtype=np.uint8), (9, 9), sigmaX=2.2)
        arr2 = np.clip(arr2.astype(np.float32) + rng.normal(0, 3.0, size=arr2.shape), 0, 255).astype(np.uint8)
        return Image.fromarray(arr2, "RGB")

    # gradient_texture: solid, stripes (like old dummy), checkerboard, random noise
    sub = rng.choice(["sine_stripe", "noise", "solid", "gradient"])
    if sub == "sine_stripe":
        t = np.linspace(0, rng.uniform(6, 16) * np.pi, w)
        arr = (128 + 65 * np.sin(t)).astype(np.uint8)
        tile = np.tile(arr, (h, 1))
        return Image.fromarray(tile, "L").convert("RGB")
    if sub == "noise":
        arr = rng.integers(0, 256, size=(h, w, 3), dtype=np.uint8)
        return Image.fromarray(arr, "RGB")
    if sub == "solid":
        col = rng.integers(10, 245, size=(1, 1, 3), dtype=np.uint8)
        return Image.fromarray(np.broadcast_to(col, (h, w, 3)).copy(), "RGB")
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    c1 = rng.integers(0, 255, size=3).astype(np.float32)
    c2 = rng.integers(0, 255, size=3).astype(np.float32)
    t = (xx / w * 0.6 + yy / h * 0.4)[:, :, None]
    arr = np.clip(c1 * (1 - t) + c2 * t, 0, 255).astype(np.uint8)
    return Image.fromarray(arr, "RGB")


def build_dataset(n_per_class: int, rng: np.random.Generator, real_leads, sample_images):
    imgs = []
    feats = []
    labels = []
    for _ in range(n_per_class):
        pos = render_ecg_sample(rng, real_leads, sample_images)
        imgs.append(preprocess_gate_image(pos).squeeze(0))
        feats.append(extract_ecg_gate_features(pos))
        labels.append(1.0)

        neg = render_non_ecg_sample(rng)
        imgs.append(preprocess_gate_image(neg).squeeze(0))
        feats.append(extract_ecg_gate_features(neg))
        labels.append(0.0)

    return torch.stack(imgs), np.stack(feats), torch.tensor(labels, dtype=torch.float32)


def main():
    set_seed(42)
    rng = np.random.default_rng(42)

    real_leads = _load_real_wfdb_leads()
    sample_img_paths = sorted((REPO_ROOT / "data" / "sample_images").glob("*.png"))
    sample_images = [Image.open(p).convert("RGB") for p in sample_img_paths]
    print(f"Loaded {len(real_leads)} real WFDB leads and {len(sample_images)} sample ECG images.")

    print("Generating balanced ECG vs. Non-ECG datasets...", flush=True)
    train_imgs, train_feats_raw, train_y = build_dataset(400, rng, real_leads, sample_images)
    val_imgs, val_feats_raw, val_y = build_dataset(100, rng, real_leads, sample_images)
    print(f"Dataset ready: train={len(train_y)}, val={len(val_y)}", flush=True)

    feat_mean = train_feats_raw.mean(axis=0).astype(np.float32)
    feat_std = np.maximum(train_feats_raw.std(axis=0), 1e-5).astype(np.float32)

    train_feats = torch.from_numpy((train_feats_raw - feat_mean) / feat_std)
    val_feats = torch.from_numpy((val_feats_raw - feat_mean) / feat_std)

    train_loader = DataLoader(TensorDataset(train_imgs, train_feats, train_y), batch_size=32, shuffle=True)
    val_loader = DataLoader(TensorDataset(val_imgs, val_feats, val_y), batch_size=64, shuffle=False)

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    model = ECGGateNet(feature_dim=FEATURE_DIM).to(device)
    optimizer = torch.optim.AdamW(model.parameters(), lr=1.2e-3, weight_decay=1e-4)
    scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=12)
    criterion = nn.BCEWithLogitsLoss()

    best_auc = -1.0
    best_state = None
    best_metrics = {}

    for epoch in range(1, 13):
        model.train()
        total_loss = 0.0
        for bx, bf, by in train_loader:
            bx, bf, by = bx.to(device), bf.to(device), by.to(device)
            optimizer.zero_grad()
            logits = model(bx, bf)
            loss = criterion(logits, by)
            loss.backward()
            optimizer.step()
            total_loss += float(loss.item()) * len(by)
        scheduler.step()

        model.eval()
        val_probs, val_targets = [], []
        with torch.inference_mode():
            for bx, bf, by in val_loader:
                probs = torch.sigmoid(model(bx.to(device), bf.to(device))).cpu().numpy()
                val_probs.extend(probs.tolist())
                val_targets.extend(by.numpy().tolist())

        val_probs_arr = np.array(val_probs)
        val_targets_arr = np.array(val_targets)
        val_preds = (val_probs_arr >= DEFAULT_GATE_THRESHOLD).astype(int)
        acc = accuracy_score(val_targets_arr, val_preds)
        prec = precision_score(val_targets_arr, val_preds, zero_division=0)
        rec = recall_score(val_targets_arr, val_preds, zero_division=0)
        f1 = f1_score(val_targets_arr, val_preds, zero_division=0)
        auc = roc_auc_score(val_targets_arr, val_probs_arr)
        print(
            f"Epoch {epoch:02d} | loss={total_loss/len(train_y):.4f} | "
            f"val_acc={acc:.4f} | prec={prec:.4f} | rec={rec:.4f} | f1={f1:.4f} | auc={auc:.4f}"
        )

        if auc >= best_auc:
            best_auc = auc
            best_state = {k: v.cpu() for k, v in model.state_dict().items()}
            best_metrics = {
                "accuracy": round(float(acc), 4),
                "precision": round(float(prec), 4),
                "recall": round(float(rec), 4),
                "f1": round(float(f1), 4),
                "roc_auc": round(float(auc), 4),
            }

    out_dir = BACKEND_DIR / "models" / "image"
    out_dir.mkdir(parents=True, exist_ok=True)
    ckpt_path = out_dir / "ecg_gate.pt"
    cfg_path = out_dir / "ecg_gate_config.json"

    torch.save(
        {
            "model_state_dict": best_state,
            "feature_dim": FEATURE_DIM,
            "feat_mean": feat_mean,
            "feat_std": feat_std,
            "input_size": list(GATE_IMAGE_SIZE),
            "threshold": DEFAULT_GATE_THRESHOLD,
            "model_name": "ECGGateNet",
            "model_version": "1.0",
            "metrics": best_metrics,
        },
        ckpt_path,
    )
    with open(cfg_path, "w") as f:
        json.dump(
            {
                "model_name": "ECGGateNet",
                "model_type": "Binary ECG vs. Non-ECG image gate",
                "model_version": "1.0",
                "input_size": list(GATE_IMAGE_SIZE),
                "feature_dim": FEATURE_DIM,
                "threshold": DEFAULT_GATE_THRESHOLD,
                "classes": ["non_ecg", "ecg"],
                "validation_metrics": best_metrics,
            },
            f,
            indent=2,
        )

    print(f"\nSaved binary ECG gate checkpoint to {ckpt_path}")
    print(f"Best validation metrics: {best_metrics}")

    # Sanity check directly on data/sample_images/*
    model.load_state_dict(best_state)
    model.eval()
    for p in sample_img_paths:
        img = Image.open(p).convert("RGB")
        ix = preprocess_gate_image(img).to(device)
        fx = torch.from_numpy((extract_ecg_gate_features(img) - feat_mean) / feat_std).unsqueeze(0).to(device)
        with torch.inference_mode():
            prob = float(torch.sigmoid(model(ix, fx)).item())
        print(f"Sample image {p.name}: P(ecg) = {prob:.4f}")


if __name__ == "__main__":
    main()
