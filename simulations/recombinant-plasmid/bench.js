/* Bench view for the Cut and Build steps: the student works on the DNA itself, like the paper strips of
   PLTW 1.4.2, with scissors (the restriction enzyme) and tape (ligase). Loaded only when the student turns
   the bench on. It draws with the page's own three.js renderer (one WebGL context), in its own group and
   camera, and records progress only through the page's existing paths (showCut, fit, the build actions).

   The rules live in bench-model.js: pieces are columns of bases; a cut falls where the enzyme really cuts
   each strand; ends join only when every base is in register. Nothing pulls pieces together at a distance. */
import * as THREE from 'three';
import * as M from './bench-model.js';

const STORE = 'recdna.bench.v1';
const CW = 64, ROW = 58, GAPY = 30, PADY = 26;            // texture pixels: one column, one strand row, the gap, margins
const TEX_H = PADY + ROW + GAPY + ROW + PADY;              // 198 px
const PH = TEX_H / CW;                                     // piece height in world units (1 unit = 1 column)
const WOBBLE_S = 3, BREAK_S = 0.12, TAPE_MS = 700, BLUNT_S = 0.45;
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

let host = null, APP = null, D = null, L = () => APP.L();
let group = null, cam = null, mat = null, dom = null, on = false;
let pieces = [], joints = new Map(), ring = null, handsG = null, handMeshes = [], shadowTex = null;
let sc = null;               // the scenario: {kind: 'cut'|'build', enz, ...}
let tool = null, drag = null, hold = null, hover = null, dirty = true, lastPtr = null, lastSay = '';
let form = 'strip';
const settings = () => { try { return JSON.parse(localStorage.getItem(STORE) || 'null') || {}; } catch (e){ return {}; } };
const saveSettings = o => { try { localStorage.setItem(STORE, JSON.stringify(Object.assign(settings(), o))); } catch (e){} };

/* ============================== colours ============================== */
function theme(){
  const light = !!APP.S.light;
  return light ? {
    /* paper, ink and graphite: the light theme's lab notebook */
    bench: '#efe9de', grid: 'rgba(120,100,70,.10)', tile: '#fcfaf4', tileLine: 'rgba(110,95,75,.32)', ink: '#152131', dim: '#576372',
    rail: '#5a5249', railFar: 'rgba(90,82,73,.36)', tick: 'rgba(60,50,40,.5)', pair: '#1f7d77', bad: '#aa342e', ov: '#9a6a12', handle: '#7d6f5f', tape: 'rgba(240,200,90,.72)',
    region: {backbone: '#ebe4d7', ori: '#dbe7ef', amp: '#d9ebe2', flank: '#ece6dc', promoter: '#e1e0f1', gene: '#f6ecc6'},
    regionHi: {backbone: '#6b6157', ori: '#2a83bc', amp: '#1f906f', flank: '#9a9185', promoter: '#464cb2', gene: '#b39226'},
    hand: 0x8a6e5a, handPrimary: 0x1b3d62,
  } : {
    bench: '#0f1521', grid: 'rgba(150,170,210,.07)', tile: '#1c2436', tileLine: 'rgba(190,205,235,.22)', ink: '#eef2fb', dim: '#9aa7c4',
    rail: '#8f9bb6', railFar: 'rgba(143,155,182,.38)', tick: 'rgba(210,220,240,.5)', pair: '#27998d', bad: '#c8432e', ov: '#e6dccb', handle: '#7f8aa3', tape: 'rgba(255,214,102,.7)',
    region: {backbone: '#222b3e', ori: '#1d3350', amp: '#1b3a33', flank: '#232a3a', promoter: '#2c2552', gene: '#3a351c'},
    regionHi: {backbone: '#7f8aa3', ori: '#4aa3ff', amp: '#3ddc97', flank: '#5a6480', promoter: '#7c5cff', gene: '#ffd93d'},
    hand: 0xc8b4a4, handPrimary: 0xece4d2,
  };
}
const enzColor = e => (APP.S.light && e.lc) ? e.lc : e.color;

/* ============================== drawing a piece ============================== */
/* where each strand starts and ends, as shown */
function strandEnds(cols){
  const first = k => cols.findIndex(x => x[k]), last = k => { for (let i = cols.length - 1; i >= 0; i--) if (cols[i][k]) return i; return -1; };
  return {firstT: first('t'), lastT: last('t'), firstB: first('b'), lastB: last('b')};
}
function drawPiece(v){
  const p = v.piece, cols = p.cols(), n = cols.length, T = theme();
  const c = v.canvas || (v.canvas = document.createElement('canvas'));
  c.width = (n + 2) * CW; c.height = TEX_H;
  const g = c.getContext('2d');
  g.clearRect(0, 0, c.width, c.height);
  const y0 = PADY, y1 = PADY + ROW + GAPY, cx = i => (i + 1) * CW + CW / 2;
  const enz = sc.enz, sites = new Set();
  for (const s of p.siteCols(enz)) for (let j = 0; j < enz.site.length; j++) sites.add(s + j);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  let tagY = {t: () => y0 + ROW / 2, b: () => y1 + ROW / 2};
  if (form === 'helix') tagY = drawHelix(g, v, cols, T, cx, sites);
  else {
    cols.forEach((col, i) => {
      if (col.mid){
        // the compressed middle, drawn once from its first column as shown (turned round, it runs the other way)
        if (i > 0 && cols[i - 1].mid) return;
        let k = i; while (k + 1 < n && cols[k + 1].mid) k++;
        const w = (k - i + 1) * CW, x = cx(i) - CW / 2;
        const a = M.regionOf(p.mol, p.rev ? col.to : col.from), b = M.regionOf(p.mol, p.rev ? col.from : col.to);
        for (const y of [y0, y1]){
          const grd = g.createLinearGradient(x, 0, x + w, 0);
          grd.addColorStop(0, T.region[a]); grd.addColorStop(1, T.region[b]);
          g.fillStyle = grd; round(g, x + 3, y, w - 6, ROW, 9); g.fill();
          g.strokeStyle = T.tileLine; g.lineWidth = 2; g.stroke();
        }
        g.fillStyle = T.dim; g.font = '600 24px ui-sans-serif, system-ui, sans-serif';
        g.fillText(L().bnMid(col.to - col.from + 1), x + w / 2, y0 + ROW / 2);
        g.fillText('· · ·', x + w / 2, y1 + ROW / 2);
        return;
      }
      for (const [ch, y] of [[col.t, y0], [col.b, y1]]){
        if (!ch) continue;
        const single = !(col.t && col.b);
        g.fillStyle = single ? 'rgba(0,0,0,0)' : T.region[col.k] || T.tile;
        round(g, cx(i) - CW / 2 + 3, y, CW - 6, ROW, 9);
        if (!single) g.fill();
        if (sites.has(i)){ g.lineWidth = 4; g.strokeStyle = enzColor(enz); g.setLineDash([]); g.stroke(); }
        else if (single){ g.lineWidth = 3; g.strokeStyle = T.ov; g.setLineDash([8, 6]); g.stroke(); g.setLineDash([]); }
        else { g.lineWidth = 2; g.strokeStyle = T.tileLine; g.stroke(); }
        g.fillStyle = single ? T.ov : T.ink;
        g.font = '700 38px ui-monospace, SFMono-Regular, Menlo, monospace';
        g.fillText(ch, cx(i), y + ROW / 2 + 2);
      }
      // the base pairs inside a piece
      if (col.t && col.b){
        g.strokeStyle = T.tick; g.lineWidth = 3;
        g.beginPath(); g.moveTo(cx(i) - 6, y0 + ROW + 6); g.lineTo(cx(i) - 6, y1 - 6); g.moveTo(cx(i) + 6, y0 + ROW + 6); g.lineTo(cx(i) + 6, y1 - 6); g.stroke();
      }
    });
    // backbones: one rail per strand, ending where the strand ends (a cut shows as the rail stopping)
    for (const [key, y] of [['t', y0 - 7], ['b', y1 + ROW + 7]]){
      const idx = cols.map((col, i) => col[key] ? i : -1).filter(i => i >= 0);
      if (!idx.length) continue;
      g.strokeStyle = T.rail; g.lineWidth = 5; g.lineCap = 'round';
      g.beginPath(); g.moveTo(cx(idx[0]) - CW / 2 + 6, y); g.lineTo(cx(idx[idx.length - 1]) + CW / 2 - 6, y); g.stroke();
    }
  }
  /* 5' and 3' at each strand's end. Where another piece touches that end the tags would sit on its bases,
     so they are left out until the pieces are apart again */
  const e = strandEnds(cols), touch = v.touch || {};
  g.font = '700 26px ui-sans-serif, system-ui, sans-serif'; g.fillStyle = T.dim;
  const lab = (txt, i, y, side) => g.fillText(txt, cx(i) + side * (CW * 0.72), y);
  if (!touch.l){ lab("5′", e.firstT, tagY.t(e.firstT), -1); lab("3′", e.firstB, tagY.b(e.firstB), -1); }
  if (!touch.r){ lab("3′", e.lastT, tagY.t(e.lastT), 1); lab("5′", e.lastB, tagY.b(e.lastB), 1); }
  // a fade where the molecule goes on beyond the view
  for (const [side, kind] of [['l', p.endL], ['r', p.endR]]){
    if (kind !== 'cont' && kind !== 'ring' && kind !== 'mol') continue;
    const x = side === 'l' ? 0 : c.width - CW;
    const grd = g.createLinearGradient(side === 'l' ? x : x + CW, 0, side === 'l' ? x + CW : x, 0);
    grd.addColorStop(0, T.bench); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(x, 0, CW, TEX_H);
    if (kind !== 'mol'){ g.fillStyle = T.dim; g.font = '700 30px ui-sans-serif, system-ui, sans-serif'; g.fillText('…', x + CW / 2, TEX_H / 2); }
  }
  if (v.tex){ v.tex.needsUpdate = true; }
  else { v.tex = new THREE.CanvasTexture(c); v.tex.colorSpace = THREE.SRGBColorSpace; v.tex.anisotropy = 4; }
  if (v.mesh){ v.mesh.geometry.dispose(); v.mesh.geometry = new THREE.PlaneGeometry(n + 2, PH); }
}
/* The helix, drawn as a right-handed double helix seen from the side, ten base pairs a turn, like the 3D view:
   the angle grows to the right, each strand's near half is drawn over the far half (which is thinner and
   dimmer), with a gap cut round it where it crosses. Pieces of one molecule meet in phase, because the
   angle follows the base numbers. Single-stranded letters sit in two fixed rows: top strand above, bottom
   strand below, so a paired join reads as two rows. Returns where each strand's end tag goes. */
