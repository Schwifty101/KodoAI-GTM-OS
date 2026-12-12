-- Which mail host receives the lead's first email (google, microsoft, gateway, other, none), saved at send time so Metrics can split replies and bounces by host.
alter table leads add column if not exists mail_host text;
