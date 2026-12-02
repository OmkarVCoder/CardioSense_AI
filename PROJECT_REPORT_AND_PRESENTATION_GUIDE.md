# CardioSense AI — Complete Project Report & Presentation Guide

> **Disclaimer:** CardioSense AI provides AI-generated ECG pattern analysis and interactive cardiac visualizations strictly for research, education, and decision-support purposes. It is not a medical diagnosis and does not replace evaluation by a qualified healthcare professional.

---

## 1. Executive Overview

**CardioSense AI** is a full-stack AI cardiac screening, visualization, and electrophysiology learning platform. It combines deep learning inference with interactive telemetry dashboards and 3D/real-time educational modules inside a unified **Obsidian Bio-Telemetry** web application.

### Core Capabilities

1. **12-Lead ECG Signal Classification (`ECGCNN`)**
   - Processes 12-lead ECG recordings (`12 × 1000` samples at `100 Hz`, 10 seconds) trained on **PTB-XL** into 5 diagnostic superclasses (`NORM`, `MI`, `STTC`, `CD`, `HYP`).
   - Provides **Integrated Gradients** signal attribution, per-lead amplitude statistics, interactive zoom/pan 12-lead Plotly waveforms, and downloadable PDF reports.
2. **ECG Image Classification with Binary Domain Gate (`ECGGateNet` + `EfficientNet-B0`)**
   - Validates every uploaded `.png`/`.jpg`/`.jpeg` image through a dedicated binary **ECG vs. Non-ECG gate classifier (`ECGGateNet`)** before running beat classification, blocking unrelated photos, selfies, documents, charts, or noise.
   - Classifies valid ECG scans/strips using **EfficientNet-B0** across **15 beat subclasses** aggregated into **5 higher-level groups** (`Normal`, `Supraventricular`, `Ventricular`, `Fusion`, `Other/Unclassifiable`).
3. **Telemetry Dashboard, History & Analytics**
   - Computes live Normal vs. Abnormal statistics, Signal vs. Image workload mix, daily trend charts, and class distributions directly from the SQLite database (`backend/cardiosense.db`) via a unified classification normalizer.
4. **Interactive 3D Heart Explorer**
   - Renders an interactive, translucent 3D crystal-glass human heart in WebGL/Three.js with **19 selectable anatomical structures** across 5 categories, synchronized cardiac pumping, oxygenated/deoxygenated blood-flow particles, and animated electrical conduction linked to a live P-QRS-T ECG trace.
5. **Live ECG Simulator**
   - Renders a real-time 60 FPS scrolling ECG monitor where users adjust heart rate (`BPM`), rhythm presets (`Normal Sinus`, `Bradycardia`, `Tachycardia`, `Sample Abnormal PVC`), and sweep speed (`0.5×–2×`) to observe how rate and rhythm reshape P, QRS, ST, and T morphology.

---

## 2. System Architecture & Technology Stack

### Frontend (`frontend/`)

| Layer | Technology / Package | Version | Purpose |
| :--- | :--- | :--- | :--- |
| **Core Framework** | React, Vite | `^18.3.1`, `^6.0.7` | Component architecture and production bundling |
| **Routing** | React Router DOM | `^6.28.0` | Client-side navigation across all 10 routes |
| **Styling & Animations** | Tailwind CSS, Framer Motion, Lucide React | `^3.4.17`, `^11.15.0`, `^0.469.0` | Custom Obsidian Bio-Telemetry Dark/Light theme (`Space Grotesk`, `Plus Jakarta Sans`, `JetBrains Mono`), transitions, medical iconography |
| **ECG Signal Charts** | `plotly.js-dist-min`, `react-plotly.js` | `^2.35.2`, `^2.6.0` | Interactive 12-lead ECG zoom/pan plots and 12-lead clinical grid |
| **Analytics Charts** | Recharts | `^2.15.0` | Trend area charts and probability distribution graphs |
| **3D Visualization** | `three`, `@react-three/fiber`, `@react-three/drei` | `^0.169.0`, `^8.18.0`, `^9.122.0` | Procedural 3D glass heart, `OrbitControls`, `MeshPhysicalMaterial`, conduction & blood-flow animations |

