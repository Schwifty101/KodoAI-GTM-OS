from datetime import date

import pytest

from gtm.db import get_db
from gtm.draft import OPENERS, _with_footer, opener_for, render_touch1
from gtm.redraft import run_redraft
from gtm.scrape import new_batch, place_to_lead
from test_draft import BUILDER, STORY

SUBJECT = "Glow Med Spa / inquiry follow-up"
TODAY = date(2026, 11, 14)


@pytest.fixture
def world():
    db = get_db()
    bid = new_batch(db, "A", "TX", ["x"])
    ids = []
    for i in range(5):
        row = {**place_to_lead({"placeId": f"REHEARSAL_A_rd{i}", "title": "Glow Med Spa", "categories": ["Medical spa"], "state": "Texas"}, bid),
               "status": "drafted", "owner_name": "Dana W", "vector": "conversion_recovery", "signal_led": False}
        ids.append(db.table("leads").insert(row).execute().data[0]["id"])
    yield db, bid, ids
    db.table("touches").delete().in_("lead_id", ids).execute()
    db.table("leads").delete().in_("id", ids).execute()
    db.table("batches").delete().eq("id", bid).execute()


def put(db, lead_id, status, opener=None, body="old", problems=None):
    return db.table("touches").insert({"lead_id": lead_id, "touch_no": 1, "status": status, "subject": "old", "body": body, "objective": "old", "opener": opener,
                                       "problems": problems or [], "approved_at": "2026-11-14T10:00:00+00:00" if status == "approved" else None}).execute().data[0]["id"]


def row(db, tid):
    return db.table("touches").select("*").eq("id", tid).execute().data[0]


@pytest.mark.db
def test_reset_restores_the_fixed_text_and_keeps_the_arm(world):
    db, bid, ids = world
    db.table("batches").update({"draft_instruction": "keep me"}).eq("id", bid).execute()
    t = put(db, ids[0], "held", opener="story", body="garbage — text", problems=["em_dash"])
    assert run_redraft(db, bid, TODAY) == 1
    r = row(db, t)
    assert (r["subject"], r["body"], r["objective"]) == (SUBJECT, _with_footer(STORY), "getting inquiries to a booking")
    assert (r["status"], r["problems"], r["approved_at"], r["opener"]) == ("drafted", [], None, "story")
    assert db.table("batches").select("draft_instruction").eq("id", bid).execute().data[0]["draft_instruction"] == "keep me"  # the old column is left alone


@pytest.mark.db
def test_reset_replaces_every_unsent_status(world):
    db, bid, ids = world
    tids = [put(db, ids[0], "drafted", opener="builder"), put(db, ids[1], "held", opener="builder"), put(db, ids[2], "edited", opener="builder")]
    assert run_redraft(db, bid, TODAY) == 3
    for t in tids:
        r = row(db, t)
        assert (r["status"], r["body"], r["problems"], r["approved_at"]) == ("drafted", _with_footer(BUILDER), [], None)


@pytest.mark.db
def test_reset_of_an_edited_touch_clears_the_edited_suffix(world):
    db, bid, ids = world
    t = put(db, ids[0], "edited", opener="builder_edited", body="my own words")
    assert run_redraft(db, bid, TODAY) == 1
    r = row(db, t)
    assert (r["opener"], r["status"], r["body"]) == ("builder", "drafted", _with_footer(BUILDER))


@pytest.mark.db
def test_reset_assigns_an_arm_when_the_tag_is_null(world):
    db, bid, ids = world
    t = put(db, ids[0], "drafted", opener=None)
    assert run_redraft(db, bid, TODAY) == 1
    r = row(db, t)
    arm = opener_for(ids[0])
    assert r["opener"] == arm and r["body"] == _with_footer({"story": STORY, "builder": BUILDER}[arm])


