# BiteFlow development conventions

- Keep pricing, discounts, permissions and lifecycle validation in C++.
- Use integer piasters and prepared SQLite statements. Preserve immutable order snapshots.
- Keep C++ pattern participants active through the API and update diagrams when relationships change.
- Pair each persisted order transition with observer-derived changes in the same SQLite transaction.
- Treat demonstration payment methods and accounts as local fixtures.
- Run scripts/build.sh, scripts/api-test.py and frontend Playwright tests before packaging.