function drawHelix(g, v, cols, T, cx, sites){
  const n = cols.length, mid = TEX_H / 2, A = 44;
  const p0 = cols.find(col => col.p != null), i0 = cols.indexOf(p0);
  const off = p0 ? (v.piece.rev ? -p0.p - i0 : p0.p - i0) : 0;
  const ang = x => 2 * Math.PI * (x + off) / 10;
  const yOf = (sgn, x) => mid - sgn * A * Math.cos(ang(x));
  const segs = [];
  for (const [key, sgn] of [['t', 1], ['b', -1]]){
    for (let i = 0; i < n; i++){
      if (!cols[i][key]) continue;
      for (let s = -0.5; s < 0.5 - 1e-9; s += 0.125){
        const xa = i + s, xb = i + s + 0.125;
        segs.push({x1: cx(i) + s * CW, y1: yOf(sgn, xa), x2: cx(i) + (s + 0.125) * CW, y2: yOf(sgn, xb), z: sgn * Math.sin(ang((xa + xb) / 2))});
      }
    }
  }
  const path = (near) => { g.beginPath(); for (const s of segs) if ((s.z >= 0) === near){ g.moveTo(s.x1, s.y1); g.lineTo(s.x2, s.y2); } };
  g.lineCap = 'round';
  path(false); g.strokeStyle = T.railFar; g.lineWidth = 6; g.stroke();
  cols.forEach((col, i) => {
    if (!(col.t && col.b)) return;
    g.strokeStyle = sites.has(i) ? enzColor(sc.enz) : T.regionHi[col.k] || T.rail; g.lineWidth = sites.has(i) ? 7 : 5;
    g.beginPath(); g.moveTo(cx(i), yOf(1, i)); g.lineTo(cx(i), yOf(-1, i)); g.stroke();
  });
  path(true); g.strokeStyle = T.bench; g.lineWidth = 17; g.stroke();
  path(true); g.strokeStyle = T.rail; g.lineWidth = 10; g.stroke();
  // single-stranded bases: top strand's above the helix, bottom strand's below
  g.font = '700 32px ui-monospace, SFMono-Regular, Menlo, monospace'; g.fillStyle = T.ov;
  cols.forEach((col, i) => {
    if (col.mid || (col.t && col.b)) return;
    if (col.t) g.fillText(col.t, cx(i), 21);
    if (col.b) g.fillText(col.b, cx(i), TEX_H - 19);
  });
  // the compressed middle keeps its label, above the helix
  const m = cols.findIndex(col => col.mid);
  if (m >= 0){
    let k = m; while (k + 1 < n && cols[k + 1].mid) k++;
    g.fillStyle = T.dim; g.font = '600 24px ui-sans-serif, system-ui, sans-serif';
    g.fillText(L().bnMid(cols[m].to - cols[m].from + 1), (cx(m) + cx(k)) / 2, 21);
  }
  // end tags beside each strand's end, kept apart if the two strands cross there
  const tag = (sgn, i) => {
    const yt = yOf(1, i), yb = yOf(-1, i);
    if (Math.abs(yt - yb) < 34) return sgn > 0 ? mid - 18 : mid + 18;
    return clamp(sgn > 0 ? yt : yb, 30, TEX_H - 30);
  };
  return {t: i => tag(1, i), b: i => tag(-1, i)};
}
function round(g, x, y, w, h, r){
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

/* ============================== piece views ============================== */
function addPiece(piece, x, y, o = {}){
  const v = {piece, x, y, tx: x, ty: y, restX: o.restX ?? x, restY: o.restY ?? y, fade: o.fade || 1, wob: 0, lane: o.lane ?? y,
    draggable: o.draggable !== false, leftover: !!o.leftover};
  drawPiece(v);
  v.mesh = new THREE.Mesh(new THREE.PlaneGeometry(piece.n + 2, PH),
    new THREE.MeshBasicMaterial({map: v.tex, transparent: true, depthWrite: false}));
  v.mesh.renderOrder = 2;
  v.handle = makeHandle();
  group.add(v.mesh, v.handle);
  pieces.push(v);
  place(v);
  updateTouch();
  return v;
}
function removePiece(v){
  group.remove(v.mesh, v.handle);
  v.mesh.geometry.dispose(); v.mesh.material.dispose(); v.tex.dispose();
  pieces = pieces.filter(q => q !== v);
  for (const [k, j] of joints) if (j.A === v || j.B === v){ dropJointMesh(j); joints.delete(k); }
}
let handleTex = null;
function makeHandle(){
  if (!handleTex){
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.arc(64, 64, 54, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(20,30,50,.55)';
    for (const dx of [-20, 0, 20]) for (const dy of [-12, 12]){ g.beginPath(); g.arc(64 + dx, 64 + dy, 7, 0, Math.PI * 2); g.fill(); }
    handleTex = new THREE.CanvasTexture(c); handleTex.colorSpace = THREE.SRGBColorSpace;
  }
  const m = new THREE.Mesh(new THREE.CircleGeometry(0.62, 32), new THREE.MeshBasicMaterial({map: handleTex, transparent: true, depthWrite: false}));
  m.renderOrder = 3;
  return m;
}
/* the handle sits back from the end that joins, so two hands holding two pieces stay well apart */
function handleCol(v){
  const p = v.piece, n = p.n;
  if (p.endL === 'real' && p.endR === 'real') return (n - 1) / 2;
  if (p.endR === 'real') return Math.min(n - 1, Math.max(0, n - 1 - Math.max(6, Math.round(n * 0.6))));
  if (p.endL === 'real') return Math.max(0, Math.min(n - 1, Math.max(6, Math.round(n * 0.6))));
  return (n - 1) / 2;
}
function place(v){
  const n = v.piece.n;
  v.mesh.position.set(v.x + (n - 1) / 2, v.y + v.wob, 0.1);
  v.mesh.material.opacity = v.fade;
  v.handle.position.set(v.x + handleCol(v), v.y + v.wob - PH / 2 - 0.75, 0.15);
  v.handle.visible = v.draggable && !v.leftover && !v.sealedTo;
  dirty = true;
}
const handleWorld = v => ({x: v.x + handleCol(v), y: v.y - PH / 2 - 0.75});

/* ============================== joints: pairing, wobble, drift, tape ============================== */
const jkey = (A, B) => A.piece.id + '|' + B.piece.id;
function contactOf(A, B){
  if (Math.abs(A.y - B.y) > 0.45) return null;
  const ax = Math.round(A.x), bx = Math.round(B.x);
  if (Math.abs(A.x - ax) > 0.3 || Math.abs(B.x - bx) > 0.3) return null;
  const c = M.contact(A.piece, ax, B.piece, bx);
  return c.state === 'apart' || c.state === 'clash' ? null : c;
}
/* recompute every joint after a move: who touches whom, and how */
function refreshJoints(){
  const live = new Set();
  for (const A of pieces) for (const B of pieces){
    if (A === B || A.leftover || B.leftover) continue;
    if (A.x >= B.x) continue;
    const c = contactOf(A, B);
    if (!c) continue;
    const k = jkey(A, B); live.add(k);
    let j = joints.get(k);
    if (!j){ j = {A, B, sealed: false, t: 0, broken: 0, timer: null, held: false}; joints.set(k, j); }
    if (j.state !== c.state || j.pairs.length !== c.pairs.length){ j.state = c.state; j.pairs = c.pairs; j.redraw = true; }
    j.w = Math.round(B.x) + (B.piece.cols().findIndex(x => x.t || x.b));
  }
  for (const [k, j] of joints) if (!live.has(k) && !j.sealed){ dropJointMesh(j); joints.delete(k); }
}
function drawJoint(j){
  const T = theme(), pairs = j.pairs || [];
  const ws = pairs.map(p => p.w);
  const lo = ws.length ? Math.min(...ws) : j.w - 1, hi = ws.length ? Math.max(...ws) : j.w;
  const n = hi - lo + 1;
  const c = j.canvas || (j.canvas = document.createElement('canvas'));
  c.width = (n + 2) * CW; c.height = TEX_H;
  const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height);
  const y0 = PADY, y1 = PADY + ROW + GAPY;
  const live = j.sealed ? pairs.length : Math.max(0, pairs.length - j.broken);
  pairs.forEach((p, i) => {
    if (i >= live) return;
    const x = (p.w - lo + 1) * CW + CW / 2;
    g.strokeStyle = p.ok ? T.pair : T.bad; g.lineWidth = 5;
    g.beginPath(); g.moveTo(x - 7, y0 + ROW + 5); g.lineTo(x - 7, y1 - 5); g.moveTo(x + 7, y0 + ROW + 5); g.lineTo(x + 7, y1 - 5); g.stroke();
  });
  if (j.sealed){
    // ligase: the backbone runs on, shown as a strip of tape over both rails at the join
    const x = (j.w - lo + 1) * CW;
    g.fillStyle = T.tape;
    round(g, x - 34, 4, 68, 30, 6); g.fill(); round(g, x - 34, TEX_H - 34, 68, 30, 6); g.fill();
  }
  if (j.tex) j.tex.needsUpdate = true;
  else { j.tex = new THREE.CanvasTexture(c); j.tex.colorSpace = THREE.SRGBColorSpace; }
  if (j.mesh){ j.mesh.geometry.dispose(); j.mesh.geometry = new THREE.PlaneGeometry(n + 2, PH); j.mesh.material.map = j.tex; }
  else {
    j.mesh = new THREE.Mesh(new THREE.PlaneGeometry(n + 2, PH), new THREE.MeshBasicMaterial({map: j.tex, transparent: true, depthWrite: false}));
    j.mesh.renderOrder = 4; group.add(j.mesh);
  }
  j.lo = lo; j.n = n; j.redraw = false;
  placeJoint(j);
}
function placeJoint(j){
  if (!j.mesh) return;
  j.mesh.position.set(j.lo + (j.n - 1) / 2, j.B.y + j.B.wob, 0.2);
  dirty = true;
}
function dropJointMesh(j){
  if (!j.mesh) return;
  group.remove(j.mesh); j.mesh.geometry.dispose(); j.mesh.material.dispose(); j.tex.dispose(); j.mesh = null;
}
const jointWorld = j => ({x: j.w - 0.5, y: j.B.y});

/* ============================== the scenarios ============================== */
function clearAll(){
  for (const v of [...pieces]) removePiece(v);
  for (const [, j] of joints) dropJointMesh(j);
  joints.clear(); pieces = [];
  if (ring){
    group.remove(ring.mesh); ring.mesh.geometry.dispose(); ring.mesh.material.dispose();
    for (const m of ring.labels || []){ group.remove(m); m.geometry.dispose(); m.material.map.dispose(); m.material.dispose(); }
    ring = null;
  }
  drag = null; hold = null;
}
function enzOf(){ return D.E[APP.stageId() === 'build' ? D.buildEnz() : APP.S.pen]; }
/* one site in view, or (for an enzyme with two or more sites in the viral DNA) both outer sites at once */
function startCut(site, molKey, two){
  clearAll();
  const e = D.E[APP.S.pen], vs = D.ALL_SITES.viral[e.id];
  two = !!two && vs.length >= 2;
  molKey = two ? 'viral' : molKey || (vs.length ? 'viral' : 'plasmid');
  site = two ? vs[0] : site || D.ALL_SITES[molKey][e.id][0];
  sc = {kind: 'cut', enz: e, molKey, site, cut: false, two, sites: two ? [vs[0], vs[vs.length - 1]] : [site]};
  fitCamera();
  const w = two ? M.twoSiteWindow(D.DATA.viral, 'viral', e, sc.sites[0], sc.sites[1]) : M.cutWindow(D.DATA[molKey], molKey, e, site);
  addPiece(w, -Math.round((w.n - 1) / 2), 0, {draggable: false});
  setMsg(two ? L().bnTwoHint(e.id) : L().bnCutHint(e.id, e.site, molName(molKey)));
  paintChrome();
}
function startBuild(){
  clearAll();
  const e = D.E[D.buildEnz()];
  const b = M.buildPieces(D.DATA.plasmid, D.DATA.viral, e);
  sc = {kind: 'build', enz: e, b, ringCut: false, vCut: new Set(), insert: null, LE: null, RE: null, openX: 0,
        laneR: 2.6, laneV: -2.6, laneL: -6.2};
  fitCamera();
  const w = addPiece(b.ringWin, -Math.round((b.ringWin.n - 1) / 2), sc.laneR, {draggable: false});
  w.isRing = true;
  addPiece(b.viralStrip, -Math.round((b.viralStrip.n - 1) / 2), sc.laneV, {draggable: false});
  buildRing();
  syncBuildFromS(true);
  paintChrome();
}
const molName = k => k === 'viral' ? L().bnViral : L().bnPlasmid;
const handsOn = () => document.body.classList.contains('hands');

/* the ring: a tube from the left edge of its window (or left end) round to the right edge of the other */
function ringEnds(){
  if (!sc || sc.kind !== 'build') return null;
  const vs = pieces.filter(v => v.piece.molKey === 'plasmid' && !v.leftover);
  const L0 = vs.find(v => v.piece.endL === 'ring'), R0 = vs.find(v => v.piece.endR === 'ring');
  if (!L0 || !R0) return null;
  return {a: new THREE.Vector3(L0.x - 1.2, L0.y + L0.wob, 0), b: new THREE.Vector3(R0.x + R0.piece.n + 0.2, R0.y + R0.wob, 0)};
}
function ringKey(e){ return `${e.a.x.toFixed(2)},${e.a.y.toFixed(2)},${e.b.x.toFixed(2)},${e.b.y.toFixed(2)},${form},${(sc.arcH || 0).toFixed(2)},${APP.S.lang},${APP.S.light}`; }
function buildRing(){
  const e = ringEnds(); if (!e) return;
  // the arc rises as far as the space under the step's caption allows (fitCamera works it out)
  const h = sc.arcH || 7.6, curve = new THREE.CubicBezierCurve3(e.a, new THREE.Vector3(e.a.x - 4, e.a.y + h, 0), new THREE.Vector3(e.b.x + 4, e.b.y + h, 0), e.b);
  const geo = new THREE.TubeGeometry(curve, 160, form === 'helix' ? 0.34 : 0.5, 10, false);
  // colour by region, going round from the right end (just after the site) to the left end
  const T = theme(), pl = D.DATA.plasmid, nB = pl.seq.length, start = sc.b.pSite + sc.enz.site.length + 3, span = nB - (sc.enz.site.length + 6);
  const n = geo.attributes.position.count, col = new Float32Array(n * 3), tmp = new THREE.Color();
  for (let i = 0; i < n; i++){
    const u = 1 - Math.floor(i / 11) / 160;
    tmp.set(T.regionHi[M.regionOf(pl, Math.round(start + u * span))] || T.rail);
    if (form === 'helix' && (Math.floor(i / 11) % 6) < 1) tmp.multiplyScalar(0.6);
    col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  if (!ring){
    ring = {mesh: new THREE.Mesh(geo, new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.5, metalness: 0.05})), labels: []};
    ring.mesh.renderOrder = 1; group.add(ring.mesh);
  } else { ring.mesh.geometry.dispose(); ring.mesh.geometry = geo; }
  // the origin of replication and the resistance gene, named where they sit on the ring, inside the arc
  for (const m of ring.labels){ group.remove(m); m.geometry.dispose(); m.material.map.dispose(); m.material.dispose(); }
  ring.labels = [];
  const lab = D.lab();
  for (const kind of ['ori', 'amp']){
    const r = pl.regions.find(x => x.kind === kind); if (!r) continue;
    let q = (r.start + r.end) / 2; while (q < start) q += nB;
    const uu = (q - start) / span; if (uu < 0 || uu > 1) continue;
    // on the tube itself: clear of the caption above and of the strips' letters below, however flat the arc
    const pt = curve.getPoint(1 - uu);
    const m = ringLabel(lab[kind], T.regionHi[kind]);
    m.position.copy(pt); m.position.z = 1.2;
    group.add(m); ring.labels.push(m);
  }
  ring.key = ringKey(e);
  dirty = true;
}
/* a small name tag: text on a pill, with a dot in the region's colour (the words carry the meaning) */
function ringLabel(text, hex){
  const T = theme(), c = document.createElement('canvas'), g = c.getContext('2d');
  g.font = '600 26px ui-sans-serif, system-ui, sans-serif';
  const w = Math.ceil(g.measureText(text).width) + 58, hgt = 44;
  c.width = w; c.height = hgt;
  g.font = '600 26px ui-sans-serif, system-ui, sans-serif';
  g.fillStyle = T.tile; round(g, 1, 1, w - 2, hgt - 2, 20); g.fill();
  g.strokeStyle = T.tileLine; g.lineWidth = 2; g.stroke();
  g.fillStyle = hex; g.beginPath(); g.arc(24, hgt / 2, 8, 0, Math.PI * 2); g.fill();
  g.fillStyle = T.ink; g.textBaseline = 'middle'; g.fillText(text, 40, hgt / 2 + 1);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w / 40, hgt / 40), new THREE.MeshBasicMaterial({map: tex, transparent: true, depthWrite: false}));
  m.renderOrder = 7;
  return m;
}
function maybeRing(){
  const e = ringEnds(); if (!e) return;
  if (!ring || ring.key !== ringKey(e)) buildRing();
}

