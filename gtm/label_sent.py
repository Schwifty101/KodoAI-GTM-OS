"""Label already-sent threads "Cold Email" (dry run unless confirm)."""

from __future__ import annotations

from gtm.db import fetch_all
from gtm.gmail import label_id, label_thread
from gtm.send import is_test_lead


def run_label_sent(db, svc, mailbox_id: str, confirm: bool = False) -> dict:
    lid = label_id(svc)
    if lid is None:
        return {"error": "label not found"}
    rows = fetch_all(lambda: db.table("touches").select("gmail_thread_id,leads!inner(place_id,mailbox_id)").eq("status", "sent").eq("leads.mailbox_id", mailbox_id).not_.is_("gmail_thread_id", "null").order("id"))
    threads = list(dict.fromkeys(r["gmail_thread_id"] for r in rows if not is_test_lead(r["leads"]["place_id"])))
    done = skipped = 0
    if confirm:
        for t in threads:
            try:
                label_thread(svc, t, lid)
                done += 1
            except Exception as e:  # one bad thread must not stop the pass
                print(f"skip {t}: {e}")
                skipped += 1
    return {"threads": len(threads), "labelled": done, "skipped": skipped}
