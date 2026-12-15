# Molecular Studio · Lewis Pad

**final result: passed**

The approved third concept is now the second studio tab, immediately after Atoms. Students can edit a Lewis structure while keeping a matching 3D model on screen. This review covers the student pad, teacher links, chemistry feedback and integration with the other four tabs.

## Visual comparison

The paths below refer to the accompanying Lewis Pad QA bundle. The source is the selected mockup. The implementation is a Chromium 156 capture of `#lewis/ch3cn` with a clean browser profile. Both views show acetonitrile at rest with six atoms, 16 valence electrons, a C≡N triple bond, one nitrogen lone pair, one solid wedge, one hashed wedge and no open dialogs. Fonts were ready before capture. The browser used reduced motion for repeatable camera positioning.

| Evidence | File | Size and scale |
| --- | --- | --- |
| Approved source | `evidence/approved-mock.png` | 1586 × 992 image pixels |
| Implementation | `evidence/final-1586.png` | 1586 × 992 CSS pixels at 1×, 1586 × 992 image pixels |
| Full view | `evidence/compare-final.jpg` | Both frames reduced equally for side-by-side viewing |
| Chemical notation | `evidence/structure-compare.png` | Equal crops from the original frames, source on the left |
| Model | `evidence/preview-compare.png` | Aligned 514 × 475 crops at native density, source on the left |
| Controls | `evidence/tools-compare.png` | Native 1130 × 146 crops, source above the application |
| Tablet at high density | `evidence/retina-tablet.png` | 1194 × 834 CSS pixels at 2×, 2388 × 1668 image pixels |

The primary comparison uses one source pixel per CSS pixel. Physical measurements on the high-density capture use half of each raster dimension. A separate 834 × 1194 portrait view and an 800 × 600 compact view exercise different layouts.

The drawing remains the largest surface. At 1586 × 992 the editable paper measures 982 × 575 CSS pixels. The 476 × 436 preview sits to its right. The 1073 × 115 tool strip forms one row under the direction legend. The shared studio header retains the five tabs, voice, hand tracking and notes. The counter and history sit alongside the exercise name, leaving room for those navigation controls. On portrait tablets the preview sits beside the legend, below the full-width drawing.

The bundled DM Sans face renders a 42.5 px title, 18.7 px instructions and 14.9 px tool labels at the reference width. Dark navy lettering, a pale dotted background, a violet solid wedge and the blue nitrogen site preserve the hierarchy. The enlarged element symbols have full names beneath them where space allows. No placement tool is active on entry, so a first tap can change the direction of a single bond. The symbols, bond strokes and electron dots are drawn from the chemical graph. Shading, shadows and perspective come from the studio renderer.

## Comparison history

`evidence/iterations.jpg` places the earlier view on the left and the rechecked view on the right. Each row uses the same exercise, viewport and drawing state. No P0 or P1 issues were found.

| Severity and location | Earlier observation and effect | Change and verification |
| --- | --- | --- |
| P2 · 3D model | In `initial.png` the rear hydrogen nearly hid behind carbon. In ammonia two hydrogen projections also overlapped. That obscured depth. | The camera now favors separation and respects wedge direction. Rechecked `final-1586.png` and all twelve reference views. The projected center distances exceed 1.12 times the sum of the two apparent radii. The expected spatial angles are unchanged. |
| P2 · Drawing toolbar | In `first-1024.png` the two wedge labels ran together. The two tools were hard to distinguish. | Tablet controls use Wedge and Dash with their distinct glyphs and full accessible names. The wide toolbar allocates separate widths. Rechecked `final-tablet.png`, the long labels and projector mode. |
| P2 · Compact tablet | In `pcl3-800.png` the minimum workspace height pushed the bottom of the toolbar below the viewport. The title also had too little line height. | The layout now respects the available height and allows the full title line. `final-pcl3-starter.png` shows the entire 800 × 600 workspace. The full size sweep found no overflow. |
| P2 · Element tools | Duplicate symbol labels made the visible and accessible names disagree. | Element buttons now use the actual element name and symbol. Rechecked the rendered tool strip and the automated accessibility audit. |
| P2 · Assignment link | Returning to a practice link could reuse the worked example and show the answer immediately. | Practice and ordinary drawings now have separate browser storage and history. The browser test opens a sample, edits the assignment, changes tabs, reloads and verifies both drafts. |
| P3 · Feedback | Giving the explanation before the optional shape questions could reveal an answer. | The results show electron accounting first and explain shape after the final prediction. Missing lone pairs and incorrect formal charges identify the atom to revisit. |

## Verification

- All 23 unit checks passed. Every original Lewis exercise and the four introductory cases were completed through the interface. The test tried a wrong and a correct answer for each of the 64 geometry questions.
- A 48-size sweep from compact tablets to 2560 × 1440 desktops checked the regular and projector layouts, long names, the atom inspector, charge controls, and toolbar text. The repeated sweep found no clipped, overlapping or wrapped controls. The repository also includes a 17-size regression test in `tests/layout.cjs`.
- Mouse, touch, keyboard, element placement, bond dragging, lone pairs, wedge changes, charge editing, history, saved drafts, and linked model selection passed. The earlier shape, builder, reaction and atomic activities passed their regression suite. The transfer test checked ion sizes at electron arrival.
- Axe found no violations for its WCAG 2.0 and 2.1 A and AA checks across 30 screens and dialogs. The student flow completed without uncaught page errors. Keyboard focus is local to the active symbol or tool.
- The original chemistry checks still run from shared modules. 3D shape is an idealized prediction, and the seven Lewis checks evaluate structure and electron accounting independently of drawing direction.
- The standalone HTML completed the editing tests with the browser offline. A second test supplied just the HTML to a disconnected browser fixture and recorded no auxiliary requests. The managed browser blocks direct local file navigation. The PNG export includes the diagram and the current camera direction. The SVG export contains only the drawing. Sample worksheets for CH₃CN, PCl₃ and PH₄⁺ each printed on one A4 page.
- Voice tests used synthetic recognition results. Hand tests used generated landmarks and a simulated video stream with the real local detector. Physical classroom microphones and cameras depend on browser support and local permission.

## Repeat the checks

From `simulations/molecular-studio-v2/` with the development dependencies installed, run `npm test` and `npm run test:browser`. Run `npm start` to compare the default exercise with the approved image. Use a fresh profile for the starting state. The README covers the standalone build and teacher links.
