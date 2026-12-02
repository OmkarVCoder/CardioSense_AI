import os
import sqlite3
from pathlib import Path
from datetime import datetime

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.database.database import SessionLocal
from app.database.models import ECGAnalysis
from app.ml.prediction_normalizer import (
    compute_analysis_statistics,
    is_normal_classification,
    normalize_analysis_classification,
)


@pytest.fixture
def client():
    with TestClient(app) as c:
        yield c


def _insert_record(**kwargs):
    db = SessionLocal()
    try:
        defaults = {
            "analysis_type": "signal",
            "file_name": "sample.hea",
            "prediction": "Normal",
            "prediction_code": "NORM",
            "confidence": 0.9,
            "probabilities": {"Normal": 0.9},
            "model_version": "1.0",
            "processing_time": 0.05,
        }
        defaults.update(kwargs)
        rec = ECGAnalysis(**defaults)
        db.add(rec)
        db.commit()
        db.refresh(rec)
        return rec.id
    finally:
        db.close()


def test_empty_statistics(client):
    res = client.get("/api/statistics")
    assert res.status_code == 200
    data = res.json()
    assert data["total_analyses"] == 0
    assert data["normal_count"] == 0
    assert data["abnormal_count"] == 0
    assert data["signal_count"] == 0
    assert data["image_count"] == 0
    assert len(data["signal_distribution"]) == 5
    assert len(data["image_distribution"]) == 15
    assert data["trend_data"] == []


def test_signal_normal_counting(client):
    """Test Case 1: Signal NORM counts as Normal."""
    _insert_record(
        analysis_type="signal",
        file_name="sig_norm.hea",
        prediction="Normal",
        prediction_code="NORM",
        probabilities={"Normal": 0.95},
    )
    data = client.get("/api/statistics").json()
    assert data["total_analyses"] == 1
    assert data["signal_count"] == 1
    assert data["image_count"] == 0
    assert data["normal_count"] == 1
    assert data["abnormal_count"] == 0
    assert data["prediction_distribution"]["Normal"] == 1
    norm_entry = next(x for x in data["signal_distribution"] if x["code"] == "NORM")
    assert norm_entry["count"] == 1
    assert norm_entry["percentage"] == 100.0


def test_image_normal_beat_counting(client):
    """Test Case 2: Image N ('Normal Beat') counts as Normal."""
    _insert_record(
        analysis_type="image",
        file_name="img_norm.png",
        prediction="Normal Beat",
        prediction_code="N",
        probabilities={"N": 0.88},
    )
    data = client.get("/api/statistics").json()
    assert data["total_analyses"] == 1
    assert data["signal_count"] == 0
    assert data["image_count"] == 1
    assert data["normal_count"] == 1
    assert data["abnormal_count"] == 0
    assert data["image_prediction_distribution"]["Normal Beat"] == 1
    n_entry = next(x for x in data["image_distribution"] if x["code"] == "N")
    assert n_entry["count"] == 1
    assert n_entry["percentage"] == 100.0


def test_image_abnormal_beat_counting(client):
    """Test Case 3: Image V ('Ventricular Premature Beat (PVC)') counts as Abnormal."""
    _insert_record(
        analysis_type="image",
        file_name="img_pvc.png",
        prediction="Ventricular Premature Beat (PVC)",
        prediction_code="V",
        probabilities={"V": 0.82},
    )
    data = client.get("/api/statistics").json()
    assert data["total_analyses"] == 1
    assert data["image_count"] == 1
    assert data["normal_count"] == 0
    assert data["abnormal_count"] == 1
    assert data["image_prediction_distribution"]["Ventricular Premature Beat (PVC)"] == 1
    v_entry = next(x for x in data["image_distribution"] if x["code"] == "V")
    assert v_entry["count"] == 1


def test_signal_abnormal_counting(client):
    """Test Case 4: Signal MI counts as Abnormal."""
    _insert_record(
        analysis_type="signal",
        file_name="sig_mi.hea",
        prediction="Myocardial Infarction",
        prediction_code="MI",
        probabilities={"Myocardial Infarction": 0.91},
    )
    data = client.get("/api/statistics").json()
    assert data["total_analyses"] == 1
    assert data["signal_count"] == 1
    assert data["normal_count"] == 0
    assert data["abnormal_count"] == 1
    assert data["prediction_distribution"]["Myocardial Infarction"] == 1
    mi_entry = next(x for x in data["signal_distribution"] if x["code"] == "MI")
    assert mi_entry["count"] == 1


