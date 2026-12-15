// Run with Node's test runner and Playwright Chromium. No server or network is needed.
const { before, after, test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { chromium } = require("playwright");

const html = readFileSync(join(__dirname, "../index.html"));
const url = "http://localhost/simulations/recombinant-plasmid-v2/";
const storage = "mi142.classroom.v1";
let browser;

before(async () => {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ["--disable-webgl"],
  });
});
after(async () => browser?.close());

// A saved classroom notebook from Compare, before the Vaccine section existed.
function notebook() {
  return {
    view: "compare",
    warm: true,
    p: Array.from({ length: 9 }, (_, i) => i),
    v: Array.from({ length: 10 }, (_, i) => i),
    plan: 3,
    reviewed: true,
    cuts: 3,
    paired: true,
    seals: [0, 1],
    notes: { defend: "Reasoning", peer: "Our comparison", transfer: "Our idea" },
  };
}

async function open(t, saved, options = {}) {
  const page = await browser.newPage({
    viewport: { width: 1366, height: 768 },
    reducedMotion: "reduce",
    ...options,
  });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  t.after(async () => {
    await page.close();
    assert.deepEqual(errors, []);
  });
  await page.route("**/*", (route) => {
    if (!route.request().url().startsWith(url)) return route.abort();
    return route.fulfill({ body: html, contentType: "text/html" });
  });
  if (saved) {
    await page.addInitScript(
      ({ storage, saved }) => {
        if (!localStorage.getItem(storage)) localStorage.setItem(storage, JSON.stringify(saved));
      },
      { storage, saved },
    );
  }
  await page.goto(url);
  const action = (name, value) =>
    page.locator(`[data-action="${name}"]${value == null ? "" : `[data-value="${value}"]`}:visible`).first();
  const current = () => page.locator(".vl-page").getAttribute("data-step");
  const read = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), storage);
  return { page, action, current, read };
}

test("Step 5 respects assembly and both Compare observations", async (t) => {
  const { page, action } = await open(t);
  await action("phase", 4).click();
  assert.equal(await page.locator(".view-home").count(), 1);
  const previous = notebook();
  previous.notes.peer = "";
  previous.notes.transfer = "";
  await page.evaluate(({ storage, previous }) => localStorage.setItem(storage, JSON.stringify(previous)), {
    storage,
    previous,
  });
  await page.reload();
  await action("finish").click();
  await action("complete").click();
  assert.equal(await page.evaluate(() => document.activeElement.id), "note-peer");
  await page.fill("#note-peer", "Comparison");
  await action("complete").click();
  assert.equal(await page.evaluate(() => document.activeElement.id), "note-transfer");
  await page.fill("#note-transfer", "My idea");
  await action("complete").click();
  assert.equal(await page.locator(".view-vaccine").count(), 1);
});

