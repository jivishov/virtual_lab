/* Bench view, the model: pieces of double-stranded DNA as columns of bases, cut at the enzyme's real
   positions and joined only where the bases line up. No DOM and no three.js here, so it can be tested alone.

   Coordinates: base p of the top strand pairs with base p of the bottom strand (1-based, top-strand numbering).
   An enzyme cuts the top strand just after base site + top - 1 and the bottom strand just after site + bot - 1,
   the same rule the rest of the activity uses (cutAfter). */

const COMP = {A: 'T', T: 'A', G: 'C', C: 'G'};
export const comp = c => COMP[c] || c;

export function cutPositions(enz, site){
  return {top: site + enz.top - 1, bot: site + enz.bot - 1};
}
/* the overhang a cut leaves, read 5' to 3' on the strand that carries it (matches endKind in the page) */
export function overhangOf(enz){
  if (enz.bot > enz.top) return {kind: 'sticky', dir: "5′", seq: enz.site.slice(enz.top, enz.bot)};
  if (enz.top > enz.bot) return {kind: 'sticky', dir: "3′", seq: enz.site.slice(enz.bot, enz.top)};
  return {kind: 'blunt', dir: '', seq: ''};
}

/* a molecule: its sequence, whether it is a ring, and its labelled regions */
export function baseAt(mol, p){
  const n = mol.seq.length;
  return mol.seq[((p - 1) % n + n) % n];
}
export function numberOf(mol, p){
  const n = mol.seq.length;
  return ((p - 1) % n + n) % n + 1;
}
export function regionOf(mol, p){
  const q = numberOf(mol, p);
  for (const r of mol.regions) if (q >= r.start && q <= r.end) return r.kind;
  return 'backbone';
}
/* every start of the enzyme's site inside [from, to] (unwrapped numbering) */
export function sitesWithin(mol, enz, from, to){
  const out = [];
  for (let s = from; s + enz.site.length - 1 <= to; s++){
    let ok = true;
    for (let i = 0; i < enz.site.length && ok; i++) if (baseAt(mol, s + i) !== enz.site[i]) ok = false;
    if (ok) out.push(s);
  }
  return out;
}

/* A piece: top strand bases [top0, top1], bottom strand bases [bot0, bot1] (unwrapped numbering), shown as
   blocks: letter blocks {from, to} and compressed blocks {mid: true, from, to, n} drawn n columns wide.
   ends.l / ends.r: 'real' (a cut end), 'cont' (the molecule goes on beyond the view), 'ring' (goes round the ring). */
let seq = 0;
export class Piece {
  constructor(o){
    this.id = o.id || ('p' + (++seq));
    this.mol = o.mol; this.molKey = o.molKey;
    this.top = o.top.slice(); this.bot = o.bot.slice();
    this.blocks = o.blocks.map(b => Object.assign({}, b));
    this.ends = Object.assign({l: 'cont', r: 'cont'}, o.ends || {});
    this.rev = !!o.rev;
    this.role = o.role || 'piece';
    this.siteL = o.siteL ?? null; this.siteR = o.siteR ?? null;
    this._cols = null;
  }
  hasTop(p){ return p >= this.top[0] && p <= this.top[1]; }
  hasBot(p){ return p >= this.bot[0] && p <= this.bot[1]; }
  /* columns as laid out in the forward direction */
  fwdCols(){
    const out = [];
    for (const b of this.blocks){
      if (b.mid){
        for (let i = 0; i < b.n; i++) out.push({mid: true, from: b.from, to: b.to, i, n: b.n, t: '*', b: '*',
          k: regionOf(this.mol, Math.round(b.from + (b.to - b.from) * (i + 0.5) / b.n))});
        continue;
      }
      for (let p = b.from; p <= b.to; p++){
        if (!this.hasTop(p) && !this.hasBot(p)) continue;
        const ch = baseAt(this.mol, p);
        out.push({p, num: numberOf(this.mol, p), t: this.hasTop(p) ? ch : null, b: this.hasBot(p) ? comp(ch) : null,
          k: regionOf(this.mol, p)});
      }
    }
    return out;
  }
  /* columns as shown: turned round, the bottom strand becomes the top one, read the other way */
  cols(){
    if (this._cols) return this._cols;
    const f = this.fwdCols();
    this._cols = this.rev ? f.reverse().map(c => Object.assign({}, c, {t: c.b, b: c.t, flipped: true})) : f;
    return this._cols;
  }
  get n(){ return this.cols().length; }
  /* the ends as shown (turning round swaps them) */
  get endL(){ return this.rev ? this.ends.r : this.ends.l; }
  get endR(){ return this.rev ? this.ends.l : this.ends.r; }
  flip(){ this.rev = !this.rev; this._cols = null; return this; }
  /* single-stranded columns at each end: the overhang as shown */
  overhang(side){
    const c = this.cols(), out = [];
    if (side === 'l'){ for (let i = 0; i < c.length && !(c[i].t && c[i].b); i++) out.push(c[i]); }
    else { for (let i = c.length - 1; i >= 0 && !(c[i].t && c[i].b); i--) out.unshift(c[i]); }
    return out;
  }
  /* where an enzyme site sits in this piece, by column index, with both strands present */
  siteCols(enz){
    const c = this.cols(), out = [];
    for (let i = 0; i + enz.site.length <= c.length; i++){
      let ok = true;
      for (let j = 0; j < enz.site.length && ok; j++){
        const x = c[i + j];
        if (x.mid || !x.t || !x.b || x.t !== enz.site[j]) ok = false;
      }
      if (ok) out.push(i);
    }
    return out;
  }
}

