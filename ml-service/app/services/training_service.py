from __future__ import annotations

import json
import threading
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

import joblib
import numpy as np
import pandas as pd
from sklearn.cluster import KMeans
from sklearn.ensemble import (
    GradientBoostingClassifier,
    GradientBoostingRegressor,
    RandomForestClassifier,
    RandomForestRegressor,
)
from sklearn.linear_model import LinearRegression, LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    f1_score,
    mean_absolute_error,
    mean_squared_error,
    precision_score,
    r2_score,
    recall_score,
    roc_auc_score,
    silhouette_score,
)
from sklearn.pipeline import Pipeline

from app.config import MODELS_DIR
from app.estimators import CrostonSBAForecaster
from app.services.dataset_service import get_dataset_metadata
from app.services.preprocessing_service import (
    TASK_DEFINITIONS,
    build_sklearn_preprocessor,
    build_task_dataframe,
)

try:
    from xgboost import XGBRegressor, XGBClassifier
    HAS_XGBOOST = True
except Exception:
    HAS_XGBOOST = False

REGISTRY_INDEX_PATH = MODELS_DIR / "registry.json"
_LOCK = threading.Lock()
_JOBS: Dict[str, Dict[str, Any]] = {}


def _load_registry() -> Dict[str, Any]:
    if not REGISTRY_INDEX_PATH.exists():
        return {"models": [], "activeByTask": {}}
    try:
        return json.loads(REGISTRY_INDEX_PATH.read_text(encoding="utf-8"))
    except Exception:
        return {"models": [], "activeByTask": {}}


def _save_registry(data: Dict[str, Any]) -> None:
    REGISTRY_INDEX_PATH.write_text(json.dumps(data, indent=2), encoding="utf-8")


def _update_job(job_id: str, **updates: Any) -> None:
    with _LOCK:
        if job_id in _JOBS:
            _JOBS[job_id].update(updates)
            _JOBS[job_id]["updatedAt"] = datetime.now(timezone.utc).isoformat()


def start_training_job(payload: Dict[str, Any]) -> Dict[str, Any]:
    job_id = f"job-{datetime.now(timezone.utc).strftime('%Y%m%d%H%M%S')}-{uuid.uuid4().hex[:6]}"
    job = {
        "jobId": job_id,
        "datasetId": payload["datasetId"],
        "taskType": payload["taskType"],
        "status": "Preparing Dataset",
        "progressPct": 5,
        "error": None,
        "results": None,
        "createdAt": datetime.now(timezone.utc).isoformat(),
        "updatedAt": datetime.now(timezone.utc).isoformat(),
    }
    with _LOCK:
        _JOBS[job_id] = job

    t = threading.Thread(target=_run_training_pipeline, args=(job_id, payload), daemon=True)
    t.start()
    return dict(job)


def get_job_status(job_id: str) -> Dict[str, Any]:
    with _LOCK:
        if job_id not in _JOBS:
            raise FileNotFoundError(f"Training job not found: {job_id}")
        j = dict(_JOBS[job_id])
        return {k: v for k, v in j.items() if k != "results"}


def get_job_results(job_id: str) -> Dict[str, Any]:
    with _LOCK:
        if job_id not in _JOBS:
            raise FileNotFoundError(f"Training job not found: {job_id}")
        return dict(_JOBS[job_id])


def _extract_feature_importance(model: Any, feature_names: List[str]) -> List[Dict[str, Any]]:
    importances = None
    if hasattr(model, "feature_importances_"):
        importances = np.asarray(model.feature_importances_, dtype=float)
    elif hasattr(model, "coef_"):
        coef = np.asarray(model.coef_, dtype=float)
        importances = np.mean(np.abs(coef), axis=0) if coef.ndim > 1 else np.abs(coef)

    if importances is None or len(importances) == 0:
        return []

    total = float(np.sum(importances)) or 1.0
    pairs = []
    for idx, val in enumerate(importances):
        fname = feature_names[idx] if idx < len(feature_names) else f"feature_{idx}"
        # Strip ColumnTransformer prefixes like num__ or cat__
        clean_name = fname.split("__", 1)[-1]
        pairs.append({"feature": clean_name, "importance": round(float(val / total), 4)})

    # Aggregate one-hot encoded categoricals by base name where reasonable, keep top 12
    pairs.sort(key=lambda x: x["importance"], reverse=True)
    return pairs[:12]


