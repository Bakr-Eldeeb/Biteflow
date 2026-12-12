#!/usr/bin/env python3
"""Run native production binary, built bundle and shipped nginx routing with a temporary TLS certificate."""
import concurrent.futures
import http.client as http_client
import json
import os
from pathlib import Path
import shutil
import socket
import ssl
import subprocess
import tempfile
import time

ROOT=Path(__file__).resolve().parents[1]
NGINX=os.environ.get('BITEFLOW_NGINX') or shutil.which('nginx')
BIN=Path(os.environ.get('BITEFLOW_BINARY',ROOT/'build/biteflow')).resolve()
if not NGINX:raise SystemExit('Set BITEFLOW_NGINX to an installed nginx binary.')
def port():
    with socket.socket() as s:s.bind(('127.0.0.1',0));return s.getsockname()[1]
def check(wanted,actual):
    if wanted!=actual:raise AssertionError((wanted,actual))
def main():
    with tempfile.TemporaryDirectory(prefix='bf-deploy-') as tmp:
        d=Path(tmp)
        api,web,tls=port(),port(),port()
        env=dict(os.environ,BITEFLOW_ENV='production',BITEFLOW_DEMO='0',BITEFLOW_DB=str(d/'db.sqlite'),BITEFLOW_PORT=str(api),BITEFLOW_BIND='127.0.0.1')
        subprocess.run([BIN,'--init-admin','operator@example.test'],input=b'DisposableReleasePassword!\n',env=env,check=True)
        subprocess.run(['openssl','req','-x509','-newkey','rsa:2048','-nodes','-subj','/CN=localhost','-addext','subjectAltName=DNS:localhost,IP:127.0.0.1','-keyout',str(d/'key.pem'),'-out',str(d/'cert.pem'),'-days','1'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,check=True)
        stage=d/'nginx';(stage/'tls').mkdir(parents=True)
        template=(ROOT/'deployment/nginx.conf.in').read_text()
        config=template.replace('${BF_WEB_ROOT}',str(ROOT/'frontend/dist')).replace('${BF_WEB_PORT}',str(web)).replace('${BF_API_ORIGIN}','http://127.0.0.1:'+str(api)).replace('/tmp/biteflow-nginx',str(stage))
        tls_stanza=(ROOT/'deployment/web-start.sh').read_text().split("<<'TLS'\n",1)[1].split('\nTLS\n',1)[0]
        (stage/'tls/test.conf').write_text(tls_stanza.replace('8443',str(tls)).replace('/run/biteflow-tls/fullchain.pem',str(d/'cert.pem')).replace('/run/biteflow-tls/privkey.pem',str(d/'key.pem')))
        (d/'nginx.conf').write_text(config)
        args=[NGINX,'-e','stderr','-p',str(d),'-c',str(d/'nginx.conf')]
        subprocess.run(args+['-t'],check=True)
        proc=subprocess.Popen([BIN],env=env,stdout=subprocess.DEVNULL)
        proxy=subprocess.Popen(args+['-g','daemon off;'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        def http(path,method='GET',body=None,secure=False):
            ctx=ssl.create_default_context(cafile=str(d/'cert.pem'))
            con=http_client.HTTPSConnection('localhost',tls,context=ctx,timeout=5) if secure else http_client.HTTPConnection('127.0.0.1',web,timeout=5)
            try:
                con.request(method,path,body=json.dumps(body) if body is not None else None,headers={'Content-Type':'application/json'} if body is not None else {})
                r=con.getresponse();return r.status,dict(r.getheaders()),r.read()
            finally:con.close()
        try:
            for _ in range(90):
                try:
                    if http('/api/health')[0]==200:break
                except OSError:pass
                time.sleep(.1)
            check(True,json.loads(http('/api/health',secure=True)[2])['ok'])
            check(False,json.loads(http('/api/config')[2])['demo'])
            check(24,len(json.loads(http('/api/menu')[2])['items']))
            check(404,http('/api/auth/demo','POST',{'demo':'admin'})[0])
            check(401,http('/api/admin/logs')[0])
            for path in ('/','/meal/2','/operations/logs'):
                code,h,b=http(path,secure=True);check(200,code);assert b'<div id="root">' in b
                check('DENY',h['X-Frame-Options']);assert "frame-ancestors 'none'" in h['Content-Security-Policy']
            check(404,http('/assets/missing-image.webp')[0]);check(200,http('/assets/biteflow/burger/ingredients/lettuce.webp')[0])
            js=next((ROOT/'frontend/dist/assets').glob('index-*.js')).name
            assert 'immutable' in http('/assets/'+js)[1]['Cache-Control']
            check(200,http('/api/auth/login','POST',{'email':'operator@example.test','password':'DisposableReleasePassword!'})[0])
            if os.environ.get('BITEFLOW_EDGE_BROWSER')=='1':
                subprocess.run(['node',ROOT/'scripts/edge-browser.mjs'],env=dict(os.environ,BITEFLOW_CHECK_ORIGIN='http://127.0.0.1:'+str(web)),check=True)
            with concurrent.futures.ThreadPoolExecutor(3) as pool:
                codes=list(pool.map(lambda _:http('/api/auth/demo','POST',{'demo':'customer'})[0],range(22)))
            assert 429 in codes and set(codes)<={404,429}
            print('PASS production HTTPS with verified local certificate, HTTP, same-origin API, 24 real catalog meals, admin bootstrap and login')
            print('PASS SPA deep links, assets and 404s, security headers, hashed bundle caching, protected Studio, demo route off and auth rate limit')
        finally:
            for p in (proxy,proc):p.terminate()
            for p in (proxy,proc):p.wait(timeout=10)
if __name__=='__main__':main()
