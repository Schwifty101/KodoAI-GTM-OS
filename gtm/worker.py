"""`gtm worker`: runs queued jobs one at a time by calling the same CLI passes."""
import contextlib
import functools
import traceback
import io
import signal
import sys
import threading
import time

from gtm.autopilot import autopilot_tick
from gtm.budget import BudgetExceeded
from gtm.db import get_db
from gtm.gmail import gmail_service
from gtm.jobs import claim, finish, heartbeat, requeue_stale
from gtm.llm import complete_reply_json
from gtm.schedule import paint_tick, queue_tick, tick
from gtm.send import send_tick

ALLOWED = {"scrape", "clean", "enrich", "signals", "select", "draft", "followups", "replies", "walk", "check-drafts", "redraft", "import-sheet", "verify-sheet", "sheet-queue", "sheet-paint", "recontact"}
BEAT_SECONDS = 30.0


@contextlib.contextmanager
def beating(db, job_id: str, every: float | None = None):
    """Heartbeat the job from a daemon thread while the block runs."""
    stop = threading.Event()

    def loop():
        while not stop.wait(every or BEAT_SECONDS):
            heartbeat(db, job_id)

    threading.Thread(target=loop, daemon=True).start()
    try:
        yield
    finally:
        stop.set()


class _JobStdout:
    """Job output goes to `buf` only from the job's own thread; the send thread's prints still reach the real stdout (a plain redirect_stdout is process-wide and swallowed them into the job result)."""

    def __init__(self, buf):
        self.buf, self.owner = buf, threading.current_thread()

    def write(self, s):
        if threading.current_thread() is self.owner:
            return self.buf.write(s)
        n = sys.__stdout__.write(s)
        sys.__stdout__.flush()  # the journal should see send ticks now, not at the next flush
        return n

    def flush(self):
        pass


def _run_pass(kind: str, argv: list[str]) -> str:
    from gtm.cli import build_parser  # cli imports worker for the `worker` command

    a = build_parser().parse_args([kind, *argv])
    out = io.StringIO()
    with contextlib.redirect_stdout(_JobStdout(out)):
        a.fn(a)
    return out.getvalue()


def run_one(db, run_pass=_run_pass, include_test: bool = False) -> str | None:
    job = claim(db, include_test=include_test)
    if not job:
        return None
    try:
        if job["kind"] not in ALLOWED:
            raise ValueError(f"job kind {job['kind']!r} cannot be run by the worker")
        with beating(db, job["id"]):
            out = run_pass(job["kind"], job["payload"].get("argv", []))
        finish(db, job["id"], "done", {"output": out[-4000:]})
    except KeyboardInterrupt:
        finish(db, job["id"], "cancelled", error="interrupted")
        raise
    except BudgetExceeded as e:
        finish(db, job["id"], "paused_budget", error=f"[{e.kind}] {e}")
    except SystemExit as e:
        finish(db, job["id"], "failed", error=f"exited: {e.code}")
    except Exception as e:
        finish(db, job["id"], "failed", error=f"{type(e).__name__}: {e}\n{traceback.format_exc()[-1500:]}")  # the where, not just the what
    return job["id"]


def send_loop(every: float = 60.0) -> None:
    """The send scheduler on its own thread and db client, so a send is never queued behind a long job. A failed tick is printed, never fatal."""
    db, gmail_for = get_db(), functools.cache(gmail_service)  # one service per mailbox, only ever used from this thread
    while True:
        try:
            out = send_tick(db, gmail_for, complete_reply_json, skip_fixtures=True)
            if out.get("paused") or out.get("bad_tz") or out.get("replies") or any(k != "deferred" for k in out.get("send", {})):
                print(f"send tick: {out}")  # the VM log shows what a tick did; quiet ticks (and touches waiting for their window) print nothing
        except Exception as e:
            print(f"send tick failed: {type(e).__name__}: {e}")
        time.sleep(every)


def main(poll_seconds: int = 15) -> None:
    db, last_sweep = get_db(), float("-inf")
    # ponytail: heartbeat and stale cutoff both use the worker clock; a skewed VM clock of minutes would mis-stale jobs, use DB now() if that ever bites
    signal.signal(signal.SIGTERM, signal.default_int_handler)  # systemd stop cancels the job via KeyboardInterrupt
    threading.Thread(target=send_loop, daemon=True).start()
    try:
        while True:
            try:
                if time.monotonic() - last_sweep > 300:
                    requeue_stale(db)
                    last_sweep = time.monotonic()
                for name, fn in (("walk", tick), ("queue", queue_tick), ("paint", paint_tick), ("autopilot", autopilot_tick)):
                    try:
                        fn(db)
                    except Exception as e:  # a schedule error must never stop the loop or the later ticks
                        print(f"{name} tick failed: {type(e).__name__}: {e}")
                if not run_one(db):
                    time.sleep(poll_seconds)
            except Exception as e:  # a dropped Supabase connection in claim/requeue crashed the process on 2026-12-16; retry next poll (a job left running goes stale and is requeued)
                print(f"worker loop failed: {type(e).__name__}: {e}")
                time.sleep(poll_seconds)
    except KeyboardInterrupt:
        pass
