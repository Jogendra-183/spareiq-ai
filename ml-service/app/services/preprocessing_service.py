from __future__ import annotations

from typing import Any, Dict, List, Optional, Tuple

import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

from app.services.dataset_service import (
    build_joined_demand_frame,
    get_dataset_metadata,
    load_dataset_frames,
)

TASK_DEFINITIONS: Dict[str, Dict[str, Any]] = {
    "DEMAND_FORECASTING": {
        "label": "Spare Parts Demand Forecasting",
        "kind": "regression",
        "target": "actual_demand_qty",
        "recommendedAlgorithms": [
            "XGBoost Regressor",
            "Random Forest Regressor",
            "Gradient Boosting Regressor",
            "Linear Regression",
            "Croston SBA",
        ],
        "defaultFeatures": [
            "part_id",
            "prev_month_consumption",
            "lag_2m_consumption",
            "rolling_3m_avg_demand",
            "seasonality_factor",
            "month",
            "quarter",
            "category",
            "criticality",
            "unit_cost",
            "lead_time_days",
            "wo_frequency",
            "breakdown_wo_count",
        ],
    },
    "SHORTAGE_RISK": {
        "label": "Spare Parts Shortage Risk Prediction",
        "kind": "classification",
        "target": "shortage_risk_label",
        "recommendedAlgorithms": [
            "Random Forest Classifier",
            "Gradient Boosting Classifier",
            "Logistic Regression",
        ],
        "defaultFeatures": [
            "current_stock",
            "reserved_stock",
            "available_stock",
            "minimum_stock",
            "safety_stock",
            "reorder_point",
            "monthly_demand",
            "lead_time_days",
            "category",
            "criticality",
        ],
    },
    "MAINTENANCE_PRIORITY": {
        "label": "Machine Maintenance Prioritization",
        "kind": "classification",
        "target": "priority",
        "recommendedAlgorithms": [
            "Random Forest Classifier",
            "Gradient Boosting Classifier",
        ],
        "defaultFeatures": [
            "asset_criticality",
            "failure_history_count",
            "downtime_hours",
            "wo_frequency",
            "days_until_next_pm",
            "associated_part_shortage_count",
            "machine_category",
            "primary_failure_mode",
        ],
    },
    "OVERSTOCK_CLUSTERING": {
        "label": "Overstock & Slow-Moving Clustering",
        "kind": "clustering",
        "target": "cluster_label",
        "recommendedAlgorithms": ["K-Means Clustering"],
        "defaultFeatures": [
            "current_stock",
            "reserved_stock",
            "available_stock",
            "monthly_demand",
            "months_of_supply",
            "inventory_value",
            "days_since_last_issue",
            "consumption_frequency",
        ],
    },
    "SUPPLIER_RISK": {
        "label": "Supplier Delivery Risk Scoring",
        "kind": "clustering",
        "target": "supplier_risk_tier",
        "recommendedAlgorithms": [
            "K-Means Clustering",
            "Random Forest Regressor",
        ],
        "defaultFeatures": [
            "avg_lead_time_days",
            "recorded_on_time_rate",
            "quality_rating",
            "delayed_po_count",
            "evaluated_po_count",
            "critical_parts_supplied",
        ],
    },
}


