"""ZeroBounce single check: the gate checker (spec 2026-12-10 bounce rate v2). Keys are tried in order: a 200 reply with an
`error` (credits out, bad key) or any non-200 moves on to the next key. Every failure raises; nothing here passes on an error."""

from __future__ import annotations

from datetime import datetime, timezone

import httpx

from gtm import budget
from gtm.config import get_settings
from gtm.costs import log_cost

URL = "https://api-us.zerobounce.net/v2/validate"
STATUSES = {"valid", "invalid", "catch-all", "unknown", "spamtrap", "abuse", "do_not_mail"}
HARD = {"invalid", "abuse", "spamtrap", "do_not_mail"}


class ZeroBounceError(RuntimeError):
    """No key, no network, every key refused, or an unknown status. Never carries a key."""


def _http(email: str, key: str) -> tuple[int, dict]:
    try:
        r = httpx.get(URL, params={"api_key": key, "email": email}, timeout=45)
    except httpx.HTTPError as e:  # the message may hold the URL, and the URL holds the key
        raise ZeroBounceError(f"request failed: {type(e).__name__}") from None
    try:
        return r.status_code, r.json()
    except ValueError:
        return r.status_code, {}


def zb_check(email: str, http=_http, keys: list[str] | None = None) -> dict:
    """One paid check: {"status", "sub_status", "checked_at"}. Raises BudgetExceeded over the daily cap, ZeroBounceError on any failure.
    Every answered call writes one cost_log row (1 unit, domain only in the note)."""
    keys = list(get_settings().zerobounce_keys) if keys is None else keys
    if not keys:
        raise ZeroBounceError("ZEROBOUNCE_API_KEY is not set")
    budget.require("zerobounce", 1)
    for i, key in enumerate(keys, 1):
        status, body = http(email, key)
        if status != 200 or "status" not in body:
            continue  # credits out or a bad key: try the next one
        log_cost("zerobounce", 1, None, note=f"check:{email.rsplit('@', 1)[-1]} key:{i}")
        if body["status"] not in STATUSES:
            raise ZeroBounceError(f"unknown status {body['status']!r}")
        return {"status": body["status"], "sub_status": body.get("sub_status") or "", "checked_at": datetime.now(timezone.utc).isoformat()}
    raise ZeroBounceError(f"every key ({len(keys)}) refused the check")


def zb_hard_negative(status: str | None) -> bool:
    """Blocks in both gate modes."""
    return status in HARD


def zb_decision(zb_status: str | None, nb_result: str | None) -> bool:
    """The enforce rule: ZeroBounce `valid` and NeverBounce not `invalid`/`disposable`."""
    return zb_status == "valid" and nb_result not in ("invalid", "disposable")
