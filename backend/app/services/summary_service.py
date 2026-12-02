from typing import Dict, Any


class SummaryService:
    def __init__(self):
        self.class_descriptions = {}

    def set_class_descriptions(self, descriptions: Dict[str, str]):
        self.class_descriptions = descriptions

    def generate_summary(self, analysis: Dict[str, Any]) -> str:
        prediction = analysis.get("prediction", "N/A")
        confidence = analysis.get("confidence", 0)
        probabilities = analysis.get("probabilities", {})
        signal_quality = analysis.get("signal_quality", "N/A")
        num_leads = analysis.get("num_leads", "N/A")
        sampling_rate = analysis.get("sampling_rate", "N/A")
        duration = analysis.get("duration", "N/A")
        all_predictions = analysis.get("all_predictions", {})
        model_name = analysis.get("model_name", "ECGCNN")
        is_image = analysis.get("analysis_type") == "image"

        confidence_level = (
            "high" if confidence >= 0.8
            else "moderate" if confidence >= 0.6
            else "low"
        )

        if is_image:
            subclass_results = analysis.get("subclass_results") or []
            group_probs = analysis.get("group_probabilities") or {}
            dominant_group = analysis.get("dominant_group") or "Unknown"

            if subclass_results:
                top = subclass_results[0]
                primary_text = (
                    f"The primary class is {top['human_readable_label']} (class {top['raw_class']}) "
                    f"with {confidence_level} model confidence ({confidence * 100:.1f}%)."
                )
            else:
                primary_text = (
                    f"The primary class is {prediction} with {confidence_level} model confidence "
                    f"({confidence * 100:.1f}%)."
                )

            summary_parts = [
                f"The ECG image was analyzed by CardioSense AI ({model_name} version {analysis.get('model_version', '1.0')}). "
                + primary_text
            ]

            if group_probs:
                dom_desc = ", ".join(
                    f"{g} {p * 100:.1f}%" for g, p in group_probs.items()
                )
                summary_parts.append(
                    f"The dominant higher-level ECG group is {dominant_group}. "
                    f"Group probability distribution: {dom_desc}."
                )

            if subclass_results:
                top_probs = subclass_results[:3]
                probs_text = "; ".join(
                    f"{r['human_readable_label']} at {r['probability'] * 100:.1f}%"
                    for r in top_probs
                )
                summary_parts.append(f"The highest model probabilities were {probs_text}.")

            summary_parts.append(
                "Model confidence reflects how strongly the trained model matches the image to each "
                "class; it is not a clinically calibrated probability and is not a disease or risk "
                "probability."
            )

            summary_parts.append(
                "This summary is generated from the model output and image data only. It is not a "
                "medical diagnosis and does not replace evaluation by a qualified healthcare "
                "professional."
            )
            return " ".join(summary_parts)

        detected = [cls for cls, pred in all_predictions.items() if pred]
        if not detected:
            detected_text = "no abnormal findings"
        else:
            detected_text = ", ".join(detected)

        summary_parts = [
            f"The ECG signal was analyzed by CardioSense AI (model {analysis.get('model_version', '1.0')}). "
            f"The primary finding is {prediction} with {confidence_level} confidence ({confidence * 100:.1f}%)."
        ]

        if all_predictions:
            summary_parts.append(
                f"Across all categories, the model indicates the following: {detected_text}."
            )

        if probabilities:
            top_probs = sorted(probabilities.items(), key=lambda x: x[1], reverse=True)[:2]
            probs_text = "; ".join(f"{cls} at {prob * 100:.1f}%" for cls, prob in top_probs)
            summary_parts.append(f"The highest model probabilities were {probs_text}.")

        summary_parts.append(
            f"The signal spans {duration:.1f} seconds across {num_leads} leads at {sampling_rate} Hz "
            f"with {signal_quality} signal quality."
        )

        description = self.class_descriptions.get(prediction)
        if description:
            summary_parts.append(f"Description: {description}")

        summary_parts.append(
            "This summary is generated from the model output and technical signal data only. "
            "It is not a medical diagnosis and does not replace evaluation by a qualified healthcare professional."
        )

        return " ".join(summary_parts)


summary_service = SummaryService()