### Backend & Machine Learning (`backend/`)

| Layer | Technology / Package | Version | Purpose |
| :--- | :--- | :--- | :--- |
| **Web API** | Python, FastAPI, Uvicorn, Pydantic / Pydantic Settings | `0.115.6`, `0.34.0`, `2.10.4` / `2.7.0` | REST API, lifespan model startup, multipart upload handling, OpenAPI docs (`/docs`) |
| **Persistence** | SQLAlchemy, SQLite | `2.0.36` | Relational storage (`ecg_analyses` table in `backend/cardiosense.db`) |
| **Deep Learning** | PyTorch, TorchVision | `>=2.1.0`, `>=0.16.0` | `ECGCNN`, `EfficientNet-B0`, and `ECGGateNet` inference |
| **Signal & Vision Processing** | WFDB, SciPy, NumPy, OpenCV (`opencv-python-headless`), Pillow, scikit-learn | `>=4.1.0`, `>=1.10.0`, `>=1.24.0`, `>=4.8.0`, `>=10.0.0` | WFDB/MAT/CSV/NPY loading, Butterworth filtering, morphological/spectral ECG gate feature extraction |
| **PDF Reporting** | ReportLab | `4.2.5` | Branded clinical-style PDF analysis reports |
| **Testing** | Pytest, HTTPX | `8.3.4`, `0.28.1` | Automated API, ML, normalizer, safety validator, and statistics tests |

---

## 3. Feature-by-Feature Technical Details

### 3.1 Landing Page Showcase
- **Files:** `frontend/src/pages/Landing.jsx`, `frontend/src/components/ecg/ECGWaveform.jsx`, `frontend/src/context/ThemeContext.jsx`
- **Tech Stack:** React 18, Tailwind CSS, Framer Motion, inline SVG glow filter (`feGaussianBlur`) oscilloscope waveform, REST integration (`GET /api/health`, `GET /api/statistics`).
- **Details:** Introduces the platform with an obsidian telemetry hero, Light/Dark theme toggle, live backend status bar (`device`, `version`, `model_loaded`, stored analysis count), quick-access workspace cards (`Dashboard`, `3D Heart Explorer`, `Live ECG Simulator`, `Analyze ECG`), 4-step workflow cards, and system capability highlights.

### 3.2 12-Lead ECG Signal Pipeline (`ECGCNN`)
- **Files:**
  - Backend: `backend/app/api/ecg.py`, `backend/app/services/ecg_service.py`, `backend/app/ml/model.py`, `backend/app/ml/preprocessing.py`, `backend/app/ml/predictor.py`, `backend/app/ml/explainability.py`, `backend/app/services/feature_extraction.py`, `backend/app/services/clinical_interpretation.py`, `backend/config/model_config.json`, `backend/models/ptbxl_cnn_best.pt`
  - Frontend: `frontend/src/pages/AnalyzeECG.jsx`, `frontend/src/components/analysis/DemoGallery.jsx`, `frontend/src/components/ecg/ECGChart.jsx`, `frontend/src/components/ecg/ECG12LeadGrid.jsx`
- **Supported Input Formats:** WFDB pairs (`.hea` + `.dat`), MATLAB (`.mat`), `.csv`, `.npy`, `.txt`.
- **Preprocessing (`preprocessing.py`):**
  1. Validates 2D array shape `(12, 1000)` or `(1000, 12)` at `100 Hz` (no NaN/Inf/all-zero recordings).
  2. Applies a **4th-order Butterworth bandpass filter (`0.5–40.0 Hz`)** via `scipy.signal.butter` + `filtfilt`.
  3. Applies **per-record, per-lead z-score normalization**: `(x - mean) / (std + 1e-8)`.