def test_combined_statistics_and_strict_normal_rules(client):
    """Test Case 5 & 6: Combined totals, strict L/R/e/j exclusion, case-sensitivity, trend."""
    _insert_record(
        analysis_type="signal",
        prediction="Normal",
        prediction_code="NORM",
        all_predictions={"Normal": True, "ST/T Changes": True},
        created_at=datetime(2026, 11, 25, 10, 0, 0),
    )
    _insert_record(
        analysis_type="signal",
        prediction="Myocardial Infarction",
        prediction_code="MI",
        all_predictions={"Myocardial Infarction": True},
        created_at=datetime(2026, 11, 25, 12, 0, 0),
    )
    _insert_record(
        analysis_type="image",
        prediction="Normal Beat",
        prediction_code="N",
        created_at=datetime(2026, 11, 26, 9, 0, 0),
    )
    # L, R, e, j belong to the higher-level 'Normal' group in image_interpretation
    # but MUST NOT be counted as Normal Beat in dashboard KPIs.
    for code, label in [
        ("L", "Left Bundle Branch Block Beat"),
        ("R", "Right Bundle Branch Block Beat"),
        ("e", "Atrial Escape Beat"),
        ("j", "Junctional Escape Beat"),
        ("E", "Ventricular Escape Beat"),
        ("J", "Junctional Premature Beat"),
    ]:
        _insert_record(
            analysis_type="image",
            prediction=label,
            prediction_code=code,
            created_at=datetime(2026, 11, 26, 11, 0, 0),
        )

    data = client.get("/api/statistics").json()
    assert data["total_analyses"] == 9
    assert data["signal_count"] == 2
    assert data["image_count"] == 7
    assert data["normal_count"] == 2  # only NORM + N
    assert data["abnormal_count"] == 7
    assert data["normal_count"] + data["abnormal_count"] == data["total_analyses"]
    assert sum(item["count"] for item in data["signal_distribution"]) == data["signal_count"]
    assert sum(item["count"] for item in data["image_distribution"]) == data["image_count"]

    # Case-sensitive E vs e and J vs j preserved
    e_lower = next(x for x in data["image_distribution"] if x["code"] == "e")
    e_upper = next(x for x in data["image_distribution"] if x["code"] == "E")
    j_lower = next(x for x in data["image_distribution"] if x["code"] == "j")
    j_upper = next(x for x in data["image_distribution"] if x["code"] == "J")
    assert e_lower["count"] == 1 and e_lower["label"] == "Atrial Escape Beat"
    assert e_upper["count"] == 1 and e_upper["label"] == "Ventricular Escape Beat"
    assert j_lower["count"] == 1 and j_lower["label"] == "Junctional Escape Beat"
    assert j_upper["count"] == 1 and j_upper["label"] == "Junctional Premature Beat"

    # Multi-label signal detections counted separately
    assert data["signal_class_detections"]["Normal"] == 1
    assert data["signal_class_detections"]["ST/T Changes"] == 1
    assert data["signal_class_detections"]["Myocardial Infarction"] == 1

    # Trend data
    assert data["trend_data"] == [
        {"date": "2026-11-25", "count": 2},
        {"date": "2026-11-26", "count": 7},
    ]


def test_normalization_edge_cases_no_substring_matching():
    assert is_normal_classification("signal", " norm ", " normal ") is True
    assert is_normal_classification("image", "N", "Normal Beat") is True
    assert is_normal_classification("image", "", "  normal beat ") is True
    assert is_normal_classification("image", "N", "N") is True

    # Must NOT match vague substrings or other Normal-group beats
    assert is_normal_classification("signal", "MI", "Abnormal") is False
    assert is_normal_classification("signal", "", "Not Normal") is False
    assert is_normal_classification("image", "L", "Left Bundle Branch Block Beat") is False
    assert is_normal_classification("image", "R", "Right Bundle Branch Block Beat") is False
    assert is_normal_classification("image", "e", "Atrial Escape Beat") is False
    assert is_normal_classification("image", "j", "Junctional Escape Beat") is False

    norm = normalize_analysis_classification("image", "N", "N")
    assert norm["label"] == "Normal Beat"
    assert norm["is_normal"] is True


def test_existing_database_compatibility_read_only():
    """Test Case 7: Verify existing backend/cardiosense.db records without modifying them."""
    db_path = Path(__file__).resolve().parents[1] / "cardiosense.db"
    if not db_path.exists():
        pytest.skip("Existing backend/cardiosense.db not present")

    conn = sqlite3.connect(f"file:{db_path}?mode=ro", uri=True)
    conn.row_factory = sqlite3.Row
    try:
        rows = conn.execute(
            "SELECT analysis_type, prediction_code, prediction, confidence, processing_time, "
            "all_predictions, image_path, created_at FROM ecg_analyses"
        ).fetchall()
    finally:
        conn.close()

    if not rows:
        pytest.skip("Existing backend/cardiosense.db has no records")

    records = [dict(r) for r in rows]
    stats = compute_analysis_statistics(records)

    assert stats["total_analyses"] == len(records)
    assert stats["signal_count"] + stats["image_count"] == stats["total_analyses"]
    assert stats["normal_count"] + stats["abnormal_count"] == stats["total_analyses"]
    assert sum(x["count"] for x in stats["signal_distribution"]) == stats["signal_count"]
    assert sum(x["count"] for x in stats["image_distribution"]) == stats["image_count"]
    # Verify any image 'N' / 'Normal Beat' records in existing DB are counted as normal
    expected_normal = sum(
        1
        for r in records
        if (r["analysis_type"] == "signal" and r["prediction_code"] == "NORM")
        or (r["analysis_type"] == "image" and r["prediction_code"] == "N")
    )
    assert stats["normal_count"] == expected_normal
