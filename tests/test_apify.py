"""Apify run timeouts, abort and bad keys: fake httpx, no network, no sleeping."""

import httpx
import pytest

from gtm import apify
from gtm.apify import choose_key


class _R:
    def __init__(self, data, code=200):
        self._d, self.status_code = data, code

    def json(self):
        return self._d

    def raise_for_status(self):
        pass


def _fake(monkeypatch, statuses, dataset=None):
    """statuses: successive run polls; an Exception instance is raised."""
    calls = {"abort": 0}
    monkeypatch.setattr(apify.time, "sleep", lambda s: None)
    monkeypatch.setattr(apify.budget, "require", lambda *a, **k: None)
    monkeypatch.setattr(apify, "get_settings", lambda: type("S", (), {"apify_keys": ["k"]})())
    monkeypatch.setattr(apify, "remaining_usd", lambda k: 5.0)
    seq = iter(statuses)

    def post(url, **kw):
        if url.endswith("/abort"):
            calls["abort"] += 1
            return _R({})
        return _R({"data": {"id": "r1", "status": "RUNNING", "defaultDatasetId": "d1"}})

    def get(url, **kw):
        if "/datasets/" in url:
            if isinstance(dataset, Exception):
                raise dataset
            return _R([{"a": 1}])
        x = next(seq, None)
        if isinstance(x, Exception):
            raise x
        return _R({"data": {"id": "r1", "status": x or "SUCCEEDED", "defaultDatasetId": "d1", "usageTotalUsd": 0.1}})

    monkeypatch.setattr(httpx, "post", post)
    monkeypatch.setattr(httpx, "get", get)
    return calls


def test_poll_survives_timeout_and_does_not_abort_finished_run(monkeypatch):
    calls = _fake(monkeypatch, [httpx.ReadTimeout("slow"), "RUNNING", "SUCCEEDED"])
    assert apify.run_actor("a", {}) == ([{"a": 1}], 0.1)
    assert calls["abort"] == 0


def test_poll_gives_up_and_aborts(monkeypatch):
    calls = _fake(monkeypatch, ["RUNNING"] * 10_000)
    with pytest.raises(RuntimeError, match="still running"):
        apify.run_actor("a", {})
    assert calls["abort"] == 1


def test_dataset_failure_aborts_and_reraises(monkeypatch):
    calls = _fake(monkeypatch, ["SUCCEEDED"], dataset=httpx.ReadTimeout("slow"))
    with pytest.raises(httpx.ReadTimeout):
        apify.run_actor("a", {})
    assert calls["abort"] == 1


def test_remaining_usd_bad_keys_never_raise(monkeypatch):
    monkeypatch.setattr(httpx, "get", lambda *a, **k: _R({"error": {}}, 401))
    assert apify.remaining_usd("bad") < 0
    monkeypatch.setattr(httpx, "get", lambda *a, **k: (_ for _ in ()).throw(httpx.ReadTimeout("x")))
    assert apify.remaining_usd("slow") < 0
    with pytest.raises(RuntimeError):
        choose_key({"bad": apify.remaining_usd("slow")})
    assert choose_key({"bad": -1e9, "ok": 3.0}) == "ok"


def test_poll_survives_an_answer_without_data(monkeypatch):
    """A 429 or 5xx while polling must not abort a run that is still going."""
    import httpx
    from gtm import apify
    monkeypatch.setattr(apify.time, "sleep", lambda s: None)
    monkeypatch.setattr(apify.budget, "require", lambda *a, **k: None)
    monkeypatch.setattr(apify, "get_settings", lambda: type("S", (), {"apify_keys": ["k"]})())
    monkeypatch.setattr(apify, "remaining_usd", lambda k: 5.0)
    posts, n = [], {"n": 0}

    class R:
        def __init__(s, d): s._d = d
        def raise_for_status(s): pass
        def json(s): return s._d

    def post(url, **k):
        posts.append(url)
        return R({"data": {"id": "r1", "status": "RUNNING", "defaultDatasetId": "d1"}})

    def get(url, **k):
        if "/actor-runs/" in url:
            n["n"] += 1
            return R({"error": "rate limited"}) if n["n"] < 3 else R({"data": {"status": "SUCCEEDED", "defaultDatasetId": "d1", "usageTotalUsd": 0.1}})
        return R([{"title": "x"}])

    monkeypatch.setattr(httpx, "post", post)
    monkeypatch.setattr(httpx, "get", get)
    items, usd = apify.run_actor("x", {})
    assert items and usd == 0.1 and not any("abort" in u for u in posts)