- **Model Architecture (`ECGCNN`):**
  - Four 1D convolutional blocks (`Conv1d(kernel_size=7, padding=3)` -> `BatchNorm1d` -> `ReLU` -> `MaxPool1d(2)`) scaling channels `12 -> 32 -> 64 -> 128 -> 256`.
  - `AdaptiveAvgPool1d(1)` followed by a classifier head (`Linear(256, 128)` -> `ReLU` -> `Dropout(0.4)` -> `Linear(128, 5)`).
  - Multi-label probabilities (`torch.sigmoid`) evaluated against per-class thresholds tuned on validation (`NORM: 0.323`, `MI: 0.539`, `STTC: 0.518`, `CD: 0.447`, `HYP: 0.500`).
- **Explainability (`explainability.py`):**
  - Uses **Integrated Gradients** (`50` interpolation steps from a zero baseline) to compute lead-level (`I–V6`) and sample-level attribution heat overlays.
- **One-Click Demo Gallery:** Pre-loaded with 4 real PTB-XL WFDB records from `data/sample_ecg/` (`00001_lr`, `00012_lr`, `00013_lr`, `06005_lr`).

### 3.3 ECG Image Pipeline & Binary ECG Gate (`ECGGateNet` + `EfficientNet-B0`)
- **Files:**
  - Backend: `backend/app/api/image_ecg.py`, `backend/app/services/image_service.py`, `backend/app/ml/ecg_gate.py`, `backend/app/ml/image_model.py`, `backend/app/ml/image_predictor.py`, `backend/app/ml/image_interpretation.py`, `backend/scripts/train_ecg_gate.py`, `backend/models/image/ecg_gate.pt`, `backend/models/image/best_model.pt`, `backend/models/image/model_config.json`
  - Frontend: `frontend/src/components/image-analysis/ECGImageUploader.jsx`, `frontend/src/components/image-analysis/ECGImagePreview.jsx`, `frontend/src/components/image-analysis/ECGPatternAssessment.jsx`
- **Stage 1 — File & Image Verification (`validate_image_file`):** Checks `.png`/`.jpg`/`.jpeg` extension, file size (`<= 20 MB`), MIME type, and Pillow RGB decodability.
- **Stage 2 — Binary "ECG vs. Non-ECG" Gate (`ECGGateNet`):**
  - Prevents closed-set softmax overconfidence on unrelated uploads (selfies/portraits, outdoor photos, documents, bar/pie charts, blank pages, or noise).
  - Dual-branch PyTorch network (`ECGGateNet`):
    1. **2D CNN branch (`128×128` RGB):** 4 `Conv2d + BatchNorm2d + ReLU + MaxPool2d` blocks (`3 -> 16 -> 32 -> 64 -> 96`) + `AdaptiveAvgPool2d(1)`.
    2. **Morphological/Spectral MLP branch (`24` features):** Computes HSV/YCrCb skin-tone & pink-grid coverage, luminance histogram peak share, polarity-anchored adaptive thin-stroke isolation, 4-band horizontal trace continuity, QRS spike prominence, Sobel edge density, 2D FFT axial concentration, and `8×8` block variance.
  - Rejects any upload scoring below threshold (`0.65`) with HTTP `400` before calling the 15-class classifier or writing to SQLite.
- **Stage 3 — 15-Class Beat Classification (`EfficientNet-B0`):**
  - Preprocessing: RGB -> Resize `(244, 244)` -> CenterCrop `(224, 224)` -> Tensor `[0, 1]` -> ImageNet mean/std normalization.
  - Outputs softmax probabilities across 15 beat classes (`N, L, R, e, j, A, J, S, aa, V, E, F, Q, p, f`) grouped into 5 higher-level categories (`Normal`, `Supraventricular`, `Ventricular`, `Fusion`, `Other/Unclassifiable`) with conservative clinical guidance and non-diagnostic disclaimers.

