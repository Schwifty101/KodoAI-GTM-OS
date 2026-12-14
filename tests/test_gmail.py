import base64
from email import message_from_bytes

from gtm.gmail import build_raw_message, create_draft, send_draft


class _Exec:
    def __init__(self, out, sink, name, kw):
        self.out, self.sink, self.name, self.kw = out, sink, name, kw

    def execute(self):
        self.sink.append((self.name, self.kw))
        return self.out


class FakeGmail:
    """Records the calls gtm.gmail makes: users().drafts().create/send."""

    def __init__(self):
        self.calls = []
        self.label_list = [{"name": "To Follow", "id": "Label_1"}, {"name": "Cold Email", "id": "Label_9"}]

    def users(self):
        return self

    def drafts(self):
        return self

    def create(self, **kw):
        return _Exec({"id": "draft-1"}, self.calls, "create", kw)

    def send(self, **kw):
        return _Exec({"id": "msg-1", "threadId": "thread-1"}, self.calls, "send", kw)

    def labels(self):
        return self

    def list(self, **kw):
        return _Exec({"labels": self.label_list}, self.calls, "list", kw)

    def threads(self):
        return self

    def modify(self, **kw):
        return _Exec({}, self.calls, "modify", kw)


def _decode(raw: str):
    return message_from_bytes(base64.urlsafe_b64decode(raw))


def test_build_raw_message_sets_recipient_subject_and_body():
    m = _decode(build_raw_message("owner@spa.com", "Quick question", "Hi Dana,\n\nBody."))
    assert m["To"] == "owner@spa.com"
    assert m["Subject"] == "Quick question"
    assert m.get_payload(decode=True).decode().strip() == "Hi Dana,\n\nBody."


def test_create_draft_returns_draft_id_and_sends_raw_message():
    svc = FakeGmail()
    assert create_draft(svc, "owner@spa.com", "Hi", "Body") == "draft-1"
    name, kw = svc.calls[0]
    assert kw["userId"] == "me"
    assert _decode(kw["body"]["message"]["raw"])["To"] == "owner@spa.com"


def test_send_draft_returns_thread_id_and_sends_that_draft():
    svc = FakeGmail()
    assert send_draft(svc, "draft-1") == "thread-1"
    assert svc.calls[0][1]["body"] == {"id": "draft-1"}


def test_creating_a_draft_never_calls_send():
    svc = FakeGmail()
    create_draft(svc, "a@b.com", "s", "b")
    assert [c[0] for c in svc.calls] == ["create"]


def test_create_draft_in_an_existing_thread_sets_the_thread_id():
    svc = FakeGmail()
    create_draft(svc, "a@b.com", "Re: s", "b", thread_id="thread-9")
    assert svc.calls[0][1]["body"]["message"]["threadId"] == "thread-9"


def test_create_draft_without_a_thread_sets_no_thread_id():
    svc = FakeGmail()
    create_draft(svc, "a@b.com", "s", "b")
    assert "threadId" not in svc.calls[0][1]["body"]["message"]


def _b64(s: str) -> str:
    return base64.urlsafe_b64encode(s.encode()).decode()


def test_parse_message_reads_headers_and_plain_text_body():
    from gtm.gmail import parse_message

    api = {"payload": {"mimeType": "text/plain", "headers": [{"name": "From", "value": "Dana <dana@glow.com>"}, {"name": "Subject", "value": "Re: Hi"},
                                                           {"name": "Auto-Submitted", "value": "auto-replied"}], "body": {"data": _b64("Sounds good.")}}}
    m = parse_message(api)
    assert m["from"] == "Dana <dana@glow.com>" and m["subject"] == "Re: Hi" and m["body"] == "Sounds good."
    assert m["headers"]["auto-submitted"] == "auto-replied"  # header names are lowercased


def test_parse_message_prefers_plain_text_in_multipart_and_strips_html_otherwise():
    from gtm.gmail import parse_message

    multi = {"payload": {"mimeType": "multipart/alternative", "headers": [], "parts": [
        {"mimeType": "text/html", "body": {"data": _b64("<p>html</p>")}}, {"mimeType": "text/plain", "body": {"data": _b64("plain")}}]}}
    assert parse_message(multi)["body"] == "plain"
    html_only = {"payload": {"mimeType": "text/html", "headers": [], "body": {"data": _b64("<p>Hello <b>there</b></p>")}}}
    assert parse_message(html_only)["body"] == "Hello there"


def test_build_raw_message_sets_reply_headers_when_replying():
    m = _decode(build_raw_message("a@b.com", "Re: s", "b", in_reply_to="<m1@mail.gmail.com>"))
    assert m["In-Reply-To"] == "<m1@mail.gmail.com>" and m["References"] == "<m1@mail.gmail.com>"


def test_build_raw_message_has_no_reply_headers_by_default():
    m = _decode(build_raw_message("a@b.com", "s", "b"))
    assert m["In-Reply-To"] is None and m["References"] is None


def test_create_draft_passes_the_reply_header_through():
    svc = FakeGmail()
    create_draft(svc, "a@b.com", "Re: s", "b", thread_id="t", in_reply_to="<m1@x>")
    assert _decode(svc.calls[0][1]["body"]["message"]["raw"])["In-Reply-To"] == "<m1@x>"


