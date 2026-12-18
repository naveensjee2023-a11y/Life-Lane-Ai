from __future__ import annotations

import math

import numpy as np
from sklearn.ensemble import RandomForestRegressor

SEVERITY_WEIGHT = {"low": 0, "moderate": 1, "high": 2, "critical": 3}


def _training_data(seed: int = 42) -> tuple[np.ndarray, np.ndarray]:
    rng = np.random.default_rng(seed)
    samples = 900
    distance = rng.uniform(1.5, 28, samples)
    traffic = rng.uniform(0.05, 0.92, samples)
    severity = rng.integers(0, 4, samples)
    junctions = rng.integers(0, 6, samples)
    hour = rng.integers(0, 24, samples)
    features = np.column_stack([distance, traffic, severity, junctions, hour])
    peak = np.where(((hour >= 8) & (hour <= 11)) | ((hour >= 17) & (hour <= 20)), 1.18, 1.0)
    minutes = (distance * peak * 60) / (38 * (1 - traffic * 0.52))
    minutes += severity * 0.45 + junctions * 0.22 + rng.normal(0, 0.7, samples)
    return features, np.maximum(minutes, 1.0)


FEATURES, TARGETS = _training_data()
MODEL = RandomForestRegressor(
    n_estimators=90,
    max_depth=12,
    min_samples_leaf=2,
    random_state=42,
    n_jobs=-1,
)
MODEL.fit(FEATURES, TARGETS)


def predict_travel_time(distance_km: float, traffic_index: float, severity: str, junction_count: int, hour: int) -> tuple[int, float]:
    features = np.array(
        [[distance_km, traffic_index, SEVERITY_WEIGHT.get(severity, 1), junction_count, hour]],
        dtype=float,
    )
    tree_predictions = np.array([tree.predict(features)[0] for tree in MODEL.estimators_])
    mean = float(tree_predictions.mean()) if tree_predictions.size else float(MODEL.predict(features)[0])
    std = float(tree_predictions.std()) if tree_predictions.size else 0.0
    confidence = max(0.55, min(0.99, 1.0 - (std / max(mean, 1.0))))
    return max(1, math.ceil(mean)), round(confidence, 3)
