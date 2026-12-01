from gtm.label_sent import run_label_sent


class Q:
    def __init__(self, rows):
        self.rows = rows

    @property
    def not_(self):
        return self

    def eq(self, col, val):
        if col == "leads.mailbox_id":
            self.rows = [r for r in self.rows if r["leads"]["mailbox_id"] == val]
        return self

    def __getattr__(self, _):
        return lambda *a, **k: self

    def execute(self):
        class R:
            data = self.rows
        return R


class DB:
    def __init__(self, rows):
        self.rows = rows

    def table(self, _):
        return Q(self.rows)


class Svc:
    def __init__(self, labels=({"id": "L1", "name": "Cold Email"},), fail=()):
        self.items, self.fail, self.calls = list(labels), set(fail), []

    def users(self):
        return self

    def labels(self):
        return self

    def threads(self):
        return self

    def list(self, userId):
        return type("E", (), {"execute": lambda _: {"labels": self.items}})()

    def modify(self, userId, id, body):
        def run():
            self.calls.append((id, body))
            if id in self.fail:
                raise RuntimeError("boom")
        return type("E", (), {"execute": lambda _: run()})()


def _svc(**kw):
    s = Svc(**kw)
    return s


def rows(*pairs):
    return [{"gmail_thread_id": t, "leads": {"place_id": p, "mailbox_id": "m1"}} for t, p in pairs]


def test_dry_run_labels_nothing_and_counts_threads():
    s = _svc()
    assert run_label_sent(DB(rows(("t1", "g1"), ("t2", "g2"))), s, "m1") == {"threads": 2, "labelled": 0, "skipped": 0}
    assert s.calls == []


def test_confirm_labels_each_sent_thread_once():
    s = _svc()
    out = run_label_sent(DB(rows(("t1", "g1"), ("t1", "g1"), ("t2", "g2"))), s, "m1", confirm=True)
    assert out == {"threads": 2, "labelled": 2, "skipped": 0}
    assert s.calls == [("t1", {"addLabelIds": ["L1"]}), ("t2", {"addLabelIds": ["L1"]})]


def test_test_leads_are_skipped():
    s = _svc()
    out = run_label_sent(DB(rows(("t1", "TEST_x"), ("t2", "REHEARSAL_x"), ("t3", "g3"))), s, "m1", confirm=True)
    assert out["threads"] == 1 and [c[0] for c in s.calls] == ["t3"]


def test_one_failing_thread_does_not_stop_the_pass():
    s = _svc(fail={"t1"})
    out = run_label_sent(DB(rows(("t1", "g1"), ("t2", "g2"))), s, "m1", confirm=True)
    assert out == {"threads": 2, "labelled": 1, "skipped": 1}


def test_missing_label_returns_error_and_labels_nothing():
    s = _svc(labels=[])
    assert run_label_sent(DB(rows(("t1", "g1"))), s, "m1", confirm=True) == {"error": "label not found"}
    assert s.calls == []


def test_only_the_chosen_mailboxs_threads_are_labelled():
    s = _svc()
    data = rows(("t1", "g1")) + [{"gmail_thread_id": "t2", "leads": {"place_id": "g2", "mailbox_id": "m2"}}]
    out = run_label_sent(DB(data), s, "m1", confirm=True)
    assert out["threads"] == 1 and [c[0] for c in s.calls] == ["t1"]
