"""scripts/replace_old_touch1.py: the one-off that swaps the unsent old-text Touch 1 drafts. TEST_ rows only; every call is scoped to them with
`only_lead_ids`, so no run here can touch a real draft."""
import sys
from datetime import date
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
import replace_old_touch1 as ro  # noqa: E402

from gtm.db import get_db  # noqa: E402
from gtm.draft import ARMS, OPENERS, _with_footer, render_touch1  # noqa: E402
from gtm.scrape import new_batch, place_to_lead  # noqa: E402

TODAY = date(2026, 11, 30)
OLD = "Dana,\n\nI'm Soban, founder of KodoAI. We've worked with Rolls-Royce, Saudi Aramco and Patagonia.\n\nIs this on your list?\n\nSoban | Founder, KodoAI"
CLEAN = "Dana,\n\nI wrote this myself and it has no past-client line.\n\nSoban | Founder, KodoAI"


@pytest.fixture
def world():
    db = get_db()
    bid = new_batch(db, "A", "TX", ["x"])
    ids = []
    for i in range(8):
        row = {**place_to_lead({"placeId": f"TEST_RO_{i}", "title": "Glow Med Spa", "categories": ["Medical spa"], "state": "Texas"}, bid),
               "status": "drafted", "owner_name": "Dana W", "vector": "conversion_recovery", "signal_led": False, "approved": True}
        ids.append(db.table("leads").insert(row).execute().data[0]["id"])
    yield db, ids
    db.table("touches").delete().in_("lead_id", ids).execute()
    db.table("leads").delete().in_("id", ids).execute()
    db.table("batches").delete().eq("id", bid).execute()


def put(db, lead_id, status, body=OLD, opener=None):
    return db.table("touches").insert({"lead_id": lead_id, "touch_no": 1, "status": status, "subject": "old", "body": body, "objective": "old", "opener": opener,
                                       "problems": ["too_long"], "approved_at": "2026-11-29T10:00:00+00:00" if status in ("approved", "scheduled") else None,
                                       "send_at": "2026-12-01T15:00:00+00:00" if status == "scheduled" else None}).execute().data[0]["id"]


def row(db, tid):
    return db.table("touches").select("*").eq("id", tid).execute().data[0]


def lead(db, lid):
    return db.table("leads").select("status,approved").eq("id", lid).execute().data[0]


def run(db, ids, confirm=True):
    return ro.replace(db, confirm, TODAY, only_lead_ids=set(ids))


@pytest.mark.db
@pytest.mark.parametrize("status", ["drafted", "held", "edited", "approved", "scheduled"])
def test_every_unsent_old_text_touch_on_a_conversion_recovery_lead_is_replaced(world, status):
    db, ids = world
    t = put(db, ids[0], status, opener="story_edited" if status == "edited" else None)
    assert run(db, ids[:1]) == {"replaced": 1, "cancelled_other_vector": 0, "left_alone": 0}
    r = row(db, t)
    assert r["status"] == "drafted" and r["approved_at"] is None and r["send_at"] is None and r["problems"] == []
    assert "worked with" not in r["body"].lower() and r["opener"] in ARMS
    new = render_touch1(r["opener"], "Dana", "Glow Med Spa", "conversion_recovery")
    assert (r["subject"], r["body"], r["objective"]) == (new["subject"], _with_footer(new["body"]), new["objective"])
    assert lead(db, ids[0]) == {"status": "drafted", "approved": True}  # the lead is not touched on this path


@pytest.mark.db
def test_the_curly_apostrophe_form_is_matched_too(world):
    db, ids = world
    t = put(db, ids[0], "drafted", body=OLD.replace("We've", "We’ve"))
    assert run(db, ids[:1])["replaced"] == 1 and "worked with" not in row(db, t)["body"]


@pytest.mark.db
def test_sent_and_sending_old_text_touches_are_left_alone(world):
    db, ids = world
    sent, sending, cancelled = put(db, ids[0], "sent"), put(db, ids[1], "sending"), put(db, ids[2], "cancelled")
    assert run(db, ids[:3]) == {"replaced": 0, "cancelled_other_vector": 0, "left_alone": 3}
    assert [(row(db, t)["status"], row(db, t)["body"]) for t in (sent, sending, cancelled)] == [("sent", OLD), ("sending", OLD), ("cancelled", OLD)]
    assert [lead(db, i)["status"] for i in ids[:3]] == ["drafted"] * 3


@pytest.mark.db
def test_a_touch_without_the_old_line_is_untouched_and_not_counted(world):
    db, ids = world
    t = put(db, ids[0], "approved", body=CLEAN)
    before = row(db, t)
    assert run(db, ids[:1]) == {"replaced": 0, "cancelled_other_vector": 0, "left_alone": 0}
    assert row(db, t) == before