def test_headless_gmail_service_without_a_usable_token_raises_instead_of_opening_a_browser(monkeypatch, tmp_path):
    import sys

    import pytest

    from gtm import gmail

    monkeypatch.setattr(gmail, "SECRETS", tmp_path)  # no token file here
    monkeypatch.setattr(sys.stdin, "isatty", lambda: False)
    with pytest.raises(RuntimeError, match="Gmail token missing or invalid for a@b.com: re-authorise on the Mac"):
        gmail.gmail_service("a@b.com")


def test_gmail_service_loads_an_existing_token_with_its_own_scopes(monkeypatch, tmp_path):
    from google.oauth2.credentials import Credentials

    from gtm import gmail

    seen = {}

    class Creds:
        expired, valid, refresh_token = False, True, None

        def to_json(self):
            return "{}"

    def fake_load(path, *args, **kw):
        seen["args"], seen["kw"] = args, kw
        return Creds()

    monkeypatch.setattr(gmail, "SECRETS", tmp_path)
    (tmp_path / "token_a@b.com.json").write_text("{}")
    monkeypatch.setattr(Credentials, "from_authorized_user_file", staticmethod(fake_load))
    monkeypatch.setattr("googleapiclient.discovery.build", lambda *a, **k: "svc")
    assert gmail.gmail_service("a@b.com") == "svc"
    assert seen == {"args": (), "kw": {}}  # no scopes forced on the stored token


def test_label_id_finds_cold_email_by_exact_name():
    from gtm.gmail import label_id

    assert label_id(FakeGmail()) == "Label_9"


def test_label_id_returns_none_when_label_missing():
    from gtm.gmail import label_id

    svc = FakeGmail()
    svc.label_list = [{"name": "To Follow", "id": "Label_1"}, {"name": "Cold Email 2", "id": "Label_2"}]
    assert label_id(svc) is None


def test_label_id_is_cached_per_service():
    from gtm.gmail import label_id

    svc = FakeGmail()
    label_id(svc)
    label_id(svc)
    assert [c[0] for c in svc.calls].count("list") == 1


def test_label_thread_adds_the_label_to_the_thread():
    from gtm.gmail import label_thread

    svc = FakeGmail()
    label_thread(svc, "thread-1", "Label_9")
    name, kw = svc.calls[0]
    assert name == "modify" and kw["id"] == "thread-1" and kw["body"] == {"addLabelIds": ["Label_9"]}


def test_scopes_include_gmail_modify():
    from gtm.gmail import SCOPES

    assert "https://www.googleapis.com/auth/gmail.modify" in SCOPES


class _Ret:
    def __init__(self, out):
        self.out = out

    def execute(self, num_retries=0):
        return self.out


class QuotaGmail:
    """Counts Gmail calls and their quota units (list 5, messages.get 5, threads.get 10)."""

    COST = {"list": 5, "get_msg": 5, "get_thread": 10}

    def __init__(self, pages=None, bounce_ids=()):
        self.calls, self.pages, self.bounce_ids, self._res = [], pages or [{"messages": []}], list(bounce_ids), None

    def users(self):
        return self

    def messages(self):
        self._res = "msg"
        return self

    def list(self, **kw):
        self.calls.append(("list", kw))
        q = kw.get("q", "")
        if q.startswith("from:(mailer-daemon"):
            return _Ret({"messages": [{"id": i} for i in self.bounce_ids]})
        return _Ret(self.pages[int(kw.get("pageToken", 0))])

    def get(self, **kw):
        self.calls.append(("get_msg", kw))
        return _Ret({"payload": {"mimeType": "text/plain", "headers": [{"name": "From", "value": "mailer-daemon@x"}], "body": {"data": _b64(kw["id"])}}})

    def units(self):
        return sum(self.COST[n] for n, _ in self.calls)


def test_inbound_thread_ids_is_one_cheap_list_query_that_follows_pages():
    from gtm.gmail import inbound_thread_ids

    svc = QuotaGmail(pages=[{"messages": [{"id": "a", "threadId": "t1"}], "nextPageToken": "1"}, {"messages": [{"id": "b", "threadId": "t2"}, {"id": "c", "threadId": "t1"}]}])
    assert inbound_thread_ids(svc, "me@kodoai.xyz", 1000) == {"t1", "t2"}
    q = svc.calls[0][1]["q"]
    assert "after:1000" in q and "-from:me@kodoai.xyz" in q and svc.calls[0][1]["includeSpamTrash"] is True
    assert svc.units() == 10  # two list pages, no threads.get


def test_recent_bounces_fetches_each_bounce_message_only_once():
    import gtm.gmail as g

    g._bounce_cache.clear()
    svc = QuotaGmail(bounce_ids=["m1", "m2"])
    assert [b["body"] for b in g.recent_bounces(svc)] == ["m1", "m2"] and svc.units() == 15
    svc2 = QuotaGmail(bounce_ids=["m1", "m2", "m3"])
    assert [b["body"] for b in g.recent_bounces(svc2)] == ["m1", "m2", "m3"] and svc2.units() == 10  # list + the one new message
