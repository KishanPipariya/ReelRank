"""Choose backdrops that do not repeat the poster artwork."""
from __future__ import annotations

import hashlib
import json
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import urlparse

import cv2
import numpy as np
from curl_cffi import requests
from curl_cffi.requests.errors import RequestsError

from .fileio import atomic_write_text
from .http import ThreadLocalSessionPool

ARTWORK_CACHE = Path(".reelrank-cache/artwork-selection-v1.json")
ARTWORK_CACHE_AGE = timedelta(days=30)


def _image_url(url: str, size: str) -> str:
    """Accept only known image hosts. Use smaller TMDB images for comparison."""
    parsed = urlparse(url)
    if parsed.scheme != "https" or parsed.username or parsed.password or parsed.port not in (None, 443):
        return ""
    if parsed.hostname == "image.tmdb.org":
        parts = parsed.path.split("/")
        if len(parts) == 4 and parts[1:3] == ["t", "p"] and parts[3]:
            return ""  # An image size and a filename are required.
        if len(parts) == 5 and parts[1:3] == ["t", "p"] and parts[4]:
            return f"https://image.tmdb.org/t/p/{size}/{parts[4]}"
    if parsed.hostname == "s.ltrbxd.com":
        return url
    return ""


def _image_features(client, url: str):
    response = client.get(url)
    response.raise_for_status()
    image = cv2.imdecode(np.frombuffer(response.content, dtype=np.uint8), cv2.IMREAD_GRAYSCALE)
    if image is None or min(image.shape) < 32:
        raise ValueError("Invalid artwork image")
    scale = min(1, 640 / max(image.shape))
    if scale < 1:
        image = cv2.resize(image, None, fx=scale, fy=scale)
    return cv2.ORB_create(nfeatures=1200, nlevels=10).detectAndCompute(image, None)


def _same_artwork(first, second) -> bool:
    """Match local features so crops and text overlays can still be detected."""
    a_points, a = first
    b_points, b = second
    if a is None or b is None or len(a) < 2 or len(b) < 2:
        return False
    matches = cv2.BFMatcher(cv2.NORM_HAMMING).knnMatch(a, b, k=2)
    good = [m for pair in matches if len(pair) == 2 for m, n in [pair] if m.distance < 0.75 * n.distance]
    if len(good) < 18:
        return False
    source = np.float32([a_points[m.queryIdx].pt for m in good]).reshape(-1, 1, 2)
    target = np.float32([b_points[m.trainIdx].pt for m in good]).reshape(-1, 1, 2)
    _, mask = cv2.findHomography(source, target, cv2.RANSAC, 4)
    return mask is not None and int(mask.sum()) >= 18 and float(mask.mean()) >= 0.45


def _backdrop_candidates(client, movie_id: int, api_key: str) -> list[str]:
    response = client.get(
        f"https://api.themoviedb.org/3/movie/{movie_id}/images", params={"api_key": api_key}
    )
    response.raise_for_status()
    payload = response.json()
    records = payload.get("backdrops", []) if isinstance(payload, dict) else []
    ranked = sorted(
        (item for item in records if isinstance(item, dict) and isinstance(item.get("file_path"), str)
         and item["file_path"].startswith("/") and "/" not in item["file_path"][1:]),
        key=lambda item: (
            bool(item.get("iso_639_1")),
            -(item.get("vote_count") or 0),
            -(item.get("width") or 0),
            item["file_path"],
        ),
    )
    return list(dict.fromkeys(f"https://image.tmdb.org/t/p/w780{item['file_path']}" for item in ranked))[:12]


def _select_backdrop(client, poster: str, backdrop: str, movie_id: int, api_key: str) -> str:
    poster_thumb = _image_url(poster, "w342")
    backdrop_thumb = _image_url(backdrop, "w780")
    if not poster_thumb or not backdrop_thumb:
        raise ValueError("Unsupported artwork URL")
    poster_features = _image_features(client, poster_thumb)
    if poster_thumb != backdrop_thumb and not _same_artwork(poster_features, _image_features(client, backdrop_thumb)):
        return backdrop
    failed = False
    for candidate in _backdrop_candidates(client, movie_id, api_key):
        if _image_url(candidate, "w780") == backdrop_thumb:
            continue
        try:
            if not _same_artwork(poster_features, _image_features(client, _image_url(candidate, "w780"))):
                return candidate
        except (RequestsError, ValueError, cv2.error):
            failed = True
    if failed:
        raise ValueError("Could not check all alternative backdrops")
    return backdrop


def select_distinct_backdrops(metadata: dict[int, dict | None], api_key: str, progress=None) -> dict[int, str]:
    """Return selected URLs without changing the cached TMDB metadata."""
    if not api_key:
        return {}
    cv2.setNumThreads(1)
    now = datetime.now(timezone.utc)
    try:
        cache = json.loads(ARTWORK_CACHE.read_text(encoding="utf-8"))
        if not isinstance(cache, dict):
            cache = {}
    except (OSError, ValueError):
        cache = {}
    selected = {}
    pending = []
    for index, value in metadata.items():
        if not isinstance(value, dict):
            continue
        poster, backdrop, movie_id = value.get("poster_url"), value.get("backdrop_url"), value.get("tmdb_id")
        if not isinstance(poster, str) or not isinstance(backdrop, str) or not poster or not backdrop:
            continue
        if not isinstance(movie_id, int) or isinstance(movie_id, bool) or movie_id <= 0:
            continue
        key = hashlib.sha256(json.dumps([movie_id, poster, backdrop]).encode()).hexdigest()
        entry = cache.get(key)
        try:
            age = now - datetime.fromisoformat(entry["checked_at"])
            if timedelta(0) <= age <= ARTWORK_CACHE_AGE and isinstance(entry["backdrop"], str):
                selected[index] = entry["backdrop"]
                continue
        except (TypeError, KeyError, ValueError):
            pass
        pending.append((index, key, poster, backdrop, movie_id))
    task = progress.add_task("Checking poster and backdrop artwork", total=len(pending)) if progress else None
    if not pending:
        return selected
    # TMDB's API can reject browser impersonation at the TLS layer.
    with ThreadLocalSessionPool(lambda: requests.Session(timeout=30)) as sessions:
        def check(entry):
            index, key, poster, backdrop, movie_id = entry
            try:
                result = _select_backdrop(sessions.get(), poster, backdrop, movie_id, api_key)
                return index, key, result
            except (RequestsError, ValueError, TypeError, cv2.error):
                return index, key, None

        with ThreadPoolExecutor(max_workers=12) as executor:
            for completed, (index, key, result) in enumerate(executor.map(check, pending), 1):
                if result is not None:
                    selected[index] = result
                    cache[key] = {"checked_at": now.isoformat(), "backdrop": result}
                if progress is not None:
                    progress.advance(task)
                if completed % 500 == 0:
                    _write_artwork_cache(cache)
    _write_artwork_cache(cache)
    return selected


def _write_artwork_cache(cache: dict) -> None:
    try:
        ARTWORK_CACHE.parent.mkdir(parents=True, exist_ok=True)
        atomic_write_text(ARTWORK_CACHE, json.dumps(cache, separators=(",", ":")))
    except OSError:
        pass
