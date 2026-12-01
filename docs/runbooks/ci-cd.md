# Runbook: CI and web deploy

Two GitHub workflows live in `.github/workflows/`. The worker deploy to the VM is not one of them. It stays by hand.

## What runs on every push (CI)

File: `ci.yml`. It runs on every push to `main` and on every pull request.

- Job `web`: type check (`tsc`), every `*_unit.mts` script, and the four date scripts again in two time zones (Asia/Karachi and America/Los_Angeles).
- Job `python`: `uv run pytest -q -m "not db"`.
- CI has no secrets and no `.env` file. It never touches the real database.
- If a push is newer, the older run for the same branch is cancelled.
- The list of web checks lives in one file: `web/scripts/ci-check.sh`. Run it on the Mac from `web/` with `bash scripts/ci-check.sh`. It runs every check, then names each one that failed.

## What deploys the web app (deploy-web)

File: `deploy-web.yml`. It runs when a push to `main` changes a file in `web/` or the workflow file. You can also start it by hand: GitHub, Actions tab, Deploy web, Run workflow.

- Step 1 checks that the three secrets below are set. If one is missing, it prints a notice and skips everything else. The run is green and nothing is deployed.
- Then it runs the same web checks as CI. If a check fails, nothing is deployed.
- Then it runs `vercel pull`, `vercel build` and `vercel deploy --prebuilt --prod`.
- Two deploys never run at the same time. A second one waits for the first.

## The three GitHub secrets

Set them in GitHub: the repo, Settings, Secrets and variables, Actions, New repository secret.

| Secret | Where the value comes from |
|---|---|
| `VERCEL_TOKEN` | vercel.com/account/tokens. Create a token. Copy it once. |
| `VERCEL_ORG_ID` | `web/.vercel/project.json`, field `orgId`, after `vercel link` |
| `VERCEL_PROJECT_ID` | `web/.vercel/project.json`, field `projectId`, after `vercel link` |

- Never paste these values in a chat, a commit or a doc.
- `web/.vercel` is ignored by git on purpose.
- The Vercel project keeps `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` as its own environment variables (Production). The workflow does not need them. They are public values.
- In the Vercel project, Settings, General, leave Root Directory empty. The workflow already runs inside `web/`.

## Deploy by hand

```
cd web && vercel deploy --prod
```

Use this when GitHub is down or the secrets are not set yet.

## Supabase step (once, after the first deploy)

- Supabase dashboard, Authentication, URL Configuration.
- Add the site address (the Vercel production URL) to Site URL or Redirect URLs.
- Without it, the login email link will not come back to the deployed site.

## Real-database tests are not run in CI

- Tests marked `db` hit the real Supabase project. CI never runs them.
- Run them on the Mac: `uv run pytest -q`. One pytest at a time (see CLAUDE.md).
- A test that touches the database must carry `@pytest.mark.db`. If it does not, it runs in CI and fails there, because CI has no database. This happened once with `test_open_job_returns_before_any_scan`, and it now has the mark.
- CI sets two dummy values, `SUPABASE_URL=http://127.0.0.1:9` and `SUPABASE_SECRET_KEY=ci-dummy-not-a-real-key`. Some test files build a database client when they load. The dummy address has nothing behind it.
- Never run a `verify*.mts` script in CI. They write to the real database.

## The VM deploy stays manual

```
bash deploy/deploy.sh gtm-worker us-west1-b
```

- Run it on the Mac, only when the job queue is idle.
- Details: `docs/runbooks/cloud-runner.md`.
- A web deploy does not touch the worker. A worker deploy does not touch the web app.

## Do not connect the Vercel project to GitHub
`vercel link` connects the project to the GitHub repo by itself. Vercel then builds every push from the repo root, where there is no web app, and each build fails and emails the owner. On 2026-12-01 this was undone with `vercel git disconnect --yes` (run in `web/`). Deploys go only through GitHub Actions (`deploy-web.yml`) or by hand (`cd web && vercel deploy --prod`). If you ever run `vercel link` again, disconnect Git right after.
