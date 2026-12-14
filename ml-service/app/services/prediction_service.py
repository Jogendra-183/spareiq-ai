from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

import joblib
import numpy as np
import pandas as pd

from app.config import MODELS_DIR, PREDICTIONS_DIR
from app.services.dataset_service import (
    ensure_sample_dataset_registered,
    list_datasets,
    load_dataset_frames,
)
from app.services.preprocessing_service import build_task_dataframe
from app.services.training_service import get_active_model_for_task, list_models


def _resolve_dataset_id(dataset_id: Optional[str]) -> str:
    if dataset_id:
        return dataset_id
    datasets = list_datasets()
    if datasets:
        return datasets[0]["datasetId"]
    seeded = ensure_sample_dataset_registered()
    if seeded:
        return seeded["datasetId"]
    raise FileNotFoundError("No dataset available for ML prediction. Upload an Excel or CSV dataset first.")


def _load_bundle_safely(model_meta: Dict[str, Any]) -> Dict[str, Any]:
    artifact = Path(model_meta["artifactPath"]).resolve()
    if not str(artifact).startswith(str(MODELS_DIR)) or not artifact.exists():
        raise FileNotFoundError("Registered model artifact missing from secure model directory.")
    return joblib.load(artifact)


def _prepare_X(df: pd.DataFrame, bundle: Dict[str, Any]) -> pd.DataFrame:
    features = bundle["features"]
    X = pd.DataFrame(index=df.index)
    for col in features:
        X[col] = df[col] if col in df.columns else np.nan
    for c in bundle.get("catCols", []):
        if c in X.columns:
            X[c] = X[c].astype(str)
    return X


def _save_prediction_snapshot(task_type: str, payload: Dict[str, Any]) -> None:
    out = PREDICTIONS_DIR / f"{task_type.lower()}.json"
    out.write_text(json.dumps(payload, indent=2), encoding="utf-8")


def _load_prediction_snapshot(task_type: str) -> Optional[Dict[str, Any]]:
    p = PREDICTIONS_DIR / f"{task_type.lower()}.json"
    if not p.exists():
        return None
    try:
        return json.loads(p.read_text(encoding="utf-8"))
    except Exception:
        return None


