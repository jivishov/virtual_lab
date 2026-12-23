/* Mole Tycoon class collector.
   1. Open a new Google Sheet. Extensions > Apps Script. Replace everything there with this file. Save.
   2. Choose "setup" in the toolbar and press Run. Allow access. The key appears in the "Start here" tab.
   3. Deploy > New deployment > Web app. Execute as: Me. Who has access: Anyone. Copy the web app address.
   4. In the game: Notebook > Teacher > My classes > Automatic collection. Paste the address and the key.
   The sheet stays yours. Only people who can open the sheet, or who know the key, can read the results. */
var SKILLS = ['Balance the equation', 'Grams and moles', 'Mole ratio', 'Grams to grams', 'What runs out first', 'Percent yield', 'Count particles', 'Percent composition', 'Gas volume', 'Empirical formula'];
var HEAD = ['Class', 'Student', 'Updated', 'Lights (of 30)', 'Problems', 'Right'].concat(SKILLS, ['Most common mistakes', 'data']);
var ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ', MAX_ROWS = 3000;

function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), props = PropertiesService.getScriptProperties();
  var key = props.getProperty('KEY');
  if (!key) { key = ''; for (var i = 0; i < 10; i++) key += ALPHABET.charAt(Math.floor(Math.random() * 31)); props.setProperty('KEY', key); }
  var start = ss.getSheetByName('Start here') || ss.insertSheet('Start here', 0);
  start.getRange(1, 1, 4, 2).setValues([['Mole Tycoon collector', ''], ['Teacher key', key], ['Keep this key private', 'Anyone who has it can read the class results.'], ['Next step', 'Deploy > New deployment > Web app. Execute as Me, access Anyone.']]);
  var cls = ss.getSheetByName('Classes') || ss.insertSheet('Classes');
  if (cls.getLastRow() < 1) { cls.appendRow(['Id', 'Name', 'Current code']); cls.setFrozenRows(1); }
  var res = ss.getSheetByName('Results') || ss.insertSheet('Results');
  if (res.getLastRow() < 1) {
    res.appendRow(HEAD); res.setFrozenRows(1); res.setFrozenColumns(2); res.hideColumns(HEAD.length);
    var area = res.getRange(2, 7, MAX_ROWS, SKILLS.length), color = ['#F3D9D4', '#FBE8B8', '#D6EBC4', '#9CD3A6'];
    res.setConditionalFormatRules(color.map(function (c, n) { return SpreadsheetApp.newConditionalFormatRule().whenNumberEqualTo(n).setBackground(c).setRanges([area]).build(); }));
  }
  return key;
}

function doGet() { return ContentService.createTextOutput('The Mole Tycoon collector is running.'); }