### 3.4 Results, Safety Framing & PDF Report Export
- **Files:** `frontend/src/pages/Results.jsx`, `backend/app/services/report_service.py`, `backend/app/services/safety_validator.py`, `backend/app/services/summary_service.py`
- **Tech Stack:** ReportLab, Plotly.js, React Router.
- **Details:** Displays prediction summaries, interactive 12-lead ECG charts (with Integrated Gradients importance toggle), uploaded ECG images and pattern group breakdowns, and generates multi-section PDF reports. `SafetyValidator` strips/blocks definitive diagnostic phrasing (`"you have"`, `"this confirms"`, etc.) across generated outputs.

### 3.5 Dashboard, History & Analytics
- **Files:** `frontend/src/pages/Dashboard.jsx`, `frontend/src/pages/History.jsx`, `frontend/src/pages/AnalysisDetails.jsx`, `frontend/src/pages/Analytics.jsx`, `frontend/src/components/dashboard/StatCard.jsx`, `frontend/src/components/results/PredictionDistribution.jsx`, `frontend/src/components/results/ProbabilityChart.jsx`, `backend/app/api/statistics.py`, `backend/app/api/history.py`, `backend/app/ml/prediction_normalizer.py`
- **Tech Stack:** FastAPI, SQLAlchemy, SQLite, Recharts.
- **Unified Counting Logic (`prediction_normalizer.py`):**
  - **Signal Model:** Only canonical code `NORM` (`Normal`) is counted as Normal.
  - **Image Model:** Only canonical code `N` (`Normal Beat`) is counted as Normal (`L`, `R`, `e`, `j` are grouped under benign/conduction variants in pattern interpretation, not counted as `Normal Beat` in Dashboard/Analytics normal totals).
- **Details:** Tracks total analyses, signal vs. image pipeline mix, normal vs. abnormal ratio, average confidence, average processing time, daily trend chart, and searchable/filterable paginated history.

### 3.6 Interactive 3D Heart Explorer
- **Files:** `frontend/src/pages/HeartExplorer.jsx`, `frontend/src/components/heart3d/GlassHeartScene.jsx`, `frontend/src/components/heart3d/SyncedECGTrace.jsx`, `frontend/src/utils/heartAnatomyData.js`, `frontend/src/utils/heartGeometry.js`
- **Tech Stack:** Three.js, `@react-three/fiber`, `@react-three/drei`, Tailwind CSS, HTML5 Canvas/SVG.
- **Details:**
  - Procedural translucent glass myocardium (`MeshPhysicalMaterial`) exposing **19 interactive structures**:
    - 4 Chambers (`Right Atrium`, `Right Ventricle`, `Left Atrium`, `Left Ventricle`)
    - 5 Great Vessels (`Aorta`, `Pulmonary Artery`, `Superior Vena Cava`, `Inferior Vena Cava`, `Pulmonary Veins`)
    - 4 Heart Valves (`Tricuspid`, `Pulmonary`, `Mitral`, `Aortic`)
    - 1 Septum (`Interventricular Septum`)
    - 5 Conduction Structures (`SA Node`, `AV Node`, `Bundle of His`, `Bundle Branches`, `Purkinje Fibers`)
  - Synchronizes 5 electrical conduction stages (`P Wave`, `PR Interval`, `QRS Complex`, `ST Segment`, `T Wave`) with animated 3D conduction pulses, cardiac wall contraction, blood-flow particles, smooth camera focus transitions, and Play/Pause/Restart/stage-jump controls.

### 3.7 Live ECG Simulator
- **Files:** `frontend/src/pages/LiveECGSimulator.jsx`, `frontend/src/components/ecg/LiveECGMonitor.jsx`, `frontend/src/utils/ecgSimulator.js`
- **Tech Stack:** React, high-DPI HTML5 `<canvas>` (`requestAnimationFrame` with ref-driven state), Gaussian-basis waveform synthesizer.
- **Details:** Real-time right-to-left scrolling ICU-style ECG monitor supporting 4 rhythm modes (`Normal Sinus Rhythm`, `Sinus Bradycardia`, `Sinus Tachycardia`, `Sample Abnormal Pattern` with periodic PVCs), dynamic BPM slider (`40–180`), speed controls (`0.5×`, `1×`, `1.5×`, `2×`), Play/Pause/Reset, beat pulse indicator, and annotated P-PR-QRS-ST-T educational legend.

