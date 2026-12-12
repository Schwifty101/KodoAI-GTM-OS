import re
from datetime import date, timedelta
from pathlib import Path

import pytest

from gtm.config import Settings
from gtm.db import get_db
from gtm.draft import (ARMS, OPENERS, build_followup, check_draft, check_subject, footer, opener_for, owner_first_name, render_touch1,
                       run_draft, run_followups, strip_footer, touch_date)
from gtm.mailboxes import assign_mailbox
from gtm.scrape import new_batch, place_to_lead

STORY = """Dana,

I'm Soban, founder of KodoAI. I once asked a clinic about a treatment and got a call back more than a month later. I'd lost interest by then.

I build custom AI systems that answer new inquiries fast, including after hours.

Is getting inquiries to a booking something you're working on right now?

Soban | Founder, KodoAI"""
OUTCOME = """Dana,

I'm Soban, founder of KodoAI. I build custom AI systems. They reply to new inquiries fast, including after hours, so more of them turn into booked appointments.

I build around the handoff between an inquiry landing and someone booking.

Is that something you're working on right now?

Soban | Founder, KodoAI"""
BUILDER = """Dana,

I'm Soban, founder of KodoAI. I build custom AI systems. One runs inquiries and intake for a firm and is in use there.

I build around the handoff between an inquiry landing and someone booking.

Is that something you're working on right now?

Soban | Founder, KodoAI"""
OPTIONAL = " I think we could take repetitive inquiry follow-up off your front desk and keep every new lead warm until someone books."
GOODBYE = "Dana,\n\nI'll stop writing after this one. Is getting inquiries to a booking worth revisiting later, or should I close it out?\n\nSoban"


def words(t):
    return len(t.split())


def test_story_and_builder_pass():
    assert check_draft(STORY, 1) == [] and check_draft(BUILDER, 1) == []


def test_both_openers_are_inside_the_word_and_sentence_limits():
    for t in (STORY, BUILDER):
        assert 45 <= words(t) <= 70
        assert 5 <= len(re.split(r"(?<=[.?!])\s+", " ".join(t.split("\n\n")[1:-1]))) <= 8


def test_old_credibility_line_is_flagged():
    old = STORY.replace("founder of KodoAI.", "founder of KodoAI. We've worked with Rolls-Royce, Saudi Aramco and Patagonia.", 1)
    got = check_draft(old, 1)
    assert "past_work_claim" in got
    assert not {"missing_credibility", "client_count", "unapproved_client", "credibility_repeated"} & set(got)


@pytest.mark.parametrize("touch_no", [2, 3])
@pytest.mark.parametrize("phrase", ["we work with", "worked with", "our clients", "Patagonia"])
def test_past_work_claim_is_checked_in_touch_2_and_3(phrase, touch_no):
    t = build_followup(touch_no, "Dana", "Glow Med Spa", OBJ).replace("Dana,\n\n", f"Dana,\n\nI mention {phrase} here.\n\n")
    assert "past_work_claim" in check_draft(t, touch_no)


@pytest.mark.parametrize("quote", ["\u2019", "\u2018"])
def test_curly_apostrophe_past_work_claim_is_flagged(quote):
    assert "past_work_claim" in check_draft(STORY.replace("I build custom", f"We{quote}ve worked with Acme. I build custom"), 1)


def test_touch_3_goodbye_passes_check():
    assert check_draft(GOODBYE, 3) == []


def test_touch_1_over_70_words_fails():
    assert "too_long" in check_draft(STORY.replace("hours.\n", "hours." + OPTIONAL + "\n"), 1)


def test_touch_1_under_45_words_fails():
    short = "Dana,\n\nI'm Soban, founder of KodoAI. I build custom AI systems.\n\nIs that something you're working on?\n\nSoban | Founder, KodoAI"
    assert "too_short" in check_draft(short, 1)