@pytest.mark.db
@pytest.mark.parametrize("vector", ["capacity", None])
def test_another_vector_is_cancelled_and_its_lead_goes_back_to_selected(world, vector):
    db, ids = world
    db.table("leads").update({"vector": vector}).eq("id", ids[0]).execute()
    t = put(db, ids[0], "drafted")
    assert run(db, ids[:1]) == {"replaced": 0, "cancelled_other_vector": 1, "left_alone": 0}
    r = row(db, t)
    assert r["status"] == "cancelled" and r["body"] == OLD  # the text is kept for the record
    assert lead(db, ids[0]) == {"status": "selected", "approved": True}  # the approved flag is not touched


@pytest.mark.db
def test_a_cancelled_other_vector_lead_that_is_not_drafted_keeps_its_status(world):
    db, ids = world
    db.table("leads").update({"vector": "capacity", "status": "replied"}).eq("id", ids[0]).execute()
    t = put(db, ids[0], "approved")
    assert run(db, ids[:1])["cancelled_other_vector"] == 1
    assert row(db, t)["status"] == "cancelled" and lead(db, ids[0])["status"] == "replied"


@pytest.mark.db
def test_the_dry_run_returns_the_same_counts_and_writes_nothing(world):
    db, ids = world
    db.table("leads").update({"vector": "capacity"}).eq("id", ids[1]).execute()
    tids = [put(db, ids[0], "approved"), put(db, ids[1], "drafted"), put(db, ids[2], "sent"), put(db, ids[3], "drafted", body=CLEAN)]
    before = [row(db, t) for t in tids]
    leads_before = [lead(db, i) for i in ids[:4]]
    dry = run(db, ids[:4], confirm=False)
    assert dry == {"replaced": 1, "cancelled_other_vector": 1, "left_alone": 1}
    assert [row(db, t) for t in tids] == before and [lead(db, i) for i in ids[:4]] == leads_before
    assert run(db, ids[:4], confirm=True) == dry  # and the real run reports the same


@pytest.mark.db
def test_an_approval_or_edit_that_lands_meanwhile_is_not_overwritten(world, monkeypatch):
    db, ids = world
    t = put(db, ids[0], "drafted")

    def render(*a):  # the owner rewrites the draft while the new text is being built
        db.table("touches").update({"status": "edited", "body": "mine"}).eq("id", t).execute()
        return render_touch1(*a)

    monkeypatch.setattr(ro, "render_touch1", render)
    assert run(db, ids[:1]) == {"replaced": 0, "cancelled_other_vector": 0, "left_alone": 1}
    r = row(db, t)
    assert (r["status"], r["body"]) == ("edited", "mine")


@pytest.mark.db
def test_a_touch_that_goes_to_sending_meanwhile_is_not_cancelled_and_its_lead_is_kept(world, monkeypatch):
    db, ids = world
    db.table("leads").update({"vector": "capacity"}).eq("id", ids[0]).execute()
    t = put(db, ids[0], "scheduled")
    orig = ro._leads_by_id

    def claim_then_read(db_, ids_):  # the sender claims the touch right after it was read
        db.table("touches").update({"status": "sending"}).eq("id", t).execute()
        return orig(db_, ids_)

    monkeypatch.setattr(ro, "_leads_by_id", claim_then_read)
    assert run(db, ids[:1]) == {"replaced": 0, "cancelled_other_vector": 0, "left_alone": 1}
    assert row(db, t)["status"] == "sending" and lead(db, ids[0])["status"] == "drafted"


@pytest.mark.db
def test_a_text_that_fails_the_checks_is_held(world, monkeypatch):
    db, ids = world
    monkeypatch.setitem(OPENERS, "story", OPENERS["story"].replace("I'm Soban", "I'm Soban —"))
    monkeypatch.setitem(OPENERS, "outcome", OPENERS["outcome"].replace("I'm Soban", "I'm Soban —"))
    t = put(db, ids[0], "approved")
    assert run(db, ids[:1])["replaced"] == 1
    r = row(db, t)
    assert r["status"] == "held" and "em_dash" in r["problems"] and r["approved_at"] is None


@pytest.mark.db
def test_a_conversion_recovery_lead_with_no_owner_name_is_left_alone(world, capsys):
    db, ids = world
    db.table("leads").update({"owner_name": None}).eq("id", ids[0]).execute()
    t = put(db, ids[0], "drafted")
    assert run(db, ids[:1]) == {"replaced": 0, "cancelled_other_vector": 0, "left_alone": 1}
    assert row(db, t)["body"] == OLD and "no owner name" in capsys.readouterr().err
