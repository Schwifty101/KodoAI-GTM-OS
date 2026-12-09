import pytest

from gtm import mailhost
from gtm.mailhost import classify


@pytest.mark.parametrize("mx,expected", [
    ([], "none"),
    (["aspmx.l.google.com."], "google"),
    (["x.mail.protection.outlook.com."], "microsoft"),
    (["mx1.pphosted.com."], "gateway"),
    (["aspmx.l.google.com.", "mx.us-east.ppe-hosted.com."], "gateway"),
    (["mail.example.org."], "other"),
])
def test_classify(mx, expected):
    assert classify(mx) == expected


def test_risk_scale_and_lookup_errors_never_block(monkeypatch):
    def boom(*a, **k):
        raise TimeoutError("slow")
    mailhost.mail_host.cache_clear()
    monkeypatch.setattr(mailhost.dns.resolver, "resolve", boom)
    assert mailhost.mail_host("x.com") == "other" and mailhost.risk("X.com") == 1 and mailhost.risk(None) == 1
    mailhost.mail_host.cache_clear()
    assert [mailhost.RISK[c] for c in ("google", "microsoft", "other", "gateway", "none")] == [0, 0, 1, 2, 2]
