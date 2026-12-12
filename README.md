# BiteFlow V2 Final Release Candidate

**Order. Customize. Enjoy.** A local, single-restaurant ordering platform and C++ Software Design Patterns course project. Customers customize and order meals, kitchen staff prepare them, drivers claim and deliver them, and administrators manage the restaurant and inspect live C++ traces.

[Release evidence and change log](docs/release/RELEASE.md) · [Production deployment and database recovery](docs/release/DEPLOYMENT.md)

## Run on Windows with Ubuntu WSL

Open Ubuntu under WSL 2 and extract the project into your Linux home directory. Use Linux Node.js 24 LTS and its Linux npm. If you use nvm, activate it in the Ubuntu shell before starting. Check `node -p 'process.platform'` returns `linux` and `command -v npm` resolves to your Linux installation.

```bash
sudo apt update
sudo apt install -y build-essential cmake libssl-dev unzip python3 curl
scripts/start.sh
```

Open the exact **BiteFlow ready** URL in the Windows browser. The default is [http://localhost:5173/](http://localhost:5173/). The C++ server defaults to port 8080. The launcher checks both ports, verifies the backend before it starts Vite, then verifies the same backend through the frontend proxy. Ctrl+C stops both services. To use alternate ports:

```bash
BITEFLOW_PORT=8081 BITEFLOW_FRONTEND_PORT=5190 scripts/start.sh
```

Keep using your existing database when replacing or relocating source. Stop the old processes, identify the database printed by the original setup or use its actual absolute Linux path, and pass it explicitly.

```bash
BITEFLOW_DB=/absolute/path/to/your/existing.sqlite scripts/start.sh
```

The launcher does not reset databases. The default path is the project-local `biteflow-demo.sqlite`. Set the same path on each launch to reuse data. Do not run two backends against the same database. `.env.example` documents variables. Export them in the shell or pass them inline as shown.

### Local demonstration accounts

| Role | Email |
|---|---|
| Customer | customer@biteflow.test |
| Kitchen | kitchen@biteflow.test |
| Delivery | delivery@biteflow.test |
| Admin | admin@biteflow.test |

Each demo account uses `BiteFlowDemo2026!`. The local login page has role shortcuts. Card and wallet are simulated. Use made-up names and addresses for demonstrations.

The default demo database is `biteflow-demo.sqlite`. Stop the servers and run `scripts/reset-demo.sh` to reset it. The prompt names the file and asks for confirmation. Use `BITEFLOW_DB` to choose a different SQLite file. Running the C++ binary directly requires `BITEFLOW_DEMO=1` to seed the fixture when the catalog is empty.

### Verify locally

```bash
scripts/build.sh
python3 scripts/api-test.py
python3 scripts/startup-test.py
npm --prefix frontend run typecheck
npm --prefix frontend run build
cd frontend
npx playwright install --with-deps chromium
npm test
```

Playwright starts both services against a temporary local DB. Set `CHROMIUM_PATH` to use another compatible executable. Test artifacts use fake customer data.

## Project material

| File | Contents |
|---|---|
| [Requirements](docs/requirements.md) | Scope, use cases, acceptance criteria |
| [Architecture](docs/architecture.md) | C++ participants, transactions, routes, role boundaries |
| [API reference](docs/api.md) | Request fields, example and status policy |
| [Diagrams](docs/diagrams/) | Editable Mermaid/UML, ERD and sequence diagrams |
| [Resource assessment](docs/resources.md) | ZIP inventory, course and design decisions |
| [Demo defense](docs/demo.md) | Reproducible demonstration, discussion notes |
| [Phase 03 visual integration](docs/phase-03/README.md) | Asset provenance, reference decisions, browser evidence and open issues |
| [Phase 01 stabilization](docs/phase-01/Technical-Audit.md) | Historical findings, verification, baseline and limitations |
| [Phase 02 reference analysis](docs/phase-01/Creative-Reference-Analysis.md) | Visual benchmarks and asset requirements |
| [Original validation](docs/testing/results.md) | First delivery test record |
| [Asset credits](docs/assets.md) | Photographic layers, licensed model credits and third-party dependencies |
| [Academic report](docs/report/BiteFlow-Report.pdf) | Course report with UML and code excerpts. The editable DOCX is in the same folder. |
| [Presentation](docs/presentation/BiteFlow-Presentation.pptx) | Eleven slides with speaker notes and demo prompts |
| [Screen captures](docs/screenshots/) | Desktop landing, assembly, customizer, tracking, staff, admin and Arabic mobile |

Runtime state belongs to one Crow process. Run one instance against a configured database. See [current validation and limitations](docs/release/RELEASE.md) for the verified environment and remaining scope.
