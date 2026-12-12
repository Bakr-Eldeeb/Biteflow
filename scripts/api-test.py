#!/usr/bin/env python3
"""Exercise C++ HTTP/SQLite from a fresh disposable database."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import json
import os
import subprocess
import tempfile
import time
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parent.parent
URL = "http://127.0.0.1:8188/api/"
PASSWORD = "BiteFlowDemo2026!"

def call(path, method="GET", data=None, token=None, status=200, key=None):
    headers = {"Content-Type": "application/json"} if data is not None else {}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    if key:
        headers["Idempotency-Key"] = key
    request = Request(URL + path, method=method, headers=headers,
                      data=None if data is None else json.dumps(data).encode())
    try:
        with urlopen(request, timeout=10) as response:
            code, payload = response.status, response.read()
    except HTTPError as error:
        code, payload = error.code, error.read()
    assert code == status, (path, method, status, code, payload)
    return json.loads(payload)

def login(role):
    return call("auth/login", "POST", {"email": role+"@biteflow.test", "password": PASSWORD})["token"]

def start(db, binary=None):
    env = dict(os.environ, BITEFLOW_DB=str(db), BITEFLOW_DEMO="1", BITEFLOW_PORT="8188")
    server = subprocess.Popen([binary or ROOT / 'build/biteflow'], cwd=ROOT, env=env,
                              stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        for _ in range(100):
            if server.poll() is not None:
                raise RuntimeError(f"Backend exited ({server.returncode})")
            try:
                if call("health")["ok"]:
                    return server
            except (OSError, URLError):
                time.sleep(.05)
        raise RuntimeError("Backend health check timed out")
    except BaseException:
        stop(server)
        raise

def stop(server):
    server.terminate()
    server.wait(timeout=5)

def body(name, role=None):
    result = {"email": name+"@example.test", "name": name, "password": PASSWORD}
    if role:
        result["role"] = role
    return result

def main():
    with tempfile.TemporaryDirectory() as folder:
        database = Path(folder) / 'api.sqlite'
        server = start(database)
        try:
            admin = login("admin")
            kitchen = login("kitchen")
            delivery = login("delivery")
            call("admin/users", "POST", body("second-driver", "delivery"), admin)
            second = call("auth/login", "POST", body("second-driver"))["token"]
            new = call("auth/register", "POST", body("api-customer"), status=201)
            customer = new["token"]
            other = login("customer")
            call("auth/register", "POST", body("api-customer"), status=409)
            call("auth/login", "POST", {**body("api-customer"),"password":"wrong"}, status=401)
            assert len(call("menu")["items"]) == 24
            line = {"food":1,"quantity":2,"addons":[{"id":1,"quantity":2},{"id":2,"quantity":1}]}
            assert call("food/preview", "POST", line)["total"] == 46000
            call("food/preview", "POST", {**line,"food":20}, status=400)
            call("food/preview", "POST", {**line,"addons":[{"id":1,"quantity":8}]}, status=400)
            cart=call("cart/items","POST",line,customer,key="repeat-add")
            assert len(call("cart/items","POST",line,customer,key="repeat-add")["lines"])==1
            call("cart/items","POST",{**line,"quantity":7},customer,status=409,key="repeat-add")
            line_id=cart["lines"][0]["id"]
            call(f"cart/items/{line_id}","PATCH",{"quantity":3},customer)
            assert not call(f"cart/items/{line_id}","DELETE",token=customer)["lines"]
            restored=call("cart/undo","POST",token=customer,key="repeat-undo")["lines"][0]
            assert call("cart/undo","POST",token=customer,key="repeat-undo")["lines"][0]["quantity"]==3
            assert restored["quantity"]==3 and restored["addons"][0]["quantity"]==2
            assert not call("cart",token=other)["lines"]
            call("admin/logs",token=customer,status=403)
            call("cart",token=kitchen,status=403)
            call("checkout/preview","POST",{"code":"INVALID"},customer,status=400)
            quote=call("checkout/preview","POST",{"code":"FLAME10"},customer)
            assert quote["subtotal"]==69000 and quote["total"]==64600
            checkout={"address":"10 Demo Street","key":"api-order","method":"card","code":"FLAME10","fail":True}
            call("orders","POST",checkout,customer,status=409)
            assert call("cart",token=customer)["lines"]
            checkout.update(method="cash",fail=False)
            order=call("orders","POST",checkout,customer)
            ident=order["id"]
            assert order["payment"]=="pending" and call("orders","POST",checkout,customer)["id"]==ident
            assert not call("cart",token=customer)["canUndo"]
            path=f"orders/{ident}"
            change=path+"/status"
            call(path,token=other,status=404)
            call(change,"POST",{"action":"ready"},kitchen,status=409)
            for action,state in [("confirm",1),("prepare",2),("ready",3)]:
                assert call(change,"POST",{"action":action},kitchen)["status"]==state
            def claim(token):
                try:
                    call(change,"POST",{"action":"claim"},token)
                    return token
                except AssertionError as error:
                    assert error.args[0][3] in (404,409),error
                    return None
            with ThreadPoolExecutor(2) as pool:
                winners=[token for token in pool.map(claim,[delivery,second]) if token]
            assert len(winners)==1
            driver=winners[0]
            assert call(change,"POST",{"action":"pickup"},driver)["status"]==4
            call(change,"POST",{"action":"deliver","collected":False},driver,status=409)
            finished=call(change,"POST",{"action":"deliver","collected":True},driver)
            assert finished["status"]==5 and finished["payment"]=="collected"
            assert [e["status"] for e in call(path,token=customer)["history"]]==list(range(6))
            notifications=call("notifications",token=customer)
            assert {n["status"] for n in notifications if n["order_id"]==ident}==set(range(6))
            stats=call("admin/stats",token=admin)
            assert stats["completed"]==6 and stats["revenue"]==300600
            logs=call("admin/logs",token=admin)
            assert {row["event"].split("]")[0][1:] for row in logs}>={"FACTORY","DECORATOR","COMMAND","STRATEGY","OBSERVER","SINGLETON"}
            catalog=call("admin/menu",token=admin)
            burger=catalog[0]
            call("admin/menu","POST",{**burger,"price":15500,"active":True},admin)
            assert call(path,token=customer)["items"][0]["unit"]==23000
            assert call(path+"/reorder","POST",token=customer)["lines"][0]["addons"][0]["quantity"]==2
            call("admin/settings","POST",{"fee":3200},customer,status=403)
            assert call("admin/settings","POST",{"fee":3200},admin)[0]["fee"]==3200
            call("cart/items","POST",{"food":1,"quantity":1,"addons":[]},other)
            paid=call("orders","POST",{"key":"simulated-success","address":"11 Demo Street","method":"card"},other)
            assert paid["payment"]=="paid_simulated" and paid["total"]==18700
            assert call(f"orders/{paid['id']}/status","POST",{"action":"cancel"},other)["payment"]=="reversed_simulated"
            call("auth/logout","POST",token=other)
            call("cart",token=other,status=401)
            print("PASS: admin settings write, non-admin denial, card simulation success and cancellation, logout revocation")
            print("PASS: auth, menu/pricing, isolated carts, undo, cart retry keys, immutable snapshots, validated discounts, payment decline, idempotent checkout, RBAC, state validation, concurrent claim, cash collection, tracking, analytics, trace and reorder")
        finally:
            stop(server)
        server=start(database)
        try:
            assert call(path,token=customer)["status"]==5
            assert call("cart",token=customer)["lines"][0]["quantity"]==3
            print("PASS: order, session, customized cart persist after backend restart")
        finally:
            stop(server)

if __name__ == '__main__':
    main()
