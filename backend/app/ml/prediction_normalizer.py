"""
Prediction Normalizer for CardioSense AI
Centralizes signal and image classification normalization, normal/abnormal
classification checks, and statistics aggregation.
"""

from collections import Counter
from typing import Dict, Any, Optional, List, Iterable, Tuple

from app.ml.image_interpretation import SUBCLASS_LABELS, SUBCLASS_ORDER, subclass_group


SIGNAL_CLASS_ORDER: List[str] = ["NORM", "MI", "STTC", "CD", "HYP"]

SIGNAL_CLASS_LABELS: Dict[str, str] = {
    "NORM": "Normal",
    "MI": "Myocardial Infarction",
    "STTC": "ST/T Changes",
    "CD": "Conduction Disturbance",
    "HYP": "Hypertrophy",
}

_SIGNAL_CODE_BY_UPPER: Dict[str, str] = {code.upper(): code for code in SIGNAL_CLASS_ORDER}
_SIGNAL_CODE_BY_LABEL: Dict[str, str] = {
    "normal": "NORM",
    "norm": "NORM",
    "myocardial infarction": "MI",
    "mi": "MI",
    "st/t changes": "STTC",
    "st/t change": "STTC",
    "sttc": "STTC",
    "conduction disturbance": "CD",
    "cd": "CD",
    "hypertrophy": "HYP",
    "hyp": "HYP",
}

_IMAGE_EXACT_CODES = set(SUBCLASS_ORDER)
_IMAGE_CODE_BY_LABEL: Dict[str, str] = {
    label.lower(): code for code, label in SUBCLASS_LABELS.items()
}
_IMAGE_CODE_BY_LABEL.update({
    "ventricular premature beat": "V",
    "pvc": "V",
    "lbbb": "L",
    "rbbb": "R",
})


def _clean_text(value: Optional[str]) -> str:
    if not value or not isinstance(value, str):
        return ""
    return " ".join(value.strip().split())


def _infer_model_type(
    analysis_type: Optional[str],
    prediction_code: Optional[str],
    prediction: Optional[str],
    image_path: Optional[str] = None,
) -> str:
    cleaned_type = _clean_text(analysis_type).lower()
    if cleaned_type in ("signal", "image"):
        return cleaned_type
    if image_path:
        return "image"

    code = _clean_text(prediction_code)
    label = _clean_text(prediction).lower()
    if code in _IMAGE_EXACT_CODES or label in _IMAGE_CODE_BY_LABEL:
        return "image"
    return "signal"


def normalize_analysis_classification(
    analysis_type: Optional[str],
    prediction_code: Optional[str],
    prediction: Optional[str],
    image_path: Optional[str] = None,
) -> Dict[str, Any]:
    """Normalize an analysis record's primary prediction across signal & image models.

    Normal counting rules (strict, no vague substring matching):
    - Signal model: ONLY canonical code 'NORM' (label 'Normal') is normal.
    - Image model: ONLY canonical code 'N' (label 'Normal Beat') is normal.
      Image classes L, R, e, j belong to the higher-level 'Normal' group in
      image_interpretation, but are NOT counted as Normal Beat.
    """
    model_type = _infer_model_type(analysis_type, prediction_code, prediction, image_path=image_path)
    raw_code = _clean_text(prediction_code)
    raw_label = _clean_text(prediction)

    if model_type == "image":
        canonical_code = None
        if raw_code in _IMAGE_EXACT_CODES:
            canonical_code = raw_code
        elif raw_label in _IMAGE_EXACT_CODES:
            canonical_code = raw_label
        elif raw_label.lower() in _IMAGE_CODE_BY_LABEL:
            canonical_code = _IMAGE_CODE_BY_LABEL[raw_label.lower()]
        elif raw_code.lower() in _IMAGE_CODE_BY_LABEL:
            canonical_code = _IMAGE_CODE_BY_LABEL[raw_code.lower()]

        if canonical_code:
            canonical_label = SUBCLASS_LABELS[canonical_code]
            is_normal = canonical_code == "N"
        else:
            canonical_code = raw_code or raw_label or "UNKNOWN"
            canonical_label = raw_label or raw_code or "Unknown"
            is_normal = False

        return {
            "model_type": "image",
            "code": canonical_code,
            "label": canonical_label,
            "is_normal": is_normal,
        }

    # Signal model
    canonical_code = None
    if raw_code.upper() in _SIGNAL_CODE_BY_UPPER:
        canonical_code = _SIGNAL_CODE_BY_UPPER[raw_code.upper()]
    elif raw_label.lower() in _SIGNAL_CODE_BY_LABEL:
        canonical_code = _SIGNAL_CODE_BY_LABEL[raw_label.lower()]
    elif raw_code.lower() in _SIGNAL_CODE_BY_LABEL:
        canonical_code = _SIGNAL_CODE_BY_LABEL[raw_code.lower()]

    if canonical_code:
        canonical_label = SIGNAL_CLASS_LABELS[canonical_code]
        is_normal = canonical_code == "NORM"
    else:
        canonical_code = raw_code.upper() if raw_code else (raw_label or "UNKNOWN")
        canonical_label = raw_label or raw_code or "Unknown"
        is_normal = False

    return {
        "model_type": "signal",
        "code": canonical_code,
        "label": canonical_label,
        "is_normal": is_normal,
    }


