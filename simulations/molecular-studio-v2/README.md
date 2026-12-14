# Molecular Studio · Orbit

Orbit is a separate high-school chemistry studio. It opens on a live, rotatable water model. The three tabs lead to molecular shapes, construction and reaction investigations. Students can use the mouse, touch, keyboard, speech or hand gestures. No student account is required.

## Open the studio

Open [Molecular Studio](https://virtuallab.az/simulations/molecular-studio-v2/) in a current browser. The optional single-file build embeds the lessons, renderer, icons, typeface and hand detector. Chrome or Edge is recommended for English recognition. Browser policy can restrict local files or camera access.

With Node.js 22.12 or newer, run the following from the repository root.

```sh
cd simulations/molecular-studio-v2
npm start
```

Open [the local studio](http://127.0.0.1:4173/simulations/molecular-studio-v2/). No package installation is needed to serve the studio. The included server listens only on this computer. Ctrl+C stops it.

On a static site, serve the directory tree over HTTPS. The Orbit entry point is `simulations/molecular-studio-v2/index.html`. Serve JavaScript modules with the JavaScript MIME type and WebAssembly as `application/wasm`. The previous Molecular Studio entry point and redirects are unchanged.

## Three starting points

| Goal | Try this | Ask students |
| --- | --- | --- |
| Relate electron domains to shape | Open **Compare** on water. Reveal lone pairs in water and carbon dioxide, then turn both structures. | Each center has two bonded neighbors. Why is only one structure linear? |
| Connect structure to notation | In **Builder**, try acetonitrile. Start with two carbon atoms. Attach nitrogen with a triple bond. Select nitrogen, add a lone pair, then complete the first carbon with three hydrogens. | What makes one carbon tetrahedral and the other linear? |
| Follow matter through a reaction | In **Reactions**, balance water formation. Turn on atom IDs, pick an oxygen, then step through each view. | Where did the selected atom end up? Which connections changed? |

The **More** menu contains the periodic table, teacher view, camera backdrop, full screen, image export, and help. Teacher view includes discussion prompts, answer keys, projector mode and a printable student worksheet for the selected activity. On a hosted copy, its activity link opens the assigned task directly. Share a copy of the file and the activity name if using a downloaded HTML file.

## Coverage

- **Shapes** includes all 31 cases. Each has a model, a prompt, a kit with two to six electron domains, a Lewis sketch pad, predictions, measurements from two viewpoints, five checks, and revision. The bond workshop shows the origin of each distance. Turn the methyl group in ethane and compare it with ethene and ethyne. Any two gallery models can be compared side by side.
- **Builder** includes all seven blank challenges, a free build area with three editable examples, ionic charge balancing, and electron transfer. Drag a tray atom onto an existing atom or tap an element to grow from the selection. Drag a bond from the tray onto a second atom or use **Join**. Select **Inspect** to study the local geometry. The 118-element table distinguishes elements supported by each bench from reference entries.
- **Reactions** includes all 25 cases in five families. Inspect physical states, conditions and available net ionic equations. Assemble reactants by hand, practice the smallest whole-number coefficients, select an atom, change playback speed, or stop at each of the five views. Rewind to edit the initial particles.
- **Field notes** stores observations and activity results in this browser. Notes can be downloaded as text or printed to PDF. Export editable model JSON from Builder. Sketches and model snapshots can be saved as PNG files.

## Controls and privacy

On tablets and computers, Model tools keeps the actions on one row. In narrow panels, Save and Open refer to the model file, and Replace applies to the selected atom. Swipe through long atom lists or use the arrow buttons at either end.

Drag to rotate. Shift-drag to pan. Scroll or pinch to zoom. Arrow keys turn a focused model. Plus and minus zoom, R resets the view, F toggles immersion, and Escape closes the active tool. Use letter buttons, atom ID lists, and the bond controls for non-drag placement. Ctrl or Command plus Z undoes a build edit.

**Voice** accepts short English commands. Try “Show water”, “Show lone pairs”, “Zoom in”, “Fit”, “Start activity”, “Place a bond at A”, “Four domains”, “Bent”, “Toward oxygen”, “Record 109.5 degrees”, “Turn view”, “Open periodic table”, “Add carbon”, “Play reaction”, or “Stop listening”. Commands can also be typed. The speaker button reads the current prompt using the browser's voices.

**Hands** requests camera permission after the student chooses Enable camera. Move an open palm to aim. Curl three fingers and hold briefly to grab. Open to release. Spread two closed hands to zoom. Classroom framing supports smaller movements at a distance. Pinch, rear camera, preview, and zoom sensitivity are optional. The separate room backdrop can share the same stream.

Video frames are processed on-device using the bundled MediaPipe hand detector. The studio does not upload video, record audio, or send notes to a server. Browser speech recognition may use an online service. Recognition, read-aloud voices and device permissions depend on the browser. Camera and microphone controls stop when the page is hidden. On a shared computer, use separate browser profiles for separate student notebooks. Download work before clearing browser storage.

## How to interpret the models

In **Builder → Ionic → Transfer electrons**, add Na and Cl. Select both and watch the electron travel. At arrival, Na becomes Na⁺ and shrinks, while Cl becomes Cl⁻ and grows. Compare that with Mg and two Cl atoms. Each transfer makes the magnesium particle smaller. The intermediate Mg⁺ represents one step in the electron count. The size changes illustrate the trend and are not measured radii. Reduced motion shows the result immediately.

The guide shows selected representative measured angles, including 104.5° for water and about 107° for ammonia. Practice uses ideal VSEPR directions. In an ideal four-domain kit the angle is 109.5°. In the observation step, the 3D angle is invariant under camera rotation. The projected angle can change or become undefined when viewed end-on.

Bond arrows illustrate relative pulls. The sum for an ion describes the bond arrows only. Ionic solids are represented with formula-unit counts. The builder uses geometric construction rules with an 8° instructional tolerance. These models do not minimize molecular energy. The space-filling gallery uses approximate van der Waals radii. Each comparison panel fits its own model. Reaction trajectories track atom identities and charge. They do not simulate mechanisms, reaction rates or yields.

## Source, rebuild and checks

The code for this edition lives in `simulations/molecular-studio-v2/`. Its interface, interaction flow, renderer, comparison view, notebook, and controls use the shared catalog, model checks, reaction calculations and hand detection modules from `simulations/molecular-studio/b06-v2/`. Keep those shared dependencies available at that path when hosting the modular build. The older interface is independent of this edition.

From the Orbit directory, the chemistry and control-parser tests run without installing packages.

```sh
npm test
```

The optional development packages are used for building one HTML file and running browser tests.

```sh
npm install
npx playwright install chromium
npm run test:browser
npm run portable -- "./Molecular Studio.html"
```

Set `CHROMIUM_PATH` to use a system Chromium binary. The tests start a temporary loopback server by default. The browser suite exercises every activity, synthetic speech results, synthetic hand landmarks, a simulated camera with the actual detector, and automated accessibility checks. A physical camera, microphone and the school's speech service still need a local device check.

Source files include instructional text and measurement links. Additional references are available under **Help → Model limits & sources**. See the repository MIT license and the local DM Sans, Lucide, and MediaPipe license and notice files. The portable build embeds the notices.