function doPost(e) {
  var out;
  try { out = handle_(e && e.postData ? String(e.postData.contents) : ''); } catch (err) { out = { ok: 0, w: 'The collector had a problem. Try again.' }; }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function handle_(body) {
  if (!body || body.length > 5000) return { ok: 0, w: 'Bad request.' };
  var q = JSON.parse(body), ss = SpreadsheetApp.getActiveSpreadsheet();
  if (q.op === 'join') { var c = findClass_(ss, idOf_(q.c)); return c ? { ok: 1, label: c.label, has: rowOf_(ss, idOf_(q.c), String(q.s || '').trim()) ? 1 : 0 } : { ok: 0, w: 'Your teacher has no class with this code.' }; }
  if (q.op === 'send') return save_(ss, q.d);
  if (q.op !== 'board' && q.op !== 'class') return { ok: 0, w: 'Bad request.' };
  if (!q.key || q.key !== PropertiesService.getScriptProperties().getProperty('KEY')) return { ok: 0, w: 'Wrong teacher key.' };
  if (q.op === 'class') {
    var id = idOf_(q.code); if (!id) return { ok: 0, w: 'Bad class code.' };
    return locked_(function () { var s = ss.getSheetByName('Classes'), k = findClass_(ss, id), row = [safe_(id, 3), safe_(q.label, 40), safe_(q.code, 5)]; if (k) s.getRange(k.row, 1, 1, 3).setValues([row]); else s.appendRow(row); return { ok: 1 }; });
  }
  var sh = ss.getSheetByName('Results'), n = sh.getLastRow() - 1, rows = n > 0 ? sh.getRange(2, HEAD.length, n, 1).getValues() : [];
  var cs = ss.getSheetByName('Classes'), m = cs.getLastRow() - 1;
  return { ok: 1, rows: rows.map(function (r) { try { return JSON.parse(r[0]); } catch (x) { return null; } }).filter(Boolean), classes: m > 0 ? cs.getRange(2, 1, m, 3).getValues().map(function (r) { return { id: String(r[0]), label: String(r[1]), code: String(r[2]) }; }) : [] };
}

/* one row for each student in a class; the report with the most solved problems stays */
function save_(ss, d) {
  var id = d && idOf_(d.c), name = d && String(d.s || '').trim().slice(0, 40);
  if (!id || !name) return { ok: 0, w: 'Class code or name is missing.' };
  var L = nums_(d.l, 3), N = nums_(d.n, 99999), R = nums_(d.r, 99999);
  var sum = function (a) { return a.reduce(function (t, x) { return t + x; }, 0); };
  var miss = (Array.isArray(d.m) ? d.m : []).slice(0, 4).map(function (x) { return [Math.max(0, Math.min(9, Number(x[0]) | 0)), String(x[1]).slice(0, 90), Math.max(0, Number(x[2]) | 0)]; });
  var clean = { c: String(d.c).slice(0, 5), s: name, t: Number(d.t) || 0, l: L, n: N, r: R, m: miss, v: String(d.v || '').replace(/[^0-3]/g, '').slice(0, 9), f: nums_(d.f, 99999, 2) };
  return locked_(function () {
    var c = findClass_(ss, id); if (!c) return { ok: 0, w: 'Your teacher has no class with this code.' };
    var sh = ss.getSheetByName('Results'), n = sh.getLastRow() - 1, old = rowOf_(ss, id, name), at = old ? old.row : 0;
    if (old && old.solved > sum(N)) return { ok: 1, kept: 1, code: c.code };
    if (!at && n >= MAX_ROWS) return { ok: 0, w: 'The sheet is full.' };
    var row = [safe_(id, 3), safe_(name, 40), new Date(), sum(L), sum(N), sum(R)].concat(L, [safe_(miss.map(function (x) { return SKILLS[x[0]] + ': ' + x[1] + ' (' + x[2] + ')'; }).join('\n'), 600), JSON.stringify(clean)]);
    if (at) sh.getRange(at, 1, 1, row.length).setValues([row]); else sh.appendRow(row);
    return { ok: 1, code: c.code };
  });
}
function rowOf_(ss, id, name) {
  var sh = ss.getSheetByName('Results'), n = sh.getLastRow() - 1; if (n < 1 || !name) return null;
  var v = sh.getRange(2, 1, n, 5).getValues(); for (var i = 0; i < n; i++) if (plain_(v[i][0]) === id && plain_(v[i][1]).toLowerCase() === name.toLowerCase()) return { row: i + 2, solved: Number(v[i][4]) }; return null;
}
function locked_(f) { var l = LockService.getScriptLock(); l.waitLock(20000); try { return f(); } finally { l.releaseLock(); } }
function nums_(a, max, len) { var o = []; for (var i = 0; i < (len || 10); i++) o.push(Math.max(0, Math.min(max, Number(a && a[i]) | 0))); return o; }
/* text that starts like a formula, or like a number, is stored as plain text */
function safe_(v, n) { v = String(v == null ? '' : v).slice(0, n); return /^[=+\-@\t\r\d]/.test(v) ? "'" + v : v; }
function plain_(v) { return String(v).replace(/^'/, '').trim(); }
function findClass_(ss, id) {
  if (!id) return null; var s = ss.getSheetByName('Classes'), n = s.getLastRow() - 1; if (n < 1) return null;
  var v = s.getRange(2, 1, n, 3).getValues(); for (var i = 0; i < n; i++) if (plain_(v[i][0]) === id) return { row: i + 2, label: plain_(v[i][1]), code: plain_(v[i][2]) }; return null;
}
/* the class part of a code, or '' when the check letter is wrong */
function idOf_(code) {
  code = String(code || '').toUpperCase().replace(/[^0-9A-Z]/g, ''); if (code.length !== 5) return '';
  var t = 7; for (var i = 0; i < 4; i++) { var k = ALPHABET.indexOf(code.charAt(i)); if (k < 0) return ''; t = (t + (k + 1) * (i * 2 + 3)) % 31; }
  return ALPHABET.charAt(t) === code.charAt(4) ? code.slice(1, 4) : '';
}
