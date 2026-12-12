# BiteFlow V2 release candidate

The ZIP contains the updated Phase 03 source, supplied food assets, Docker and WSL configuration, screenshots and a 28-second recording. For a WSL demo, extract the ZIP into your Linux home directory, activate Linux Node 24, and run `./scripts/start.sh` from the `BiteFlow` directory. The launcher prints the URL. The [deployment guide](DEPLOYMENT.md) covers dependencies, HTTPS, admin provisioning and database recovery.

## Changes

- Eleven photographed Double Ember layers drop into place on entry. The same stack separates and reassembles on scroll, with ingredient hotspots and a manual control. Reduced motion presents the assembled burger immediately.
- Burger Lab fits taller recipes. Pizza Lab animates compatible toppings and includes an oven preview. Food Universe links six categories to the menu. Prices and available extras come from C++.
- The cart drawer preserves keyboard focus, guest selections and Command Undo. Order navigation and checkout cleanup prevent stale screens and unnecessary requests.
- Checkout rejects changed quotes and stores a persistent retry receipt. Concurrent retries create one order and payment. Account changes and session revocation commit together. Developer Studio shows actual C++ executions for all six patterns.
- Nginx serves the frontend and API on one origin. Fonts are emitted as local files for the production content security policy. Production provisioning uses a persistent SQLite volume and a separate initial administrator.

## Completed checks

| Area | Result and evidence |
|---|---|
| Build | Release C++ binary, frontend typecheck and Vite production build passed. All six C++ pattern suites passed. [Build](evidence/cmake-release.log) · [Final incremental C++ build](evidence/cmake-final-incremental.log) · [C++ suites](evidence/cpp.log) · [Frontend](evidence/build.log) |
| Browser | 12 distinct Chromium scenarios passed across ordering, four roles, labs, undo, route history, accessibility, RTL, responsive layouts and WebGL loss/recovery. The recorded four-role workflow logged zero page, console or HTTP errors. [Results](evidence/browser.log) · [Screenshots](evidence/screens/) · [Recording](evidence/release-demo.webm) |
| API and data | Original integration suite and 13 additional release checks passed. Four concurrent checkout retries created one order. Backup, restore, restart and an upgrade of a populated database created by Phase 03 passed. A rejected staff-account edit preserved the existing session. [API](evidence/api.log) · [Release checks](evidence/api-release.log) · [Upgrade and account edits](evidence/upgrade.log) |
| Startup and deployment | Port, proxy identity and shutdown checks passed on Linux. Native Nginx, HTTPS, production login, on-demand model loading and security headers passed. Both Compose configurations validated. The final npm audit reported zero known advisories. [Startup](evidence/startup.log) · [Production browser](evidence/deployment-browser.log) · [Compose](evidence/compose.log) · [Audit](evidence/npm-audit-after.json) |

## Remaining limitations

- No Docker daemon or public domain was available. Container execution, public certificate provisioning and the user's Windows-to-WSL browser path remain unverified.
- Browser checks used Chromium with software rendering. The opening finished in 4.32 seconds with zero landing GLB requests, but only 19 frame intervals were sampled. Smoothness on physical GPUs and phones, Safari and Firefox remains unverified. The local API sample measured 3.92 ms at p95 over 80 requests with four in flight.
- Payments are simulated. One API process owns each database. Live traces and undo history are bounded and reset when the process restarts.
- Four original creative references and the supplied contact sheet for the fifth were available. Exact motion fidelity to that fifth clip remains unverified.