/* cut a piece at an enzyme site that starts at column index i: both strands at their real places */
export function cutPiece(piece, enz, i){
  const c = piece.cols();
  if (piece.rev) throw new Error('cut a piece facing forward');
  const site = c[i].p;
  const at = cutPositions(enz, site);
  const left = new Piece({mol: piece.mol, molKey: piece.molKey, role: piece.role,
    top: [piece.top[0], at.top], bot: [piece.bot[0], at.bot],
    blocks: clipBlocks(piece.blocks, -Infinity, Math.max(at.top, at.bot)),
    ends: {l: piece.ends.l, r: 'real'}});
  const right = new Piece({mol: piece.mol, molKey: piece.molKey, role: piece.role,
    top: [at.top + 1, piece.top[1]], bot: [at.bot + 1, piece.bot[1]],
    blocks: clipBlocks(piece.blocks, Math.min(at.top, at.bot) + 1, Infinity),
    ends: {l: 'real', r: piece.ends.r}});
  left.siteL = piece.siteL ?? null; left.siteR = site;
  right.siteL = site; right.siteR = piece.siteR ?? null;
  return {left, right, site, at, overhang: overhangOf(enz)};
}
/* the cut each shown end came from (turning a piece round swaps them); null for an end that was never cut */
export const endSite = (p, side) => side === 'l' ? (p.rev ? p.siteR : p.siteL) : (p.rev ? p.siteL : p.siteR);
/* two ends that meet were neighbours only if one cut made both, and neither piece was turned round */
export const neighbours = (A, B) => !A.rev && !B.rev && endSite(A, 'r') != null && endSite(A, 'r') === endSite(B, 'l');
function clipBlocks(blocks, lo, hi){
  const out = [];
  for (const b of blocks){
    if (b.mid){ if (b.from >= lo && b.to <= hi) out.push(Object.assign({}, b)); continue; }
    const from = Math.max(b.from, lo), to = Math.min(b.to, hi);
    if (from <= to) out.push({from, to});
  }
  return out;
}

/* Two pieces side by side in one lane, A on the left at column ax, B at bx (integers).
   clash: both have the same strand in one column (they cannot overlap).
   pairs: columns where one piece's top meets the other's bottom; ok when the bases are complementary.
   joinable: both strands run on without a gap (top ends meet top starts, bottom ends meet bottom starts). */
