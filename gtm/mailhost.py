"""Who runs a domain's mail, from its MX records. Used to send the safest addresses first."""

from __future__ import annotations

import re
from functools import lru_cache

import dns.resolver

GATEWAY = re.compile(r"ppe-hosted|pphosted|proofpoint|mimecast|barracuda|messagelabs|iphmx|trendmicro|forcepoint|sophos", re.I)
RISK = {"google": 0, "microsoft": 0, "other": 1, "gateway": 2, "none": 2}


def classify(mx_hosts: list[str]) -> str:
    """Pure: the class for a list of MX host names."""
    hosts = [h.lower().rstrip(".") for h in mx_hosts]
    if not hosts:
        return "none"
    if any(GATEWAY.search(h) for h in hosts):
        return "gateway"
    if any(h.endswith(("google.com", "googlemail.com")) for h in hosts):
        return "google"
    if any(h.endswith("outlook.com") for h in hosts):
        return "microsoft"
    return "other"


@lru_cache(maxsize=4096)
def mail_host(domain: str) -> str:
    try:
        answer = dns.resolver.resolve(domain, "MX", lifetime=3)
    except (dns.resolver.NoAnswer, dns.resolver.NXDOMAIN):
        return "none"
    except Exception:  # timeout or any DNS trouble: never block a send over it
        return "other"
    return classify([str(r.exchange) for r in answer])


def risk(domain: str | None) -> int:
    return RISK[mail_host(domain.strip().lower())] if domain else 1