def build_task_dataframe(dataset_id: str, task_type: str) -> Tuple[pd.DataFrame, List[str], List[str], Optional[str]]:
    frames = load_dataset_frames(dataset_id)
    if task_type == "DEMAND_FORECASTING":
        df = build_joined_demand_frame(frames)
        if df.empty:
            return df, [], [], None
        available_feats = [c for c in TASK_DEFINITIONS[task_type]["defaultFeatures"] if c in df.columns]
        target = "actual_demand_qty" if "actual_demand_qty" in df.columns else None
        return df, available_feats, _non_target_cols(df, target), target

    if task_type == "SHORTAGE_RISK":
        parts = frames.get("parts_master", pd.DataFrame()).copy()
        if parts.empty:
            return parts, [], [], None
        for c in ["current_stock", "reserved_stock", "minimum_stock", "safety_stock", "monthly_demand", "lead_time_days", "unit_cost"]:
            if c in parts.columns:
                parts[c] = pd.to_numeric(parts[c], errors="coerce").fillna(0.0)
        parts["available_stock"] = np.maximum(0.0, parts.get("current_stock", 0.0) - parts.get("reserved_stock", 0.0))
        lead_demand = (parts.get("monthly_demand", 0.0) / 30.0) * parts.get("lead_time_days", 10.0)
        parts["reorder_point"] = np.maximum(parts.get("minimum_stock", 0.0), np.ceil(lead_demand + parts.get("safety_stock", 0.0)))
        days_supply = np.where(parts.get("monthly_demand", 0.0) > 0, parts["available_stock"] / (parts["monthly_demand"] / 30.0), 999.0)
        parts["days_of_supply"] = np.round(days_supply, 1)

        def _risk_label(row):
            avail = row["available_stock"]
            safety = row.get("safety_stock", 0.0)
            minimum = row.get("minimum_stock", 0.0)
            demand = row.get("monthly_demand", 0.0)
            lead = row.get("lead_time_days", 10.0)
            dos = row["days_of_supply"]
            crit = str(row.get("criticality", "MEDIUM")).upper()
            if avail == 0 and (demand > 0 or crit == "CRITICAL"):
                return "CRITICAL"
            if avail <= safety and demand > 0:
                return "CRITICAL"
            if dos < lead and crit in ("CRITICAL", "HIGH"):
                return "CRITICAL"
            if avail <= minimum or (demand > 0 and avail < demand) or dos <= lead * 1.25:
                return "HIGH"
            if avail <= row["reorder_point"] * 1.2 and demand > 0:
                return "MEDIUM"
            return "LOW"

        parts["shortage_risk_label"] = parts.apply(_risk_label, axis=1)
        available_feats = [c for c in TASK_DEFINITIONS[task_type]["defaultFeatures"] if c in parts.columns]
        return parts, available_feats, _non_target_cols(parts, "shortage_risk_label"), "shortage_risk_label"

    if task_type == "MAINTENANCE_PRIORITY":
        assets = frames.get("asset_master", pd.DataFrame()).copy()
        wo = frames.get("maintenance_work_orders", pd.DataFrame()).copy()
        parts = frames.get("parts_master", pd.DataFrame()).copy()
        if assets.empty:
            return assets, [], [], None

        if not parts.empty and "compatible_machine_code" in parts.columns:
            for c in ["current_stock", "reserved_stock", "minimum_stock", "safety_stock", "monthly_demand", "lead_time_days"]:
                if c in parts.columns:
                    parts[c] = pd.to_numeric(parts[c], errors="coerce").fillna(0.0)
            parts["available_stock"] = np.maximum(0.0, parts.get("current_stock", 0.0) - parts.get("reserved_stock", 0.0))
            parts["is_short"] = (parts["available_stock"] <= parts.get("minimum_stock", 0.0)).astype(int)
            p_agg = parts.groupby("compatible_machine_code").agg(
                associated_part_shortage_count=("is_short", "sum")
            ).reset_index().rename(columns={"compatible_machine_code": "machine_code"})
            assets = assets.merge(p_agg, on="machine_code", how="left")
        else:
            assets["associated_part_shortage_count"] = 0

        if not wo.empty and "machine_code" in wo.columns:
            wo_agg = wo.groupby("machine_code").agg(wo_frequency=("work_order_code", "count")).reset_index()
            assets = assets.merge(wo_agg, on="machine_code", how="left")
        else:
            assets["wo_frequency"] = 0

        assets["associated_part_shortage_count"] = assets["associated_part_shortage_count"].fillna(0)
        assets["wo_frequency"] = assets["wo_frequency"].fillna(0)
        assets["failure_history_count"] = pd.to_numeric(assets.get("failure_history_count", 0), errors="coerce").fillna(0)
        assets["downtime_hours"] = pd.to_numeric(assets.get("downtime_hours", 0), errors="coerce").fillna(0)

        today = pd.Timestamp.now().normalize()
        if "next_planned_maintenance" in assets.columns:
            next_pm = pd.to_datetime(assets["next_planned_maintenance"], errors="coerce")
            assets["days_until_next_pm"] = (next_pm - today).dt.days.fillna(30)
        else:
            assets["days_until_next_pm"] = 30

        # Merge work orders when available for richer labeled training rows
        if not wo.empty and "priority" in wo.columns and "machine_code" in wo.columns:
            df = wo.merge(assets, on="machine_code", how="left", suffixes=("_wo", ""))
            df["priority"] = df["priority"].astype(str).str.upper()
            available_feats = [c for c in TASK_DEFINITIONS[task_type]["defaultFeatures"] if c in df.columns]
            return df, available_feats, _non_target_cols(df, "priority"), "priority"

        available_feats = [c for c in TASK_DEFINITIONS[task_type]["defaultFeatures"] if c in assets.columns]
        return assets, available_feats, _non_target_cols(assets, None), None

    if task_type == "OVERSTOCK_CLUSTERING":
        parts = frames.get("parts_master", pd.DataFrame()).copy()
        tx = frames.get("inventory_transactions", pd.DataFrame()).copy()
        if parts.empty:
            return parts, [], [], None
        for c in ["current_stock", "reserved_stock", "minimum_stock", "safety_stock", "monthly_demand", "unit_cost"]:
            if c in parts.columns:
                parts[c] = pd.to_numeric(parts[c], errors="coerce").fillna(0.0)
        parts["available_stock"] = np.maximum(0.0, parts.get("current_stock", 0.0) - parts.get("reserved_stock", 0.0))
        parts["inventory_value"] = parts.get("current_stock", 0.0) * parts.get("unit_cost", 0.0)
        parts["months_of_supply"] = np.where(
            parts.get("monthly_demand", 0.0) > 0.01,
            parts["available_stock"] / parts["monthly_demand"],
            np.where(parts["available_stock"] > 0, 24.0, 0.0),
        )
        today = pd.Timestamp.now().normalize()
        if "last_consumption_date" in parts.columns:
            last_dt = pd.to_datetime(parts["last_consumption_date"], errors="coerce")
            parts["days_since_last_issue"] = (today - last_dt).dt.days.fillna(180).clip(lower=0)
        else:
            parts["days_since_last_issue"] = 30

        if not tx.empty and "part_code" in tx.columns:
            tx_issue = tx[tx.get("transaction_type", pd.Series("", index=tx.index)).astype(str).str.upper() == "ISSUE"]
            freq = tx_issue.groupby("part_code").size().rename("consumption_frequency").reset_index()
            parts = parts.merge(freq, on="part_code", how="left")
        parts["consumption_frequency"] = parts.get("consumption_frequency", pd.Series(0, index=parts.index)).fillna(0)
        available_feats = [c for c in TASK_DEFINITIONS[task_type]["defaultFeatures"] if c in parts.columns]
        return parts, available_feats, _non_target_cols(parts, None), None

    if task_type == "SUPPLIER_RISK":
        sups = frames.get("supplier_master", pd.DataFrame()).copy()
        parts = frames.get("parts_master", pd.DataFrame()).copy()
        pos = frames.get("purchase_orders", pd.DataFrame()).copy()
        if sups.empty:
            return sups, [], [], None

        sups["avg_lead_time_days"] = pd.to_numeric(sups.get("avg_lead_time_days", 14), errors="coerce").fillna(14.0)
        sups["quality_rating"] = pd.to_numeric(sups.get("quality_rating", 4.0), errors="coerce").fillna(4.0)

        if not parts.empty and "supplier_code" in parts.columns:
            crit_counts = (
                parts[parts.get("criticality", pd.Series("", index=parts.index)).astype(str).str.upper().isin(["CRITICAL", "HIGH"])]
                .groupby("supplier_code")
                .size()
                .rename("critical_parts_supplied")
                .reset_index()
            )
            sups = sups.merge(crit_counts, on="supplier_code", how="left")
        sups["critical_parts_supplied"] = sups.get("critical_parts_supplied", pd.Series(0, index=sups.index)).fillna(0)

        if not pos.empty and "supplier_code" in pos.columns:
            promised = pd.to_datetime(pos.get("promised_delivery_date"), errors="coerce")
            actual = pd.to_datetime(pos.get("actual_delivery_date"), errors="coerce")
            status_s = pos.get("status", pd.Series("", index=pos.index)).astype(str).str.upper()
            pos["is_evaluated"] = promised.notna() & (actual.notna() | status_s.isin(["DELIVERED", "DELAYED"]))
            pos["is_delayed"] = pos["is_evaluated"] & (
                (actual.notna() & (actual > promised)) | (actual.isna() & (status_s == "DELAYED"))
            )
            po_agg = pos.groupby("supplier_code").agg(
                evaluated_po_count=("is_evaluated", "sum"),
                delayed_po_count=("is_delayed", "sum"),
            ).reset_index()
            sups = sups.merge(po_agg, on="supplier_code", how="left")
        else:
            sups["evaluated_po_count"] = 0
            sups["delayed_po_count"] = 0

        sups["evaluated_po_count"] = sups["evaluated_po_count"].fillna(0)
        sups["delayed_po_count"] = sups["delayed_po_count"].fillna(0)
        sups["recorded_on_time_rate"] = np.where(
            sups["evaluated_po_count"] > 0,
            ((sups["evaluated_po_count"] - sups["delayed_po_count"]) / sups["evaluated_po_count"]) * 100.0,
            np.nan,
        )
        available_feats = [c for c in TASK_DEFINITIONS[task_type]["defaultFeatures"] if c in sups.columns]
        return sups, available_feats, _non_target_cols(sups, None), None

    raise ValueError(f"Unsupported task type: {task_type}")


