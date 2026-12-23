/* Mole Tycoon class collector, version 2.
   1. Open a new Google Sheet. Extensions > Apps Script. Replace everything there with this file. Save.
   2. Choose "setup" in the toolbar and press Run. Allow access. The key appears in the "Start here" tab.
   3. Deploy > New deployment > Web app. Execute as: Me. Who has access: Anyone. Copy the web app address.
   4. In the game: Notebook > Teacher > My classes > Automatic collection. Paste the address and the key.
   Already running an older version? Replace the script, run "setup" again, then Deploy > Manage deployments > Edit > New version. The address stays the same.
   The sheet stays yours. Only people who can open the sheet, or who know the key, can read the results.

   Results: one row for each student, the latest totals.
   History: one row for each student and day, so you can chart growth.
   Students: your list with personal codes. Edit the list in the game, not here. */
var SKILLS = ['Balance the equation', 'Grams and moles', 'Mole ratio', 'Grams to grams', 'What runs out first', 'Percent yield', 'Count particles', 'Percent composition', 'Gas volume', 'Empirical formula'];
var HEAD = ['Class', 'Class name', 'Student', 'Confirmed', 'Updated', 'Lights (of 30)', 'Problems', 'Right', 'Active minutes', 'Last played', 'Why questions right first try', 'Why questions answered'].concat(SKILLS, ['Most common mistakes', 'data']);
var HIST = ['Class', 'Class name', 'Student', 'Date', 'Active minutes', 'Problems', 'Right', 'Lights (of 30)', 'day'];
var STUD = ['Class', 'Student', 'Personal code', 'id', 'key'];
var ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ', MAX_ROWS = 3000, MAX_HISTORY = 40000, LOOK_BACK = 4000;

function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), props = PropertiesService.getScriptProperties();
  var key = props.getProperty('KEY');
  if (!key) { key = ''; for (var i = 0; i < 10; i++) key += ALPHABET.charAt(Math.floor(Math.random() * 31)); props.setProperty('KEY', key); }
  var start = ss.getSheetByName('Start here') || ss.insertSheet('Start here', 0);
  start.getRange(1, 1, 4, 2).setValues([['Mole Tycoon collector', 'version 2'], ['Teacher key', key], ['Keep this key private', 'Anyone who has it can read the class results.'], ['Next step', 'Deploy > New deployment > Web app. Execute as Me, access Anyone.']]);
  tab_(ss, 'Classes', ['Id', 'Name', 'Current code'], []);
  tab_(ss, 'Students', STUD, [4, 5]);
  tab_(ss, 'History', HIST, [9]);
  var res = tab_(ss, 'Results', HEAD, [HEAD.length]);
  if (res.getMaxRows() < MAX_ROWS) res.insertRowsAfter(res.getMaxRows(), MAX_ROWS - res.getMaxRows());
  var area = res.getRange(2, HEAD.indexOf(SKILLS[0]) + 1, MAX_ROWS - 1, SKILLS.length), color = ['#F3D9D4', '#FBE8B8', '#D6EBC4', '#9CD3A6'];
  res.setFrozenColumns(3);
  res.setConditionalFormatRules(color.map(function (c, n) { return SpreadsheetApp.newConditionalFormatRule().whenNumberEqualTo(n).setBackground(c).setRanges([area]).build(); }));
  return key;
}
/* a tab with the right header; an older layout is kept under another name */
function tab_(ss, name, head, hide) {
  var s = ss.getSheetByName(name);
  if (s && s.getLastRow() > 0 && s.getRange(1, 1, 1, head.length).getValues()[0].join('|') !== head.join('|')) { s.setName(name + ' (older) ' + new Date().getTime()); s = null; }
  if (!s) s = ss.insertSheet(name);
  if (s.getLastRow() < 1) { s.appendRow(head); s.setFrozenRows(1); hide.forEach(function (c) { s.hideColumns(c); }); }
  return s;
}

function doGet() { return ContentService.createTextOutput('The Mole Tycoon collector is running.'); }

