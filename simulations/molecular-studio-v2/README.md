# Molecular Studio · Orbit

Orbit is a separate high-school chemistry studio. It opens on a rotatable carbon-12 atom. The five tabs are Atoms, Lewis Pad, Shapes, Builder, and Reactions. Students can use the mouse, touch, keyboard, speech or hand gestures. No student account is required.

## Open the studio

Open [Molecular Studio](https://virtuallab.az/simulations/molecular-studio-v2/) in a current browser. The optional single-file build embeds the lessons, renderer, icons, typeface, orbital calculations, detector hall, hand detector and person segmentation model. Chrome or Edge is recommended for English recognition. Browser policy can restrict local files or camera access.

With Node.js 22.12 or newer, run the following from the repository root.

```sh
cd simulations/molecular-studio-v2
npm start
```

Open [the local studio](http://127.0.0.1:4173/simulations/molecular-studio-v2/). No package installation is needed to serve the studio. The included server listens only on this computer. Ctrl+C stops it.

On a static site, serve the directory tree over HTTPS. The Orbit entry point is `simulations/molecular-studio-v2/index.html`. Serve JavaScript modules with the JavaScript MIME type and WebAssembly as `application/wasm`. The previous Molecular Studio entry point and redirects are unchanged.

After changing studio modules or styles, run `npm run refresh-assets` in this directory and commit the updated `index.html`. It gives each changed file a new URL so a returning browser loads the matching controls and lessons. `npm test` checks these URLs before running the chemistry tests.

## Five starting points

| Goal | Try this | Ask students |
| --- | --- | --- |
| Identify isotopes and ions | In **Atoms**, add two neutrons to carbon-12, then remove one electron. | Which action affects mass number? Which affects charge? What makes both atoms carbon? |
| Connect a drawing to a 3D model | In **Lewis Pad**, tap a single bond in acetonitrile to change its direction. Rotate the preview, then try the drawing yourself. | Which hydrogen points out of the page? Does a wedge change the valence electron count? |
| Relate electron domains to shape | Open **Compare** on water. Reveal lone pairs in water and carbon dioxide, then turn both structures. | Each center has two bonded neighbors. Why is only one structure linear? |
| Connect structure to notation | In **Builder**, try acetonitrile. Start with two carbon atoms. Attach nitrogen with a triple bond. Select nitrogen, add a lone pair, then complete the first carbon with three hydrogens. | What makes one carbon tetrahedral and the other linear? |
| Follow matter through a reaction | In **Reactions**, balance water formation. Turn on atom IDs, pick an oxygen, then step through each view. | Where did the selected atom end up? Which connections changed? |

The **More** menu contains the periodic table, teacher view, camera backdrop, full screen, image export, and help. Teacher view includes discussion prompts, answer keys, projector mode and a printable student worksheet for the selected activity. On a hosted copy, its activity link opens the assigned task directly. Share a copy of the file and the activity name if using a downloaded HTML file.

## Lewis Pad

**Lewis Pad** is the second link in the studio header, between **Atoms** and **Shapes**. You can copy its address or open it in a separate tab. In a guided Shapes activity, **Sketch** opens the freehand canvas. When the molecule has a matching exercise, the adjacent **Lewis Pad** link opens that molecule directly.

[Open the worked example](https://virtuallab.az/simulations/molecular-studio-v2/#lewis/ch3cn) to explore acetonitrile, or [start the exercise](https://virtuallab.az/simulations/molecular-studio-v2/#lewis/ch3cn/practice) with its six atoms placed. A practice link opens a separate draft. Each exercise remembers this browser’s work. Select the molecule name to switch exercises.

1. Choose a bond and tap two atoms, or drag between them. Tap an existing bond with a bond tool to replace it. Tap the active tool again or press Escape to put it away.
2. Choose **Lone pair** and tap an atom to add two electrons. With tools put away, select an atom to see its shell count, adjust lone pairs and set its formal charge. For PH₄⁺, use **Ion charge** for the brackets and overall charge.
3. With no tool active, tap a single bond to cycle through a line, a solid wedge and a hashed wedge. A solid wedge points toward you and a hashed wedge points away. Both share exactly one pair. Point at any bond to find both atoms in the model. Rotate, reset or expand the preview.
4. Use **Check drawing** for feedback on atom counts, connectivity, bond orders, valence electrons, lone pairs, shell counts and charges. After a correct structure, **Explore shape** offers optional predictions. Checking a supplied example leaves the completion mark for the student's own work.
5. The blank page starts an empty drawing. Choose an element and tap the paper, or drag an element onto an atom to attach it. The lightbulb offers hints, unconnected atoms and a worked example. Undo can restore a drawing after a reset. Use **More** to save the 2D diagram as an SVG or both views as one PNG.

The preview follows the actual drawing. It uses ideal electron directions for connected groups with up to four regions per center. Adding lone pairs to a central atom can change the predicted shape. Incomplete sketches, rings and overfilled centers are drafts. The seven checks grade the Lewis structure independently of the viewing angle and wedge placement. The shape questions distinguish ideal and measured angles.

### Turn a Lewis drawing

Choose **Rotate drawing** or put away the active tool and drag the empty paper. The pad shows a flat projection of the structure from the same direction as the 3D preview. Drag either picture or use the arrow keys. Unconnected pieces, rings and centers with more than four regions can turn in the plane of the page. The studio does not predict a spatial arrangement for those drawings.

Try the acetonitrile example. Tap a solid C–H wedge to follow it, then predict what will happen with each control.

* **Roll 30°** turns the page clockwise. The bond still points toward you. You can also hold Shift while dragging in Rotate view.
* **Turn over** turns the molecule halfway around a vertical axis. The same C–H bond now points away. It still represents one shared pair. A double or triple bond keeps all its lines.
* **Edit this view** keeps the current positions, wedges and dashes. The drawing tools return, and the angle saves with the draft. Undo steps back through later edits and then the turn. With the paper focused, press Enter to keep the angle. You can also say “Edit this view” or “Continue drawing”.
* **Reset** returns to the starting model view. **Cancel** or Escape leaves the draft and history untouched. Say “Cancel rotation” for the same result. Saving an SVG or PNG captures the current view.

Only single bonds use direction marks. For readability, a single bond within about 15° of the page is drawn as a line. Symbols stay upright and lone pairs stay beside their atoms. A projected angle can differ from the spatial angle. When looking down a bond hides one atom behind another, turn slightly to see both.

## Coverage

- **Atoms** offers 13 example atoms, ions and orbitals, plus access to all 118 elements through **Periodic table → Build atom**. Use the tray or drag a particle onto the model. Select a shell to edit it, or use automatic filling. Open an electron configuration entry to inspect its orbital. Choose a level, subshell and orientation to pair electrons or preview an empty orbital. Switch between a probability surface, density dots, a cross section and the density of the entire atom. Teacher links and field notes preserve the exact particle counts, occupations and display settings.
- **Lewis Pad** covers CH₃CN, SiF₄, PCl₃, SCl₂, CS₂, OCS, H₂CS and PH₄⁺, plus introductory exercises for H₂O, NH₃, CH₄ and CO₂.
- **Shapes** includes all 31 cases. Each has a model, a prompt, a kit with two to six electron domains, a Lewis sketch pad, predictions, measurements from two viewpoints, five checks, and revision. The bond workshop shows the origin of each distance. Turn the methyl group in ethane and compare it with ethene and ethyne. Any two gallery models can be compared side by side.
- **Builder** includes all seven blank challenges, a free build area with three editable examples, ionic charge balancing, and electron transfer. Drag a tray atom onto an existing atom or tap an element to grow from the selection. Drag a bond from the tray onto a second atom or use **Join**. Select **Inspect** to study the local geometry. The 118-element table distinguishes elements supported by each bench from reference entries.
- **Reactions** includes all 25 cases in five families. Inspect physical states, conditions and available net ionic equations. Assemble reactants by hand, practice the smallest whole-number coefficients, select an atom, change playback speed, or stop at each of the five views. Rewind to edit the initial particles.
- **Field notes** stores observations and activity results in this browser. Notes can be downloaded as text or printed to PDF. Export editable model JSON from Builder. Sketches and model snapshots can be saved as PNG files.

## Controls and privacy

On tablets and computers, Model tools keeps the actions on one row. In narrow panels, Save and Open refer to the model file, and Replace applies to the selected atom. Swipe through long atom lists or use the arrow buttons at either end.

**Perspective depth** is on by default in all five tabs. Expand the small Lewis preview for the full view controls. Drag to turn the model. Nearer atoms appear larger and their shadows move toward you. Use **3D** on the left to switch to an orthographic view at the same orientation, where equal radii look equal. The studio saves your preference in this browser. A brief camera turn introduces new models unless you prefer reduced motion. Measurements and particle coordinates stay the same in both projections.

The **Display** toolbar at the top right switches between Bohr and electron cloud models or between ball-and-stick and space-filling models. In Atoms, the axes icon toggles axes and shell labels. Pick a cube for the front, back, top, side or oblique view. The highlighted face shows which way you are looking. The circular arrow rolls the model 30°. Use **Fit view** on the left to return home. In immersive molecular views, the home and 3D controls move into the toolbar.

Hover over a tool or tap it to see its name. Use Tab to reach the toolbar, left and right arrows to move through it, and Enter or Space to activate a tool.

Drag to rotate. Shift-drag to pan. Scroll or pinch to zoom. Arrow keys turn a focused model. Plus and minus zoom, R resets the view, F toggles immersion, and Escape closes the active tool. Use letter buttons, atom ID lists, and the bond controls for non-drag placement. Ctrl or Command plus Z undoes a build edit.

**Voice** accepts short English commands. Try “Atoms”, “Add a neutron”, “Shell three”, “Show 2p”, “Whole atom”, “Bohr model”, “Show water”, “Show lone pairs”, “Zoom in”, “Fit”, “Start activity”, “Place a bond at A”, “Four domains”, “Bent”, “Toward oxygen”, “Record 109.5 degrees”, “Turn view”, “Open periodic table”, “Add carbon”, “Play reaction”, or “Stop listening”. Commands can also be typed. The speaker button reads the current prompt using the browser's voices.

In Lewis Pad, use Tab to reach each bond, atom and lone pair. Press Enter or Space to use the active tool, arrows to move an atom and Delete to erase the focused mark. Voice commands include “Open Lewis Pad”, “Show water”, “Single bond”, “Select oxygen”, “Select hydrogen one”, “Add a lone pair to oxygen”, “Hashed wedge”, “Put down tool” and “Check drawing”.

**Hands** requests camera permission after the student chooses Enable camera. Move an open palm to aim. Curl three fingers and hold briefly to grab. Open to release. Spread two closed hands to zoom. Classroom framing supports smaller movements at a distance. Pinch, rear camera, preview, and zoom sensitivity are optional. The separate room backdrop can share the same stream.

In [immersive Atoms](https://virtuallab.az/simulations/molecular-studio-v2/#atomic), use the grips or arrow keys to move panels. **Display** includes controls for rotation, axes, perspective, sectioning and resetting the panel layout. **Camera** offers the studio, a detector hall, a person cutout and the camera feed. Adjust reach width, center, webcam scale, mirror and working hand. In **Tools**, point and pinch to press, drag or adjust a slider. Release a held particle over the atom. In **View**, rotate with one closed hand or spread two closed hands to zoom.

Video frames are processed on-device using the bundled MediaPipe hand detector and optional person segmentation model. The studio does not upload video, record audio, or send notes to a server. Browser speech recognition may use an online service. Recognition, read-aloud voices and device permissions depend on the browser. Camera and microphone controls stop when the page is hidden. On a shared computer, use separate browser profiles for separate student notebooks. Download work before clearing browser storage.

## How to interpret the models

In **Atoms**, mass number is the sum of protons and neutrons. Net charge in elementary units is protons minus electrons. The periodic table uses a rounded mass as a starting example. The Bohr diagram groups electrons by principal level. Ring radii, particle sizes and locations are illustrative. The model permits unstable isotopes and ions. For neutral atoms through uranium, ground states use [NIST configurations](https://math.nist.gov/DFTdata/atomdata/configuration.html). Higher atomic numbers follow a simplified filling order.

The cloud model uses [hydrogenic wavefunctions](https://staff.washington.edu/seattle/physics227/reading/reading-26-27.pdf) with the Bohr radius as its distance unit. Electron dots sample probability density. Isosurfaces enclose about 80% of the orbital probability. Colors indicate opposing wavefunction signs. For multiple electrons the lab approximates density using independent orbitals with a common hydrogen reference scale. The renderer uses a WebGL mesh or a software depth buffer, depending on the device.

In **Builder → Ionic → Transfer electrons**, add Na and Cl. Select both and watch the electron travel. At arrival, Na becomes Na⁺ and shrinks, while Cl becomes Cl⁻ and grows. Compare that with Mg and two Cl atoms. Each transfer makes the magnesium particle smaller. The intermediate Mg⁺ represents one step in the electron count. The size changes illustrate the trend and are not measured radii. Reduced motion shows the result immediately.

The guide shows selected representative measured angles, including 104.5° for water and about 107° for ammonia. Practice uses ideal VSEPR directions. In an ideal four-domain kit the angle is 109.5°. In the observation step, the 3D angle is invariant under camera rotation. The projected angle can change or become undefined when viewed end-on.

Bond arrows illustrate relative pulls. The sum for an ion describes the bond arrows only. Ionic solids are represented with formula-unit counts. The builder uses geometric construction rules with an 8° instructional tolerance. These models do not minimize molecular energy. The space-filling gallery uses approximate van der Waals radii. Each comparison panel fits its own model. Reaction trajectories track atom identities and charge. They do not simulate mechanisms, reaction rates or yields.

## Source, rebuild and checks

The code for this edition lives in `simulations/molecular-studio-v2/`. Its interface, interaction flow, renderer, comparison view, notebook, and controls use the shared catalog, model checks, reaction calculations and hand detection modules from `simulations/molecular-studio/b06-v2/`. Lewis Pad reads the three shared modules `lewis-chemistry.js`, `structure-examples.js` and `geometry-tasks.js` from `simulations/lewis-structure-builder/`. Keep those dependencies at their original paths when hosting the modular build. The older interface is independent of this edition.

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

Source files include instructional text and measurement links. Additional references are available under **Help → Model limits & sources**. See the repository MIT license and the local DM Sans, Lucide, and MediaPipe license and notice files. The atomic lab also includes a local MediaPipe selfie segmentation model and its license under `atomic/visor/`. The portable build embeds the notices.
