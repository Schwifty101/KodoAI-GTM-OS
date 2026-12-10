"""Apify Google Maps runs, with a hard per-run spend cap."""

from __future__ import annotations

import time

import httpx

from gtm import budget
from gtm.config import get_settings

ACTOR = "compass~crawler-google-places"
API = "https://api.apify.com/v2"
MIN_CAP = 0.50  # Apify rejects maxTotalChargeUsd below this (measured)
POLL_GIVE_UP_S = 30 * 60  # stop polling a run after this long, then abort it


def choose_key(remaining: dict[str, float]) -> str:
    key, left = max(remaining.items(), key=lambda kv: kv[1])
    if left < MIN_CAP:
        raise RuntimeError(f"no Apify key has the ${MIN_CAP:.2f} minimum run cap left (best: ${left:.2f})")
    return key


def remaining_usd(key: str) -> float:
    try:
        r = httpx.get(f"{API}/users/me/limits", headers={"Authorization": f"Bearer {key}"}, timeout=60)
        d = r.json()["data"] if r.status_code == 200 else None
        return d["limits"]["maxMonthlyUsageUsd"] - d["current"]["monthlyUsageUsd"]
    except (httpx.HTTPError, ValueError, KeyError, TypeError):
        return -1e9  # bad or slow key: choose_key skips it (raises only if no key is usable)


def run_places(run_input: dict, max_usd: float = MIN_CAP) -> tuple[list[dict], float | None]:
    return run_actor(ACTOR, run_input, max_usd)


def run_actor(actor: str, run_input: dict, max_usd: float = MIN_CAP) -> tuple[list[dict], float | None]:
    """One actor run, stopped by Apify at max_usd. Returns (items, usd charged)."""
    budget.require("apify", max_usd)
    keys = get_settings().apify_keys
    key = choose_key({k: remaining_usd(k) for k in keys})
    h = {"Authorization": f"Bearer {key}"}
    r = httpx.post(f"{API}/acts/{actor}/runs", params={"maxTotalChargeUsd": max_usd}, headers=h, json=run_input, timeout=60)
    r.raise_for_status()
    info = r.json()["data"]
    run_id = info["id"]
    try:
        waited = 0
        while info["status"] in ("READY", "RUNNING"):
            if waited >= POLL_GIVE_UP_S:
                raise RuntimeError(f"Apify run {run_id} still running after {POLL_GIVE_UP_S // 60} min")
            time.sleep(5)
            waited += 5
            try:
                info = httpx.get(f"{API}/actor-runs/{run_id}", headers=h, timeout=60).json()["data"]
            except (httpx.TransportError, KeyError, ValueError):  # timeouts, or a 429/5xx answer without "data": the run is still going, ask again
                pass
        items = httpx.get(f"{API}/datasets/{info['defaultDatasetId']}/items", params={"clean": "true"}, headers=h, timeout=120).json()
    except Exception:
        try:  # stop paying for and holding memory with an abandoned run
            httpx.post(f"{API}/actor-runs/{run_id}/abort", headers=h, timeout=30)
        except Exception:
            pass
        raise
    return items, info.get("usageTotalUsd")


CRAWLER = "apify~website-content-crawler"


def crawl_page(url: str, max_usd: float = 0.05) -> str | None:
    """One page through Apify's website-content-crawler. Verified from the public build schema: input startUrls [{"url"}],
    maxCrawlPages, crawlerType (playwright:adaptive default family); output items carry "text" (and "markdown").
    Per-page price UNVERIFIED (not in the public actor API; pay-per-usage, measure on the first live call).
    Apify's minimum run cap is MIN_CAP, so max_usd is raised to it."""
    from gtm.costs import log_cost

    items, usd = run_actor(CRAWLER, {"startUrls": [{"url": url}], "maxCrawlPages": 1, "maxCrawlDepth": 0, "crawlerType": "playwright:adaptive"}, max(max_usd, MIN_CAP))
    log_cost("apify", 1, usd, note="fetch-fallback:apify")
    return (items[0].get("text") or None) if items else None
