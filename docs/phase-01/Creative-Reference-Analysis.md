# BiteFlow V2 creative references and asset requirements

These four videos are Phase 02 acceptance references. Phase 01 did not commission, generate, replace or implement visual assets. The time ranges below are approximate elapsed seconds within each export.

## Evidence and reading method

All 1,882 decoded frames were processed in order and compared with their immediately preceding frame at 96 × 170 luminance. Frame timestamps and the strongest separated changes are recorded in `reference-frame-scan.txt`. Visual review paired the one-second contact sheets with these change points to group transitions and stable poses. The portrait capture includes the laptop bezel, social text, watermarks and creator end cards. Image changes can combine scene animation, physical phone movement and editing. An edited playback demonstrates appearance and shot order. It cannot prove scroll distances, easing curves, geometry topology, source code, live product composition or input mechanics.

## 7.40.05 PM · Dramatic product campaign and editorial breadth

572 frames. Approx. 19.2 s container duration.

| Time | Visible sequence | BiteFlow target and feasibility |
|---|---|---|
| 0–1 | A glazed, oversized double-stack fills the right of a very dark stage. Bold compact headline sits left. Pink/red rim, black levels, checker surface and a low-angle near-frontal camera give the patty stack height. | Match object scale and headline separation with original branding. Authored hero model or licensed scans with a controlled perspective camera, contact shadow and warm key/rim. A photograph alone is adequate for a fallback pose. |
| 1–3 | Ingredients scatter into diagonals and settle into a tall ordered exploded stack. Condensed text and ingredient callouts change while the stack remains the anchor. | Split components at real contact surfaces, define assembled transforms and positive separation distances. A deterministic timeline can scrub from the assembled shape through scatter to ordered inspection. Stock low-poly meshes cannot pass the silhouette and surface benchmark. |
| 3–6 | The assembled burger returns, fries and a drink enter, then the food sits in a boxed combo. A direct overhead packaging shot follows. | Use a second authored camera and a pivoted tray with fries, cup and box models. Bake shadows and material detail, test model alignment in low-angle and overhead shots. User controls remain stable when the presentation camera changes. |
| 6–9 | Product lineup changes to a large burger feature and grill chapter. Dark surfaces and a restrained accent unify the page. | Original dish-specific photography or renders with matched grading. Crop for desktop and mobile. Keep titles and menu data in accessible HTML. |
| 9–15 | Fire/sear and ingredient macro imagery shift into the cut/detail gallery, brand story and reserve screen. Luma scan flags major edits around 10.93, 11.83 and 14.10 s. | Use original grill footage, trimmed isolated ingredient macro crops, a cutaway still and original packaging/detail panels. Offline footage is more practical than a real-time fire simulation on low-end hardware. The reserve screen supplies a visual rhythm reference, while BiteFlow retains its ordering flow. |
| 15–19 | Social end card covers the captured page. | Exclude from site acceptance. |

## 7.40.07 PM · Scroll assembly and camera continuity

336 frames. Approx. 11.4 s container duration.

| Time | Visible sequence | BiteFlow target and feasibility |
|---|---|---|
| 0–1.45 | Cream editorial frame. Large black display serif at left. Angled bun at right separates into halves with crisp contact shading and room for a small annotation. | Preserve hierarchy, negative space, rough object occupancy and camera anchor. Keep BiteFlow typography and authored copy. Provide two independent bun meshes with modeled inside crumb. |
| 1.45–2.4 | Stage changes to charred brown and the patty lands above the base. Burnt highlights, reddish flecks and a closer perspective distinguish the grill chapter. | Stable camera target plus a timed camera interpolation and color grade tied to scroll. Patty scan or authored mesh with irregular silhouette, char, fat and sear roughness. |
| 2.4–3.5 | Yellow chapter adds a cheese sheet that visibly drapes over the patty. Red chapter adds vegetables and secondary details. | Author a suspended and draped cheddar pose with a shape key or a baked clip. Add tomato, lettuce, pickles and photographed detail marks as ordered layers. Preserve a visible gap before contact. |
| 3.5–5.9 | Garnishes move around the stack, the sesame crown settles, and the full burger becomes the hero. The object tracks across alternating solid editorial fields. | Keyframe absolute transforms for reversible scrub. Keep the camera from clipping the crown in the exploded pose. Set composition against cut checkpoints in both scroll directions. |
| 5.9–7.3 | A dark plate appears underneath the complete stack in a pale finale. The stack floats, then lands with a contact shadow. | Original plate mesh, receiver plane and animated shadow opacity. Prefer a single scroll-controlled timeline that reconciles ingredient transforms, camera and typography. |
| 7.3–11 | Creator end card overlays the settled shot. | Exclude. |

## 7.40.20 PM (1) · Cinematic grill hero

