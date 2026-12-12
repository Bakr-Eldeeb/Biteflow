#!/usr/bin/env python3
"""Check account changes and optionally upgrade a disposable database made by a Phase 03 executable."""
from argparse import ArgumentParser
from contextlib import closing
from importlib.util import module_from_spec, spec_from_file_location
from pathlib import Path
import sqlite3
import tempfile

spec = spec_from_file_location("http_checks", Path(__file__).with_name("api-test.py"))
http = module_from_spec(spec)
spec.loader.exec_module(http)


def account_changes():
    admin = http.login("admin")
    signup = http.call("auth/register", "POST", http.body("atomic-edit"), status=201)
    token = signup["token"]
    user = http.call("profile", token=token)
    edit = dict(user, role="kitchen", active=True)
    http.call("admin/users", "POST", dict(edit, email="admin@biteflow.test"), admin, status=409)
    assert http.call("profile", token=token)["role"] == "customer"
    http.call("admin/users", "POST", edit, admin)
    http.call("profile", token=token, status=401)
    replacement = http.call("auth/login", "POST", http.body("atomic-edit"))["token"]
    assert http.call("profile", token=replacement)["role"] == "kitchen"
    http.call("cart", token=replacement, status=403)
    print("PASS rejected account edit preserves role and session; committed role change revokes the session and applies kitchen permissions")


def create_legacy_database(database, old_binary):
    server = http.start(database, old_binary)
    try:
        token = http.call("auth/register", "POST", http.body("legacy-customer"), status=201)["token"]
        selection = {"food": 1, "quantity": 2, "addons": [{"id": 1, "quantity": 2}]}
        http.call("cart/items", "POST", selection, token)
        intent = {"address": "12 Example Avenue", "code": "", "method": "cash", "key": "phase03-order"}
        order = http.call("orders", "POST", intent, token)
        http.call("cart/items", "POST", selection, token)
        cart = http.call("cart", token=token)
        with closing(sqlite3.connect(database)) as db:
            assert db.execute("SELECT count(*) FROM sqlite_master WHERE name='checkout_receipts'").fetchone() == (0,)
        return token, intent, order, cart
    finally:
        http.stop(server)


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--phase03-binary", type=Path, help="Original Phase 03 executable with its database scripts")
    previous = parser.parse_args().phase03_binary
    with tempfile.TemporaryDirectory(prefix="biteflow-upgrade-") as directory:
        database = Path(directory) / "upgrade.sqlite"
        legacy = create_legacy_database(database, previous.resolve()) if previous else None
        server = http.start(database)
        try:
            if legacy:
                token, intent, order, cart = legacy
                assert http.call("orders/" + str(order["id"]), token=token) == order
                assert http.call("orders", "POST", intent, token)["id"] == order["id"]
                assert http.call("cart", token=token)["lines"] == cart["lines"]
                assert http.call("profile", token=token)["email"] == "legacy-customer@example.test"
                with closing(sqlite3.connect(database)) as db:
                    assert db.execute("PRAGMA integrity_check").fetchone() == ("ok",)
                    assert db.execute("PRAGMA foreign_key_check").fetchall() == []
                    assert db.execute("SELECT COUNT(*) FROM payments WHERE order_id=?", (order["id"],)).fetchone() == (1,)
                print("PASS Phase 03 database upgrade preserves original account, session, order, customized cart and payment; historical checkout retry remains idempotent")
            account_changes()
        finally:
            http.stop(server)


if __name__ == "__main__":
    main()