def is_normal_classification(
    analysis_type: Optional[str],
    prediction_code: Optional[str],
    prediction: Optional[str],
    image_path: Optional[str] = None,
) -> bool:
    """Return True strictly for signal NORM ('Normal') or image N ('Normal Beat')."""
    return bool(
        normalize_analysis_classification(
            analysis_type=analysis_type,
            prediction_code=prediction_code,
            prediction=prediction,
            image_path=image_path,
        )["is_normal"]
    )


def compute_analysis_statistics(records: Iterable[Any]) -> Dict[str, Any]:
    """Compute dashboard and analytics statistics from ECGAnalysis records."""
    total_analyses = 0
    normal_count = 0
    signal_count = 0
    image_count = 0

    signal_code_counts: Counter = Counter()
    image_code_counts: Counter = Counter()
    legacy_signal_label_counts: Counter = Counter()
    legacy_image_label_counts: Counter = Counter()
    signal_class_detections: Counter = Counter({lbl: 0 for lbl in SIGNAL_CLASS_LABELS.values()})
    overall_label_model_counts: Counter = Counter()

    confidence_values: List[float] = []
    processing_values: List[float] = []
    confidence_buckets: Counter = Counter()
    trend_counts: Counter = Counter()

    for rec in records:
        if isinstance(rec, dict):
            a_type = rec.get("analysis_type")
            p_code = rec.get("prediction_code")
            pred = rec.get("prediction")
            conf = rec.get("confidence")
            proc = rec.get("processing_time")
            all_preds = rec.get("all_predictions")
            img_path = rec.get("image_path")
            created_at = rec.get("created_at")
        else:
            a_type = getattr(rec, "analysis_type", None)
            p_code = getattr(rec, "prediction_code", None)
            pred = getattr(rec, "prediction", None)
            conf = getattr(rec, "confidence", None)
            proc = getattr(rec, "processing_time", None)
            all_preds = getattr(rec, "all_predictions", None)
            img_path = getattr(rec, "image_path", None)
            created_at = getattr(rec, "created_at", None)

        total_analyses += 1
        norm = normalize_analysis_classification(a_type, p_code, pred, image_path=img_path)

        if norm["is_normal"]:
            normal_count += 1

        if norm["model_type"] == "image":
            image_count += 1
            if norm["code"] in SUBCLASS_LABELS:
                image_code_counts[norm["code"]] += 1
            else:
                legacy_image_label_counts[norm["label"]] += 1
        else:
            signal_count += 1
            if norm["code"] in SIGNAL_CLASS_LABELS:
                signal_code_counts[norm["code"]] += 1
            else:
                legacy_signal_label_counts[norm["label"]] += 1

            if isinstance(all_preds, dict):
                for cls_key, detected in all_preds.items():
                    if not detected:
                        continue
                    mapped_code = _SIGNAL_CODE_BY_LABEL.get(_clean_text(cls_key).lower()) or _SIGNAL_CODE_BY_UPPER.get(_clean_text(cls_key).upper())
                    if mapped_code:
                        signal_class_detections[SIGNAL_CLASS_LABELS[mapped_code]] += 1

        overall_label_model_counts[(norm["label"], norm["model_type"])] += 1

        if isinstance(conf, (int, float)):
            c_val = float(conf)
            confidence_values.append(c_val)
            bucket = int(round(c_val * 100, -1))
            confidence_buckets[f"{bucket}-{bucket + 10}%"] += 1

        if isinstance(proc, (int, float)):
            processing_values.append(float(proc))

        if created_at is not None:
            if isinstance(created_at, str):
                date_key = created_at[:10]
            else:
                date_key = created_at.strftime("%Y-%m-%d")
            trend_counts[date_key] += 1

    abnormal_count = total_analyses - normal_count

    signal_distribution: List[Dict[str, Any]] = []
    prediction_distribution: Dict[str, int] = {}
    for code in SIGNAL_CLASS_ORDER:
        label = SIGNAL_CLASS_LABELS[code]
        cnt = int(signal_code_counts.get(code, 0))
        if cnt > 0:
            prediction_distribution[label] = cnt
        signal_distribution.append({
            "code": code,
            "label": label,
            "model_type": "signal",
            "model_label": "Signal Model (ECGCNN)",
            "count": cnt,
            "percentage": round((cnt / signal_count) * 100, 1) if signal_count > 0 else 0.0,
            "total_percentage": round((cnt / total_analyses) * 100, 1) if total_analyses > 0 else 0.0,
            "is_normal": code == "NORM",
        })
    for lbl, cnt in legacy_signal_label_counts.items():
        prediction_distribution[lbl] = prediction_distribution.get(lbl, 0) + int(cnt)

    image_distribution: List[Dict[str, Any]] = []
    image_prediction_distribution: Dict[str, int] = {}
    for code in SUBCLASS_ORDER:
        label = SUBCLASS_LABELS[code]
        cnt = int(image_code_counts.get(code, 0))
        if cnt > 0:
            image_prediction_distribution[label] = cnt
        image_distribution.append({
            "code": code,
            "label": label,
            "model_type": "image",
            "model_label": "Image Model (EfficientNet-B0)",
            "group": subclass_group(code),
            "count": cnt,
            "percentage": round((cnt / image_count) * 100, 1) if image_count > 0 else 0.0,
            "total_percentage": round((cnt / total_analyses) * 100, 1) if total_analyses > 0 else 0.0,
            "is_normal": code == "N",
        })
    for lbl, cnt in legacy_image_label_counts.items():
        image_prediction_distribution[lbl] = image_prediction_distribution.get(lbl, 0) + int(cnt)

    if overall_label_model_counts:
        (most_common_prediction, most_common_model), _ = overall_label_model_counts.most_common(1)[0]
    else:
        most_common_prediction, most_common_model = "N/A", None

    avg_confidence = (sum(confidence_values) / len(confidence_values)) if confidence_values else 0.0
    avg_processing = (sum(processing_values) / len(processing_values)) if processing_values else 0.0

    trend_data = [
        {"date": d, "count": trend_counts[d]}
        for d in sorted(trend_counts.keys())
    ]

    return {
        "total_analyses": total_analyses,
        "normal_count": normal_count,
        "abnormal_count": abnormal_count,
        "signal_count": signal_count,
        "image_count": image_count,
        "average_confidence": round(avg_confidence, 4),
        "prediction_distribution": prediction_distribution,
        "image_prediction_distribution": image_prediction_distribution,
        "signal_distribution": signal_distribution,
        "image_distribution": image_distribution,
        "signal_class_detections": dict(signal_class_detections),
        "confidence_distribution": dict(confidence_buckets),
        "trend_data": trend_data,
        "most_common_prediction": most_common_prediction,
        "most_common_model": most_common_model,
        "average_processing_time": round(avg_processing, 4),
    }


