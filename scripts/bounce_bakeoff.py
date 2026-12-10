"""Bake-off of email checkers against real outcomes (spec 2026-12-10-bounce-rate-v2-design.md).

  PYTHONPATH=. uv run python scripts/bounce_bakeoff.py build            # labeled set from the database (read-only)
  PYTHONPATH=. uv run python scripts/bounce_bakeoff.py run [--zb N]     # NeverBounce on all, ZeroBounce on up to N (spends credits)
  PYTHONPATH=. uv run python scripts/bounce_bakeoff.py score            # tables, no network

Labeled set and raw answers live in .secrets/ (git-ignored: they hold real emails). `run` resumes: already-answered emails are skipped."""

from __future__ import annotations

import argparse
import json
import random
import sys
from collections import Counter
from datetime import datetime, timedelta, timezone
from pathlib import Path

import httpx

from gtm.config import get_settings
from gtm.costs import log_cost
from gtm.db import fetch_all, get_db
from gtm.neverbounce import NeverBounceError, _http as nb_http

DIR = Path(".secrets")
LABELS, RESULTS = DIR / "bakeoff_labels.json", DIR / "bakeoff_results.json"
ZB_URL = "https://api-us.zerobounce.net/v2/validate"
POLICY = ("5.7.1",)


def _load(p: Path) -> dict:
    return json.loads(p.read_text()) if p.exists() else {}


def build() -> None:
    db = get_db()
    leads = {x["id"]: x for x in fetch_all(lambda: db.table("leads").select("id,owner_email,email_source,hunter_status,hunter_score"))}
    cut = (datetime.now(timezone.utc) - timedelta(days=2)).isoformat()
    lab: dict[str, dict] = {}
    for t in fetch_all(lambda: db.table("touches").select("lead_id,outcome,sent_at").eq("status", "sent").eq("touch_no", 1)):
        e = (leads[t["lead_id"]]["owner_email"] or "").lower()
        if not e:
            continue
        if t["outcome"] == "bounce":
            lab[e] = {"label": "bad", "src": "os", "source": leads[t["lead_id"]]["email_source"]}
        elif t["outcome"] is None and t["sent_at"] < cut and e not in lab:
            lab[e] = {"label": "good", "src": "os", "source": leads[t["lead_id"]]["email_source"]}
    for h in fetch_all(lambda: db.table("contact_history").select("email,outcome")):
        e = (h["email"] or "").lower()
        if not e or e in lab and lab[e]["label"] == "bad":
            continue
        if h["outcome"] == "bounce":
            lab[e] = {"label": "bad", "src": "ledger", "source": "notion"}
        elif h["outcome"] in ("no_reply", "replied", "auto_reply") and e not in lab:
            lab[e] = {"label": "good", "src": "ledger", "source": "notion"}
    # the one known policy block: the address is real, no checker can see it
    if "tbrennan@kalologie.com" in lab:
        lab["tbrennan@kalologie.com"]["label"] = "policy"
    DIR.mkdir(exist_ok=True)
    LABELS.write_text(json.dumps(lab, indent=1))
    print(Counter(v["label"] for v in lab.values()), "->", LABELS)


def _nb(email: str, key: str) -> dict:
    status, body = nb_http(email, key)
    if status != 200 or body.get("status") != "success":
        raise NeverBounceError(f"http {status} {body.get('status')!r}")
    log_cost("neverbounce", 1, None, note="bakeoff")
    return {"result": body.get("result"), "flags": body.get("flags") or []}


def _zb(email: str, keys: list[str], state: dict) -> dict | None:
    """None when every key is out of credits. Never raises with a key in the message."""
    while state["i"] < len(keys):
        try:
            r = httpx.get(ZB_URL, params={"api_key": keys[state["i"]], "email": email}, timeout=45)
            body = r.json()
        except (httpx.HTTPError, ValueError) as e:
            raise RuntimeError(f"zerobounce request failed: {type(e).__name__}") from None
        if r.status_code == 200 and "status" in body:
            keep = ("status", "sub_status", "catchall_domain", "smtp_provider", "mx_found", "free_email", "domain_age_days", "active_in_days")
            return {k: body.get(k) for k in keep}
        print("  zerobounce key", state["i"] + 1, "answered", r.status_code, str(body.get("error") or body)[:120], file=sys.stderr)
        state["i"] += 1
    return None


def run(zb_limit: int) -> None:
    s = get_settings()
    lab, res = _load(LABELS), _load(RESULTS)
    emails = sorted(lab, key=lambda e: (lab[e]["label"] != "bad", lab[e]["label"] != "policy", e))
    for n, e in enumerate(emails):  # NeverBounce on everything
        if "nb" in res.get(e, {}):
            continue
        try:
            res.setdefault(e, {})["nb"] = _nb(e, s.neverbounce_api_key)
        except NeverBounceError as ex:
            print("nb error", e.split("@")[1], ex, file=sys.stderr)
        if n % 25 == 0:
            RESULTS.write_text(json.dumps(res, indent=1))
    RESULTS.write_text(json.dumps(res, indent=1))
    # ZeroBounce: every bad and policy one, then the hard cases (not NB valid), then a random fill of valid good ones
    rnd = random.Random(7)
    good = [e for e in emails if lab[e]["label"] == "good"]
    hard = [e for e in good if res.get(e, {}).get("nb", {}).get("result") != "valid"]
    easy = [e for e in good if e not in hard]
    rnd.shuffle(easy)
    order = [e for e in emails if lab[e]["label"] != "good"] + hard + easy
    state, done = {"i": 0}, 0
    for e in order:
        if "zb" in res.get(e, {}):
            done += 1
            continue
        if done >= zb_limit:
            break
        z = _zb(e, list(s.zerobounce_keys), state)
        if z is None:
            print("zerobounce: all keys out of credits")
            break
        res.setdefault(e, {})["zb"] = z
        done += 1
        RESULTS.write_text(json.dumps(res, indent=1))
    print("zerobounce answered:", sum("zb" in v for v in res.values()), "neverbounce answered:", sum("nb" in v for v in res.values()))


def score() -> None:
    lab, res = _load(LABELS), _load(RESULTS)
    zb_rows = {e: r["zb"] for e, r in res.items() if "zb" in r}
    print("NeverBounce result by label")
    t = Counter((lab[e]["label"], r["nb"]["result"]) for e, r in res.items() if "nb" in r and e in lab)
    for k in sorted(t):
        print("  ", k, t[k])
    print("ZeroBounce status by label (only emails ZB was run on)")
    t = Counter((lab[e]["label"], r["status"]) for e, r in zb_rows.items() if e in lab)
    for k in sorted(t):
        print("  ", k, t[k])
    print("ZeroBounce sub_status of every non-valid answer")
    for e, r in zb_rows.items():
        if r["status"] != "valid":
            print("  ", lab[e]["label"], r["status"], r.get("sub_status"), lab[e]["source"])


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("cmd", choices=["build", "run", "score"])
    ap.add_argument("--zb", type=int, default=200)
    a = ap.parse_args()
    {"build": build, "run": lambda: run(a.zb), "score": score}[a.cmd]()
