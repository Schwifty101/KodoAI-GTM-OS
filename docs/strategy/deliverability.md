Last checked: 2026-12-13

# Deliverability record (as of 2026-12-13)

This is a record of what we know about inbox placement. "We checked" means we read it ourselves. "Owner pasted" means the owner gave us the text or numbers and we did not check them. Bounce and send counts are in [../STATE.md](../STATE.md). Copy and bounce rules are in [email-strategy.md](email-strategy.md).

## Setup (domain kodoai.xyz)
- We checked on 2026-12-13 with DNS lookups:
  - SPF: `v=spf1 include:_spf.google.com ~all`
  - DMARC: `p=reject; sp=reject; adkim=s; aspf=s` (strict)
  - DKIM: a key exists at selector `google`
  - Mail (MX): Google
- MailReach setup analysis (owner pasted, not checked by us): reverse DNS ok, no blocklists, domain registered 2026-07-27.
- We send through Google Workspace, so we send from Google's IPs. The Microsoft SNDS and JMRP signup does not apply to us.

## MailReach warming account (owner pasted, unverified by us)
- 2,470 warming emails sent, 2,169 received, 160 saved from spam.
- Outlook reputation 92 over 180 days.

## Tests on 2026-12-12 (owner ran them)
- Our test emails to the owner's own consumer Outlook.com addresses went to Junk three times. SCL was 5. SPF, DKIM, DMARC and compauth all passed in the headers the owner pasted.
- A personal Gmail address got the Inbox.
- A Hostinger business mailbox got the Inbox.

## MailReach seed test 1
- The email had a hardcoded first name, "Dana", sent to a seed list with different names.
- Score: 4.3 of 10. 13 of 28 seeds in Inbox.
- By provider:
  - Microsoft 365 business: 8 of 8 Inbox
  - Gmail personal: 5 of 6 Inbox
  - Google Workspace: 0 of 8 Inbox
  - Consumer Hotmail and Outlook: 0 of 6 Inbox
- MailReach's AI diagnosis re-sent the same email to the Workspace inboxes. It landed in the Inbox. The cause was not identified. It flagged the hardcoded name as a personalization problem.

## MailReach seed test 2
- Neutral greeting "Hi there,". One email to all recipients.
- Score: 9.4 of 10.
- Google Workspace: 7 of 8 Inbox. Microsoft 365 business: 8 of 8 Inbox.
- The owner's paste listed only those 16 rows.

## Who receives our first emails (we checked 2026-12-13, `leads.mail_host`)
- Of 136 first emails sent: google 89, microsoft 35, other 7, gateway 4, none 1.
- Microsoft-hosted: 35 of 136, which is 26 percent.
- Bounces by host are in [../STATE.md](../STATE.md).

## What we conclude so far
- The setup and the content look clean.
- Most business inboxes accept the email.
- Consumer Outlook and Hotmail junk it.

## What is unknown
- Why the Google Workspace seeds in test 1 were not in the Inbox. The AI re-send landed in the Inbox and the cause was not found.
- Whether the low test 1 score came from the hardcoded name, from the seed list, or from something else.
- Whether consumer Outlook junking matters for us. Med spa owners may use business addresses, but the host table shows 35 Microsoft-hosted leads and we do not know how many of those are consumer Outlook or Hotmail addresses.
- Where our real first emails land. We have no replies, and the DB has no placement data.
- Whether any real first email went to spam. Not measurable from our data.

## Next
- Re-run a MailReach test if placement looks worse. See item 10 in [../PARKED.md](../PARKED.md).
