# Architecture

React Router owns the customer and BiteFlow OS routes. The browser sends same-origin JSON through Nginx in production or the Vite proxy in development to Crow. The C++ `Application` dispatches requests, enforces actor permissions and composes domain objects. `Database` wraps SQLite statements and transactions. Normal writes bind values, and table names come from explicit server branches.

## UML and database

- [Application class relationships](diagrams/system.mmd) and [complete C++ class model](diagrams/classes-complete.mmd)
- [Entity relationships](diagrams/erd.mmd) and [SQL schema](../database/schema.sql)
- [Checkout](diagrams/checkout.mmd), [Cart undo](diagrams/cart.mmd) and [Delivery](diagrams/delivery.mmd) sequence diagrams

`cart_items` are children of a user's cart. `cart_item_addons` joins the composite cart line key to an addon. Checkout copies the name, composed description, unit price, quantity and addon names and unit prices into separate historical tables. Invalidated cart lines remain removable and quote validation catches them before checkout. Order history records state, actor and UTC timestamp. Notifications and staff projections are keyed to orders and written in the same transaction as status changes.

## Pattern decisions

| Pattern and lesson | Actual participants and call path | Design before and after |
|---|---|---|
| [Factory Method](diagrams/factory.mmd), L6 | `FoodCreator::prepare` validates `MenuData` and invokes virtual `createFood`. `BurgerCreator`, `PizzaCreator`, `SandwichCreator` and `SideCreator` return corresponding products through `FoodItem`. | Shared validation replaces menu-specific construction branches. Each creator controls its product class, while changing menu records uses SQLite. |
| [Decorator](diagrams/decorator.mmd), L4–5 | `FoodDecorator` is a `FoodItem` and uniquely owns a `FoodItem`. `ExtraCheese`, `ExtraBeef`, `SmokedBeef`, `SpecialSauce` and `MenuAddon` extend that wrapper. `Application::price` checks compatibility and creates a wrapper per portion. | Composition avoids the class explosion illustrated by Starbuzz. Cost and description delegate to the wrapped chain. |
| [Strategy](diagrams/strategy.mmd), L2 | `Checkout` owns `PaymentStrategy` and `DiscountStrategy` implementations. Each request selects one of three policies from each family. | Runtime delegation localizes policy changes. The API selects strategies and validates their inputs. |
| [Observer](diagrams/observer.mmd), L3 | `Order` implements `Subject` and retains weak references to four `Observer` objects owned by `Application`. Callback implementations write notifications, kitchen projection, delivery projection and administrative activity. | The subject can fan out without knowing role-specific writes. Browser polling only fetches already committed data. |
| [Command](diagrams/command.mmd), L9 and opening L10 | `CartController` creates concrete commands and invokes `CartCommandInvoker`. The commands call the `ShoppingCart` receiver. The invoker keeps successful commands and compensates in-memory state if a save fails. | Removal and quantity changes can restore previous state without reconstructing it in React. The controller owns its cart and history. |
| [Singleton](diagrams/singleton.mmd), L7–8 | `ActivityLogger::getInstance` holds one function-local static instance and disallows copying. A mutex protects a bounded log. | Auth, order and all pattern paths share one synchronized trace per server process. |

## Lifecycle and transaction rules

| From | Action and role | Result |
|---|---|---|
| Pending | Confirm, kitchen | Confirmed |
| Pending | Cancel, owner or kitchen | Cancelled, pending payment voided or simulated payment reversed |
| Confirmed | Start, kitchen | Preparing |
| Preparing | Ready, kitchen | Ready and published to delivery queue |
| Ready | Claim, driver | Ready with unique assignment |
| Ready with assignment | Pickup, assigned driver | Out for Delivery |
| Out for Delivery | Deliver, assigned driver | Delivered. Cash requires explicit collection. |

Checkout acquires the application mutex and a SQLite immediate transaction. It checks its deduplication key before repricing. Observer callbacks run after order and history changes are written inside the same transaction. All durable writes become visible together on commit. Failure rolls the transaction back. ActivityLogger is process memory and records method execution. Durable administrative status audit is in `order_activity`.

The API stores SHA-256 digests of random bearer tokens and uses salted OpenSSL PBKDF2-HMAC-SHA256 for credentials. Sessions expire after one day. The frontend keeps the bearer in sessionStorage. Cookies and cross-origin access are absent by default; the loopback service and Vite proxy use same-origin access. Each protected call reads the actor's current role and account state from SQLite.

## Release behavior

The landing timeline and both Labs render the supplied photographic ingredients in the browser. Opening an optional inspection view loads Three.js and a licensed GLB on demand. The frontend requests a server quote before enabling purchase. Checkout can send the quote fingerprint. Crow compares it with a fresh quote inside the order transaction. A one-to-one checkout receipt binds a successful retry key to the accepted request signature. An optional expected quantity detects stale cart writes across tabs. Developer Studio groups bounded logger events by process-local request number and preserves their actual sequence.