### 3.8 Model Information Page
- **Files:** `frontend/src/pages/ModelInfo.jsx`, `backend/app/api/model.py`
- **Details:** Queries `/api/model/info`, `/api/model/image-info`, and `/api/model/status` to render live model load state (`signal_model`, `image_model`, `ecg_gate`), compute device (`cpu`/`cuda`), `ECGCNN` parameters & input config, and `EfficientNet-B0` 15-class image preprocessing & class mapping.

---

## 4. Backend API Reference (`backend/app/main.py`)

| Group | Method & Path | Description |
| :--- | :--- | :--- |
| **Root / Health** | `GET /` | Service metadata |
| **Root / Health** | `GET /api/health` | Backend health, compute device, signal & image model load status |
| **Model** | `GET /api/model/info` | `ECGCNN` architecture parameters, thresholds, preprocessing config |
| **Model** | `GET /api/model/image-info` | `EfficientNet-B0` classes, input dimensions, `ecg_gate_enabled` |
| **Model** | `GET /api/model/status` | Live load status for `signal_model`, `image_model`, and `ecg_gate` |
| **ECG Signal** | `POST /api/ecg/analyze` (alias `/api/ecg/upload`) | Upload 12-lead ECG file(s), run `ECGCNN` + Integrated Gradients, save to SQLite |
| **ECG Signal** | `GET /api/ecg/samples` | List pre-loaded PTB-XL sample recordings with sparkline previews |
| **ECG Signal** | `POST /api/ecg/samples/{sample_id}/analyze` | Run live `ECGCNN` inference on a demo recording |
| **ECG Signal** | `GET /api/ecg/{analysis_id}` | Fetch saved analysis record |
| **ECG Signal** | `DELETE /api/ecg/{analysis_id}` | Delete analysis record |
| **ECG Signal** | `GET /api/ecg/report/{analysis_id}` | Download ReportLab PDF report |
| **ECG Signal** | `POST /api/ecg/{analysis_id}/summary` | Generate structured non-diagnostic text summary |
| **ECG Image** | `POST /api/ecg-image/analyze` | Validate via `ECGGateNet`, run `EfficientNet-B0`, interpret & save |
| **ECG Image** | `GET /api/ecg-image/samples` | List demo ECG images |
| **ECG Image** | `GET /api/ecg-image/samples/{sample_id}/preview` | Serve sample ECG image preview |
| **ECG Image** | `POST /api/ecg-image/samples/{sample_id}/analyze` | Run live inference on a sample ECG image |
| **ECG Image** | `GET /api/ecg-image/{analysis_id}` | Fetch enriched image analysis record |
| **ECG Image** | `GET /api/ecg-image/{analysis_id}/image` | Serve uploaded ECG image file |
| **ECG Image** | `GET /api/ecg-image/report/{analysis_id}` | Download ReportLab PDF image analysis report |
| **ECG Image** | `POST /api/ecg-image/{analysis_id}/summary` | Generate structured non-diagnostic image summary |
| **History & Stats** | `GET /api/ecg/history` | Paginated, searchable, filterable history (`signal`/`image`, class, sort) |
| **History & Stats** | `GET /api/statistics` | Aggregated totals, Normal/Abnormal counts, average confidence/time, trends |

---

## 5. Verification Status

- **Backend Automated Test Suite (`pytest backend/tests -q`):** `94 passed` (`test_api.py`, `test_ml.py`, `test_clinical_interpretation.py`, `test_feature_extraction.py`, `test_prediction_normalizer.py`, `test_safety_validator.py`, `test_statistics.py`), including positive and negative API tests verifying `ECGGateNet` rejects non-ECG portraits/selfies and random noise with HTTP `400`.
- **Frontend Production Build (`npm --prefix frontend run build`):** Built cleanly with Vite (`3197 modules transformed`, exit code `0`).

