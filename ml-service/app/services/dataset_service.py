from __future__ import annotations

import json
import shutil
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import numpy as np
import pandas as pd

from app.config import ALLOWED_DATASET_EXTENSIONS, DATASETS_DIR, SAMPLE_WORKBOOK_PATH

RECOGNIZED_SHEETS = [
    "parts_master",
    "asset_master",
    "supplier_master",
    "inventory_transactions",
    "maintenance_work_orders",
    "demand_history",
    "keyword_dictionary",
    "purchase_orders",
]

CORE_SHEETS = [
    "parts_master",
    "asset_master",
    "supplier_master",
    "inventory_transactions",
    "maintenance_work_orders",
    "demand_history",
]

COLUMN_ALIASES = {
    "part_id": "part_code",
    "asset_id": "machine_code",
    "compatible_asset_id": "compatible_machine_code",
    "supplier_id": "supplier_code",
    "actual_demand_qty": "actual_quantity",
}


def _normalize_df(df: pd.DataFrame) -> pd.DataFrame:
    df = df.copy()
    df.columns = [str(c).strip().lower() for c in df.columns]
    rename_map = {}
    for col in df.columns:
        if col in COLUMN_ALIASES and COLUMN_ALIASES[col] not in df.columns:
            rename_map[col] = COLUMN_ALIASES[col]
    if rename_map:
        df = df.rename(columns=rename_map)
    return df


def _to_json_safe(val: Any) -> Any:
    if val is None or (isinstance(val, float) and np.isnan(val)):
        return None
    if isinstance(val, (np.integer,)):
        return int(val)
    if isinstance(val, (np.floating,)):
        return round(float(val), 4)
    if isinstance(val, (pd.Timestamp, datetime)):
        return val.isoformat()
    return val


def _df_preview(df: pd.DataFrame, limit: int = 25) -> List[Dict[str, Any]]:
    sub = df.head(limit)
    records = []
    for _, row in sub.iterrows():
        records.append({str(k): _to_json_safe(v) for k, v in row.items()})
    return records


def ensure_sample_dataset_registered() -> Optional[Dict[str, Any]]:
    meta_files = list(DATASETS_DIR.glob("*/metadata.json"))
    if meta_files:
        return list_datasets()[0]
    if SAMPLE_WORKBOOK_PATH.exists():
        return register_dataset_from_bytes(
            SAMPLE_WORKBOOK_PATH.read_bytes(),
            SAMPLE_WORKBOOK_PATH.name,
            source="AUTO_SEEDED_WORKBOOK",
        )
    return None


def register_dataset_from_bytes(file_bytes: bytes, filename: str, source: str = "UPLOAD") -> Dict[str, Any]:
    ext = Path(filename).suffix.lower()
    if ext not in ALLOWED_DATASET_EXTENSIONS:
        raise ValueError(f"Unsupported file format '{ext}'. Allowed: .xlsx, .xls, .csv")

    dataset_id = f"ds-{datetime.now(timezone.utc).strftime('%Y%m%d%H%M%S')}-{uuid.uuid4().hex[:6]}"
    ds_dir = DATASETS_DIR / dataset_id
    ds_dir.mkdir(parents=True, exist_ok=True)
    raw_path = ds_dir / f"source{ext}"
    raw_path.write_bytes(file_bytes)

    frames = load_raw_frames(raw_path)
    validation = validate_and_profile(frames, filename)

    metadata = {
        "datasetId": dataset_id,
        "filename": filename,
        "fileType": ext.lstrip("."),
        "source": source,
        "uploadedAt": datetime.now(timezone.utc).isoformat(),
        "rawPath": str(raw_path),
        "sheets": list(frames.keys()),
        "rowCounts": {k: int(len(v)) for k, v in frames.items()},
        "totalRows": int(sum(len(v) for v in frames.values())),
        "validationErrors": validation["validationErrors"],
        "isValid": len(validation["validationErrors"]) == 0,
    }
    (ds_dir / "metadata.json").write_text(json.dumps(metadata, indent=2), encoding="utf-8")
    return metadata