def predict_demand(dataset_id: Optional[str] = None, horizon_months: int = 1) -> Dict[str, Any]:
    ds_id = _resolve_dataset_id(dataset_id)
    active_model = get_active_model_for_task("DEMAND_FORECASTING")
    df, _, _, _ = build_task_dataframe(ds_id, "DEMAND_FORECASTING")
    frames = load_dataset_frames(ds_id)
    parts = frames.get("parts_master", pd.DataFrame()).copy()

    if df.empty or parts.empty:
        raise ValueError("Dataset lacks parts_master or demand_history required for demand prediction.")

    # Use latest historical observation per part as input state for next-month prediction
    if "period_date" in df.columns:
        df["period_date"] = pd.to_datetime(df["period_date"], errors="coerce")
        latest_per_part = df.sort_values("period_date").groupby("part_code", as_index=False).last()
        last_date = df["period_date"].max()
        next_period = (last_date + pd.DateOffset(months=1)) if pd.notna(last_date) else pd.Timestamp.now()
    else:
        latest_per_part = df.groupby("part_code", as_index=False).last()
        next_period = pd.Timestamp.now()

    # Roll forward lag features to predict next month
    next_df = latest_per_part.copy()
    if "actual_quantity" in next_df.columns:
        next_df["lag_2m_consumption"] = next_df.get("prev_month_consumption", next_df["actual_quantity"])
        next_df["prev_month_consumption"] = pd.to_numeric(next_df["actual_quantity"], errors="coerce").fillna(0.0)
    next_df["month"] = int(next_period.month)
    next_df["quarter"] = int(((next_period.month - 1) // 3) + 1)
    next_df["seasonality_factor"] = float(np.sin((next_period.month - 1) * np.pi / 6.0))

    if active_model is not None:
        bundle = _load_bundle_safely(active_model)
        estimator = bundle["estimator"]
        if active_model["algorithm"] == "Croston SBA":
            preds = np.maximum(0.0, estimator.predict(next_df))
        else:
            X = _prepare_X(next_df, bundle)
            preds = np.maximum(0.0, estimator.predict(X))
        source = "TRAINED_ML_MODEL"
        model_info = {
            "modelId": active_model["modelId"],
            "algorithm": active_model["algorithm"],
            "trainedAt": active_model["trainedAt"],
            "metrics": active_model["metrics"],
        }
    else:
        preds = pd.to_numeric(next_df.get("rolling_3m_avg_demand", next_df.get("monthly_demand", 0.0)), errors="coerce").fillna(0.0).values
        source = "TRANSPARENT_BASELINE_FALLBACK"
        model_info = None

    items = []
    for idx, row in next_df.reset_index(drop=True).iterrows():
        curr_stock = float(pd.to_numeric(row.get("current_stock", 0), errors="coerce") or 0)
        res_stock = float(pd.to_numeric(row.get("reserved_stock", 0), errors="coerce") or 0)
        avail = max(0.0, curr_stock - res_stock)
        pred_1m = round(float(preds[idx]), 2)
        pred_horizon = round(pred_1m * max(1, horizon_months), 2)
        last_actual = round(float(pd.to_numeric(row.get("actual_quantity", 0), errors="coerce") or 0), 2)
        items.append({
            "partCode": str(row.get("part_code", "")),
            "partName": str(row.get("part_name", row.get("part_code", ""))),
            "category": str(row.get("category", "General")),
            "criticality": str(row.get("criticality", "MEDIUM")),
            "availableStock": int(round(avail)),
            "lastActualDemand": last_actual,
            "predictedNextMonth": pred_1m,
            "predictedHorizonTotal": pred_horizon,
            "shortfallRisk": avail < pred_1m,
            "source": source,
        })

    items.sort(key=lambda x: x["predictedNextMonth"], reverse=True)
    result = {
        "taskType": "DEMAND_FORECASTING",
        "datasetId": ds_id,
        "forecastPeriod": next_period.strftime("%Y-%m"),
        "horizonMonths": horizon_months,
        "source": source,
        "model": model_info,
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "predictions": items,
    }
    _save_prediction_snapshot("DEMAND_FORECASTING", result)
    return result


def predict_shortage(dataset_id: Optional[str] = None) -> Dict[str, Any]:
    ds_id = _resolve_dataset_id(dataset_id)
    active_model = get_active_model_for_task("SHORTAGE_RISK")
    df, _, _, _ = build_task_dataframe(ds_id, "SHORTAGE_RISK")
    if df.empty:
        raise ValueError("Dataset lacks parts_master for shortage prediction.")

    # Use trained demand forecast if active to enrich predicted_demand
    demand_snap = _load_prediction_snapshot("DEMAND_FORECASTING")
    demand_by_part = {}
    if demand_snap:
        demand_by_part = {p["partCode"]: p["predictedNextMonth"] for p in demand_snap.get("predictions", [])}

    ml_labels = None
    ml_probs = None
    model_info = None
    source = "TRANSPARENT_RULE_BASED"

    if active_model is not None:
        bundle = _load_bundle_safely(active_model)
        estimator = bundle["estimator"]
        X = _prepare_X(df, bundle)
        ml_labels = estimator.predict(X)
        if hasattr(estimator, "predict_proba"):
            probs = estimator.predict_proba(X)
            ml_probs = np.max(probs, axis=1)
        source = "TRAINED_ML_MODEL"
        model_info = {
            "modelId": active_model["modelId"],
            "algorithm": active_model["algorithm"],
            "trainedAt": active_model["trainedAt"],
            "metrics": active_model["metrics"],
        }

    items = []
    for idx, row in df.reset_index(drop=True).iterrows():
        code = str(row.get("part_code", ""))
        avail = int(round(float(row.get("available_stock", 0))))
        rop = int(round(float(row.get("reorder_point", 0))))
        lead = int(round(float(row.get("lead_time_days", 10))))
        pred_dem = demand_by_part.get(code, round(float(row.get("monthly_demand", 0)), 2))
        rule_risk = str(row.get("shortage_risk_label", "LOW"))
        predicted_risk = str(ml_labels[idx]) if ml_labels is not None else rule_risk
        confidence = round(float(ml_probs[idx]), 3) if ml_probs is not None else None
        safety = int(round(float(row.get("safety_stock", 0))))
        min_stock = int(round(float(row.get("minimum_stock", 0))))
        rec_qty = max(0, max(min_stock * 2, int(np.ceil(pred_dem * 2 + safety))) - avail) if predicted_risk != "LOW" else 0
        dos = round(avail / (pred_dem / 30.0), 1) if pred_dem > 0 else 999.0

        items.append({
            "partCode": code,
            "partName": str(row.get("part_name", code)),
            "category": str(row.get("category", "General")),
            "availableStock": avail,
            "reservedStock": int(round(float(row.get("reserved_stock", 0)))),
            "reorderPoint": rop,
            "predictedDemand": pred_dem,
            "leadTimeDays": lead,
            "daysOfSupply": dos,
            "predictedRisk": predicted_risk,
            "ruleCalculatedRisk": rule_risk,
            "confidence": confidence,
            "recommendedReorderQty": rec_qty,
            "source": source,
        })

    rank = {"CRITICAL": 0, "HIGH": 1, "MEDIUM": 2, "LOW": 3}
    items.sort(key=lambda x: (rank.get(x["predictedRisk"], 4), x["daysOfSupply"]))

    result = {
        "taskType": "SHORTAGE_RISK",
        "datasetId": ds_id,
        "source": source,
        "model": model_info,
        "note": "Trained ML classification predictions paired with transparent lead-time inventory rules." if model_info else "Calculated using transparent lead-time inventory risk rules (train a Shortage Risk model to enable ML classification).",
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "predictions": items,
    }
    _save_prediction_snapshot("SHORTAGE_RISK", result)
    return result


def predict_maintenance(dataset_id: Optional[str] = None) -> Dict[str, Any]:
    ds_id = _resolve_dataset_id(dataset_id)
    active_model = get_active_model_for_task("MAINTENANCE_PRIORITY")
    frames = load_dataset_frames(ds_id)
    assets = frames.get("asset_master", pd.DataFrame()).copy()
    parts = frames.get("parts_master", pd.DataFrame()).copy()
    wo = frames.get("maintenance_work_orders", pd.DataFrame()).copy()

    if assets.empty:
        raise ValueError("Dataset lacks asset_master for maintenance prioritization.")

    df_task, _, _, _ = build_task_dataframe(ds_id, "MAINTENANCE_PRIORITY")

    ml_by_machine: Dict[str, Dict[str, Any]] = {}
    model_info = None
    source = "TRANSPARENT_RULE_BASED"

    if active_model is not None and not df_task.empty:
        bundle = _load_bundle_safely(active_model)
        estimator = bundle["estimator"]
        X = _prepare_X(df_task, bundle)
        preds = estimator.predict(X)
        probs = np.max(estimator.predict_proba(X), axis=1) if hasattr(estimator, "predict_proba") else None
        for idx, row in df_task.reset_index(drop=True).iterrows():
            mc = str(row.get("machine_code", ""))
            ml_by_machine[mc] = {
                "priority": str(preds[idx]),
                "confidence": round(float(probs[idx]), 3) if probs is not None else None,
            }
        source = "TRAINED_ML_MODEL"
        model_info = {
            "modelId": active_model["modelId"],
            "algorithm": active_model["algorithm"],
            "trainedAt": active_model["trainedAt"],
            "metrics": active_model["metrics"],
        }

    # Rule-based score per asset (explicitly separated from trained model outputs)
    today = pd.Timestamp.now().normalize()
    short_machines = set()
    if not parts.empty and "compatible_machine_code" in parts.columns:
        for c in ["current_stock", "reserved_stock", "minimum_stock"]:
            parts[c] = pd.to_numeric(parts.get(c, 0), errors="coerce").fillna(0)
        avail = np.maximum(0, parts["current_stock"] - parts["reserved_stock"])
        short_machines = set(parts[avail <= parts["minimum_stock"]]["compatible_machine_code"].dropna().astype(str))

    items = []
    for _, a in assets.iterrows():
        mc = str(a.get("machine_code", ""))
        crit = str(a.get("asset_criticality", "MEDIUM")).upper()
        score = {"CRITICAL": 35, "HIGH": 25, "MEDIUM": 15, "LOW": 5}.get(crit, 15)
        next_pm = pd.to_datetime(a.get("next_planned_maintenance"), errors="coerce")
        if pd.notna(next_pm):
            days_until = int((next_pm - today).days)
            if days_until < 0:
                score += 25
            elif days_until <= 7:
                score += 18
            elif days_until <= 14:
                score += 10
        failures = int(pd.to_numeric(a.get("failure_history_count", 0), errors="coerce") or 0)
        downtime = float(pd.to_numeric(a.get("downtime_hours", 0), errors="coerce") or 0.0)
        score += min(20, failures * 3 + int(downtime / 15.0))
        has_short = mc in short_machines
        if has_short:
            score += 20
        score = min(100, score)
        rule_priority = "EMERGENCY" if score >= 80 else "CRITICAL" if score >= 65 else "HIGH" if score >= 45 else "MEDIUM" if score >= 25 else "LOW"
        ml_entry = ml_by_machine.get(mc)

        items.append({
            "machineCode": mc,
            "machineName": str(a.get("machine_name", mc)),
            "machineCategory": str(a.get("machine_category", "General")),
            "assetCriticality": crit,
            "ruleBasedRiskScore": score,
            "ruleBasedPriority": rule_priority,
            "mlPredictedPriority": ml_entry["priority"] if ml_entry else None,
            "mlConfidence": ml_entry["confidence"] if ml_entry else None,
            "hasAssociatedPartShortage": has_short,
            "downtimeHours": round(downtime, 1),
            "failureHistoryCount": failures,
            "nextPlannedMaintenance": str(a.get("next_planned_maintenance", "")),
            "source": source if ml_entry else "TRANSPARENT_RULE_BASED",
        })

    items.sort(key=lambda x: x["ruleBasedRiskScore"], reverse=True)
    result = {
        "taskType": "MAINTENANCE_PRIORITY",
        "datasetId": ds_id,
        "source": source,
        "model": model_info,
        "note": "Rule-based priority scores (0-100) are always shown alongside trained ML work-order classifier predictions when an active model exists.",
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "predictions": items,
    }
    _save_prediction_snapshot("MAINTENANCE_PRIORITY", result)
    return result


def predict_overstock(dataset_id: Optional[str] = None) -> Dict[str, Any]:
    ds_id = _resolve_dataset_id(dataset_id)
    active_model = get_active_model_for_task("OVERSTOCK_CLUSTERING")
    df, _, _, _ = build_task_dataframe(ds_id, "OVERSTOCK_CLUSTERING")
    if df.empty:
        raise ValueError("Dataset lacks parts_master for overstock clustering.")

    clusters = None
    model_info = None
    source = "TRANSPARENT_RULE_BASED"
    if active_model is not None:
        bundle = _load_bundle_safely(active_model)
        estimator = bundle["estimator"]
        X = _prepare_X(df, bundle)
        clusters = estimator.predict(X)
        source = "TRAINED_ML_MODEL"
        model_info = {
            "modelId": active_model["modelId"],
            "algorithm": active_model["algorithm"],
            "trainedAt": active_model["trainedAt"],
            "metrics": active_model["metrics"],
        }

    items = []
    for idx, row in df.reset_index(drop=True).iterrows():
        avail = int(round(float(row.get("available_stock", 0))))
        demand = round(float(row.get("monthly_demand", 0)), 1)
        safety = int(round(float(row.get("safety_stock", 0))))
        minimum = int(round(float(row.get("minimum_stock", 0))))
        unit_cost = float(row.get("unit_cost", 0))
        months_sup = round(float(row.get("months_of_supply", 0)), 1)

        if avail > 0 and demand <= 0.01:
            classification = "NON_MOVING"
            excess_qty = max(0, avail - safety)
        elif demand > 0 and months_sup > 6.0:
            classification = "SLOW_MOVING"
            target_max = max(minimum, int(np.ceil(demand * 2.0 + safety)))
            excess_qty = max(0, avail - target_max)
        elif demand > 0 and months_sup > 2.5:
            target_max = max(minimum, int(np.ceil(demand * 2.0 + safety)))
            excess_qty = max(0, avail - target_max)
            classification = "EXCESS_INVENTORY" if excess_qty > 0 else "HEALTHY"
        else:
            classification = "HEALTHY"
            excess_qty = 0

        excess_val = round(excess_qty * unit_cost, 2)
        items.append({
            "partCode": str(row.get("part_code", "")),
            "partName": str(row.get("part_name", "")),
            "category": str(row.get("category", "")),
            "availableStock": avail,
            "monthlyDemand": demand,
            "monthsOfSupply": months_sup,
            "excessQuantity": excess_qty,
            "excessValue": excess_val,
            "classification": classification,
            "mlCluster": f"Cluster {int(clusters[idx])}" if clusters is not None else None,
            "source": source,
        })

    items.sort(key=lambda x: x["excessValue"], reverse=True)
    result = {
        "taskType": "OVERSTOCK_CLUSTERING",
        "datasetId": ds_id,
        "source": source,
        "model": model_info,
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "predictions": items,
    }
    _save_prediction_snapshot("OVERSTOCK_CLUSTERING", result)
    return result


def predict_supplier_risk(dataset_id: Optional[str] = None) -> Dict[str, Any]:
    ds_id = _resolve_dataset_id(dataset_id)
    active_model = get_active_model_for_task("SUPPLIER_RISK")
    df, _, _, _ = build_task_dataframe(ds_id, "SUPPLIER_RISK")
    if df.empty:
        raise ValueError("Dataset lacks supplier_master for supplier risk assessment.")

    clusters = None
    model_info = None
    source = "TRANSPARENT_RULE_BASED"
    if active_model is not None:
        bundle = _load_bundle_safely(active_model)
        estimator = bundle["estimator"]
        X = _prepare_X(df, bundle)
        clusters = estimator.predict(X)
        source = "TRAINED_ML_MODEL"
        model_info = {
            "modelId": active_model["modelId"],
            "algorithm": active_model["algorithm"],
            "trainedAt": active_model["trainedAt"],
            "metrics": active_model["metrics"],
        }

    items = []
    for idx, row in df.reset_index(drop=True).iterrows():
        lead = int(round(float(row.get("avg_lead_time_days", 14))))
        qual = round(float(row.get("quality_rating", 4.0)), 2)
        eval_pos = int(round(float(row.get("evaluated_po_count", 0))))
        delayed_pos = int(round(float(row.get("delayed_po_count", 0))))
        crit_parts = int(round(float(row.get("critical_parts_supplied", 0))))
        on_time = None if pd.isna(row.get("recorded_on_time_rate")) else round(float(row.get("recorded_on_time_rate")), 1)

        risk_score = min(
            100,
            int(lead * 1.5 + delayed_pos * 18 + (5.0 - qual) * 10 + crit_parts * 4),
        )
        risk_tier = "HIGH" if risk_score >= 60 or delayed_pos >= 2 else "MEDIUM" if risk_score >= 35 or delayed_pos == 1 else "LOW"

        items.append({
            "supplierCode": str(row.get("supplier_code", "")),
            "supplierName": str(row.get("supplier_name", "")),
            "location": str(row.get("location", "")),
            "estimatedLeadTimeDays": lead,
            "recordedOnTimeRate": on_time,
            "evaluatedPoCount": eval_pos,
            "delayedPoCount": delayed_pos,
            "qualityRating": qual,
            "criticalPartsSupplied": crit_parts,
            "supplierRiskScore": risk_score,
            "riskTier": risk_tier,
            "mlCluster": f"Cluster {int(clusters[idx])}" if clusters is not None else None,
            "source": source,
        })

    items.sort(key=lambda x: x["supplierRiskScore"], reverse=True)
    result = {
        "taskType": "SUPPLIER_RISK",
        "datasetId": ds_id,
        "source": source,
        "model": model_info,
        "note": "Delivery delays are evaluated strictly from recorded Purchase Order promised vs actual delivery dates.",
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "predictions": items,
    }
    _save_prediction_snapshot("SUPPLIER_RISK", result)
    return result


def get_analytics_summary() -> Dict[str, Any]:
    all_models = list_models(include_archived=False)
    active_models = [m for m in all_models if m.get("status") == "ACTIVE"]
    latest_date = all_models[0]["trainedAt"] if all_models else None

    best_perf_label = "No model trained yet"
    demand_active = get_active_model_for_task("DEMAND_FORECASTING")
    if demand_active:
        r2 = demand_active["metrics"].get("r2")
        rmse = demand_active["metrics"].get("rmse")
        best_perf_label = f"{demand_active['algorithm']} (RMSE {rmse}, R² {r2})"
    elif active_models:
        m0 = active_models[0]
        best_perf_label = f"{m0['algorithm']} ({m0['taskType']})"

    # Count total predictions generated across persisted snapshots
    pred_count = 0
    snapshots = {}
    for t in ("DEMAND_FORECASTING", "SHORTAGE_RISK", "MAINTENANCE_PRIORITY", "OVERSTOCK_CLUSTERING", "SUPPLIER_RISK"):
        snap = _load_prediction_snapshot(t)
        if snap:
            snapshots[t] = snap
            pred_count += len(snap.get("predictions", []))

    return {
        "totalTrainedModels": len(all_models),
        "activeModelsCount": len(active_models),
        "latestTrainingDate": latest_date,
        "bestModelPerformance": best_perf_label,
        "predictionsGenerated": pred_count,
        "activeModels": active_models,
        "latestSnapshots": snapshots,
    }


def get_analytics_forecast() -> Dict[str, Any]:
    snap = _load_prediction_snapshot("DEMAND_FORECASTING")
    if not snap:
        snap = predict_demand()
    active_model = get_active_model_for_task("DEMAND_FORECASTING")
    return {
        "forecast": snap,
        "actualVsPredicted": active_model.get("actualVsPredicted", []) if active_model else [],
        "residuals": active_model.get("residuals", []) if active_model else [],
    }


def get_analytics_feature_importance(task_type: str = "DEMAND_FORECASTING") -> Dict[str, Any]:
    active_model = get_active_model_for_task(task_type)
    if not active_model:
        models = list_models(task_type=task_type, include_archived=False)
        active_model = models[0] if models else None
    if not active_model:
        return {"taskType": task_type, "modelId": None, "algorithm": None, "features": []}
    return {
        "taskType": task_type,
        "modelId": active_model["modelId"],
        "algorithm": active_model["algorithm"],
        "features": active_model.get("featureImportance", []),
    }