/* ---------- cutting ---------- */
/* the site under a point, in the piece under it: the snip lands only on the enzyme's own site */
function siteAt(x, y){
  const v = pieceAt(x, y, true); if (!v || v.leftover || v.piece.rev) return {v};
  const i = Math.round(x - v.x), e = sc.enz;
  for (const s of v.piece.siteCols(e)) if (i >= s - 1 && i <= s + e.site.length) return {v, s};
  return {v};
}
function cutAt(x, y, from){
  if (!sc) return false;
  const {v, s} = siteAt(x, y);
  if (!v) return false;
  if (s == null){ setMsg(L().bnNotSite(sc.enz.id, sc.enz.site), true); return true; }
  doCut(v, s, from);
  return true;
}
function doCut(v, s, from){
  const e = sc.enz, r = M.cutPiece(v.piece, e, s);
  const x = v.x, y = v.y, keepRing = v.isRing;
  // the right piece starts at the column its first base had in the uncut piece (a compressed middle is not one base per column)
  const idxR = v.piece.cols().findIndex(c => !c.mid && c.p === r.right.cols()[0].p);
  removePiece(v);
  const A = addPiece(r.left, x, y), B = addPiece(r.right, x + idxR, y);
  flash(x + s + e.top, y, 't'); flash(x + s + e.bot, y, 'b');
  if (sc.kind === 'cut'){
    sc.cut = true;
    afterMove();
    const j = joints.get(jkey(A, B));
    if (j){ startTimer(j); }
    APP.say(L().bnCutSay(e.id, r.at.top, r.at.bot));
    setMsg(M.overhangOf(e).kind === 'blunt' ? L().bnCutBlunt : L().bnCutSticky(M.overhangOf(e).seq));
    if (from !== 'page'){ guardPage = true; APP.showCut(e.id); guardPage = false; }
    foldZoom(true);                     // title and pills stay in view; the words open from the title
  } else {
    if (keepRing){
      sc.ringCut = true;
      A.draggable = false; B.draggable = true; B.isRE = true; A.isLE = true;
      sc.LE = A; sc.RE = B;
      openRing();
      setMsg(L().bnRingOpen); APP.say(L().bnRingOpen);
    } else {
      sc.vCut.add(r.site);
      // a piece with one cut end and the molecule's own end beyond is a leftover; the piece with two cut ends is the insert
      for (const q of [A, B]){
        const pp = q.piece;
        if (pp.endL === 'real' && pp.endR === 'real'){ sc.insert = q; q.draggable = true; q.isInsert = true; }
        else if (isFlank(pp)) leftover(q);
        else q.draggable = false;
      }
      setMsg(L().bnFlank); APP.say(L().bnFlank);
    }
    if (sc.ringCut && sc.vCut.size >= 2 && from !== 'page' && !APP.S.cutDone){ guardPage = true; APP.buildCut(); guardPage = false; }
    if (sc.ringCut && sc.vCut.size >= 2){ layoutInsertRest(); setMsg(handsOn() ? L().bnFitHintHands : L().bnFitHint); }
  }
  paintChrome();
}
/* a viral piece is a leftover when its top strand holds no part of the promoter or the gene */
function isFlank(pp){
  return !pp.mol.regions.some(r => (r.kind === 'promoter' || r.kind === 'gene') && !(pp.top[1] < r.start || pp.top[0] > r.end));
}
/* leftovers slide down to the corners of the mat, faded: still in view, out of the way */
function leftover(q){
  q.leftover = true; q.draggable = false;
  const left = q.x + q.piece.n / 2 < 0;
  const x = left ? Math.ceil(cam.left) + 1.5 : Math.floor(cam.right) - q.piece.n - 0.5;
  tweenTo(q, x, sc.laneL, 520, () => { q.fade = 0.5; place(q); });
}
function openRing(){
  const LE = sc.LE, RE = sc.RE, ins = provisionalInsert();
  // the gap is exactly as wide as the insert needs, measured with the model's own register rule
  const ix = M.registerOffset(LE.piece, 0, ins), rx = M.registerOffset(ins, ix, RE.piece);
  const total = rx + RE.piece.n;
  const lx = -Math.round(total / 2);
  sc.openLX = lx; sc.openRX = lx + rx; sc.insertX = lx + ix;
  tweenTo(LE, lx, sc.laneR, 520); tweenTo(RE, lx + rx, sc.laneR, 520);
}
/* the insert as it will be once both viral sites are cut, to size the opening before it exists */
function provisionalInsert(){
  const e = sc.enz, vs = sc.b.viralStrip;
  let p = new M.Piece(vs); const sites = p.siteCols(e);
  const r1 = M.cutPiece(p, e, sites[sites.length - 1]);
  const r2 = M.cutPiece(r1.left, e, r1.left.siteCols(e)[0]);
  return r2.right;
}
function layoutInsertRest(){
  const q = sc.insert; if (!q) return;
  q.restX = -Math.round((q.piece.n - 1) / 2); q.restY = sc.laneV;
  if (!drag || drag.v !== q) tweenTo(q, q.restX, q.restY, 420);
}

