# BiteFlow V2 Phase 01 technical audit

## Scope and evidence

Phase 01 stabilizes the existing source. Baseline commit `2b967b6` is tagged `phase-01-baseline`. The Git checkpoint contains the original source and academic materials. The supplied installation archive contains no personal SQLite database. The runtime keeps using the configured database path, and an existing database can be pointed to explicitly when moving the project. All tests write disposable data.

The audit covered the React router, client API and session handling, menu and quote flows, order polling, operations dashboards, Three/R3F scenes and GSAP triggers, Crow routing, pattern calls, cart and order transactions, SQLite schema, demo seed, startup and tests. The six C++ implementations, order logic, SQL schema, existing API response bodies, original assets and academic documents remain intact.

The supplied screen recording is 4:30 at 1918 × 1078. The reviewed walkthrough shows menu category changes in the first 20 s, the Classic Flame builder and changing layer geometry around 24–72 s, homepage scroll and reversible assembly around 80–111 s, carousel, pizza customizer and builder teaser around 112–144 s, kitchen and profile around 176–200 s, and admin and Developer Studio around 200–264 s. A frame at 62 s shows `127.0.0.1:5190/meal/1`. This recording shows the working alternate origin. It provides no original failing request headers or listener identity. Times based on visible contact-sheet positions are approximate.

## Prioritized issue register

| ID and severity | Finding and root cause | Affected files | Resolution and verification |
|---|---|---|---|
| BF01 · High | Visibility controlled Canvas existence. Scrolling crossed nested observer thresholds and destroyed/recreated R3F roots. Category keys likewise destroyed the entire viewport. | `frontend/src/app.tsx`, `frontend/src/scene.tsx` | Keep viewport identity. Lazily create its renderer when first seen and gate its render loop with visibility. Baseline browser measured changed canvas identity on both paths and one loss message. Regression asserts retained hero and carousel identities. |
| BF02 · High | The sample WebGL capability context was explicitly lost. R3F also calls `forceContextLoss` during root teardown. A live canvas had no error path for async initialization or unexpected context loss. | `frontend/src/app.tsx`, `frontend/src/scene.tsx`, `frontend/src/style.css` | Acquire WebGL2 on the actual canvas, catch renderer startup/configuration failure, bind loss and restore to the live canvas, retain its identity, and serve existing poster during loss. Chromium tests simulate loss/restore and unavailable WebGL. |
| BF03 · High | The launcher started Vite without checking backend readiness and allowed Vite to pick another port. A stale origin can serve HTML/404 for both known APIs while the application runs on a different origin. | `scripts/start.sh`, `frontend/vite.config.ts`, `backend/main.cpp`, `frontend/src/app.tsx` | Preflight loopback ports. Require this launch's backend health header directly and through Vite. Reject wrong/non-JSON responses visibly. Fixture demonstrates the old port drift and two 404s. HTTP startup test verifies startup/proxy identity and both API routes. Historical listener identity is unknown. |
| BF04 · High | The previous startup trap only tracked the backend. It did not verify Linux npm/Node, frontend exit, or child shutdown as a single service. Backend startup exceptions could abort. | `scripts/start.sh`, `backend/main.cpp`, `README.md` | Guard WSL tooling and monitor direct process IDs. Fail on either service exit. Report backend errors and keep the DB path. Verified failed database path, port rejection, alternate ports, SIGTERM and persisted registration through restart. |
| BF05 · Medium | Late polling responses could overwrite newer results or a different route's data. A late 401 could clear a session that replaced the request's token. | `frontend/src/app.tsx` | Guard read results by request generation and guard sign-out by token identity. Workflow tests exercise order tracking, notifications, role changes across tabs and admin access. Timing-specific races were reviewed in source. |
| BF06 · Medium | An edited signature meal assigned to a category outside the starter IDs resolved to `/food/undefined.webp`. | `frontend/src/app.tsx` | Apply the existing menu image fallback. Production compile and landing tests exercise baseline categories. Custom category image assignment remains a broader catalog feature. |
| BF07 · Medium | Shared scene objects and textures are retained while the route is open. Software WebGL and the lazy scene download carry nontrivial cost. | `frontend/src/scene.tsx`, `frontend/vite.config.ts` | Pause loops for offscreen scenes, document-hidden tabs, reduced motion and context loss. Keep owned geometry/texture disposal and R3F teardown on route exit. Active scenes still animate continuously. GPU memory and device profiling remain open. |
| BF08 · Medium | Builder and secondary model visuals do not meet the reference realism. The current item catalog uses repeated category thumbnails and the current staged food can resemble a toy. | `frontend/src/scene.tsx`, `frontend/public/food`, landing and builder views | Phase 02 scope. See the four-video reference analysis and requirements. Current visual composition and assets preserved. |
| BF09 · Low | DevTools reported a detached node. React DevTools recommendation is informational. | Browser diagnostics | DOM replacement is demonstrated and explains how a stale inspected node can occur. The exact DevTools message and selected node were not reproduced. No application-level log filtering was added. |
| BF10 · Medium | Demo security and resilience limits remain. Local bearer storage, no auth throttling, user role changes reflected server-side before all cached UI guards update, sparse backend diagnostics, and no coverage across actual hardware/WSL. | `backend/application.hpp`, `frontend/src/app.tsx` | Tested API role denial, order isolation, logout revocation and operational workflows. No evidence of an API permission bypass in tested paths. Production hardening and a device matrix are open. |