@pytest.mark.parametrize("bad,problem", [
    (STORY.replace("after hours.", "after hours — always."), "em_dash"),
    (STORY.replace("by then.", "by then. Why wait?"), "not_one_question"),
    (STORY.replace("I once asked", "I wanted to reach out. I once asked"), "banned_phrase"),
    (STORY.replace("custom AI systems", "seamless AI systems"), "banned_phrase"),
    (STORY.replace("I build custom", "Our customers include big names. I build custom"), "client_phrasing"),
    (STORY.replace("I build custom", "Through Bluegile I build custom"), "bluegile"),
    (STORY.replace("right now?", "right now, or not right now?"), "soft_opt_out"),
    (STORY.replace("a month later", "30 days later"), "number"),
    (STORY.replace("Is getting", "Can we set up a demo? Is getting"), "offer"),
    (STORY.replace("Dana,\n\n", ""), "missing_greeting"),
    (STORY.replace("\n\nI build", " I build").replace("\n\nIs getting", " Is getting"), "paragraphs"),
])
def test_touch_1_rule_violations_are_flagged(bad, problem):
    assert problem in check_draft(bad, 1)


def test_touch_1_must_end_on_the_question():
    assert "not_one_question" in check_draft(STORY.replace("Is getting inquiries to a booking something you're working on right now?", "Is that active right now? We build things."), 1)


OBJ = "easier phone and DM booking"


def test_touch_2_and_3_templates_pass_their_own_checks():
    t2, t3 = build_followup(2, "Dana", "Glow Med Spa", OBJ), build_followup(3, "Dana", "Glow Med Spa", OBJ)
    assert t2 == "Dana,\n\nIs easier phone and DM booking something you're working on right now, or is it not a priority?\n\nSoban"
    assert t3 == "Dana,\n\nI'll stop writing after this one. Is easier phone and DM booking worth revisiting later, or should I close it out?\n\nSoban"
    assert check_draft(t2, 2) == [] and check_draft(t3, 3) == []


def test_touch_3_is_the_goodbye_with_one_question():
    t3 = build_followup(3, "Dana", "Glow Med Spa", "getting inquiries to a booking")
    assert t3 == GOODBYE and t3.count("?") == 1 and t3.rstrip().split("\n")[-3].endswith("close it out?")
    assert not re.search(r"partner|quarter|choosing|ready", t3)  # no selectivity or scarcity


def test_there_is_no_touch_4():
    with pytest.raises(ValueError):
        build_followup(4, "Dana", "Glow", OBJ)
    with pytest.raises(ValueError):
        touch_date(date(2026, 11, 10), 4)


def test_touch_dates_are_day_0_3_7():
    d = date(2026, 11, 10)
    assert [touch_date(d, n) for n in (1, 2, 3)] == [d, d + timedelta(3), d + timedelta(7)]


def test_footer_is_empty_when_nothing_is_configured():
    assert footer(Settings.from_env({})) == ""


def test_footer_appends_only_configured_values():
    s = Settings.from_env({"OPT_OUT_LINE": "Reply stop to opt out.", "POSTAL_ADDRESS": ""})
    assert footer(s) == "Reply stop to opt out."
    s = Settings.from_env({"AD_DISCLOSURE": "This is an advertisement.", "OPT_OUT_LINE": "Reply stop.", "POSTAL_ADDRESS": "1 Main St"})
    assert footer(s) == "This is an advertisement.\nReply stop.\n1 Main St"


RULES = Path(__file__).parent.parent / "MedSpa" / "KodoAI-Cold-Outreach-Writing-Rules.md"


def test_render_touch1_matches_the_fixed_texts():
    for arm, fixture in (("story", STORY), ("outcome", OUTCOME), ("builder", BUILDER)):
        assert render_touch1(arm, "Dana", "Glow Med Spa", "conversion_recovery") == {
            "subject": "Glow Med Spa / inquiry follow-up", "body": fixture, "objective": "getting inquiries to a booking"}  # the footer is added later
        assert check_draft(fixture, 1) == [] and check_subject("Glow Med Spa / inquiry follow-up", 1) == []


def test_render_rejects_unknown_vector_and_opener():
    for arm, vector in (("story", "capacity"), ("story", None), ("builder", "rebooking_retention"), ("nope", "conversion_recovery"), (None, "conversion_recovery")):
        with pytest.raises(ValueError):
            render_touch1(arm, "Dana", "Glow Med Spa", vector)


@pytest.mark.parametrize("owner,first", [("  dana  smith", "Dana"), ("DANA", "Dana"), ("dana", "Dana"), ("Dana W", "Dana"), ("Cher", "Cher"),
                                         ("DeAnna Lee", "DeAnna"), ("McKenzie", "McKenzie")])
def test_first_name_edge_cases(owner, first):
    assert owner_first_name(owner) == first
    assert render_touch1("story", owner_first_name(owner), "Glow Med Spa", "conversion_recovery")["body"].startswith(f"{first},\n\n")