function doPost(e) {
  var out;
  try { out = handle_(e && e.postData ? String(e.postData.contents) : ''); } catch (err) { out = { ok: 0, w: 'The collector had a problem. Try again.' }; }
  out.v = 2;
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

var NEED = { ok: 0, need: 1, w: 'This class uses personal codes. Ask your teacher for yours, then type it here.' };
function handle_(body) {
  if (!body || body.length > 60000) return { ok: 0, w: 'Bad request.' };
  var q = JSON.parse(body), ss = SpreadsheetApp.getActiveSpreadsheet();
  if (q.op === 'join') return join_(ss, q);
  if (q.op === 'send') return save_(ss, String(q.m || ''));
  if (q.op !== 'board' && q.op !== 'class') return { ok: 0, w: 'Bad request.' };
  if (!q.key || q.key !== PropertiesService.getScriptProperties().getProperty('KEY')) return { ok: 0, w: 'Wrong teacher key.' };
  return q.op === 'class' ? class_(ss, q) : board_(ss);
}

/* the teacher makes or changes a class, with its student list */
function class_(ss, q) {
  var id = idOf_(q.code); if (!id) return { ok: 0, w: 'Bad class code.' };
  return locked_(function () {
    var s = ss.getSheetByName('Classes'), k = findClass_(ss, id), row = [safe_(id, 3), safe_(q.label, 40), safe_(q.code, 5)];
    if (k) s.getRange(k.row, 1, 1, 3).setValues([row]); else s.appendRow(row);
    if (Array.isArray(q.list)) {
      var t = ss.getSheetByName('Students'), all = rows_(t, STUD.length), keep = all.filter(function (r) { return plain_(r[0]) !== id; }).map(function (r) { return r.map(function (x) { return safe_(plain_(x), 40); }); });
      var mine = q.list.slice(0, 200).map(function (x) { return [safe_(id, 3), safe_(x[0], 40), safe_(x[1], 6), safe_(x[2], 8), safe_(x[3], 32)]; }), next = keep.concat(mine);
      if (all.length) t.getRange(2, 1, all.length, STUD.length).clearContent();
      if (next.length + 1 > t.getMaxRows()) t.insertRowsAfter(t.getMaxRows(), next.length + 1 - t.getMaxRows());
      if (next.length) t.getRange(2, 1, next.length, STUD.length).setValues(next);
    }
    return { ok: 1 };
  });
}

function board_(ss) {
  var lists = {}; rows_(ss.getSheetByName('Students'), STUD.length).forEach(function (r) { var id = plain_(r[0]); (lists[id] = lists[id] || []).push([plain_(r[1]), plain_(r[2]), plain_(r[3]), plain_(r[4])]); });
  return {
    ok: 1, lists: lists,
    rows: rows_(ss.getSheetByName('Results'), HEAD.length).map(function (r) { try { return JSON.parse(r[HEAD.length - 1]); } catch (x) { return null; } }).filter(Boolean),
    classes: rows_(ss.getSheetByName('Classes'), 3).map(function (r) { return { id: plain_(r[0]), label: plain_(r[1]), code: plain_(r[2]) }; })
  };
}

/* a student joins: by personal code when the class has a list, by name when it has none */
function join_(ss, q) {
  var id = idOf_(q.c), c = findClass_(ss, id); if (!c) return { ok: 0, w: 'Your teacher has no class with this code.' };
  var L = list_(ss, id);
  if (q.p) { var me = find_(L, q.p); return me && sign_(me.h, 'join' + id) === q.g ? { ok: 1, label: c.label, s: me.s } : { ok: 0, need: 1, w: 'That personal code is not on the list for this class. Check it with your teacher.' }; }
  if (L.length) return NEED;
  return { ok: 1, label: c.label, has: rowOf_(ss, id, String(q.s || '').trim()) ? 1 : 0 };
}

/* one row for each student in a class; the report with the most solved problems stays */
function save_(ss, msg) {
  var m = msg.length < 6000 && /^MT1\.([\w-]+)\.[0-9a-z]+(?:\.([0-9a-f]{20}))?$/.exec(msg); if (!m) return { ok: 0, w: 'Bad report.' };
  var d = JSON.parse(text_(m[1])), id = idOf_(d.c); if (!id) return { ok: 0, w: 'The class code is missing.' };
  var L = nums_(d.l, 3), N = nums_(d.n, 99999), R = nums_(d.r, 99999), W = String(d.w || '').replace(/[^0-2]/g, '-').slice(0, 24);
  var sum = function (a) { return a.reduce(function (t, x) { return t + x; }, 0); }, count = function (c) { return W.split(c).length - 1; };
  var miss = (Array.isArray(d.m) ? d.m : []).slice(0, 4).map(function (x) { return [Math.max(0, Math.min(9, Number(x[0]) | 0)), String(x[1]).slice(0, 90), Math.max(0, Number(x[2]) | 0)]; });
  var D = (Array.isArray(d.d) ? d.d : []).slice(-30).map(function (e) { return nums_(e, 99999, 5); }).filter(function (e) { return e[0] > 0; });
  var clean = { c: String(d.c).slice(0, 5), s: String(d.s || '').trim().slice(0, 40), t: Number(d.t) || 0, l: L, n: N, r: R, m: miss, v: String(d.v || '').replace(/[^0-3]/g, '').slice(0, 9), f: nums_(d.f, 99999, 2), w: W, a: nums_([d.a], 999999, 1)[0], d: D };
  return locked_(function () {
    var c = findClass_(ss, id); if (!c) return { ok: 0, w: 'Your teacher has no class with this code.' };
    var list = list_(ss, id), name = clean.s, sure = 0;
    if (list.length) {
      var me = find_(list, d.p); if (!me || !m[2] || sign_(me.h, m[1]) !== m[2]) return NEED;
      name = me.s; sure = 1; clean.p = me.p; clean.x = 1;
    } else if (d.p) { clean.p = String(d.p).slice(0, 8); name = name || 'Personal code ' + clean.p; }
    if (!name) return { ok: 0, w: 'The name is missing.' };
    clean.s = name;
    var sh = ss.getSheetByName('Results'), n = sh.getLastRow() - 1, old = rowOf_(ss, id, name);
    if (old && old.solved > sum(N) && (old.sure || !sure)) return { ok: 1, kept: 1, code: c.code, s: sure ? name : '' };
    if (!old && n >= MAX_ROWS - 1) return { ok: 0, w: 'The sheet is full.' };
    var row = [safe_(id, 3), safe_(c.label, 40), safe_(name, 40), sure ? 'yes' : 'no', new Date(), sum(L), sum(N), sum(R), clean.a, D.length ? date_(D[D.length - 1][0]) : '', count('0'), count('0') + count('1') + count('2')].concat(L, [safe_(miss.map(function (x) { return SKILLS[x[0]] + ': ' + x[1] + ' (' + x[2] + ')'; }).join('\n'), 600), JSON.stringify(clean)]);
    if (old) sh.getRange(old.row, 1, 1, row.length).setValues([row]); else sh.appendRow(row);
    history_(ss, id, c.label, name, D);
    return { ok: 1, code: c.code, s: sure ? name : '' };
  });
}

/* today's row is updated, missing days are added */
function history_(ss, id, label, name, D) {
  var sh = ss.getSheetByName('History'), n = sh.getLastRow() - 1, skip = Math.max(0, n - LOOK_BACK), at = {};
  if (n - skip > 0) sh.getRange(2 + skip, 1, n - skip, HIST.length).getValues().forEach(function (r, i) { if (plain_(r[0]) === id && plain_(r[2]).toLowerCase() === name.toLowerCase()) at[Number(r[8])] = 2 + skip + i; });
  D.forEach(function (e, i) {
    if (i < D.length - 7) return;
    var b = D[i - 1] || (D.length > 29 ? e : [0, 0, 0, 0, 0]), row = [safe_(id, 3), safe_(label, 40), safe_(name, 40), date_(e[0]), e[1], Math.max(0, e[2] - b[2]), Math.max(0, e[3] - b[3]), e[4], e[0]];
    if (at[e[0]]) { if (i === D.length - 1) sh.getRange(at[e[0]], 1, 1, row.length).setValues([row]); } else if (n < MAX_HISTORY) sh.appendRow(row);
  });
}

function rowOf_(ss, id, name) {
  if (!name) return null; var v = rows_(ss.getSheetByName('Results'), 7);
  for (var i = 0; i < v.length; i++) if (plain_(v[i][0]) === id && plain_(v[i][2]).toLowerCase() === name.toLowerCase()) return { row: i + 2, solved: Number(v[i][6]), sure: v[i][3] === 'yes' };
  return null;
}
function rows_(s, w) { var n = s.getLastRow() - 1; return n > 0 ? s.getRange(2, 1, n, w).getValues() : []; }
function list_(ss, id) { return rows_(ss.getSheetByName('Students'), STUD.length).filter(function (r) { return plain_(r[0]) === id; }).map(function (r) { return { s: plain_(r[1]), p: plain_(r[3]), h: plain_(r[4]) }; }); }
function find_(L, p) { return p ? L.filter(function (q) { return q.p === p; })[0] : null; }
function locked_(f) { var l = LockService.getScriptLock(); l.waitLock(20000); try { return f(); } finally { l.releaseLock(); } }
function nums_(a, max, len) { var o = []; for (var i = 0; i < (len || 10); i++) o.push(Math.max(0, Math.min(max, Number(a && a[i]) | 0))); return o; }
/* text that starts like a formula, or like a number, is stored as plain text */
function safe_(v, n) { v = String(v == null ? '' : v).slice(0, n); return /^[=+\-@\t\r\d]/.test(v) ? "'" + v : v; }
function plain_(v) { return String(v).replace(/^'/, '').trim(); }
function date_(day) { var u = new Date(day * 864e5); return new Date(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate()); }
function text_(b) { while (b.length % 4) b += '='; return Utilities.newBlob(Utilities.base64DecodeWebSafe(b)).getDataAsString('UTF-8'); }
function sign_(key, s) { return Utilities.computeHmacSha256Signature(s, key).map(function (x) { return ('0' + (x & 255).toString(16)).slice(-2); }).join('').slice(0, 20); }
function findClass_(ss, id) {
  if (!id) return null; var v = rows_(ss.getSheetByName('Classes'), 3);
  for (var i = 0; i < v.length; i++) if (plain_(v[i][0]) === id) return { row: i + 2, label: plain_(v[i][1]), code: plain_(v[i][2]) };
  return null;
}
/* the class part of a code, or '' when the check letter is wrong */
function idOf_(code) {
  code = String(code || '').toUpperCase().replace(/[^0-9A-Z]/g, ''); if (code.length !== 5) return '';
  var t = 7; for (var i = 0; i < 4; i++) { var k = ALPHABET.indexOf(code.charAt(i)); if (k < 0) return ''; t = (t + (k + 1) * (i * 2 + 3)) % 31; }
  return ALPHABET.charAt(t) === code.charAt(4) ? code.slice(1, 4) : '';
}