## WebGL root cause and renderer behavior

In the baseline, leaving an intersection region removed the Canvas element. Returning created another canvas, renderer and texture set. The landing assembly and teaser each had an additional parent-level visibility gate. The category container's key changed on selection. The app also created a temporary WebGL2 capability context and explicitly requested context loss. The checked-in runtime used no React StrictMode wrapper. StrictMode was therefore unnecessary for the baseline behavior. The baseline browser evidence is in `browser-baseline.txt`.

R3F 9.0.4 tears down render lists, events and the renderer context when a root unmounts. Context loss messages around real route exit can therefore be expected. A loss on a live attached canvas is handled independently through its WebGL events. The handler prevents the default, pauses drawing and shows the poster. When the browser restores the context, Three rebuilds its internal renderer state and BiteFlow resumes the same root. If the context never restores, the poster and ordering controls stay usable. Startup failure keeps the poster. There is no forced synthetic loss in app code and no swallowed browser console message. The forced-loss test uses the browser extension only as test stimulus.

After stabilization, each visible artwork slot allocates at most one root per route visit. The homepage has up to four retained slot roots after all four have been viewed, while the standalone customizer has one. Visibility and tab hiding stop their frame loops while retaining resident resources. This bounded retention is the tradeoff for stable identity. Browser/driver loss from exhausting GPU memory is a separate possible failure and was not observed or profiled here. The new root creation is delayed one task and canceled on effect cleanup, so an immediate development effect replay can cancel a pending allocation. StrictMode-specific development testing was outside the browser suite.

The custom scene registers its actual Three JSX types. A ResizeObserver maintains the renderer size. Listeners for viewport visibility, tab visibility, reduced motion and WebGL events are removed by their owning effects. Geometry and the procedural bump texture are disposed on scene unmount. Category-specific objects are reconciled inside the retained scene. GSAP match-media cleanup still reverts ScrollTrigger when leaving the landing route.

## Startup and prior 404 diagnosis

Both original API names are present in the Crow implementation and respond in the current test when called through the correct origin. An unavailable backend normally results in a Vite proxy connection failure. A different or stale HTTP listener can return 404 for both URLs. The baseline fixture reproduced the latter by binding a disposable HTTP listener to the expected Vite port and letting old Vite move to the next port. It identifies a reproducible failure mode, while the original Windows listener and original response headers remain unknown.

In Phase 01, the launcher checks loopback binding and forbids Vite port drift. It generates a fresh per-run marker, waits for that marker from `/api/health` on the backend, and verifies the same header through the frontend. `GET /api/health` still returns `{"ok":true}`. The marker is diagnostic metadata for launcher readiness. It does not authenticate application users. The launcher kills and waits for both direct children on exit or interrupt. Run one server per database.

## Before and after