class PredictionNormalizer:
    """Normalizes prediction results across signal and image models."""

    def normalize_signal_prediction(
        self,
        prediction_result: Dict[str, Any],
        detailed_features: Optional[Dict[str, Any]] = None,
        signal_quality: Optional[str] = None,
        clinical_interpretation: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        """Normalize signal prediction result."""
        return {
            "input_type": "ecg_signal",
            "model": prediction_result.get("model_version", "1.0"),
            "primary_prediction": prediction_result.get("prediction", "N/A"),
            "prediction_code": prediction_result.get("prediction_code", "NORM"),
            "confidence": prediction_result.get("confidence", 0.0),
            "probabilities": prediction_result.get("probabilities", {}),
            "all_predictions": prediction_result.get("all_predictions", {}),
            "model_metadata": {
                "model_version": prediction_result.get("model_version", "1.0"),
                "processing_time": prediction_result.get("processing_time", 0.0),
            },
            "existing_interpretation": {
                "detailed_features": detailed_features,
                "signal_quality": signal_quality,
                "clinical_interpretation": clinical_interpretation,
            },
        }

    def normalize_image_prediction(
        self,
        prediction_result: Dict[str, Any],
        interpretation: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        """Normalize image prediction result."""
        interp = interpretation or {}
        return {
            "input_type": "ecg_image",
            "model": prediction_result.get("model_name", "EfficientNet-B0"),
            "primary_prediction": prediction_result.get("prediction", "N/A"),
            "prediction_code": prediction_result.get("prediction_code", "N"),
            "confidence": prediction_result.get("confidence", 0.0),
            "probabilities": prediction_result.get("probabilities", {}),
            "group": interp.get("dominant_group", prediction_result.get("dominant_group")),
            "group_probabilities": interp.get("group_probabilities", prediction_result.get("group_probabilities", {})),
            "subclass_results": interp.get("subclass_results", prediction_result.get("subclass_results", [])),
            "pattern_summary": interp.get("pattern_summary", prediction_result.get("pattern_summary")),
            "recommended_next_steps": interp.get("recommended_next_steps", prediction_result.get("recommended_next_steps", [])),
            "model_metadata": {
                "model_name": prediction_result.get("model_name", "EfficientNet-B0"),
                "model_version": prediction_result.get("model_version", "1.0"),
                "processing_time": prediction_result.get("processing_time", 0.0),
            },
            "existing_interpretation": {
                "detailed_features": None,
                "signal_quality": None,
                "clinical_interpretation": None,
            },
        }

    def normalize_from_analysis_dict(self, analysis: Dict[str, Any]) -> Dict[str, Any]:
        """Normalize from database analysis dictionary."""
        analysis_type = analysis.get("analysis_type", "signal")
        if analysis_type == "image":
            return self.normalize_image_prediction(analysis, interpretation=analysis)
        return self.normalize_signal_prediction(
            analysis,
            detailed_features=analysis.get("detailed_features"),
            signal_quality=analysis.get("signal_quality"),
            clinical_interpretation=analysis.get("clinical_interpretation"),
        )


prediction_normalizer = PredictionNormalizer()