/* ---------- motion ---------- */
const tweens = [];
function tweenTo(v, x, y, ms, done){
  for (let i = tweens.length - 1; i >= 0; i--) if (tweens[i].v === v) tweens.splice(i, 1);
  if (reduced() || ms <= 0){ v.x = x; v.y = y; place(v); afterMove(); if (done) done(); return; }
  tweens.push({v, x0: v.x, y0: v.y, x, y, t0: performance.now(), ms, done});
}
function stepTweens(now){
  for (let i = tweens.length - 1; i >= 0; i--){
    const t = tweens[i], k = Math.min(1, (now - t.t0) / t.ms), e = 1 - Math.pow(1 - k, 3);
    t.v.x = t.x0 + (t.x - t.x0) * e; t.v.y = t.y0 + (t.y - t.y0) * e; place(t.v);
    if (k >= 1){ tweens.splice(i, 1); afterMove(); if (t.done) t.done(); }
  }
}
function afterMove(){ refreshJoints(); maybeRing(); for (const [, j] of joints){ if (j.redraw) drawJoint(j); else placeJoint(j); } updateTouch(); noteApart(); }
/* once the cut pieces are apart, say what is on screen: the overhang, which strand carries it, its direction */
function apartText(){
  const k = M.overhangOf(sc.enz);
  return k.kind === 'blunt' ? L().bnApartBlunt : k.dir === "5′" ? L().bnApart5(k.seq) : L().bnApart3(k.seq);
}
function noteApart(){
  if (!sc || sc.kind !== 'cut' || !sc.cut) return;
  const joined = [...joints.values()].some(j => !j.sealed);
  if (sc.wasJoined && !joined){
    const why = sc.drifted ? (M.overhangOf(sc.enz).kind === 'blunt' ? L().bnBluntApart : L().bnDrift(sc.enz.id)) + ' ' : '';
    const t = why + apartText();
    setMsg(t, !!sc.drifted); APP.say(t);
    sc.drifted = false;
  }
  sc.wasJoined = joined;
}
/* which ends have another piece against them: their 5'/3' tags would sit on that piece's bases */
function updateTouch(){
  for (const v of pieces){
    const e = strandEnds(v.piece.cols());
    const zl = [v.x + Math.min(e.firstT, e.firstB) - 1, v.x + Math.max(e.firstT, e.firstB) - 0.28];
    const zr = [v.x + Math.min(e.lastT, e.lastB) + 0.28, v.x + Math.max(e.lastT, e.lastB) + 1];
    let l = false, r = false;
    for (const q of pieces){
      if (q === v || q.leftover || Math.abs(q.y - v.y) > 0.9) continue;
      const a = q.x - 0.5, b = q.x + q.piece.n - 0.5;      // the columns q covers
      if (b > zl[0] - 0.5 && a < zl[1] + 0.5) l = true;
      if (b > zr[0] - 0.5 && a < zr[1] + 0.5) r = true;
    }
    const was = v.touch || {};
    if (!!was.l !== l || !!was.r !== r){ v.touch = {l, r}; drawPiece(v); v.mesh.material.map = v.tex; dirty = true; }
  }
}
let flashes = [];
/* where each strand was cut: a short flash on that strand only, so a staggered cut shows as staggered */
function flash(x, y, strand){
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.16, PH / 2 + 0.3), new THREE.MeshBasicMaterial({color: enzColor(sc.enz), transparent: true, opacity: 0.95, depthWrite: false}));
  m.position.set(x - 0.5, y + (strand === 't' ? PH / 4 : -PH / 4), 0.3); m.renderOrder = 5; group.add(m); flashes.push({m, t0: performance.now()});
}

/* timers: paired ends held by nothing but their few base pairs come apart after about three seconds;
   blunt ends, held by nothing at all, part as soon as they are let go */
function startTimer(j){
  if (j.sealed) return;
  j.t = 0; j.broken = 0;
  j.timer = j.state === 'touching' ? 'blunt' : 'wobble';
  j.redraw = true;
}
function stepJoints(dt){
  for (const [, j] of joints){
    if (!j.timer || j.sealed || j.held) continue;
    if (drag && (drag.v === j.A || drag.v === j.B)) continue;
    const paused = tool === 'tape' || !!hold;           // a student about to tape gets the time they need
    if (!paused) j.t += dt;
    if (j.timer === 'blunt'){
      if (j.t >= BLUNT_S) separate(j, 'blunt');
      continue;
    }
    if (j.timer === 'wobble'){
      const w = reduced() ? 0 : 0.07 * Math.sin(j.t * 15) * Math.min(1, j.t * 2);
      j.B.wob = w; j.A.wob = -w * 0.5; place(j.A); place(j.B); placeJoint(j);
      if (sc.kind === 'build') maybeRing();
      if (j.t >= WOBBLE_S){ j.timer = 'break'; j.tb = 0; }
    } else if (j.timer === 'break'){
      if (reduced()){ j.broken = j.pairs.length; }
      else { j.tb += dt; if (j.tb >= BREAK_S){ j.tb = 0; j.broken++; j.redraw = true; } }
      if (j.redraw) drawJoint(j);
      if (j.broken >= j.pairs.length) separate(j, 'sticky');
    }
  }
}
function separate(j, why){
  j.timer = null; j.A.wob = 0; j.B.wob = 0;
  const A = j.A, B = j.B;
  if (sc.kind === 'cut'){
    foldZoom(true);                     // the pieces need the room now: the close-up folds to its title and pills
    sc.drifted = true;                  // noteApart says why, and what is left on screen, once they are apart
    // B and everything beyond it in the lane moves along together, or A's side does if the right edge is near
    const lane = q => q !== null && !q.leftover && Math.abs(q.y - B.y) < 0.9;
    const right = pieces.filter(q => lane(q) && q !== A && q.x >= B.x - 0.5);
    const room = Math.floor(cam.right) - 1 - Math.max(...right.map(q => q.x + q.piece.n));
    if (room >= 3) for (const q of right) tweenTo(q, q.x + 3, q.y, 420);
    else for (const q of pieces.filter(q => lane(q) && q !== B && q.x <= A.x + 0.5)) tweenTo(q, q.x - 3, q.y, 420);
    place(A);
    return;
  }
  // build: the ring closing on itself, or the insert's joins
  if (A.isLE && B.isRE){ tweenTo(B, sc.openRX, sc.laneR, 520); setMsg(L().bnRingReopen, true); return; }
  const ins = sc.insert;
  const others = [...joints.values()].filter(k => k !== j && (k.A === ins || k.B === ins));
  const otherSealed = others.some(k => k.sealed);
  if (otherSealed){
    j.open = true; j.redraw = true; drawJoint(j);
    setMsg(L().bnOneOpen, true); APP.say(L().bnOneOpen);
    return;
  }
  const stillPaired = others.some(k => k.timer && k.state === 'paired');
  if (stillPaired) return;              // the other join is still in its own few seconds
  tweenTo(ins, ins.restX, ins.restY, 600);
  if (APP.S.orient && !APP.S.built){ guardPage = true; APP.unfit(sc.enz.id); guardPage = false; }
  setMsg(L().bnFloatOff, true); APP.say(L().bnFloatOff);
}

