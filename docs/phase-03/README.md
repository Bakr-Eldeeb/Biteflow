# BiteFlow V2 Phase 03 evidence

Start from the source directory with `scripts/start.sh`, then open the exact URL printed by the launcher. See the root README for Ubuntu WSL dependencies, port options and keeping an existing SQLite database.

## What shipped

- The landing page uses the approved Double Ember photography as its hero with responsive WebP sizing, editorial copy, a reversible pinned assembly chapter, a Pizza Lab entry and the kitchen-to-door stills.
- The classic assembly loads the named groups in the supplied `burger-layered.glb`. At each progress value it computes original local position plus absolute parent-local displacement. The camera fits the union of assembled and exploded bounds. The assembled endpoints match the supplied model positions. This is a separate classic burger study.
- The showcase uses the one-mesh burger scan for orbit and zoom. Pizza Lab presents three switchable supplied finished models and a separately rendered live build. Drag rotates the finished model and labeled controls also rotate and zoom using the keyboard. Model switches reuse the active viewport canvas. The render loop stops offscreen, at context loss and in background tabs. Context recovery uses browser events and posters.
- Burger Lab uses the supplied real-photo ingredient cutouts, stable item keys, an ingredient insertion transition and height-aware fit. The base Double Ember artwork keeps the recipe depicted in the handoff. Other burger artwork reuses the illustrations with a single-stack base. The Smokehouse illustration includes smoked beef.
- Pizza Lab uses the four mapped baked bases and deterministic placement of the approved cheese and smoked-beef sprites. It offers only the extras exposed by the live menu API. The finished sample tab does not change the quote or show arbitrary topping combinations.
- Burger and pizza selections send the existing product IDs, quantities and add-on IDs to the C++ preview and cart routes. The order button requires a result matching the current payload. The existing checkout, delivery, operations and Developer Studio flows remain part of the same application.
- All 24 menu photos map by product ID. The eight interim drink and dessert images stay in item-card use. The favicon is served from the supplied SVG. GLBs are local and carry their individual source and CC notices at `frontend/public/assets/3d/licenses/`. No model payloads were altered.

## Reference decisions

| Reference material | Applied treatment |
|---|---|
| 7.40.05 PM campaign hero and ingredient cuts | Large hero food silhouette, high-contrast typography, photographic warm lighting |
| 7.40.07 PM editorial assembly | Cream chapter and scroll-controlled ingredient separation and reassembly |
| 7.40.20 PM (1) grill sequence | Warm grill imagery and kitchen story without shipping the draft effects |
| 7.40.20 PM burger builder | Central build stage, receipt, ingredient strip and fitted changing stack |
| Newest pizza reference | Overhead pizza, touch-sized extras and direct add-to-cart progression |

Four original reference videos were available from the prior phase. The fifth original pizza clip was not included in the handoff or located among available files. The supplied `pizza-reference-contact.jpg` was used for its visual sequence and layout. The source clips and reference sheet are not served in the app.

## Verification and backlog

Playwright focused tests use the production Vite preview and a temporary live SQLite database. Browser captures are in `screenshots/` and the optional demonstration recording is in this directory. C++ test, API test, launcher, TypeScript, Vite and browser output files report the actual results. A Linux Chromium Headless Shell/SwiftShader workaround uses one fresh process for each scenario in this environment. Windows-to-WSL forwarding and graphics hardware performance were not exercised on the user's machine in this phase.

`npm audit --json` recorded one moderate and five high findings, including Vite, esbuild, React Router/DOM, turbo-stream and transitive tar. The audit trace identifies candidate upgrades for separate verification. The dependency lockfile was preserved and no blanket upgrade was applied. Keep the launcher loopback-only during local review and assess targeted updates before wider distribution.

Food stills and the practical 2D builds use separate assets from the GLB examples. The handoff's draft cooking and pizza preparation sequences were excluded. The campaign burger has no matching scan, the pizza scans are finished examples, and no physical grill, cheese, smoke or oven simulation was added. Final hardware GPU memory, production dependency remediation, the eight provisional menu thumbnails and further reference-fidelity review remain open.

### Final results

All seven focused browser scenarios passed in individual runs. This includes actual GLB motion in both scroll directions, retained canvases on model changes, forced loss and recovery, unavailable WebGL, maximum burger stack bounds, EGP 484 burger pricing, EGP 286 pizza pricing and a real pizza cart action. Mobile Pizza Lab was checked in LTR and Arabic RTL. The end-to-end role flow covered registration, menu, checkout, Undo, kitchen preparation, delivery, admin settings and Developer Studio.

TypeScript, Vite build, all six C++ suites, direct HTTP workflow tests and the launcher/proxy test passed. The 14.48-second live browser recording includes the landing, classic GLB scroll assembly, Burger Lab and Pizza Lab. The screenshot gallery is derived from the full-size browser captures included alongside it.
