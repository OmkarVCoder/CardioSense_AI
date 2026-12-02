import sys
import os
import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from app.main import app


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


def test_health(client):
    res = client.get("/api/health")
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "ok"
    assert "model_loaded" in data


def test_model_info(client):
    res = client.get("/api/model/info")
    assert res.status_code == 200
    data = res.json()
    assert data["model_name"] == "ECGCNN"
    assert data["input_shape"] == [12, 1000]
    assert len(data["classes"]) == 5


def test_model_status(client):
    res = client.get("/api/model/status")
    assert res.status_code == 200
    data = res.json()
    assert "signal_model" in data
    assert "image_model" in data
    assert "loaded" in data["signal_model"]
    assert "loaded" in data["image_model"]
    assert data["signal_model"]["loaded"] is True


def test_statistics_empty(client):
    res = client.get("/api/statistics")
    assert res.status_code == 200
    data = res.json()
    assert data["total_analyses"] >= 0


def test_history_empty(client):
    res = client.get("/api/ecg/history")
    assert res.status_code == 200
    data = res.json()
    assert "items" in data
    assert "total" in data


def test_upload_invalid_file(client):
    res = client.post(
        "/api/ecg/analyze",
        files={"files": ("test.txt", b"not an ecg", "text/plain")},
    )
    assert res.status_code in [400, 500]


def test_upload_empty_file(client):
    res = client.post(
        "/api/ecg/analyze",
        files={"files": ("empty.csv", b"", "text/csv")},
    )
    assert res.status_code in [400, 500]


def test_root(client):
    res = client.get("/")
    assert res.status_code == 200
    assert "CardioSense" in res.json()["name"]


def test_docs(client):
    res = client.get("/docs")
    assert res.status_code == 200


def _make_test_image_bytes(width=480, height=240):
    import io
    import numpy as np
    from PIL import Image, ImageDraw

    canvas = np.full((height, width, 3), (255, 248, 248), dtype=np.uint8)
    for x in range(0, width, 6):
        canvas[:, x] = (252, 215, 215)
    for y in range(0, height, 6):
        canvas[y, :] = (252, 215, 215)
    for x in range(0, width, 30):
        canvas[:, x] = (244, 165, 165)
    for y in range(0, height, 30):
        canvas[y, :] = (244, 165, 165)

    t = np.linspace(0.0, 4.0, width)
    sig = np.zeros_like(t)
    for bt in [0.55, 1.45, 2.35, 3.25]:
        sig += 0.12 * np.exp(-((t - (bt - 0.16)) ** 2) / (2 * 0.028 ** 2))
        sig -= 0.14 * np.exp(-((t - (bt - 0.025)) ** 2) / (2 * 0.012 ** 2))
        sig += 1.00 * np.exp(-((t - bt) ** 2) / (2 * 0.014 ** 2))
        sig -= 0.22 * np.exp(-((t - (bt + 0.028)) ** 2) / (2 * 0.013 ** 2))
        sig += 0.24 * np.exp(-((t - (bt + 0.22)) ** 2) / (2 * 0.050 ** 2))

    pil = Image.fromarray(canvas, "RGB")
    draw = ImageDraw.Draw(pil)
    xs = np.arange(width)
    ys = (height * 0.56) - sig * (height * 0.34)
    draw.line(list(zip(xs.tolist(), ys.tolist())), fill=(15, 15, 15), width=2)

    buf = io.BytesIO()
    pil.save(buf, format="PNG")
    return buf.getvalue()


def _make_non_ecg_photo_bytes():
    import io
    import numpy as np
    from PIL import Image, ImageDraw

    w, h = 360, 280
    arr = np.zeros((h, w, 3), dtype=np.uint8)
    arr[:, :] = [205, 165, 145]
    img = Image.fromarray(arr, "RGB")
    draw = ImageDraw.Draw(img)
    draw.ellipse([110, 40, 250, 210], fill=(215, 160, 130))
    draw.ellipse([145, 95, 165, 110], fill=(35, 28, 25))
    draw.ellipse([195, 95, 215, 110], fill=(35, 28, 25))
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=85)
    return buf.getvalue()


