Last checked: 2026-12-17

# Deliverability record (as of 2026-12-17)

This is a record of what we know about inbox placement. "We checked" means we read it ourselves. "Owner pasted" means the owner gave us the text or numbers and we did not check them. Bounce and send counts are in [../STATE.md](../STATE.md). Copy and bounce rules are in [email-strategy.md](email-strategy.md).

## Setup (domain kodoai.xyz)
- We checked on 2026-12-13 with DNS lookups:
  - SPF: `v=spf1 include:_spf.google.com ~all`
  - DMARC: `p=reject; sp=reject; adkim=s; aspf=s` (strict)
  - DKIM: a key exists at selector `google`
  - Mail (MX): Google
- MailReach setup analysis (owner pasted, not checked by us): reverse DNS ok, no blocklists, domain registered 2026-07-27.
- We send through Google Workspace, so we send from Google's IPs. The Microsoft SNDS and JMRP signup does not apply to us.

## MailReach warming, 30 days to 2026-12-17 (owner pasted, not checked by us)
- Gmail: 852 warm-up emails sent, 746 received, 1 saved from spam, 14 conversations. Reputation 100, inbox 100 percent.
- Outlook: 621 sent, 405 received, 39 saved from spam or tabs, 5 conversations. Reputation 75 ("Damaged"), inbox 92 percent.
- Earlier reading (owner pasted 2026-12-13): Outlook reputation 92 over 180 days. So Outlook got worse in about the last 15 days.
- Warm-up settings were start 20, +2 per day, max 25 conversations (55 to 75 emails a day; MailReach recommends 16). Changed 2026-12-17 to start 16, +1, max 16 (35 to 48 a day). MailReach settings are per mailbox, not per provider.
- Warm-up is separate from cold sends, but one mailbox (soban@kodoai.xyz) sends both. Cold cap is 40 a day, so about half the daily mail is warm-up.
- Likely contributors, correlation only, cause not proven: the 2026-12-09 ramp restart and more first emails, warm-up volume that was too high, Microsoft consumer junking.
- Vendor blogs (Prospeo, Mailivery; no primary Google or Microsoft source, unverified): warm-up to cold near 1:1 is within guidance; raise volume by about 20 percent a day at most; send much less cold mail to Microsoft inboxes than to Google. Treat these as ranges.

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

## Who receives our first emails
- Host split and bounces by host are in [../STATE.md](../STATE.md) (`leads.mail_host`).
- Roughly 26 percent were Microsoft-hosted when we checked on 2026-12-13. Approximate and dated.

## What we conclude so far
- The setup and the content look clean.
- Most business inboxes accept the email.
- Consumer Outlook and Hotmail junk it. Select now skips those addresses (`consumer_microsoft`, built 2026-12-17, not yet deployed).
- Microsoft-hosted leads are capped per day (`cap_microsoft_day`, default 8, built 2026-12-17, not yet deployed).
- Outlook warm-up reputation fell from 92 to 75 in about 15 days. Cause not proven.

## What is unknown
- Why the Google Workspace seeds in test 1 were not in the Inbox. The AI re-send landed in the Inbox and the cause was not found.
- Whether the low test 1 score came from the hardcoded name, from the seed list, or from something else.
- Whether the too-high warm-up volume caused the Outlook drop.
- Where our real first emails land. The DB has no placement data. Not measurable from our data.
- Whether the new warm-up settings bring Outlook back above 90.

## Next
- No sending 20 Dec to 5 Jan (settings `send_pause_from` 2026-12-20, `send_pause_to` 2027-01-04). Keep MailReach warming running through it.
- After the pause: restart the ramp softly (`ramp_start` 10 to 15, then `mailbox unpause`).
- Re-run a MailReach seed test once the Outlook score is above 90, or after 2 weeks on the new warm-up settings. See item 10 in [../PARKED.md](../PARKED.md).
