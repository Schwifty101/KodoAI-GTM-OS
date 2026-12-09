"""NeverBounce single check: the second email checker. Only `valid` passes; anything else, and every error, fails closed.
The docs do not state error shapes, credit cost or rate limits, so a reply that is not HTTP 200 with status "success" is an error."""

from __future__ import annotations

import json
from datetime import datetime, timezone

import httpx

from gtm import budget
from gtm.config import get_settings
from gtm.costs import log_cost
from gtm.mailhost import mail_host

URL = "https://api.neverbounce.com/v4.2/single/check"
RESULTS = {"valid", "invalid", "disposable", "catchall", "unknown"}


class NeverBounceError(RuntimeError):
    """No key, no network, a non-200 reply, status not "success" or an unknown result. Never carries the key."""


def _http(email: str, key: str) -> tuple[int, dict]:
    try:
        r = httpx.get(URL, params={"key": key, "email": email, "credits_info": 1, "timeout": 10}, timeout=30)
    except httpx.HTTPError as e:  # the message may hold the URL, and the URL holds the key
        raise NeverBounceError(f"request failed: {type(e).__name__}") from None
    try:
        return r.status_code, r.json()
    except ValueError:
        return r.status_code, {}


def nb_check(email: str, http=_http, key: str | None = None) -> dict:
    """One paid check: {"result", "flags", "checked_at"}. Raises BudgetExceeded over the daily cap, NeverBounceError on any failure.
    Every answered call writes a cost_log row (1 unit) with the credits_info reply in the note."""
    key = get_settings().neverbounce_api_key if key is None else key
    if not key:
        raise NeverBounceError("NEVERBOUNCE_API_KEY is not set")
    budget.require("neverbounce", 1)
    status, body = http(email, key)
    if status != 200 or body.get("status") != "success":
        raise NeverBounceError(f"check failed: http {status}, status {body.get('status')!r}")
    log_cost("neverbounce", 1, None, note=f"check:{email.rsplit('@', 1)[-1]} credits:{json.dumps(body.get('credits_info'))[:200]}")
    if body.get("result") not in RESULTS:
        raise NeverBounceError(f"unknown result {body.get('result')!r}")
    return {"result": body["result"], "flags": list(body.get("flags") or []), "checked_at": datetime.now(timezone.utc).isoformat()}


def nb_passes(result: str, email: str) -> bool:
    """The one rule (owner, 2026-12-09, from a sample of 89 emails): `valid` passes; `catchall` passes unless the mail host is a filter
    (Proofpoint and the like accept everything); `unknown`, `invalid` and `disposable` do not. A catch-all server accepts mail, so it does not bounce on the spot."""
    return result == "valid" or (result == "catchall" and mail_host(email.rsplit("@", 1)[-1]) != "gateway")


def neverbounce_passes(email: str) -> bool:
    """For the send re-check list. Fails closed on any error; a spent daily cap raises BudgetExceeded, like Hunter's."""
    try:
        return nb_passes(nb_check(email)["result"], email)
    except NeverBounceError:
        return False
