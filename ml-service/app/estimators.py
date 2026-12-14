import numpy as np
from sklearn.base import BaseEstimator, RegressorMixin


class CrostonSBAForecaster(BaseEstimator, RegressorMixin):
    """
    Syntetos-Boylan Approximation (SBA) of Croston's method for intermittent
    spare-parts demand, wrapped as a Scikit-learn compatible regressor.
    Learns per-part smoothed demand size and inter-demand interval during fit().
    """

    def __init__(self, alpha: float = 0.25):
        self.alpha = alpha

    def fit(self, X, y):
        y_arr = np.asarray(y, dtype=float)
        part_ids = X["part_id"].astype(str).values if hasattr(X, "columns") and "part_id" in X.columns else None

        self.global_mean_ = float(np.mean(y_arr)) if len(y_arr) else 0.0
        self.part_forecasts_ = {}

        if part_ids is not None:
            for pid in np.unique(part_ids):
                series = y_arr[part_ids == pid]
                self.part_forecasts_[pid] = self._sba_forecast(series)
        return self

    def predict(self, X):
        if hasattr(X, "columns") and "part_id" in X.columns:
            preds = [
                self.part_forecasts_.get(str(pid), self.global_mean_)
                for pid in X["part_id"].values
            ]
            return np.asarray(preds, dtype=float)
        n = len(X)
        return np.full(n, self.global_mean_, dtype=float)

    def _sba_forecast(self, series: np.ndarray) -> float:
        if len(series) == 0:
            return 0.0
        non_zero = series[series > 0]
        if len(non_zero) == 0:
            return 0.0
        z = float(non_zero[0])
        p = 1.0
        q = 1
        a = self.alpha
        for val in series[1:]:
            if val > 0:
                z = a * float(val) + (1.0 - a) * z
                p = a * float(q) + (1.0 - a) * p
                q = 1
            else:
                q += 1
        p = max(1.0, p)
        return max(0.0, (1.0 - a / 2.0) * (z / p))
