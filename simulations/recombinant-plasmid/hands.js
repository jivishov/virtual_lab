/* Hand control for "Build a recombinant plasmid".
   Loaded only when a student turns hand control on; nothing here runs on page load.

   Three layers, so each can be tested on its own:
     HandSource    camera + MediaPipe GestureRecognizer (in hands-worker.js when it can) -> frames {t, hands:[{landmarks, world, handedness, gesture, score}]}
     GestureEngine a pure state machine: frames in, events out. No DOM, no clock but frame.t.
     HandUI        maps events to the page and to window.DNA3D, and draws the feedback.

   window.HANDS = {enable(opts), disable(), feed(frame), state()} is installed by the page, which lazy-imports this file. */

export const MP_VERSION = '1.2.3';
const MP_BASE = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VERSION}`;
const MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task';
const STORE = 'recdna.hands.v1';

/* ============================== small maths ============================== */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const d3 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0));
const mean = (pts, ids) => {
  const o = {x:0, y:0, z:0};
  ids.forEach(i => { o.x += pts[i].x; o.y += pts[i].y; o.z += (pts[i].z || 0); });
  o.x /= ids.length; o.y /= ids.length; o.z /= ids.length;
  return o;
};
const sub3 = (a, b) => ({x:a.x - b.x, y:a.y - b.y, z:(a.z || 0) - (b.z || 0)});
const cross = (a, b) => ({x:a.y * b.z - a.z * b.y, y:a.z * b.x - a.x * b.z, z:a.x * b.y - a.y * b.x});
const norm3 = v => { const l = Math.hypot(v.x, v.y, v.z) || 1; return {x:v.x / l, y:v.y / l, z:v.z / l}; };
const dot3 = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const wrapAngle = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

/* One Euro filter (Casiez et al. 2012): low jitter when still, low lag when fast */
export class OneEuro {
  constructor(minCutoff = 1.0, beta = 0.007, dCutoff = 1.0){
    this.minCutoff = minCutoff; this.beta = beta; this.dCutoff = dCutoff; this.reset();
  }
  reset(){ this.x = null; this.dx = 0; this.t = null; }
  filter(x, t){
    if (this.x == null){ this.x = x; this.t = t; this.dx = 0; return x; }
    const dt = Math.max(1e-3, (t - this.t) / 1000);
    this.t = t;
    const alpha = fc => 1 / (1 + 1 / (2 * Math.PI * fc * dt));
    const dx = (x - this.x) / dt;
    this.dx += alpha(this.dCutoff) * (dx - this.dx);
    const fc = this.minCutoff + this.beta * Math.abs(this.dx);
    this.x += alpha(fc) * (x - this.x);
    return this.x;
  }
}

/* ============================== GestureEngine ============================== */
export const ENGINE_DEFAULTS = {
  aspect: 640 / 480,
  /* inner camera box mapped to the whole viewport. A laptop camera sits on top of the lid: with elbows on the desk
     and forearms raised, the hands show in the lower middle of the picture. The box is for the cursor point, the
     fingertips, which sit about 0.14 of the picture above the palm and 0.2 above the wrist: ending it at 0.75 puts
     the palms at about 0.39 to 0.89, low in the picture, with the wrist still inside it at the bottom of the screen. */
  box: {x0:0.15, x1:0.85, y0:0.25, y1:0.75},
  pinchDown: 0.25, pinchUp: 0.40, pinchFrames: 2, // thumb-index distance / palm width, with hysteresis
  pinchIndexMin: 0.8,                             // the index must be out of the palm for a pinch (a fist is not a pinch);
                                                  // a tight pinch with the fingertip pads brings it down to about 0.9
  lossGraceMs: 250,                               // shorter losses keep the current state
  gestureScore: 0.6, gestureFrames: 4,            // canned gestures: score floor and consecutive frames
  holdMs: 700, pauseHoldMs: 800, cooldownMs: 1000, // every hold is under a second: arms tire
  lookMinMs: 60, lookMaxMs: 300,                  // press at the cursor from before the fingers began to close
  clickSlop: 18, clickMaxMs: 1500,                // px a click may drift; longer presses are holds or drags
  fistFrames: 3,
  snipOpen: 0.8, snipClosed: 0.55, snipWindowMs: 250, snipArmMs: 600,
  holdGraceMs: 200,                               // a hold survives a classifier flicker this long
  flipDot: -0.2, flipFrames: 3,
  euro: {minCutoff: 0.8, beta: 0.012, dCutoff: 1.0},
  sizeNear: 0.30, sizeFar: 0.06,                  // palm width as a share of the frame width (status words only)
  sizeIgnore: 0.045,                              // smaller hands are a neighbour's, further back: ignored
  secondRatio: 0.55,                              // a second hand counts only if at least this share of the first's size
  twoMinGap: 1.2,                                 // two-hand gestures pause when the hands come closer than this, in palm widths
  edgeMargin: 0.035,                              // a hand this close to the picture's edge gets a warning before it is lost
  deadband: 1.2,                                  // px per frame of palm motion that counts as "still"
  aimMs: 300, aimOpen: 0.7,                       // the fingertip offset from the palm is followed this slowly, only above this ratio
};

function features(h, aspect){
  const L = h.landmarks;
  const W = (h.world && h.world.length === 21) ? h.world
          : L.map(p => ({x:p.x * aspect, y:p.y, z:(p.z || 0) * aspect}));
  const pw = d3(W[5], W[17]) || 1e-6;
  const pc = mean(W, [0, 5, 9, 13, 17]);
  return {
    pinch: d3(W[4], W[8]) / pw,
    curl: [8, 12, 16, 20].map(i => d3(W[i], pc) / pw),
    spread: d3(W[8], W[12]) / pw,
    thumbOut: d3(W[4], W[9]) / pw,
    normal: norm3(cross(sub3(W[5], W[0]), sub3(W[17], W[0]))),
    mid: {x:(L[4].x + L[8].x) / 2, y:(L[4].y + L[8].y) / 2},
    palm: mean(L, [0, 5, 9, 13, 17]),
    wrist: {x:L[0].x, y:L[0].y},
    size: Math.hypot((L[5].x - L[17].x), (L[5].y - L[17].y) / aspect),
    box: L.reduce((b, p) => ({x0: Math.min(b.x0, p.x), x1: Math.max(b.x1, p.x), y0: Math.min(b.y0, p.y), y1: Math.max(b.y1, p.y)}),
      {x0: 1, x1: 0, y0: 1, y1: 0}),
    gesture: h.gesture || 'None', score: h.score || 0, handedness: h.handedness || '', hscore: h.hscore == null ? 1 : h.hscore,
  };
}
/* which picture edge a hand is about to leave by, if any (raw camera coordinates, not mirrored) */
function edgeOf(f, m){
  if (f.box.y1 > 1 - m) return 'low';
  if (f.box.y0 < m) return 'high';
  if (f.box.x0 < m || f.box.x1 > 1 - m) return 'side';
  return null;
}

let trackSeq = 0;
function newTrack(f, t, cfg){
  const e = cfg.euro;
  return {
    id: ++trackSeq, born: t, seen: t, wrist: f.wrist, handedness: f.handedness,
    fx: new OneEuro(e.minCutoff, e.beta, e.dCutoff), fy: new OneEuro(e.minCutoff, e.beta, e.dCutoff),
    px: new OneEuro(e.minCutoff, e.beta, e.dCutoff), py: new OneEuro(e.minCutoff, e.beta, e.dCutoff),
    srcOff: {x:0, y:0}, src: 'mid', lastRaw: null, lastPalm: null,
    pinOff: {x:0, y:0}, shift: null, // press shift: {x, y, open, closed}; scaled by how closed the fingers are
    rs: null, lastL: {},             // smoothed pinch ratio; last time each canned label was seen
    hist: [],                        // {t, x, y, r, sp}
    held: false, cntDown: 0, cntUp: 0, suppress: false,
    press: null,                     // {t0, x, y, maxD, dragging, lastX, lastY}
    g: {label: 'None', cnt: 0, lastT: 0},
    fistCnt: 0, notFistCnt: 0, grab: null,
    v: {armed: false, lastV: 0},
    flip: {n0: null, cnt: 0, out: false},
    disp: {x: 0, y: 0}, f: null,
  };
}

export class GestureEngine {
  constructor(cfg = {}){
    this.cfg = Object.assign({}, ENGINE_DEFAULTS, cfg);
    this.cfg.box = Object.assign({}, ENGINE_DEFAULTS.box, cfg.box || {});
    this.vw = 1366; this.vh = 768;
    this.reset();
  }
  reset(){
    this.p = null; this.s = null; this.paused = false; this.two = null;
    this.holds = {confirm: {t0: 0, last: -1e9, lastActive: -1e9, needRelease: false},
                  pause: {t0: 0, last: -1e9, lastActive: -1e9, needRelease: false}};
    this.cool = {confirm: -1e9, pause: -1e9, snip: -1e9};
    this.t = 0; this.last = null;
  }
  setViewport(w, h){ this.vw = Math.max(1, w); this.vh = Math.max(1, h); }
  setThresholds(o){
    if (o && o.down > 0 && o.up > o.down){ this.cfg.pinchDown = o.down; this.cfg.pinchUp = o.up; }
  }
  map(pt, free){
    const b = this.cfg.box, mx = 1 - pt.x;
    const x = (mx - b.x0) / (b.x1 - b.x0), y = (pt.y - b.y0) / (b.y1 - b.y0);
    return free ? {x: x * this.vw, y: y * this.vh} : {x: clamp(x, 0, 1) * this.vw, y: clamp(y, 0, 1) * this.vh};
  }

  /* frames in, events out */
  feed(frame){
    const ev = [], t = frame.t, cfg = this.cfg;
    this.t = t;
    const hands = (frame.hands || []).filter(h => h && h.landmarks && h.landmarks.length === 21);
    const all = hands.map(h => features(h, cfg.aspect));
    const fs = this.pickHands(all);
    this.farOnly = all.length > 0 && fs.length === 0;
    this.assign(fs, t, ev);

    // pause works even while paused: both open palms, held
    const both = !!(this.p && this.s && this.p.f && this.s.f && this.p.seen === t && this.s.seen === t);
    if (both){ this.updateLabel(this.p, this.p.f, t); this.updateLabel(this.s, this.s.f, t); this.labelled = t; }
    const pauseStart = both && this.stable(this.p, 'Open_Palm') && this.stable(this.s, 'Open_Palm');
    const pauseCont = both && this.recent(this.p, 'Open_Palm', t) && this.recent(this.s, 'Open_Palm', t);
    const firedPause = this.holdTick('pause', pauseStart, pauseCont, cfg.pauseHoldMs, t, ev);
    if (firedPause){
      this.paused = !this.paused;
      if (this.paused) this.releaseAll(t, ev, 'pause');
      ev.push({type: 'pause', paused: this.paused, t});
    }
    if (this.paused){
      ev.push({type: 'cursor', t, visible: false, paused: true, x: this.p ? this.p.disp.x : 0, y: this.p ? this.p.disp.y : 0});
      this.last = ev;
      return ev;
    }

    const P = this.p, S = this.s;
    if (P && P.f && P.seen === t) this.stepPrimary(P, t, ev);
    if (S && S.f && S.seen === t) this.stepSecondary(S, t);
    this.stepTwo(t, ev);

    if (P){
      const f = P.f;
      ev.push({type: 'cursor', t, visible: true, x: P.disp.x, y: P.disp.y,
        closeness: f ? clamp((1.0 - (P.rs == null ? f.pinch : P.rs)) / (1.0 - cfg.pinchDown), 0, 1) : 0,
        pressed: !!P.press, dragging: !!(P.press && P.press.dragging), grabbing: !!P.grab,
        scissors: P.v.armed, two: !!this.two, size: f ? f.size : 0, stale: P.seen !== t,
        edge: f ? edgeOf(f, cfg.edgeMargin) : null, hscore: f ? f.hscore : 1,
        gesture: P.g.cnt >= cfg.gestureFrames ? P.g.label : 'None'});
    } else {
      ev.push({type: 'cursor', t, visible: false, farOnly: this.farOnly});
    }
    this.last = ev;
    return ev;
  }

  /* classroom: a neighbour's hands can be in the picture. Hands smaller than sizeIgnore are ignored; the primary
     hand, once found, keeps its place until it is lost; a second hand counts only if it is near the first's size */
  pickHands(fs){
    const cfg = this.cfg;
    fs = fs.filter(f => f.size >= cfg.sizeIgnore).sort((a, b) => b.size - a.size);
    if (fs.length <= 1) return fs;
    let first = fs[0];
    if (this.p){
      const d = f => Math.hypot(f.wrist.x - this.p.wrist.x, f.wrist.y - this.p.wrist.y);
      const near = fs.reduce((a, b) => d(b) < d(a) ? b : a);
      if (d(near) < 0.2) first = near;
    }
    const second = fs.find(f => f !== first && f.size >= first.size * cfg.secondRatio);
    return second ? [first, second] : [first];
  }

  /* keep the primary hand primary until it is lost; match hands to tracks by wrist distance */
  assign(fs, t, ev){
    const cfg = this.cfg;
    const dist = (tr, f) => tr ? Math.hypot(tr.wrist.x - f.wrist.x, tr.wrist.y - f.wrist.y)
      - (tr.handedness && tr.handedness === f.handedness ? 0.04 : 0) : 1e9;
    let pf = null, sf = null;
    if (fs.length === 1){
      const f = fs[0];
      // once the other hand has gone (its track not seen since before the primary's), a single hand is the
      // primary, even where the other hand last was: a stale track must not steal it
      if (!this.p || !this.s || this.s.seen < this.p.seen || dist(this.p, f) <= dist(this.s, f)) pf = f;
      else sf = f;
    } else if (fs.length >= 2){
      const [a, b] = fs;
      if (!this.p) { pf = a; sf = b; }
      else {
        const k1 = dist(this.p, a) + (this.s ? dist(this.s, b) : 0);
        const k2 = dist(this.p, b) + (this.s ? dist(this.s, a) : 0);
        if (k1 <= k2) { pf = a; sf = b; } else { pf = b; sf = a; }
      }
    }
    // a hand that jumps across the frame in one step is a different hand
    if (pf && this.p && Math.hypot(this.p.wrist.x - pf.wrist.x, this.p.wrist.y - pf.wrist.y) > 0.35 && t - this.p.seen < cfg.lossGraceMs){
      if (!this.s) { sf = pf; pf = null; }
    }
    if (pf){
      if (!this.p){ this.p = newTrack(pf, t, cfg); ev.push({type: 'found', t}); }
      this.p.f = pf; this.p.seen = t; this.p.wrist = pf.wrist; if (pf.handedness) this.p.handedness = pf.handedness;
    }
    if (sf){
      if (!this.s) this.s = newTrack(sf, t, cfg);
      this.s.f = sf; this.s.seen = t; this.s.wrist = sf.wrist;
    }
    // losses longer than the grace period end everything the hand was doing
    if (this.p && t - this.p.seen > cfg.lossGraceMs){
      this.releaseTrack(this.p, t, ev, 'lost');
      ev.push({type: 'lost', t});
      this.p = null;
      if (this.s && t - this.s.seen <= cfg.lossGraceMs){
        // the other hand takes over, starting fresh
        const f = this.s.f; this.s = null;
        // a pinch already closed when it takes over belongs to the old role: it is ignored until let go
        this.p = newTrack(f, t, cfg); this.p.f = f; this.p.seen = this.p.born; this.p.suppress = !!f && f.pinch < cfg.pinchUp;
        ev.push({type: 'found', t});
      }
    }
    if (this.s && t - this.s.seen > cfg.lossGraceMs){
      if (this.two){ this.two = null; ev.push({type: 'twohandend', t}); }
      this.s = null;
    }
  }

  stable(tr, label){
    return tr.g.label === label && tr.g.cnt >= this.cfg.gestureFrames;
  }
  recent(tr, label, t){
    return tr.lastL[label] != null && t - tr.lastL[label] <= this.cfg.holdGraceMs;
  }
  updateLabel(tr, f, t){
    const lab = f.score >= this.cfg.gestureScore ? f.gesture : 'None';
    if (lab === tr.g.label) tr.g.cnt++;
    else { tr.g.label = lab; tr.g.cnt = 1; }
    tr.g.lastT = t;
    if (f.score >= this.cfg.gestureScore * 0.8) tr.lastL[f.gesture] = t;
  }

  /* hysteresis on the pinch ratio, two frames to change state */
  pinchMachine(tr, f){
    const cfg = this.cfg;
    if (!tr.held){
      if (f.pinch < cfg.pinchDown && f.curl[0] > cfg.pinchIndexMin) { if (++tr.cntDown >= cfg.pinchFrames){ tr.held = true; tr.cntDown = 0; return 'down'; } }
      else tr.cntDown = 0;
    } else {
      if (f.pinch > cfg.pinchUp) { if (++tr.cntUp >= cfg.pinchFrames){ tr.held = false; tr.cntUp = 0; return 'up'; } }
      else tr.cntUp = 0;
    }
    return null;
  }

  /* walk back through history to where the change began (the ratio started falling or rising) */
  onset(tr, key, dir, t){
    const cfg = this.cfg, H = tr.hist;
    let i = H.length - 1;
    while (i > 0){
      const a = H[i - 1], b = H[i];
      if (t - a.t > cfg.lookMaxMs) break;
      const tol = key === 'rs' ? 0.04 : 0.05;
      const moving = dir < 0 ? a[key] >= b[key] - tol : a[key] <= b[key] + tol;
      if (!moving) break;
      i--;
    }
    // never later than lookMinMs before now, and one frame before the change showed
    while (i > 0 && t - H[i].t < cfg.lookMinMs) i--;
    if (i > 0 && t - H[i - 1].t <= cfg.lookMaxMs) i--;
    return H[Math.max(0, i)];
  }

  velocity(tr, tEnd){
    const H = tr.hist;
    let j = H.length - 1;
    while (j > 0 && H[j].t > tEnd) j--;
    let i = j;
    while (i > 0 && H[j].t - H[i - 1].t <= 100) i--;
    const dt = (H[j].t - H[i].t) / 1000;
    if (dt <= 0) return {vx: 0, vy: 0};
    return {vx: (H[j].x - H[i].x) / dt, vy: (H[j].y - H[i].y) / dt};
  }

  stepPrimary(P, t, ev){
    const cfg = this.cfg, f = P.f;
    if (this.labelled !== t) this.updateLabel(P, f, t);
    const blockedForFist = ['Thumb_Up', 'Thumb_Down', 'Victory', 'Pointing_Up'].includes(f.gesture) && f.score >= cfg.gestureScore;
    const cMean = (f.curl[0] + f.curl[1] + f.curl[2] + f.curl[3]) / 4, cMax = Math.max(...f.curl);
    const geoFist = cMean < 0.9 && cMax < 1.1 && f.thumbOut < 1.05;
    const isFist = (f.gesture === 'Closed_Fist' && f.score >= cfg.gestureScore) || (geoFist && !blockedForFist);

    // ---- cursor source point (the aim point below, or the palm while grabbing), mapped and filtered
    const palmPx = this.map(f.palm);
    /* the aim point rides on the palm, which stays still while the fingers close. The fingertips, which move and
       jitter most just as they touch, only set an offset from it that is followed slowly while the hand is open
       and frozen from the moment the fingers start to close, so a pinch does not move the cursor */
    const palmF = this.map(f.palm, true), midF = this.map(f.mid, true);
    const offNow = {x: midF.x - palmF.x, y: midF.y - palmF.y};
    // only an open, pointing hand moves the offset: not a pinch closing, a thumbs up, a V sign or a fist
    const shaped = f.score >= cfg.gestureScore * 0.8 && ['Thumb_Up', 'Thumb_Down', 'Victory', 'Pointing_Up', 'Closed_Fist'].includes(f.gesture);
    const vLike = f.curl[0] > 1.35 && f.curl[1] > 1.35 && f.curl[2] < 1.15 && f.curl[3] < 1.2;
    const opening = f.pinch > cfg.aimOpen && (P.rs == null || f.pinch > P.rs - 0.03) && f.curl[0] > 1.1 && !shaped && !vLike
      && !P.press && !P.held && !P.grab && !P.v.armed;
    if (!P.aim) P.aim = {x: offNow.x, y: offNow.y, t};
    else {
      const a = opening ? 1 - Math.exp(-Math.max(0, t - P.aim.t) / cfg.aimMs) : 0;
      P.aim.x += a * (offNow.x - P.aim.x); P.aim.y += a * (offNow.y - P.aim.y); P.aim.t = t;
    }
    const midPx = {x: clamp(palmF.x + P.aim.x, 0, this.vw), y: clamp(palmF.y + P.aim.y, 0, this.vh)};
    const wantSrc = P.grab ? 'palm' : 'mid';
    const rawSrc = wantSrc === 'palm' ? palmPx : midPx;
    if (P.lastRaw && P.src !== wantSrc){
      // switching source points: carry an offset so the cursor does not jump
      const prev = P.src === 'palm' ? palmPx : midPx;
      P.srcOff.x += prev.x - rawSrc.x; P.srcOff.y += prev.y - rawSrc.y;
    }
    P.src = wantSrc;
    const pfx = P.px.filter(palmPx.x, t), pfy = P.py.filter(palmPx.y, t);
    const move = P.lastPalm ? Math.hypot(pfx - P.lastPalm.x, pfy - P.lastPalm.y) : 0;
    P.lastPalm = {x: pfx, y: pfy};
    // offsets fade only as the hand actually moves, so a still hand never drifts
    const fade = (o, k) => {
      const m = Math.hypot(o.x, o.y), step = Math.max(0, move - cfg.deadband) * k;
      if (m <= step || m < 0.01) { o.x = 0; o.y = 0; } else { o.x *= (m - step) / m; o.y *= (m - step) / m; }
    };
    if (!P.press) fade(P.srcOff, 0.5);
    const fx = P.fx.filter(rawSrc.x + P.srcOff.x, t), fy = P.fy.filter(rawSrc.y + P.srcOff.y, t);
    P.lastRaw = rawSrc;
    P.rs = P.rs == null ? f.pinch : P.rs + 0.5 * (f.pinch - P.rs);
    /* the fingertip midpoint shifts as the fingers close; that shift is undone in proportion to how closed
       they are, so the cursor stays put through a pinch and through the release that follows it */
    if (P.shift){
      const sh = P.shift, k = clamp((sh.open - P.rs) / Math.max(0.05, sh.open - sh.closed), 0, 1);
      P.pinOff.x = sh.x * k; P.pinOff.y = sh.y * k;
      if (k <= 0 && !P.press) { P.shift = null; P.pinOff.x = 0; P.pinOff.y = 0; }
    }
    const dx = fx + P.pinOff.x, dy = fy + P.pinOff.y;
    const prevDisp = {x: P.disp.x, y: P.disp.y};
    P.disp = {x: clamp(dx, 0, this.vw), y: clamp(dy, 0, this.vh)};
    P.hist.push({t, x: P.disp.x, y: P.disp.y, r: f.pinch, rs: P.rs, sp: f.spread});
    while (P.hist.length && t - P.hist[0].t > 1000) P.hist.shift();

    // ---- pinch: press, drag, release
    const pm = this.pinchMachine(P, f);
    if (pm === 'down'){
      if (P.suppress || P.grab || this.two) { /* a pinch that belongs to something else */ }
      else {
        const o = this.onset(P, 'rs', -1, t);
        const filt = {x: P.disp.x - P.pinOff.x, y: P.disp.y - P.pinOff.y};
        P.shift = {x: o.x - filt.x + (P.shift ? 0 : 0), y: o.y - filt.y, open: Math.max(o.rs, P.rs + 0.3), closed: Math.min(P.rs, cfg.pinchDown)};
        P.pinOff = {x: P.shift.x, y: P.shift.y};
        P.disp = {x: o.x, y: o.y};
        P.hist[P.hist.length - 1].x = o.x; P.hist[P.hist.length - 1].y = o.y;
        P.press = {t0: t, x: o.x, y: o.y, maxD: 0, dragging: false, lastX: o.x, lastY: o.y, moveFrames: 0, prevR: f.pinch};
        P.flip.n0 = f.normal; P.flip.cnt = 0; P.flip.out = false;
        ev.push({type: 'pinchdown', t, ot: o.t, x: o.x, y: o.y});
      }
    } else if (pm === 'up'){
      P.suppress = false;
      if (P.press){
        const o = this.onset(P, 'rs', +1, t);
        const pr = P.press;
        const v = this.velocity(P, o.t);
        /* the thumb can brush the index tip on the way into a fist: by the time it moves on, the index is curled into
           the palm (about 0.6 to 0.75 here), where no pinch leaves it, so that is not a click */
        const fisting = !pr.dragging && f.curl[0] < cfg.pinchIndexMin;
        const click = !pr.dragging && !fisting && (t - pr.t0) <= cfg.clickMaxMs;
        ev.push({type: 'pinchup', t, ot: click ? pr.t0 : o.t, x: click ? pr.x : o.x, y: click ? pr.y : o.y, click, dragged: pr.dragging,
                 vx: v.vx, vy: v.vy, dur: t - pr.t0, reason: fisting ? 'cancel' : 'release'});
        P.press = null;
      }
    }
    if (P.press){
      const pr = P.press;
      pr.maxD = Math.max(pr.maxD, Math.hypot(P.disp.x - pr.x, P.disp.y - pr.y));
      // a fist forming out of a press that has not moved is not a click
      if (!pr.dragging && geoFist && f.curl[0] < cfg.pinchIndexMin){
        ev.push({type: 'pinchup', t, x: pr.x, y: pr.y, click: false, dragged: false, vx: 0, vy: 0, dur: t - pr.t0, reason: 'cancel'});
        P.press = null; P.suppress = true;
      } else {
        const away = Math.hypot(P.disp.x - pr.x, P.disp.y - pr.y) > cfg.clickSlop;
        const closed = f.pinch < cfg.pinchUp && f.pinch - pr.prevR < 0.1;
        pr.moveFrames = away && closed ? pr.moveFrames + 1 : 0;
        pr.prevR = f.pinch;
        if (!pr.dragging && pr.moveFrames >= 2) pr.dragging = true;
        if (pr.dragging && (P.disp.x !== pr.lastX || P.disp.y !== pr.lastY)){
          ev.push({type: 'dragmove', t, x: P.disp.x, y: P.disp.y, dx: P.disp.x - pr.lastX, dy: P.disp.y - pr.lastY, sx: pr.x, sy: pr.y});
        }
        pr.lastX = P.disp.x; pr.lastY = P.disp.y;
        /* turning the wrist over while holding: one flip. Turning it back only re-arms (no second flip),
           so "over and back" turns the piece once; doing it twice turns it twice */
        if (P.flip.n0){
          const d = dot3(f.normal, P.flip.n0);
          if (!P.flip.out){
            if (d < cfg.flipDot){
              if (++P.flip.cnt >= cfg.flipFrames){ ev.push({type: 'flip', t, x: P.disp.x, y: P.disp.y}); P.flip.out = true; P.flip.cnt = 0; }
            } else P.flip.cnt = 0;
          } else if (d > 0.5){ if (++P.flip.cnt >= cfg.flipFrames){ P.flip.out = false; P.flip.cnt = 0; } }
          else P.flip.cnt = 0;
        }
      }
    }

    // ---- fist: grab and turn
    if (!P.grab){
      if (isFist && !P.press && !P.held && !this.two){
        if (++P.fistCnt >= cfg.fistFrames){
          P.grab = {x: pfx, y: pfy, hist: [{t, x: pfx, y: pfy}]};
          P.fistCnt = 0; P.notFistCnt = 0;
          ev.push({type: 'grabstart', t, x: P.disp.x, y: P.disp.y});
        }
      } else P.fistCnt = 0;
    } else {
      const g = P.grab;
      const gdx = pfx - g.x, gdy = pfy - g.y;
      g.x = pfx; g.y = pfy;
      g.hist.push({t, x: pfx, y: pfy});
      while (g.hist.length && t - g.hist[0].t > 120) g.hist.shift();
      if (gdx || gdy) ev.push({type: 'grabmove', t, dx: gdx, dy: gdy, x: P.disp.x, y: P.disp.y});
      if (!isFist){
        if (++P.notFistCnt >= cfg.fistFrames) this.endGrab(P, t, ev);
      } else P.notFistCnt = 0;
    }

    // ---- scissors: a held V sign, then the two fingers snapped shut
    const geoV = f.curl[0] > 1.35 && f.curl[1] > 1.35 && f.curl[2] < 1.15 && f.curl[3] < 1.2;
    if (this.stable(P, 'Victory') && !P.press && !P.grab){
      if (!P.v.armed) ev.push({type: 'scissors', t, on: true});
      P.v.armed = true; P.v.lastV = t;
    }
    if (P.v.armed){
      if (P.g.label === 'Victory') P.v.lastV = t;
      if ((!geoV && t - P.v.lastV > 120) || t - P.v.lastV > cfg.snipArmMs || P.press || P.grab){
        P.v.armed = false; ev.push({type: 'scissors', t, on: false});
      } else if (geoV && f.spread <= cfg.snipClosed && t >= this.cool.snip){
        const H = P.hist;
        let opened = false;
        for (let i = H.length - 1; i >= 0 && t - H[i].t <= cfg.snipWindowMs; i--) if (H[i].sp >= cfg.snipOpen) { opened = true; break; }
        if (opened){
          const o = this.onset(P, 'sp', -1, t);
          ev.push({type: 'snip', t, ot: o.t, x: o.x, y: o.y});
          this.cool.snip = t + cfg.cooldownMs;
          P.v.armed = false; ev.push({type: 'scissors', t, on: false});
        }
      }
    }

    // ---- thumbs up, held: press the step's main button
    const free = !P.press && !P.grab && !this.two;
    const fired = this.holdTick('confirm', free && this.stable(P, 'Thumb_Up'), free && this.recent(P, 'Thumb_Up', t), cfg.holdMs, t, ev);
    if (fired) ev.push({type: 'confirm', t, x: P.disp.x, y: P.disp.y});
    void prevDisp;
  }

  stepSecondary(S, t){
    const f = S.f;
    if (this.labelled !== t) this.updateLabel(S, f, t);
    const raw = this.map(f.mid);
    S.disp = {x: S.fx.filter(raw.x, t), y: S.fy.filter(raw.y, t)};
    this.pinchMachine(S, f);
  }

  /* both hands pinched: spread or close to zoom, twist to roll */
  stepTwo(t, ev){
    const P = this.p, S = this.s, cfg = this.cfg;
    const both = P && S && P.held && S.held && P.seen === t && S.seen === t && !P.grab;
    if (both){
      const a = P.disp, b = S.disp;
      const d = Math.hypot(b.x - a.x, b.y - a.y), ang = Math.atan2(b.y - a.y, b.x - a.x);
      const c = {x: (a.x + b.x) / 2, y: (a.y + b.y) / 2};
      // hands that come close or cross lose tracking: closer than about 8 cm (1.2 palm widths) the gesture
      // holds still, and it carries on from there, without a jump, once they part again
      const gap = Math.hypot(P.f.mid.x - S.f.mid.x, (P.f.mid.y - S.f.mid.y) / cfg.aspect)
        / Math.max(1e-6, (P.f.size + S.f.size) / 2);
      const tooClose = gap < cfg.twoMinGap;
      if (this.two && tooClose){ this.two = {d, ang, c, close: true}; }
      else if (!this.two){
        if (P.press){
          ev.push({type: 'pinchup', t, x: P.press.x, y: P.press.y, click: false, dragged: false, vx: 0, vy: 0, dur: t - P.press.t0, reason: 'twohand'});
          P.press = null;
        }
        P.suppress = true;
        this.two = {d, ang, c};
        ev.push({type: 'twohandstart', t, centre: c});
      } else {
        const tw = this.two;
        ev.push({type: 'twohand', t, scale: tw.d > 1 ? d / tw.d : 1, angle: wrapAngle(ang - tw.ang), centre: c, dx: c.x - tw.c.x, dy: c.y - tw.c.y});
        this.two = {d, ang, c};
      }
    } else if (this.two && !(P && S && P.held && S.held)){
      this.two = null;
      ev.push({type: 'twohandend', t});
    }
  }

  /* a hold starts on a stable gesture and continues while it is still seen (flicker included);
     after it fires, the gesture has to be let go before it can fire again */
  holdTick(kind, startOK, contOK, ms, t, ev){
    const H = this.holds[kind], cfg = this.cfg;
    if (contOK) H.lastActive = t;
    const active = H.t0 ? contOK : startOK;
    if (active){
      if (H.needRelease || t < this.cool[kind]) return false;
      if (!H.t0) H.t0 = t;
      H.last = t;
      const p = clamp((t - H.t0) / ms, 0, 1);
      ev.push({type: 'hold', kind, progress: p, t});
      if (p >= 1){
        H.t0 = 0; H.needRelease = true; this.cool[kind] = t + cfg.cooldownMs;
        return true;
      }
    } else {
      if (H.t0 && t - H.last > 100){ H.t0 = 0; ev.push({type: 'hold', kind, progress: 0, cancel: true, t}); }
      if (H.needRelease && t - H.lastActive > 100) H.needRelease = false;
    }
    return false;
  }

  endGrab(P, t, ev){
    const g = P.grab, h = g.hist;
    let vx = 0, vy = 0;
    if (h.length > 1){
      const dt = (h[h.length - 1].t - h[0].t) / 1000;
      if (dt > 0){ vx = (h[h.length - 1].x - h[0].x) / dt; vy = (h[h.length - 1].y - h[0].y) / dt; }
    }
    P.grab = null; P.notFistCnt = 0;
    ev.push({type: 'grabend', t, vx, vy});
  }

  releaseTrack(tr, t, ev, reason){
    if (tr.press){
      const pr = tr.press;
      ev.push({type: 'pinchup', t, x: pr.lastX, y: pr.lastY, click: false, dragged: pr.dragging, vx: 0, vy: 0, dur: t - pr.t0, reason});
      tr.press = null;
    }
    if (tr.grab){ tr.grab = null; ev.push({type: 'grabend', t, vx: 0, vy: 0, reason}); }
    if (tr.v.armed){ tr.v.armed = false; ev.push({type: 'scissors', t, on: false}); }
    if (this.two){ this.two = null; ev.push({type: 'twohandend', t}); }
    for (const k of ['confirm']){
      const H = this.holds[k];
      if (H.t0){ H.t0 = 0; ev.push({type: 'hold', kind: k, progress: 0, cancel: true, t}); }
    }
    tr.held = false; tr.cntDown = 0; tr.cntUp = 0;
  }
  releaseAll(t, ev, reason){
    if (this.p) this.releaseTrack(this.p, t, ev, reason);
    if (this.s){ this.s.held = false; }
  }

  state(){
    const P = this.p;
    return {
      present: !!P, paused: this.paused,
      cursor: P ? {x: P.disp.x, y: P.disp.y} : null,
      pressed: !!(P && P.press), grabbing: !!(P && P.grab), scissors: !!(P && P.v.armed), two: !!this.two,
      hands: (this.p ? 1 : 0) + (this.s ? 1 : 0),
      thresholds: {down: this.cfg.pinchDown, up: this.cfg.pinchUp},
      ratio: P && P.f ? P.f.pinch : null,
    };
  }
}

/* ============================== HandSource ============================== */
const codeErr = code => Object.assign(new Error(code), {code});
const HAND_LINKS = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],
  [9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];

/* camera + MediaPipe GestureRecognizer -> frames.
   Inference runs in a module worker (hands-worker.js) whenever the browser allows it, so the 3D view,
   the mouse and the keyboard keep the main thread. One frame is in flight at a time and frames never queue.
   If the worker cannot start, the recognizer runs on the page, paced so it takes at most about 60% of the time.
   A GPU that turns out slower than the CPU (old or software GPUs) is swapped for the CPU after a short probe. */
const packResult = res => (res.landmarks || []).map((lm, i) => {
  const g = res.gestures && res.gestures[i] && res.gestures[i][0];
  const h = res.handedness && res.handedness[i] && res.handedness[i][0];
  return {landmarks: lm, world: res.worldLandmarks && res.worldLandmarks[i], handedness: h ? h.categoryName : '', hscore: h ? h.score : 1,
    gesture: g ? g.categoryName : 'None', score: g ? g.score : 0};
});
/* MediaPipe Tasks 1.2.x POSTs usage counters (task name, timings; no images) to odml.pa.googleapis.com once
   a minute and has no option to stop it. The consent card promises nothing leaves the device, so that host is
   answered locally. hands-worker.js does this inside the worker; this copy covers the on-page fallback only. */
let telemetryQuiet = false;
function quietTelemetry(){
  if (telemetryQuiet || typeof window.fetch !== 'function') return;
  telemetryQuiet = true;
  const net = window.fetch.bind(window), re = /^https:\/\/odml\.pa\.googleapis\.com\//;
  window.fetch = (input, init) => {
    const url = typeof input === 'string' ? input : (input && input.url) || String(input);
    return re.test(url) ? Promise.resolve(new Response(null, {status: 204})) : net(input, init);
  };
}
export class HandSource {
  constructor(onFrame, onStatus, opts = {}){
    this.onFrame = onFrame; this.onStatus = onStatus; this.opts = opts;
    this.rec = null; this.worker = null; this.where = ''; this.stream = null; this.video = null; this.running = false;
    this.numHands = 2; this.minInterval = 0; this.lastRun = 0; this.lastEnd = 0; this.lastTs = 0;
    this.inflight = false; this.fid = 0; this.switching = false; this.probe = null;
    this.ms = 0; this.samples = 0; this.recent = []; this.slow = false; this.delegate = '';
    this.fps = 0; this.frames = 0; this.fpsT = 0;
  }
  async load(){
    if (this.rec || this.worker) return;
    const delegates = this.opts.delegate ? [this.opts.delegate] : ['GPU', 'CPU'];
    if (this.opts.worker !== false && typeof Worker === 'function' && typeof createImageBitmap === 'function'){
      try { await this.loadWorker(delegates); return; }
      catch (e){ this.killWorker(); }
    }
    await this.loadPage(delegates);
  }
  loadWorker(delegates){
    return new Promise((resolve, reject) => {
      let w;
      try { w = new Worker(new URL('./hands-worker.js', import.meta.url), {type: 'module'}); }
      catch (e){ reject(e); return; }
      this.worker = w;
      // the library and model are ~23 MB on first use: a slow school network gets two minutes
      const timer = setTimeout(() => reject(new Error('timeout')), 120000);
      w.onerror = e => { clearTimeout(timer); reject(e); };
      w.onmessage = ev => {
        const m = ev.data || {};
        if (m.type === 'ready'){
          clearTimeout(timer);
          this.delegate = m.delegate; this.where = 'worker';
          w.onmessage = this.onWorker.bind(this);
          w.onerror = () => this.workerDied();
          resolve();
        } else if (m.type === 'error'){ clearTimeout(timer); reject(new Error(m.msg)); }
      };
      w.postMessage({type: 'init', base: MP_BASE, model: MODEL_URL, numHands: this.numHands, delegates});
    });
  }
  killWorker(){
    if (!this.worker) return;
    try { this.worker.postMessage({type: 'close'}); } catch (e){}
    try { this.worker.terminate(); } catch (e){}
    this.worker = null;
  }
  workerDied(){
    // the worker crashed after it started: carry on with the recognizer on the page
    this.killWorker(); this.inflight = false; this.fid++;
    this.loadPage(this.opts.delegate ? [this.opts.delegate] : ['GPU', 'CPU']).catch(() => this.onStatus('fail'));
  }
  async loadPage(delegates){
    quietTelemetry();
    let vision;
    try { vision = await import(/* the library is fetched only now, after the student opted in */ `${MP_BASE}/vision_bundle.mjs`); }
    catch (e){ throw codeErr('hcLoadFail'); }
    try { this.files = await vision.FilesetResolver.forVisionTasks(`${MP_BASE}/wasm`); }
    catch (e){ throw codeErr('hcLoadFail'); }
    this.vision = vision;
    for (const d of delegates){
      try { await this.createPage(d); this.where = 'page'; return; }
      catch (e){ /* try the next delegate */ }
    }
    throw codeErr('hcLoadFail');
  }
  async createPage(d){
    const r = await this.vision.GestureRecognizer.createFromOptions(this.files, {
      baseOptions: {modelAssetPath: MODEL_URL, delegate: d},
      runningMode: 'VIDEO', numHands: this.numHands,
      minHandDetectionConfidence: 0.6, minHandPresenceConfidence: 0.6, minTrackingConfidence: 0.5,
    });
    if (this.rec){ try { this.rec.close(); } catch (e){} }
    this.rec = r; this.delegate = d;
  }
  async camera(){
    try { return await navigator.mediaDevices.getUserMedia({video: {width: 640, height: 480, facingMode: 'user'}, audio: false}); }
    catch (e){
      const n = e && e.name;
      throw codeErr(n === 'NotAllowedError' || n === 'SecurityError' ? 'hcDenied' : 'hcNoCamera');
    }
  }
  async start(video){
    this.video = video;
    const cam = this.camera();
    const model = this.load();
    let stream;
    try { stream = await cam; } catch (e){ model.catch(() => {}); throw e; }
    try { await model; } catch (e){ stream.getTracks().forEach(t => t.stop()); throw e; }
    this.stream = stream;
    video.srcObject = stream;
    video.muted = true; video.playsInline = true;
    try { await video.play(); } catch (e){ /* autoplay with a muted stream is allowed; ignore */ }
    this.inflight = false; this.fid++;
    this.running = true;
    this.loop();
  }
  onWorker(ev){
    const m = ev.data || {};
    if (m.type === 'result'){
      if (m.id !== this.fid) return;          // from before a pause: ignore
      this.inflight = false; this.lastEnd = performance.now();
      if (this.running) this.result(this.sentT, m.ms, m.hands);
    } else if (m.type === 'ready'){             // after a delegate swap
      this.delegate = m.delegate; this.switching = false; this.samples = 0; this.ms = 0; this.recent = [];
      if (this.probe && !this.probe.done && m.delegate !== 'CPU'){ this.probe.done = true; this.probe.err = m.err || 'no CPU'; }
    }
  }
  setHands(n){
    this.numHands = n;
    if (this.worker) this.worker.postMessage({type: 'hands', numHands: n});
    else if (this.rec){ try { this.rec.setOptions({numHands: n}); } catch (e){} }
  }
  async switchTo(d){
    this.switching = true;
    if (this.worker){ this.worker.postMessage({type: 'delegate', delegate: d}); return; }
    try { await this.createPage(d); } catch (e){}
    this.switching = false; this.samples = 0; this.ms = 0; this.recent = [];
    if (this.probe && !this.probe.done && this.delegate !== 'CPU') this.probe.done = true;
  }
  result(t, ms, hands){
    if (!hands) return;
    // median inference time over the last 20 frames; the first three include warm-up and are left out
    this.samples++;
    if (this.samples > 3){ this.recent.push(ms); if (this.recent.length > 20) this.recent.shift(); }
    this.ms = this.recent.length ? this.recent.slice().sort((a, b) => a - b)[this.recent.length >> 1] : ms;
    // a GPU slower than 45 ms gets a trial against the CPU; the faster one stays
    if (!this.opts.delegate && !this.switching){
      if (!this.probe && this.delegate === 'GPU' && this.samples >= 18 && this.ms > 45){
        this.probe = {gpu: this.ms, done: false}; this.switchTo('CPU');
      } else if (this.probe && !this.probe.done && this.delegate === 'CPU' && this.samples >= 50){
        // the CPU build runs slowly for its first seconds while the browser optimises the wasm: judge it after
        this.probe.done = true; this.probe.cpu = this.ms;
        if (this.ms > this.probe.gpu * 0.9) this.switchTo('GPU');
      }
    }
    // a slow device drops to one hand at about 15 Hz. In the worker the page never waits for the model, and one
    // hand would cost the two-hand gestures, so only a model slower than 90 ms (under ~10 Hz) counts as slow there;
    // on the page itself, 40 ms already costs drawing frames.
    const settled = !this.probe || this.probe.done;
    const slowMs = this.where === 'worker' ? 90 : 40;
    if (!this.slow && settled && !this.switching && this.samples > 60 && this.ms > slowMs){
      this.slow = true; this.slowSince = this.samples; this.minInterval = 66; this.setHands(1);
      this.onStatus('slow');
    } else if (this.slow && this.samples - this.slowSince > 150 && this.ms < slowMs * 0.5){
      // the slowdown passed (another tab, a long 3D animation): two hands again
      this.slow = false; this.samples = 4; this.recent = []; this.minInterval = 0; this.setHands(2);
      this.onStatus('fast');
    }
    const now = performance.now();
    this.frames++;
    if (now - this.fpsT > 1000){ this.fps = this.frames * 1000 / (now - this.fpsT); this.frames = 0; this.fpsT = now; }
    this.onFrame({t, hands}, ms);
  }
  loop(){
    const v = this.video;
    const step = () => {
      if (!this.running) return;
      schedule();
      const now = performance.now();
      if (this.inflight || this.switching || v.readyState < 2 || now - this.lastRun < this.minInterval) return;
      // on the page itself, leave the main thread free at least 40% of the time
      if (this.where === 'page' && now - this.lastEnd < this.ms * 0.7) return;
      this.inflight = true; this.lastRun = now;
      const ts = Math.max(this.lastTs + 1, Math.round(now));
      this.lastTs = ts;
      if (this.worker){
        const id = this.fid;
        createImageBitmap(v).then(bitmap => {
          if (!this.running || !this.worker || id !== this.fid){ bitmap.close(); if (id === this.fid) this.inflight = false; return; }
          this.sentT = now;
          this.worker.postMessage({type: 'frame', id, bitmap, ts}, [bitmap]);
        }, () => { if (id === this.fid) this.inflight = false; });
        return;
      }
      let res = null;
      const t0 = performance.now();
      try { res = this.rec.recognizeForVideo(v, ts); } catch (e){ res = null; }
      const ms = performance.now() - t0;
      this.inflight = false; this.lastEnd = performance.now();
      if (res) this.result(now, ms, packResult(res));
    };
    const schedule = () => {
      if (v.requestVideoFrameCallback) this.cb = v.requestVideoFrameCallback(step);
      else this.cb = requestAnimationFrame(step);
    };
    schedule();
    // brightness, once a second, from a tiny copy of the frame
    const c = document.createElement('canvas'); c.width = 32; c.height = 24;
    const g = c.getContext('2d', {willReadFrequently: true});
    clearInterval(this.lightTimer);
    this.lightTimer = setInterval(() => {
      if (!this.running || v.readyState < 2) return;
      try {
        g.drawImage(v, 0, 0, 32, 24);
        const d = g.getImageData(0, 0, 32, 24).data;
        let s = 0, edge = 0, ne = 0, mid = 0, nm = 0;
        for (let i = 0, k = 0; i < d.length; i += 4, k++){
          const y = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2], px = k % 32, py = (k / 32) | 0;
          s += y;
          if (px < 5 || px > 26 || py < 4){ edge += y; ne++; }                  // the sides and top: where a window shows
          else if (px > 9 && px < 22 && py > 6 && py < 20){ mid += y; nm++; }   // the middle: the student
        }
        this.onStatus(s / (d.length / 4) < 42 ? 'dark' : 'light');
        // a window behind: the edges far brighter than the student in the middle
        edge /= ne; mid /= nm;
        this.onStatus(edge > 170 && edge - mid > 70 ? 'backlit' : 'frontlit');
      } catch (e){}
    }, 1000);
  }
  // camera off; the recognizer stays loaded so a hidden tab can come back quickly
  stop(){
    this.running = false; this.fid++; this.inflight = false;
    clearInterval(this.lightTimer);
    if (this.video && this.cb != null){
      try { this.video.cancelVideoFrameCallback ? this.video.cancelVideoFrameCallback(this.cb) : cancelAnimationFrame(this.cb); } catch (e){}
    }
    if (this.stream){ this.stream.getTracks().forEach(t => t.stop()); this.stream = null; }
    if (this.video){ this.video.srcObject = null; }
  }
  // hand control off: everything goes, worker and model included
  dispose(){
    this.stop();
    this.killWorker();
    if (this.rec){ try { this.rec.close(); } catch (e){} this.rec = null; }
  }
}

/* ============================== HandUI ============================== */
const INTERACTIVE = 'button:not([disabled]), [role="button"], a[href], textarea, input, select';
const APP = () => window.APP;
const Lx = () => window.APP.L();
const icoPaths = name => window.APP.ico(name).replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function loadSettings(){ try { const o = JSON.parse(localStorage.getItem(STORE) || 'null'); return o && o.down > 0 && o.up > o.down ? {down: +o.down, up: +o.up} : null; } catch (e){ return null; } }
function saveSettings(o){ try { localStorage.setItem(STORE, JSON.stringify({down: +o.down.toFixed(3), up: +o.up.toFixed(3)})); } catch (e){} }

class HandUI {
  constructor(opts){
    this.opts = opts;
    this.engine = new GestureEngine();
    this.engine.setViewport(innerWidth, innerHeight);
    const saved = loadSettings();
    if (opts.thresholds) this.engine.setThresholds(opts.thresholds);
    else if (saved) this.engine.setThresholds(saved);
    this.cur = null; this.raw = null; this.uiOff = {x: 0, y: 0}; this.hist = [];
    this.visible = false; this.paused = false; this.mode = null; this.press = null;
    this.hoverEl = null; this.snapEl = null; this.targets = []; this.targetsT = 0;
    this.hold = null; this.status = 'looking'; this.light = 'light'; this.size = 0; this.last = null;
    this.momentum = null; this.practice = null; this.cursorState = {};
    this.draw = {x: innerWidth / 2, y: innerHeight / 2};
    this.lastFrame = null; this.cal = {open: [], mins: [], curMin: 1e9};
  }
  mount(){
    document.body.classList.add('hands');
    const c = this.cursor = document.createElement('div');
    c.id = 'hcCursor'; c.setAttribute('aria-hidden', 'true');
    c.innerHTML = `<svg viewBox="0 0 64 64">
      <circle class="halo" cx="32" cy="32" r="14"/><circle class="ring" cx="32" cy="32" r="14"/>
      <circle class="dot" cx="32" cy="32" r="8"/>
      <circle class="prog" cx="32" cy="32" r="24" stroke-dasharray="150.8" stroke-dashoffset="150.8"/>
      <g class="glyphs"><circle class="glyphbg" cx="32" cy="32" r="16"/>
        <svg class="glyph g-fist" x="20" y="20" width="24" height="24" viewBox="0 0 24 24">${icoPaths('fist')}</svg>
        <svg class="glyph g-scissors" x="20" y="20" width="24" height="24" viewBox="0 0 24 24">${icoPaths('scissors')}</svg>
        <svg class="glyph g-hand" x="20" y="20" width="24" height="24" viewBox="0 0 24 24">${icoPaths('hand')}</svg></g></svg>`;
    document.body.appendChild(c);
    this.el = {halo: c.querySelector('.halo'), ring: c.querySelector('.ring'), dot: c.querySelector('.dot'), prog: c.querySelector('.prog'),
      glyphs: c.querySelector('.glyphs'), fist: c.querySelector('.g-fist'), scissors: c.querySelector('.g-scissors'), hand: c.querySelector('.g-hand')};
    const lens = this.lens = document.createElement('div');
    lens.id = 'hcLens'; lens.setAttribute('aria-hidden', 'true');
    document.body.appendChild(lens);
    this.joins = [0, 1].map(() => { const j = document.createElement('div'); j.className = 'hcJoin'; j.hidden = true; document.body.appendChild(j); return j; });
    this.tile = this.makeTile();
    this.onResize = () => { this.engine.setViewport(innerWidth, innerHeight); this.targetsT = 0; this.fitTile(); };
    addEventListener('resize', this.onResize);
    this.raf = requestAnimationFrame(this.paint.bind(this));
    APP().render();
  }
  unmount(){
    if (window.BENCH && window.BENCH.active()) window.BENCH.hands([]);
    cancelAnimationFrame(this.raf);
    removeEventListener('resize', this.onResize);
    this.setHover(null); this.clearTarget();
    [this.cursor, this.lens, this.tile, ...this.joins].forEach(n => n && n.remove());
    if (this.practice) this.endPractice(false);
    document.body.classList.remove('hands');
    if (window.DNA3D && DNA3D.quality) DNA3D.quality(false);
    APP().render();
  }
  makeTile(){
    const stage = document.getElementById('stage');
    const t = document.createElement('div');
    t.id = 'hcTile';
    const L = Lx();
    t.innerHTML = `<div class="cam"><video muted playsinline></video><canvas width="368" height="276"></canvas>
      <span class="live"><i></i><span></span></span><button class="vid" type="button"></button></div>
      <div class="st" role="status"></div>`;
    stage.appendChild(t);
    this.tile = t;
    this.video = t.querySelector('video');
    this.canvas = t.querySelector('canvas');
    this.ctx = this.canvas.getContext('2d');
    this.videoOff = this.opts.source !== 'camera';
    const vid = t.querySelector('.vid');
    vid.onclick = () => { this.videoOff = !this.videoOff; this.paintTile(); };
    this.paintTile();
    void L;
    return t;
  }
  paintTile(){
    if (!this.tile) return;
    const L = Lx(), cam = this.opts.source === 'camera';
    this.tile.classList.toggle('novideo', this.videoOff || !cam);
    const live = this.tile.querySelector('.live');
    live.hidden = !cam;
    live.querySelector('span').textContent = L.hcCamOn;
    const vid = this.tile.querySelector('.vid');
    vid.hidden = !cam;
    vid.innerHTML = window.APP.ico(this.videoOff ? 'eye' : 'eyeOff');
    vid.title = this.videoOff ? L.hcVideoOn : L.hcVideoOff;
    vid.setAttribute('aria-label', vid.title);
    vid.setAttribute('aria-pressed', String(!this.videoOff));
    this.paintStatus();
  }
  paintStatus(){
    if (!this.tile) return;
    const L = Lx();
    let key = 'hcTracking', warn = false;
    const cfg = this.engine.cfg, now = performance.now();
    // a window behind the student: a bright frame edge, a dark middle, and a hand found poorly or not at all
    const lowConf = !this.visible ? now - (this.seenAt || 0) > 1500 : this.hs < 0.8;
    if (this.loading) key = 'hcLoading';
    else if (this.paused){ key = 'hcPaused'; warn = true; }
    else if (this.backlit && lowConf){ key = 'hcBacklit'; warn = true; }
    else if (!this.visible){ key = this.farOnly ? 'hcFarOnly' : this.light === 'dark' ? 'hcDark' : 'hcLooking'; warn = true; }
    else if (this.light === 'dark'){ key = 'hcDark'; warn = true; }
    else if (this.edge){ key = this.edge === 'low' ? 'hcEdgeLow' : this.edge === 'high' ? 'hcEdgeHigh' : 'hcEdgeSide'; warn = true; }
    else if (this.size > cfg.sizeNear){ key = 'hcNear'; warn = true; }
    else if (this.size && this.size < cfg.sizeFar){ key = 'hcFar'; warn = true; }
    const st = this.tile.querySelector('.st');
    if (st.dataset.k === key) return;
    st.dataset.k = key;
    st.className = 'st' + (warn ? ' warn' : '');
    st.innerHTML = window.APP.ico(this.paused ? 'pause' : warn ? 'info' : 'hand') + `<span>${L[key]}</span>`;
    this.fitTile();
  }
  // a long status line or a short stage can push the tile up into the caption card: shorten the video area instead
  fitTile(){
    const t = this.tile, cap = document.getElementById('caption');
    if (!t) return;
    t.classList.remove('short');
    if (!cap || !cap.offsetParent) return;
    if (t.getBoundingClientRect().top < cap.getBoundingClientRect().bottom + 8) t.classList.add('short');
  }

  /* ---------- frames in ---------- */
  frame(frame){
    this.lastFrame = frame;
    const evs = this.engine.feed(frame);
    for (const e of evs) this.on(e);
    this.skeleton(frame);
    if (window.BENCH && window.BENCH.active()) window.BENCH.hands(this.screenHands(frame));
    return evs;
  }
  /* the hands for the bench's ghost hands: anchored where the cursor point maps to, drawn in true proportion
     (the cursor box stretches the picture; a hand must not) at a fixed palm width, so they never swamp the pieces */
  screenHands(frame){
    const cfg = this.engine.cfg, FW = 640, FH = 480, PALM = 70;
    if (this.paused) return [];
    return (frame.hands || []).filter(h => h.landmarks && h.landmarks.length === 21
      && Math.hypot(h.landmarks[5].x - h.landmarks[17].x, (h.landmarks[5].y - h.landmarks[17].y) / cfg.aspect) >= cfg.sizeIgnore)
      .slice(0, 2).map(h => {
        const L = h.landmarks, mid = {x: (L[4].x + L[8].x) / 2, y: (L[4].y + L[8].y) / 2};
        const a = this.engine.map(mid);
        const palm = Math.hypot((L[5].x - L[17].x) * FW, (L[5].y - L[17].y) * FH) || 1, k = PALM / palm;
        return {pts: L.map(p => ({x: a.x - (p.x - mid.x) * FW * k, y: a.y + (p.y - mid.y) * FH * k}))};
      });
  }
  skeleton(frame){
    if (this.ctx) this.drawCam(this.ctx, this.canvas.width, this.canvas.height, frame, false);
    const p = this.practice;
    if (p && p.stage === 'tilt' && p.cx){ this.drawCam(p.cx, p.cv.width, p.cv.height, frame, true); this.tiltTick(frame); }
  }
  /* the camera picture as the student sees it (mirrored): the box that moves the cursor, and the hands */
  drawCam(g, W, H, frame, withVideo){
    const k = W / 368;
    g.clearRect(0, 0, W, H);
    if (withVideo){
      g.fillStyle = '#05070b'; g.fillRect(0, 0, W, H);
      const v = this.video;
      if (v && !this.videoOff && this.opts.source === 'camera' && v.readyState >= 2){
        g.save(); g.translate(W, 0); g.scale(-1, 1); g.globalAlpha = 0.85; g.drawImage(v, 0, 0, W, H); g.restore();
      }
    }
    const b = this.engine.cfg.box;
    g.save();
    g.setLineDash([9 * k, 7 * k]); g.lineWidth = 2.5 * k; g.strokeStyle = 'rgba(255,255,255,.7)';
    g.strokeRect(b.x0 * W, b.y0 * H, (b.x1 - b.x0) * W, (b.y1 - b.y0) * H);
    g.restore();
    (frame.hands || []).forEach((h, i) => {
      const P = h.landmarks.map(p => [(1 - p.x) * W, p.y * H]);
      g.lineWidth = 4 * k; g.lineCap = 'round';
      g.strokeStyle = i === 0 ? 'rgba(236,228,210,.95)' : 'rgba(160,170,192,.9)';
      g.beginPath();
      for (const [a, c] of HAND_LINKS){ g.moveTo(P[a][0], P[a][1]); g.lineTo(P[c][0], P[c][1]); }
      g.stroke();
      g.fillStyle = '#fff';
      for (const [x, y] of P){ g.beginPath(); g.arc(x, y, 3.2 * k, 0, Math.PI * 2); g.fill(); }
    });
  }

  /* ---------- where the cursor is, after precision zones and magnets ---------- */
  overSeq(x, y){
    const sc = document.getElementById('seqscroll');
    if (!sc || document.getElementById('seq').classList.contains('hide')) return null;
    const r = sc.getBoundingClientRect();
    return (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) ? sc : null;
  }
  refreshTargets(force){
    const now = performance.now();
    if (!force && now - this.targetsT < 300) return;
    this.targetsT = now;
    /* the splitters' grips are targets too: a thin strip next to buttons is otherwise hard to land on */
    this.targets = [...document.querySelectorAll(INTERACTIVE + ', #split .grip, #hsplit .grip')].filter(n => {
      if (n.closest('#hcCursor, #hcLens') || n.classList.contains('b')) return false;
      const r = n.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
    }).map(n => ({n, r: n.getBoundingClientRect()}));
  }
  locate(e){
    const raw = this.vAim ? {x: this.vAim.x + (e.x - this.vRef.x), y: this.vAim.y + (e.y - this.vRef.y)} : {x: e.x, y: e.y};
    const prev = this.raw || raw;
    const dx = raw.x - prev.x, dy = raw.y - prev.y;
    this.raw = raw;
    const pos0 = {x: raw.x + this.uiOff.x, y: raw.y + this.uiOff.y};
    const inSeq = this.overSeq(pos0.x, pos0.y);
    if (inSeq){
      /* precision over the bases: small moves go at 40% speed, but the slack is capped (about five bases
         across, a third of a row down), so a long move still carries the cursor to the far end of the strip */
      this.uiOff.x = clamp(this.uiOff.x + dx * (0.4 - 1), -64, 64);
      this.uiOff.y = clamp(this.uiOff.y + dy * (0.4 - 1), -24, 24);
    } else {
      // catch up with the hand as it moves, never while it is still (no drift)
      const m = Math.hypot(this.uiOff.x, this.uiOff.y), step = Math.hypot(dx, dy) * 0.6;
      if (m <= step || m < 0.5){ this.uiOff.x = 0; this.uiOff.y = 0; }
      else { this.uiOff.x *= (m - step) / m; this.uiOff.y *= (m - step) / m; }
    }
    let x = clamp(raw.x + this.uiOff.x, 0, innerWidth - 1), y = clamp(raw.y + this.uiOff.y, 0, innerHeight - 1);
    this.base = null; this.snapEl = this.mode ? this.snapEl : null;
    if (inSeq){
      // snap to one base
      const hit = document.elementFromPoint(x, y);
      const b = hit && hit.closest && hit.closest('#seqscroll .b');
      if (b){ const r = b.getBoundingClientRect(); x = r.left + r.width / 2; y = r.top + r.height / 2; this.base = b; }
    } else if (!this.mode){
      // a slow cursor is pulled onto the nearest control within 28 px
      const sp = this.speed();
      this.refreshTargets();
      if (sp < 260 && !this.overStage(x, y)){
        let best = null, bd = 1e9;
        for (const t of this.targets){
          const r = t.r, cx = clamp(x, r.left, r.right), cy = clamp(y, r.top, r.bottom);
          const d = Math.hypot(x - cx, y - cy);
          /* a grip pulls only from close by, so it does not catch a cursor resting on the panel beside it */
          const lim = t.n.classList.contains('grip') ? (t.n === this.lastSnap ? 16 : 12) : t.n === this.lastSnap ? 40 : 28;
          if (d <= lim && d < bd){ bd = d; best = t; }
        }
        if (best && bd > 0){
          const r = best.r, inset = Math.min(10, r.width / 4, r.height / 4);
          x = clamp(x, r.left + inset, r.right - inset); y = clamp(y, r.top + inset, r.bottom - inset);
        }
        this.snapEl = best ? best.n : null;
        this.lastSnap = this.snapEl;
      } else this.lastSnap = null;
    }
    this.cur = {x, y};
    this.hist.push({t: e.t, x, y});
    while (this.hist.length > 60) this.hist.shift();
  }
  speed(){
    const H = this.hist; if (H.length < 2) return 0;
    const a = H[Math.max(0, H.length - 4)], b = H[H.length - 1];
    const dt = (b.t - a.t) / 1000; return dt > 0 ? Math.hypot(b.x - a.x, b.y - a.y) / dt : 0;
  }
  at(t){
    // the UI cursor at an earlier time (pinches press where the fingers began to close)
    const H = this.hist;
    for (let i = H.length - 1; i >= 0; i--) if (H[i].t <= t) return {x: H[i].x, y: H[i].y};
    return H.length ? {x: H[0].x, y: H[0].y} : (this.cur || {x: 0, y: 0});
  }
  overStage(x, y){
    const st = document.getElementById('stage'); if (!st) return false;
    const r = st.getBoundingClientRect();
    if (!(x >= r.left && x <= r.right && y >= r.top && y <= r.bottom)) return false;
    const n = document.elementFromPoint(x, y);
    return !!(n && n.closest('#stage') && !n.closest('#zoom, #hcTile, #stagetools, button'));
  }
  elementAt(x, y){
    const n = document.elementFromPoint(x, y);
    return n ? (n.closest(INTERACTIVE) || n) : null;
  }
  setHover(n){
    if (this.hoverEl === n) return;
    if (this.hoverEl) this.hoverEl.classList.remove('h-hover');
    this.hoverEl = n;
    if (n) n.classList.add('h-hover');
  }
  clearTarget(){ if (this.targetEl){ this.targetEl.classList.remove('h-target'); this.targetEl = null; } }

  /* ---------- events ---------- */
  on(e){
    const S = APP().S, stage = APP().stageId();
    /* during the practice only pointing and pinching count: no shortcut may act on the page behind it */
    if (this.practice && !['cursor', 'pinchdown', 'pinchup', 'found', 'lost'].includes(e.type)) return;
    switch (e.type){
      case 'cursor': {
        const wasVisible = this.visible;
        this.visible = !!e.visible && !this.paused;
        if (e.size != null) this.size = e.size;
        this.farOnly = !!e.farOnly;
        this.edge = e.visible ? e.edge || null : null;
        if (e.visible){ this.seenAt = performance.now(); this.hs = this.hs == null ? (e.hscore ?? 1) : this.hs * 0.8 + 0.2 * (e.hscore ?? 1); }
        if (!e.visible){ this.cur = this.cur || null; this.setHover(null); this.lens.classList.remove('on'); this.paintStatus(); this.cursorState = {}; return; }
        this.locate(e);
        const {x, y} = this.cur;
        if (this.practice){ this.practiceMove(e); }
        else if (!this.mode){
          const n = this.snapEl || this.base || this.elementAt(x, y);
          const interactive = n && n.matches && n.matches(INTERACTIVE + ', .b') && !n.closest('#hcTile .cam');
          this.setHover(interactive ? n : null);
        }
        this.cursorState = {closeness: e.closeness || 0, pressed: e.pressed, grabbing: e.grabbing, scissors: e.scissors};
        this.lensUpdate();
        // modes that track the hand every frame, 1:1
        if (this.mode === 'bench'){ window.BENCH.pointer('move', x, y); }
        else if (this.mode === 'split'){ APP().split.move(x); }
        else if (this.mode === 'hsplit'){ APP().hsplit.move(y); }
        else if (!this.mode && window.BENCH && window.BENCH.active()){ window.BENCH.hoverAt(x, y); }
        if (this.mode === 'insert' && window.DNA3D){ DNA3D.dragInsert(x, y); }
        else if (this.mode === 'orbit' && this.press){
          const dx = x - this.press.lx, dy = y - this.press.ly;
          if (dx || dy){ DNA3D.orbit(dx, dy); this.trackV(e.t, dx, dy); }
        }
        else if (this.mode === 'piece' && this.press){
          const off = clamp(this.press.off0 + (x - this.press.x), -70, 70);
          this.press.piece.style.transform = `translateX(${off.toFixed(1)}px)`;
        }
        else if (this.mode === 'seq' && this.press){
          if (this.base && this.base !== this.press.lastBase){ this.press.lastBase = this.base; this.mouse('mousemove', this.base, x, y); }
        }
        else if (this.mode === 'ligate' && this.press){
          if (Math.hypot(x - this.press.x, y - this.press.y) > 48){ this.cancelLigate(); }
          else {
            const p = clamp((e.t - this.press.t0) / 700, 0, 1);  // under a second: arms tire
            this.hold = {kind: 'seal', progress: p};
            if (p >= 1){ this.press.done = true; this.mode = 'done'; this.hold = null; this.clickSel('[data-fk="b-seal"]'); }
          }
        }
        if (this.press){ this.press.lx = x; this.press.ly = y; }
        if (!wasVisible) this.paintStatus();
        this.paintStatus();
        return;
      }
      case 'found': this.paintStatus(); return;
      case 'lost': this.visible = false; this.setHover(null); this.endMode('lost'); this.paintStatus(); return;
      case 'pause':
        this.paused = e.paused;
        if (this.paused){ this.endMode('pause'); this.setHover(null); this.lens.classList.remove('on'); }
        APP().note(e.paused ? Lx().hcPausedNote : Lx().hcResumed);
        this.paintStatus();
        return;
      case 'pinchdown': return this.down(e, S, stage);
      case 'dragmove': return this.dragMove(e);
      case 'pinchup': return this.up(e, S, stage);
      case 'grabstart':
        this.stopMomentum();
        if (this.cur && this.overStage(this.cur.x, this.cur.y) && !this.mode){ this.mode = 'grab'; this.press = {vx: 0, vy: 0, vt: e.t}; }
        return;
      case 'grabmove':
        if (this.mode === 'grab'){ DNA3D.orbit(e.dx, e.dy); this.trackV(e.t, e.dx, e.dy); }
        return;
      case 'grabend':
        if (this.mode === 'grab'){ const v = this.press; this.mode = null; this.press = null; if (e.reason !== 'lost') this.inertia(v.vx, v.vy); }
        return;
      case 'twohandstart':
        if (this.overStage(e.centre.x, e.centre.y) || this.mode === 'orbit'){ this.stopMomentum(); this.endMode('twohand'); this.mode = 'two'; }
        return;
      case 'twohand':
        // a gain of 1.5, so a small change in the hands' spread is enough and they never need to come close
        if (this.mode === 'two' && window.DNA3D){ DNA3D.zoom(Math.pow(e.scale, 1.5)); DNA3D.roll(e.angle); }
        return;
      case 'twohandend': if (this.mode === 'two') this.mode = null; return;
      case 'scissors':
        /* forming a V tucks the thumb, which drags the fingertip midpoint away from where the student aimed.
           While the scissors are up, the cursor is anchored where it was just before the V began and moves
           only with the hand's real movement after that. */
        if (e.on && this.raw){ this.vAim = this.at(e.t - 300); this.vRef = {x: this.raw.x, y: this.raw.y}; }
        else if (!e.on){ this.vAim = null; this.vRef = null; }
        return;
      case 'snip': return this.snip(e, S, stage);
      case 'flip':
        if (window.BENCH && window.BENCH.active()){ window.BENCH.flip(); return; }
        if (this.mode === 'insert' && window.DNA3D && DNA3D.flipInsert()){ APP().say(Lx().hcFlipped); }
        return;
      case 'hold':
        if (e.kind === 'confirm'){
          if (e.cancel){ this.hold = null; this.clearTarget(); return; }
          this.hold = {kind: 'confirm', progress: e.progress};
          const b = this.mainButton();
          if (b && b !== this.targetEl){ this.clearTarget(); this.targetEl = b; b.classList.add('h-target'); b.scrollIntoView({block: 'nearest'}); }
        } else if (e.kind === 'pause'){
          this.hold = e.cancel ? null : {kind: 'pause', progress: e.progress};
        }
        return;
      case 'confirm': {
        this.hold = null;
        const b = this.mainButton();
        this.clearTarget();
        if (b){ b.scrollIntoView({block: 'nearest'}); this.clickEl(b); }
        return;
      }
    }
  }
  mainButton(){
    const ok = b => b && !b.disabled && b.offsetParent !== null;
    const nx = document.querySelector('#sidebody .btn.next');
    if (ok(nx)) return nx;
    return [...document.querySelectorAll('#sidebody .btn.pri')].find(ok) || null;
  }
  down(e, S, stage){
    this.stopMomentum();
    if (this.paused || !this.cur) return;
    const p = this.at(e.ot != null ? e.ot : e.t);
    if (this.practice){
      this.press = {x: p.x, y: p.y}; this.cal.curMin = 1e9;
      // the dot answers as soon as the fingers close, not only when they open again
      const d = this.practice.stage === 'dots' && this.practiceDot();
      if (d){ const r = d.getBoundingClientRect(); d.classList.toggle('press', Math.hypot(p.x - r.left - r.width / 2, p.y - r.top - r.height / 2) <= 60); }
      return;
    }
    const hit = document.elementFromPoint(p.x, p.y);
    const base = hit && hit.closest && hit.closest('#seqscroll .b');
    this.press = {x: p.x, y: p.y, lx: this.cur.x, ly: this.cur.y, t0: e.t, vx: 0, vy: 0, vt: e.t};
    /* the cut close-up: a half can be pinched and pulled apart or pushed back */
    const piece = hit && hit.closest && hit.closest('#zoom.on .piece');
    if (piece){
      const off = new DOMMatrix(getComputedStyle(piece).transform).m41;
      this.mode = 'piece'; this.press.piece = piece; this.press.off0 = off;
      piece.classList.add('held'); piece.style.transform = `translateX(${off}px)`;
      return;
    }
    if (base && !APP().readOnlySeq()){
      this.mode = 'seq'; this.press.lastBase = base;
      this.mouse('mousedown', base, p.x, p.y);
      return;
    }
    /* the boundary between the 3D view and the panel: a pinch on its grip drags it */
    if (hit && hit.closest && hit.closest('#split') && APP().split){ this.mode = 'split'; APP().split.start(p.x); return; }
    /* and the line between the 3D view and the sequence, on its own grip */
    if (hit && hit.closest && hit.closest('#hsplit') && APP().hsplit){ this.mode = 'hsplit'; APP().hsplit.start(p.y); return; }
    /* bench view: a pinch on the mat is a pointer press there, the same call the mouse makes */
    if (window.BENCH && window.BENCH.active() && window.BENCH.wants(p.x, p.y)){
      this.mode = 'bench'; this.press.grabbed = window.BENCH.pointer('down', p.x, p.y);
      return;
    }
    if (this.overStage(p.x, p.y) && window.DNA3D){
      const pick = DNA3D.pick(p.x, p.y);
      if (stage === 'build' && pick === 'joint' && S.orient && !S.built){ this.mode = 'ligate'; this.hold = {kind: 'seal', progress: 0}; APP().say(Lx().hcHoldSeal); return; }
      if (stage === 'build' && pick === 'insert' && S.cutDone && !S.built){
        const r = DNA3D.dragInsert(p.x, p.y);
        if (r){ this.mode = 'insert'; return; }
      }
      this.mode = 'orbit';
      return;
    }
    const n = this.snapEl || this.elementAt(p.x, p.y);
    if (n && n.matches && n.matches(INTERACTIVE)){
      this.mode = 'press'; this.press.el = n; n.classList.add('h-press');
      this.setHover(n);
      return;
    }
    this.mode = 'scroll'; this.press.scroller = this.scroller(hit);
  }
  dragMove(e){
    if (!this.press) return;
    if (this.mode === 'press'){
      // a press that travels becomes a scroll of whatever it sits in, like a finger on a phone
      const sc = this.scroller(this.press.el);
      this.press.el.classList.remove('h-press');
      if (sc){ this.mode = 'scroll'; this.press.scroller = sc; } else { this.mode = 'void'; }
    }
    if (this.mode === 'scroll' && this.press.scroller){
      const sc = this.press.scroller;
      sc.scrollTop -= e.dy; sc.scrollLeft -= e.dx;
      this.trackV(e.t, e.dx, e.dy);
      this.targetsT = 0;
    }
  }
  up(e, S, stage){
    if (this.practice){ this.practiceUp(e); this.press = null; return; }
    if (this.mode === 'split'){ APP().split.end(); this.mode = null; this.press = null; return; }
    if (this.mode === 'hsplit'){ APP().hsplit.end(); this.mode = null; this.press = null; return; }
    if (this.mode === 'bench'){
      if (window.BENCH) window.BENCH.pointer(e.reason === 'lost' || e.reason === 'pause' ? 'cancel' : 'up', this.cur ? this.cur.x : e.x, this.cur ? this.cur.y : e.y);
      this.mode = null; this.press = null;
      return;
    }
    const mode = this.mode, pr = this.press;
    this.mode = null; this.press = null; this.hold = this.hold && this.hold.kind === 'seal' ? null : this.hold;
    if (!pr) return;
    if (pr.el) pr.el.classList.remove('h-press');
    const lost = e.reason === 'lost' || e.reason === 'pause';
    const cancel = e.reason === 'cancel' || e.reason === 'twohand';
    switch (mode){
      case 'press':
        if (e.click && !lost && !cancel){
          const n = this.elementAt(pr.x, pr.y);
          const el = pr.el.contains(n) || n === pr.el ? pr.el : (n && n.matches && n.matches(INTERACTIVE) ? n : null);
          if (el) this.clickEl(el, pr.x, pr.y);
        }
        return;
      case 'seq': {
        if (lost || cancel){ APP().cancelSeqDrag(); return; }
        const p = e.click ? {x: pr.x, y: pr.y} : this.at(e.ot);
        const hit = document.elementFromPoint(p.x, p.y);
        const b = (hit && hit.closest && hit.closest('#seqscroll .b')) || pr.lastBase;
        this.mouse('mouseup', b, p.x, p.y);
        return;
      }
      case 'scroll':
        if (!lost && !cancel && pr.scroller) this.flingScroll(pr.scroller, -pr.vx, -pr.vy);
        return;
      case 'orbit':
        if (!lost && !cancel) this.inertia(pr.vx, pr.vy);
        return;
      case 'insert': {
        const r = DNA3D.releaseInsert();
        if (r && r.fitted) this.clickSel(r.dir === 'reverse' ? '[data-fk="b-flip"]' : '[data-fk="b-fit"]');
        return;
      }
      case 'ligate': this.cancelLigate(); return;
      case 'piece': this.releasePiece(pr); return;
    }
  }
  /* let go of a half: brought together, sticky ends pair again and blunt ends drift apart */
  releasePiece(pr){
    const z = document.getElementById('zoom'), ps = [...z.querySelectorAll('.piece')];
    const L = ps.find(p => p.classList.contains('left')), R = ps.find(p => p.classList.contains('right'));
    if (!L || !R) return;
    // read where the halves are before the transition comes back on (it would report its start point)
    const off = p => new DOMMatrix(getComputedStyle(p).transform).m41;
    const oL = off(L), oR = off(R);
    ps.forEach(p => p.classList.remove('held'));
    const gap = oR - oL, sep = innerWidth <= 640 ? 10 : 16;
    if (gap < 12){
      const m = (oL + oR) / 2;
      if (z.dataset.ends === 'sticky'){ L.style.transform = R.style.transform = `translateX(${m}px)`; APP().note(Lx().hcRepair, 'good'); }
      else { L.style.transform = `translateX(${m - sep}px)`; R.style.transform = `translateX(${m + sep}px)`; APP().note(Lx().hcNoRepair, 'warn'); }
    }
    void pr;
  }
  cancelLigate(){ this.hold = null; if (this.mode === 'ligate') this.mode = 'void'; }
  endMode(reason){
    if (this.mode === 'bench' && window.BENCH) window.BENCH.pointer('cancel', this.cur ? this.cur.x : 0, this.cur ? this.cur.y : 0);
    if (this.mode === 'seq') APP().cancelSeqDrag();
    if (this.mode === 'split' && APP().split) APP().split.end();
    if (this.mode === 'hsplit' && APP().hsplit) APP().hsplit.end();
    if (this.mode === 'insert' && window.DNA3D) DNA3D.releaseInsert();
    if (this.mode === 'piece' && this.press) this.press.piece.classList.remove('held');
    if (this.press && this.press.el) this.press.el.classList.remove('h-press');
    this.mode = null; this.press = null; this.hold = null;
    void reason;
  }
  snip(e, S, stage){
    if (this.paused || !window.DNA3D) return;
    const p = this.at(e.ot);
    if (window.BENCH && window.BENCH.active() && window.BENCH.wants(p.x, p.y)){ window.BENCH.snipAt(p.x, p.y); return; }
    const pick = DNA3D.pick(p.x, p.y);
    const onMol = pick === 'plasmid' || pick === 'viral' || pick === 'insert';
    if (stage === 'ends'){
      if (!onMol){ APP().note(Lx().hcSnipHere, 'warn'); return; }
      this.clickSel('[data-fk="cut"]');
    } else if (stage === 'build' && !S.cutDone){
      if (!onMol){ APP().note(Lx().hcSnipHere, 'warn'); return; }
      this.clickSel('[data-fk="b-scissors"]');
    }
  }
  scroller(n){
    for (let el = n; el && el !== document.body; el = el.parentElement){
      const cs = getComputedStyle(el);
      if ((/(auto|scroll)/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + 1)
        || (/(auto|scroll)/.test(cs.overflowX) && el.scrollWidth > el.clientWidth + 1)) return el;
    }
    const se = document.scrollingElement;
    return se && se.scrollHeight > innerHeight + 1 ? se : null;
  }
  trackV(t, dx, dy){
    const pr = this.press; if (!pr) return;
    const dt = Math.max(16, t - (pr.vt || t)) / 1000; pr.vt = t;
    pr.vx = 0.6 * pr.vx + 0.4 * dx / dt; pr.vy = 0.6 * pr.vy + 0.4 * dy / dt;
  }
  stopMomentum(){ if (this.momentum){ cancelAnimationFrame(this.momentum); this.momentum = null; } }
  /* release with momentum: the content keeps the hand's speed and slows down; a new pinch catches it */
  flingScroll(sc, vx, vy){
    if (reducedMotion() || Math.hypot(vx, vy) < 120) return;
    let last = performance.now();
    const step = now => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      sc.scrollTop += vy * dt; sc.scrollLeft += vx * dt;
      const k = Math.pow(0.04, dt); vx *= k; vy *= k;
      this.targetsT = 0;
      this.momentum = Math.hypot(vx, vy) > 30 ? requestAnimationFrame(step) : null;
    };
    this.momentum = requestAnimationFrame(step);
  }
  inertia(vx, vy){
    if (reducedMotion() || Math.hypot(vx, vy) < 80 || !window.DNA3D) return;
    let last = performance.now();
    const step = now => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      DNA3D.orbit(vx * dt, vy * dt);
      const k = Math.pow(0.03, dt); vx *= k; vy *= k;
      this.momentum = Math.hypot(vx, vy) > 20 ? requestAnimationFrame(step) : null;
    };
    this.momentum = requestAnimationFrame(step);
  }
  mouse(type, el, x, y){
    if (!el) return;
    el.dispatchEvent(new MouseEvent(type, {bubbles: true, cancelable: true, view: window, clientX: x, clientY: y, button: 0, buttons: type === 'mouseup' ? 0 : 1}));
  }
  /* the generic click: the same events a mouse click sends, to whatever is under the cursor */
  clickEl(el, x, y){
    const r = el.getBoundingClientRect();
    x = x != null ? x : r.left + r.width / 2; y = y != null ? y : r.top + r.height / 2;
    const o = {bubbles: true, cancelable: true, view: window, clientX: x, clientY: y, button: 0};
    try { el.dispatchEvent(new PointerEvent('pointerdown', {...o, pointerType: 'mouse', isPrimary: true})); } catch (e){}
    el.dispatchEvent(new MouseEvent('mousedown', {...o, buttons: 1}));
    try { el.dispatchEvent(new PointerEvent('pointerup', {...o, pointerType: 'mouse', isPrimary: true})); } catch (e){}
    el.dispatchEvent(new MouseEvent('mouseup', o));
    el.click();
    this.targetsT = 0;
  }
  clickSel(sel){ const b = document.querySelector(sel); if (b && !b.disabled){ b.scrollIntoView({block: 'nearest'}); this.clickEl(b); return true; } return false; }

  /* ---------- the lens over the sequence ---------- */
  lensUpdate(){
    const b = this.base;
    if (!b || !this.visible){ this.lens.classList.remove('on'); this.lensPos = null; return; }
    const pos = +b.dataset.pos;
    // +-7 bases where there is room, fewer on a phone so the lens never leaves the screen (each cell is 32px)
    const span = clamp(Math.floor((innerWidth - 48) / 64 - 0.5), 3, 7);
    const key = b.parentElement.parentElement.parentElement.childElementCount + b.className + span;
    if (this.lensPos !== pos || this.lensMarks !== key){
      this.lensPos = pos; this.lensMarks = key;
      const sc = document.getElementById('seqscroll');
      let cells = '';
      for (let p = pos - span; p <= pos + span; p++){
        const n = sc.querySelector(`.b[data-pos="${p}"]`);
        if (!n){ cells += '<span class="lc" style="visibility:hidden"></span>'; continue; }
        const mk = n.classList.contains('mk');
        const bg = n.style.background || getComputedStyle(n).backgroundColor;
        cells += `<span class="lc${mk ? ' mk' : ''}${p === pos ? ' on' : ''}" style="background:${bg}">${n.textContent}</span>`;
      }
      this.lens.innerHTML = `<div class="lr">${cells}</div><div class="lp">${'<b>' + pos + '</b>'}</div>`;
    }
    this.lens.classList.add('on');
    const w = this.lens.offsetWidth || 480, h = this.lens.offsetHeight || 80;
    const r = b.getBoundingClientRect();
    let left = clamp(r.left + r.width / 2 - w / 2, 8, innerWidth - w - 8);
    let top = r.top - h - 18;
    if (top < 8) top = r.bottom + 18;
    this.lens.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
  }

  /* ---------- drawing, every animation frame ---------- */
  paint(now){
    this.raf = requestAnimationFrame(this.paint.bind(this));
    const c = this.cursor;
    const show = this.visible && this.cur && !this.paused;
    c.classList.toggle('on', !!show);
    // joins to hold, in Build step 3
    const S = APP().S, j = (APP().stageId() === 'build' && S.orient && !S.built && window.DNA3D && DNA3D.joints) ? DNA3D.joints() : [];
    this.joins.forEach((n, i) => { n.hidden = !j[i]; if (j[i]) n.style.transform = `translate(${Math.round(j[i].x)}px, ${Math.round(j[i].y)}px)`; });
    if (!show) return;
    // the cursor eases onto the latest hand position within a frame or two (inference is 15 to 30 Hz)
    const dt = Math.min(0.1, (now - (this.lastPaint || now)) / 1000); this.lastPaint = now;
    const k = reducedMotion() ? 1 : 1 - Math.exp(-dt / 0.028);
    this.draw.x += (this.cur.x - this.draw.x) * k; this.draw.y += (this.cur.y - this.draw.y) * k;
    if (Math.hypot(this.cur.x - this.draw.x, this.cur.y - this.draw.y) > 400){ this.draw.x = this.cur.x; this.draw.y = this.cur.y; }
    c.style.transform = `translate3d(${this.draw.x.toFixed(1)}px, ${this.draw.y.toFixed(1)}px, 0)`;
    const st = this.cursorState, E = this.el;
    const glyph = this.mode === 'grab' || st.grabbing ? 'fist' : st.scissors ? 'scissors' : this.mode === 'insert' ? 'hand' : null;
    E.glyphs.style.display = glyph ? '' : 'none';
    E.fist.style.display = glyph === 'fist' ? '' : 'none';
    E.scissors.style.display = glyph === 'scissors' ? '' : 'none';
    E.hand.style.display = glyph === 'hand' ? '' : 'none';
    const pressed = st.pressed && !glyph;
    const r = 15 - 7 * clamp(st.closeness || 0, 0, 1);
    E.ring.setAttribute('r', r.toFixed(1)); E.halo.setAttribute('r', r.toFixed(1));
    E.ring.style.display = E.halo.style.display = (pressed || glyph) ? 'none' : '';
    E.dot.style.display = pressed ? '' : 'none';
    const hp = this.hold ? this.hold.progress : 0;
    E.prog.style.display = this.hold ? '' : 'none';
    E.prog.setAttribute('stroke-dashoffset', (150.8 * (1 - hp)).toFixed(1));
  }

  /* ---------- first-run practice: three dots, which also calibrate the pinch ---------- */
  /* step 0, posture: elbows on the desk, forearms up, screen tilted until both hands sit in the box.
     It moves on by itself once both hands are in the box for half a second (or one hand for 3 s), or on Continue. */
  startPractice(done){
    const L = Lx(), ico = window.APP.ico;
    const ov = document.createElement('div');
    ov.id = 'hcPractice';
    ov.innerHTML = `<div class="card tilt" role="dialog" aria-labelledby="hcTiltH"><h2 id="hcTiltH">${L.hcTiltH}</h2><p>${L.hcTiltHow}</p>
      <canvas class="tiltcv" width="368" height="276" aria-hidden="true"></canvas>
      <p class="cnt" aria-live="polite"></p>
      <div class="tiltacts"><button class="btn pri" type="button" data-a="next">${ico('arrow')}<span>${L.hcTiltNext}</span></button>
      <button class="quiet" type="button" data-a="skip">${ico('x')}<span>${L.hcSkip}</span></button></div></div>`;
    document.body.appendChild(ov);
    const cv = ov.querySelector('.tiltcv');
    this.practice = {ov, i: 0, done, t0: performance.now(), stage: 'tilt', cv, cx: cv.getContext('2d'), inBox: 0, since: null, n: -1};
    this.engine.setThresholds({down: 0.4, up: 0.55});
    ov.querySelector('[data-a="next"]').onclick = () => this.practiceDots('button');
    ov.querySelector('[data-a="skip"]').onclick = () => this.endPractice(false);
    ov.querySelector('[data-a="next"]').focus({preventScroll: true});
    this.tiltCount(0);
  }
  tiltCount(n){
    const p = this.practice; if (!p || p.n === n) return;
    p.n = n;
    p.ov.querySelector('.cnt').textContent = n >= 2 ? Lx().hcTiltOk : Lx().hcTiltCount(n);
  }
  tiltTick(frame){
    // timed from when the student sees the count: with the camera, the first result can arrive seconds after
    // its frame was taken (the model warming up), so the page clock is used; synthetic frames keep their own time
    const p = this.practice, b = this.engine.cfg.box, t = this.opts.source === 'camera' ? performance.now() : frame.t;
    // in place: the fingertips (the cursor point) inside the box, and the whole hand inside the picture
    const n = (frame.hands || []).filter(h => {
      const L = h.landmarks; if (!L || L.length !== 21) return false;
      const mx = 1 - (L[4].x + L[8].x) / 2, my = (L[4].y + L[8].y) / 2;
      return mx >= b.x0 && mx <= b.x1 && my >= b.y0 && my <= b.y1 && L.every(p => p.x > 0.01 && p.x < 0.99 && p.y > 0.01 && p.y < 0.99);
    }).length;
    this.tiltCount(Math.min(2, n));
    const want = n >= 2 ? 500 : n === 1 ? 3000 : Infinity;
    if (n !== p.inBox){ p.inBox = n; p.since = t; }
    if (p.since != null && t - p.since >= want) this.practiceDots(n >= 2 ? 'two hands' : 'one hand');
  }
  practiceDots(why){
    const p = this.practice; if (!p || p.stage !== 'tilt') return;
    const L = Lx();
    p.stage = 'dots'; p.cx = null; this.tiltWhy = why; this.setHover(null);
    const pts = [[0.26, 0.42], [0.74, 0.42], [0.5, 0.74]];
    p.ov.innerHTML = `<div class="card" role="dialog" aria-labelledby="hcPracticeH"><h2 id="hcPracticeH">${L.hcPracticeH}</h2><p>${L.hcPracticeHow}</p>
      <p class="cnt" aria-live="polite"></p><div class="quietrow bare"><button class="quiet" type="button">${window.APP.ico('arrow')}<span>${L.hcSkip}</span></button></div></div>`
      + pts.map((q, i) => `<div class="pdot" data-i="${i}" style="left:${q[0] * 100}%;top:${q[1] * 100}%"${i ? ' hidden' : ''}>${i + 1}</div>`).join('');
    p.ov.querySelector('.quiet').onclick = () => this.endPractice(false);
    this.practiceCount();
  }
  practiceCount(){ const p = this.practice; if (p) p.ov.querySelector('.cnt').textContent = Lx().hcDot(Math.min(3, p.i + 1)); }
  practiceDot(){ const p = this.practice; return p ? p.ov.querySelector(`.pdot[data-i="${p.i}"]`) : null; }
  practiceMove(){
    if (this.practice && this.practice.stage === 'tilt'){
      const btn = this.practice.ov.querySelector('[data-a="next"]');
      if (btn && this.cur){ const r = btn.getBoundingClientRect(); this.setHover(this.cur.x >= r.left && this.cur.x <= r.right && this.cur.y >= r.top && this.cur.y <= r.bottom ? btn : null); }
      return;
    }
    const d = this.practiceDot(); if (!d || !this.cur) return;
    const r = d.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const over = Math.hypot(this.cur.x - cx, this.cur.y - cy) < 52;
    d.classList.toggle('over', over);
    const ratio = this.engine.state().ratio;
    if (ratio != null){
      if (this.engine.state().pressed) this.cal.curMin = Math.min(this.cal.curMin, ratio);
      else if (ratio > 0.6) { this.cal.open.push(ratio); if (this.cal.open.length > 200) this.cal.open.shift(); }
    }
  }
  practiceUp(e){
    /* any pinch that was let go counts, a click or a short drag: the practice is for finding the pinch, and a
       hand that drifts a little while pinching must not be ignored. Where it closed or where it opened may be on target */
    const letGo = e.reason === 'release' || e.click;
    const pr = this.press, near = (cx, cy, rad) => Math.hypot(e.x - cx, e.y - cy) <= rad || (pr && Math.hypot(pr.x - cx, pr.y - cy) <= rad);
    if (this.practice && this.practice.stage === 'tilt'){
      const btn = this.practice.ov.querySelector('[data-a="next"]');
      if (btn && letGo){
        const r = btn.getBoundingClientRect(), on = (x, y) => x >= r.left - 8 && x <= r.right + 8 && y >= r.top - 8 && y <= r.bottom + 8;
        if (on(e.x, e.y) || (pr && on(pr.x, pr.y))){ this.setHover(null); this.practiceDots('pinch'); }
      }
      return;
    }
    const d = this.practiceDot(); if (!d) return;
    d.classList.remove('press');
    if (!letGo) return;
    const r = d.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    if (!near(cx, cy, 60)) return;
    if (this.cal.curMin < 1e8) this.cal.mins.push(this.cal.curMin);
    d.classList.add('done'); d.innerHTML = window.APP.ico('check');
    const p = this.practice;
    p.i++;
    const nx = this.practiceDot();
    if (nx){ nx.hidden = false; this.practiceCount(); }
    else {
      p.ov.querySelector('.cnt').textContent = Lx().hcPracticeDone;
      setTimeout(() => this.endPractice(true), 900);
    }
  }
  endPractice(calibrated){
    const p = this.practice; if (!p) return;
    this.practice = null;
    p.ov.remove();
    const med = a => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[Math.floor(b.length / 2)] : null; };
    let th = {down: ENGINE_DEFAULTS.pinchDown, up: ENGINE_DEFAULTS.pinchUp};
    const m = med(this.cal.mins), o = med(this.cal.open);
    if (calibrated && m != null && o != null && o > m + 0.3){
      /* between this student's closed and open pinch, nearer to closed, never looser than 0.38 */
      const down = clamp(m + 0.2 * (o - m), 0.15, 0.38);
      th = {down, up: clamp(down + Math.max(0.12, 0.15 * (o - m)), down + 0.1, 0.6)};
    }
    this.engine.setThresholds(th);
    saveSettings(th);
    if (p.done) p.done(th);
  }
}

/* ============================== module API ============================== */
let ui = null, source = null, hiddenTimer = null, on = false, srcKind = null, slowNoted = false;
export const isOn = () => on;
function onVisibility(){
  if (!on || srcKind !== 'camera') return;
  if (document.hidden){
    clearTimeout(hiddenTimer);
    // the camera stops when the tab has been hidden for a few seconds; it comes back with the tab
    hiddenTimer = setTimeout(() => { if (source){ source.stop(); source.suspended = true; } }, 3000);
  } else {
    clearTimeout(hiddenTimer);
    if (source && source.suspended){ source.suspended = false; source.start(ui.video).catch(() => disable()); }
  }
}
function onPageHide(){ if (on) disable(); }

function consent(){
  return new Promise(resolve => {
    const L = Lx(), ico = window.APP.ico;
    const d = document.createElement('dialog');
    d.id = 'hcConsent';
    d.setAttribute('aria-labelledby', 'hcConsentH');
    d.innerHTML = `<h2 id="hcConsentH">${ico('hand')}<span>${L.hcConsentH}</span></h2>
      <ul>${L.hcConsent.map(t => `<li>${ico('check')}<span>${t}</span></li>`).join('')}</ul>
      <p class="next">${L.hcConsentNext}</p>
      <div class="acts one"><button class="btn pri" type="button" data-a="yes">${ico('camera')}<span>${L.hcStart}</span></button>
      <button class="btn" type="button" data-a="no">${ico('x')}<span>${L.hcNotNow}</span></button></div>`;
    document.body.appendChild(d);
    const close = v => { d.close(); d.remove(); resolve(v); };
    d.querySelector('[data-a="yes"]').onclick = () => close(true);
    d.querySelector('[data-a="no"]').onclick = () => close(false);
    d.addEventListener('cancel', ev => { ev.preventDefault(); close(false); });
    d.showModal();
    d.querySelector('[data-a="yes"]').focus();
  });
}

export async function enable(opts = {}){
  if (on) return state();
  srcKind = opts.source === 'synthetic' ? 'synthetic' : 'camera';
  const first = srcKind === 'camera' && !loadSettings();
  if (first && !(await consent())) return state();
  ui = new HandUI({source: srcKind, thresholds: opts.thresholds});
  ui.mount();
  on = true;
  window.APP.paintHands();
  if (srcKind === 'camera'){
    ui.loading = true; ui.paintStatus();
    source = new HandSource(frame => { if (on) ui.frame(frame); }, kind => {
      if (!on) return;
      if (kind === 'slow'){ if (window.DNA3D && DNA3D.quality) DNA3D.quality(true); if (!slowNoted){ slowNoted = true; window.APP.note(Lx().hcSlow); } }
      if (kind === 'fast'){ if (window.DNA3D && DNA3D.quality) DNA3D.quality(false); }
      if (kind === 'dark' || kind === 'light'){ ui.light = kind; ui.paintStatus(); }
      if (kind === 'backlit' || kind === 'frontlit'){ ui.backlit = kind === 'backlit'; ui.paintStatus(); }
      if (kind === 'fail'){ window.APP.note(Lx().hcLoadFail); disable(); }
    }, {delegate: opts.delegate, worker: opts.worker});
    try { await source.start(ui.video); }
    catch (e){ disable(); throw e; }
    ui.loading = false; ui.paintStatus();
    document.addEventListener('visibilitychange', onVisibility);
    addEventListener('pagehide', onPageHide);
  }
  if (first || opts.practice){
    await new Promise(r => ui.startPractice(r));
    window.APP.guide(true);
  }
  return state();
}
export function disable(){
  if (!on && !ui) return;
  on = false;
  clearTimeout(hiddenTimer);
  document.removeEventListener('visibilitychange', onVisibility);
  removeEventListener('pagehide', onPageHide);
  if (source){ source.dispose(); source = null; }
  if (ui){ ui.unmount(); ui = null; }
  window.APP.paintHands();
}
export function feed(frame){ return on && ui ? ui.frame(frame) : null; }
export function onRender(){
  if (!ui || !on) return;
  ui.targetsT = 0; ui.lensPos = null;
  if (ui.hoverEl && !document.contains(ui.hoverEl)) ui.hoverEl = null;
  if (ui.tile && !document.contains(ui.tile)) document.getElementById('stage').appendChild(ui.tile);
  ui.paintTile();
  ui.fitTile();
}
export function state(){
  return {
    on, source: srcKind, loaded: true,
    paused: ui ? ui.paused : false, visible: ui ? ui.visible : false,
    cursor: ui && ui.cur ? {x: ui.cur.x, y: ui.cur.y} : null,
    mode: ui ? ui.mode : null, practice: !!(ui && ui.practice), practiceStage: ui && ui.practice ? ui.practice.stage : null, tiltWhy: ui ? ui.tiltWhy || null : null,
    hover: ui && ui.hoverEl ? (ui.hoverEl.dataset.fk || ui.hoverEl.id || ui.hoverEl.className || ui.hoverEl.tagName) : null,
    base: ui && ui.base ? +ui.base.dataset.pos : null,
    hold: ui && ui.hold ? {...ui.hold} : null,
    engine: ui ? ui.engine.state() : null,
    frame: ui && ui.lastFrame ? {hands: ui.lastFrame.hands.length,
      gesture: ui.lastFrame.hands[0] ? ui.lastFrame.hands[0].gesture : null,
      score: ui.lastFrame.hands[0] ? +(+ui.lastFrame.hands[0].score).toFixed(2) : null} : null,
    camera: !!(source && source.stream && source.stream.getTracks().some(t => t.readyState === 'live')),
    stats: source ? {inferMs: +source.ms.toFixed(1), fps: +source.fps.toFixed(1), delegate: source.delegate, where: source.where,
      numHands: source.numHands, slow: source.slow, probe: source.probe} : null,
  };
}
