# JSON REST API

Prefix is `/api`. Send a JSON object where a body is specified. Authenticated calls require `Authorization: Bearer TOKEN`. Responses are endpoint-specific JSON objects or arrays. Errors use `{"error":"message"}`. Prices are integer EGP piasters. Timestamps in order data are UTC.

| Method and path | Role | Body and response |
|---|---|---|
| GET health | Public | `{ok}` |
| GET menu | Public | `{categories,items}`. Items include available `options` with prices and limits. |
| POST food/preview | Public | `{food,quantity,addons:[{id,quantity}]}` → priced line, description, station and totals |
| POST auth/register | Public | `{name,email,password}` → `{token,user}`, 201 |
| POST auth/login | Public | `{email,password}` → `{token,user}` |
| POST auth/logout | Any | Invalidate current session, return `{ok}` |
| GET / PATCH profile | Any | Read profile and saved addresses. PATCH `{name}`. |
| POST addresses | Customer | `{address}` → `{ok}` |
| DELETE addresses/{id} | Customer | Delete owned address → `{ok}` |
| GET cart | Customer | `{lines,subtotal,canUndo}` |
| POST cart/items | Customer | Same body as food preview → cart |
| PATCH cart/items/{id} | Customer | `{quantity}` → cart |
| DELETE cart/items/{id} | Customer | Remove owned line → cart |
| POST cart/undo | Customer | Undo last successful command → cart |
| GET checkout/discounts | Customer | Eligible discounts for current cart |
| POST checkout/preview | Customer | `{code?}` → cart with `fee,savings,total` |
| GET orders | Any | Up to 100 orders scoped to actor, descending ID |
| POST orders | Customer | `{key,address,code?,method,fail?}` → order. Methods `cash/card/wallet`. Reusing the same key returns its existing order. |
| GET orders/{id} | Scoped | Order with items, payment, driver, state and history. Kitchen and unassigned driver do not receive the address. |
| POST orders/{id}/status | Scoped | `{action,collected?}` → updated order. `confirm/prepare/ready/cancel/claim/pickup/deliver`, as authorized. |
| POST orders/{id}/reorder | Customer | Append currently available eligible lines from an owned order → cart |
| GET / POST notifications | Customer | Read notifications or mark all as seen and return them |
| GET admin/stats | Admin | `total,active,completed,revenue,average,customers,trend,popular,payments` |
| GET admin/logs | Admin | `[{time,event}]` in write order. Time is Unix seconds. |
| GET / POST admin/categories | Admin | `{id?,name,arabic,kind}`; kind `burger/pizza/sandwich/side`. |
| GET / POST admin/menu | Admin | `{id?,category_id,name,arabic,description,price,active?,options?:[{id,maximum}]}` |
| GET / POST admin/addons | Admin | `{id?,name,arabic,kind,price,active?}` |
| GET / POST admin/discounts | Admin | `{code,kind,amount,minimum,active?}`; kind `percent/fixed`. |
| GET / POST admin/users | Admin | `{id?,name,email,role,active?,password}`. Password required for new accounts. |
| GET / POST admin/settings | Admin | `{fee}` |

Cart item and undo mutations accept an optional `Idempotency-Key` header up to 100 characters. Successful mutations retain the key per customer for 24 hours. A replay returns the current cart without applying the operation again. A different operation with the same retained key returns 409.

Admin POST endpoints return the refreshed resource list. Item quantity is 1–30. Addon quantity limits are per menu item. New passwords are 10–128 characters. Use up to 100 characters for a checkout key and 8–400 for an address. The API uses 400 for validation, 401 for invalid sessions, 403 for wrong role, 404 for missing or out-of-scope records, 409 for conflicts and simulated declines, 413 for excessive request bodies and 500 for unexpected failures.

Example preview for two Classic Flame burgers, each with two extra cheese portions and one beef portion.

```json
{"food":1,"quantity":2,"addons":[{"id":1,"quantity":2},{"id":2,"quantity":1}]}
```

The demo seed returns `unit: 23000` and `total: 46000`. Checkout adds the delivery fee and applies an eligible server-side discount.

## Final release additions

| Contract | Behavior |
|---|---|
| `GET /api/config` | Public boolean `demo` controls the visibility of local shortcuts |
| `POST /api/auth/demo` | Accepts a `demo` role only when demo mode is enabled. Returns 404 in production |
| `PATCH /api/cart/items/:id` | Optional integer `expectedQuantity`. A stale value produces 409 before mutation |
| `POST /api/checkout/preview` | Adds `quoteKey` for the current line snapshots, amounts and fee |
| `POST /api/orders` | Optional `quoteKey` protects consent. Stale quotes and conflicting reuse of a new order key produce 409. Successful identical retries return the original order |
| `GET /api/admin/logs` | Existing `time` and `event` plus monotonic process-local `id` and `request`. Request zero denotes startup. The response holds the latest 1,000 events |

Existing clients can omit the optional preconditions. Previously stored orders without a receipt signature retain their original retry behavior.