test("legacy notebooks, keyboard route, evidence, host switch, antigen and saved reports", async (t) => {
  const { page, action, current, read } = await open(t, { ...notebook(), complete: true, view: "finish" });
  assert.equal(await page.inputValue("#note-peer"), "Our comparison");
  await action("complete").press("Enter");
  assert.equal(await current(), "0");
  assert.equal((await read()).complete, false);
  await action("v-move").press("Enter");
  assert.equal(await current(), "1");
  await action("v-info").click();
  assert.match(await page.innerText("dialog"), /competent/);
  await page.keyboard.press("Escape");
  await action("v-watch").press("Enter");
  assert.equal(await current(), "2");
  const slider = page.locator("#vl-scrub");
  assert.equal(await slider.inputValue(), "1000");
  await slider.press("Home");
  assert.equal(await page.locator("#vl-product").isVisible(), false);
  await slider.press("ArrowRight");
  const paused = await slider.inputValue();
  await action("language", "es").click();
  assert.equal(await slider.inputValue(), paused);
  assert.equal(await action("v-play").getAttribute("aria-label"), "Reproducir");
  await action("language", "en").click();
  await slider.press("End");
  await action("v-evidence", "rna").press("Enter");
  assert.match(await page.innerText("#vl-response"), /transcription/);
  assert.equal(await action("v-hosts").isDisabled(), true);
  await action("v-evidence", "chain").press("Enter");
  assert.equal(await action("v-hosts").isEnabled(), true);
  await action("v-hosts").press("Enter");
  assert.equal(await current(), "3");
  assert.match(await page.innerText("#vl-bacterium"), /model protein/);
  assert.match(await page.innerText("#vl-yeast"), /HBsAg/);
  await page.reload();
  assert.equal(await current(), "3");
  await action("v-choose").press("Enter");
  for (const wrong of ["dna", "yeast"]) {
    await action("v-pick", wrong).press("Enter");
    assert.equal(await action("v-add").isDisabled(), true);
    assert.equal(await action("v-pick", wrong).getAttribute("aria-pressed"), "true");
  }
  await action("v-pick", "antigen").press("Enter");
  assert.equal(await action("v-add").isEnabled(), true);
  assert.match(await page.innerText("#vl-response"), /no viral DNA/);
  await action("v-add").press("Enter");
  assert.equal(await current(), "5");
  assert.equal((await read()).complete, false);
  await action("v-finish").press("Enter");
  assert.equal((await read()).complete, true);
  await page.fill("#note-vaccine", "Immune memory <my answer>");
  const download = page.waitForEvent("download");
  await action("download").click();
  const report = readFileSync(await (await download).path(), "utf8");
  assert.match(report, /Completed lab notebook/);
  assert.match(report, /Our comparison/);
  assert.match(report, /HBsAg/);
  assert.match(report, /Immune memory &lt;my answer&gt;/);
  await page.evaluate(() => {
    window.print = () => {};
  });
  await action("print").click();
  assert.match(await page.textContent("#printout"), /HBsAg/);
  await page.reload();
  assert.equal(await current(), "5");
  assert.equal(await page.locator("#header .nav-link svg").count(), 5);
  await action("notes").click();
  assert.equal(await page.inputValue("#journal-vaccine"), "Immune memory <my answer>");
  await action("restart").click();
  await action("confirm-reset").click();
  assert.equal((await read()).vaccine.reached, 0);
  assert.deepEqual((await read()).notes, {});
  assert.equal(await page.locator("#vl-cells,.vl-page").count(), 0);
});

test("tablet drag, missed drop, pause, replay, and resume", async (t) => {
  const { page, action, current } = await open(t, notebook(), {
    viewport: { width: 820, height: 1180 },
    hasTouch: true,
    reducedMotion: "no-preference",
  });
  await action("phase", 4).tap();
  const ring = await page.locator("#vl-drag").boundingBox();
  const target = await page.locator("#vl-target").boundingBox();
  const session = await page.context().newCDPSession(page);
  async function drag(x, y, expectCentered = false) {
    const start = { x: ring.x + 0.78 * ring.width, y: ring.y + 0.81 * ring.height };
    const touch = (type, point) => session.send("Input.dispatchTouchEvent", { type, touchPoints: point ? [point] : [] });
    await touch("touchStart", start);
    for (let i = 1; i <= 5; i++)
      await touch("touchMove", { x: start.x + ((x - start.x) * i) / 5, y: start.y + ((y - start.y) * i) / 5 });
    if (expectCentered) {
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(resolve)));
      const moved = await page.locator("#vl-drag").boundingBox();
      assert.ok(Math.abs(moved.x + moved.width / 2 - x) < 1);
      assert.ok(Math.abs(moved.y + moved.height / 2 - y) < 1);
      assert.ok(moved.width < target.width);
    }
    await touch("touchEnd");
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(resolve)));
  }
  await drag(60, 680);
  assert.equal(await current(), "0");
  await drag(target.x + target.width / 2, target.y + target.height / 2, true);
  await page.waitForSelector('.vl-page[data-step="1"]');
  await action("v-watch").tap();
  await page.waitForFunction(() => Number(document.querySelector("#vl-scrub").value) > 8);
  await action("v-play").tap();
  const value = await page.inputValue("#vl-scrub");
  await action("language", "es").tap();
  await page.reload();
  assert.equal(await page.inputValue("#vl-scrub"), value);
  assert.equal(await action("v-play").getAttribute("aria-label"), "Reproducir");
  await action("v-replay").tap();
  assert.equal(await action("v-play").getAttribute("aria-label"), "Pausar");
  await action("v-play").tap();
  await page.locator("#vl-scrub").press("End");
  await page.locator("#vl-product").tap();
  await action("v-hosts").tap();
  await action("v-choose").tap();
  await action("v-pick", "antigen").tap();
  await action("v-add").tap();
  await page.waitForSelector('.vl-page[data-step="5"]');
  await action("v-finish").tap();
  assert.match(await page.innerText("#dialog"), /Modelo de vacuna completo/);
});

