from __future__ import annotations

import math


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    radius = 6371.0
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lambda = math.radians(lng2 - lng1)
    a = math.sin(d_phi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(d_lambda / 2) ** 2
    return radius * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def build_polyline(start_lat: float, start_lng: float, end_lat: float, end_lng: float, curve: float, points: int = 28) -> list[list[float]]:
    output: list[list[float]] = []
    d_lat = end_lat - start_lat
    d_lng = end_lng - start_lng
    length = math.hypot(d_lat, d_lng) or 1.0
    perp_lat = -d_lng / length
    perp_lng = d_lat / length
    for index in range(points):
        t = index / (points - 1)
        bend = math.sin(t * math.pi) * curve
        output.append([round(start_lat + d_lat * t + perp_lat * bend, 6), round(start_lng + d_lng * t + perp_lng * bend, 6)])
    output[0] = [start_lat, start_lng]
    output[-1] = [end_lat, end_lng]
    return output


def interpolate_point(polyline: list[list[float]], progress: float) -> tuple[float, float]:
    if not polyline:
        return 0.0, 0.0
    progress = max(0.0, min(1.0, progress))
    position = progress * (len(polyline) - 1)
    lower = int(math.floor(position))
    upper = min(lower + 1, len(polyline) - 1)
    ratio = position - lower
    lat = polyline[lower][0] + (polyline[upper][0] - polyline[lower][0]) * ratio
    lng = polyline[lower][1] + (polyline[upper][1] - polyline[lower][1]) * ratio
    return round(lat, 6), round(lng, 6)