@pytest.mark.parametrize("owner", ["", "   ", None, "Dr. Jane Smith", "dr. jane", "J. Smith"])  # empty, or a first word ending in a period (a title or an initial)
def test_first_name_needs_a_name(owner):
    with pytest.raises(ValueError):
        owner_first_name(owner)


def test_opener_for_is_stable_and_balanced():
    ids = [f"lead-{i}" for i in range(100)]
    arms = [opener_for(i) for i in ids]
    assert arms == [opener_for(i) for i in ids] and set(arms) == set(ARMS)
    assert all(35 <= arms.count(a) <= 65 for a in ARMS)


def test_openers_match_the_rules_file():
    rules = RULES.read_text()
    assert set(ARMS) <= set(OPENERS) and all("{First}," in t and t in rules for t in OPENERS.values())


SIGNAL = {"current_signal": None, "relevant_handoff": {"text": "Booking runs through phone and DMs", "url": "u", "quote": "q"}}


@pytest.fixture
def world():
    db = get_db()
    bid = new_batch(db, "A", "TX", ["x"])
    mbs = db.table("mailboxes").insert([{"address": f"pytest-mb{i}@example.com", "daily_cap": 40, "enabled_on": "2026-01-01"} for i in (1, 2)]).execute().data
    items = [{"placeId": f"TEST_{i}", "title": "Glow Med Spa", "website": f"https://glow{i}.com", "categories": ["Medical spa"], "state": "Texas"} for i in range(3)]
    sig = SIGNAL
    rows = [{**place_to_lead(it, bid), "status": "selected", "approved": n < 2, "owner_name": "Dana W", "owner_title": "Owner", "owner_email": f"dana@glow{n}.com",
             "email_verified": True, "vector": "conversion_recovery", "signal_led": False, "signal": sig} for n, it in enumerate(items)]
    db.table("leads").insert(rows).execute()
    yield db, bid, mbs
    db.table("suppression").delete().like("reason", "pytest%").execute()
    db.table("leads").delete().like("place_id", "TEST_%").execute()
    db.table("mailboxes").delete().like("address", "pytest-mb%").execute()
    db.table("batches").delete().eq("id", bid).execute()


def lead_row(db, i):
    return db.table("leads").select("*").eq("place_id", f"TEST_{i}").execute().data[0]


@pytest.mark.db
def test_assign_mailbox_spreads_load_and_is_sticky(world):
    db, bid, mbs = world
    ids = [r["id"] for r in db.table("leads").select("id").eq("batch_id", bid).order("place_id").execute().data]
    only = {m["id"] for m in mbs}
    first = [assign_mailbox(db, i, only=only) for i in ids[:2]]
    assert sorted(first) == sorted(m["id"] for m in mbs)  # least loaded each time, so the two go to different mailboxes
    assert assign_mailbox(db, ids[0], only=only) == first[0]  # sticky


@pytest.mark.db
def test_assign_mailbox_ignores_paused_and_not_yet_enabled_mailboxes(world):
    db, bid, mbs = world
    db.table("mailboxes").update({"paused": True}).eq("id", mbs[0]["id"]).execute()
    db.table("mailboxes").update({"enabled_on": "2999-01-01"}).eq("id", mbs[1]["id"]).execute()
    lid = db.table("leads").select("id").eq("batch_id", bid).limit(1).execute().data[0]["id"]
    with pytest.raises(RuntimeError):
        assign_mailbox(db, lid, only={m["id"] for m in mbs})


def MAILBOXES(mbs):
    return {m["id"] for m in mbs}


def touch_of(db, i):
    return db.table("touches").select("*").eq("lead_id", lead_row(db, i)["id"]).execute().data[0]


@pytest.mark.db
def test_run_draft_stores_fixed_text_with_opener_tag(world):
    db, bid, mbs = world
    n = run_draft(db, bid, date(2026, 11, 10), only_mailboxes=MAILBOXES(mbs))
    assert n == 2  # the unapproved lead is not drafted
    a, c = lead_row(db, 0), lead_row(db, 2)
    assert a["status"] == "drafted" and a["mailbox_id"] in MAILBOXES(mbs) and c["status"] == "selected"
    t = touch_of(db, 0)
    assert t["opener"] in ARMS and t["opener"] == opener_for(a["id"])
    assert (t["touch_no"], t["status"], t["subject"], t["objective"], t["scheduled_for"], t["problems"]) == (
        1, "drafted", "Glow Med Spa / inquiry follow-up", "getting inquiries to a booking", "2026-11-10", [])
    assert t["body"] == {"story": STORY, "outcome": OUTCOME}[t["opener"]]  # owner_name "Dana W" gives "Dana,"
    assert t["gmail_draft_id"] is None and t["gmail_thread_id"] is None
    assert db.table("touches").select("id").eq("lead_id", c["id"]).execute().data == []