def test_image_analyze(client):
    img_bytes = _make_test_image_bytes()
    res = client.post(
        "/api/ecg-image/analyze",
        files={"file": ("ecg.png", img_bytes, "image/png")},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["success"] is True
    assert "analysis_id" in data
    assert len(data["probabilities"]) == 15
    assert data["prediction"] == data["primary_label"]  # prediction is the human-readable label
    assert data["primary_prediction"]  # raw class code
    assert data["primary_label"]
    assert data["dominant_group"] in {
        "Normal", "Supraventricular", "Ventricular", "Fusion", "Other/Unclassifiable",
    }
    assert len(data["subclass_results"]) == 15
    assert len(data["group_probabilities"]) == 5
    assert data["pattern_summary"]
    assert data["recommended_next_steps"]
    assert data["next_steps"]
    assert data["medical_disclaimer"]
    assert data["distribution_verified"] is True


def test_image_subclass_results_structure(client):
    import numpy as np
    img_bytes = _make_test_image_bytes()
    res = client.post(
        "/api/ecg-image/analyze",
        files={"file": ("ecg.png", img_bytes, "image/png")},
    )
    data = res.json()
    results = data["subclass_results"]
    # one row per class, all fields present
    assert {r["raw_class"] for r in results} == set(data["probabilities"].keys())
    for r in results:
        assert r["human_readable_label"]
        assert 0.0 <= r["probability"] <= 1.0
        assert r["group"] in data["group_probabilities"]
        assert abs(r["group_probability"] - data["group_probabilities"][r["group"]]) < 1e-6
    # sorted highest -> lowest
    probs = [r["probability"] for r in results]
    assert probs == sorted(probs, reverse=True)
    # subclass probabilities sum to 1.0 (single normalized distribution)
    assert abs(sum(r["probability"] for r in results) - 1.0) < 1e-2
    # group probabilities aggregate the members
    members = {
        "Normal": {"N", "L", "R", "e", "j"},
        "Supraventricular": {"A", "J", "S", "aa"},
        "Ventricular": {"V", "E"},
        "Fusion": {"F"},
        "Other/Unclassifiable": {"Q", "p", "f"},
    }
    for group, classes in members.items():
        expected = sum(data["probabilities"][c] for c in classes)
        assert abs(data["group_probabilities"][group] - expected) < 1e-6


def test_image_get_analysis(client):
    import numpy as np
    img_bytes = _make_test_image_bytes()
    res = client.post(
        "/api/ecg-image/analyze",
        files={"file": ("ecg.png", img_bytes, "image/png")},
    )
    aid = res.json()["analysis_id"]
    res2 = client.get(f"/api/ecg-image/{aid}")
    assert res2.status_code == 200
    a = res2.json()
    assert a["analysis_type"] == "image"
    assert a["prediction"]
    assert a["primary_label"]
    assert a["dominant_group"]
    assert len(a["subclass_results"]) == 15
    assert a["group_probabilities"]
    assert a["pattern_summary"]
    assert a["recommended_next_steps"]
    assert a["medical_disclaimer"]


def test_image_invalid_file(client):
    res = client.post(
        "/api/ecg-image/analyze",
        files={"file": ("test.txt", b"not an image", "text/plain")},
    )
    assert res.status_code == 400


def test_image_rejects_non_ecg_photo(client):
    photo_bytes = _make_non_ecg_photo_bytes()
    res = client.post(
        "/api/ecg-image/analyze",
        files={"file": ("selfie.jpg", photo_bytes, "image/jpeg")},
    )
    assert res.status_code == 400
    assert "ecg" in res.json()["detail"].lower()


def test_image_rejects_random_noise(client):
    import io
    import numpy as np
    from PIL import Image

    arr = np.random.default_rng(123).integers(0, 256, (240, 320, 3), dtype=np.uint8)
    buf = io.BytesIO()
    Image.fromarray(arr, "RGB").save(buf, format="PNG")

    res = client.post(
        "/api/ecg-image/analyze",
        files={"file": ("noise.png", buf.getvalue(), "image/png")},
    )
    assert res.status_code == 400
    assert "ecg" in res.json()["detail"].lower()


def test_image_model_status(client):
    res = client.get("/api/model/status")
    assert res.status_code == 200
    data = res.json()
    assert "image_model" in data
    assert data["image_model"]["loaded"] is True
    assert "ecg_gate" in data
    assert data["ecg_gate"]["enabled"] is True
    assert data["ecg_gate"]["loaded"] is True


def test_image_model_info(client):
    res = client.get("/api/model/image-info")
    assert res.status_code == 200
    data = res.json()
    assert data["model_name"] == "EfficientNet-B0"
    assert len(data["classes"]) == 15


def test_image_model_unavailable_degrades(client, monkeypatch):
    """When the image model fails to load, the signal pipeline is unaffected."""
    from app.ml.image_model import image_model_loader

    monkeypatch.setattr(image_model_loader, "_model", None)
    monkeypatch.setattr(image_model_loader, "_load_error", "simulated image model failure")
    monkeypatch.setattr(
        image_model_loader, "_config", image_model_loader.get_config(),
    )

    # Health still reports the signal model up, image model down
    health = client.get("/api/health").json()
    assert health["model_loaded"] is True
    assert health["image_model_loaded"] is False

    # Status reflects both
    status = client.get("/api/model/status").json()
    assert status["signal_model"]["loaded"] is True
    assert status["image_model"]["loaded"] is False

    # Signal upload still works
    signal = _make_signal_upload()
    res = client.post("/api/ecg/analyze", files=signal)
    assert res.status_code == 200
    data = res.json()
    assert data["success"] is True
    assert data["prediction"]["confidence"] > 0


def test_image_analyze_errors_when_model_unavailable(client, monkeypatch):
    from app.ml.image_model import image_model_loader

    monkeypatch.setattr(image_model_loader, "_model", None)
    monkeypatch.setattr(image_model_loader, "_load_error", "simulated image model failure")

    img_bytes = _make_test_image_bytes()
    res = client.post(
        "/api/ecg-image/analyze",
        files={"file": ("ecg.png", img_bytes, "image/png")},
    )
    assert res.status_code == 500
    assert "image" in res.json()["detail"].lower()


def _make_signal_upload():
    """A minimal valid 12-lead signal (synthetic) for the signal pipeline."""
    import io
    import numpy as np
    t = np.linspace(0, 10, 1000)
    signal = np.zeros((12, 1000), dtype=np.float64)
    for i in range(12):
        signal[i] = 0.1 * np.sin(2 * np.pi * 1.2 * t) + 0.02 * np.random.default_rng(i).standard_normal(1000)
    buf = io.BytesIO()
    np.save(buf, signal)
    return {"files": ("synthetic.npy", buf.getvalue(), "application/octet-stream")}


def test_list_signal_samples(client):
    res = client.get("/api/ecg/samples")
    assert res.status_code == 200
    samples = res.json()["samples"]
    assert len(samples) >= 4
    sample_ids = {s["id"] for s in samples}
    assert {"00001_lr", "06005_lr"}.issubset(sample_ids)
    assert len(samples[0]["preview"]) > 0


def test_analyze_signal_sample(client):
    res = client.post("/api/ecg/samples/06005_lr/analyze?skip_interpretation=true")
    assert res.status_code == 200
    data = res.json()
    assert data["success"] is True
    assert data["analysis_id"] is not None
    assert data["prediction"]["prediction_code"] == "STTC"


def test_analyze_signal_sample_not_found(client):
    res = client.post("/api/ecg/samples/nonexistent_record/analyze")
    assert res.status_code == 404


def test_list_and_analyze_image_samples(client):
    res = client.get("/api/ecg-image/samples")
    assert res.status_code == 200
    samples = res.json()["samples"]
    assert len(samples) >= 2
    first_id = samples[0]["id"]

    prev = client.get(f"/api/ecg-image/samples/{first_id}/preview")
    assert prev.status_code == 200
    assert prev.headers["content-type"].startswith("image/")

    run = client.post(f"/api/ecg-image/samples/{first_id}/analyze")
    assert run.status_code == 200
    body = run.json()
    assert body["success"] is True
    assert body["analysis_id"] is not None
    assert len(body["probabilities"]) == 15


def test_image_sample_not_found(client):
    res = client.post("/api/ecg-image/samples/missing_sample/analyze")
    assert res.status_code == 404
