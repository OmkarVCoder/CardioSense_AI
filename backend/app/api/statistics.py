from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database.database import get_db
from app.database.models import ECGAnalysis
from app.database.schemas import StatisticsResponse
from app.ml.prediction_normalizer import compute_analysis_statistics

router = APIRouter(tags=["statistics"])


@router.get("/api/statistics", response_model=StatisticsResponse)
def get_statistics(db: Session = Depends(get_db)):
    rows = db.query(
        ECGAnalysis.analysis_type,
        ECGAnalysis.prediction_code,
        ECGAnalysis.prediction,
        ECGAnalysis.confidence,
        ECGAnalysis.processing_time,
        ECGAnalysis.all_predictions,
        ECGAnalysis.image_path,
        ECGAnalysis.created_at,
    ).all()

    records = [
        {
            "analysis_type": row.analysis_type,
            "prediction_code": row.prediction_code,
            "prediction": row.prediction,
            "confidence": row.confidence,
            "processing_time": row.processing_time,
            "all_predictions": row.all_predictions,
            "image_path": row.image_path,
            "created_at": row.created_at,
        }
        for row in rows
    ]

    stats = compute_analysis_statistics(records)
    return StatisticsResponse(**stats)