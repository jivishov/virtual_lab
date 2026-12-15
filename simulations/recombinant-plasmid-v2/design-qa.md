# Recombinant DNA · Step 5 · Vaccine

**final result: passed**

The two Compare observations unlock Vaccine. A student brings the ring into a bacterium, finds evidence of translation, compares two hosts and adds purified antigen to a model vial. Finish lab records completion. No actionable P0, P1 or P2 findings remain.

## Visual comparison

Open `review.html` in the extracted `recombinant-plasmid-v2-step-5-qa.zip` for the visual comparisons. Paths below refer to that bundle. Playwright served `index.html` at `http://terminal.local:4173/simulations/recombinant-plasmid-v2/` in an isolated Chromium 156.0.8078.79 session. Captures began with a saved Compare notebook, loaded fonts and reduced motion. The browser went offline after loading.

The four approved references and browser captures are in English with the dark theme. Each pair uses the listed dimensions for both PNGs and the CSS viewport at 1×. Each full comparison shows the source on the left and implementation on the right, equally scaled to 50%.

| State | Width × height | Revised mock | Browser capture | Full comparison |
| --- | --- | --- | --- | --- |
| Ring outside cell | 1586 × 992 | `evidence/mock-cell.png` | `evidence/final-cell.png` | `evidence/comparison-cell.jpg` |
| Before and after uptake | 1585 × 992 | `evidence/mock-uptake.png` | `evidence/final-uptake.png` | `evidence/comparison-uptake.jpg` |
| Translation evidence selected | 1585 × 992 | `evidence/mock-protein.png` | `evidence/final-protein.png` | `evidence/comparison-protein.jpg` |
| Antigen selected | 1585 × 992 | `evidence/mock-antigen.png` | `evidence/final-antigen.png` | `evidence/comparison-antigen.jpg` |

Native-scale crops in `evidence/` put the source above the implementation in `detail-navigation.jpg`, `detail-controls.jpg`, `detail-cell.jpg` and `detail-protein.jpg`. The source is on the left in `detail-uptake.jpg` and `detail-antigen.jpg`.

- The 71 px navigation bar, 36.6 px Inter title, 20 px instruction and bottom controls preserve the existing hierarchy. Larger labels identify the objects students can select.
- Cyan glass and stage lighting frame the blue and amber ring. The closed violet chromosome stays distinct from plasmid DNA. The cell surface is smoother than the mock. The working timeline adds a prompt and pauses on the completed protein for reduced motion.
- `evidence/final-hosts.png` gives the host change its own screen. The bacterium illustrates a model protein. Engineered yeast reads its own copy of the surface antigen gene. The classroom notes explain the symbolic 72-base-pair insert. `evidence/final-vial.png` identifies the antigen model and explains what a finished vaccine would also require.

## Findings and comparison history

| Priority | Earlier issue and impact | Change and verification |
| --- | --- | --- |
| P1 | Dragging from the ring edge displaced the ring. Rendering the chromosome repeatedly slowed interaction. | Kept the original grip and cached the lit coil. Compare `previous-drag.jpg` and `previous-landscape.png` with their `final-` counterparts in `evidence/`. See `controls.log`. |
| P1 | A language switch could lose playback state. An incomplete notebook could retain completion. | Restored the paused position and rechecked observations on edit and resume. See `interaction-tests.log` and `evidence/final-notebook.png`. |
| P2 | Captions crowded the cell in portrait. Short screens squeezed labels and controls. | Separated portrait snapshots and adjusted object and timeline bounds. Compare `evidence/previous-portrait.png` with `evidence/final-portrait.png`. See `layout-checks.log`. |
| P2 | Bright highlights obscured free DNA. The folding chain could look disconnected. | Added local contrast and a continuous strand. See `evidence/previous-uptake.png`, `evidence/final-uptake.png` and `evidence/folding.png`. |
| P2 | Short printed notebooks could leave the reflection on another page. | Grouped the reflection and tightened spacing. Compare `evidence/previous-print.pdf` and `evidence/sample-notebook.pdf`. Long English and Spanish responses also survived printing. |

## Verification

- Run `node --test tests/vaccine.test.cjs` from the activity directory with Playwright 1.62.1 and Chromium. Set `CHROMIUM_PATH` for a system browser. All six tests passed. Coverage includes keyboard, touch, missed drops, replay, evidence, wrong choices, reload, older saves, download and print. `storage.log` covers blocked storage writes.
- `keyboard.log` covers Compare through completion with Tab and Enter alone. In `standalone.log`, the previous build saved a notebook and the new HTML preserved its answers through completion and reload. The browser blocked direct `file://` navigation, so the test used the same offline route for both versions.
- `tested-sizes.json` and `additional-sizes.json` list 56 viewports. All 672 combinations of size, scene and language passed checks for bounds, overlap and control targeting. See `layout-checks.log` and `additional-checks.log`. `playback-checks.log` covers 606 timeline positions.
- Spanish tablet captures in `evidence/` include `tablet-portrait.png` at 834 × 1194 CSS pixels and `tablet-landscape.png` at 1194 × 834. Divide raster dimensions by two for CSS measurements. `laptop-1366.png` and `desktop-1920.png` show 1366 × 690 and 1920 × 1080 at 1×.
- `desktop-checks.json` and `tablet-checks.json` show zero console or page errors and zero external requests across WebGL 2 via SwiftShader and the Canvas fallback. The two `*-a11y.json` files report zero axe-core 4.14.1 violations across 24 states. Automated checks cover only part of accessibility.

**Remaining test gap** — Tablet input was emulated. The WebKit download returned HTTP 403, so physical iPad and Safari behavior remain unverified. Phone layouts were outside scope.
