# Run BiteFlow V2

## Ubuntu WSL demo

Extract the ZIP under your Linux home directory. From the extracted `BiteFlow` folder run the commands below. Use Linux Node 24 LTS and npm. The launcher prints the browser URL, checks its API proxy and reports occupied ports. It uses a separate local demo database by default.

```bash
sudo apt update && sudo apt install -y build-essential cmake libssl-dev unzip curl python3
node -p 'process.platform'    # linux
./scripts/start.sh
```

To reuse a database, stop its previous server and set `BITEFLOW_DB=/absolute/path/to/existing.sqlite` before launching. To change ports, use `BITEFLOW_PORT=8081 BITEFLOW_FRONTEND_PORT=5190 ./scripts/start.sh`. Press Ctrl+C to close both processes.

## Single-instance production configuration

Use a Linux host with Docker Engine and Docker Compose. The multi-stage images build the React bundle and C++17 binary from source. Frontend packages use the lockfile. Base image manifests are pinned by digest. Debian security packages are resolved during the image build. The API and web containers run as unprivileged users. Nginx serves the SPA and forwards same-origin API calls. The host port defaults to loopback 8085. The API has no published host port.

```bash
docker compose config --quiet
docker compose build --pull
read -rp 'Initial admin email: ' bf_admin_email
read -rsp 'New admin password (12–128 characters): ' bf_admin_password; echo
printf '%s\n' "$bf_admin_password" | docker compose run --rm -T api --init-admin "$bf_admin_email"
unset bf_admin_password
docker compose up -d --wait
curl -fsS http://127.0.0.1:8085/api/health
```

An empty production volume receives the catalog and discounts. The one-time administrator command refuses to overwrite an active administrator. Use Admin → Accounts to create kitchen and delivery users. Customers register themselves. Production disables demo shortcuts and rejects databases containing active stock demo credentials. Use an independent volume for demonstrations. The card and wallet options simulate payment settlement.

| Setting | Meaning |
|---|---|
| `BITEFLOW_HTTP_PORT` | Published loopback HTTP port for Compose, default 8085 |
| `BITEFLOW_TLS_DIR` | Directory containing the service certificate chain and private key for the TLS overlay |
| `BITEFLOW_DB` | Absolute SQLite filename. The production API uses `/data/biteflow.sqlite` |
| `BITEFLOW_ENV`, `BITEFLOW_DEMO` | Production Compose sets `production` and `0` explicitly |
| `BITEFLOW_BIND`, `BITEFLOW_PORT` | Native binary defaults to loopback and 8080. The container listens on its private network |
| `BITEFLOW_FRONTEND_PORT` | Vite port for WSL development only |

### HTTPS

Obtain a certificate for the service domain. Place `fullchain.pem` and `privkey.pem` in a dedicated directory. Grant the web container group (GID 101) read access to the key and traverse access to the directory. Keep other users excluded. Point DNS and port 443 at the host, then run the commands below. Certificate issuance and renewal depend on the hosting environment.

```bash
export BITEFLOW_TLS_DIR=/absolute/path/to/biteflow-tls
docker compose -f compose.yaml -f compose.tls.yaml config --quiet
docker compose -f compose.yaml -f compose.tls.yaml up -d --wait
curl -fsS https://YOUR-DOMAIN/api/health
```

Recreate the web container after renewal. Nginx serves TLS 1.2/1.3, applies security headers, limits authentication requests per source IP and serves real 404s for missing assets. The local HTTPS smoke test generated its own certificate. The release evidence gives separate results for Compose validation and native execution of the production configuration.

## SQLite persistence and recovery

Run one API process per database. Committed carts, order snapshots, payments, sessions, notifications and checkout receipts survive restart. The last 100 undo commands per active customer and the last 1,000 trace events belong to the running process. Keep the Compose project name and its `database` volume stable. Ordinary `docker compose down` keeps it. Store backups outside that volume.

For a native database use the SQLite online backup API. Both operations require a new destination and verify integrity and foreign keys. A live WAL database can include committed data outside its main file.

```bash
python3 scripts/db-snapshot.py backup /path/to/biteflow.sqlite /backups/biteflow-release.sqlite
python3 scripts/db-snapshot.py restore /backups/biteflow-release.sqlite /new/path/biteflow.sqlite
```

For Compose, create a snapshot in the volume and copy it to a protected host directory.

```bash
bf_snapshot="backup-$(date -u +%Y%m%dT%H%M%SZ).sqlite"
docker compose exec -T api sqlite3 /data/biteflow.sqlite ".backup /data/$bf_snapshot"
docker compose cp "api:/data/$bf_snapshot" "./$bf_snapshot"
chmod 600 "./$bf_snapshot"
python3 scripts/db-snapshot.py restore "./$bf_snapshot" ./verified-restore.sqlite
```

To switch safely, stop API and web, retain the original volume as a rollback copy, and restore to a fresh volume mounted at `/data`. Give the restored file to UID/GID 10001 with mode 0600. Start one API with that volume, check health and the expected record counts, then start the web service. Production startup applies additive schema changes. Existing order and account rows are retained.

## Repeat the checks

```bash
./scripts/build.sh
npm --prefix frontend ci
npm --prefix frontend run typecheck && npm --prefix frontend run build
python3 scripts/api-test.py && python3 scripts/release-test.py
python3 scripts/startup-test.py
(cd frontend && npx playwright install --with-deps chromium)
./scripts/browser-test.sh
npm --prefix frontend audit
# Native smoke test with nginx installed, after building both services:
BITEFLOW_EDGE_BROWSER=1 python3 scripts/deployment-test.py
```

To capture the demo again use `node scripts/record-demo.mjs`. On a constrained headless Linux runner, `BITEFLOW_BROWSER_SINGLE=1` runs each test with a fresh Chromium process. Set `BITEFLOW_TEST_ARTIFACTS` to redirect screenshots. The suites create disposable local test databases.
