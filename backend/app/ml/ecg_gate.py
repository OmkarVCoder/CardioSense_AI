"""
Binary "ECG vs. Non-ECG" Image Gate Classifier (Method 1).

Filters out non-ECG uploads (e.g., personal photos/selfies, landscapes,
documents, random textures) before running the 15-class EfficientNet-B0
arrhythmia image classifier.
"""

from pathlib import Path
from typing import Any, Dict, Optional, Tuple
import json

import cv2
import numpy as np
import torch
import torch.nn as nn
from PIL import Image

from app.core.config import settings

GATE_IMAGE_SIZE = (128, 128)
DEFAULT_GATE_THRESHOLD = 0.65
FEATURE_DIM = 24


def extract_ecg_gate_features(image: Image.Image) -> np.ndarray:
    """Extract 24 domain-invariant morphological, spectral, and color features.

    Captures physical invariants that separate ECG waveforms/printouts from
    natural photographs, portraits/selfies, dense text documents, and noise.
    """
    rgb = np.asarray(image.convert("RGB").resize((256, 256), Image.Resampling.BILINEAR), dtype=np.uint8)
    bgr = rgb[:, :, ::-1]
    hsv = cv2.cvtColor(bgr, cv2.COLOR_BGR2HSV)
    ycrcb = cv2.cvtColor(bgr, cv2.COLOR_BGR2YCrCb)
    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY).astype(np.float32)

    h = hsv[:, :, 0].astype(np.float32)
    s = hsv[:, :, 1].astype(np.float32)
    v = hsv[:, :, 2].astype(np.float32)
    y_ch = ycrcb[:, :, 0].astype(np.float32)
    cr = ycrcb[:, :, 1].astype(np.float32)
    cb = ycrcb[:, :, 2].astype(np.float32)

    # 1-6. Color, paper-grid, and skin/photo chroma statistics
    low_sat_ratio = float(np.mean(s < 35.0))
    pink_grid_mask = ((h <= 18.0) | (h >= 158.0)) & (s >= 12.0) & (s <= 170.0) & (v >= 145.0)
    pink_grid_ratio = float(np.mean(pink_grid_mask))
    skin_mask = (
        (y_ch > 55.0)
        & (y_ch < 225.0)
        & (s >= 28.0)
        & (cr >= 135.0)
        & (cr <= 173.0)
        & (cb >= 77.0)
        & (cb <= 127.0)
        & (~pink_grid_mask)
    )
    skin_ratio = float(np.mean(skin_mask))
    mean_sat = float(np.mean(s) / 255.0)
    std_sat = float(np.std(s) / 255.0)
    natural_chroma_ratio = float(np.mean((s > 45.0) & (~pink_grid_mask)))

    # 7-10. Background dominance & contrast concentration
    hist, _ = np.histogram(gray, bins=8, range=(0, 256))
    hist_prob = hist.astype(np.float32) / max(float(gray.size), 1.0)
    bg_peak_share = float(np.max(hist_prob))
    p5, p25, p50, p75, p95 = np.percentile(gray, [5, 25, 50, 75, 95])
    iqr_norm = float((p75 - p25) / 255.0)
    extreme_span = float((p95 - p5) / 255.0)
    spike_kurtosis_ratio = float((p95 - p5) / max(float(p75 - p25), 8.0)) / 10.0

    # 11-14. Adaptive thin-stroke isolation anchored to global paper/monitor polarity
    local_mean = cv2.boxFilter(gray, ddepth=-1, ksize=(17, 17), normalize=True)
    dark_strokes = (local_mean - gray) > 16.0
    bright_strokes = (gray - local_mean) > 16.0
    dark_stroke_ratio = float(np.mean(dark_strokes))
    bright_stroke_ratio = float(np.mean(bright_strokes))

    if p50 > 120.0:
        stroke_mask = dark_strokes.astype(np.float32)
        bg_is_dark = 0.0
    else:
        stroke_mask = bright_strokes.astype(np.float32)
        bg_is_dark = 1.0

    active_stroke_ratio = float(np.mean(stroke_mask))

    # 15-20. Horizontal-band trace continuity & QRS vertical spike sharpness
    # Split 256px height into 4 horizontal strips (captures 12-lead rows or single strip)
    band_thin_col_ratios = []
    band_centroid_tv = []
    band_spike_prominence = []
    rows_ys = np.arange(64, dtype=np.float32)[:, None]

    for b in range(4):
        band = stroke_mask[b * 64 : (b + 1) * 64, :]
        col_sum = np.sum(band, axis=0)
        # Thin waveform stroke in a column occupies 1..10 pixels (not empty, not solid blob)
        thin_cols = (col_sum >= 1.0) & (col_sum <= 10.0)
        band_thin_col_ratios.append(float(np.mean(thin_cols)))

        # Column centroid of active pixels where thin trace exists
        denom = np.maximum(col_sum, 1.0)
        centroid = np.sum(band * rows_ys, axis=0) / denom
        valid_idx = np.where(col_sum >= 1.0)[0]
        if len(valid_idx) >= 12:
            c_vals = centroid[valid_idx]
            diffs = np.abs(np.diff(c_vals))
            tv = float(np.mean(diffs) / 64.0)
            med = float(np.median(c_vals))
            max_exc = float(np.percentile(np.abs(c_vals - med), 95))
            med_exc = float(np.median(np.abs(c_vals - med)))
            prom = float(max_exc / max(med_exc, 1.5)) / 10.0
        else:
            tv = 0.0
            prom = 0.0
        band_centroid_tv.append(tv)
        band_spike_prominence.append(min(prom, 3.0))

    mean_thin_col_ratio = float(np.mean(band_thin_col_ratios))
    max_thin_col_ratio = float(np.max(band_thin_col_ratios))
    mean_centroid_tv = float(np.mean(band_centroid_tv))
    max_centroid_tv = float(np.max(band_centroid_tv))
    mean_spike_prom = float(np.mean(band_spike_prominence))

    # Row-wise empty vs trace density contrast (ECGs have strong row variance in stroke density)
    row_densities = np.mean(stroke_mask, axis=1)
    row_density_std = float(np.std(row_densities))

    # 21-24. Spatial gradient anisotropy, FFT axial energy, & block variance consistency
    gx = cv2.Sobel(gray, cv2.CV_32F, 1, 0, ksize=3)
    gy = cv2.Sobel(gray, cv2.CV_32F, 0, 1, ksize=3)
    grad_mag = np.sqrt(gx * gx + gy * gy)
    edge_density = float(np.mean(grad_mag > 35.0))

    # FFT axial grid/line concentration
    fft = np.fft.fftshift(np.fft.fft2(gray - np.mean(gray)))
    mag = np.abs(fft)
    total_fft = float(np.sum(mag) + 1e-6)
    cy, cx = 128, 128
    axial_band = np.zeros_like(mag, dtype=bool)
    axial_band[cy - 4 : cy + 5, :] = True
    axial_band[:, cx - 4 : cx + 5] = True
    axial_band[cy - 4 : cy + 5, cx - 4 : cx + 5] = False
    axial_fft_ratio = float(np.sum(mag[axial_band]) / total_fft)

    # 8x8 block luminance variance quantiles
    blocks = gray.reshape(8, 32, 8, 32).transpose(0, 2, 1, 3).reshape(64, -1)
    block_stds = np.std(blocks, axis=1) / 255.0
    quiet_block_ratio = float(np.mean(block_stds < 0.08))
    block_std_p75 = float(np.percentile(block_stds, 75))

    feats = np.array(
        [
            low_sat_ratio,
            pink_grid_ratio,
            skin_ratio,
            mean_sat,
            std_sat,
            natural_chroma_ratio,
            bg_peak_share,
            iqr_norm,
            extreme_span,
            min(spike_kurtosis_ratio, 3.0),
            active_stroke_ratio,
            bg_is_dark,
            mean_thin_col_ratio,
            max_thin_col_ratio,
            mean_centroid_tv,
            max_centroid_tv,
            mean_spike_prom,
            row_density_std,
            edge_density,
            axial_fft_ratio,
            quiet_block_ratio,
            block_std_p75,
            dark_stroke_ratio,
            bright_stroke_ratio,
        ],
        dtype=np.float32,
    )
    return feats


