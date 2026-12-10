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
    bench: '#e9eef6', grid: 'rgba(80,100,140,.10)', tile: '#ffffff', tileLine: 'rgba(40,60,100,.28)', ink: '#13203a', dim: '#5b6a86',
    rail: '#55627c', tick: 'rgba(30,50,90,.55)', pair: '#0f9d63', bad: '#c62f55', ov: '#d4661c', handle: '#6b7a96', tape: 'rgba(240,196,90,.78)',
    region: {backbone: '#e6ebf3', ori: '#d6e7f8', amp: '#d3f0e2', flank: '#e7e9ef', promoter: '#e3dbfb', gene: '#f8edc6'},
    regionHi: {backbone: '#6b7589', ori: '#1f7fd0', amp: '#0f9d63', flank: '#8e97aa', promoter: '#6a3fe0', gene: '#c99400'},
    hand: 0x8a6e5a, handPrimary: 0xd9773a,
  } : {
    bench: '#0f1521', grid: 'rgba(150,170,210,.07)', tile: '#1c2436', tileLine: 'rgba(190,205,235,.22)', ink: '#eef2fb', dim: '#9aa7c4',
    rail: '#8f9bb6', tick: 'rgba(210,220,240,.5)', pair: '#3ddc97', bad: '#ef476f', ov: '#ffa366', handle: '#7f8aa3', tape: 'rgba(255,214,102,.7)',
    region: {backbone: '#222b3e', ori: '#1d3350', amp: '#1b3a33', flank: '#232a3a', promoter: '#2c2552', gene: '#3a351c'},
    regionHi: {backbone: '#7f8aa3', ori: '#4aa3ff', amp: '#3ddc97', flank: '#5a6480', promoter: '#7c5cff', gene: '#ffd93d'},
    hand: 0xc8b4a4, handPrimary: 0xffa366,
  };
}
const enzColor = e => (APP.S.light && e.lc) ? e.lc : e.color;

