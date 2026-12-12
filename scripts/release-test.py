#!/usr/bin/env python3
"""Release checks use only synthetic identities, loopback and a new temporary SQLite file."""
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from importlib.util import module_from_spec, spec_from_file_location
from pathlib import Path
from urllib.error import HTTPError
import hashlib
import json
import os
import sqlite3
import statistics
import subprocess
import tempfile
import time

spec = spec_from_file_location("http_checks", Path(__file__).with_name("api-test.py"))
http = module_from_spec(spec)
spec.loader.exec_module(http)
call, login, root = http.call, http.login, http.ROOT
checks = []

def passed(name):
    checks.append(name)
    print("PASS", name, flush=True)

def main():
    with tempfile.TemporaryDirectory(prefix="biteflow-rc-") as tmp:
        path = Path(tmp) / "live.sqlite"
        srv = http.start(path)
        try:
            admin, kitchen, driver, customer = [login(role) for role in ("admin","kitchen","delivery","customer")]
            guest = call("auth/register","POST",dict(http.body("release-test"),role="admin"),status=201)
            assert guest["user"]["role"] == "customer"
            other = guest["token"]
            for route in ("stats","users","logs","categories","menu","addons","discounts","settings"):
                call("admin/"+route,token=admin)
                for token in (customer,kitchen,driver):call("admin/"+route,token=token,status=403)
                call("admin/"+route,status=401)
            for token in (kitchen,driver,admin):call("cart",token=token,status=403)
            passed("Admin resource matrix, all four roles, unauthenticated access and customer registration role")
            base={"food":2,"quantity":1,"addons":[]}
            for qty in (0,-1,31):call("food/preview","POST",dict(base,quantity=qty),status=400)
            for extra in ([{"id":99,"quantity":1}],[{"id":1,"quantity":4}],[{"id":1,"quantity":1}]*2):
                call("food/preview","POST",dict(base,addons=extra),status=400)
            call("food/preview","POST",dict(base,food=99999),status=404)
            call("food/preview","POST",dict(base,food=5,addons=[{"id":2,"quantity":1}]),status=400)
            quote=call("food/preview","POST",dict(base,price=1,total=1))
            assert quote["unit"]==quote["total"]==19900
            passed("Quantity limits, unknown products, duplicate and incompatible extras, server prices")
            cart=call("cart/items","POST",base,customer)
            ident=cart["lines"][0]["id"]
            route="cart/items/"+str(ident)
            call(route,"PATCH",{"quantity":2,"expectedQuantity":1},other,status=404)
            call(route,"PATCH",{"quantity":2,"expectedQuantity":1},customer)
            call(route,"PATCH",{"quantity":3,"expectedQuantity":1},customer,status=409)
            call(route,"PATCH",{"quantity":0},customer,status=400)
            assert call("cart/undo","POST",token=customer)["lines"][0]["quantity"]==1
            passed("Separate user carts, compare-and-set quantity and undo after two failed mutations")
            catalog=call("admin/menu",token=admin)
            burger=catalog[1]
            call("admin/menu","POST",dict(burger,active=False),admin)
            assert call("cart",token=customer)["lines"][0]["unavailable"]
            call("checkout/preview","POST",{},customer,status=400)
            call("cart/items","POST",base,other,status=400)
            call("admin/menu","POST",dict(burger,active=True),admin)
            passed("Deactivating a cart product blocks adding and checkout without deleting the line")
            old=call("checkout/preview","POST",{},customer)
            call("admin/menu","POST",dict(burger,active=True,price=20100),admin)
            payload={"address":"12 Example Avenue","code":"","method":"wallet","key":"release-repeat","quoteKey":old["quoteKey"]}
            call("orders","POST",payload,customer,status=409)
            assert len(call("cart",token=customer)["lines"])==1
            now=call("checkout/preview","POST",{"code":"WELCOME25"},customer)
            assert now["savings"]==2500 and now["total"]==20100
            call("orders","POST",dict(payload,code="WELCOME25",quoteKey=now["quoteKey"],fail=True),customer,status=409)
            payload.update(code="WELCOME25",quoteKey=now["quoteKey"])
            with ThreadPoolExecutor(4) as pool:
                orders=list(pool.map(lambda _:call("orders","POST",payload,customer), range(4)))
            oid=orders[0]["id"]
            assert {order["id"] for order in orders}=={oid} and orders[0]["payment"]=="paid_simulated"
            call("orders","POST",dict(payload,address="Another example address"),customer,status=409)
            passed("Stale checkout consent, valid fixed discount, failed wallet payment and four simultaneous retries create one order")
            call("orders/"+str(oid),token=other,status=404)
            call("orders/"+str(oid),token=driver,status=404)
            for role in (customer,kitchen,admin):assert call("orders/"+str(oid),token=role)["id"]==oid
            assert "address" not in call("orders/"+str(oid),token=kitchen)
            passed("Order ownership, kitchen-only fields and delivery visibility before assignment")
            drinks=dict(base,food=20)
            call("cart/items","POST",drinks,other)
            call("checkout/preview","POST",{"code":"FLAME10"},other,status=400)
            passed("Minimum discount eligibility enforced")
            with ThreadPoolExecutor(4) as pool:
                result=list(pool.map(lambda _:call("cart/items","POST",drinks,other,key="concurrent-add"),range(4)))
            assert len(result[-1]["lines"])==2
            passed("Four concurrent cart requests with one key add one line")
            account=next(u for u in call("admin/users",token=admin) if u["id"]==guest["user"]["id"])
            call("admin/users","POST",dict(account,active=False),admin)
            call("profile",token=other,status=401)
            call("admin/users","POST",dict(account,active=True),admin)
            call("profile",token=other,status=401)
            exp=login("delivery")
            with closing(sqlite3.connect(path)) as db:
                db.execute("UPDATE sessions SET expires=0 WHERE token=?",(hashlib.sha256(exp.encode()).hexdigest(),));db.commit()
                assert db.execute("SELECT COUNT(*) FROM payments WHERE order_id=?",(oid,)).fetchone()==(1,)
            call("orders",token=exp,status=401)
            passed("Disabled and re-enabled accounts reject old sessions; expired session rejected")
            latest=call("admin/logs",token=admin)
            assert all(line["id"]>0 and line["time"]>0 for line in latest)
            assert [e["id"] for e in latest]==sorted({e["id"] for e in latest})
            assert any(e["request"]>0 and "WalletPayment::pay" in e["event"] for e in latest)
            passed("Server-generated ordered event IDs, request correlation and actual strategy methods")
            def timed(n):
                start=time.perf_counter()
                if n%2:call("menu")
                else:call("food/preview","POST",base)
                return (time.perf_counter()-start)*1000
            with ThreadPoolExecutor(4) as pool: timing=sorted(pool.map(timed,range(80)))
            print("PERFORMANCE",json.dumps({"build":"local release candidate","requests":80,"concurrency":4,"mix":"40 menu reads + 40 pricing calls","p50_ms":round(statistics.median(timing),2),"p95_ms":round(timing[75],2),"max_ms":round(timing[-1],2)}),flush=True)
            backup=Path(tmp)/"backup.sqlite";restore=Path(tmp)/"restored.sqlite"
            for action,src,dst in [("backup",path,backup),("restore",backup,restore)]:
                subprocess.run([root/"scripts/db-snapshot.py",action,src,dst],check=True)
            with closing(sqlite3.connect(restore)) as db:
                assert db.execute("SELECT total FROM orders WHERE id=?",(oid,)).fetchone()==(20100,)
            refused=subprocess.run([root/"scripts/db-snapshot.py","restore",backup,restore],capture_output=True)
            assert refused.returncode
            passed("Online WAL backup, verified restore with saved order, refusal to overwrite a database")
        finally:
            http.stop(srv)
        srv=http.start(path)
        try:
            assert call("orders/"+str(oid),token=customer)["total"]==20100
            response=call("orders","POST",payload,customer)
            assert response["id"]==oid
            passed("Session, order, immutable receipt and retry key survive process restart")
        finally:http.stop(srv)
        env=dict(os.environ,BITEFLOW_ENV="production",BITEFLOW_DEMO="0",BITEFLOW_DB=str(path))
        refused=subprocess.run([root/"build/biteflow"],env=env,capture_output=True,timeout=8)
        assert refused.returncode and b"demo credentials" in refused.stderr
        env["BITEFLOW_DB"]=str(Path(tmp)/"production.sqlite")
        command=[root/"build/biteflow","--init-admin","operator@example.test"]
        first=subprocess.run(command,input=b"DisposableReleasePassword!\n",env=env,capture_output=True,timeout=12)
        assert first.returncode==0,first.stderr
        second=subprocess.run(command,input=b"DisposableReleasePassword!\n",env=env,capture_output=True,timeout=12)
        assert second.returncode!=0
        with closing(sqlite3.connect(env["BITEFLOW_DB"])) as db:
            assert db.execute("SELECT COUNT(*) FROM menu_items").fetchone()==(24,)
            assert db.execute("SELECT COUNT(*) FROM orders").fetchone()==(0,)
            assert db.execute("SELECT COUNT(*) FROM users").fetchone()==(1,)
        passed("Production boot refuses enabled fixtures, imports catalog only and provides one-time admin creation")
    print(f"PASS {len(checks)} release checks")

if __name__=="__main__":
    main()