@pytest.mark.db
def test_reset_skips_a_lead_with_no_fixed_text_for_its_vector(world, capsys):
    db, bid, ids = world
    db.table("leads").update({"vector": "capacity"}).eq("id", ids[0]).execute()
    skipped, fresh = put(db, ids[0], "held", opener="story", problems=["x"]), put(db, ids[1], "drafted", opener="story")
    assert run_redraft(db, bid, TODAY) == 1
    r = row(db, skipped)
    assert (r["subject"], r["body"], r["status"], r["problems"], r["opener"]) == ("old", "old", "held", ["x"], "story") and row(db, fresh)["subject"] == SUBJECT
    assert "skipped Glow Med Spa" in capsys.readouterr().err


@pytest.mark.db
def test_reset_holds_a_text_that_fails_the_checks(world, monkeypatch):
    db, bid, ids = world
    monkeypatch.setitem(OPENERS, "story", OPENERS["story"].replace("I'm Soban", "I'm Soban —"))
    t = put(db, ids[0], "drafted", opener="story")
    assert run_redraft(db, bid, TODAY) == 1
    r = row(db, t)
    assert r["status"] == "held" and "em_dash" in r["problems"] and r["approved_at"] is None


@pytest.mark.db
def test_redraft_leaves_approved_and_sent_alone(world):
    db, bid, ids = world
    tids = [put(db, ids[i], s, opener="story") for i, s in enumerate(["approved", "scheduled", "sending", "sent"])]
    assert run_redraft(db, bid, TODAY) == 0
    assert [row(db, t)["subject"] for t in tids] == ["old"] * 4 and row(db, tids[0])["approved_at"]


@pytest.mark.db
def test_an_approval_that_lands_during_the_reset_is_not_overwritten(world, monkeypatch, capsys):
    db, bid, ids = world
    t = put(db, ids[0], "drafted", opener="story")

    def render(*a):  # the owner approves while the new text is being built
        db.table("touches").update({"status": "approved", "approved_at": "2026-11-14T11:00:00+00:00"}).eq("id", t).execute()
        return render_touch1(*a)

    monkeypatch.setattr("gtm.redraft.render_touch1", render)
    assert run_redraft(db, bid, TODAY) == 0
    r = row(db, t)
    assert (r["status"], r["subject"], r["problems"]) == ("approved", "old", []) and r["approved_at"].startswith("2026-11-14T11:00:00")
    assert "skipped_edited 1" in capsys.readouterr().out


@pytest.mark.db
def test_an_edit_that_lands_during_the_reset_is_kept(world, monkeypatch, capsys):
    db, bid, ids = world
    a, b = put(db, ids[0], "drafted", opener="story"), put(db, ids[1], "drafted", opener="story")
    state = {"done": False}

    def render(*args):  # the owner edits during the first call only
        if not state["done"]:
            state["done"] = True
            # which lead goes first is by uuid, so edit both: the row in flight is skipped, the other was read after the edit and is reset
            db.table("touches").update({"status": "edited", "subject": "mine", "body": "mine"}).in_("id", [a, b]).execute()
        return render_touch1(*args)

    monkeypatch.setattr("gtm.redraft.render_touch1", render)
    assert run_redraft(db, bid, TODAY) == 1
    rows = [row(db, t) for t in (a, b)]
    assert sorted(r["subject"] for r in rows) == sorted(["mine", SUBJECT])
    assert next(r for r in rows if r["subject"] == "mine")["status"] == "edited"
    assert "skipped_edited 1" in capsys.readouterr().out


@pytest.mark.db
def test_stopped_and_blocked_leads_get_no_change(world):
    db, bid, ids = world
    replied, suppressed, ok = (put(db, ids[i], "drafted", opener="story") for i in range(3))
    db.table("leads").update({"status": "replied"}).eq("id", ids[0]).execute()
    db.table("leads").update({"owner_email": "dana@rehearsal-a-rd.example"}).eq("id", ids[1]).execute()
    db.table("suppression").insert({"domain": "rehearsal-a-rd.example", "reason": "pytest-rd"}).execute()
    try:
        assert run_redraft(db, bid, TODAY) == 1
    finally:
        db.table("suppression").delete().eq("reason", "pytest-rd").execute()
    assert row(db, replied)["subject"] == row(db, suppressed)["subject"] == "old" and row(db, ok)["subject"] == SUBJECT
