"""Fill leads.mail_host for leads whose first email was sent (needs migration 0024). Free: one DNS lookup per domain. Run: PYTHONPATH=. uv run python scripts/backfill_mail_host.py"""
from gtm.db import fetch_all, get_db
from gtm.mailhost import mail_host

db = get_db()
ids = {t["lead_id"] for t in fetch_all(lambda: db.table("touches").select("lead_id").eq("touch_no", 1).not_.is_("sent_at", "null").order("id"))}
n = 0
for lead in fetch_all(lambda: db.table("leads").select("id,owner_email,mail_host").order("id")):
    if lead["id"] in ids and not lead["mail_host"] and lead["owner_email"]:
        db.table("leads").update({"mail_host": mail_host(lead["owner_email"].rsplit("@", 1)[-1])}).eq("id", lead["id"]).execute()
        n += 1
print(f"filled {n} leads")