@pytest.mark.db
def test_run_draft_skips_a_suppressed_lead_and_marks_it_suppressed(world):
    db, bid, mbs = world
    db.table("suppression").insert({"domain": "glow0.com", "reason": "pytest"}).execute()
    assert run_draft(db, bid, date(2026, 11, 10), only_mailboxes=MAILBOXES(mbs)) == 1
    assert lead_row(db, 0)["status"] == "suppressed" and lead_row(db, 1)["status"] == "drafted"


@pytest.mark.db
@pytest.mark.parametrize("vector", ["capacity", "rebooking_retention", None])
def test_run_draft_skips_a_lead_outside_the_test_vector(world, capsys, vector):
    db, bid, mbs = world
    db.table("leads").update({"vector": vector}).eq("place_id", "TEST_0").execute()
    assert run_draft(db, bid, date(2026, 11, 10), only_mailboxes=MAILBOXES(mbs)) == 1  # TEST_1 is still conversion_recovery
    err = capsys.readouterr().err
    assert "skipped Glow Med Spa" in err and f"vector {vector!r}" in err
    a = lead_row(db, 0)
    assert a["status"] == "selected" and a["mailbox_id"] is None and a["approved"] is True
    assert a["reject_reason"] == "no_touch1_text"  # shows in the Skipped list on /drafts and leaves the "to draft" count
    assert db.table("touches").select("id").eq("lead_id", a["id"]).execute().data == []
    assert lead_row(db, 1)["status"] == "drafted" and lead_row(db, 1)["reject_reason"] is None


@pytest.mark.db
def test_run_draft_skips_a_lead_that_already_has_a_touch1(world, capsys):
    db, bid, mbs = world
    db.table("touches").insert({"lead_id": lead_row(db, 0)["id"], "touch_no": 1, "status": "sent", "subject": "s", "body": "b"}).execute()
    assert run_draft(db, bid, date(2026, 11, 10), only_mailboxes=MAILBOXES(mbs)) == 1  # the other approved lead is still drafted
    assert "already has a Touch 1" in capsys.readouterr().err
    assert (lead_row(db, 0)["status"], lead_row(db, 0)["reject_reason"]) == ("selected", "touch1_exists")


@pytest.mark.db
def test_run_draft_skips_a_lead_with_no_owner_name(world, capsys):
    db, bid, mbs = world
    db.table("leads").update({"owner_name": ""}).eq("place_id", "TEST_0").execute()
    assert run_draft(db, bid, date(2026, 11, 10), only_mailboxes=MAILBOXES(mbs)) == 1
    assert "skipped Glow Med Spa: no owner name" in capsys.readouterr().err
    assert (lead_row(db, 0)["status"], lead_row(db, 0)["reject_reason"]) == ("selected", "no_owner_name")


@pytest.mark.db
def test_run_draft_skips_a_lead_named_with_a_title(world, capsys):
    db, bid, mbs = world
    db.table("leads").update({"owner_name": "Dr. Jane Smith"}).eq("place_id", "TEST_0").execute()  # would greet "Dr.,"
    assert run_draft(db, bid, date(2026, 11, 10), only_mailboxes=MAILBOXES(mbs)) == 1
    assert "skipped Glow Med Spa: no owner name" in capsys.readouterr().err
    a = lead_row(db, 0)
    assert (a["status"], a["reject_reason"], a["mailbox_id"]) == ("selected", "no_owner_name", None)
    assert db.table("touches").select("id").eq("lead_id", a["id"]).execute().data == []