export function contact(A, ax, B, bx){
  const a = A.cols(), b = B.cols();
  const map = new Map();
  a.forEach((c, i) => map.set(ax + i, {A: c}));
  b.forEach((c, i) => { const w = bx + i, m = map.get(w) || {}; m.B = c; map.set(w, m); });
  let clash = false; const pairs = [];
  for (const [w, m] of map){
    if (!m.A || !m.B) continue;
    if ((m.A.t && m.B.t) || (m.A.b && m.B.b)) clash = true;
    if (m.A.t && m.B.b) pairs.push({w, top: m.A.t, bot: m.B.b, ok: comp(m.A.t) === m.B.b});
    if (m.A.b && m.B.t) pairs.push({w, top: m.B.t, bot: m.A.b, ok: comp(m.B.t) === m.A.b});
  }
  pairs.sort((p, q) => p.w - q.w);
  const lastIdx = (cols, key) => { for (let i = cols.length - 1; i >= 0; i--) if (cols[i][key]) return i; return -1; };
  const firstIdx = (cols, key) => cols.findIndex(c => c[key]);
  const abutTop = ax + lastIdx(a, 't') + 1 === bx + firstIdx(b, 't');
  const abutBot = ax + lastIdx(a, 'b') + 1 === bx + firstIdx(b, 'b');
  const realEnds = A.endR === 'real' && B.endL === 'real';
  const joinable = realEnds && !clash && abutTop && abutBot;
  const allOk = pairs.every(p => p.ok);
  const state = !joinable ? (clash ? 'clash' : 'apart') : pairs.length === 0 ? 'touching' : allOk ? 'paired' : 'mismatch';
  return {clash, pairs, abutTop, abutBot, joinable, state, realEnds};
}
/* the column where B must sit for its left end to meet A's right end: the smallest offset with no clash */
export function registerOffset(A, ax, B){
  const span = A.n + B.n + 2;
  let best = null;
  for (let bx = ax - B.n - 1; bx <= ax + span; bx++){
    if (!contact(A, ax, B, bx).clash){ if (best === null) best = bx; }
    else best = null;
  }
  return best;
}

/* ---------- the two scenarios ---------- */
/* Cut step: a window of about 20 base pairs around one site */
export function cutWindow(mol, molKey, enz, site, pad = 7){
  const from = site - pad, to = site + enz.site.length - 1 + pad;
  const ring = !!mol.circular, n = mol.seq.length;
  const lo = ring ? from : Math.max(1, from), hi = ring ? to : Math.min(n, to);
  return new Piece({mol, molKey, role: 'window', top: [lo, hi], bot: [lo, hi], blocks: [{from: lo, to: hi}],
    ends: {l: !ring && lo === 1 ? 'mol' : 'cont', r: !ring && hi === n ? 'mol' : 'cont'}});
}
/* Cut step, two sites: both outer sites of one enzyme in one view, the stretch between them compressed */
export function twoSiteWindow(mol, molKey, enz, s0, s1){
  const len = enz.site.length, n = mol.seq.length;
  const lo = Math.max(1, s0 - 4), hi = Math.min(n, s1 + len + 1);
  return new Piece({mol, molKey, role: 'window', top: [lo, hi], bot: [lo, hi],
    blocks: [{from: lo, to: s0 + len + 1}, {mid: true, from: s0 + len + 2, to: s1 - 5, n: 3}, {from: s1 - 4, to: hi}],
    ends: {l: lo === 1 ? 'mol' : 'cont', r: hi === n ? 'mol' : 'cont'}});
}
/* Build step: the ring's window around its one site, and the viral DNA with both sites in view */
export function buildPieces(plasmid, viral, enz){
  const pSite = sitesWithin(plasmid, enz, 1, plasmid.seq.length)[0];
  const vSites = sitesWithin(viral, enz, 1, viral.seq.length);
  const len = enz.site.length;
  const ringWin = new Piece({mol: plasmid, molKey: 'plasmid', role: 'ring',
    top: [pSite - 3, pSite + len + 2], bot: [pSite - 3, pSite + len + 2],
    blocks: [{from: pSite - 3, to: pSite + len + 2}], ends: {l: 'ring', r: 'ring'}});
  const v0 = vSites[0], v1 = vSites[vSites.length - 1];
  const viralStrip = new Piece({mol: viral, molKey: 'viral', role: 'viral',
    top: [1, viral.seq.length], bot: [1, viral.seq.length],
    blocks: [{from: Math.max(1, v0 - 5), to: v0 + len + 2}, {mid: true, from: v0 + len + 3, to: v1 - 6, n: 4},
             {from: v1 - 5, to: Math.min(viral.seq.length, v1 + len + 4)}],
    ends: {l: v0 - 5 <= 1 ? 'mol' : 'cont', r: v1 + len + 4 >= viral.seq.length ? 'mol' : 'cont'}});
  return {pSite, vSites, ringWin, viralStrip};
}
/* numbers the page shows after building: opened at, piece length, new length (the page computes them too) */
export function buildNumbers(plasmid, viral, enz){
  const pSite = sitesWithin(plasmid, enz, 1, plasmid.seq.length)[0];
  const v = sitesWithin(viral, enz, 1, viral.seq.length);
  const vc = v.map(s => cutPositions(enz, s).top);
  const piece = Math.max(...vc) - Math.min(...vc);
  return {openedAt: cutPositions(enz, pSite).top, piece, newLen: plasmid.seq.length + piece};
}
