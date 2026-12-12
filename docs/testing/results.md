# Verification and known limitations

The commands below ran on Linux in the build environment. The WSL instructions use the same CMake, GCC, OpenSSL and Vite entry points.

| Check | Executed command | Outcome |
|---|---|---|
| C++ build and pattern tests | `scripts/build.sh` with CMake 3.31.6 | Passed. CTest ran the executable covering all six patterns. |
| HTTP and SQLite integration | `python3 scripts/api-test.py` | Passed. Real SQLite database, 24 menu items, duplicate and incompatible selections, cart Undo and retry keys, payment decline, checkout idempotency, immutable order snapshots, role permissions, competing delivery claims and restart persistence. |
| TypeScript and frontend build | `npm --prefix frontend run typecheck` and `npm --prefix frontend run build` | Passed. Vite emits a size warning for the lazy Three.js runtime. |
| Browser workflow | `npm test -- --grep 'register, customize'` from frontend | Passed. Customer registration through delivered order, Undo, payment decline, kitchen and delivery actions, polling, notifications, database-derived dashboard and live C++ traces. |
| Responsive and accessibility smoke check | `npm test -- --grep 'responsive landing'` from frontend | Passed. Landing at 360, 390, 768, 1024 and 1440 CSS pixels. Arabic direction and axe WCAG A/AA rules on the reduced-motion mobile landing. |
| WebGL assembly | `npm test -- --grep 'WebGL assembly'` from frontend | Passed. Chromium SwiftShader displayed both geometry states and responded to forward and reverse scrolling. |

The initial system Chromium wrapper had no executable. Stock multiprocess headless launches were unstable in this environment. The final browser cases ran separately with Playwright 1.56.1 Chromium Headless Shell and `BITEFLOW_BROWSER_SINGLE=1`. Run normal `npm test` on WSL when a standard Chromium session is available. The separate run logs are in this directory. Captures of the running app are in [screenshots](../screenshots/).

## Scope and limits

- This build is a loopback course demo. It uses simulated digital payments and records cash collection as an operational action. Production deployment, security auditing and load testing are outside the verified scope.
- Live screens use polling. Order data, cart contents and sessions persist on restart. Undo history and the last 1,000 C++ trace entries are in process memory.
- The classic burger and secondary models use procedural geometry. The secondary models are simplified category representations. Generated food photographs provide the fallback and category artwork.
- The software renderer averaged about 483 ms per sampled animation interval over four samples in this environment. That confirms the sequence was exercised, and it gives no reliable estimate of performance on a hardware GPU. Hardware browsers and Windows WSL were not directly tested here.
- English and Arabic cover primary navigation, controls and statuses. Developer Studio academic explanations, demo history item descriptions and some administrator data values remain in English.
- The customer and staff order lists return the latest 100 scoped records. The local demo does not attempt large-volume administration.