/* ---------- tape ---------- */
function jointNear(x, y){
  let best = null, bd = 1.6;
  for (const [, j] of joints){
    const p = jointWorld(j), d = Math.hypot(p.x - x, (p.y - y) * 0.7);
    if (d < bd){ bd = d; best = j; }
  }
  return best;
}
function startTape(x, y){
  const j = jointNear(x, y);
  if (!j){ setMsg(L().bnTapeWhere, true); return false; }
  if (j.sealed){ setMsg(L().bnAlreadySealed, true); return false; }
  if (j.open || !(j.state === 'paired' || j.state === 'touching') || j.broken >= (j.pairs || []).length && j.state === 'paired'){
    setMsg(L().bnTouchFirst, true); return false;
  }
  hold = {j, t0: performance.now()};
  return true;
}
function stepHold(now){
  if (!hold) return;
  const k = (now - hold.t0) / TAPE_MS;
  paintHold(hold.j, Math.min(1, k));
  if (k >= 1){ const j = hold.j; hold = null; paintHold(null); seal(j); }
}
function seal(j, from){
  j.sealed = true; j.timer = null; j.A.wob = 0; j.B.wob = 0; j.broken = 0; j.open = false; j.redraw = true;
  place(j.A); place(j.B); drawJoint(j);
  const blunt = M.overhangOf(sc.enz).kind === 'blunt';
  if (sc.kind === 'cut'){
    const A = j.A, B = j.B, x = A.x, y = A.y;
    if (!M.neighbours(A.piece, B.piece)){
      // two ends that were not neighbours: joined for good, and the piece that was between them is lost
      setMsg(L().bnSealedNotNb); APP.say(L().bnSealedNotNb);
      paintChrome();
      return;
    }
    // neighbours again: the molecule is whole and the site reads as before, so the enzyme could cut it again
    const lastA = Math.max(...A.piece.blocks.map(b => b.to));
    const rest = B.piece.blocks.map(b => Object.assign({}, b)).filter(b => b.to > lastA);
    if (rest.length && !rest[0].mid) rest[0].from = Math.max(rest[0].from, lastA + 1);
    const blocks = [...A.piece.blocks.map(b => Object.assign({}, b)), ...rest];
    for (let k = blocks.length - 1; k > 0; k--){
      if (!blocks[k].mid && !blocks[k - 1].mid && blocks[k].from === blocks[k - 1].to + 1){ blocks[k - 1].to = blocks[k].to; blocks.splice(k, 1); }
    }
    const whole = new M.Piece({mol: A.piece.mol, molKey: A.piece.molKey, role: 'window',
      top: [A.piece.top[0], B.piece.top[1]], bot: [A.piece.bot[0], B.piece.bot[1]], blocks,
      ends: {l: A.piece.ends.l, r: B.piece.ends.r}, siteL: A.piece.siteL, siteR: B.piece.siteR});
    removePiece(A); removePiece(B);
    addPiece(whole, x, y, {draggable: twoEnded({piece: whole})});
    sc.cut = pieces.some(q => q.piece.endL === 'real' || q.piece.endR === 'real');
    setMsg(blunt ? L().bnSealedBlunt : L().bnSealed(sc.enz.site));
    APP.say(blunt ? L().bnSealedBlunt : L().bnSealed(sc.enz.site));
    paintChrome();
    return;
  }
  if (j.A.isLE && j.B.isRE){
    sc.empty = true;
    setMsg(L().bnEmpty); APP.say(L().bnEmpty);
    paintChrome();
    return;
  }
  const ins = sc.insert;
  const mine = [...joints.values()].filter(k => k.A === ins || k.B === ins);
  if (mine.length >= 2 && mine.every(k => k.sealed)){
    ins.draggable = false; place(ins);
    if (!APP.S.built && from !== 'page'){ guardPage = true; APP.buildSeal(); guardPage = false; }
    setMsg(L().bnBuilt); APP.say(L().bnBuilt);
  } else {
    setMsg(L().bnOneSealed); APP.say(L().bnOneSealed);
  }
  paintChrome();
}

/* ============================== pointer input (mouse, touch, and hands through the same calls) ============================== */
function toWorld(x, y){
  const r = host.canvas.getBoundingClientRect();
  return {x: cam.left / cam.zoom + (x - r.left) / r.width * (cam.right - cam.left) / cam.zoom + cam.position.x,
          y: cam.top / cam.zoom - (y - r.top) / r.height * (cam.top - cam.bottom) / cam.zoom + cam.position.y};
}
function toScreen(wx, wy){
  const r = host.canvas.getBoundingClientRect();
  return {x: r.left + (wx - cam.position.x - cam.left) / (cam.right - cam.left) * r.width,
          y: r.top + (cam.top - (wy - cam.position.y)) / (cam.top - cam.bottom) * r.height};
}
function pieceAt(x, y, any){
  let best = null, bd = Infinity;
  for (const v of pieces){
    if (!any && (!v.draggable || v.leftover)) continue;
    const n = v.piece.n, inX = x >= v.x - 0.9 && x <= v.x + n - 0.1, inY = Math.abs(y - v.y) <= PH / 2 + 0.2;
    const h = handleWorld(v), dh = Math.hypot(x - h.x, y - h.y);
    if (!any && v.draggable && dh < 1.1 && dh < bd){ best = v; bd = dh; continue; }
    if (inX && inY){ const d = Math.abs(y - v.y); if (d < bd){ best = v; bd = d; } }
  }
  return best;
}
function down(sx, sy, src){
  if (!sc) return false;
  foldZoom(true);
  const w = toWorld(sx, sy);
  lastPtr = {x: sx, y: sy};
  if (tool === 'scissors') return cutAt(w.x, w.y, src);
  if (tool === 'tape' && jointNear(w.x, w.y)) return startTape(w.x, w.y);
  // an open join, held on one side by tape: pushing on it brings the ends back together
  const oj = [...joints.values()].find(j => j.open && Math.hypot(jointWorld(j).x - w.x, jointWorld(j).y - w.y) < 1.6);
  if (oj){ oj.open = false; oj.broken = 0; startTimer(oj); drawJoint(oj); setMsg(L().bnRepaired); return true; }
  const v = pieceAt(w.x, w.y, false);
  if (!v) return false;
  for (let i = tweens.length - 1; i >= 0; i--) if (tweens[i].v === v) tweens.splice(i, 1);
  // anything this piece was paired with (and not sealed) is let go of now
  for (const [, j] of joints) if ((j.A === v || j.B === v) && !j.sealed){ j.timer = null; j.held = false; j.broken = 0; j.A.wob = 0; j.B.wob = 0; }
  if (pieceSealed(v)) return false;
  drag = {v, dx: v.x - w.x, dy: v.y - w.y, limits: limitsFor(v), src};
  v.wob = 0; place(v);
  host.canvas.style.cursor = 'grabbing';
  return true;
}
function pieceSealed(v){ for (const [, j] of joints) if (j.sealed && (j.A === v || j.B === v)) return true; return false; }
/* nothing passes through anything else: a piece stops where its strands would overlap another's */
function limitsFor(v){
  return pieces.filter(q => q !== v && !q.leftover).map(q => ({q,
    minRight: M.registerOffset(q.piece, 0, v.piece),       // v to the right of q: v.x >= q.x + minRight
    maxLeft: -M.registerOffset(v.piece, 0, q.piece)}));    // v to the left of q:  v.x <= q.x + maxLeft
}
function move(sx, sy){
  lastPtr = {x: sx, y: sy};
  if (hold){
    const w = toWorld(sx, sy), p = jointWorld(hold.j);
    if (Math.hypot(w.x - p.x, w.y - p.y) > 2.2){ hold = null; paintHold(null); }
    return;
  }
  if (!drag) return;
  const w = toWorld(sx, sy), v = drag.v;
  let x = w.x + drag.dx, y = clamp(w.y + drag.dy, -11, 11);
  for (const lim of drag.limits){
    const q = lim.q;
    if (Math.abs(y - q.y) > 0.9) continue;                // another lane: free to pass
    const right = v.x + v.piece.n / 2 >= q.x + q.piece.n / 2;
    if (right) x = Math.max(x, q.x + lim.minRight); else x = Math.min(x, q.x + lim.maxLeft);
  }
  // in register only when very close: the strands are lined up, base for base
  const rx = Math.round(x);
  const lanes = pieces.filter(q => q !== v && !q.leftover).map(q => q.y);
  const ly = lanes.find(l => Math.abs(l - y) < 0.4);
  if (Math.abs(x - rx) < 0.25 && ly != null){ x = rx; y = ly; }
  v.x = x; v.y = y; place(v);
  afterMove();
}
function up(sx, sy){
  if (hold){ hold = null; paintHold(null); return; }
  if (!drag) return;
  const v = drag.v; drag = null;
  host.canvas.style.cursor = '';
  // settle on whole columns if within reach of a column, never pulled further
  const rx = Math.round(v.x);
  if (Math.abs(v.x - rx) < 0.35){ v.x = rx; }
  place(v); afterMove();
  const mine = [...joints.values()].filter(j => (j.A === v || j.B === v) && !j.sealed);
  for (const j of mine) startTimer(j);
  if (sc.kind === 'build') afterBuildRelease(v, mine);
  else if (mine.length){
    const j = mine[0], nb = M.neighbours(j.A.piece, j.B.piece);
    if (!nb && (j.state === 'paired' || j.state === 'touching')) setMsg(j.state === 'paired' ? L().bnNotNb : L().bnNotNbBlunt);
    else setMsg(j.state === 'paired' ? L().bnInRegister(j.pairs.length) : j.state === 'touching' ? L().bnTouching : L().bnMismatch, j.state === 'mismatch');
  }
}
function afterBuildRelease(v, mine){
  if (v.isInsert){
    const paired = mine.filter(j => j.state === 'paired');
    if (paired.length >= 2){
      const dir = v.piece.rev ? 'reverse' : 'forward';
      guardPage = true; APP.fit(dir, sc.enz.id); guardPage = false;
      setMsg(L().bnFitted(dir === 'reverse')); APP.say(L().bnFitted(dir === 'reverse'));
    } else if (paired.length === 1){ setMsg(L().bnOneEnd); }
  } else if (v.isRE){
    const j = mine.find(k => k.A.isLE);
    if (j && j.state === 'paired'){ setMsg(L().bnReclose); APP.say(L().bnReclose); }
  }
  paintChrome();
}
/* hand: the wrist turned over while holding a piece */
const twoEnded = v => !!v && !v.leftover && v.piece.endL === 'real' && v.piece.endR === 'real';
function flipHeld(){
  const loose = sc && (sc.kind === 'build' ? sc.insert : pieces.find(q => twoEnded(q) && !pieceSealed(q)));
  const v = (drag && drag.v) || (loose && !pieceSealed(loose) ? loose : null);
  if (!v || !(v.isInsert || (sc.kind === 'cut' && twoEnded(v))) || pieceSealed(v)) return false;
  // its ends swap, so whatever it was paired with lets go
  for (const [k, j] of [...joints]) if ((j.A === v || j.B === v) && !j.sealed){ dropJointMesh(j); joints.delete(k); }
  v.piece.flip(); v.touch = null; drawPiece(v); v.mesh.material.map = v.tex; place(v);
  if (drag) drag.limits = limitsFor(v);
  afterMove();
  APP.say(L().bnTurned);
  return true;
}

