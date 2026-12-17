"""Owner-editable settings in the settings table. A missing, unknown or wrong-typed stored value falls back to the default."""
import time
from datetime import date
from typing import Any

from gtm.db import get_db

DEFAULTS: dict[str, bool | int | float | str | dict | list] = {
    "monthly_budget_pkr": 25000, "pkr_per_usd": 276, "weekly_target": 200,
    "allow_paid_gemini": False, "paid_gemini_monthly_cap_usd": 0.0,
    "credit_end_date": "2027-02-09", "credit_balance_usd": 298.0, "credit_balance_as_of": "2026-11-12",
    "gemini_input_usd_per_m": 1.5, "gemini_output_usd_per_m": 9.0,  # third-party prices, unconfirmed
    "gemini_lite_input_usd_per_m": 0.25, "gemini_lite_output_usd_per_m": 1.5,
    "price_hunter_usd_per_credit": 0.0, "price_prospeo_usd_per_credit": 0.0, "price_serper_usd_per_credit": 0.0,  # 0 = unpriced
    # proposed daily caps, owner adjusts
    "cap_apify_usd_day": 2.0, "cap_serper_queries_day": 700, "cap_gemini_usd_day": 5.0,
    "cap_hunter_credits_day": 100, "cap_prospeo_credits_day": 20, "cap_harvest_usd_day": 0.5,
    "cap_neverbounce_day": 200,  # one check per lead about to be selected
    "cap_zerobounce_day": 300,  # select plus the send re-check
    "zb_gate_mode": "shadow",  # shadow (log the verdict, old rule) | enforce (ZeroBounce valid required)
    "nb_enabled": True,  # False = NeverBounce is not called and ZeroBounce alone decides (valid passes, like enforce); zb_gate_mode is then ignored
    "cap_serper_maps_credits_day": 300,  # about 100 Maps calls of 3 credits
    "scrape_provider": "apify",  # apify | serper
    # metro walk (set from docs/spikes/tile_tuning.md); walk_queries is ordered, comma separated
    "walk_schedule_enabled": False, "walk_hour_utc": 13, "walk_tiles_per_run": 3,
    "walk_queries": "med spa,aesthetics clinic", "walk_max_places": 40, "walk_escalate_at": 0.8,
    "fetch_fallback": True,
    "walk_yield_order": True,  # claim pending tiles by smoothed yield, not plain seq
    "clean_category_strict": True,  # reject name-only med spa matches without the Medical spa category
    "send_anytime": False,  # REHEARSAL ONLY: ignores the Mon-Fri 7-11 window. Leave off for real sending.
    "send_pause_from": "", "send_pause_to": "",  # holiday pause, inclusive ISO dates (Chicago day); replies are still read, nothing is scheduled or sent
    "ramp_start": 0,  # first-day sending allowance after a ramp restart; 0 = use the built-in default (Settings.ramp_start, env RAMP_START, 20)
    "cap_microsoft_day": 8,  # first emails to Microsoft-hosted leads per day (Outlook is the strictest filter); 0 = no limit
    "sending_on": False,  # Plan 4: Start sending turns it on, Pause or an auto-pause turns it off
    # Plan 5: sheet import and manual queue
    "sheet_id": "", "sheet_queue_size": 5, "sheet_queue_on": False, "sheet_queue_hour_utc": 13,
    "sheet_writeback_on": False, "import_hunter_allowance_credits": 0.0,
    # Autopilot: state and started_at are written by the controller/UI; limit 0 = no limit; batch_base = leads already in a batch outside the OS
    "autopilot_on": False, "autopilot_limit_usd": 2.0, "autopilot_started_at": "", "autopilot_state": "off",
    "autopilot_target": 100, "batch_base": {"3": 32},
    # Plan 9: recontact policy. days and max_rounds below 1 fall back to the default (see _ok); allowance 0 = no Hunter spend
    "recontact_on": False, "recontact_days": 60, "recontact_max_rounds": 3, "recontact_hunter_allowance_credits": 0.0,
    # Touch 1 design 5.8: contact_history ids the owner released early (skip the days test and the Hunter re-check). CLI only, not in the web UI
    "recontact_early_release": [],
}
TTL = 60
_cache: dict[str, tuple[float, Any]] = {}


def _ok(key: str, v: Any) -> bool:
    d = DEFAULTS[key]
    if isinstance(d, bool) or isinstance(v, bool):
        return isinstance(d, bool) and isinstance(v, bool)
    if key == "autopilot_limit_usd":
        return isinstance(v, (int, float)) and v >= 0
    if key.startswith("price_"):
        return isinstance(v, (int, float)) and v >= 0
    if key in ("ramp_start", "cap_microsoft_day"):
        return isinstance(v, int) and v >= 0
    if key in ("recontact_days", "recontact_max_rounds"):
        return isinstance(v, int) and v >= 1  # a stored 0 or negative must never lift every cooldown
    if isinstance(d, float):
        return isinstance(v, (int, float))
    if key in ("send_pause_from", "send_pause_to"):
        try:
            return isinstance(v, str) and (v == "" or bool(date.fromisoformat(v)))
        except ValueError:
            return False
    if key in ("credit_end_date", "credit_balance_as_of"):
        try:
            return isinstance(v, str) and bool(date.fromisoformat(v))
        except ValueError:
            return False
    if key == "recontact_early_release":
        return isinstance(v, list) and all(isinstance(x, str) for x in v)
    if key == "scrape_provider":
        return v in ("apify", "serper")
    if key == "zb_gate_mode":
        return v in ("shadow", "enforce")
    return isinstance(v, type(d))


def clear_cache() -> None:
    _cache.clear()


def setting(key: str, db=None) -> Any:
    hit = _cache.get(key)
    if hit and time.monotonic() - hit[0] < TTL:
        return hit[1]
    rows = (db or get_db()).table("settings").select("value").eq("key", key).execute().data
    v = rows[0]["value"] if rows and _ok(key, rows[0]["value"]) else DEFAULTS[key]
    _cache[key] = (time.monotonic(), v)
    return v


def set_setting(db, key: str, value: Any) -> None:
    if key not in DEFAULTS:
        raise ValueError(f"unknown setting {key}")
    if not _ok(key, value):
        raise ValueError(f"{key} needs a {type(DEFAULTS[key]).__name__}, got {value!r}")
    db.table("settings").upsert({"key": key, "value": value, "updated_at": "now()"}).execute()
    clear_cache()


def all_settings(db) -> dict[str, Any]:
    stored = {r["key"]: r["value"] for r in db.table("settings").select("key,value").execute().data}
    return {k: stored[k] if k in stored and _ok(k, stored[k]) else d for k, d in DEFAULTS.items()}