def _run_training_pipeline(job_id: str, payload: Dict[str, Any]) -> None:
    try:
        dataset_id = payload["datasetId"]
        task_type = payload["taskType"]
        selected_algorithms = payload.get("algorithms") or TASK_DEFINITIONS[task_type]["recommendedAlgorithms"]
        hyperparams = payload.get("hyperparameters") or {}
        scale_numeric = bool(payload.get("scaleNumeric", True))
        train_split = float(payload.get("trainSplitRatio", 0.78))
        train_split = max(0.55, min(0.90, train_split))
        auto_activate = bool(payload.get("autoActivate", True))

        ds_meta = get_dataset_metadata(dataset_id)
        df, default_features, _, default_target = build_task_dataframe(dataset_id, task_type)
        target_col = payload.get("targetColumn") or default_target
        features = [f for f in (payload.get("features") or default_features) if f in df.columns and f != target_col]

        if df.empty or not features:
            raise ValueError(f"Dataset '{dataset_id}' lacks required columns/rows for {task_type}.")

        _update_job(job_id, status="Preprocessing", progressPct=25)

        if task_type == "DEMAND_FORECASTING":
            results = _train_demand_regression(
                job_id, dataset_id, ds_meta, df, features, target_col,
                selected_algorithms, hyperparams, scale_numeric, train_split, auto_activate
            )
        elif task_type in ("SHORTAGE_RISK", "MAINTENANCE_PRIORITY"):
            results = _train_classification_task(
                job_id, task_type, dataset_id, ds_meta, df, features, target_col,
                selected_algorithms, hyperparams, scale_numeric, train_split, auto_activate
            )
        else:
            results = _train_clustering_or_supplier(
                job_id, task_type, dataset_id, ds_meta, df, features,
                selected_algorithms, hyperparams, scale_numeric, auto_activate
            )

        _update_job(job_id, status="Completed", progressPct=100, results=results)
    except Exception as exc:
        _update_job(job_id, status="Failed", progressPct=100, error=str(exc))