test("students can return to Compare and amend a required observation without losing the model", async (t) => {
  const saved = {
    ...notebook(),
    view: "vaccine",
    complete: true,
    vaccine: { step: 5, reached: 5, time: 1, evidence: true, selection: "antigen" },
  };
  const { page, action, current, read } = await open(t, saved);
  await action("phase", 3).click();
  assert.equal(await page.locator(".view-compare").count(), 1);
  assert.equal(await page.locator("#vl-cells,.vl-page").count(), 0);
  await action("phase", 4).click();
  assert.equal(await current(), "5");
  await action("notes").click();
  await action("note-page", "compare").click();
  await page.fill("#journal-transfer", "  ");
  assert.equal((await read()).complete, false);
  await page.keyboard.press("Escape");
  await action("v-finish").click();
  assert.equal(await page.evaluate(() => document.activeElement.id), "note-transfer");
  await page.fill("#note-transfer", "Revised idea");
  await action("complete").click();
  assert.equal(await current(), "5");
  await action("v-finish").click();
  assert.equal((await read()).complete, true);
  assert.equal((await read()).notes.transfer, "Revised idea");
});

test("a saved step cannot skip the observation of translation", async (t) => {
  const saved = {
    ...notebook(),
    view: "vaccine",
    complete: true,
    vaccine: { step: 5, reached: 5, time: 4, evidence: false, selection: "antigen" },
  };
  const { page, action, current } = await open(t, saved);
  assert.equal(await current(), "2");
  assert.equal(await action("v-hosts").isDisabled(), true);
  assert.equal(await action("v-section", 3).isDisabled(), true);
  assert.equal(await page.inputValue("#vl-scrub"), "1000");
  await action("v-evidence", "fold").press("Enter");
  await action("v-hosts").click();
  assert.equal(await current(), "3");
});

test("Step 5 keeps the models and controls reachable across classroom screens", async (t) => {
  const { page, action, current } = await open(t, notebook());
  const sizes = [
    [768, 1024],
    [1024, 768],
    [1366, 600],
    [1536, 760],
    [1440, 900],
    [1920, 1080],
  ];
  await action("language", "es").click();
  await action("phase", 4).click();
  const next = ["v-move", "v-watch", "v-hosts", "v-choose", "v-add"];
  for (let step = 0; step <= 5; step++) {
    assert.equal(await current(), String(step));
    if (step === 2) await action("v-evidence", "fold").click();
    if (step === 4) await action("v-pick", "antigen").click();
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      const problems = await page.evaluate(async () => {
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const issues = [];
        const groups = [
          "#header > *",
          ".vl-progress, .vl-mark:not([hidden]), .vl-bottom, .vl-page .scene-foot",
          ".vl-page .scene-foot > *",
        ];
        for (const group of groups) {
          const boxes = [];
          for (const element of document.querySelectorAll(group)) {
            const rect = element.getBoundingClientRect();
            if (!rect.width || !rect.height) continue;
            const label = element.id || element.className;
            if (rect.left < 0 || rect.top < 0 || rect.right > innerWidth || rect.bottom > innerHeight)
              issues.push(label + " outside");
            for (const other of boxes) {
              if (
                other.rect.right > rect.left &&
                other.rect.left < rect.right &&
                other.rect.bottom > rect.top &&
                other.rect.top < rect.bottom
              ) {
                issues.push(label + " overlaps " + other.label);
              }
            }
            boxes.push({ rect, label });
          }
        }
        return issues;
      });
      assert.deepEqual(problems, [], `Screen ${step}, ${width} × ${height}: ${problems}`);
    }
    if (step < 5) await action(next[step]).click();
  }
});