/* ============================== ghost hands ============================== */
const LINKS = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];
const HZ = 2.2;   // the hands' plane, above the pieces; depth is never used
function handMesh(primary){
  const T = theme();
  const m = new THREE.MeshStandardMaterial({color: primary ? T.handPrimary : T.hand, transparent: true, opacity: 0.42, roughness: 0.6, depthWrite: false});
  const g = new THREE.Group();
  const joint = new THREE.SphereGeometry(0.16, 12, 8), bone = new THREE.CylinderGeometry(0.09, 0.09, 1, 8);
  g.userData = {joints: [], bones: [], mat: m};
  for (let i = 0; i < 21; i++){ const s = new THREE.Mesh(joint, m); s.renderOrder = 8; g.add(s); g.userData.joints.push(s); }
  for (let i = 0; i < LINKS.length; i++){ const b = new THREE.Mesh(bone, m); b.renderOrder = 8; g.add(b); g.userData.bones.push(b); }
  if (!shadowTex){
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d'), grd = x.createRadialGradient(64, 64, 4, 64, 64, 62);
    grd.addColorStop(0, 'rgba(0,0,0,.45)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = grd; x.fillRect(0, 0, 128, 128);
    shadowTex = new THREE.CanvasTexture(c);
  }
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({map: shadowTex, transparent: true, depthWrite: false}));
  sh.renderOrder = 6; g.userData.shadow = sh; g.add(sh);
  return g;
}
const up3 = new THREE.Vector3(0, 1, 0), tmpV = new THREE.Vector3();
function setHands(list){
  if (!handsG) return;
  while (handMeshes.length < list.length){ const h = handMesh(handMeshes.length === 0); handsG.add(h); handMeshes.push(h); }
  handMeshes.forEach((h, i) => {
    const hand = list[i]; h.visible = !!hand;
    if (!hand) return;
    const P = hand.pts.map(p => { const w = toWorld(p.x, p.y); return new THREE.Vector3(w.x, w.y, HZ); });
    h.userData.joints.forEach((s, k) => s.position.copy(P[k]));
    h.userData.bones.forEach((b, k) => {
      const [a, c] = LINKS[k]; b.position.copy(P[a]).lerp(P[c], 0.5);
      const len = P[a].distanceTo(P[c]); b.scale.set(1, Math.max(0.01, len), 1);
      tmpV.copy(P[c]).sub(P[a]).normalize(); b.quaternion.setFromUnitVectors(up3, tmpV);
    });
    // a soft shadow on the bench, under and a little below the palm
    let cx = 0, cy = 0; for (const k of [0, 5, 9, 13, 17]){ cx += P[k].x; cy += P[k].y; } cx /= 5; cy /= 5;
    const span = P[5].distanceTo(P[17]) * 3.0 + 0.8;
    h.userData.shadow.position.set(cx + 0.45, cy - 0.55, 0.05);
    h.userData.shadow.scale.set(span, span * 1.1, 1);
    h.userData.shadow.position.z = 0.05;      // on the bench itself, below the pieces' letters
  });
  dirty = true;
}

