import contextlib
import io
import threading

from gtm import send, worker


def test_other_thread_prints_do_not_land_in_the_job_output(capfd):
    buf = io.StringIO()
    with contextlib.redirect_stdout(worker._JobStdout(buf)):
        print("job line")
        t = threading.Thread(target=lambda: print("send line"))
        t.start()
        t.join()
    assert buf.getvalue() == "job line\n"
    assert "send line" in capfd.readouterr().out


def test_fixture_mailbox_is_skipped():
    assert send._is_fixture({"address": "Pytest-Send@Example.com"}) and not send._is_fixture({"address": "soban@kodoai.xyz"})