class ECGGateNet(nn.Module):
    """Dual-branch PyTorch binary classifier: 2D visual CNN + ECG morphological MLP."""

    def __init__(self, feature_dim: int = FEATURE_DIM):
        super().__init__()
        self.cnn = nn.Sequential(
            nn.Conv2d(3, 16, kernel_size=3, padding=1),
            nn.BatchNorm2d(16),
            nn.ReLU(inplace=True),
            nn.MaxPool2d(2),  # 64x64
            nn.Conv2d(16, 32, kernel_size=3, padding=1),
            nn.BatchNorm2d(32),
            nn.ReLU(inplace=True),
            nn.MaxPool2d(2),  # 32x32
            nn.Conv2d(32, 64, kernel_size=3, padding=1),
            nn.BatchNorm2d(64),
            nn.ReLU(inplace=True),
            nn.MaxPool2d(2),  # 16x16
            nn.Conv2d(64, 96, kernel_size=3, padding=1),
            nn.BatchNorm2d(96),
            nn.ReLU(inplace=True),
            nn.AdaptiveAvgPool2d(1),
        )
        self.feat_mlp = nn.Sequential(
            nn.Linear(feature_dim, 64),
            nn.BatchNorm1d(64),
            nn.ReLU(inplace=True),
            nn.Dropout(0.15),
            nn.Linear(64, 48),
            nn.ReLU(inplace=True),
        )
        self.classifier = nn.Sequential(
            nn.Linear(96 + 48, 64),
            nn.ReLU(inplace=True),
            nn.Dropout(0.2),
            nn.Linear(64, 1),
        )

    def forward(self, img_tensor: torch.Tensor, feat_tensor: torch.Tensor) -> torch.Tensor:
        v = self.cnn(img_tensor).flatten(1)
        f = self.feat_mlp(feat_tensor)
        combined = torch.cat([v, f], dim=1)
        return self.classifier(combined).squeeze(1)


