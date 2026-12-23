# Mole Tycoon v2

A 3D career game that teaches stoichiometry. Students pick one of six scientists, and the whole world takes on that scientist's art style: faceted paper, pixel art or soft clay. The classic version stays in `../mole_tycoon/`.

| Job | Skill | TEKS |
|---|---|---|
| Model table | Balancing, what runs out first, molar mass | C.9.A, C.9.D, C.8.A |
| Settle a stomach | Moles to grams | C.8.A, C.9.C |
| Green the field | Grams to grams | C.9.C |
| Fuel the rocket | Grams to grams | C.9.C, C.9.D |
| Boardroom | Percent yield | C.9.C |
| Cast the sulfur | Limiting reactant | C.9.D |
| Press the tablets | Counting molecules | C.8.B |
| Feed the grove | Percent composition | C.8.C |
| Fill the airbag | Gas volume at STP | C.9.C |
| Name the mineral | Empirical formula | C.8.D |
| Phone shift | Endless mixed practice | all of the above |

## Files

`index.html` is the whole game in one file. It is generated, so edit the source and rebuild instead of changing it by hand.

- `src/chem.js` masses, skills, problem generators, common mistakes
- `src/jobs.js` jobs, amounts and texts
- `src/learn.js` lessons, phone shift, notebook, teacher page
- `src/class.js` class codes, personal codes, sending and collecting
- `src/board.js` the class board: numbers and views
- `src/sign.js` SHA-256, HMAC and personal code keys
- `src/game.js` game flow and controls
- `src/look.js`, `stage.js`, `people.js`, `hub.js`, `dio*.js`, `mol.js` the 3D world
- `src/page.html`, `src/style.css` page and interface
- `art/` avatars and logo

Build: `npm install`, then `python3 build.py`. It uses three.js and esbuild.

## Analytics

The Google tag in `src/page.html` runs only on virtuallab.az and github.io. It sends the page address without the query, so class codes stay out of Google Analytics. Names and results are never sent there.

## Class results

Progress saves in the student's browser. A teacher makes a class code under Notebook, Teacher, My classes.

- **Personal codes.** Paste a student list and the game makes a six-character code for each name, with slips to print. Reports are signed with the code (HMAC-SHA256), so an edited report, or one sent under another student's name, is refused. With a list, only signed reports count. Without a list, students type a name and nothing is confirmed.
- **What a report holds.** Lights, problems and mistakes by skill, first answers to the 24 client questions, active minutes, and one entry for each day of play. Active time stops after one minute without a touch. With a personal code the report has no name in it.
- **Board views.** Skills, Growth and time, Why answers. Both tables copy into a spreadsheet, and so does the day-by-day log.
- **Shared computers.** Each personal code keeps its own lab in the same browser.

Two ways to collect:

- Without setup, students copy a result code and the teacher pastes it into the class board.
- With a Google Sheet, results send by themselves. Follow the steps at the top of `src/collector.gs`, then share the class link. For codes typed by hand, also put the web app address into the `mole-collector` meta tag in `src/page.html` and rebuild. The Sheet gets three useful tabs: Results (latest totals), History (one row for each student and day) and Students (the list with codes).

Limits: a personal code proves that someone had the code, not who held the device. The game runs in the student's browser, so a skilled student could still fake their own results. Progress does not move between devices.