/* ============================== DOM: shelf, map, messages ============================== */
let guardPage = false, lastShelfH = 0;
function buildDom(){
  const stage = document.getElementById('stage');
  dom = document.createElement('div');
  dom.id = 'bench';
  dom.innerHTML = `<div class="bmsg" aria-live="polite"></div>
    <div class="bshelf" role="toolbar"></div><div class="bhold" aria-hidden="true"><svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="20"/></svg></div>
    <div class="btool" aria-hidden="true"></div>`;
  stage.appendChild(dom);
  // the step's caption says what the bench is: models of proteins, not how DNA really meets
  const cap = document.getElementById('caption');
  if (cap && !cap.querySelector('.bn')){ const n = document.createElement('div'); n.className = 'bn'; cap.appendChild(n); }
}
const noteEl = () => document.querySelector('#caption .bn');
/* the close-up keeps its title, pills and words; on the bench it folds to title and pills while the student works */
const zoomEl = () => document.getElementById('zoom');
function foldZoom(min){
  const z = zoomEl(); if (!z) return;
  z.classList.toggle('min', !!min);
  const t = z.querySelector('.zt'); if (t) t.setAttribute('aria-expanded', String(!min));
}
function zoomToggle(ev){
  if (ev.type === 'keydown' && ev.key !== 'Enter' && ev.key !== ' ') return;
  if (ev.type === 'keydown') ev.preventDefault();
  foldZoom(!zoomEl().classList.contains('min'));
}
function setMsg(t, warn){
  if (!dom) return;
  const m = dom.querySelector('.bmsg');
  m.textContent = t; m.classList.toggle('warn', !!warn);
}
function paintChrome(){
  if (!dom || !sc) return;
  const Lx = L(), ico = APP.ico, e = sc.enz;
  const had = document.activeElement && dom.contains(document.activeElement) ? (document.activeElement.dataset.fk || document.activeElement.dataset.form || document.activeElement.dataset.sites || '') : '';
  if (noteEl()) noteEl().textContent = Lx.bnModels;
  const shelf = dom.querySelector('.bshelf');
  shelf.setAttribute('aria-label', Lx.bnShelf);
  const pressed = k => tool === k ? 'true' : 'false';
  const showTurn = (sc.kind === 'build' && sc.insert && !pieceSealed(sc.insert) && !APP.S.built)
    || (sc.kind === 'cut' && pieces.some(q => twoEnded(q) && !pieceSealed(q)));
  const canTwo = sc.kind === 'cut' && D.ALL_SITES.viral[e.id].length >= 2;
  const showReopen = sc.kind === 'build' && sc.LE && sc.RE && (sc.empty || [...joints.values()].some(j => j.A === sc.LE && j.B === sc.RE));
  shelf.innerHTML = `
    <div class="tools">
      <button type="button" class="btl" data-tool="scissors" aria-pressed="${pressed('scissors')}" data-fk="bench-scissors">
        ${ico('scissors')}<span class="nm"><i style="background:${enzColor(e)}"></i>${Lx.bnScissors(e.id)}</span></button>
      <button type="button" class="btl" data-tool="tape" aria-pressed="${pressed('tape')}" data-fk="bench-tape">${ico('seal')}<span>${Lx.bnTape}</span></button>
      ${showTurn ? `<button type="button" class="btl" data-act="turn" data-fk="bench-turn">${ico('flip')}<span>${Lx.bnTurn}</span></button>` : ''}
      ${showReopen ? `<button type="button" class="btl" data-act="reopen" data-fk="bench-reopen">${ico('restart')}<span>${Lx.bnReopen}</span></button>` : ''}
    </div>
    ${canTwo ? `<div class="bform bsites" role="group" aria-label="${Lx.bnSitesH}">
      <button type="button" data-sites="1" aria-pressed="${!sc.two}">${Lx.bnOneSite}</button>
      <button type="button" data-sites="2" aria-pressed="${!!sc.two}">${Lx.bnTwoSites}</button></div>` : ''}
    <div class="bmap">${mapSvg()}</div>
    <div class="bform" role="group" aria-label="${Lx.bnForm}">
      <button type="button" data-form="strip" aria-pressed="${form === 'strip'}">${Lx.bnStrip}</button>
      <button type="button" data-form="helix" aria-pressed="${form === 'helix'}">${Lx.bnHelix}</button>
    </div>`;
  shelf.querySelectorAll('[data-tool]').forEach(b => b.onclick = () => { setTool(tool === b.dataset.tool ? null : b.dataset.tool); });
  shelf.querySelectorAll('[data-form]').forEach(b => b.onclick = () => setForm(b.dataset.form));
  shelf.querySelectorAll('[data-sites]').forEach(b => b.onclick = () => { startCut(null, null, b.dataset.sites === '2'); paintChrome(); fitCamera(); });
  const t = shelf.querySelector('[data-act="turn"]'); if (t) t.onclick = () => { if (!flipHeld()) {} paintChrome(); };
  const r = shelf.querySelector('[data-act="reopen"]'); if (r) r.onclick = reopen;
  shelf.querySelectorAll('[data-site]').forEach(n => {
    const go = () => { if (sc.kind !== 'cut') return; startCut(+n.dataset.site, n.dataset.mol); fitCamera(); };
    n.addEventListener('click', go);
    n.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' '){ ev.preventDefault(); go(); } });
  });
  if (had){ const f = shelf.querySelector(`[data-fk="${had}"], [data-form="${had}"], [data-sites="${had}"]`); if (f) f.focus({preventScroll: true}); }
  dom.style.setProperty('--shelf-h', shelf.offsetHeight + 'px');
  // a shelf that wrapped onto a second row (or back) changes the free space: frame the work again
  if (shelf.offsetHeight !== lastShelfH){ lastShelfH = shelf.offsetHeight; fitCamera(); }
  host.canvas.setAttribute('aria-label', sceneAlt());
}
function sceneAlt(){
  const Lx = L();
  if (sc.kind === 'cut') return Lx.bnAltCut(sc.enz.id, molName(sc.molKey), sc.site, sc.cut);
  return Lx.bnAltBuild(sc.ringCut, sc.vCut.size, !!(APP.S.orient), !!APP.S.built);
}
function mapSvg(){
  const e = sc.enz, Lx = L();
  /* each site number sits clear of the molecule: outside the ring, anchored on the side it points to */
  const tick = (mol, s, x, y, cut, cur, lx, ly, anchor) => `<g class="tk${cur ? ' cur' : ''}${cut ? ' cut' : ''}" data-mol="${mol}" data-site="${s}" role="button" tabindex="0"
      aria-label="${Lx.bnMapSite(e.id, molName(mol), s)}"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="6"/><text x="${(lx ?? x).toFixed(1)}" y="${(ly ?? y - 11).toFixed(1)}" text-anchor="${anchor || 'middle'}">${s}</text></g>`;
  const ps = D.ALL_SITES.plasmid[e.id], vs = D.ALL_SITES.viral[e.id];
  const nP = D.DATA.plasmid.seq.length, nV = D.DATA.viral.seq.length;
  const cutP = sc.kind === 'build' ? sc.ringCut : false;
  const CX = 44, CY = 37, R = 23;
  let s = `<svg viewBox="0 0 284 76" role="group" aria-label="${Lx.bnMapH}">`;
  s += `<circle class="mol" cx="${CX}" cy="${CY}" r="${R}"/><text class="ml ring" x="${CX}" y="${CY + 3}" textLength="${Math.min(38, Lx.bnPlasmidShort.length * 4.6).toFixed(0)}" lengthAdjust="spacingAndGlyphs">${Lx.bnPlasmidShort}</text>`;
  ps.forEach(p => {
    const a = -Math.PI / 2 + 2 * Math.PI * (p - 1) / nP, c = Math.cos(a), sn = Math.sin(a);
    const anchor = c > 0.35 ? 'start' : c < -0.35 ? 'end' : 'middle';
    s += tick('plasmid', p, CX + R * c, CY + R * sn, cutP, sc.kind === 'cut' && sc.molKey === 'plasmid' && sc.site === p,
      CX + (R + 10) * c, CY + (R + 10) * sn + 3.5, anchor);
  });
  s += `<line class="mol" x1="104" y1="42" x2="276" y2="42"/><text class="ml" x="190" y="68">${Lx.bnViralShort}</text>`;
  vs.forEach(p => s += tick('viral', p, 104 + 172 * (p - 1) / (nV - 1), 42, sc.kind === 'build' && sc.vCut.has(p),
    sc.kind === 'cut' && sc.molKey === 'viral' && (sc.site === p || (sc.two && (p === sc.sites[0] || p === sc.sites[1])))));
  return s + '</svg>';
}
function setTool(t){
  tool = t;
  if (t) foldZoom(true);
  dom.classList.toggle('scissors', t === 'scissors'); dom.classList.toggle('tape', t === 'tape');
  host.canvas.style.cursor = t === 'scissors' ? 'crosshair' : t === 'tape' ? 'copy' : '';
  if (t === 'scissors') setMsg(L().bnScissorsHint(sc.enz.id, sc.enz.site));
  if (t === 'tape') setMsg(L().bnTapeHint);
  paintTool();
  paintChrome();
}
function paintTool(){
  const b = dom && dom.querySelector('.btool'); if (!b) return;
  b.hidden = !tool || !lastPtr;
  if (!tool || !lastPtr) return;
  b.innerHTML = APP.ico(tool === 'scissors' ? 'scissors' : 'seal');
  b.style.transform = `translate(${lastPtr.x + 14}px, ${lastPtr.y + 14}px)`;
}
function paintHold(j, k){
  const h = dom && dom.querySelector('.bhold'); if (!h) return;
  if (!j){ h.classList.remove('on'); return; }
  const p = jointWorld(j), s = toScreen(p.x, p.y);
  h.classList.add('on');
  h.style.transform = `translate(${s.x - 24}px, ${s.y - 24}px)`;
  h.querySelector('circle').style.strokeDashoffset = String(126 * (1 - k));
}
function setForm(f){
  form = f === 'helix' ? 'helix' : 'strip';
  saveSettings({form});
  for (const v of pieces){ drawPiece(v); v.mesh.material.map = v.tex; place(v); }
  if (ring) buildRing();
  paintChrome();
}
function reopen(){
  const jj = [...joints.values()].find(j => j.A === sc.LE && j.B === sc.RE);
  if (jj){ dropJointMesh(jj); joints.delete(jkey(sc.LE, sc.RE)); }
  sc.empty = false;
  tweenTo(sc.RE, sc.openRX, sc.laneR, 520);
  setMsg(L().bnReopened);
  paintChrome();
}

/* ============================== keeping in step with the page ============================== */
function syncBuildFromS(initial){
  if (!sc || sc.kind !== 'build') return;
  const S = APP.S, e = sc.enz;
  if (!S.cutDone){
    if (!initial && (sc.ringCut || sc.vCut.size)) startBuild();
    return;
  }
  // cut (by the page's button, or earlier): make every cut not yet made
  const doAll = () => {
    const w = pieces.find(v => v.isRing);
    if (w) doCut(w, w.piece.siteCols(e)[0], 'page');
    for (let guard = 0; guard < 3 && sc.vCut.size < 2; guard++){
      const v = pieces.find(q => q.piece.molKey === 'viral' && !q.leftover && q.piece.siteCols(e).length);
      if (!v) break;
      const sites = v.piece.siteCols(e);
      doCut(v, sites[sites.length - 1], 'page');
    }
  };
  if (!sc.ringCut || sc.vCut.size < 2) doAll();
  const ins = sc.insert; if (!ins) return;
  if (S.orient && !insertFitted()){
    // fitted by the page's button: in place, held there (the button stands for a careful lab hand)
    if ((S.orient === 'reverse') !== ins.piece.rev){ ins.piece.flip(); drawPiece(ins); ins.mesh.material.map = ins.tex; }
    sc.RE.x = sc.openRX; place(sc.RE);
    ins.x = sc.insertX; ins.y = sc.laneR; place(ins); afterMove();
    for (const [, j] of joints) if (j.A === ins || j.B === ins){ j.held = true; j.timer = null; }
  }
  if (!S.orient && insertFitted() && !S.built){ tweenTo(ins, ins.restX, ins.restY, 420); }
  if (S.built){
    for (const [, j] of joints) if ((j.A === ins || j.B === ins) && !j.sealed) seal(j, 'page');
  }
}
function insertFitted(){
  const ins = sc && sc.insert; if (!ins) return false;
  return [...joints.values()].filter(j => (j.A === ins || j.B === ins) && (j.state === 'paired')).length >= 2;
}

/* ============================== the frame ============================== */
let lastT = 0;
function frame(now){
  // wall-clock time, so "about three seconds" stays three seconds on a slow machine (capped for a tab coming back)
  const dt = Math.min(0.25, Math.max(0, (now - (lastT || now)) / 1000)); lastT = now;
  stepTweens(now);
  stepJoints(dt);
  stepHold(now);
  for (let i = flashes.length - 1; i >= 0; i--){
    const f = flashes[i], k = (now - f.t0) / 600;
    f.m.material.opacity = Math.max(0, 0.95 * (1 - k));
    if (k >= 1){ group.remove(f.m); f.m.geometry.dispose(); f.m.material.dispose(); flashes.splice(i, 1); }
    dirty = true;
  }
  const busy = tweens.length || flashes.length || hold || drag || [...joints.values()].some(j => j.timer);
  const d = dirty || busy; dirty = false;
  return !!d;
}