def list_datasets() -> List[Dict[str, Any]]:
    items = []
    for meta_path in DATASETS_DIR.glob("*/metadata.json"):
        try:
            items.append(json.loads(meta_path.read_text(encoding="utf-8")))
        except Exception:
            continue
    items.sort(key=lambda x: x.get("uploadedAt", ""), reverse=True)
    return items


def get_dataset_metadata(dataset_id: str) -> Dict[str, Any]:
    meta_path = DATASETS_DIR / dataset_id / "metadata.json"
    if not meta_path.exists():
        raise FileNotFoundError(f"Dataset not found: {dataset_id}")
    return json.loads(meta_path.read_text(encoding="utf-8"))


def load_dataset_frames(dataset_id: str) -> Dict[str, pd.DataFrame]:
    meta = get_dataset_metadata(dataset_id)
    return load_raw_frames(Path(meta["rawPath"]))


def load_raw_frames(raw_path: Path) -> Dict[str, pd.DataFrame]:
    ext = raw_path.suffix.lower()
    frames: Dict[str, pd.DataFrame] = {}
    if ext == ".csv":
        df = pd.read_csv(raw_path)
        frames["csv_data"] = _normalize_df(df)
        return frames

    xls = pd.ExcelFile(raw_path)
    for sheet in xls.sheet_names:
        df = pd.read_excel(xls, sheet_name=sheet)
        frames[sheet.strip().lower()] = _normalize_df(df)
    return frames


def get_dataset_preview(dataset_id: str, sheet: Optional[str] = None, limit: int = 25) -> Dict[str, Any]:
    frames = load_dataset_frames(dataset_id)
    target_sheet = sheet.lower() if sheet and sheet.lower() in frames else next(iter(frames.keys()))
    df = frames[target_sheet]
    return {
        "datasetId": dataset_id,
        "sheets": list(frames.keys()),
        "activeSheet": target_sheet,
        "columns": list(df.columns),
        "totalRows": int(len(df)),
        "rows": _df_preview(df, limit=limit),
    }