403 frames. Approx. 13.5 s container duration. This is the file whose uploaded name ends in `PM (1)(1).mp4`.

| Time | Visible sequence | BiteFlow target and feasibility |
|---|---|---|
| 0–2.4 | Copy and warm CTA stay left across a dark hero. Ribbed grill recedes into perspective. A patty hangs above it and drops. Menu strip remains below the stage. | Lock headline, CTA and horizontal menu geometry while framing food at roughly the right half of the hero. Use an original grill environment, patty drop clip and light/ember plate. |
| 2.4–4.2 | Orange flame rises under the grill and cheese changes from suspended corners to a glossy cap. Highlights pick out char and fat. | Composite pre-rendered flame/ember planes or a baked clip. Match light changes via parameterized warm bounce and falloff. A morph clip is feasible for cheese deformation. |
| 4.2–6.9 | Sauce stretches toward the patty, bun comes below, lettuce and tomato travel through the frame, then crown aligns above the stack. | Baked sauce ribbon/viscous clip with mask and contact frame; use meshes for controllable ingredients. Separate particles from the ingredient transforms so reduced motion can show the settled product. |
| 6.9–9.5 | A partial wrap or splash expands around the plated stack, then clears to a clean burger end pose with outward motion and a CTA. | Use a short authored composited transition. Preserve quiet space near the CTA and provide a readable static last pose. |
| 9.5–13.5 | Social end card. | Exclude. |

## 7.40.20 PM · Interactive Burger Builder

571 frames. Approx. 19.2 s container duration. This is the file whose uploaded name ends in `PM(1).mp4`.

| Time | Visible sequence | BiteFlow target and feasibility |
|---|---|---|
| 0–2 | Embedded desktop screen uses a dark stage. Left intro and instructions, central frontal ingredient stack, pinned right light order summary, horizontal ingredient picker along the bottom. Bun and patty appear as discrete components. | Match visual weight and working-area proportions with original BiteFlow tokens. Use responsive HTML/CSS with focusable controls and a central 3D stage. Treat the surrounding yellow social frame as capture decoration. |
| 2–6 | Lettuce, tomato and cheese join the stack. The right panel changes while the top bun temporarily lifts to show insertion. | Keep a canonical ingredient list and generate transitions from its previous and current orders. Pause insertion until backend-valid configuration is resolved or show provisional state with a clear error/revert path. |
| 6–10 | Tall stacked burger persists as the summary and item selection change. The body stays front-facing enough to identify each layer. Small side items appear near the product. | Use authored contact points and predictable layer heights. Ease vertical travel with a stable camera target, scale or dolly for tall combinations, and return focus to the activated control. |
| 10–12 | A confirmation panel briefly overlays the stage, then the stage is visible again. The footage does not identify persistence or payment behavior. | Keep an accessible dialog and real action acknowledgement tied to the existing flow. Reject stale pricing results and distinguish assembling from confirmed order actions. |
| 12–15.2 | Builder returns to fewer layers, then shows another addition sequence. | Implement remove, quantity change and repeated additions as reversible transitions tied to existing backend capabilities. Verify click/tap and keyboard paths. |
| 15.2–19 | Zoom/cut into end card. | Exclude capture edits from interaction behavior. |

## Phase 02 asset checklist

| Deliverable | Acceptance detail |
|---|---|
| Hero meal model | Original or licensed source and license receipt, separate named crown and heel, patty, cheese, lettuce, tomato, sauce and pickles, sane shared scale, aligned pivots, contact transforms, visible crumb and sesame. |
| Physically based textures | Color, roughness, normal and optional AO maps. Distinguish brioche gloss, irregular dry char, moist tomato, cheese surface and translucent edges. Provide desktop and lighter mobile variants. |
| Animation clips | Authored hero main reveal, scatter, ordered explode, landing, cheese melt, sauce stretch and builder insert/remove. Include static assembled transforms and poster matching the equivalent camera. All scroll-contingent beats must scrub in reverse. |
| Environment and props | Grill, flame/ember elements, plate, tray, checker surface, takeaway packaging, drink, fries and original BiteFlow marks. Require contact shadows and coherent warm highlights. Use offline compositing for complex VFX where real-time cost is excessive. |
| Editorial imagery | Dish-specific closeups, macro ingredient photos, cutaway, combo hero, stage posters and matching mobile crops. Keep only sources with documented usage rights. |
| Layout and type spec | Desktop and mobile checkpoints at consistent viewport widths, original BiteFlow wording, brand colors and licensed fonts. Builder layout includes order summary and ingredient list with accessible labels, keyboard operation and Arabic direction. |

For acceptance, compare matched start, transition and finish frames side by side for framing, silhouettes, material response, text hierarchy and motion beats. Set asset and frame-time budgets after a hardware profile. The headless software renderer used in Phase 01 is suitable for functional checks and gives limited performance evidence.