@pytest.mark.db
def test_a_skipped_lead_is_drafted_and_cleared_once_it_can_be(world):
    db, bid, mbs = world
    db.table("leads").update({"owner_name": ""}).eq("place_id", "TEST_0").execute()
    assert run_draft(db, bid, date(2026, 11, 10), only_mailboxes=MAILBOXES(mbs)) == 1
    assert lead_row(db, 0)["reject_reason"] == "no_owner_name"
    db.table("leads").update({"owner_name": "Dana W"}).eq("place_id", "TEST_0").execute()  # the owner fixed the name
    assert run_draft(db, bid, date(2026, 11, 10), only_mailboxes=MAILBOXES(mbs)) == 1  # TEST_1 is already drafted and out of the pool
    assert (lead_row(db, 0)["status"], lead_row(db, 0)["reject_reason"]) == ("drafted", None)


@pytest.mark.db
def test_run_draft_appends_the_footer_when_set(world, monkeypatch):
    db, bid, mbs = world
    monkeypatch.setattr("gtm.draft.get_settings", lambda: Settings.from_env({"OPT_OUT_LINE": "Reply stop to opt out.", "POSTAL_ADDRESS": "1 Main St"}))
    assert run_draft(db, bid, date(2026, 11, 10), only_mailboxes=MAILBOXES(mbs)) == 2
    t = touch_of(db, 0)
    assert t["status"] == "drafted" and t["problems"] == []  # the checks run on the text without the footer
    assert t["body"] == {"story": STORY, "outcome": OUTCOME}[t["opener"]] + "\n\nReply stop to opt out.\n1 Main St"


@pytest.mark.db
def test_run_draft_holds_a_text_that_fails_the_checks(world, monkeypatch):
    db, bid, mbs = world
    for arm in ARMS:
        monkeypatch.setitem(OPENERS, arm, OPENERS[arm].replace("I'm Soban", "I'm Soban \u2014"))
    assert run_draft(db, bid, date(2026, 11, 10), only_mailboxes=MAILBOXES(mbs)) == 2
    t = touch_of(db, 0)
    assert t["status"] == "held" and "em_dash" in t["problems"] and lead_row(db, 0)["status"] == "drafted"


def sent_touch1(db, lead_id, mailbox_id, sent_on):
    db.table("leads").update({"status": "sent", "mailbox_id": mailbox_id}).eq("id", lead_id).execute()
    db.table("touches").insert({"lead_id": lead_id, "touch_no": 1, "status": "sent", "subject": "Glow Med Spa / booking", "body": STORY, "objective": OBJ,
                                "gmail_thread_id": "thread-1", "sent_at": f"{sent_on}T15:00:00+00:00", "scheduled_for": sent_on}).execute()


@pytest.mark.db
def test_followup_needs_no_gmail(world):
    db, bid, mbs = world
    lid = lead_row(db, 0)["id"]
    sent_touch1(db, lid, mbs[0]["id"], "2026-11-10")
    assert run_followups(db, date(2026, 11, 12)) == 0  # day 2: not due
    assert run_followups(db, date(2026, 11, 13)) == 1  # day 3
    t2 = db.table("touches").select("*").eq("lead_id", lid).eq("touch_no", 2).execute().data[0]
    assert t2["subject"] == "Re: Glow Med Spa / booking" and t2["scheduled_for"] == "2026-11-13" and "or is it not a priority?" in t2["body"]
    assert (t2["status"], t2["gmail_thread_id"], t2["gmail_draft_id"]) == ("drafted", "thread-1", None)
    assert run_followups(db, date(2026, 11, 13)) == 0  # not drafted twice
    db.table("touches").update({"status": "sent"}).eq("id", t2["id"]).execute()
    assert run_followups(db, date(2026, 11, 17)) == 1  # day 7 from Touch 1
    t3 = db.table("touches").select("*").eq("lead_id", lid).eq("touch_no", 3).execute().data[0]
    assert t3["body"].startswith("Dana,\n\nI'll stop writing after this one.") and run_followups(db, date(2026, 11, 30)) == 0  # no Touch 4; a date before the first real send, because run_followups scans every sent lead in the real DB


@pytest.mark.db
def test_followups_skip_a_lead_with_a_title_name_and_carry_on(world, capsys):
    db, bid, mbs = world
    a, b = lead_row(db, 0), lead_row(db, 1)
    bad, good = sorted((a, b), key=lambda r: r["id"])  # run_followups walks by id, so the bad name comes first
    db.table("leads").update({"owner_name": "Dr. Jane Smith"}).eq("id", bad["id"]).execute()  # would greet "Dr.,"
    for r in (bad, good):
        sent_touch1(db, r["id"], mbs[0]["id"], "2026-11-10")
    assert run_followups(db, date(2026, 11, 13)) == 1  # only the good lead
    assert "skipped Glow Med Spa: no owner name" in capsys.readouterr().err
    assert db.table("touches").select("id").eq("lead_id", bad["id"]).eq("touch_no", 2).execute().data == []
    assert db.table("touches").select("id").eq("lead_id", good["id"]).eq("touch_no", 2).execute().data


