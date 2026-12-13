"""NeverBounce single check: the second email checker. Only `valid` passes; anything else, and every error, fails closed.
The docs do not state error shapes, credit cost or rate limits, so a reply that is not HTTP 200 with status "success" is an error."""

from __future__ import annotations

import json
import sys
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
        no_credits = ", out of credits" if "credit" in str(body.get("message") or "").lower() else ""  # never copy the reply text: it could hold the key
        raise NeverBounceError(f"check failed: http {status}, status {body.get('status')!r}{no_credits}")
    log_cost("neverbounce", 1, None, note=f"check:{email.rsplit('@', 1)[-1]} credits:{json.dumps(body.get('credits_info'))[:200]}")
    if body.get("result") not in RESULTS:
        raise NeverBounceError(f"unknown result {body.get('result')!r}")
    ci = body.get("credits_info") or {}
    left = [ci.get("paid_credits_remaining"), ci.get("free_credits_remaining")]
    credits_left = sum(left) if all(isinstance(v, int) for v in left) else None  # None = the reply did not say
    return {"result": body["result"], "flags": list(body.get("flags") or []), "checked_at": datetime.now(timezone.utc).isoformat(), "credits_left": credits_left}


NB_LOW = 10  # credits left at or under this: stop using NeverBounce


def nb_switch(db, credits_left, error: str = "") -> bool:
    """The owner does not renew NeverBounce (2026-12-14). When the credits left are at or under NB_LOW, or a failed check says credits, set
    nb_enabled false for good so ZeroBounce alone decides from the next lead on. True when it switched. A reply that does not say (None) never switches."""
    if not ((credits_left is not None and credits_left <= NB_LOW) or "credit" in error.lower()):
        return False
    from gtm.settings_store import set_setting
    set_setting(db, "nb_enabled", False)
    print("NeverBounce credits are out: nb_enabled is now false, ZeroBounce alone decides from here on", file=sys.stderr)
    return True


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
