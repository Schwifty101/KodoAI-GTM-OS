from gtm.harvest import HarvestBudget
from gtm.queue_links import run_queue_links
from gtm.sheet_queue import refresh_links, _row
from tests.test_sheet_queue import FakeDB, L, waiting


def prof(first="Dana", last="White", company="Glow Spa"):
    return {"firstName": first, "lastName": last, "currentPosition": [{"companyName": company}]}


class H:
    def __init__(self, profiles):
        self.profiles, self.calls = list(profiles), []

    def profile(self, url, find_email=True):
        self.calls.append((url, find_email))
        if not self.profiles:
            raise HarvestBudget("cap")  # a real client keeps refusing once the cap is hit
        p = self.profiles.pop(0)
        if isinstance(p, Exception):
            raise p
        return p


def leads(*ids):
    return [L(i, owner_name="Dana White", name="Glow Spa", domain="glow.com", city="Austin", review_count=10 - n) for n, i in enumerate(ids)]


def setup(*ids):
    db = FakeDB(leads(*ids))
    waiting(db, *ids)
    return db


def search(res):
    calls = []

    def s(q):
        calls.append(q)
        return res
    s.calls = calls
    return s


LI = [{"title": "x", "link": "https://www.linkedin.com/company/glow"}, {"title": "y", "link": "https://www.linkedin.com/in/dana-white/?trk=1"}]


def test_dry_run_spends_nothing():
    db, s, h = setup("a", "b"), search(LI), H([])
    assert run_queue_links(db, s, h) == {"candidates": 2} and not s.calls and not h.calls


def test_saves_confirmed_profile_clean_url_without_email_search():
    db, h = setup("a"), H([prof()])
    out = run_queue_links(db, search(LI), h, confirm=True)
    assert out == {"candidates": 1, "no_url": 0, "rejected": 0, "saved": 1, "budget_stop": 0, "net_error": 0}
    assert db.tables["leads"][0]["owner_linkedin"] == "https://www.linkedin.com/in/dana-white" and h.calls == [("https://www.linkedin.com/in/dana-white", False)]
    assert db.tables["leads"][0]["status"] == "no_buyer"


def test_no_url_wrong_person_wrong_company_leave_lead_untouched():
    db = setup("a", "b", "c")
    h = H([prof(first="Dan"), prof(company="Acme Plumbing")])
    s = iter([[], LI, LI])
    out = run_queue_links(db, lambda q: next(s), h, confirm=True)
    assert (out["no_url"], out["rejected"], out["saved"]) == (1, 2, 0)
    assert all(l["owner_linkedin"] is None for l in db.tables["leads"])


def test_budget_stop_returns_counts_so_far():
    db = setup("a", "b", "c")
    out = run_queue_links(db, search(LI), H([prof(), HarvestBudget("cap")]), confirm=True)
    assert (out["saved"], out["budget_stop"]) == (1, 1)


def test_limit_and_skips_non_waiting_or_already_linked():
    db = setup("a", "b", "c")
    db.tables["leads"][0]["owner_linkedin"] = "https://li/a"
    out = run_queue_links(db, search([]), H([]), limit=1, confirm=True)
    assert out["candidates"] == 1 and out["no_url"] == 1


def test_row_prefers_owner_linkedin():
    lead = {**L("a"), "owner_linkedin": "https://li/a"}
    assert _row(lead)[3] == "https://li/a" and "search/results" in _row(L("a"))[3]


def test_refresh_links_changes_only_column_d():
    rows = [["n", "o", "d", "search", "me@x.com", "waiting", "a"], ["n", "o", "d", "search", "", "waiting", "b"]]
    out = refresh_links(rows, {"a": "https://li/a"})
    assert out[0] == ["n", "o", "d", "https://li/a", "me@x.com", "waiting", "a"] and out[1] == rows[1]