@pytest.mark.db
def test_a_cancelled_touch_2_does_not_strand_touch_3(world):
    db, bid, mbs = world
    lid = lead_row(db, 0)["id"]
    sent_touch1(db, lid, mbs[0]["id"], "2026-11-10")
    assert run_followups(db, date(2026, 11, 13)) == 1
    db.table("touches").update({"status": "cancelled"}).eq("lead_id", lid).eq("touch_no", 2).execute()  # skipped by the owner
    assert run_followups(db, date(2026, 11, 17)) == 1
    assert db.table("touches").select("touch_no").eq("lead_id", lid).eq("touch_no", 3).execute().data


@pytest.mark.db
@pytest.mark.parametrize("stopper", ["replied", "bounced", "unsubscribed", "suppressed"])
def test_a_reply_bounce_or_opt_out_stops_the_sequence(world, stopper):
    db, bid, mbs = world
    lid = lead_row(db, 0)["id"]
    sent_touch1(db, lid, mbs[0]["id"], "2026-11-10")
    db.table("leads").update({"status": stopper}).eq("id", lid).execute()
    assert run_followups(db, date(2026, 11, 20)) == 0


BATCH_NO = 987001  # no real batch carries this number


@pytest.mark.db
def test_draft_by_batch_no_takes_approved_selected_leads_across_source_batches(world):
    db, bid, mbs = world
    assert not db.table("leads").select("id").eq("batch_no", BATCH_NO).execute().data  # a real lead here would be drafted too
    bid2 = new_batch(db, "B", "TX", ["x"])
    try:
        item = {"placeId": "TEST_3", "title": "Glow Med Spa", "website": "https://glow3.com", "categories": ["Medical spa"], "state": "Texas"}
        db.table("leads").insert({**place_to_lead(item, bid2), "status": "selected", "approved": True, "owner_name": "Dana W", "owner_title": "Owner",
                                  "owner_email": "dana@glow3.com", "email_verified": True, "vector": "conversion_recovery", "signal_led": False, "signal": SIGNAL}).execute()
        for i in (0, 2, 3):  # TEST_0 and TEST_3 approved in two source batches; TEST_2 not approved; TEST_1 approved but in no outreach batch
            db.table("leads").update({"batch_no": BATCH_NO}).eq("place_id", f"TEST_{i}").execute()
        n = run_draft(db, None, date(2026, 11, 10), only_mailboxes=MAILBOXES(mbs), batch_no=BATCH_NO)
        assert n == 2
        assert [lead_row(db, i)["status"] for i in range(4)] == ["drafted", "selected", "selected", "drafted"]
    finally:
        db.table("leads").delete().like("place_id", "TEST_%").execute()
        db.table("batches").delete().eq("id", bid2).execute()


def test_run_draft_needs_exactly_one_of_batch_id_and_batch_no():
    for args in ({"batch_id": "b1", "batch_no": 3}, {"batch_id": None}):
        with pytest.raises(ValueError):
            run_draft(None, today=date(2026, 11, 10), **args)


def test_check_subject_applies_to_touch_1_only():
    assert check_subject("Glow Med Spa / booking", 1) == [] and check_subject("Quick hello", 1) == ["bad_subject"] and check_subject("", 1) == ["bad_subject"]
    assert check_subject("Re: Glow Med Spa", 2) == []


def test_strip_footer_removes_a_configured_footer_only(monkeypatch):
    monkeypatch.setattr("gtm.draft.get_settings", lambda: Settings.from_env({"OPT_OUT_LINE": "Reply stop."}))
    assert strip_footer("Hi\n\nSoban\n\nReply stop.") == "Hi\n\nSoban" and strip_footer("Hi\n\nSoban") == "Hi\n\nSoban"
    monkeypatch.setattr("gtm.draft.get_settings", lambda: Settings.from_env({}))
    assert strip_footer("Hi\n\nSoban") == "Hi\n\nSoban"
