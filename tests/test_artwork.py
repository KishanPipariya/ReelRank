import json
from contextlib import nullcontext

import cv2
import numpy as np

from reelrank import artwork


def test_image_urls_accept_only_known_hosts():
    url = "https://image.tmdb.org/t/p/w500/example.jpg"
    assert artwork._image_url(url, "w342") == "https://image.tmdb.org/t/p/w342/example.jpg"
    assert artwork._image_url("https://example.com/t/p/w500/example.jpg", "w342") == ""
    assert artwork._image_url("http://image.tmdb.org/t/p/w500/example.jpg", "w342") == ""


def test_feature_matching_detects_a_crop_and_rejects_different_art():
    rng = np.random.default_rng(42)
    image = rng.integers(0, 256, (500, 500), dtype=np.uint8)
    other = rng.integers(0, 256, (500, 500), dtype=np.uint8)
    detector = cv2.ORB_create(nfeatures=1200, nlevels=10)
    features = detector.detectAndCompute(image, None)
    crop = detector.detectAndCompute(image[30:470, 70:430], None)
    different = detector.detectAndCompute(other, None)
    assert artwork._same_artwork(features, crop)
    assert not artwork._same_artwork(features, different)


def test_selection_uses_first_distinct_alternative(monkeypatch):
    poster = "https://image.tmdb.org/t/p/w500/poster.jpg"
    backdrop = "https://image.tmdb.org/t/p/w780/current.jpg"
    alternative = "https://image.tmdb.org/t/p/w780/alternative.jpg"
    monkeypatch.setattr(artwork, "_image_features", lambda _, url: url)
    monkeypatch.setattr(artwork, "_same_artwork", lambda _, url: "current" in url)
    monkeypatch.setattr(artwork, "_backdrop_candidates", lambda *_: [backdrop, alternative])
    assert artwork._select_backdrop(None, poster, backdrop, 1, "key") == alternative
    monkeypatch.setattr(artwork, "_backdrop_candidates", lambda *_: [backdrop])
    assert artwork._select_backdrop(None, poster, backdrop, 1, "key") == backdrop


def test_selection_caches_results_and_retries_failures(monkeypatch, tmp_path):
    cache = tmp_path / "artwork.json"
    monkeypatch.setattr(artwork, "ARTWORK_CACHE", cache)
    monkeypatch.setattr(artwork, "ThreadLocalSessionPool", lambda *_: nullcontext(type("Pool", (), {"get": lambda _: None})()))
    values = {0: {"tmdb_id": 1, "poster_url": "poster", "backdrop_url": "backdrop"}}
    calls = []
    monkeypatch.setattr(artwork, "_select_backdrop", lambda *args: calls.append(args) or "alternative")
    assert artwork.select_distinct_backdrops(values, "key") == {0: "alternative"}
    assert artwork.select_distinct_backdrops(values, "key") == {0: "alternative"}
    assert len(calls) == 1
    assert len(json.loads(cache.read_text())) == 1
    def fail(*_):
        raise ValueError("unavailable")
    monkeypatch.setattr(artwork, "_select_backdrop", fail)
    values[0]["backdrop_url"] = "different"
    assert artwork.select_distinct_backdrops(values, "key") == {}