def preprocess_gate_image(image: Image.Image) -> torch.Tensor:
    """Resize RGB image to GATE_IMAGE_SIZE and normalize to [-1, 1]."""
    resized = image.convert("RGB").resize(GATE_IMAGE_SIZE, Image.Resampling.BILINEAR)
    arr = np.asarray(resized, dtype=np.float32) / 255.0
    arr = (arr - 0.5) / 0.5
    tensor = torch.from_numpy(arr.transpose(2, 0, 1)).unsqueeze(0)
    return tensor


class ECGGatePredictor:
    """Lazy-loading singleton wrapper for the binary ECG vs. Non-ECG gate model."""

    def __init__(self):
        self._model: Optional[ECGGateNet] = None
        self._feat_mean: Optional[np.ndarray] = None
        self._feat_std: Optional[np.ndarray] = None
        self._config: Dict[str, Any] = {}
        self._device: Optional[torch.device] = None
        self._load_error: Optional[str] = None

    def enabled(self) -> bool:
        return bool(getattr(settings, "ENABLE_ECG_GATE", True))

    def threshold(self) -> float:
        cfg_thresh = self._config.get("threshold") if self._config else None
        env_thresh = getattr(settings, "ECG_GATE_THRESHOLD", None)
        if env_thresh is not None:
            return float(env_thresh)
        if cfg_thresh is not None:
            return float(cfg_thresh)
        return DEFAULT_GATE_THRESHOLD

    def get_device(self) -> torch.device:
        if self._device is None:
            self._device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        return self._device

    def load_model(self) -> Optional[ECGGateNet]:
        if not self.enabled():
            self._load_error = "ECG gate disabled via ENABLE_ECG_GATE"
            return None
        if self._model is not None:
            return self._model

        model_path = Path(settings.ECG_GATE_MODEL_PATH)
        config_path = Path(settings.ECG_GATE_CONFIG_PATH)
        if not model_path.exists():
            raise FileNotFoundError(f"ECG gate model not found at {model_path}")

        device = self.get_device()
        checkpoint = torch.load(model_path, map_location=device, weights_only=False)
        model = ECGGateNet(feature_dim=int(checkpoint.get("feature_dim", FEATURE_DIM)))
        model.load_state_dict(checkpoint["model_state_dict"])
        model.to(device)
        model.eval()

        self._feat_mean = np.asarray(checkpoint["feat_mean"], dtype=np.float32)
        self._feat_std = np.asarray(checkpoint["feat_std"], dtype=np.float32)
        if config_path.exists():
            with open(config_path, "r") as f:
                self._config = json.load(f)
        else:
            self._config = {
                "model_name": "ECGGateNet",
                "model_version": checkpoint.get("model_version", "1.0"),
                "threshold": checkpoint.get("threshold", DEFAULT_GATE_THRESHOLD),
            }

        self._model = model
        self._load_error = None
        return self._model

    def get_model(self) -> Optional[ECGGateNet]:
        if self._model is None and self._load_error is None:
            try:
                return self.load_model()
            except Exception as e:
                self._load_error = str(e)
                return None
        return self._model

    def is_loaded(self) -> bool:
        return self._model is not None

    def predict(self, image: Image.Image) -> Dict[str, Any]:
        """Score whether the uploaded image is a valid ECG waveform/printout."""
        model = self.get_model()
        if model is None:
            raise RuntimeError(
                f"ECG gate model is unavailable ({self._load_error or 'missing checkpoint'})."
            )

        device = self.get_device()
        img_tensor = preprocess_gate_image(image).to(device)
        raw_feats = extract_ecg_gate_features(image)
        norm_feats = (raw_feats - self._feat_mean) / np.maximum(self._feat_std, 1e-5)
        feat_tensor = torch.from_numpy(norm_feats).unsqueeze(0).to(device)

        with torch.inference_mode():
            logit = model(img_tensor, feat_tensor)
            ecg_prob = float(torch.sigmoid(logit).item())

        thresh = self.threshold()
        return {
            "is_ecg": ecg_prob >= thresh,
            "ecg_probability": ecg_prob,
            "non_ecg_probability": 1.0 - ecg_prob,
            "threshold": thresh,
        }

    def validate(self, image: Image.Image) -> Dict[str, Any]:
        """Validate image is an ECG; raise ValueError if rejected as non-ECG."""
        if not self.enabled():
            return {"is_ecg": True, "skipped": True}

        result = self.predict(image)
        if not result["is_ecg"]:
            raise ValueError(
                f"Uploaded image does not appear to be an ECG waveform or printout "
                f"(ECG confidence: {result['ecg_probability'] * 100:.1f}%, "
                f"required >= {result['threshold'] * 100:.0f}%). "
                f"Please upload a clear ECG trace, rhythm strip, or 12-lead ECG scan."
            )
        return result


ecg_gate = ECGGatePredictor()
