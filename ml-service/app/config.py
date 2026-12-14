from pathlib import Path
import os

BASE_DIR = Path(__file__).resolve().parent.parent
STORAGE_DIR = Path(os.getenv("SPAREIQ_ML_STORAGE", str(BASE_DIR / "storage"))).resolve()
DATASETS_DIR = STORAGE_DIR / "datasets"
MODELS_DIR = STORAGE_DIR / "models"
PREDICTIONS_DIR = STORAGE_DIR / "predictions"
SAMPLE_WORKBOOK_PATH = (BASE_DIR.parent / "data" / "spareiq_sample_dataset.xlsx").resolve()

for _dir in (DATASETS_DIR, MODELS_DIR, PREDICTIONS_DIR):
    _dir.mkdir(parents=True, exist_ok=True)

ALLOWED_DATASET_EXTENSIONS = {".xlsx", ".xls", ".csv"}
MAX_UPLOAD_BYTES = 25 * 1024 * 1024
