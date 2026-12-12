# Software requirements specification

BiteFlow serves a single restaurant that needs reliable custom meal pricing and a visible handoff from customer to kitchen to driver. The system addresses mismatched ingredient selections, ambiguous order ownership, and an ordering history scattered across staff channels.

| Actor | Use case and acceptance criterion |
|---|---|
| Guest | Browse six starter categories, search the menu, preview configured meals, register or sign in. |
| Customer | Select compatible addons and inspect the C++ quote. Add, change, remove and undo an owned cart line. |
| Customer | Choose an eligible discount, address and payment strategy. The server calculates totals, preserves the cart on failure, and deduplicates checkout by customer and request key. |
| Customer | See own orders, history and notifications. Cancel a pending order, reorder currently compatible items and manage name and saved addresses. |
| Kitchen | See new orders and customized line descriptions. Confirm or reject pending orders, start preparation and mark ready. Inspect durations derived from recorded status times. |
| Driver | See ready orders and claim only an unassigned order. View address after assignment. Confirm pickup, delivery and cash collection when applicable. |
| Admin | Manage catalog, compatibility, discounts, users and fee. Consult orders, settled revenue, averages, trending meals, payment counts and Developer Studio. |

## Quality requirements

- Keep server authority for money, order access and workflow transitions. Store prices as EGP piasters and copy them into the order snapshot.
- Persist orders, sessions, carts, projections and status history in SQLite. Use transactions for multi-record writes and a unique order assignment for delivery.
- Isolate the six formal patterns in genuine C++ participants. Each pattern must be visible through normal platform actions and explainable against the course examples.
- Provide English and Arabic controls, document direction, semantic form labels, keyboard navigation and reduced-motion image fallbacks.
- Provide a reversible Double Ember assembly using eleven independently positioned photographic layers. Open genuine 3D inspection on demand in the Labs. Keep ordering usable with reduced motion and without WebGL.
- Build locally with C++17 and React/TypeScript. Document demo settings, reproducible tests and licensing.

Final acceptance evidence maps the customer, kitchen, delivery, admin and six-pattern requirements to executable tests in [the release record](release/RELEASE.md).