---

## 6. College Expo Presentation Script & Judge Q&A

### Recommended 5–7 Minute Presentation Flow

1. **Problem & Motivation (30–45 sec)**
   - Cardiovascular disease is a leading cause of global mortality, yet interpreting 12-lead ECGs takes expertise, and learners struggle to connect abstract waveforms (`P`, `QRS`, `ST`, `T`) with physical cardiac anatomy.
   - **CardioSense AI** brings together automated dual-pipeline deep learning screening, explainable attribution, live waveform simulation, and interactive 3D anatomy in one browser-based platform.

2. **Architecture & Dual-Model Deep Learning (1.5 min)**
   - **Signal Pipeline (`ECGCNN`):** Built for raw 12-lead recordings (`12 × 1000 @ 100 Hz`), using Butterworth `0.5–40 Hz` bandpass filtering, per-lead z-score normalization, 4 1D-CNN blocks, validation-tuned thresholds across 5 PTB-XL superclasses, and **Integrated Gradients** to highlight which leads and time windows drove the decision.
   - **Image Pipeline (`ECGGateNet` + `EfficientNet-B0`):** Standard image classifiers force *any* photo—even a selfie—into an ECG category due to closed-set softmax. We solved this by building **ECGGateNet**, a binary CNN + 24-feature morphological/spectral gate that verifies thin waveform continuity, paper/monitor polarity, FFT grid periodicity, and chroma before passing valid ECG scans to `EfficientNet-B0` (15 beat subclasses grouped into 5 categories).

3. **Live Walkthrough (2.5 min)**
   - **Analyze ECG (`/analyze`):** Run a 1-click sample from the Demo Gallery, plus demonstrate uploading a non-ECG image to show `ECGGateNet` blocking invalid inputs live.
   - **Results (`/results/:id`):** Inspect the interactive Plotly 12-lead waveform, toggle Integrated Gradients importance, and download a generated PDF report.
   - **Dashboard & Analytics (`/dashboard`, `/analytics`):** Highlight real SQLite telemetry and normalized Normal vs. Abnormal counting across both models.
   - **3D Heart Explorer (`/heart-explorer`):** Rotate the translucent glass heart, click the **SA Node** or **Left Ventricle**, and show electrical impulses propagating in sync with the P-QRS-T ECG wave.
   - **Live ECG Simulator (`/simulator`):** Switch between Normal Sinus, Tachycardia, and Simulated PVC Abnormal Pattern while adjusting BPM and sweep speed.

### Anticipated Judge Q&A

- **Q: Is this a medical diagnostic tool?**
  - **A:** No. It is strictly a research, educational, and decision-support prototype. All predictions include pattern-similarity framing, emergency caveats, and non-diagnostic language enforced by `SafetyValidator`.
- **Q: Why use two separate models instead of one?**
  - **A:** Clinical ECGs arrive either as multi-channel time-series recordings (`.hea/.dat`, `.csv`, `.mat`, `.npy`) or as visual printouts/scans (`.png`, `.jpg`). Using a 1D CNN (`ECGCNN`) for time-series signals and a 2D CNN (`EfficientNet-B0`) for images preserves the native strengths and preprocessing fidelity of each modality without ever mixing incompatible predictions.
- **Q: How did you stop the image classifier from predicting ECG diseases on normal photos?**
  - **A:** By placing `ECGGateNet` in front of `EfficientNet-B0`. It combines visual convolutional features (`128×128`) with 24 handcrafted ECG domain invariants (adaptive stroke sparsity, horizontal trace continuity, QRS spike prominence, 2D FFT axial energy, and skin/photo chroma) to reject non-ECG uploads with HTTP `400` before inference runs.
- **Q: How do you ensure Normal vs. Abnormal statistics stay accurate across two different label sets?**
  - **A:** `prediction_normalizer.py` normalizes predictions centrally: only `NORM` counts as normal for 12-lead signals, and only `N` (`Normal Beat`) counts as normal for ECG images.