/* ============================== drawing a piece ============================== */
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
  if (form === 'helix') drawHelix(g, v, cols, T, y0, y1, cx, sites);
  else {
    // tiles and letters
    cols.forEach((col, i) => {
      if (col.mid){
        if (col.i === 0){
          const w = col.n * CW, x = cx(i) - CW / 2;
          for (const [y, key] of [[y0, 't'], [y1, 'b']]){
            const grd = g.createLinearGradient(x, 0, x + w, 0);
            grd.addColorStop(0, T.region[regionMid(p, col, 0)]); grd.addColorStop(1, T.region[regionMid(p, col, 1)]);
            g.fillStyle = grd; round(g, x + 3, y, w - 6, ROW, 9); g.fill();
            g.strokeStyle = T.tileLine; g.lineWidth = 2; g.stroke();
            void key;
          }
          g.fillStyle = T.dim; g.font = '600 24px ui-sans-serif, system-ui, sans-serif';
          g.fillText(L().bnMid(col.to - col.from + 1), x + w / 2, y0 + ROW / 2);
          g.fillText('· · ·', x + w / 2, y1 + ROW / 2);
        }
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
  // 5' and 3' at each strand's end, and a fade where the molecule goes on beyond the view
  g.font = '700 26px ui-sans-serif, system-ui, sans-serif';
  const firstT = cols.findIndex(x => x.t), lastT = cols.length - 1 - [...cols].reverse().findIndex(x => x.t);
  const firstB = cols.findIndex(x => x.b), lastB = cols.length - 1 - [...cols].reverse().findIndex(x => x.b);
  const lab = (txt, i, y, side) => { g.fillStyle = T.dim; g.fillText(txt, cx(i) + side * (CW * 0.72), y + ROW / 2); };
  lab("5′", firstT, y0, -1); lab("3′", lastT, y0, 1); lab("3′", firstB, y1, -1); lab("5′", lastB, y1, 1);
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
function regionMid(p, col, end){ return M.regionOf(p.mol, end ? col.to : col.from); }
function drawHelix(g, v, cols, T, y0, y1, cx, sites){
  const mid = (y0 + ROW + y1) / 2, A = (y1 - y0) / 2 + ROW / 2 - 8;
  const ph = i => 2 * Math.PI * i / 10.5;
  const yTop = i => mid - A * Math.cos(ph(i)), yBot = i => mid + A * Math.cos(ph(i));
  // rungs where both strands are present
  cols.forEach((col, i) => {
    if (!(col.t && col.b)) return;
    g.strokeStyle = sites.has(i) ? enzColor(sc.enz) : T.regionHi[col.k] || T.rail; g.lineWidth = sites.has(i) ? 7 : 5;
    g.beginPath(); g.moveTo(cx(i), yTop(i)); g.lineTo(cx(i), yBot(i)); g.stroke();
  });
  // the two backbones, drawn only where each strand exists
  for (const [key, fy] of [['t', yTop], ['b', yBot]]){
    g.strokeStyle = T.rail; g.lineWidth = 9; g.lineCap = 'round';
    g.beginPath(); let pen = false;
    for (let i = 0; i < cols.length; i++){
      if (!cols[i][key]){ pen = false; continue; }
      for (let s = -0.5; s <= 0.5; s += 0.125){
        const x = cx(i) + s * CW, y = fy(i + s);
        if (!pen){ g.moveTo(x, y); pen = true; } else g.lineTo(x, y);
      }
    }
    g.stroke();
  }
  // the overhang bases stay readable as letters: they are what has to match
  g.font = '700 34px ui-monospace, SFMono-Regular, Menlo, monospace';
  cols.forEach((col, i) => {
    if (col.mid || (col.t && col.b)) return;
    const ch = col.t || col.b, y = clamp(col.t ? yTop(i) - 30 : yBot(i) + 30, 22, TEX_H - 18);
    g.fillStyle = T.ov; g.fillText(ch, cx(i), y);
  });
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
  if (ring){ group.remove(ring.mesh); ring.mesh.geometry.dispose(); ring.mesh.material.dispose(); ring = null; }
  drag = null; hold = null;
}
function enzOf(){ return D.E[APP.stageId() === 'build' ? D.buildEnz() : APP.S.pen]; }
function startCut(site, molKey){
  clearAll();
  const e = D.E[APP.S.pen];
  molKey = molKey || (D.ALL_SITES.viral[e.id].length ? 'viral' : 'plasmid');
  site = site || D.ALL_SITES[molKey][e.id][0];
  sc = {kind: 'cut', enz: e, molKey, site, cut: false};
  fitCamera();
  const w = M.cutWindow(D.DATA[molKey], molKey, e, site);
  addPiece(w, -Math.round((w.n - 1) / 2), 0, {draggable: false});
  setMsg(L().bnCutHint(e.id, e.site, molName(molKey)));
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

/* the ring: a tube from the left edge of its window (or left end) round to the right edge of the other */
function ringEnds(){
  if (!sc || sc.kind !== 'build') return null;
  const vs = pieces.filter(v => v.piece.molKey === 'plasmid' && !v.leftover);
  const L0 = vs.find(v => v.piece.endL === 'ring'), R0 = vs.find(v => v.piece.endR === 'ring');
  if (!L0 || !R0) return null;
  return {a: new THREE.Vector3(L0.x - 1.2, L0.y + L0.wob, 0), b: new THREE.Vector3(R0.x + R0.piece.n + 0.2, R0.y + R0.wob, 0)};
}
function buildRing(){
  const e = ringEnds(); if (!e) return;
  const h = 7.6, curve = new THREE.CubicBezierCurve3(e.a, new THREE.Vector3(e.a.x - 4, e.a.y + h, 0), new THREE.Vector3(e.b.x + 4, e.b.y + h, 0), e.b);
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
    ring = {mesh: new THREE.Mesh(geo, new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.5, metalness: 0.05}))};
    ring.mesh.renderOrder = 1; group.add(ring.mesh);
  } else { ring.mesh.geometry.dispose(); ring.mesh.geometry = geo; }
  ring.key = `${e.a.x.toFixed(2)},${e.a.y.toFixed(2)},${e.b.x.toFixed(2)},${e.b.y.toFixed(2)},${form}`;
  dirty = true;
}
function maybeRing(){
  const e = ringEnds(); if (!e) return;
  const key = `${e.a.x.toFixed(2)},${e.a.y.toFixed(2)},${e.b.x.toFixed(2)},${e.b.y.toFixed(2)},${form}`;
  if (!ring || ring.key !== key) buildRing();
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
    refreshJoints();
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
    if (sc.ringCut && sc.vCut.size >= 2){ layoutInsertRest(); setMsg(L().bnFitHint); }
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
function afterMove(){ refreshJoints(); maybeRing(); for (const [, j] of joints){ if (j.redraw) drawJoint(j); else placeJoint(j); } }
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
    tweenTo(B, B.x + 3, B.y, 420); place(A);
    setMsg(why === 'blunt' ? L().bnBluntApart : L().bnDrift(sc.enz.id), true);
    APP.say(why === 'blunt' ? L().bnBluntApart : L().bnDrift(sc.enz.id));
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
    // sealed, the molecule is whole again and the site reads as before: the enzyme could cut it again
    const A = j.A, B = j.B, x = A.x, y = A.y;
    const whole = new M.Piece({mol: A.piece.mol, molKey: A.piece.molKey, role: 'window',
      top: [A.piece.top[0], B.piece.top[1]], bot: [A.piece.bot[0], B.piece.bot[1]],
      blocks: [{from: A.piece.cols()[0].p, to: B.piece.cols()[B.piece.n - 1].p}], ends: {l: A.piece.ends.l, r: B.piece.ends.r}});
    removePiece(A); removePiece(B);
    addPiece(whole, x, y, {draggable: false});
    sc.cut = false;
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
    const j = mine[0];
    setMsg(j.state === 'paired' ? L().bnInRegister(j.pairs.length) : j.state === 'touching' ? L().bnTouching : L().bnMismatch, j.state === 'mismatch');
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
function flipHeld(){
  const v = (drag && drag.v) || (sc && sc.kind === 'build' && sc.insert && !pieceSealed(sc.insert) ? sc.insert : null);
  if (!v || !v.isInsert) return false;
  v.piece.flip(); drawPiece(v); v.mesh.material.map = v.tex; place(v);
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
let guardPage = false;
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
  const had = document.activeElement && dom.contains(document.activeElement) ? (document.activeElement.dataset.fk || document.activeElement.dataset.form || '') : '';
  if (noteEl()) noteEl().textContent = Lx.bnModels;
  const shelf = dom.querySelector('.bshelf');
  shelf.setAttribute('aria-label', Lx.bnShelf);
  const pressed = k => tool === k ? 'true' : 'false';
  const showTurn = sc.kind === 'build' && sc.insert && !pieceSealed(sc.insert) && !APP.S.built;
  const showReopen = sc.kind === 'build' && sc.LE && sc.RE && (sc.empty || [...joints.values()].some(j => j.A === sc.LE && j.B === sc.RE));
  shelf.innerHTML = `
    <div class="tools">
      <button type="button" class="btl" data-tool="scissors" aria-pressed="${pressed('scissors')}" data-fk="bench-scissors">
        ${ico('scissors')}<span class="nm"><i style="background:${enzColor(e)}"></i>${Lx.bnScissors(e.id)}</span></button>
      <button type="button" class="btl" data-tool="tape" aria-pressed="${pressed('tape')}" data-fk="bench-tape">${ico('seal')}<span>${Lx.bnTape}</span></button>
      ${showTurn ? `<button type="button" class="btl" data-act="turn" data-fk="bench-turn">${ico('flip')}<span>${Lx.bnTurn}</span></button>` : ''}
      ${showReopen ? `<button type="button" class="btl" data-act="reopen" data-fk="bench-reopen">${ico('restart')}<span>${Lx.bnReopen}</span></button>` : ''}
    </div>
    <div class="bmap">${mapSvg()}</div>
    <div class="bform" role="group" aria-label="${Lx.bnForm}">
      <button type="button" data-form="strip" aria-pressed="${form === 'strip'}">${Lx.bnStrip}</button>
      <button type="button" data-form="helix" aria-pressed="${form === 'helix'}">${Lx.bnHelix}</button>
    </div>`;
  shelf.querySelectorAll('[data-tool]').forEach(b => b.onclick = () => { setTool(tool === b.dataset.tool ? null : b.dataset.tool); });
  shelf.querySelectorAll('[data-form]').forEach(b => b.onclick = () => setForm(b.dataset.form));
  const t = shelf.querySelector('[data-act="turn"]'); if (t) t.onclick = () => { if (!flipHeld()) {} paintChrome(); };
  const r = shelf.querySelector('[data-act="reopen"]'); if (r) r.onclick = reopen;
  shelf.querySelectorAll('[data-site]').forEach(n => {
    const go = () => { if (sc.kind !== 'cut') return; startCut(+n.dataset.site, n.dataset.mol); fitCamera(); };
    n.addEventListener('click', go);
    n.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' '){ ev.preventDefault(); go(); } });
  });
  if (had){ const f = shelf.querySelector(`[data-fk="${had}"], [data-form="${had}"]`); if (f) f.focus({preventScroll: true}); }
  dom.style.setProperty('--shelf-h', shelf.offsetHeight + 'px');
  host.canvas.setAttribute('aria-label', sceneAlt());
}
function sceneAlt(){
  const Lx = L();
  if (sc.kind === 'cut') return Lx.bnAltCut(sc.enz.id, molName(sc.molKey), sc.site, sc.cut);
  return Lx.bnAltBuild(sc.ringCut, sc.vCut.size, !!(APP.S.orient), !!APP.S.built);
}
function mapSvg(){
  const e = sc.enz, Lx = L();
  const tick = (mol, s, x, y, cut, cur, lx, ly) => `<g class="tk${cur ? ' cur' : ''}${cut ? ' cut' : ''}" data-mol="${mol}" data-site="${s}" role="button" tabindex="0"
      aria-label="${Lx.bnMapSite(e.id, molName(mol), s)}"><circle cx="${x}" cy="${y}" r="6.5"/><text x="${lx ?? x}" y="${ly ?? y - 11}">${s}</text></g>`;
  const ps = D.ALL_SITES.plasmid[e.id], vs = D.ALL_SITES.viral[e.id];
  const nP = D.DATA.plasmid.seq.length, nV = D.DATA.viral.seq.length;
  const cutP = sc.kind === 'build' ? sc.ringCut : false;
  let s = `<svg viewBox="0 0 260 70" role="group" aria-label="${Lx.bnMapH}">`;
  s += `<circle class="mol" cx="36" cy="35" r="19"/><text class="ml" x="36" y="38">${Lx.bnPlasmidShort}</text>`;
  ps.forEach(p => { const a = -Math.PI / 2 + 2 * Math.PI * (p - 1) / nP;
    s += tick('plasmid', p, 36 + 19 * Math.cos(a), 35 + 19 * Math.sin(a), cutP, sc.kind === 'cut' && sc.molKey === 'plasmid' && sc.site === p,
      36 + 31 * Math.cos(a), 35 + 31 * Math.sin(a) + 3); });
  s += `<line class="mol" x1="84" y1="40" x2="252" y2="40"/><text class="ml" x="168" y="62">${Lx.bnViralShort}</text>`;
  vs.forEach(p => s += tick('viral', p, 84 + 168 * (p - 1) / (nV - 1), 40, sc.kind === 'build' && sc.vCut.has(p),
    sc.kind === 'cut' && sc.molKey === 'viral' && sc.site === p));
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
  const need = build ? 38 : 32;
  const u = clamp(w / need, 24, 40);              // pixels per column: letters stay at 14 px or more
  cam.left = -w / 2 / u; cam.right = w / 2 / u; cam.top = h / 2 / u; cam.bottom = -h / 2 / u;
  // centre the work in the space above the shelf and its message line
  const shelf = dom && dom.querySelector('.bshelf');
  const freeBottom = h - (shelf ? shelf.offsetHeight + 12 : 80) - 84;
  const freeMid = Math.max(h * 0.3, freeBottom / 2 + 30);
  const content = build ? (2.6 + 7.6 * 0.75 + 0.8 + (-6.2 - 2.0)) / 2 : 0;
  cam.position.set(0, content - (h / 2 - freeMid) / u, 40);
  cam.updateProjectionMatrix();
  if (dom && shelf) dom.style.setProperty('--shelf-h', shelf.offsetHeight + 'px');
  mat.position.set(0, 0, -0.4); mat.scale.set(w / u + 4, h / u + 4, 1);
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