/* ============================== camera ============================== */
function fitCamera(){
  const r = host.canvas.getBoundingClientRect();
  const w = Math.max(1, r.width), h = Math.max(1, r.height);
  const build = sc && sc.kind === 'build';
  const need = build ? 38 : sc && sc.two ? 36 : 32;
  const u = clamp(w / need, 24, 40);              // pixels per column: letters stay at 14 px or more
  cam.left = -w / 2 / u; cam.right = w / 2 / u; cam.top = h / 2 / u; cam.bottom = -h / 2 / u;
  // the work sits in the space above the shelf and its message line
  const shelf = dom && dom.querySelector('.bshelf');
  const freeBottom = h - (shelf ? shelf.offsetHeight + 12 : 80) - 84;
  if (build){
    /* Build: everything between the step's caption and the shelf. The ring's arc rises as far as that space
       allows (a flatter arc, never one that runs under the caption), and the whole is centred in the band. */
    const cap = document.getElementById('caption');
    const capB = cap && cap.offsetParent ? cap.getBoundingClientRect().bottom - r.top + 12 : 12;
    const bottomW = sc.laneL - PH / 2 - 0.4, availPx = Math.max(60, freeBottom - capB);
    const rise = clamp(availPx / u - (sc.laneR - bottomW) - 1.1, 2.0, 5.7);
    const ah = rise / 0.75;
    if (Math.abs((sc.arcH || 0) - ah) > 0.01){ sc.arcH = ah; if (ring) buildRing(); }
    const topW = sc.laneR + rise + 0.7, spanPx = (topW - bottomW) * u;
    const topPx = capB + Math.max(0, (availPx - spanPx) / 2);
    cam.position.set(0, topW - (h / 2 - topPx) / u, 40);
  } else {
    const freeMid = Math.max(h * 0.3, freeBottom / 2 + 30);
    cam.position.set(0, -(h / 2 - freeMid) / u, 40);
  }
  cam.updateProjectionMatrix();
  if (dom && shelf) dom.style.setProperty('--shelf-h', shelf.offsetHeight + 'px');
  mat.position.set(cam.position.x, cam.position.y, -0.4); mat.scale.set(w / u + 4, h / u + 4, 1);
  dirty = true;
}
function makeMat(){
  const T = theme(), c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'); g.fillStyle = T.bench; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = T.grid; g.lineWidth = 2;
  for (let i = 0; i <= 256; i += 32){ g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.moveTo(0, i); g.lineTo(256, i); g.stroke(); }
  const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(12, 8); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({map: tex}));
  m.renderOrder = 0;
  return m;
}

/* ============================== mount ============================== */
function onPointer(ev){
  if (!on) return;
  const t = ev.type;
  if (t === 'pointerdown'){
    if (ev.button !== 0) return;
    if (down(ev.clientX, ev.clientY, 'pointer')){ host.canvas.setPointerCapture(ev.pointerId); ev.preventDefault(); }
  } else if (t === 'pointermove'){
    lastPtr = {x: ev.clientX, y: ev.clientY}; paintTool();
    move(ev.clientX, ev.clientY);
    if (!drag && !tool){ const w = toWorld(ev.clientX, ev.clientY); host.canvas.style.cursor = pieceAt(w.x, w.y, false) ? 'grab' : ''; }
  } else if (t === 'pointerup' || t === 'pointercancel'){
    up(ev.clientX, ev.clientY);
  }
}
let resizeObs = null;
export function mount(h, app, dna){
  host = h; APP = app; D = dna;
  form = settings().form === 'helix' ? 'helix' : 'strip';
  group = new THREE.Group();
  cam = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 100);
  mat = makeMat(); group.add(mat);
  handsG = new THREE.Group(); group.add(handsG);
  buildDom();
  on = true;
  host.mount({group, camera: cam, frame});
  document.body.classList.add('bench');
  const zt = zoomEl() && zoomEl().querySelector('.zt');
  if (zt){ zt.setAttribute('role', 'button'); zt.tabIndex = 0; zt.setAttribute('aria-expanded', 'true');
    zt.addEventListener('click', zoomToggle); zt.addEventListener('keydown', zoomToggle); }
  for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) host.canvas.addEventListener(t, onPointer);
  resizeObs = new ResizeObserver(() => { paintChrome(); fitCamera(); }); resizeObs.observe(host.canvas);
  onRender(true);
}
export function unmount(){
  if (!on) return;
  on = false;
  clearAll();
  for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) host.canvas.removeEventListener(t, onPointer);
  if (resizeObs) resizeObs.disconnect();
  host.unmount();
  group.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material){ if (o.material.map) o.material.map.dispose(); o.material.dispose(); } });
  group = null; handMeshes = []; handsG = null; sc = null; tool = null;
  if (dom) dom.remove(); dom = null;
  if (noteEl()) noteEl().remove();
  document.body.classList.remove('bench');
  const zt = zoomEl() && zoomEl().querySelector('.zt');
  if (zt){ zt.removeAttribute('role'); zt.removeAttribute('tabindex'); zt.removeAttribute('aria-expanded');
    zt.removeEventListener('click', zoomToggle); zt.removeEventListener('keydown', zoomToggle); }
  foldZoom(false); if (zoomEl()) zoomEl().querySelector('.zt') && zoomEl().querySelector('.zt').removeAttribute('aria-expanded');
  host.canvas.style.cursor = '';
}
export const active = () => on;
/* called by the page after every render: a new step, a new enzyme, or progress made by the side panel */
export function onRender(force){
  if (!on) return;
  const st = APP.stageId();
  if (st !== 'ends' && st !== 'build'){ return; }
  const want = st === 'ends' ? 'cut' : 'build';
  if (force || !sc || sc.kind !== want || (want === 'cut' && sc.enz.id !== APP.S.pen)){
    if (want === 'cut') startCut(); else startBuild();
    paintChrome(); fitCamera();
  } else if (want === 'build'){ syncBuildFromS(false); }
  if (sc.lang !== APP.S.lang){
    // the compressed middle carries words: redraw in the new language
    sc.lang = APP.S.lang;
    for (const v of pieces){ drawPiece(v); v.mesh.material.map = v.tex; }
    dirty = true;
  }
  if (noteEl()) noteEl().textContent = L().bnModels;
  paintChrome();
}
/* the page's own "Cut with X" button, pressed while the bench is open */
export function onCut(enzId){
  if (!on || guardPage || !sc || sc.kind !== 'cut') return;
  if (sc.enz.id !== enzId) startCut();
  if (sc.cut) startCut();
  const v = pieces[0]; if (!v) return;
  const s = v.piece.siteCols(sc.enz).find(i => v.piece.cols()[i].p === sc.site);
  if (s != null) doCut(v, s, 'page');
}
/* hands: everything goes through the same down / move / up as the mouse */
export function wants(x, y){
  if (!on) return false;
  const el = document.elementFromPoint(x, y);
  return !!el && el === host.canvas;
}
export function pointer(type, x, y){
  if (!on) return false;
  if (type === 'down') return down(x, y, 'hand');
  if (type === 'move'){ move(x, y); return true; }
  if (type === 'up' || type === 'cancel'){ up(x, y); return true; }
  return false;
}
export function hoverAt(x, y){ if (!on) return; lastPtr = {x, y}; paintTool(); }
export function snipAt(x, y){
  if (!on || !sc) return false;
  const w = toWorld(x, y);
  return cutAt(w.x, w.y, 'hand');
}
export function flip(){ return on ? flipHeld() : false; }
export function hands(list){ if (on) setHands(list || []); }
export function theme3D(){ if (!on) return; mat.material.map.dispose(); group.remove(mat); mat = makeMat(); group.add(mat); fitCamera(); for (const v of pieces){ drawPiece(v); v.mesh.material.map = v.tex; } if (ring) buildRing(); for (const [, j] of joints) drawJoint(j); handMeshes.forEach(h => handsG.remove(h)); handMeshes = []; paintChrome(); }
/* for tests and for the hand driver: where things are on screen, and the bench's state */
export function screenOf(what, i){
  if (!on || !sc) return null;
  const v = what === 'insert' ? sc.insert : what === 'RE' ? sc.RE : what === 'LE' ? sc.LE
          : what === 'piece' ? pieces[i || 0] : null;
  if (what === 'site'){
    const list = [];
    for (const q of pieces) if (!q.leftover && !q.piece.rev) for (const s of q.piece.siteCols(sc.enz)) list.push(toScreen(q.x + s + sc.enz.site.length / 2 - 0.5, q.y));
    return list[i || 0] || null;
  }
  if (what === 'joint'){ const j = [...joints.values()][i || 0]; return j ? toScreen(jointWorld(j).x, jointWorld(j).y) : null; }
  if (what === 'fit'){ return toScreen(sc.insertX + handleCol(sc.insert), sc.laneR - PH / 2 - 0.75); }
  if (what === 'reclose'){ return toScreen(sc.openLX + M.registerOffset(sc.LE.piece, 0, sc.RE.piece) + handleCol(sc.RE), sc.laneR - PH / 2 - 0.75); }
  if (!v) return null;
  const h = handleWorld(v);
  return toScreen(h.x, h.y);
}
export function state(){
  if (!sc) return {on};
  return {on, kind: sc.kind, enz: sc.enz.id, tool, form, cut: sc.cut, ringCut: sc.ringCut, vCut: sc.vCut ? [...sc.vCut] : null,
    empty: !!sc.empty,
    pieces: pieces.map(v => ({role: v.piece.role, top: v.piece.top, bot: v.piece.bot, x: +v.x.toFixed(2), y: +v.y.toFixed(2), rev: v.piece.rev,
      leftover: v.leftover, insert: !!v.isInsert, ends: [v.piece.endL, v.piece.endR], n: v.piece.n})),
    joints: [...joints.values()].map(j => ({a: j.A.piece.role, b: j.B.piece.role, state: j.state, pairs: (j.pairs || []).map(p => p.top + p.bot),
      sealed: j.sealed, timer: j.timer, open: !!j.open, held: !!j.held})),
    msg: dom ? dom.querySelector('.bmsg').textContent : ''};
}
export {setTool, setForm, reopen};