def validate_and_profile(frames: Dict[str, pd.DataFrame], filename: str = "") -> Dict[str, Any]:
    validation_errors: List[Dict[str, Any]] = []
    sheet_profiles: Dict[str, Any] = {}
    relationships: List[Dict[str, Any]] = []

    is_multi_sheet = "parts_master" in frames or len(frames) > 1
    if is_multi_sheet:
        for req in CORE_SHEETS:
            if req not in frames:
                validation_errors.append({
                    "sheet": req,
                    "severity": "ERROR",
                    "message": f"Missing core sheet '{req}' in workbook {filename}",
                })

    for sheet_name, df in frames.items():
        num_cols = list(df.select_dtypes(include=[np.number]).columns)
        cat_cols = [c for c in df.columns if c not in num_cols]
        missing_by_col = {str(c): int(df[c].isna().sum()) for c in df.columns}
        pk_col = {
            "parts_master": "part_code",
            "asset_master": "machine_code",
            "supplier_master": "supplier_code",
            "inventory_transactions": "transaction_code",
            "maintenance_work_orders": "work_order_code",
            "purchase_orders": "po_number",
        }.get(sheet_name)

        dup_count = int(df.duplicated().sum())
        pk_dups = 0
        if pk_col and pk_col in df.columns:
            pk_dups = int(df[pk_col].dropna().duplicated().sum())
            if pk_dups > 0:
                validation_errors.append({
                    "sheet": sheet_name,
                    "severity": "WARNING",
                    "message": f"Detected {pk_dups} duplicate primary key(s) on '{pk_col}'",
                })

        stats_summary = {}
        if num_cols:
            desc = df[num_cols].describe().to_dict()
            for col, s_dict in desc.items():
                stats_summary[str(col)] = {k: _to_json_safe(v) for k, v in s_dict.items()}

        sheet_profiles[sheet_name] = {
            "rowCount": int(len(df)),
            "columnCount": int(len(df.columns)),
            "columns": [
                {
                    "name": str(c),
                    "dtype": str(df[c].dtype),
                    "kind": "numerical" if c in num_cols else "categorical",
                    "missingCount": int(df[c].isna().sum()),
                    "missingPct": round(float(df[c].isna().mean() * 100.0), 2) if len(df) else 0.0,
                    "uniqueCount": int(df[c].nunique(dropna=True)),
                }
                for c in df.columns
            ],
            "numericalColumns": num_cols,
            "categoricalColumns": cat_cols,
            "duplicateRows": dup_count,
            "duplicatePrimaryKeys": pk_dups,
            "missingValuesTotal": int(sum(missing_by_col.values())),
            "numericStats": stats_summary,
        }

    # Validate relational integrity across sheets
    if "parts_master" in frames and "asset_master" in frames:
        parts = frames["parts_master"]
        assets = frames["asset_master"]
        if "compatible_machine_code" in parts.columns and "machine_code" in assets.columns:
            p_keys = set(parts["compatible_machine_code"].dropna().astype(str))
            a_keys = set(assets["machine_code"].dropna().astype(str))
            orphans = sorted(p_keys - a_keys)
            relationships.append({
                "from": "parts_master.compatible_machine_code",
                "to": "asset_master.machine_code",
                "matchedCount": int(len(p_keys & a_keys)),
                "unmatchedKeys": orphans[:10],
            })
            if orphans:
                validation_errors.append({
                    "sheet": "parts_master",
                    "severity": "WARNING",
                    "message": f"Unmatched compatible_asset_id / machine_code values: {orphans[:5]}",
                })

    if "parts_master" in frames and "supplier_master" in frames:
        parts = frames["parts_master"]
        sups = frames["supplier_master"]
        if "supplier_code" in parts.columns and "supplier_code" in sups.columns:
            p_sup = set(parts["supplier_code"].dropna().astype(str))
            s_keys = set(sups["supplier_code"].dropna().astype(str))
            orphans = sorted(p_sup - s_keys)
            relationships.append({
                "from": "parts_master.supplier_code",
                "to": "supplier_master.supplier_code",
                "matchedCount": int(len(p_sup & s_keys)),
                "unmatchedKeys": orphans[:10],
            })

    if "demand_history" in frames and "parts_master" in frames:
        dh = frames["demand_history"]
        parts = frames["parts_master"]
        if "part_code" in dh.columns and "part_code" in parts.columns:
            d_keys = set(dh["part_code"].dropna().astype(str))
            p_keys = set(parts["part_code"].dropna().astype(str))
            orphans = sorted(d_keys - p_keys)
            relationships.append({
                "from": "demand_history.part_code",
                "to": "parts_master.part_code",
                "matchedCount": int(len(d_keys & p_keys)),
                "unmatchedKeys": orphans[:10],
            })

    if "maintenance_work_orders" in frames and "asset_master" in frames:
        wo = frames["maintenance_work_orders"]
        assets = frames["asset_master"]
        if "machine_code" in wo.columns and "machine_code" in assets.columns:
            w_keys = set(wo["machine_code"].dropna().astype(str))
            a_keys = set(assets["machine_code"].dropna().astype(str))
            relationships.append({
                "from": "maintenance_work_orders.machine_code",
                "to": "asset_master.machine_code",
                "matchedCount": int(len(w_keys & a_keys)),
                "unmatchedKeys": sorted(w_keys - a_keys)[:10],
            })

    return {
        "sheetProfiles": sheet_profiles,
        "relationships": relationships,
        "validationErrors": validation_errors,
    }


def get_dataset_profile(dataset_id: str) -> Dict[str, Any]:
    meta = get_dataset_metadata(dataset_id)
    frames = load_dataset_frames(dataset_id)
    prof = validate_and_profile(frames, meta["filename"])
    return {
        "metadata": meta,
        **prof,
    }


