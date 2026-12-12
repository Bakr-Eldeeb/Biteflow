#!/usr/bin/env python3
"""Check Phase 01 launcher behavior using a disposable SQLite database."""
import json
import os
from pathlib import Path
import signal
import socket
import subprocess
import tempfile
import time
from urllib.error import URLError
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parent.parent

def port():
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        return sock.getsockname()[1]

def request(port_number, path, body=None):
    data = None if body is None else json.dumps(body).encode()
    with urlopen(Request(f"http://127.0.0.1:{port_number}/api/{path}", data=data,
                         headers={"Content-Type": "application/json"}), timeout=3) as response:
        return json.load(response), response.headers.get("X-BiteFlow-Startup")

def refused(port_number):
    with socket.socket() as sock:
        sock.settimeout(1)
        return sock.connect_ex(("127.0.0.1", port_number)) != 0

def launch(env, log):
    return subprocess.Popen(["scripts/start.sh"], cwd=ROOT, env=env, stdout=log, stderr=log)

def ready(proc, frontend, backend):
    deadline = time.monotonic() + 35
    while time.monotonic() < deadline and proc.poll() is None:
        try:
            api, identity = request(backend, "health")
            proxy, proxy_id = request(frontend, "health")
            assert api == proxy == {"ok": True} and identity and identity == proxy_id
            return identity
        except (URLError, TimeoutError, ConnectionError):
            time.sleep(.25)
    raise AssertionError("Startup readiness failed")

def stop(proc):
    if proc.poll() is None:
        proc.send_signal(signal.SIGTERM)
    return proc.wait(timeout=12)

with tempfile.TemporaryDirectory(prefix="biteflow-startup-") as temp:
    root = Path(temp)
    frontend, backend = port(), port()
    while frontend == backend:
        backend = port()
    env = dict(os.environ, BITEFLOW_PORT=str(backend), BITEFLOW_FRONTEND_PORT=str(frontend),
               BITEFLOW_DB=str(root / "persistent.sqlite"), BITEFLOW_DEMO="1",
               NO_PROXY="localhost,127.0.0.1", no_proxy="localhost,127.0.0.1")
    for label, occupied in [("BITEFLOW_PORT", backend), ("BITEFLOW_FRONTEND_PORT", frontend)]:
        with socket.socket() as listener:
            listener.bind(("127.0.0.1", occupied))
            listener.listen()
            result = subprocess.run(["scripts/start.sh"], cwd=ROOT, env=env,
                                    capture_output=True, text=True, timeout=12)
            assert result.returncode and f"{label}={occupied} unavailable" in result.stderr, result
    print("PASS: occupied frontend and backend ports produce actionable errors")
    with (root / "failed.txt").open("w+") as log:
        failed = launch(dict(env, BITEFLOW_DB=str(root / "missing" / "broken.sqlite")),log)
        try:
            assert failed.wait(timeout=35) != 0
            log.seek(0)
            assert "backend exited before readiness" in log.read()
            assert refused(frontend)
        finally:
            stop(failed)
    print("PASS: invalid SQLite path stops backend and blocks frontend launch")
    profile = {"email":"phase01@example.test","password":"DisposablePhase01!","name":"Phase 01 test"}
    with (root / "run.txt").open("w+") as log:
        process = launch(env,log)
        try:
            first = ready(process,frontend,backend)
            assert len(request(frontend,"menu")[0]["items"]) >= 24
            request(frontend,"auth/register",profile)
        except BaseException:
            log.seek(0)
            print(log.read())
            raise
        finally:
            assert stop(process) == 143
        assert refused(frontend) and refused(backend)
        process = launch(env,log)
        try:
            assert ready(process,frontend,backend) != first
            assert request(frontend,"auth/login",profile)[0]["user"]["email"] == profile["email"]
        finally:
            assert stop(process) == 143
        assert refused(frontend) and refused(backend)
    print("PASS: alternate ports, direct/proxied API identity, live menu/auth, replayed database and clean SIGTERM shutdown")