def _non_target_cols(df: pd.DataFrame, target: Optional[str]) -> List[str]:
    return [str(c) for c in df.columns if str(c) != target]


def build_sklearn_preprocessor(num_cols: List[str], cat_cols: List[str], scale_numeric: bool = True) -> ColumnTransformer:
    num_steps: List[Tuple[str, Any]] = [("imputer", SimpleImputer(strategy="median"))]
    if scale_numeric:
        num_steps.append(("scaler", StandardScaler()))
    num_pipe = Pipeline(steps=num_steps)

    cat_pipe = Pipeline(steps=[
        ("imputer", SimpleImputer(strategy="most_frequent")),
        ("encoder", OneHotEncoder(handle_unknown="ignore", sparse_output=False)),
    ])

    transformers = []
    if num_cols:
        transformers.append(("num", num_pipe, num_cols))
    if cat_cols:
        transformers.append(("cat", cat_pipe, cat_cols))

    return ColumnTransformer(transformers=transformers, remainder="drop")


def analyze_preprocessing(dataset_id: str, task_type: str = "DEMAND_FORECASTING") -> Dict[str, Any]:
    meta = get_dataset_metadata(dataset_id)
    df, default_features, all_candidate_cols, target = build_task_dataframe(dataset_id, task_type)
    task_info = TASK_DEFINITIONS.get(task_type, TASK_DEFINITIONS["DEMAND_FORECASTING"])

    if df.empty:
        return {
            "datasetId": dataset_id,
            "taskType": task_type,
            "rowCount": 0,
            "recommendedAlgorithms": task_info["recommendedAlgorithms"],
            "defaultFeatures": [],
            "targetColumn": target,
            "missingSummary": {},
            "outliers": [],
        }

    num_cols = [str(c) for c in df.select_dtypes(include=[np.number]).columns]
    cat_cols = [str(c) for c in df.columns if str(c) not in num_cols]

    missing_summary = {
        str(c): int(df[c].isna().sum())
        for c in df.columns
        if df[c].isna().sum() > 0
    }

    outliers = []
    for c in num_cols:
        s = pd.to_numeric(df[c], errors="coerce").dropna()
        if len(s) < 4:
            continue
        q1, q3 = float(s.quantile(0.25)), float(s.quantile(0.75))
        iqr = q3 - q1
        if iqr > 0:
            lower, upper = q1 - 1.5 * iqr, q3 + 1.5 * iqr
            out_cnt = int(((s < lower) | (s > upper)).sum())
            if out_cnt > 0:
                outliers.append({
                    "column": c,
                    "outlierCount": out_cnt,
                    "iqrLower": round(lower, 2),
                    "iqrUpper": round(upper, 2),
                })

    return {
        "datasetId": dataset_id,
        "filename": meta["filename"],
        "taskType": task_type,
        "taskLabel": task_info["label"],
        "taskKind": task_info["kind"],
        "rowCount": int(len(df)),
        "columnCount": int(len(df.columns)),
        "duplicateRows": int(df.duplicated().sum()),
        "targetColumn": target,
        "recommendedAlgorithms": task_info["recommendedAlgorithms"],
        "defaultFeatures": default_features,
        "availableFeatures": all_candidate_cols,
        "numericalColumns": num_cols,
        "categoricalColumns": cat_cols,
        "missingSummary": missing_summary,
        "outliers": outliers,
        "engineeredFeatures": [
            c for c in [
                "prev_month_consumption", "lag_2m_consumption", "rolling_3m_avg_demand",
                "seasonality_factor", "month", "quarter", "day_of_week",
                "wo_frequency", "breakdown_wo_count", "available_stock", "reorder_point",
                "months_of_supply", "days_since_last_issue", "recorded_on_time_rate",
            ] if c in df.columns
        ],
    }


