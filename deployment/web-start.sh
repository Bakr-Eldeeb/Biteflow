#!/bin/sh
set -eu
: "${BF_WEB_ROOT:=/srv/biteflow}" "${BF_API_ORIGIN:=http://api:8080}" "${BF_WEB_PORT:=8080}"
export BF_WEB_ROOT BF_API_ORIGIN BF_WEB_PORT
mkdir -p /tmp/biteflow-nginx/tls
if [ "${BF_ENABLE_TLS:-0}" = 1 ]; then
    test -r /run/biteflow-tls/fullchain.pem && test -r /run/biteflow-tls/privkey.pem || { echo 'Both TLS certificate files must be readable by the web user.' >&2; exit 1; }
    cat > /tmp/biteflow-nginx/tls/biteflow.conf <<'TLS'
listen 8443 ssl;
ssl_certificate /run/biteflow-tls/fullchain.pem;
ssl_certificate_key /run/biteflow-tls/privkey.pem;
ssl_protocols TLSv1.2 TLSv1.3;
TLS
else
    rm -f /tmp/biteflow-nginx/tls/biteflow.conf
fi
envsubst '${BF_WEB_ROOT} ${BF_API_ORIGIN} ${BF_WEB_PORT}' < /opt/biteflow/nginx.conf.in > /tmp/biteflow-nginx/nginx.conf
nginx -t -c /tmp/biteflow-nginx/nginx.conf
exec nginx -c /tmp/biteflow-nginx/nginx.conf -g 'daemon off;'
