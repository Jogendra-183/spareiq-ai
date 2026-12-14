from __future__ import annotations

from typing import Any, Dict, List, Optional

from fastapi import FastAPI, File, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from app.config import MAX_UPLOAD_BYTES
from app.services import dataset_service, prediction_service, preprocessing_service, training_service

app = FastAPI(
    title="SpareIQ AI Machine Learning Engine",
    version="1.0.0",
    description="Dataset-driven Scikit-learn, XGBoost, and K-Means ML training & prediction component for SpareIQ AI.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://127.0.0.1:8080", "http://localhost:8080"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup() -> None:
    dataset_service.ensure_sample_dataset_registered()


class PreprocessRequest(BaseModel):
    datasetId: str
    taskType: str = "DEMAND_FORECASTING"
    features: Optional[List[str]] = None
    scaleNumeric: bool = True


class TrainingStartRequest(BaseModel):
    datasetId: str
    taskType: str = "DEMAND_FORECASTING"
    targetColumn: Optional[str] = None
    features: Optional[List[str]] = None
    algorithms: Optional[List[str]] = None
    hyperparameters: Optional[Dict[str, Any]] = None
    scaleNumeric: bool = True
    trainSplitRatio: float = 0.78
    autoActivate: bool = True


class PredictRequest(BaseModel):
    datasetId: Optional[str] = None
    horizonMonths: int = 1


@app.get("/ml/health")
def health() -> Dict[str, Any]:
    return {
        "status": "UP",
        "service": "SpareIQ Python ML Engine",
        "xgboostAvailable": training_service.HAS_XGBOOST,
        "datasetsCount": len(dataset_service.list_datasets()),
        "modelsCount": len(training_service.list_models(include_archived=False)),
    }


@app.post("/ml/datasets/upload")
async def upload_dataset(file: UploadFile = File(...)) -> Dict[str, Any]:
    data = await file.read()
    if not data:
        raise HTTPException(status_code=400, detail="Uploaded file is empty")
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Uploaded dataset exceeds 25MB limit")
    try:
        return dataset_service.register_dataset_from_bytes(data, file.filename or "dataset.xlsx")
    except ValueError as ex:
        raise HTTPException(status_code=400, detail=str(ex))


@app.get("/ml/datasets")
def list_datasets() -> List[Dict[str, Any]]:
    dataset_service.ensure_sample_dataset_registered()
    return dataset_service.list_datasets()


@app.get("/ml/datasets/{dataset_id}/preview")
def preview_dataset(
    dataset_id: str,
    sheet: Optional[str] = Query(default=None),
    limit: int = Query(default=25, ge=1, le=200),
) -> Dict[str, Any]:
    try:
        return dataset_service.get_dataset_preview(dataset_id, sheet=sheet, limit=limit)
    except FileNotFoundError as ex:
        raise HTTPException(status_code=404, detail=str(ex))


@app.get("/ml/datasets/{dataset_id}/profile")
def profile_dataset(dataset_id: str) -> Dict[str, Any]:
    try:
        return dataset_service.get_dataset_profile(dataset_id)
    except FileNotFoundError as ex:
        raise HTTPException(status_code=404, detail=str(ex))


@app.post("/ml/preprocessing/analyze")
def analyze_preprocessing(req: PreprocessRequest) -> Dict[str, Any]:
    try:
        return preprocessing_service.analyze_preprocessing(req.datasetId, req.taskType)
    except (FileNotFoundError, ValueError) as ex:
        raise HTTPException(status_code=400, detail=str(ex))


@app.post("/ml/preprocessing/execute")
def execute_preprocessing(req: PreprocessRequest) -> Dict[str, Any]:
    try:
        return preprocessing_service.execute_preprocessing(
            req.datasetId, req.taskType, req.features, req.scaleNumeric
        )
    except (FileNotFoundError, ValueError) as ex:
        raise HTTPException(status_code=400, detail=str(ex))


@app.post("/ml/training/start")
def start_training(req: TrainingStartRequest) -> Dict[str, Any]:
    try:
        return training_service.start_training_job(req.model_dump())
    except (FileNotFoundError, ValueError) as ex:
        raise HTTPException(status_code=400, detail=str(ex))


@app.get("/ml/training/{job_id}/status")
def training_status(job_id: str) -> Dict[str, Any]:
    try:
        return training_service.get_job_status(job_id)
    except FileNotFoundError as ex:
        raise HTTPException(status_code=404, detail=str(ex))


@app.get("/ml/training/{job_id}/results")
def training_results(job_id: str) -> Dict[str, Any]:
    try:
        return training_service.get_job_results(job_id)
    except FileNotFoundError as ex:
        raise HTTPException(status_code=404, detail=str(ex))


@app.get("/ml/models")
def list_models(
    taskType: Optional[str] = Query(default=None),
    includeArchived: bool = Query(default=True),
) -> List[Dict[str, Any]]:
    return training_service.list_models(task_type=taskType, include_archived=includeArchived)


@app.get("/ml/models/{model_id}")
def get_model(model_id: str) -> Dict[str, Any]:
    try:
        return training_service.get_model_detail(model_id)
    except FileNotFoundError as ex:
        raise HTTPException(status_code=404, detail=str(ex))


@app.post("/ml/models/{model_id}/activate")
def activate_model(model_id: str) -> Dict[str, Any]:
    try:
        return training_service.activate_model(model_id)
    except FileNotFoundError as ex:
        raise HTTPException(status_code=404, detail=str(ex))


@app.post("/ml/models/{model_id}/archive")
def archive_model(model_id: str) -> Dict[str, Any]:
    try:
        return training_service.archive_model(model_id)
    except FileNotFoundError as ex:
        raise HTTPException(status_code=404, detail=str(ex))


@app.post("/ml/models/{model_id}/retrain")
def retrain_model(model_id: str) -> Dict[str, Any]:
    try:
        return training_service.retrain_model(model_id)
    except FileNotFoundError as ex:
        raise HTTPException(status_code=404, detail=str(ex))


@app.post("/ml/predict/demand")
def predict_demand(req: PredictRequest) -> Dict[str, Any]:
    try:
        return prediction_service.predict_demand(req.datasetId, req.horizonMonths)
    except (FileNotFoundError, ValueError) as ex:
        raise HTTPException(status_code=400, detail=str(ex))


@app.post("/ml/predict/shortage")
def predict_shortage(req: PredictRequest) -> Dict[str, Any]:
    try:
        return prediction_service.predict_shortage(req.datasetId)
    except (FileNotFoundError, ValueError) as ex:
        raise HTTPException(status_code=400, detail=str(ex))


@app.post("/ml/predict/maintenance")
def predict_maintenance(req: PredictRequest) -> Dict[str, Any]:
    try:
        return prediction_service.predict_maintenance(req.datasetId)
    except (FileNotFoundError, ValueError) as ex:
        raise HTTPException(status_code=400, detail=str(ex))


@app.post("/ml/predict/overstock")
def predict_overstock(req: PredictRequest) -> Dict[str, Any]:
    try:
        return prediction_service.predict_overstock(req.datasetId)
    except (FileNotFoundError, ValueError) as ex:
        raise HTTPException(status_code=400, detail=str(ex))


@app.post("/ml/predict/supplier-risk")
def predict_supplier_risk(req: PredictRequest) -> Dict[str, Any]:
    try:
        return prediction_service.predict_supplier_risk(req.datasetId)
    except (FileNotFoundError, ValueError) as ex:
        raise HTTPException(status_code=400, detail=str(ex))


@app.get("/ml/analytics/summary")
def analytics_summary() -> Dict[str, Any]:
    return prediction_service.get_analytics_summary()


@app.get("/ml/analytics/forecast")
def analytics_forecast() -> Dict[str, Any]:
    return prediction_service.get_analytics_forecast()


@app.get("/ml/analytics/feature-importance")
def analytics_feature_importance(taskType: str = Query(default="DEMAND_FORECASTING")) -> Dict[str, Any]:
    return prediction_service.get_analytics_feature_importance(task_type=taskType)