def execute_preprocessing(
    dataset_id: str,
    task_type: str = "DEMAND_FORECASTING",
    selected_features: Optional[List[str]] = None,
    scale_numeric: bool = True,
) -> Dict[str, Any]:
    df, default_features, _, target = build_task_dataframe(dataset_id, task_type)
    features = [f for f in (selected_features or default_features) if f in df.columns and f != target]
    if not features:
        raise ValueError("No valid input features available for preprocessing.")

    X = df[features].copy()
    # Fit strictly on the training slice (first 75% chronologically or row-order) to prevent data leakage
    split_idx = max(1, int(len(X) * 0.75))
    X_train = X.iloc[:split_idx]
    X_val = X.iloc[split_idx:] if split_idx < len(X) else X.iloc[:0]

    num_cols = [c for c in features if pd.api.types.is_numeric_dtype(X[c])]
    cat_cols = [c for c in features if c not in num_cols]
    for c in cat_cols:
        X_train[c] = X_train[c].astype(str)
        if not X_val.empty:
            X_val[c] = X_val[c].astype(str)

    preprocessor = build_sklearn_preprocessor(num_cols, cat_cols, scale_numeric=scale_numeric)
    X_train_t = preprocessor.fit_transform(X_train)
    X_val_t = preprocessor.transform(X_val) if not X_val.empty else np.empty((0, X_train_t.shape[1]))

    try:
        transformed_names = [str(n) for n in preprocessor.get_feature_names_out()]
    except Exception:
        transformed_names = [f"f_{i}" for i in range(X_train_t.shape[1])]

    return {
        "datasetId": dataset_id,
        "taskType": task_type,
        "inputFeatureCount": len(features),
        "transformedFeatureCount": int(X_train_t.shape[1]),
        "trainRowsFitted": int(len(X_train)),
        "validationRowsTransformed": int(len(X_val)),
        "numericalFeatures": num_cols,
        "categoricalFeatures": cat_cols,
        "transformedFeatureNames": transformed_names[:60],
        "leakagePrevention": "ColumnTransformer (SimpleImputer + StandardScaler + OneHotEncoder) fitted exclusively on training rows and applied via transform() to validation rows.",
    }