def build_joined_demand_frame(frames: Dict[str, pd.DataFrame]) -> pd.DataFrame:
    """
    Joins demand_history + parts_master + asset_master + supplier_master + aggregated
    inventory_transactions and maintenance_work_orders using part_code / machine_code / supplier_code.
    Preserves all rows without silently discarding records.
    """
    if "csv_data" in frames:
        return frames["csv_data"].copy()

    dh = frames.get("demand_history", pd.DataFrame()).copy()
    parts = frames.get("parts_master", pd.DataFrame()).copy()
    assets = frames.get("asset_master", pd.DataFrame()).copy()
    suppliers = frames.get("supplier_master", pd.DataFrame()).copy()
    tx = frames.get("inventory_transactions", pd.DataFrame()).copy()
    wo = frames.get("maintenance_work_orders", pd.DataFrame()).copy()

    if dh.empty or parts.empty:
        return parts if not parts.empty else dh

    # Filter monthly history if mixed granularities exist, keeping fallback if only one granularity exists
    if "granularity" in dh.columns:
        monthly_only = dh[dh["granularity"].astype(str).str.upper() == "MONTHLY"].copy()
        if len(monthly_only) >= 12:
            dh = monthly_only

    if "period_date" in dh.columns:
        dh["period_date"] = pd.to_datetime(dh["period_date"], errors="coerce")
        dh = dh.sort_values(["part_code", "period_date"]).reset_index(drop=True)
        dh["month"] = dh["period_date"].dt.month.fillna(1).astype(int)
        dh["quarter"] = dh["period_date"].dt.quarter.fillna(1).astype(int)
        dh["day_of_week"] = dh["period_date"].dt.dayofweek.fillna(0).astype(int)
        dh["year"] = dh["period_date"].dt.year.fillna(2026).astype(int)
        dh["seasonality_factor"] = np.sin((dh["month"] - 1) * np.pi / 6.0).round(4)

    # Lag & rolling demand features per part (strictly ordered chronologically)
    if "actual_quantity" in dh.columns and "part_code" in dh.columns:
        dh["actual_quantity"] = pd.to_numeric(dh["actual_quantity"], errors="coerce")
        grp = dh.groupby("part_code")["actual_quantity"]
        dh["prev_month_consumption"] = grp.shift(1).fillna(grp.transform("mean")).fillna(0.0)
        dh["lag_2m_consumption"] = grp.shift(2).fillna(dh["prev_month_consumption"])
        dh["rolling_3m_avg_demand"] = (
            grp.shift(1).rolling(3, min_periods=1).mean().reset_index(level=0, drop=True)
        ).fillna(dh["prev_month_consumption"])

    # Aggregate transaction & work-order signals per part
    if not tx.empty and "part_code" in tx.columns:
        tx["quantity"] = pd.to_numeric(tx.get("quantity", 0), errors="coerce").fillna(0)
        tx_agg = tx.groupby("part_code").agg(
            tx_count=("quantity", "count"),
            total_issued_qty=("quantity", "sum"),
        ).reset_index()
        parts = parts.merge(tx_agg, on="part_code", how="left")

    if not wo.empty and "part_code" in wo.columns:
        wo["downtime_hours"] = pd.to_numeric(wo.get("downtime_hours", 0), errors="coerce").fillna(0)
        wo["is_breakdown"] = wo.get("maintenance_type", pd.Series("", index=wo.index)).astype(str).str.upper().isin(["EMERGENCY", "CORRECTIVE"]).astype(int)
        wo_agg = wo.groupby("part_code").agg(
            wo_frequency=("downtime_hours", "count"),
            breakdown_wo_count=("is_breakdown", "sum"),
            part_wo_downtime_hours=("downtime_hours", "sum"),
        ).reset_index()
        parts = parts.merge(wo_agg, on="part_code", how="left")

    if not assets.empty and "compatible_machine_code" in parts.columns and "machine_code" in assets.columns:
        asset_cols = [c for c in ["machine_code", "machine_category", "asset_criticality", "failure_history_count", "downtime_hours"] if c in assets.columns]
        parts = parts.merge(
            assets[asset_cols].rename(columns={"machine_code": "compatible_machine_code", "downtime_hours": "asset_downtime_hours"}),
            on="compatible_machine_code",
            how="left",
        )

    if not suppliers.empty and "supplier_code" in parts.columns and "supplier_code" in suppliers.columns:
        sup_cols = [c for c in ["supplier_code", "avg_lead_time_days", "quality_rating"] if c in suppliers.columns]
        parts = parts.merge(suppliers[sup_cols], on="supplier_code", how="left")

    part_join_cols = [c for c in parts.columns if c not in ("machine_code",)]
    joined = dh.merge(parts[part_join_cols], on="part_code", how="left", suffixes=("", "_part"))
    joined["part_id"] = joined["part_code"].astype(str)
    joined["actual_demand_qty"] = pd.to_numeric(joined["actual_quantity"], errors="coerce")
    return joined
