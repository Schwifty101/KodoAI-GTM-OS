"""redraft pass: reset a batch's unsent Touch 1 drafts to the fixed text of their arm. No model, no instruction."""

from __future__ import annotations

from datetime import date

from gtm.db import fetch_all
from gtm.draft import _skip, _with_footer, check_draft, check_subject, opener_for, owner_first_name, render_touch1
from gtm.select import _blocklists, blocked_reason
from gtm.status import Status

REDRAFTABLE = ["drafted", "held", "edited"]


def run_redraft(db, batch_id: str, today: date) -> int:  # `today` is part of the planned interface, unused
    suppressed, contacted = _blocklists(db)
    done = skipped_edited = 0
    for lead in fetch_all(lambda: db.table("leads").select("*").eq("batch_id", batch_id).order("id")):
        if lead["status"] != Status.DRAFTED.value or blocked_reason(lead, suppressed, contacted):
            continue  # replied, bounced, suppressed...: left as they are
        for t in db.table("touches").select("id,subject,body,opener").eq("lead_id", lead["id"]).eq("touch_no", 1).in_("status", REDRAFTABLE).execute().data:
            arm = (t["opener"] or opener_for(lead["id"])).removesuffix("_edited")  # keep the arm; an edited tag goes back to its base
            try:
                d = render_touch1(arm, owner_first_name(lead["owner_name"]), lead["name"], lead.get("vector"))
            except ValueError as e:
                _skip(lead, str(e))
                continue  # no fixed text for this vector (or no owner name): the touch stays as it is
            problems = check_draft(d["body"], 1) + check_subject(d["subject"], 1)  # safety net: the fixed texts and the checks must agree
            res = db.table("touches").update({
                "subject": d["subject"], "body": _with_footer(d["body"]), "objective": d["objective"], "problems": problems,
                "status": "held" if problems else "drafted", "approved_at": None, "opener": arm,
            }).eq("id", t["id"]).in_("status", REDRAFTABLE).eq("subject", t["subject"]).eq("body", t["body"]).execute()  # an approval or owner edit that landed meanwhile wins
            if res.data:
                done += 1
            else:
                skipped_edited += 1
    if skipped_edited:
        print(f"skipped_edited {skipped_edited} (changed during the reset)")
    return done
