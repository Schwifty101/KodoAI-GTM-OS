import pytest

import gtm.recover as rec
from gtm.budget import BudgetExceeded
from gtm.zerobounce import ZeroBounceError


class Q:
    def __init__(self, db):
        self.db, self.patch = db, None

    def update(self, patch):
        self.patch = patch
        return self

    def eq(self, k, v):
        self.key = v
        return self

    def execute(self):
        self.db.updates.append((self.key, self.patch))


class FakeDB:
    def __init__(self):
        self.updates = []

    def table(self, name):
        return Q(self)


def lead(i, **kw):
    return {"id": i, "batch_id": "b", "place_id": f"P{i}", "domain": f"spa{i}.com", "owner_name": "Dana W", "owner_title": "Owner",
            "owner_email": f"dana@spa{i}.com", "zb_status": None, **kw}


def setup(monkeypatch, rows):
    monkeypatch.setattr(rec, "fetch_all", lambda build: rows)
    monkeypatch.setattr(rec, "_blocklists", lambda db: (set(), {"spa9.com"}))
    return FakeDB()


def zb(status):
    return lambda e: {"status": status, "sub_status": "", "checked_at": "t"}


def test_only_named_decision_makers_with_an_unchecked_non_role_email_are_candidates(monkeypatch):
    rows = [lead(1), lead(2, owner_title="Manager"), lead(3, owner_email="info@spa3.com"), lead(4, zb_status="valid"), lead(5, owner_name=""),
            lead(6, owner_email=None), lead(7, place_id="TEST_7"), lead(9)]  # 9 is on the contacted list
    db = setup(monkeypatch, rows)
    assert rec.run_recover(db, zb("valid")) == {"candidates": 1} and db.updates == []  # a dry run spends and writes nothing


def test_valid_becomes_enriched_with_its_own_source_and_other_answers_only_save_the_verdict(monkeypatch):
    db = setup(monkeypatch, [lead(1), lead(2), lead(3)])
    answers = {"dana@spa1.com": "valid", "dana@spa2.com": "invalid", "dana@spa3.com": "catch-all"}
    out = rec.run_recover(db, lambda e: {"status": answers[e], "sub_status": "s", "checked_at": "t"}, confirm=True)
    up = dict(db.updates)
    assert out == {"candidates": 3, "recovered": 1, "not_valid": 2, "errors": 0, "budget_stop": 0}
    assert up[1] == {"zb_status": "valid", "zb_sub_status": "s", "zb_checked_at": "t", "status": "enriched", "email_verified": True, "email_source": "zb-recovered"}
    assert "status" not in up[2] and up[2]["zb_status"] == "invalid" and "status" not in up[3]


def test_the_daily_cap_stops_the_pass_and_a_total_failure_raises(monkeypatch):
    db = setup(monkeypatch, [lead(1), lead(2), lead(3)])
    calls = []

    def capped(e):
        calls.append(e)
        if len(calls) == 2:
            raise BudgetExceeded("cap", "daily")
        return {"status": "valid", "sub_status": "", "checked_at": "t"}

    out = rec.run_recover(db, capped, confirm=True)
    assert out["recovered"] == 1 and out["budget_stop"] == 2 and len(calls) == 2

    def down(e):
        raise ZeroBounceError("down")

    with pytest.raises(RuntimeError, match="all 3 checks failed"):
        rec.run_recover(setup(monkeypatch, [lead(1), lead(2), lead(3)]), down, confirm=True)


def test_a_timed_out_write_is_retried_so_the_paid_answer_is_not_lost(monkeypatch):
    import httpx
    monkeypatch.setattr(rec.time, "sleep", lambda s: None)
    db = setup(monkeypatch, [lead(1)])
    real, fails = db.table, [1]

    class Flaky(Q):
        def execute(self):
            if fails:
                fails.pop()
                raise httpx.ReadTimeout("slow")
            return super().execute()

    db.table = lambda name: Flaky(db)
    assert rec.run_recover(db, zb("valid"), confirm=True)["recovered"] == 1 and len(db.updates) == 1