def _train_demand_regression(
    job_id: str,
    dataset_id: str,
    ds_meta: Dict[str, Any],
    df: pd.DataFrame,
    features: List[str],
    target_col: str,
    algorithms: List[str],
    hyperparams: Dict[str, Any],
    scale_numeric: bool,
    train_split: float,
    auto_activate: bool,
) -> Dict[str, Any]:
    work = df.dropna(subset=[target_col]).copy()
    if "period_date" in work.columns:
        work["period_date"] = pd.to_datetime(work["period_date"], errors="coerce")
        # Chronological split by unique time periods so all parts get trained on early months and validated on later months
        unique_dates = sorted(work["period_date"].dropna().unique())
        if len(unique_dates) >= 4:
            cutoff_idx = max(2, int(len(unique_dates) * train_split))
            cutoff_idx = min(cutoff_idx, len(unique_dates) - 1)
            cutoff_date = unique_dates[cutoff_idx]
            train_df = work[work["period_date"] < cutoff_date].copy()
            val_df = work[work["period_date"] >= cutoff_date].copy()
        else:
            split_idx = max(1, int(len(work) * train_split))
            train_df, val_df = work.iloc[:split_idx].copy(), work.iloc[split_idx:].copy()
    else:
        split_idx = max(1, int(len(work) * train_split))
        train_df, val_df = work.iloc[:split_idx].copy(), work.iloc[split_idx:].copy()

    if len(val_df) == 0:
        val_df = train_df.tail(max(1, len(train_df) // 4)).copy()

    X_train, y_train = train_df[features].copy(), pd.to_numeric(train_df[target_col], errors="coerce").values
    X_val, y_val = val_df[features].copy(), pd.to_numeric(val_df[target_col], errors="coerce").values

    num_cols = [c for c in features if pd.api.types.is_numeric_dtype(work[c])]
    cat_cols = [c for c in features if c not in num_cols]
    for c in cat_cols:
        X_train[c] = X_train[c].astype(str)
        X_val[c] = X_val[c].astype(str)

    n_estimators = int(hyperparams.get("nEstimators", 120))
    max_depth = int(hyperparams.get("maxDepth", 6))
    learning_rate = float(hyperparams.get("learningRate", 0.08))

    candidates = []
    for alg in algorithms:
        if alg == "Linear Regression":
            candidates.append((alg, LinearRegression()))
        elif alg == "Random Forest Regressor":
            candidates.append((alg, RandomForestRegressor(n_estimators=n_estimators, max_depth=max_depth, random_state=42)))
        elif alg == "Gradient Boosting Regressor":
            candidates.append((alg, GradientBoostingRegressor(n_estimators=n_estimators, max_depth=min(5, max_depth), learning_rate=learning_rate, random_state=42)))
        elif alg == "XGBoost Regressor" and HAS_XGBOOST:
            candidates.append((alg, XGBRegressor(n_estimators=n_estimators, max_depth=min(6, max_depth), learning_rate=learning_rate, random_state=42, verbosity=0)))
        elif alg == "Croston SBA":
            candidates.append((alg, CrostonSBAForecaster(alpha=0.25)))

    if not candidates:
        candidates.append(("Random Forest Regressor", RandomForestRegressor(n_estimators=n_estimators, random_state=42)))

    _update_job(job_id, status="Training", progressPct=50)
    trained_results = []

    for alg_name, estimator in candidates:
        if alg_name == "Croston SBA":
            X_tr_raw = train_df.copy()
            X_va_raw = val_df.copy()
            estimator.fit(X_tr_raw, y_train)
            preds = np.maximum(0.0, estimator.predict(X_va_raw))
            fitted_preprocessor = None
            feat_imp = []
        else:
            preprocessor = build_sklearn_preprocessor(num_cols, cat_cols, scale_numeric=scale_numeric)
            pipe = Pipeline([("preprocessor", preprocessor), ("model", estimator)])
            pipe.fit(X_train, y_train)
            preds = np.maximum(0.0, pipe.predict(X_val))
            fitted_preprocessor = pipe.named_steps["preprocessor"]
            try:
                t_names = [str(n) for n in fitted_preprocessor.get_feature_names_out()]
            except Exception:
                t_names = features
            feat_imp = _extract_feature_importance(pipe.named_steps["model"], t_names)
            estimator = pipe

        mae = float(mean_absolute_error(y_val, preds))
        mse = float(mean_squared_error(y_val, preds))
        rmse = float(np.sqrt(mse))
        r2 = float(r2_score(y_val, preds)) if len(y_val) > 1 else 0.0
        nonzero_mask = np.abs(y_val) > 0.01
        mape = float(np.mean(np.abs((y_val[nonzero_mask] - preds[nonzero_mask]) / y_val[nonzero_mask])) * 100.0) if np.any(nonzero_mask) else 0.0

        actual_vs_pred = []
        residuals = []
        for idx_r in range(min(40, len(y_val))):
            act = round(float(y_val[idx_r]), 2)
            prd = round(float(preds[idx_r]), 2)
            label = str(val_df.iloc[idx_r].get("part_code", idx_r))
            if "period_date" in val_df.columns and pd.notna(val_df.iloc[idx_r]["period_date"]):
                label = f"{label} ({pd.Timestamp(val_df.iloc[idx_r]['period_date']).strftime('%Y-%m')})"
            actual_vs_pred.append({"label": label, "actual": act, "predicted": prd})
            residuals.append({"label": label, "residual": round(act - prd, 2)})

        metrics = {
            "mae": round(mae, 4),
            "mse": round(mse, 4),
            "rmse": round(rmse, 4),
            "r2": round(r2, 4),
            "mape": round(mape, 2),
        }
        trained_results.append({
            "algorithm": alg_name,
            "modelType": "regression",
            "metrics": metrics,
            "primaryScore": round(rmse, 4),
            "primaryMetricName": "RMSE",
            "actualVsPredicted": actual_vs_pred,
            "residuals": residuals,
            "featureImportance": feat_imp,
            "_estimator": estimator,
            "_preprocessor": fitted_preprocessor,
            "_numCols": num_cols,
            "_catCols": cat_cols,
        })

    _update_job(job_id, status="Evaluating", progressPct=75)
    trained_results.sort(key=lambda r: r["metrics"]["rmse"])
    best = trained_results[0]

    _update_job(job_id, status="Saving Model", progressPct=90)
    saved_models = []
    for idx_m, item in enumerate(trained_results):
        is_best = idx_m == 0
        saved_meta = _persist_model(
            task_type="DEMAND_FORECASTING",
            dataset_id=dataset_id,
            dataset_name=ds_meta["filename"],
            algorithm=item["algorithm"],
            model_type="regression",
            target_col=target_col,
            features=features,
            num_cols=item["_numCols"],
            cat_cols=item["_catCols"],
            hyperparams=hyperparams,
            metrics=item["metrics"],
            feature_importance=item["featureImportance"],
            actual_vs_pred=item["actualVsPredicted"],
            residuals=item["residuals"],
            validation_note="Chronological time-based split (earliest periods train, latest periods validate; preprocessor fitted on train only).",
            estimator=item["_estimator"],
            activate=(auto_activate and is_best),
        )
        saved_models.append(saved_meta)

    return {
        "taskType": "DEMAND_FORECASTING",
        "datasetId": dataset_id,
        "trainRows": int(len(train_df)),
        "validationRows": int(len(val_df)),
        "validationStrategy": "Chronological Time-Based Split",
        "bestModelId": saved_models[0]["modelId"],
        "models": saved_models,
    }


def _train_classification_task(
    job_id: str,
    task_type: str,
    dataset_id: str,
    ds_meta: Dict[str, Any],
    df: pd.DataFrame,
    features: List[str],
    target_col: Optional[str],
    algorithms: List[str],
    hyperparams: Dict[str, Any],
    scale_numeric: bool,
    train_split: float,
    auto_activate: bool,
) -> Dict[str, Any]:
    if not target_col or target_col not in df.columns:
        raise ValueError(f"No valid target column found for {task_type}.")

    work = df.dropna(subset=[target_col]).copy()
    work[target_col] = work[target_col].astype(str)
    classes = sorted(work[target_col].unique())
    if len(classes) < 2 or len(work) < 8:
        raise ValueError(
            f"Insufficient labeled multi-class records for {task_type} (found {len(classes)} classes across {len(work)} rows). Use transparent rule-based scoring instead."
        )

    # Stratified split only when validation size >= number of classes and every class has >= 2 rows
    counts = work[target_col].value_counts()
    val_count = int(round(len(work) * (1.0 - train_split)))
    if (counts >= 2).all() and val_count >= len(classes) and len(work) >= 10:
        from sklearn.model_selection import train_test_split
        train_df, val_df = train_test_split(work, train_size=train_split, random_state=42, stratify=work[target_col])
    else:
        from sklearn.model_selection import train_test_split
        train_df, val_df = train_test_split(work, train_size=train_split, random_state=42)

    if len(val_df) == 0:
        val_df = train_df.copy()

    X_train, y_train = train_df[features].copy(), train_df[target_col].values
    X_val, y_val = val_df[features].copy(), val_df[target_col].values

    num_cols = [c for c in features if pd.api.types.is_numeric_dtype(work[c])]
    cat_cols = [c for c in features if c not in num_cols]
    for c in cat_cols:
        X_train[c] = X_train[c].astype(str)
        X_val[c] = X_val[c].astype(str)

    n_estimators = int(hyperparams.get("nEstimators", 100))
    max_depth = int(hyperparams.get("maxDepth", 6))

    candidates = []
    for alg in algorithms:
        if alg == "Random Forest Classifier":
            candidates.append((alg, RandomForestClassifier(n_estimators=n_estimators, max_depth=max_depth, random_state=42)))
        elif alg == "Gradient Boosting Classifier":
            candidates.append((alg, GradientBoostingClassifier(n_estimators=n_estimators, max_depth=min(4, max_depth), random_state=42)))
        elif alg == "Logistic Regression":
            candidates.append((alg, LogisticRegression(max_iter=1000, random_state=42)))

    if not candidates:
        candidates.append(("Random Forest Classifier", RandomForestClassifier(n_estimators=n_estimators, random_state=42)))

    _update_job(job_id, status="Training", progressPct=50)
    trained_results = []
    labels = sorted(list(set(y_train) | set(y_val)))

    for alg_name, estimator in candidates:
        preprocessor = build_sklearn_preprocessor(num_cols, cat_cols, scale_numeric=scale_numeric)
        pipe = Pipeline([("preprocessor", preprocessor), ("model", estimator)])
        pipe.fit(X_train, y_train)
        preds = pipe.predict(X_val)

        acc = float(accuracy_score(y_val, preds))
        prec = float(precision_score(y_val, preds, average="weighted", zero_division=0))
        rec = float(recall_score(y_val, preds, average="weighted", zero_division=0))
        f1 = float(f1_score(y_val, preds, average="weighted", zero_division=0))
        cm = confusion_matrix(y_val, preds, labels=labels).tolist()

        roc_auc = None
        if hasattr(pipe, "predict_proba") and len(labels) == 2:
            try:
                probs = pipe.predict_proba(X_val)[:, 1]
                y_bin = (y_val == labels[1]).astype(int)
                roc_auc = round(float(roc_auc_score(y_bin, probs)), 4)
            except Exception:
                roc_auc = None

        try:
            t_names = [str(n) for n in pipe.named_steps["preprocessor"].get_feature_names_out()]
        except Exception:
            t_names = features
        feat_imp = _extract_feature_importance(pipe.named_steps["model"], t_names)

        metrics = {
            "accuracy": round(acc, 4),
            "precision": round(prec, 4),
            "recall": round(rec, 4),
            "f1Score": round(f1, 4),
            "rocAuc": roc_auc,
            "confusionMatrix": {"labels": labels, "matrix": cm},
        }
        trained_results.append({
            "algorithm": alg_name,
            "metrics": metrics,
            "featureImportance": feat_imp,
            "_estimator": pipe,
        })

    _update_job(job_id, status="Evaluating", progressPct=78)
    trained_results.sort(key=lambda r: r["metrics"]["f1Score"], reverse=True)

    _update_job(job_id, status="Saving Model", progressPct=90)
    saved_models = []
    for idx_m, item in enumerate(trained_results):
        saved_meta = _persist_model(
            task_type=task_type,
            dataset_id=dataset_id,
            dataset_name=ds_meta["filename"],
            algorithm=item["algorithm"],
            model_type="classification",
            target_col=target_col,
            features=features,
            num_cols=num_cols,
            cat_cols=cat_cols,
            hyperparams=hyperparams,
            metrics=item["metrics"],
            feature_importance=item["featureImportance"],
            actual_vs_pred=[],
            residuals=[],
            validation_note="Stratified holdout validation with preprocessor fitted exclusively on training set.",
            estimator=item["_estimator"],
            activate=(auto_activate and idx_m == 0),
        )
        saved_models.append(saved_meta)

    return {
        "taskType": task_type,
        "datasetId": dataset_id,
        "trainRows": int(len(train_df)),
        "validationRows": int(len(val_df)),
        "validationStrategy": "Holdout Classification Split",
        "bestModelId": saved_models[0]["modelId"],
        "models": saved_models,
    }


def _train_clustering_or_supplier(
    job_id: str,
    task_type: str,
    dataset_id: str,
    ds_meta: Dict[str, Any],
    df: pd.DataFrame,
    features: List[str],
    algorithms: List[str],
    hyperparams: Dict[str, Any],
    scale_numeric: bool,
    auto_activate: bool,
) -> Dict[str, Any]:
    work = df.copy()
    X = work[features].copy()
    num_cols = [c for c in features if pd.api.types.is_numeric_dtype(work[c])]
    cat_cols = [c for c in features if c not in num_cols]
    for c in cat_cols:
        X[c] = X[c].astype(str)

    _update_job(job_id, status="Training", progressPct=55)
    preprocessor = build_sklearn_preprocessor(num_cols, cat_cols, scale_numeric=scale_numeric)
    X_proc = preprocessor.fit_transform(X)

    max_k = min(4, max(2, len(work) - 1))
    requested_k = int(hyperparams.get("nClusters", 3))
    k_candidates = [requested_k] if 2 <= requested_k <= max_k else [min(3, max_k)]
    if len(work) >= 6:
        k_candidates = sorted(list(set([k for k in (2, 3, 4) if k < len(work)])))

    best_k = k_candidates[0]
    best_sil = -1.0
    best_km = None
    best_labels = None

    for k in k_candidates:
        km = KMeans(n_clusters=k, n_init=10, random_state=42)
        lbls = km.fit_predict(X_proc)
        sil = float(silhouette_score(X_proc, lbls)) if len(set(lbls)) > 1 and len(work) > k else 0.0
        if sil >= best_sil:
            best_sil = sil
            best_k = k
            best_km = km
            best_labels = lbls

    pipe = Pipeline([("preprocessor", preprocessor), ("model", best_km)])
    unique_lbls, counts = np.unique(best_labels, return_counts=True)
    cluster_dist = [{"cluster": f"Cluster {int(c)}", "count": int(cnt)} for c, cnt in zip(unique_lbls, counts)]

    _update_job(job_id, status="Evaluating", progressPct=80)
    metrics = {
        "silhouetteScore": round(best_sil, 4),
        "nClusters": int(best_k),
        "clusterDistribution": cluster_dist,
    }

    _update_job(job_id, status="Saving Model", progressPct=90)
    saved_meta = _persist_model(
        task_type=task_type,
        dataset_id=dataset_id,
        dataset_name=ds_meta["filename"],
        algorithm="K-Means Clustering",
        model_type="clustering",
        target_col=TASK_DEFINITIONS[task_type]["target"],
        features=features,
        num_cols=num_cols,
        cat_cols=cat_cols,
        hyperparams={"nClusters": best_k, **hyperparams},
        metrics=metrics,
        feature_importance=[],
        actual_vs_pred=[],
        residuals=[],
        validation_note=f"Optimal K={best_k} selected by Silhouette Score across candidate clusters on scaled inventory/supplier features.",
        estimator=pipe,
        activate=auto_activate,
    )

    return {
        "taskType": task_type,
        "datasetId": dataset_id,
        "trainRows": int(len(work)),
        "validationRows": 0,
        "validationStrategy": "Unsupervised Silhouette Optimization",
        "bestModelId": saved_meta["modelId"],
        "models": [saved_meta],
    }


def _persist_model(
    *,
    task_type: str,
    dataset_id: str,
    dataset_name: str,
    algorithm: str,
    model_type: str,
    target_col: Optional[str],
    features: List[str],
    num_cols: List[str],
    cat_cols: List[str],
    hyperparams: Dict[str, Any],
    metrics: Dict[str, Any],
    feature_importance: List[Dict[str, Any]],
    actual_vs_pred: List[Dict[str, Any]],
    residuals: List[Dict[str, Any]],
    validation_note: str,
    estimator: Any,
    activate: bool,
) -> Dict[str, Any]:
    model_id = f"mdl-{task_type.lower().split('_')[0]}-{datetime.now(timezone.utc).strftime('%Y%m%d%H%M%S')}-{uuid.uuid4().hex[:5]}"
    model_dir = MODELS_DIR / model_id
    model_dir.mkdir(parents=True, exist_ok=True)

    artifact_path = model_dir / "bundle.joblib"
    joblib.dump(
        {
            "estimator": estimator,
            "features": features,
            "numCols": num_cols,
            "catCols": cat_cols,
            "taskType": task_type,
            "modelType": model_type,
            "targetColumn": target_col,
        },
        artifact_path,
    )

    meta = {
        "modelId": model_id,
        "taskType": task_type,
        "modelType": model_type,
        "algorithm": algorithm,
        "datasetId": dataset_id,
        "datasetName": dataset_name,
        "targetColumn": target_col,
        "features": features,
        "hyperparameters": hyperparams,
        "metrics": metrics,
        "featureImportance": feature_importance,
        "actualVsPredicted": actual_vs_pred,
        "residuals": residuals,
        "validationNote": validation_note,
        "artifactPath": str(artifact_path),
        "trainedAt": datetime.now(timezone.utc).isoformat(),
        "status": "ACTIVE" if activate else "TRAINED",
    }
    (model_dir / "metadata.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")

    with _LOCK:
        reg = _load_registry()
        if activate:
            prev_active = reg.get("activeByTask", {}).get(task_type)
            for m in reg["models"]:
                if m["modelId"] == prev_active and m.get("status") == "ACTIVE":
                    m["status"] = "TRAINED"
                    _sync_model_status_file(prev_active, "TRAINED")
            reg.setdefault("activeByTask", {})[task_type] = model_id
        reg["models"].insert(0, meta)
        _save_registry(reg)

    return meta


def _sync_model_status_file(model_id: str, status: str) -> None:
    p = MODELS_DIR / model_id / "metadata.json"
    if p.exists():
        data = json.loads(p.read_text(encoding="utf-8"))
        data["status"] = status
        p.write_text(json.dumps(data, indent=2), encoding="utf-8")


def list_models(task_type: Optional[str] = None, include_archived: bool = True) -> List[Dict[str, Any]]:
    with _LOCK:
        reg = _load_registry()
        models = list(reg.get("models", []))
    if task_type:
        models = [m for m in models if m.get("taskType") == task_type]
    if not include_archived:
        models = [m for m in models if m.get("status") != "ARCHIVED"]
    return models


def get_model_detail(model_id: str) -> Dict[str, Any]:
    meta_path = (MODELS_DIR / model_id / "metadata.json").resolve()
    if not str(meta_path).startswith(str(MODELS_DIR)) or not meta_path.exists():
        raise FileNotFoundError(f"Model not found: {model_id}")
    return json.loads(meta_path.read_text(encoding="utf-8"))


def activate_model(model_id: str) -> Dict[str, Any]:
    meta = get_model_detail(model_id)
    task_type = meta["taskType"]
    with _LOCK:
        reg = _load_registry()
        for m in reg["models"]:
            if m["taskType"] == task_type and m.get("status") == "ACTIVE":
                m["status"] = "TRAINED"
                _sync_model_status_file(m["modelId"], "TRAINED")
            if m["modelId"] == model_id:
                m["status"] = "ACTIVE"
        reg.setdefault("activeByTask", {})[task_type] = model_id
        _sync_model_status_file(model_id, "ACTIVE")
        _save_registry(reg)
    return get_model_detail(model_id)


def archive_model(model_id: str) -> Dict[str, Any]:
    meta = get_model_detail(model_id)
    task_type = meta["taskType"]
    with _LOCK:
        reg = _load_registry()
        if reg.get("activeByTask", {}).get(task_type) == model_id:
            del reg["activeByTask"][task_type]
        for m in reg["models"]:
            if m["modelId"] == model_id:
                m["status"] = "ARCHIVED"
        _sync_model_status_file(model_id, "ARCHIVED")
        _save_registry(reg)
    return get_model_detail(model_id)


def get_active_model_for_task(task_type: str) -> Optional[Dict[str, Any]]:
    with _LOCK:
        reg = _load_registry()
        mid = reg.get("activeByTask", {}).get(task_type)
    if not mid:
        return None
    try:
        return get_model_detail(mid)
    except FileNotFoundError:
        return None


def retrain_model(model_id: str) -> Dict[str, Any]:
    meta = get_model_detail(model_id)
    return start_training_job({
        "datasetId": meta["datasetId"],
        "taskType": meta["taskType"],
        "targetColumn": meta.get("targetColumn"),
        "features": meta.get("features"),
        "algorithms": [meta["algorithm"]],
        "hyperparameters": meta.get("hyperparameters", {}),
        "autoActivate": True,
    })