| Behavior | Baseline | Stabilized |
|---|---|---|
| Scroll away and return to hero | Browser observed a different canvas node | Browser regression checks same canvas |
| Three category changes | Old category switch replaced its canvas. Scene resources recreated. | Regression checks same canvas after repeated selection |
| Loss on a live canvas | No application recovery state | Poster shown on simulated loss, original canvas reused upon restoration |
| WebGL disabled | Capability probe allocated a separate canvas. Canvas startup had an unhandled async failure path. | Real canvas initialization handles absent WebGL and allows order interactions |
| Startup with occupied frontend | Baseline Vite can increment to a new port | Launcher fails early with port and environment variable |
| Backend unavailable or incorrect SQLite path | Frontend launch proceeded in parallel | Launcher verifies backend first and exits with an actionable error |
| Existing local data | Project-local or explicit SQLite file | Same behavior, documented selection and tested restart |
| Source and academic evidence | C++ backend, six patterns, database, routes and artifacts | Existing course files, contracts and domain logic preserved |

## Verification

- `scripts/build.sh` ran the complete C++ pattern suite.
- `python3 scripts/api-test.py` verified login, registration, prepared database workflows, authoritative customization prices, idempotent cart requests, quantity/remove/Undo, eligible discounts, simulated card success and decline, checkout replay, kitchen progression, concurrent delivery claim, customer notifications, admin writes, Developer Studio event classes, logout and SQLite restart.
- `python3 scripts/startup-test.py` checked both occupied ports, backend failure before frontend startup, proxied menu and auth on alternate ports, restart persistence and SIGTERM cleanup.
- TypeScript and Vite production compilation were run. The lazy Three chunk remains above Vite's default size warning threshold.
- Playwright used a disposable SQLite database and Linux Chromium Headless Shell with SwiftShader. Tests were run individually using the single-process harness option. See the per-scenario logs and screenshots in this folder for actual outcomes.
- The responsive smoke check ran at 360, 390, 768, 1024 and 1440 CSS px. It exercised the Arabic direction and axe checks on the reduced-motion landing page. It is narrower than a full layout audit across every route and device.
- The successful Windows startup before this audit is visible only in the supplied recording. The updated WSL startup was exercised in Linux here. Actual Windows-to-WSL forwarding, GPU memory, hardware frame pacing and strict-mode development still need device confirmation.

## Modified source, config and verification files

| File | Change |
|---|---|
| `.env.example`, `README.md` | Port selection, readiness, Linux tooling checks and database-preserving upgrade steps |
| `backend/main.cpp` | Launch marker on successful health response and startup error handling |
| `frontend/src/app.tsx` | Stable viewport lifetime, browser error state, stale-response handling and image fallback |
| `frontend/src/scene.tsx` | Owned R3F renderer, resize and visibility control, WebGL fallback and recovery |
| `frontend/src/style.css` | Existing poster overlay positioned above the retained canvas |
| `frontend/vite.config.ts` | Shared strict-port proxy configuration |
| `frontend/tests/biteflow.spec.ts` | Admin settings write verification, renderer-ready assertions and isolated capture output |
| `frontend/tests/lifecycle.spec.ts` | Canvas identity, forced loss/restore and unavailable-context browser regressions |
| `scripts/start.sh` | Port validation, process-liveness and proxied health checks, shutdown coordination |
| `scripts/api-test.py`, `scripts/startup-test.py` | Expanded API and launcher verification |
| `docs/phase-01/` | Audit, visual analysis, raw test logs, frame scan and functional screenshots |

The project remains at the Phase 01 boundary. The separate creative analysis supplies acceptance checkpoints and asset requirements for a future approval.

## Final run outcomes and checkpoint use

All five final Playwright cases passed individually. Workflow verified registration through delivery and an admin settings edit. The visual cases verified Arabic responsive layout, ready-state assembly across forward and reverse scrolling, canvas identity and simulated restoration, and unavailable-WebGL fallback. The assembly timing probe captured five intervals averaging 186.52 ms under software rendering. This short run is insufficient for a comparative performance claim.

The delivery archive also includes `BiteFlow-Phase01-Checkpoint.bundle` at its root. To inspect the baseline in a separate folder after extraction, run `git clone -b phase-01-checkpoint BiteFlow-Phase01-Checkpoint.bundle BiteFlow-Baseline`. The bundle's `phase-01-checkpoint` points to the original baseline and its tag is retained. Any existing SQLite installation stays separate from both the source checkpoint and the archive.
