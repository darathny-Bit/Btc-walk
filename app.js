/* BTC Walk: the phone's Field Notes for BTC.
   The day is the chat: open it and type. Notes, photos, clashes ("what changed ; what next") and actions (@person)
   all go in the day's one chat. Close Day sends the day to BTC through btc-drop, locked with the team password; actions
   go on their own straight away. BTC files it into your Field Notes. The job comes from btc-drop too (Settings › BTC);
   the phone follows the job BTC sends and moves to a new one by itself (2.29). Nothing goes anywhere else. */
'use strict';
(function () {
  var VERSION = '2.38';
  // iPhone (2.16.1): iOS 27 lays a frozen glass blur over the top of home-screen web apps, so on an iPhone or iPad the top
  // bar is taller, its buttons shifted down below the haze. Undo with the 'ios' class.
  if (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) document.documentElement.classList.add('ios');
  if (/Android/i.test(navigator.userAgent)) document.documentElement.classList.add('android');   // 2.27: Android's own Back owns both screen edges
  var FORMAT = 'btcwalk', PFORMAT = 'btcproject';

  // ---------- the demo job (generic) ----------
  var DEMO = {
    format: PFORMAT, v: 1, made: null, demo: true,
    project: { id: 'demo-dragon', code: 'DRAGON', name: 'Dragon WWTP (demo)' },
    tags: ['S1-AIT-420', 'S1-LIT-421', 'S1-XV-411', 'S2-LIT-422', 'BL-B-201'],   // made-up plant tags: @ offers them in commissioning mode
    people: [{ name: 'Sam Rivers', handle: 'SR', team: true, role: 'Commissioning Manager' }, { name: 'Alex Kerr', handle: 'AK', team: true, role: 'Lead Commissioning Engineer' }, { name: 'Nikau Hale', handle: 'NH', team: true, role: 'Commissioning Engineer' }, { name: 'Jo Tamati', handle: 'JT', team: true, role: 'Automation Engineer' }, { name: 'Pat Lee', handle: 'PL', team: false }],
    parties: [{ name: 'Beca', contact: 'Pat Lee', role: 'Engineer' }, { name: 'DDC', contact: '', role: 'Client' }],
    areas: [
      { name: 'Inlet works', itps: [{ code: 'ITP-01', title: 'Inlet screens', lines: [{ no: '2.1', text: 'Screen frame set out' }, { no: '2.2', text: 'Screen installed and levelled' }, { no: '3.1', text: 'Wash press wired' }] },
        { code: 'ITP-02', title: 'Inlet pumps', lines: [{ no: '2.1', text: 'Pump plinths grouted' }, { no: '2.2', text: 'Pumps set and aligned' }, { no: '3.1', text: 'Discharge pipework pressure test' }] }] },
      { name: 'SBR 1', itps: [{ code: 'ITP-05', title: 'SBR 1 diffusers', lines: [{ no: '2.1', text: 'Grid levelled' }, { no: '2.2', text: 'Clean water leak test' }] },
        { code: 'ITP-06', title: 'SBR 1 decanter', lines: [{ no: '3.1', text: 'Decanter bracket installed' }, { no: '3.2', text: 'Hold-down bolts torqued' }, { no: '3.3', text: 'Limit switches set' }] }] },
      { name: 'Blowers', itps: [{ code: 'ITP-08', title: 'Blowers' }] },
      { name: 'Chemical dosing', itps: [{ code: 'ITP-09', title: 'Dosing skid' }] }],
    flowons: [{ no: 'FO-001', area: 'SBR 1', itp: 'ITP-06', desc: 'Decanter bracket moved 40 mm east to clear the handrail', action: 'mech shop drawing and limit switch to suit' }]
  };

  // ---------- storage: IndexedDB (photos are big) ----------
  var db = null;
  function idb() {
    if (db) return Promise.resolve(db);
    return new Promise(function (res, rej) {
      var r = indexedDB.open('btc-walk', 1);
      r.onupgradeneeded = function () { var d = r.result; d.createObjectStore('kv'); var s = d.createObjectStore('entries', { keyPath: 'id' }); s.createIndex('proj', 'proj'); };
      r.onsuccess = function () { db = r.result; res(db); };
      r.onerror = function () { rej(r.error); };
    });
  }
  function tx(store, mode, fn) {
    return idb().then(function (d) { return new Promise(function (res, rej) { var t = d.transaction(store, mode), s = t.objectStore(store), out = fn(s); t.oncomplete = function () { res(out instanceof IDBRequest ? out.result : undefined); }; t.onerror = function () { rej(t.error); }; }); });
  }
  var kvGet = function (k) { return tx('kv', 'readonly', function (s) { return s.get(k); }); };
  var kvSet = function (k, v) { return tx('kv', 'readwrite', function (s) { s.put(v, k); }); };
  var putEntry = function (e) { return tx('entries', 'readwrite', function (s) { s.put(e); }); };
  var delEntry = function (id) { return tx('entries', 'readwrite', function (s) { s.delete(id); }); };
  var allEntries = function (proj) { return tx('entries', 'readonly', function (s) { return s.index('proj').getAll(proj); }); };

  // ---------- state ----------
  var S = { proj: null, me: null, entries: [], view: 'days', day: null, find: '', findAll: '', filter: 'all', edit: null, photos: [], as: null, loc: null, wx: {} };
  var $ = function (id) { return document.getElementById(id); };
  var main = $('main');
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function today() { return ymd(new Date()); }
  function dayDate(s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2], 12); }
  function addDays(s, n) { var d = dayDate(s); d.setDate(d.getDate() + n); return ymd(d); }
  var WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function dayLabel(s) { var d = dayDate(s); return WD[d.getDay()] + ' ' + d.getDate() + ' ' + MO[d.getMonth()]; }
  function hm(iso) { var d = new Date(iso); return isNaN(d) ? '' : pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  var toastT = null;
  // A quiet pill at the bottom; with Undo when the last thing can be taken back (2.0: mistakes cost nothing).
  var toastUndo = null;
  function toast(msg, bad, undo) {
    var t = $('toast'); toastUndo = undo || null;
    t.innerHTML = '<span class="tt">' + esc(msg) + '</span>' + (undo ? '<button type="button" class="tu" data-act="undo">' + esc(undo.label || 'Undo') + '</button>' : '');
    t.className = 'toast' + (bad ? ' bad' : ''); t.hidden = false; void t.offsetWidth; t.classList.add('pop'); clearTimeout(toastT);
    toastPlace();
    toastT = setTimeout(function () { hideToast(); toastUndo = null; }, bad ? 5000 : undo ? (undo.ms || 4000) : 2400);
  }
  // 2.30: the pill sits just above the buttons at the foot (on a day, above the box and its chips), and a day's lines make
  // room under it, so it never covers the line you just logged.
  function toastPlace() {
    var t = $('toast'); if (!t) return;
    var a = t.hidden || sheetOpen() ? null : S.view === 'day' ? document.querySelector('.comp') : main.querySelector('.foot');
    t.style.bottom = a ? Math.round(innerHeight - a.getBoundingClientRect().top + 10) + 'px' : '';
    var c = $('chat'); if (!c) return;
    if (a && S.view === 'day') { var was = c.scrollHeight - c.scrollTop - c.clientHeight < 40; c.style.paddingBottom = (t.offsetHeight + 18) + 'px'; if (was) c.scrollTop = c.scrollHeight; }
    else c.style.paddingBottom = '';
  }
  window.addEventListener('resize', function () { toastPlace(); requestAnimationFrame(toastPlace); setTimeout(toastPlace, 250); });   // the keyboard up or down
  function hideToast() { var t = $('toast'); t.hidden = true; toastPlace(); }
  function uid() { return (S.me ? S.me.handle : 'X') + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7); }

  // ---------- reading a line ----------
  // Checked in order: "at <place>" moves you · a clash (what changed, then -- ; → or ->, or starts clash / bridge)
  // · an action (@person, P1–P3, a due date, or a doing word first) · else a note. @ is who or where.
  var VERBS = /^(fix|replace|check|move|install|remove|update|confirm|chase|order|book|label|test|need to)\b/i;
  var SEP = /\s*(--|;|→|->)\s*/;
  var DAYS = { mon: 1, monday: 1, tue: 2, tues: 2, tuesday: 2, wed: 3, wednesday: 3, thu: 4, thur: 4, thurs: 4, thursday: 4, fri: 5, friday: 5, saturday: 6, sunday: 0 };
  function places() {
    var p = S.proj, out = [];
    (p.areas || []).forEach(function (a) { out.push({ kind: 'area', name: a.name, area: a.name, itp: '' }); (a.itps || []).forEach(function (i) { out.push({ kind: 'itp', name: i.code, area: a.name, itp: i.code, sub: i.title }); }); });
    if (S.cx) (p.tags || []).forEach(function (t) { out.push({ kind: 'tag', name: t, tag: t }); });   // plant tags: commissioning mode only (2.19)
    return out;
  }
  var key = function (s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ''); };
  // Parties (2.4): outside companies for the job (Beca, the client). The project file's parties, plus ones first @'d on
  // this phone (kept per job, shipped until BTC knows them). An @ that isn't a person or a place is a party.
  function partiesAll() { var have = {}, out = []; (S.proj.parties || []).concat(S.newParties || []).forEach(function (p) { var k = key(p.name); if (k && !have[k]) { have[k] = 1; out.push(p); } }); return out; }
  function partyBy(h) { var k = key(h); return k ? partiesAll().filter(function (p) { return key(p.name) === k; })[0] || null : null; }
  var RAISED = /\b(asked|asks|asking|wants|wanted|requested|requests|request|raised|raises|comment|comments|commented|query|queried|queries|says|said|noted|flagged|instructed|required|requires)\b/i;
  function person(h) { var k = key(h); return (S.proj.people || []).filter(function (p) { return key(p.handle) === k || key(p.name) === k || key(String(p.name).split(' ')[0]) === k; })[0] || null; }
  function placeAt(text, i) {   // longest place name after the @ at i (spaces allowed): { place, len } or null
    var rest = text.slice(i + 1).toLowerCase(), best = null;
    places().forEach(function (p) { var n = p.name.toLowerCase(); if (rest.indexOf(n) === 0 && !/[a-z0-9]/i.test(rest.charAt(n.length) || '') && (!best || n.length > best.name.length)) best = p; });
    if (best) return { place: best, len: best.name.length };
    var m = /^(\S+)/.exec(text.slice(i + 1)), k = m ? key(m[1].replace(/[,.;:]+$/, '')) : '';
    var hit = k ? places().filter(function (p) { return key(p.name) === k; })[0] : null;
    return hit ? { place: hit, len: m[1].replace(/[,.;:]+$/, '').length } : null;
  }
  function parseDue(text, base) {
    var t = ' ' + text + ' ', m, due = '';
    var cut = function (re, val) { if (due) return; var mm = re.exec(t); if (mm) { due = val(mm); t = t.slice(0, mm.index) + ' ' + t.slice(mm.index + mm[0].length); } };
    var nextDow = function (dow, skipWeek) { var d = dayDate(base), diff = (dow - d.getDay() + 7) % 7; if (diff === 0) diff = 7; if (skipWeek) diff += 7; d.setDate(d.getDate() + diff); return ymd(d); };
    cut(/\s(?:by\s+|on\s+|due\s+)?(?:today)\s/i, function () { return base; });
    cut(/\s(?:by\s+|on\s+|due\s+)?(?:tomorrow|tmrw)\s/i, function () { return addDays(base, 1); });
    cut(/\s(?:by\s+)?(?:eow|end of (?:the )?week)\s/i, function () { return nextDow(5, false) === addDays(base, 7) && dayDate(base).getDay() === 5 ? base : nextDow(5, false); });
    cut(/\s(?:by\s+)?next week\s/i, function () { return nextDow(1, false); });
    cut(/\s(?:by\s+)?in (\d{1,2}) days?\s/i, function (mm) { return addDays(base, +mm[1]); });
    cut(/\s(?:by\s+|on\s+|due\s+)?next (mon(?:day)?|tue(?:s|sday)?|wed(?:nesday)?|thu(?:r|rs|rsday)?|fri(?:day)?|saturday|sunday)\s/i, function (mm) { var dow = DAYS[mm[1].toLowerCase()]; var d = nextDow(dow, false); return addDays(d, dayDate(d) - dayDate(base) < 7 * 864e5 ? 7 : 0); });
    cut(/\s(?:by\s+|on\s+|due\s+)?(mon(?:day)?|tue(?:s|sday)?|wed(?:nesday)?|thu(?:r|rs|rsday)?|fri(?:day)?|saturday|sunday)\s/i, function (mm) { return nextDow(DAYS[mm[1].toLowerCase()], false); });
    cut(/\s(?:by\s+|on\s+|due\s+)?(\d{1,2})[-\/](\d{1,2})(?:[-\/](\d{2,4}))?\s/, function (mm) {
      var y = mm[3] ? (+mm[3] < 100 ? 2000 + +mm[3] : +mm[3]) : dayDate(base).getFullYear(), d = new Date(y, +mm[2] - 1, +mm[1], 12);
      if (!mm[3] && ymd(d) < base) d.setFullYear(y + 1); return ymd(d); });
    return { due: due, text: t.replace(/\s{2,}/g, ' ').trim() };
  }
  // A word and a full stop at the start says what it is (1.6): note. action. clash. ITP. (the word is dropped; flow. still works). ITP is
  // evidence for an ITP line: @ITP-06 3.2 files it on that line in Build; plain @ITP (or no ITP) leaves it to sort on the
  // PC. @clash is the same as clash. (and the old @flow-on).
  // 2.1: delay. (lost time, "2h"), instruction. (EI/SI, who gave it with @), crew. (who's on site, "civils 6, sparkies 4"),
  // visitor. and weather. (or a weather word on its own line: rainy, fine, windy…).
  var LEAD = /^(note|action|clash|force|bridge|flow(?:-?on)?|itp|delay|instruction|instr|ei|si|crew|labour|visitor|visit|weather|wx|lesson|ll)\.(?=\s|$)\s*/i;
  var LEADMAP = { lesson: 'lesson', ll: 'lesson', delay: 'delay', instruction: 'instruction', instr: 'instruction', ei: 'instruction', si: 'instruction', crew: 'crew', labour: 'crew', visitor: 'visitor', visit: 'visitor', weather: 'weather', wx: 'weather' };
  // 2.3: a line only about the weather is weather, however it's said ("pissing down since lunch", "8 deg and blowing a gale").
  // Every word has to be a weather word, a small word, a time or a number with a unit; at least one has to say something.
  var WXCORE = /^(cleared|clearing|fine|sunny|sun|clear|dry|cloudy|cloud|clouds|overcast|grey|gray|showers?|showery|drizzle|drizzly|drizzling|spitting|mizzle|rain|rainy|raining|rained|wet|pouring|poured|pissing|bucketing|hosing|teeming|storm|stormy|thunder|thunderstorm|lightning|hail|hailing|sleet|snow|snowing|windy|gusty|gusts?|gale|breezy|breeze|wind|calm|still|cold|freezing|chilly|cool|warm|hot|scorcher|boiling|muggy|humid|frost|frosty|fog|foggy|mist|misty|southerly|northerly|easterly|westerly|nor'?west(er|erly)?|sou'?west(er|erly)?|nor'?east(er|erly)?|sou'?east(er|erly)?)$/;
  var WXFILL = /^(it|it's|its|is|was|been|has|very|really|bit|abit|a|quite|pretty|real|super|and|&|but|with|since|from|till|until|this|morning|arvo|afternoon|evening|night|lunch|lunchtime|smoko|now|still|all|day|today|getting|got|started|starting|stopped|stopping|eased|easing|light|heavy|down|up|the|of|out|then|later|at|on|off|again|bloody|mm|skies|sky|nice|good|bad|rubbish|horrible|shocking|blowing|blowy|patchy|odd|few|some|on-off|on\/off|hours?|hrs?|h|deg|degs|degrees|c|°|°c|km\/h|kmh|kph|knots?|kts?|to|ish|-|–|odd)$/;
  function isWxLine(t) {
    var w = String(t || '').toLowerCase().replace(/[.,!;:()]+/g, ' ').replace(/(\d)(deg|degs|degrees|°c?|c|km\/h|kmh|kph|kts?|knots?|h|hrs?|mm)\b/g, '$1 $2').split(/\s+/).filter(Boolean), core = 0;
    if (!w.length || w.length > 14) return false;
    for (var k = 0; k < w.length; k++) {
      var x = w[k].replace(/^[-–]+|[-–]+$/g, '') || w[k];
      if (WXCORE.test(x)) { core++; continue; }
      if (/^-?\d{1,3}(\.\d)?$/.test(x) && /^(deg|degs|degrees|°|°c|c)$/.test(w[k + 1] || '')) { core++; continue; }
      if (/^-?\d{1,3}(\.\d)?$/.test(x) || /^\d{1,2}[:.]\d{2}$/.test(x) || /^\d{1,2}(am|pm)$/.test(x)) continue;
      if (WXFILL.test(x)) continue;
      return false;
    }
    return core > 0;
  }
  // What a weather line says, part by part; anything not said stays the forecast. Temperatures are always °C (8 deg, 8°, 8 degrees).
  function wxParse(t) {
    t = String(t || '').toLowerCase(); var o = {};
    if (/heavy rain|pouring|poured|pissing|bucketing|hosing|teeming|storm|thunder|hail/.test(t)) o.sky = 'heavy';
    else if (/\b(rain|rainy|raining|rained|wet|sleet|snow|snowing)\b/.test(t) && !/\b(stopped|eased|cleared|dried)\b/.test(t)) o.sky = 'rain';
    else if (/shower|drizzl|spitting|mizzle/.test(t)) o.sky = 'showers';
    else if (/\b(cleared|clearing)\b/.test(t)) o.sky = 'fine';
    else if (/overcast|cloud|fog|mist|grey|gray|\b(stopped|eased)\b/.test(t)) o.sky = 'cloudy';
    else if (/\b(fine|sunny|sun|clear|dry|scorcher)\b/.test(t)) o.sky = 'fine';
    var m = /(-?\d{1,2}(?:\.\d)?)\s*(°|deg|degs|degrees|c\b)/.exec(t); if (m) o.temp = Math.round(+m[1]);
    else if (/\b(cold|freezing|chilly)\b|frost/.test(t)) o.feel = 'cold'; else if (/\b(hot|scorcher|boiling|muggy|humid)\b/.test(t)) o.feel = 'hot';
    var w = /(\d{1,3})\s*(km\/?h|kph)/.exec(t), kn = /(\d{1,3})\s*(knots?|kts?)\b/.exec(t); if (w) o.wind = +w[1]; else if (kn) o.wind = Math.round(+kn[1] * 1.852);
    if (/windy|gust|gale|blowing|blowy|breez|southerly|northerly|easterly|westerly|nor'?west|sou'?west|nor'?east|sou'?east/.test(t)) o.windy = true; if (/\bcalm\b/.test(t)) o.windy = false;
    return o;
  }
  function lostHours(t) { var h = /(\d+(?:\.\d+)?)\s*(h|hr|hrs|hour|hours)\b/i.exec(t), mm = /(\d+)\s*(m|min|mins|minutes)\b/i.exec(t); return (h ? +h[1] : 0) + (mm ? +mm[1] / 60 : 0); }
  function crewOf(t) { var out = [], re = /([A-Za-z][A-Za-z &'-]*?)\s+(\d+)(?=\s*(,|;|$|\s+[A-Za-z]))/g, m; while ((m = re.exec(t))) out.push({ who: m[1].trim(), n: +m[2] }); return out; }
  function lineOf(code, no) { var it = itpByCode(code); return it && (it.lines || []).filter(function (l) { return l.no === no; })[0] || null; }
  function itpByCode(code) { var k = key(code), hit = null; (S.proj.areas || []).forEach(function (a) { (a.itps || []).forEach(function (i) { if (!hit && key(i.code) === k) hit = i; }); }); return hit; }
  function parse(raw, day) {
    var text = String(raw || '').trim(), out = { type: 'note', text: '', action: '', who: '', area: '', itp: '', tag: '', line: '', priority: '', due: '', move: null, notFound: [], forced: '' };
    if (!text) return out;
    var ld = LEAD.exec(text);
    if (ld) { var w = ld[1].toLowerCase(); out.forced = LEADMAP[w] || (w === 'itp' ? 'itp' : /^(flow|clash|force|bridge)/.test(w) ? 'flowon' : w); text = text.slice(ld[0].length); }
    else if (isWxLine(text)) out.forced = 'weather';
    if (out.forced === 'weather' || out.forced === 'crew') { out.type = out.forced; out.text = text; if (out.forced === 'weather') out.wx = wxParse(text); else out.crew = crewOf(text); return out; }
    text = text.replace(/(^|\s)@(clash|flow-?on)\b/i, function () { if (!out.forced) out.forced = 'flowon'; return ' '; }).trim();
    text = text.replace(/(^|\s)@itp(?=\s|$)/i, function () { if (!out.forced) out.forced = 'itp'; return ' '; }).trim();
    var mv = /^at\s+(.+)$/i.exec(text);
    if (mv) { var p0 = placeAt('@' + mv[1].trim(), 0); if (p0 && p0.len >= mv[1].trim().length - 1) { out.move = p0.place; return out; } }
    // @ who or where
    var i = 0, people = [], place = null, party = null, dirWord = '', ptag = '';
    while ((i = text.indexOf('@', i)) >= 0) {
      if (i > 0 && /\S/.test(text.charAt(i - 1))) { i++; continue; }
      var pl = placeAt(text, i);
      if (pl && !place) {
        place = pl.place; var cut = 1 + pl.len;
        if (place.kind === 'itp') { var ln = /^\s+(\d+(?:\.\d+)*)(?=[\s,;]|$)/.exec(text.slice(i + cut)); if (ln) { out.line = ln[1]; cut += ln[0].length; if (!out.forced) out.forced = 'itp'; } }
        text = (text.slice(0, i) + text.slice(i + cut)).replace(/\s{2,}/g, ' '); continue;
      }
      var m = /^@(\S+)/.exec(text.slice(i)), mh = m ? m[1].replace(/[,.;:]+$/, '') : '';
      var aw = m ? /^(?:all|everyone)(?:-(.+))?$/i.exec(mh) : null, at = aw && aw[1] ? teamByWord(aw[1]) : null;
      var who = m ? (aw && (!aw[1] || at) ? (at ? { handle: 'all-' + at.id, name: 'Everyone in ' + at.name } : { handle: 'all', name: 'Everyone' }) : person(mh)) : null;   // @all: everyone (1.7); @all-m&e: that team (2.15)
      if (who) { people.push(who); text = (text.slice(0, i) + text.slice(i + m[0].length)).replace(/\s{2,}/g, ' '); continue; }
      if (m && mh && !party && /^[a-z][a-z&'.-]*$/i.test(mh)) {   // a party: known, or new (it's remembered on send)
        var kp = partyBy(mh); party = kp ? { name: kp.name, role: kp.role || '' } : { name: mh.charAt(0).toUpperCase() + mh.slice(1), isNew: true };
        var pre = /(^|\s)(from|per|chase)\s+$/i.exec(text.slice(0, i)), st = pre ? pre.index + pre[1].length : i;
        if (pre) dirWord = pre[2].toLowerCase() === 'chase' ? 'chase' : 'ours';
        text = (text.slice(0, st) + text.slice(i + m[0].length)).replace(/\s{2,}/g, ' '); i = st; continue;
      }
      // commissioning (2.19): an @ with a number in it is a plant tag (@S1-LIT-421); Commission files it on that tag
      if (m && S.cx && !ptag && /\d/.test(mh) && /^[a-z0-9][a-z0-9.\/_-]*$/i.test(mh) && mh.length >= 3) { ptag = mh.toUpperCase(); text = (text.slice(0, i) + text.slice(i + m[0].length)).replace(/\s{2,}/g, ' '); continue; }
      if (m) out.notFound.push(m[1]);
      i++;
    }
    var pm = /(^|\s)P([0123])(?=\s|$)/i.exec(text);   // P0 (2.23): works stopped now
    if (pm) { out.priority = 'P' + pm[2]; text = (text.slice(0, pm.index) + text.slice(pm.index + pm[0].length)).replace(/\s{2,}/g, ' '); }
    var preDue = text.trim(), d = parseDue(text, day || today()); text = d.text; out.due = d.due;
    text = text.trim();
    var sep = out.forced && out.forced !== 'flowon' ? null : SEP.exec(text), lead = out.forced ? null : /^(clash|flow-?on|bridge)\b[:\s]*/i.exec(text);
    if (out.forced && out.forced !== 'flowon') { out.type = out.forced; out.text = text; }
    else if (sep) { out.type = 'flowon'; out.text = text.slice(0, sep.index).trim(); out.action = text.slice(sep.index + sep[0].length).trim(); }
    else if (lead) { out.type = 'flowon'; out.text = text.slice(lead[0].length).trim(); }
    else { out.text = text; if (out.forced) out.type = out.forced; else if (people.length || party || out.priority || VERBS.test(text)) out.type = 'action'; }
    if (out.type === 'note' && out.due) { out.text = preDue; out.due = ''; }   // a day word alone never makes an action: a note keeps its words (WALK-1)
    if (out.forced === 'flowon') out.type = 'flowon';
    if (out.type === 'flowon' && lead && sep) out.text = out.text.replace(/^(clash|flow-?on|bridge)\b[:\s]*/i, '');
    out.who = people.map(function (p) { return p.handle; }).filter(function (h, k, a) { return a.indexOf(h) === k; }).join(' ');   // one or more (1.7): @AK @SR is 'AK SR'
    if (place) { out.area = place.area || ''; out.itp = place.itp || ''; out.tag = place.tag || ''; out.there = true; }
    if (ptag) { out.tag = ptag; out.area = out.area || ''; out.there = true; }
    if (S.cx && !out.tag) { var tw = /(?:^|\s)([A-Za-z0-9]+-[A-Za-z0-9-]*\d[A-Za-z0-9-]*)(?=[\s,.;:]|$)/.exec(out.text); if (tw) { out.tag = tw[1].toUpperCase(); out.there = true; } }   // a tag in the words (S1-AIT-420) counts too
    if (S.cx && out.type === 'flowon') out.type = 'force';   // commissioning: a clash line is a force (2.19)
    // which way a party item runs: ↗ chase (they owe us) or ↙ ours (they raised it). "chase @Beca" / "from @Beca" say it;
    // else a raising word (asked, comments…) or a team member beside it = ours, otherwise a chase.
    if (party) {
      out.party = party.name; out.partyNew = !!party.isNew; out.partyRole = party.role || '';
      if (dirWord === 'chase') out.text = out.text.replace(/^(for|about|re)\s+/i, '');
      out.dir = dirWord || (/^(chase|follow up|waiting|await|get)\b/i.test(out.text) ? 'chase' : RAISED.test(out.text) || people.length ? 'ours' : 'chase');
    }
    if (out.type === 'delay') out.lost = Math.round(lostHours(String(raw)) * 100) / 100;
    return out;
  }
  // turns a line's party round: "from @Beca" ⇄ "chase @Beca" (the words say it, so an edit keeps it)
  function flipText(v) {
    var p = parse(v, S.day); if (!p.party) return v;
    var re = new RegExp('(^|\\s)(?:(?:from|per|chase)\\s+)?@(' + p.party.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')(?=[\\s,.;:]|$)', 'i');
    return v.replace(re, '$1' + (p.dir === 'ours' ? 'chase' : 'from') + ' @$2');
  }
  var TYPE = { note: 'Note', flowon: 'Clash', force: 'Force', tagphoto: 'Tag photo', lesson: 'Lesson', action: 'Action', itp: 'ITP', delay: 'Delay', instruction: 'Instruction', crew: 'Crew', visitor: 'Visitor', weather: 'Weather', insp: 'Inspection' };
  var CYCLE = ['note', 'flowon', 'action', 'itp'], CXCYCLE = ['note', 'force', 'action', 'tagphoto'];
  function cycle() { return S.cx ? CXCYCLE : CYCLE; }
  function clashy(t) { return t === 'flowon' || t === 'force'; }
  // ---------- commissioning mode (2.19) ----------
  // ⋮ › Commissioning mode, only for people in a team that has Commission (M&E, All teams, or a job with no teams). It stays
  // on until you switch back. The phone goes green: a ring, the band and the CX chip (tap either to switch back). A clash line
  // is a Force (to Commission's forces & bridges), @ with a number in it is a plant tag, and a photo on a tag is a Tag photo
  // (to the tag's photos in Commission). The phone doesn't know the plans: Commission works the plan out from the tag.
  function canCx() {
    var p = S.proj || {}; if (p.demo) return true;
    var me = S.me && (p.people || []).filter(function (x) { return x.handle === S.me.handle; })[0], g = me && me.group || '';
    if (!(p.teams || []).length || !g || g === 'all') return true;
    var t = p.teams.filter(function (x) { return x.id === g || x.name === g; })[0];
    return !t || !t.apps || t.apps.indexOf('commission') >= 0;
  }
  async function loadCx() { S.cx = !!(S.proj && canCx() && await kvGet('cx:' + S.proj.project.id)); showCx(); }
  async function setCx(on) { S.cx = !!on; await kvSet('cx:' + S.proj.project.id, S.cx); S.as = null; showCx(); closeSheet(); buzz(on ? [8, 40, 8] : 8); toast(on ? 'Commissioning. Forces go to Commission; @ a tag for its photos.' : 'Back to Build.'); render(); }
  function showCx() {
    document.documentElement.classList.toggle('cx', !!S.cx);
    var c = $('cxchip'), b = $('cxband'); if (c) c.hidden = !S.cx; if (b) b.hidden = !S.cx;
    var mt = document.querySelector('meta[name=theme-color]'); if (mt) mt.content = '#000000';
  }
  function cxSheet() {
    sheet('<div class="grip"></div><h2>Commissioning mode</h2><p>' + (S.cx ? 'You’re commissioning. It stays on until you switch back.' : 'For commissioning on site: the phone goes green and stays that way until you switch back.') + '</p>' +
      '<div class="list">' + (S.cx ? '<button type="button" data-act="cxoff"><span class="lt"><b>Back to Build</b><span>Clashes to Build, photos to the ITP line</span></span></button>'
        : '<button type="button" data-act="cxon"><span class="lt"><b>Start commissioning</b><span>Forces to Commission’s forces & bridges, photos to the tag</span></span></button>') + '</div>' +
      '<div class="sec">How to write</div><p><b>S1-AIT-420 forced to 5 mg/L ; remove after the DO probe is calibrated</b> is a force (or start with <b>force.</b>). <b>@S1-LIT-421</b> with a photo files the photo on that tag. Notes and actions work as always. Commission works out the plan from the tag.</p>');
  }

  // ---------- days ----------
  function daysOf() {
    var m = {};
    S.entries.forEach(function (e) { (m[e.day] = m[e.day] || []).push(e); });
    var gone = {}; (S.gone || []).forEach(function (g) { gone[g.day] = (gone[g.day] || 0) + 1; m[g.day] = m[g.day] || []; });
    var ticks = (S.packDone || []).filter(function (d) { return !d.sent; }).length; if (ticks) m[today()] = m[today()] || [];   // ticks go with today's ship (2.8)
    return Object.keys(m).sort().reverse().map(function (d) {
      var es = m[d].sort(function (a, b) { return a.time < b.time ? -1 : 1; });
      // changed since it was shipped (1.7): an edited line, or one deleted after shipping; ship again to bring BTC up to date
      var changed = !!gone[d] || es.some(function (e) { return !e.shipped && e.shippedAt; });
      var lines = changed || es.some(function (e) { return !e.shipped; }) || (ticks && d === today()), wxo = !!(S.wxOwed && S.wxOwed[d]);
      return { day: d, entries: es, unshipped: lines || wxo, wxOnly: wxo && !lines, changed: changed, gone: gone[d] || 0 };
    });
  }
  function counts(es) { var c = { note: 0, flowon: 0, force: 0, tagphoto: 0, action: 0, itp: 0, photo: 0 }; es.forEach(function (e) { if (e.type === 'weather') return; c[e.type] = (c[e.type] || 0) + 1; c.photo += pics(e).length; }); return c; }
  function dotsRow(c) { return '<span class="dots-row"><span><span class="dot-n">●</span>' + c.note + '</span><span><span class="dot-f">●</span>' + c.flowon + '</span>' + (c.force ? '<span><span class="dot-x">●</span>' + c.force + '</span>' : '') + (c.tagphoto ? '<span><span class="dot-t">●</span>' + c.tagphoto + '</span>' : '') + '<span><span class="dot-a">●</span>' + c.action + '</span>' + (c.itp ? '<span><span class="dot-i">●</span>' + c.itp + '</span>' : '') + (c.photo ? '<span class="muted">▣ ' + c.photo + '</span>' : '') + '</span>'; }
  var RESHIP = '<span class="tag live">✎ Sending the change</span>';
  var FLAG = '<span class="flag"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke-width="2.6" aria-hidden="true"><path d="M5 21V4M5 4h11l-2 4 2 4H5"/></svg>Not closed</span>';
  // No Ship (2.21): today closes with Close Day, an earlier day with "Close Fri 27", and a closed day that changes sends
  // itself (BTC gives the reviewer a card to sign again, with only what changed). ⋮ › Send now still sends part-way.
  function closedDay(d) { return !!(S.closed || {})[d]; }
  // A day's state in words (2.24): no "shipped" any more. Actions go to BTC as you type; the diary goes with Close Day.
  function dayWord(d, un) {
    if ((S.waitSig || []).indexOf(d) >= 0) return 'Waiting for signal';
    if (closedDay(d)) return un ? 'Sending the change' : 'Closed ✓';
    return d === today() ? 'Live' : 'Open';
  }
  function toClose(ds, t) { var lim = addDays(t, -14); return ds.filter(function (d) { return d.day < t && d.day >= lim && !closedDay(d.day) && d.entries.some(function (e) { return e.type !== 'weather'; }); }); }
  var TICK = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>';
  function monday(d) { var x = dayDate(d), k = (x.getDay() + 6) % 7; x.setDate(x.getDate() - k); return ymd(x); }
  function weekNo(d) { var x = dayDate(d); x.setDate(x.getDate() + 3 - (x.getDay() + 6) % 7); var w1 = new Date(x.getFullYear(), 0, 4, 12); return 1 + Math.round(((x - w1) / 864e5 - 3 + (w1.getDay() + 6) % 7) / 7); }
  function weekOf(d) { var m = monday(d); return { from: m, to: addDays(m, 6), es: S.entries.filter(function (e) { return e.day >= m && e.day <= addDays(m, 6); }) }; }
  function greet() { var h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; }
  function firstName() { return S.me && S.me.name ? String(S.me.name).split(' ')[0] : ''; }
  function itpLinesDone(es) { var m = {}; es.forEach(function (e) { if (e.type === 'itp' && e.itp && e.line) m[e.itp + ' ' + e.line] = 1; }); return Object.keys(m).length; }

  function renderDays() {
    var ds = daysOf(), t = today(), waiting = ds.filter(function (d) { return d.unshipped; }), old = ds.filter(function (d) { return d.unshipped && d.day < t; });
    var age = S.proj.made && !S.proj.demo ? Math.floor((Date.now() - new Date(S.proj.made)) / 864e5) : 0;
    var wk = weekOf(t), wc = counts(wk.es), fn = firstName();
    // 2.26 (Impeccable pass): no kicker above the greeting and no stat tiles; the week's figures live on the two tools
    var html = '<div class="hello"><h1>' + greet() + (fn ? ', <span>' + esc(fn) + '.</span>' : '.') + '</h1><div id="wxnow"></div></div>';
    var demoNote = S.proj.demo ? '<div class="bar-info">Demo job (made-up names). Tap the square at the top right › Connect to BTC, and your job loads by itself.</div>' : '';
    if (!S.proj.demo && age >= 7) html += '<div class="bar-warn">Project file is ' + age + ' days old<button type="button" data-act="load">Reload</button></div>';
    var open = toClose(ds, t).sort(function (a, b) { return a.day < b.day ? -1 : 1; }), sending = ds.filter(function (d) { return d.unshipped && closedDay(d.day); });
    if (open.length) { var od = dayDate(open[0].day); html += '<div class="bar-warn">' + (open.length === 1 ? esc(dayLabel(open[0].day)) + ' isn’t closed' : open.length + ' days aren’t closed') + '<button type="button" data-act="closeday" data-v="' + open[0].day + '">Close ' + WD[od.getDay()] + ' ' + od.getDate() + '</button></div>'; }
    else if (ds.length && !waiting.length) html += '<div class="allclear"><i>' + TICK.replace('currentColor', '#7BE0A6') + '</i><div><b>All clear</b><span>Everything is in BTC. Nothing waiting.</span></div></div>';
    html += packHtml(); html += oweHtml();
    if (ds.length) { var nI = itpLinesDone(wk.es); html += '<div class="tools"><button type="button" class="tool" data-act="recap"><b>Week ' + weekNo(t) + '</b><span>' + wk.es.length + ' line' + (wk.es.length === 1 ? '' : 's') + ' · ' + wc.photo + ' photo' + (wc.photo === 1 ? '' : 's') + '</span></button><button type="button" class="tool i" data-act="evidence"><b>Evidence</b><span>' + (nI ? nI + ' ITP line' + (nI === 1 ? '' : 's') + ' this week' : 'Photos by ITP line') + '</span></button></div>'; }
    var cutoff = addDays(t, -6), recent = ds.filter(function (d) { return d.day >= cutoff; }), earlier = ds.filter(function (d) { return d.day < cutoff; });
    var card = function (d) {
      var c = counts(d.entries), isT = d.day === t, dd = dayDate(d.day);
      var where = {}; d.entries.forEach(function (e) { var w = e.location || e.area; if (w) where[w] = 1; }); where = Object.keys(where).slice(0, 2).join(' · ');
      return '<button type="button" class="day' + (isT ? ' today' : '') + (d.unshipped && !isT && !closedDay(d.day) ? ' unshipped' : '') + '" data-day="' + d.day + '"><span class="day-n"><small>' + WD[dd.getDay()].toUpperCase() + '</small><b>' + dd.getDate() + '</b></span>' +
        '<span class="day-b"><span class="day-h"><span class="day-d">' + (isT ? 'Today' : esc(dayLabel(d.day))) + (where ? ' · ' + esc(where) : '') + '</span>' +
        (d.unshipped && closedDay(d.day) ? RESHIP : isT ? (closedDay(d.day) ? '<span class="tag sent">' + TICK + ' Closed</span>' : '<span class="tag live">Live</span>') : closedDay(d.day) ? '<span class="tag sent">' + TICK + ' Closed</span>' : d.unshipped ? FLAG : '<span class="tag sent">' + TICK + ' Sent</span>') + '</span>' + dotsRow(c) + '</span></button>';
    };
    if (recent.length) html += '<div class="kick">This week</div>' + recent.map(card).join('');
    if (earlier.length) html += S.showEarlier ? '<div class="kick">Earlier</div>' + earlier.map(card).join('') : '<button type="button" class="day" data-act="earlier"><span class="muted small">Earlier · ' + earlier.length + ' day' + (earlier.length > 1 ? 's' : '') + (toClose(earlier, today()).length ? '' : ', all closed') + ' ▸</span></button>';
    html += demoNote;
    if (!ds.length) html += '<div class="empty"><b>Nothing logged yet.</b><br>Start the day and type: a note, a photo, a clash (<b>what changed ; what next</b>) or an action (<b>@person</b>). A day you don’t log anything has no card.</div>';
    var hasT = ds.some(function (d) { return d.day === t; });
    var sc0 = main.querySelector('.scroll'), keepY = sc0 && sc0.querySelector('.hello') ? sc0.scrollTop : 0;   // a redraw keeps your place (2.12)
    main.innerHTML = '<div class="scroll"><div class="pad">' + html + '</div></div><div class="foot"><button type="button" class="btn primary" data-act="today">' + (hasT ? 'Open today' : '＋ Start day') + '</button>' +
      (!hasT ? '</div>' : !closedDay(t) ? '<button type="button" class="btn ship" data-act="closeday">Close Day</button></div>'
        : '<button type="button" class="btn ship done" data-act="closedinfo">' + TICK + ' Closed</button></div>');
    if (keepY) { var sc1 = main.querySelector('.scroll'); if (sc1) sc1.scrollTop = keepY; }
    wxNow().then(function (h) { var sl = $('wxnow'); if (sl && S.view === 'days') sl.innerHTML = h; });
    watchSeen();
  }

  // ---------- a day's chat ----------
  // Several photos on a line (1.9): e.photos; older lines have one e.photo.
  function pics(e) { return e && e.photos && e.photos.length ? e.photos : e && e.photo ? [e.photo] : []; }
  var MAXPICS = 10;
  // a line's photos (2.5): tap one to see it full screen (swipe for the rest); tapping the words still edits the line
  function picsHtml(ps, id) { return ps.length ? '<span class="e-ph n' + Math.min(ps.length, 3) + '">' + ps.map(function (p, i) { return '<img src="' + p + '" alt="Photo ' + (i + 1) + '"' + (id ? ' data-lph="' + esc(id) + '|' + i + '"' : '') + '>'; }).join('') + '</span>' : ''; }
  function fmtH(h) { return h >= 1 ? (Math.round(h * 10) / 10) + ' h' : Math.round(h * 60) + ' min'; }
  function whoTxt(w) { return String(w || '').split(/\s+/).filter(Boolean).map(function (h) { return '@' + h; }).join(' '); }
  function itpHead(e) { return e.itp && e.line ? esc(e.itp) + ' ' + esc(e.line) : 'ITP · to sort on the PC'; }
  function entryHtml(e, hl) {
    var mark = function (s) { s = esc(s); if (!hl) return s; var q = hl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); return s.replace(new RegExp('(' + esc(q) + ')', 'ig'), '<mark>$1</mark>'); };
    var where = e.itp ? (e.area || (e.line ? '' : e.itp)) : e.area || (e.tag && String(e.text || '').toUpperCase().indexOf(e.tag) < 0 ? e.tag : '') || '';
    var who = e.who ? whoTxt(e.who) + ' · ' : '';
    var head = e.type === 'action' ? '<span class="who">' + (e.who ? esc(whoTxt(e.who)) : 'you') + '</span>Action' + (e.priority ? ' · ' + esc(e.priority) : '') : e.type === 'itp' ? itpHead(e) : e.type === 'delay' ? 'Delay' + (e.lost ? ' · ' + fmtH(e.lost) + ' lost' : '') : e.type === 'instruction' ? 'Instruction' + (e.who ? ' · from ' + esc(whoTxt(e.who)) : '') : (TYPE[e.type] || 'Note');
    var meta = [where ? '<span class="' + (e.there ? 'there' : '') + '">' + mark(where) + '</span>' : '', e.party ? '<span class="pty ' + esc(e.dir) + '">' + (e.dir === 'ours' ? '↙ from ' : '↗ chase ') + mark(e.party) + '</span>' : '', e.type !== 'action' && who ? esc(who.replace(' · ', '')) : '', e.due ? 'due ' + esc(dayLabel(e.due)) : '', e.edited ? 'edited' : '', (e.notFound || []).length ? '<span class="nf">@' + esc(e.notFound.join(' @')) + ' not found</span>' : ''].filter(Boolean).join(' · ');
    var ed = S.edit === e.id;
    // 2.28: the day reads as a timetable: the time in its own column, the line unboxed, what kind it is underneath
    return '<button type="button" class="e ' + e.type + (ed ? ' ed' : '') + (S.fresh === e.id ? ' new' : '') + '" data-e="' + esc(e.id) + '"><span class="e-tm">' + hm(e.time) + '</span><span class="e-b">' +
      (e.text ? '<span class="e-t">' + (ed ? PEN : '') + mark(e.text) + '</span>' : '') + (e.type === 'flowon' ? (e.action ? '<span class="e-a">→ ' + mark(e.action) + '</span>' : '<span class="e-none">⚠ No action yet · tap to add</span>') : e.type === 'force' && e.action ? '<span class="e-a">→ ' + mark(e.action) + '</span>' : '') +
      picsHtml(pics(e), e.id) +
      '<span class="e-h"><span class="e-k">' + (!e.text && ed ? PEN : '') + head + '</span>' + (meta ? '<span class="e-m">' + meta + '</span>' : '') + '</span>' +
      (e.type === 'force' ? '<span class="e-m">→ Commission’s forces &amp; bridges</span>' : e.type === 'tagphoto' ? '<span class="e-m">→ the tag’s photos in Commission</span>' : '') + '</span></button>';
  }
  var PEN = '<svg class="pen" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg>';
  var BIN = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/></svg>';
  // The line you're editing (1.4): a copy sits on top of the box (it can't scroll away when the keyboard comes up), dashed
  // with a pencil, the bin and × on it. No editing row.
  function pinHtml() {
    var e = S.entries.filter(function (x) { return x.id === S.edit; })[0]; if (!e) return '';
    var head = e.type === 'action' ? 'ACTION' + (e.who ? ' · ' + esc(whoTxt(e.who)) : '') : e.type === 'itp' ? itpHead(e) : TYPE[e.type].toUpperCase();
    return '<div class="pin ' + e.type + '"><div class="pin-b"><span class="e-k">' + PEN + 'EDITING ' + head + ' · ' + hm(e.time) + '</span>' +
      '<span class="pin-t">' + esc(e.text || '') + (clashy(e.type) && e.action ? ' → ' + esc(e.action) : '') + '</span></div>' +
      '<button type="button" class="pin-x del" data-act="delete" aria-label="Delete this line">' + BIN + '</button>' +
      '<button type="button" class="pin-x" data-act="cancel" aria-label="Stop editing">×</button></div>';
  }
  // The day's totals are filters (2.28): All, then each kind it has; tap one to see just those.
  var DFL = [['flowon', 'clash', 'clashes'], ['force', 'force', 'forces'], ['tagphoto', 'tag photo', 'tag photos'], ['action', 'action', 'actions'], ['itp', 'ITP', 'ITP'], ['note', 'note', 'notes'], ['delay', 'delay', 'delays'], ['instruction', 'instruction', 'instructions']];
  function dayHead(d, es) {
    var c = counts(es), all = es.filter(function (e) { return e.type !== 'weather'; }).length, f = S.dfl || 'all';
    var b = function (k, txt, dot) { return '<button type="button" class="' + (f === k ? 'on' : '') + '" data-dfl="' + k + '" aria-pressed="' + (f === k) + '">' + (dot ? '<i class="dot-' + dot + '"></i>' : '') + txt + '</button>'; };
    var DOT = { note: 'n', flowon: 'f', force: 'x', tagphoto: 't', action: 'a', itp: 'i', delay: 'd', instruction: 'in' };
    var kinds = DFL.filter(function (k) { return c[k[0]]; });
    return '<div class="dayhead" id="dayhead">' + (kinds.length > 1 || f !== 'all' ? '<div class="dfl">' + b('all', 'All ' + all) + kinds.map(function (k) { return b(k[0], c[k[0]] + ' ' + (c[k[0]] === 1 ? k[1] : k[2]), DOT[k[0]]); }).join('') + '</div>' : '') + '<div id="wxslot"></div></div>';
  }
  function placeOf(e) { return e.location || ''; }
  function hourWord(h) { return h === 0 ? '12 am' : h < 12 ? h + ' am' : h === 12 ? '12 pm' : (h - 12) + ' pm'; }
  function withPlaces(list, q) {
    var last = null, lastH = null;
    return list.map(function (e) {
      var p = placeOf(e), h = '', hr = new Date(e.time).getHours();
      if (!q && lastH !== null && hr !== lastH) h += '<div class="hr">' + hourWord(hr) + '</div>';   // an hour mark (2.28)
      if (!q && p !== last && p) h += '<div class="place"><i></i>' + esc(p) + ' · from ' + hm(e.time) + '</div>';
      last = p; lastH = hr; return h + entryHtml(e, q);
    }).join('');
  }
  // Now (2.28): on today, a lime line under the last one says where the next line lands, with the time
  function nowHtml() { return '<div class="nowl" id="nowl"><span>' + hm(new Date().toISOString()) + '</span><b>Now</b></div>'; }
  setInterval(function () { var n = $('nowl'); if (n) n.firstChild.textContent = hm(new Date().toISOString()); }, 30000);
  function renderDay() {
    var IA = inspLive(), d = S.day, es = S.entries.filter(function (e) { return e.day === d; }).sort(function (a, b) { return a.time < b.time ? -1 : 1; });
    var q = S.find.trim().toLowerCase(), shown = q ? es.filter(function (e) { return matches(e, q); }) : es.filter(function (e) { return e.type !== 'weather'; });   // weather lives in the strip (2.1)
    var f = S.dfl || 'all'; if (!q && f !== 'all') shown = shown.filter(function (e) { return e.type === f; });
    var un = es.some(function (e) { return !e.shipped; });
    var loc = S.loc ? (S.loc.itp ? (S.loc.area ? S.loc.area + ' · ' : '') + S.loc.itp : S.loc.name) : '';
    main.innerHTML = '<div class="dhead"><button type="button" class="icon" data-act="back" aria-label="Back to days"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>' +
      '<span class="t"><b>' + (d === today() ? 'Today, ' : d === addDays(today(), -1) ? 'Yesterday, ' : '') + esc(dayLabel(d)) + '</b><span>' + (function () { var w = es.length ? dayWord(d, un) : 'Nothing yet', pl = {}; es.forEach(function (e) { var x = e.location || e.area; if (x) pl[x] = 1; }); pl = Object.keys(pl).slice(0, 2).join(' · ');
        return '<em class="' + (w === 'Live' ? 'live' : '') + '">' + w + '</em>' + (pl ? esc(pl) + ' · ' : '') + es.length + ' line' + (es.length === 1 ? '' : 's'); })() + '</span></span>' +
      '<button type="button" class="icon' + (S.findOpen ? ' on' : '') + '" data-act="findday" aria-label="Search this day"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg></button>' +
      '<button type="button" class="icon dots" data-act="daymore" aria-label="More">⋮</button></div>' + (IA ? inspBarHtml(IA) : '') +
      (S.findOpen ? '<div class="findbar"><input type="search" id="find-day" placeholder="Search this day" value="' + esc(S.find) + '" aria-label="Search this day"><span>' + (q ? shown.length + ' of ' + es.length : '') + '</span></div>' : '') +
      '<div class="chat" id="chat">' + (q ? '' : dayHead(d, es)) + (q && shown.length < es.length ? '<span class="note-c">' + (es.length - shown.length) + ' lines hidden · tap one to see it in the chat</span>' : '') +
      (IA && !q ? (shown.length ? withPlaces(shown, q) : '') + inspThreadHtml(IA) : shown.length ? withPlaces(shown, q) + (!q && d === today() ? nowHtml() : '') : '<div class="empty">' + (q ? 'Nothing matches.' : 'Type below: a note, a photo, a clash (<b>what changed ; what next</b>) or an action (<b>@person</b>, <b>P1</b>, <b>fri</b>). <b>at SBR 1</b> says where you are.') + '</div>') + '</div>' +
      (loc ? '<div class="loc"><span class="l">At</span><b>' + esc(loc) + '</b><button type="button" data-act="unloc" aria-label="Clear where you are">×</button></div>' : '') +
      '<div class="comp"><div class="reads" id="reads"></div><div class="sug" id="sug"></div>' + (S.photos.length ? '<div class="thumbs">' + S.photos.map(function (p, i) { return '<button type="button" class="thumb" data-tph="' + i + '" aria-label="Photo ' + (i + 1) + ': see it, or take it off"><img src="' + p + '" alt=""></button>'; }).join('') + '<span class="thumbs-t">' + S.photos.length + ' photo' + (S.photos.length === 1 ? '' : 's') + (S.edit ? ' on this line' : ' go with the next line') + '</span></div>' : '') +
      (S.edit ? pinHtml() : '') + '<div class="comp-row"><button type="button" class="cam" data-act="photo" aria-label="Add a photo"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="6" width="18" height="14" rx="2"/><circle cx="12" cy="13" r="3.5"/><path d="M9 6l1.5-2h3L15 6"/></svg></button><button type="button" class="cam" data-act="pics" aria-label="Add photos from the phone"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-8 8"/></svg></button>' +
      '<textarea id="box" rows="1" placeholder="Log it…" aria-label="Write a line" enterkeyhint="send"></textarea><button type="button" class="send" id="send" data-act="send" aria-label="' + (S.edit ? 'Save' : 'Send') + '">' + (S.edit ? 'Save' : 'Send') + (S.edit ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>' : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>') + '</button></div></div>';
    var box = $('box');
    if (S.edit) { var ed = S.entries.filter(function (e) { return e.id === S.edit; })[0]; if (ed) box.value = ed.raw || ''; }
    else if (S.draft) box.value = S.draft;
    if (IA) { box.placeholder = inspPh(IA); box.setAttribute('aria-label', 'Answer the check, or a note on it'); }
    box.oninput = function () { S.draft = S.edit ? S.draft : box.value; S.as = null; grow(); reads(); };
    box.onkeydown = function (ev) { if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); send(); } };
    grow(); reads();
    var fd = $('find-day'); if (fd) { fd.oninput = function () { S.find = fd.value; var pos = fd.selectionStart; renderDay(); var f2 = $('find-day'); f2.focus(); f2.setSelectionRange(pos, pos); }; }
    var chat = $('chat'); if (!q) chat.scrollTop = chat.scrollHeight;
    // keyboard up or down: the chat gets shorter or taller; if you were at the newest line, stay there (1.1)
    S.stick = !q; chat.onscroll = function () { S.stick = chat.scrollHeight - chat.scrollTop - chat.clientHeight < 40; };
    if (window.ResizeObserver) new ResizeObserver(function () { if (S.stick) chat.scrollTop = chat.scrollHeight; }).observe(chat);
    toastPlace();
    if (!q) wxBlock(d, es).then(function (h) { var sl = $('wxslot'); if (sl && S.view === 'day' && S.day === d) { var was = chat.scrollHeight - chat.scrollTop; sl.innerHTML = h; if (S.stick) chat.scrollTop = chat.scrollHeight; } });
    sync();
  }
  function grow() { var b = $('box'); if (!b) return; b.style.height = 'auto'; b.style.height = Math.min(140, b.scrollHeight + 2) + 'px'; }
  function reads() {
    var b = $('box'), r = $('reads'), sg = $('sug'); if (!b || !r) return;
    var v = b.value, p = parse(v, S.day), IA = inspLive();
    if (IA) { sg.innerHTML = ''; var t0 = v.trim(); if (!t0 && !S.photos.length) { r.innerHTML = ''; return; }
      var rr = t0 ? readReply(IA, t0) : null, its = IA.insp.items || [], at = rr && rr.i != null ? rr.i : S.inspCur, x = its[at], who = x ? (IA.insp.kind === 'dims' ? x.k : (at + 1) + ' ' + (x.t || '')) : '';
      r.innerHTML = !rr ? (x ? 'Photo for <span class="chip ich">' + esc(who) + '</span>' : 'A photo on the check') : rr.kind === 'size' && x ? '<span class="chip ich">' + esc(x.k) + ' = ' + esc(rr.v) + ' mm</span>' : rr.kind === 'yes' && x ? '<span class="chip ich">✓ ' + esc(who) + '</span>' + (rr.why ? '<span class="chip">' + esc(rr.why) + '</span>' : '') :
        rr.kind === 'no' && x ? '<span class="chip warn">Not ' + (IA.insp.kind === 'dims' ? 'measured' : 'done') + ': ' + esc(who) + '</span>' : '<span class="chip">A note on the check</span>';
      return; }
    // @ITP-06 then a space: that ITP's lines (1.6)
    var before = v.slice(0, b.selectionStart || v.length), lm = /(?:^|\s)@(\S+)\s+(\d[\d.]*)?$/.exec(before), li = lm ? itpByCode(lm[1]) : null;
    var at = /(?:^|\s)@([^@]*)$/.exec(before);
    if (li && (li.lines || []).length && !lineOf(li.code, lm[2] || '')) {
      var lk = lm[2] || '';
      sg.innerHTML = li.lines.filter(function (l) { return !lk || l.no.indexOf(lk) === 0; }).slice(0, 14).map(function (l) { return '<button type="button" data-line="' + esc(l.no) + '">' + esc(l.no) + '<small>' + esc(l.text) + '</small></button>'; }).join('');
    } else if (at && at[1].length <= 24 && !/\s{2}/.test(at[1])) {
      var k = key(at[1]);
      var list = (S.proj.people || []).map(function (x) { return { put: x.handle, label: x.name, sub: '@' + x.handle }; }).concat([{ put: 'all', label: 'Everyone', sub: '@all' }]).concat((S.proj.teams || []).map(function (t) { var tw = String(t.name).toLowerCase().replace(/\s+/g, ''); return { put: 'all-' + tw, label: 'Everyone in ' + t.name, sub: '@all-' + tw }; })).concat(partiesAll().map(function (x) { return { put: x.name.replace(/\s+/g, ''), label: x.name, sub: (x.role || 'party') + (x.contact ? ' · ' + x.contact : '') }; })).concat(places().map(function (x) { return { put: x.name, label: x.name, sub: x.kind === 'itp' ? x.area : x.kind === 'tag' ? 'plant tag' : x.kind, tag: x.kind === 'tag' }; }))
        .filter(function (x) { return !k || key(x.put).indexOf(k) === 0 || key(x.label).indexOf(k) === 0; });
      if (S.cx) list = list.filter(function (x) { return x.tag; }).concat(list.filter(function (x) { return !x.tag; }));   // tags first when commissioning (2.19)
      list = list.slice(0, 12);
      if (list.length === 1 && k && (key(list[0].put) === k || key(list[0].label) === k)) list = [];   // already typed in full
      sg.innerHTML = list.map(function (x) { return '<button type="button" data-put="' + esc(x.put) + '">' + esc(x.label) + '<small>' + esc(x.sub) + '</small></button>'; }).join('');
    } else sg.innerHTML = v.trim() || S.edit ? '' : smart();
    if (!v.trim() && !S.photos.length) { r.innerHTML = ''; return; }
    if (p.move) { r.innerHTML = 'Moves you to <span class="chip">' + esc(p.move.name) + '</span>'; return; }
    var type = S.as || p.type;
    if (type === 'weather') { r.innerHTML = 'Logs the weather <span class="chip here">' + esc(wxWords(p.wx) || 'as you say it') + '</span><span class="chip">the rest stays the forecast</span>'; return; }
    if (type === 'crew') { r.innerHTML = 'Crew on site <span class="chip">' + esc((p.crew || []).map(function (c) { return c.who + ' ' + c.n; }).join(' · ') || 'type who and how many: civils 6, sparkies 4') + '</span>'; return; }
    var where = p.itp ? (p.area ? p.area + ' · ' : '') + p.itp : p.area || p.tag || '';
    r.innerHTML = 'Log as <button type="button" class="as ' + type + '" data-act="as">' + TYPE[type].toUpperCase() + ' ▾</button>' +
      (where ? '<span class="chip warn">@ ' + esc(where) + '</span>' : '') + (type === 'action' ? '<span class="chip">' + (p.who ? esc(whoTxt(p.who)) : 'you') + '</span>' : p.who ? '<span class="chip">@' + esc(p.who) + '</span>' : '') +
      (type === 'delay' ? '<span class="chip warn">' + (p.lost ? fmtH(p.lost) + ' lost' : 'add the time lost: 2h, 30 min') + '</span>' : '') + (p.priority ? '<span class="chip">' + p.priority + '</span>' : '') + (p.due ? '<span class="chip">due ' + esc(dayLabel(p.due)) + '</span>' : '') +
      (type === 'flowon' ? (p.action ? '<span class="chip">→ ' + esc(p.action) + '</span>' : '<span class="chip warn">no action yet: add ; and what next</span>') : '') +
      (type === 'force' ? (p.action ? '<span class="chip">→ ' + esc(p.action) + '</span>' : '') + (p.tag ? '' : '<span class="chip warn">no tag: @ the tag, e.g. @S1-AIT-420</span>') + '<span class="chip cx">to forces &amp; bridges</span>' : '') +
      (type === 'tagphoto' ? (p.tag ? '' : '<span class="chip warn">@ the tag</span>') + (S.photos.length ? '' : '<span class="chip warn">add a photo</span>') + '<span class="chip cx">to the tag in Commission</span>' : '') +
      (S.cx && type === 'note' && p.tag && S.photos.length ? '<span class="chip cx">photo to the tag</span>' : '') +
      (p.notFound.length ? '<span class="chip nf">@' + esc(p.notFound.join(' @')) + ' not found</span>' : '') +
      (p.party ? '<button type="button" class="chip pty ' + p.dir + '" data-act="flip">' + (p.dir === 'ours' ? '↙ from ' : '↗ chase ') + esc(p.party) + (p.partyNew ? ' · new' : p.partyRole ? ' · ' + esc(p.partyRole) : '') + ' ⇄</button>' : '') +
      (type === 'itp' ? (p.itp && p.line ? '<span class="chip">' + esc(p.line) + ' ' + esc((lineOf(p.itp, p.line) || {}).text || '') + '</span>'
        : (S.lastLine && !p.itp ? '<button type="button" class="chip itp" data-act="lastline">＋ ' + esc(S.lastLine.itp + ' ' + S.lastLine.line) + '</button>' : '') + '<span class="chip warn">' + (p.itp ? 'no line: ' : '') + 'sorted on the PC</span>') : '');
  }
  // It remembers for you (2.0): with the box empty, the likely next thing is one tap away: the next line on the ITP you
  // used last, the people you tag most, and the start words.
  function nextLine() {
    if (!S.lastLine) return null;
    var it = itpByCode(S.lastLine.itp), ls = it && it.lines || [], i = ls.map(function (l) { return l.no; }).indexOf(S.lastLine.line);
    return i >= 0 && i + 1 < ls.length ? { itp: it.code, line: ls[i + 1].no } : null;
  }
  function smart() {
    var out = [], nl = nextLine(), seen = {};
    if (nl) out.push('<button type="button" class="hot" data-ins="@' + esc(nl.itp + ' ' + nl.line) + ' ">@' + esc(nl.itp + ' ' + nl.line) + '</button>');
    if (S.lastLine) out.push('<button type="button" data-ins="@' + esc(S.lastLine.itp + ' ' + S.lastLine.line) + ' ">@' + esc(S.lastLine.itp + ' ' + S.lastLine.line) + '</button>');
    var tally = {}; S.entries.forEach(function (e) { String(e.who || '').split(/\s+/).filter(Boolean).forEach(function (h) { if (h !== 'all') tally[h] = (tally[h] || 0) + 1; }); });
    Object.keys(tally).sort(function (a, b) { return tally[b] - tally[a]; }).slice(0, 2).forEach(function (h) { if (!seen[h]) { seen[h] = 1; out.push('<button type="button" data-ins=" @' + esc(h) + ' ">@' + esc(h) + '</button>'); } });
    (S.cx ? ['force.', 'action.'] : ['clash.', 'action.', 'ITP.']).forEach(function (w) { out.push('<button type="button" data-ins="' + w + ' ">' + w + '</button>'); });
    return out.join('');
  }
  function matches(e, q) {
    if (q === 'clashes' || q === 'flowons' || q === 'clash') return e.type === 'flowon';
    if (q === 'forces' || q === 'force') return e.type === 'force';
    if (q === 'tagphoto' || q === 'tag photos') return e.type === 'tagphoto';
    if (q === 'actions' || q === 'action') return e.type === 'action';
    if (q === 'notes' || q === 'note') return e.type === 'note';
    if (q === 'itp' || q === 'itps') return e.type === 'itp';
    if (/^@/.test(q)) return String(e.who || '').split(/\s+/).some(function (h) { return key(h) === key(q.slice(1)); }) || key(e.area) === key(q.slice(1)) || key(e.itp) === key(q.slice(1));
    return [e.text, e.action, e.area, e.itp, e.tag, e.who, e.raw].join(' ').toLowerCase().indexOf(q) >= 0;
  }
  async function learnParty(name) {
    if (partyBy(name)) return;
    S.newParties = (S.newParties || []).concat([{ name: name, role: '', contact: '', new: true }]);
    await kvSet('parties:' + S.proj.project.id, S.newParties);
  }
  async function send() {
    S.dfl = 'all';   // a new line always shows (2.28)
    var b = $('box'); if (!b) return;
    var raw = b.value.trim(); if (!raw && !S.photos.length && !S.edit) return;
    var IA = inspLive(); if (IA) {   // an inspection in the chat (2.32.2): the reply goes to the check, and only the thread changes
      var phs = S.photos.slice(); S.photos = []; S.draft = ''; S.as = null; b.value = ''; grow(); var tb = document.querySelector('.comp .thumbs'); if (tb) tb.remove(); reads();
      await inspReply(IA, raw, phs); return;
    }
    var p = parse(raw, S.day);
    if (p.move) { S.loc = p.move; await kvSet('loc', S.loc); S.draft = ''; b.value = ''; toast('At ' + p.move.name); renderDay(); return; }
    var type = S.as || p.type, now = new Date().toISOString();
    var prevE = S.edit ? S.entries.filter(function (x) { return x.id === S.edit; })[0] : null;
    if (p.priority === 'P0' && type === 'action' && !(prevE && prevE.priority === 'P0')) {   // P0 shouldn't be used lightly (2.23)
      var st0 = await stopAsk(p.text); if (st0 === null) return;
      if (st0 === 1) { raw = raw.replace(/(^|\s)P0(?=\s|$)/i, '$1P1'); p = parse(raw, S.day); }
    }
    if (S.cx && type === 'note' && p.tag && S.photos.length) type = 'tagphoto';   // a photo on a plant tag (2.19)
    if (p.party && p.partyNew) await learnParty(p.party);
    var where = p.there ? {} : S.loc ? { area: S.loc.area || '', itp: S.loc.itp || '', tag: S.loc.tag || '' } : {};
    if (S.edit) {
      var e = S.entries.filter(function (x) { return x.id === S.edit; })[0];
      if (e && e.shippedAt && !e.was) { e.was = e.raw || e.text; e.wasType = e.type; }   // amended after shipping (2.1): BTC prints the original too
      if (e && e.shippedAt) e.amendedAt = new Date().toISOString();
      if (e) { Object.assign(e, { wx: p.wx, crew: p.crew, lost: p.lost }); Object.assign(e, { raw: raw, type: type, line: p.line, text: p.text || '', action: p.action, who: p.who, party: p.party || '', dir: p.dir || '', priority: p.priority, due: p.due, notFound: p.notFound, edited: true, shipped: false, synced: false, there: !!p.there }, p.there ? { area: p.area, itp: p.itp, tag: p.tag } : {}); e.photos = S.photos.slice(); delete e.photo; await putEntry(e); }
      S.edit = null; S.photos = []; S.as = null; S.lastEdit = Date.now(); if (e && (e.type === 'action' || clashy(e.type))) syncSoon(6500);   // 2.31: the save marks it unsent first, so don't ask whether it went
      renderDay(); toast(e && closedDay(e.day) ? 'Saved. It goes to BTC by itself.' : 'Saved'); return;
    }
    if (type === 'itp' && p.itp && p.line) { S.lastLine = { itp: p.itp, line: p.line }; kvSet('lastLine:' + S.proj.project.id, S.lastLine); }
    var en = { id: uid(), proj: S.proj.project.id, day: S.day, time: now, raw: raw, type: type, line: p.line, text: p.text || '', action: p.action, who: p.who, party: p.party || '', dir: p.dir || '', area: p.there ? p.area : where.area || '', itp: p.there ? p.itp : where.itp || '', tag: p.there ? p.tag : where.tag || '',
      location: S.loc ? S.loc.name : '', priority: p.priority, due: p.due, photos: S.photos.slice(), edited: false, shipped: false, notFound: p.notFound, there: !!p.there };
    if (S.cx) en.cx = true;
    if (p.wx) en.wx = p.wx; if (p.crew) en.crew = p.crew; if (p.lost) en.lost = p.lost;
    S.entries.push(en); await putEntry(en); S.lastEdit = Date.now(); if (type === 'action' || clashy(type)) syncSoon(6500);   // straight to BTC (2.12; clashes and forces 2.25)
    S.draft = ''; S.photos = []; S.as = null; S.fresh = en.id; buzz(8); renderDay(); S.fresh = null;
    var np = pics(en).length;
    if (type === 'weather') { wxRefresh(); toast('Weather logged: ' + wxWords(en.wx) + '. The rest of the day stays on the forecast.', false, { label: 'Undo', fn: async function () { S.entries = S.entries.filter(function (x) { return x.id !== en.id; }); await delEntry(en.id); if (S.view === 'day') renderDay(); } }); return; }
    if (type === 'force' || type === 'tagphoto') { toast((type === 'force' ? 'Force logged' + (en.tag ? ' on ' + en.tag : '') + ': Commission adds it to forces & bridges' : 'Photo' + (np === 1 ? '' : 's') + ' for ' + en.tag + ': Commission files ' + (np === 1 ? 'it' : 'them') + ' on the tag') + '.', false, { label: 'Undo', fn: async function () { S.entries = S.entries.filter(function (x) { return x.id !== en.id; }); await delEntry(en.id); S.draft = raw; S.photos = pics(en).slice(); if (S.view === 'day') renderDay(); } }); return; }
    toast(type === 'itp' ? (en.itp && en.line ? 'Logged on ' + en.itp + ' ' + en.line : 'Logged, to sort on the PC') + (np ? ' · ' + np + ' photo' + (np === 1 ? '' : 's') : '') : 'Logged' + (np ? ' · ' + np + ' photo' + (np === 1 ? '' : 's') : ''), false,
      { label: 'Undo', fn: async function () { S.entries = S.entries.filter(function (x) { return x.id !== en.id; }); await delEntry(en.id); S.draft = raw; S.photos = pics(en).slice(); if (S.view === 'day') renderDay(); } });
  }

  // ---------- photos: shrunk on the phone (~200 KB) ----------
  function shrink(file) {
    return new Promise(function (res, rej) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        var max = 1280, w = img.naturalWidth, h = img.naturalHeight, k = Math.min(1, max / Math.max(w, h));
        var c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
        var q = 0.72, out = c.toDataURL('image/jpeg', q);
        while (out.length > 280000 && q > 0.4) { q -= 0.08; out = c.toDataURL('image/jpeg', q); }
        res(out);
      };
      img.onerror = function () { rej(new Error('Not a picture')); };
      img.src = url;
    });
  }

  // ---------- search every day ----------
  function renderFindAll() {
    var q = S.findAll.trim().toLowerCase(), f = S.filter;
    var es = S.entries.filter(function (e) { return (f === 'all' || (f === 'photo' ? pics(e).length > 0 : e.type === f)) && (!q || matches(e, q)); }).sort(function (a, b) { return a.time < b.time ? 1 : -1; });
    var byDay = {}; es.forEach(function (e) { (byDay[e.day] = byDay[e.day] || []).push(e); });
    var days = Object.keys(byDay).sort().reverse(), un = {}; daysOf().forEach(function (d) { un[d.day] = d.unshipped; });
    main.innerHTML = '<div class="findbar"><button type="button" class="icon" data-act="back" aria-label="Back to days"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button><input type="search" id="find-all" placeholder="Search everything you’ve logged" value="' + esc(S.findAll) + '" aria-label="Search every day"></div>' +
      '<div class="filters">' + [['all', 'All'], ['photo', 'Photos'], ['note', 'Notes'], ['flowon', 'Clashes'], ['action', 'Actions'], ['itp', 'ITP']].concat(S.cx || S.entries.some(function (e) { return e.cx; }) ? [['force', 'Forces']] : []).map(function (x) { return '<button type="button" data-filter="' + x[0] + '"' + (f === x[0] ? ' class="on"' : '') + '>' + x[1] + '</button>'; }).join('') + '</div>' +
      '<div class="scroll"><div class="pad" style="gap:0">' + (q || f !== 'all' ? '<div class="kick" style="padding-bottom:6px">' + es.length + ' line' + (es.length === 1 ? '' : 's') + ' on ' + days.length + ' day' + (days.length === 1 ? '' : 's') + '</div>' : '') +
      days.map(function (d) {
        return '<div class="res-day">' + (d === today() ? 'Today · ' : '') + esc(dayLabel(d)) + (d !== today() && !closedDay(d) ? ' <span class="tag" style="color:var(--flow-ink)">Open</span>' : '') + '</div>' + byDay[d].map(function (e) {
          var hlq = q && q.charAt(0) !== '@' ? q : '';
          var mk = function (s) { s = esc(s); if (!hlq) return s; return s.replace(new RegExp('(' + esc(hlq.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) + ')', 'ig'), '<mark>$1</mark>'); };
          var where = e.itp ? (e.area || (e.line ? '' : e.itp)) : e.area || e.tag || '';
          return '<button type="button" class="res" data-jump="' + esc(e.id) + '"><span class="tm">' + hm(e.time) + '</span><span style="display:flex;flex-direction:column;gap:4px"><span class="rt">' + mk(e.text) + (e.action ? ' <b>→ ' + mk(e.action) + '</b>' : '') + '</span><span class="e-m"><span class="rk ' + esc(e.type) + '">' + (e.type === 'itp' ? itpHead(e) : e.type === 'action' ? (e.who ? esc(whoTxt(e.who)) + ' ' : '') + 'Action' : esc(TYPE[e.type] || 'Note')) + '</span>' + (where ? ' · ' + esc(where) : '') + (pics(e).length ? ' · ' + pics(e).length + ' photo' + (pics(e).length === 1 ? '' : 's') : '') + '</span></span></button>';
        }).join('');
      }).join('') + (!days.length ? '<div class="empty">' + (q ? 'Nothing matches “' + esc(S.findAll) + '”.' : 'Type to search every day. <b>clashes</b>, <b>actions</b> or <b>@NH</b> work too.') + '</div>' : '') + '</div></div>';
    sync();
    var fa = $('find-all'); fa.oninput = function () { S.findAll = fa.value; var pos = fa.selectionStart; renderFindAll(); var f2 = $('find-all'); f2.focus(); f2.setSelectionRange(pos, pos); };
    if (!S.findAll) fa.focus();
  }

  // ---------- your actions, from BTC (2.8) ----------
  // BTC (Actions) locks each person's open actions and chases with the team password and puts them in the private
  // GitHub repo darathny-Bit/btc-drop (packs/<job hash>/<initials>.btcpack). The phone reads yours with the key and
  // unlocks it (PBKDF2-SHA256 → AES-256-GCM, the same code as BTC's, kept in step by hand). The key and password stay on
  // this phone (kv 'packs'); the last pack is kept for no signal. A tick goes back in the next ship (actionsDone).
  var PACK_REPO = 'darathny-Bit/btc-drop';
  function unb64(t) { var s2 = atob(t), a = new Uint8Array(s2.length); for (var i = 0; i < s2.length; i++) a[i] = s2.charCodeAt(i); return a; }
  async function sha256hex(text) { var h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)); return Array.prototype.map.call(new Uint8Array(h), function (x) { return (x < 16 ? '0' : '') + x.toString(16); }).join(''); }
  async function packUnlock(text, pass) {
    var j = JSON.parse(text);
    if (!j || j.btcpack !== 1) throw new Error('That isn’t a BTC pack.');
    var base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']);
    var key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: unb64(j.salt), iterations: j.iter || 310000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    try { return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(j.iv) }, key, unb64(j.data)))); }
    catch (e) { throw new Error('The team password doesn’t open it. Check it in Settings › BTC (the square at the top right).'); }
  }
  // ---------- shipping through btc-drop (2.10) ----------
  // Ship and Close Day lock the day with the team password (packLock: the same crypto as BTC's, kept in step by hand) and
  // put it in btc-drop at inbox/<job hash>/<file>.lock; BTC (Actions) takes it in, files it like the BTC Inbox and removes
  // it. No key or password: false (set it up). No signal or GitHub says no: it throws and the day waits (shipLater).
  function b64(buf) { var s2 = '', a = new Uint8Array(buf); for (var i = 0; i < a.length; i += 0x8000) s2 += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000)); return btoa(s2); }
  async function packLock(obj, pass) {
    var salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    var base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']);
    var key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: salt, iterations: 310000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
    var data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, new TextEncoder().encode(JSON.stringify(obj)));
    return JSON.stringify({ btcpack: 1, kdf: 'PBKDF2-SHA256', iter: 310000, salt: b64(salt), iv: b64(iv), data: b64(data) });
  }
  // btc-drop on Cloudflare (2.30, BTC 2.88): GitHub, Cloudflare or both while it's on trial. The same calls as BTC's
  // BTC.dropRoute / BTC.cfDrop in its top bar, kept in step by hand. The Worker's address and key are typed in on the phone
  // (Settings › BTC); nothing about any job is in this repo.
  function dropWay(cfg) { cfg = cfg || {}; var ok = !!(cfg.cf && cfg.cf.url && cfg.cf.key), r = ok ? (cfg.route || 'both') : 'github'; return { gh: r !== 'cf' && !!cfg.key, cf: ok && r !== 'github', route: r }; }
  function dropReady(cfg) { var w = dropWay(cfg); return !!(cfg && cfg.pass && (w.gh || w.cf)); }
  function cfDrop(cfg) {
    var c = (cfg && cfg.cf) || {}, base = String(c.url || '').trim().replace(/\/+$/, ''); if (base && !/^https?:\/\//i.test(base)) base = 'https://' + base;
    var enc = function (p) { return String(p).split('/').map(encodeURIComponent).join('/'); };
    var call = function (method, path, body) { return fetch(base + path, { method: method, headers: { Authorization: 'Bearer ' + c.key }, body: body, cache: 'no-store' }).then(function (r) { if (r.status === 401) throw new Error('Cloudflare turned the key down'); return r; }, function () { throw new Error('couldn’t reach Cloudflare'); }); };
    var need = function (r) { if (!r.ok) throw new Error('Cloudflare answered ' + r.status); return r; };
    return {
      get: function (p) { return call('GET', '/o/' + enc(p)).then(function (r) { return r.status === 404 ? null : need(r).text(); }); },
      put: function (p, text) { return call('PUT', '/o/' + enc(p), text).then(function (r) { need(r); return true; }); },
      del: function (p) { return call('DELETE', '/o/' + enc(p)).then(function (r) { if (r.status !== 404) need(r); return true; }); },   // 2.36: moving what an old copy's inbox still holds
      list: function (d) { return call('GET', '/l/' + enc(String(d).replace(/\/?$/, '/'))).then(function (r) { return need(r).json(); }); },
      ping: function () { return call('GET', '/ping').then(function (r) { return need(r).json(); }); },
      // push (2.30): the Worker's public key, this phone's subscription, and a buzz for someone else
      vapid: function () { return call('GET', '/vapid').then(function (r) { return need(r).json(); }); },
      sub: function (job, ini, sub, off) { return call(off ? 'DELETE' : 'PUT', '/sub/' + enc(job) + '/' + enc(ini), JSON.stringify(sub)).then(function (r) { need(r); return true; }); },
      buzz: function (job, ini, note) { return call('POST', '/buzz/' + enc(job) + '/' + enc(ini), note || '').then(function (r) { return need(r).json(); }); },
    };
  }
  // The phone's own push subscription is the truth (2.30.1): each time the app opens (and when the settings open) it
  // asks the phone, and if notifications are on it signs this phone up with the Worker again for this job and person.
  // A sign-up the phone interrupted (the permission prompt, a reload) mends itself, and a phone that moved job follows.
  var pushKeepAt = 0;
  async function pushKeep(force) {
    try {
      if (!force && Date.now() - pushKeepAt < 60000) return; pushKeepAt = Date.now();
      if (!S.me || !S.proj || S.proj.demo || !('serviceWorker' in navigator) || !('PushManager' in window)) return;
      var reg = await navigator.serviceWorker.getRegistration(); if (!reg) return;
      var sub = await reg.pushManager.getSubscription();
      if (!sub || (window.Notification && Notification.permission !== 'granted')) { if (S.push && S.push.on) { S.push = { on: false }; await kvSet('push', S.push); } return; }
      var cfg = S.packCfg || (await kvGet('packs')) || {}; if (!cfReady(cfg)) return;
      var job = (await sha256hex('btc-job:' + S.proj.project.id)).slice(0, 16);
      await cfDrop(cfg).sub(job, S.me.handle, sub.toJSON ? sub.toJSON() : sub);
      S.push = { on: true, at: new Date().toISOString(), job: job, me: S.me.handle }; await kvSet('push', S.push);
    } catch (e) { /* next time the app opens */ }
  }
  function cfReady(cfg) { return !!(cfg && cfg.cf && cfg.cf.url && cfg.cf.key); }   // push needs the Worker even when files go by GitHub
  // ---------- notifications (2.30) ----------
  // The phone asks once (⋮ › Your actions › Turn on notifications) and gives the Worker its push subscription for this job
  // and person. A buzz carries nothing: the app's service worker wakes, unlocks what's new with the team password and
  // writes the message itself (sw.js). iPhone: only from the Home Screen icon (iOS 16.4 or later).
  function pushWhy() {
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return /iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone ? 'On an iPhone, open BTC Walk from its Home Screen icon (Share › Add to Home Screen) to turn notifications on.' : 'This phone’s browser can’t do notifications.';
    if (Notification.permission === 'denied') return 'Notifications are blocked for BTC Walk: allow them in the phone’s settings, then try again.';
    return '';
  }
  function keyBytes(b) { b = b.replace(/-/g, '+').replace(/_/g, '/'); while (b.length % 4) b += '='; return unb64(b); }
  async function pushOn() {
    var cfg = S.packCfg || (await kvGet('packs')) || {};
    if (!cfReady(cfg)) { toast('Put in the Worker address and the Cloudflare key first (they’re what sends the buzz).', true); return false; }
    if (!S.me || !S.proj || S.proj.demo) { toast('Load your job and pick yourself first.', true); return false; }
    var why = pushWhy(); if (why) { toast(why, true); return false; }
    try {
      if ((await Notification.requestPermission()) !== 'granted') { toast('Notifications weren’t allowed. You can allow them in the phone’s settings.', true); return false; }
      if (!(await navigator.serviceWorker.getRegistration())) await navigator.serviceWorker.register('sw.js');   // the app's worker wakes for a buzz
      var reg = await navigator.serviceWorker.ready, key = (await cfDrop(cfg).vapid()).key;
      var sub = await reg.pushManager.getSubscription();
      if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) });
      var job = (await sha256hex('btc-job:' + S.proj.project.id)).slice(0, 16);
      S.push = { on: true, at: new Date().toISOString(), job: '', me: S.me.handle }; await kvSet('push', S.push);   // the phone said yes: keep it even if what follows is interrupted
      await cfDrop(cfg).sub(job, S.me.handle, sub.toJSON ? sub.toJSON() : sub);
      S.push = { on: true, at: new Date().toISOString(), job: job, me: S.me.handle }; await kvSet('push', S.push);
      toast('Notifications on: a new action for you, a nudge or a P0 buzzes this phone.');
      return true;
    } catch (e) { toast('Couldn’t turn notifications on: ' + ((e && e.message) || e) + '.', true); return false; }
  }
  // a test buzz to this phone (2.30.1): the whole way round (the Worker, Apple or Google, the phone unlocking it) in seconds
  async function pushTest() {
    var cfg = S.packCfg || (await kvGet('packs')) || {};
    if (!cfReady(cfg) || !cfg.pass || !S.me || !S.proj || S.proj.demo) { toast('Set up Your actions and turn notifications on first.', true); return; }
    try {
      var job = (await sha256hex('btc-job:' + S.proj.project.id)).slice(0, 16);
      if (S.push && S.push.job !== job) await pushKeep();
      var note = await packLock({ test: true, from: 'BTC', text: 'Test buzz: notifications work on this phone (' + hm(new Date().toISOString()) + ').', at: new Date().toISOString() }, cfg.pass);
      var r = await cfDrop(cfg).buzz(job, S.me.handle, note);
      toast(r && r.sent ? 'Sent. It should buzz in a few seconds (lock the phone or switch apps to see it).' : 'The Worker has no phone for you on this job: turn notifications off and on again.', !(r && r.sent));
    } catch (e) { toast('Couldn’t send the test: ' + ((e && e.message) || e) + '.', true); }
  }
  async function pushOff() {
    var cfg = S.packCfg || (await kvGet('packs')) || {};
    try { var reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription(); if (sub) { if (cfReady(cfg) && S.push && S.push.job) { try { await cfDrop(cfg).sub(S.push.job, S.push.me, sub.toJSON(), true); } catch (e) { /* the Worker drops it when the phone says no */ } } await sub.unsubscribe(); } } catch (e) { /* off anyway */ }
    S.push = { on: false }; await kvSet('push', S.push); toast('Notifications off on this phone.');
  }
  // phone to phone: an action line you send for someone else buzzes their phone at once (locked with the team password)
  async function buzzFor(acts) {
    var cfg = S.packCfg || (await kvGet('packs')) || {}; if (!cfReady(cfg) || !cfg.pass || !S.me || !S.proj || S.proj.demo) return;
    var job = (await sha256hex('btc-job:' + S.proj.project.id)).slice(0, 16), people = S.proj.people || [];
    for (var i = 0; i < acts.length; i++) {
      var e = acts[i];
      var to = {};
      String(e.who || '').split(/\s+/).filter(Boolean).forEach(function (h) {
        if (h === 'all') people.forEach(function (p) { if (p.team !== false) to[p.handle] = 1; });
        else if (/^all-/.test(h)) people.forEach(function (p) { if (p.group && p.group === h.slice(4)) to[p.handle] = 1; });
        else to[h.toUpperCase()] = 1;
      });
      delete to[S.me.handle];
      var note = null; try { note = await packLock({ from: S.me.name, by: S.me.handle, text: e.action || e.text || '', prio: e.priority || '', at: new Date().toISOString(), id: e.id }, cfg.pass); } catch (er) { continue; }
      for (var h in to) { try { await cfDrop(cfg).buzz(job, h, note); } catch (er) { /* BTC still files it; their phone sees it next look */ } }
    }
  }
  async function dropSend(body, name) {
    var cfg = S.packCfg || (await kvGet('packs')) || {}, way = dropWay(cfg);
    if (!dropReady(cfg) || S.proj.demo) return false;
    if (!navigator.onLine) throw new Error('no signal');
    var job = (await sha256hex('btc-job:' + S.proj.project.id)).slice(0, 16), locked = await packLock(body, cfg.pass), path = 'inbox/' + job + '/' + name + '.lock', ok = false, err = null;
    if (way.cf) { try { await cfDrop(cfg).put(path, locked); ok = true; } catch (e) { err = e; } }   // Cloudflare first: BTC sees it within seconds
    if (way.gh) {
      try {
        var r = await fetch('https://api.github.com/repos/' + PACK_REPO + '/contents/inbox/' + job + '/' + encodeURIComponent(name) + '.lock', { method: 'PUT', cache: 'no-store',
          headers: { Authorization: 'Bearer ' + cfg.key, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: 'ship', content: b64(new TextEncoder().encode(locked)) }) });
        if (r.status === 401) throw new Error('GitHub turned the key down');
        if (r.status === 403 || r.status === 404) throw new Error('the key can’t write to btc-drop (it needs Contents: read and write)');
        if (!r.ok) throw new Error('GitHub answered ' + r.status);
        ok = true;
      } catch (e) { err = err || e; }
    }
    if (!ok) throw err || new Error('not sent');
    return true;
  }
  async function packsLoad(quiet) {
    await projSync(false);   // the job itself first (2.14): new, or newer
    if (!S.proj || S.proj.demo || !S.me) return;
    var cfg = (await kvGet('packs')) || {}; S.packCfg = cfg;
    var first = !S.pack; if (!S.pack) S.pack = (await kvGet('pack:' + S.proj.project.id)) || null;   // 2.32.1: the actions kept on the phone, read once the app opens: always drawn
    S.packDone = (await kvGet('packDone:' + S.proj.project.id)) || [];
    S.packSeen = (await kvGet('packSeen:' + S.proj.project.id)) || [];
    S.packChased = (await kvGet('packChased:' + S.proj.project.id)) || [];   // They owe us: chased here, waiting to go to BTC (2.33)
    S.inspEnded = (await kvGet('inspEnded:' + S.proj.project.id)) || {};
    inspWarm();
    syncSoon(2000);   // anything left from no signal goes now
    if (!dropReady(cfg) || !navigator.onLine) { if (S.view === 'days') renderDays(); return; }
    try {
      var job = (await sha256hex('btc-job:' + S.proj.project.id)).slice(0, 16), way = dropWay(cfg), ppath = 'packs/' + job + '/' + S.me.handle + '.btcpack', text = null;
      if (way.cf) { try { text = await cfDrop(cfg).get(ppath); } catch (e) { if (!way.gh) throw e; } }   // Cloudflare first (2.30), GitHub if it can't
      if (text == null && way.gh) {
        var r = await fetch('https://api.github.com/repos/' + PACK_REPO + '/contents/packs/' + job + '/' + encodeURIComponent(S.me.handle) + '.btcpack', { headers: { Authorization: 'Bearer ' + cfg.key, Accept: 'application/vnd.github.raw', 'X-GitHub-Api-Version': '2022-11-28' }, cache: 'no-store' });
        if (r.status === 401) throw new Error('GitHub turned the key down (expired or cancelled?).');
        if (r.ok) text = await r.text(); else if (r.status !== 404) throw new Error('GitHub answered ' + r.status + '.');
      }
      if (text == null) throw new Error('No actions from BTC yet for @' + S.me.handle + ' (BTC sends them once Phone packs is set up there).');
      var pk = await packUnlock(text, cfg.pass), was = JSON.stringify(S.pack || null);
      var same = was === JSON.stringify(pk) && !S.packErr;   // the 30-second look (2.30) leaves the screen alone when nothing changed
      S.pack = pk; S.packErr = ''; await kvSet('pack:' + S.proj.project.id, pk); inspWarm();
      // a tick BTC has now closed drops out of the to-send list
      var open = {}; (pk.actions || []).forEach(function (a) { open[a.id] = 1; });
      var keep = S.packDone.filter(function (d) { return !d.sent || open[d.id]; }); if (keep.length !== S.packDone.length) { S.packDone = keep; await kvSet('packDone:' + S.proj.project.id, keep); }
    } catch (e) { S.packErr = (e && e.message) || 'No signal'; if (!quiet) toast(S.packErr, true); }
    if (S.view === 'days' && !(quiet && same && !first)) renderDays();
  }
  function packList() { return packAll().filter(function (a) { return a.kind !== 'chase'; }); }   // 2.33: chases live in They owe us
  function oweList() { return packAll().filter(function (a) { return a.kind === 'chase'; }); }
  function packAll() { var done = {}; (S.packDone || []).forEach(function (d) { done[d.id] = 1; }); Object.keys(S.inspEnded || {}).forEach(function (k) { done[k] = 1; }); return ((S.pack && S.pack.actions) || []).filter(function (a) { return !done[a.id]; }); }
  // Ageing and NEW (2.12, the same as BTC's board): purple when given, brown at 7 days; NEW glows until you open it (2.22)
  function ageOf(a) { var g = a.given ? (Date.now() - new Date(a.given)) / 864e5 : 0; return isNaN(g) ? 0 : Math.max(0, Math.min(1, g / 7)); }
  function isFresh(a) { if (!a.fresh || !a.fresh.at || Date.now() - new Date(a.fresh.at) > 12 * 36e5) return false; return !(S.packSeen || []).some(function (s) { return s.id === a.id && s.at >= a.fresh.at; }); }
  var seenObs = null, seenT = {};
  // 2.22: a new card glows until you open it (or swipe it, or 12 hours pass), like hovering on the PC; not 2 s on screen
  function watchSeen() {
    if (seenObs) seenObs.disconnect(); return;
    seenObs = new IntersectionObserver(function (es) { es.forEach(function (en) {
      var id = en.target.dataset.pid;
      if (en.isIntersecting && en.intersectionRatio >= 0.6) { if (!seenT[id]) seenT[id] = setTimeout(function () { seenT[id] = null; markSeen(id, en.target); }, 2000); }
      else { clearTimeout(seenT[id]); seenT[id] = null; }
    }); }, { threshold: [0, 0.6, 1] });
    document.querySelectorAll('.pa-sw.fresh').forEach(function (el) { if (document.visibilityState === 'visible') seenObs.observe(el); });
  }
  async function markSeen(id, el) {
    if (document.visibilityState !== 'visible' || !S.proj) return;
    var a = ((S.pack && S.pack.actions) || []).filter(function (x) { return x.id === id; })[0]; if (!a || !isFresh(a)) return;
    S.packSeen = (S.packSeen || []).filter(function (s) { return s.id !== id; }).concat([{ id: id, file: a.file || '', at: new Date().toISOString() }]);
    await kvSet('packSeen:' + S.proj.project.id, S.packSeen);
    if (el) { el.classList.remove('fresh'); el.classList.add('unglow'); }   // the glow comes off where it is; no redraw, no jump
    syncSoon(1500);
  }
  // Actions sync straight away (2.12): new action lines, done, passed on and seen go to BTC through btc-drop on their own, a
  // few seconds after (Undo first). Tiny files: no photos (an action line's photos go with Close Day), no notes, no weather.
  // Clashes and forces go the same way (2.25), so Build (or Commission) has them within minutes; a line edited after it went
  // goes again. Everything else, ITP evidence included, waits for Close Day.
  var syncT = null, syncBusy = false;
  function syncSoon(ms) { clearTimeout(syncT); syncT = setTimeout(syncActions, ms || 6500); }
  // An action's photos go with it straight away (2.31): BTC opens the card with them. Once they've gone, Close Day sends
  // the line without them (picsSent: how many BTC already has), so btc-drop carries each photo once. Clashes and forces
  // still send theirs with the day.
  function sentPics(e) { return (e.type === 'action' || e.type === 'insp') && !!picSig(e) && e.picsSent === picSig(e); }
  function picSig(e) { var p = pics(e); return p.length ? p.length + ':' + p.map(function (x) { return String(x).length; }).join(',') : ''; }
  function actPics(e) { return (e.type === 'action' || e.type === 'insp') && !!picSig(e) && e.picsSent !== picSig(e); }
  async function syncActions() {
    if (syncBusy || !S.proj || S.proj.demo || !S.me) return;
    var cfg = S.packCfg || (await kvGet('packs')) || {}; if (!dropReady(cfg) || !navigator.onLine) return;
    var old = function (iso) { return Date.now() - new Date(iso) > 6000; }, later = false;
    var acts = S.entries.filter(function (e) { if ((e.type !== 'action' && e.type !== 'insp' && !clashy(e.type)) || e.shipped || (e.synced && !(e.amendedAt && e.amendedAt > e.synced))) return false; if (!old(e.amendedAt || e.time)) { later = true; return false; } return true; });
    var dn = (S.packDone || []).filter(function (d) { if (d.sent) return false; if (!old(d.at)) { later = true; return false; } return true; });
    var sn = (S.packSeen || []).filter(function (s) { return !s.sent; });
    var ch = (S.packChased || []).filter(function (c) { if (c.sent) return false; if (!old(c.at)) { later = true; return false; } return true; });   // They owe us (2.33)
    if (later) syncSoon(3000);
    if (!acts.length && !dn.length && !sn.length && !ch.length) return;
    var body = { format: FORMAT, v: 1, kind: 'actions', project: { id: S.proj.project.id, code: S.proj.project.code, name: S.proj.project.name }, shippedBy: { name: S.me.name, handle: S.me.handle }, shippedAt: new Date().toISOString(), app: 'BTC Walk ' + VERSION,
      walks: [], removed: [], closures: [],
      entries: acts.map(function (e) { return { id: e.id, day: e.day, time: e.time, type: e.type, raw: e.raw, text: e.text, action: e.action, who: e.who, party: e.party || '', dir: e.dir || '', area: e.area, itp: e.itp, line: e.line || '', tag: e.tag, location: e.location, priority: e.priority, due: e.due, photos: actPics(e) ? pics(e) : [], picsSent: !actPics(e) && e.picsSent && e.picsSent === picSig(e) ? pics(e).length : undefined, edited: e.edited, was: e.was, amendedAt: e.amendedAt, cx: e.cx || undefined, insp: e.insp || undefined, afterReview: e.afterReview || undefined }; }) };
    var d1 = dn.filter(function (d) { return !d.to; }), d2 = dn.filter(function (d) { return d.to; });
    if (d1.length) body.actionsDone = d1.map(function (d) { return { id: d.id, file: d.file, at: d.at, p0: d.p0 }; });
    if (d2.length) body.actionsPassed = d2.map(function (d) { return { id: d.id, file: d.file, at: d.at, to: d.to }; });
    if (sn.length) body.actionsSeen = sn.map(function (s) { return { id: s.id, file: s.file, at: s.at }; });
    if (ch.length) body.actionsChased = ch.map(function (c) { return { id: c.id, file: c.file, at: c.at }; });
    var n = new Date(), name = (S.proj.project.code || 'BTC').replace(/[^A-Za-z0-9]+/g, '') + '_' + S.me.handle + '_' + today() + '_' + String(n.getHours()).padStart(2, '0') + String(n.getMinutes()).padStart(2, '0') + String(n.getSeconds()).padStart(2, '0') + '_actions.btcwalk.txt';
    syncBusy = true;
    try {
      var newActs = acts.filter(function (e) { return e.type === 'action' && !e.synced; }).map(function (e) { return { id: e.id, who: e.who, text: e.text, action: e.action, priority: e.priority }; });   // before they're marked sent
      if (!(await dropSend(body, name))) return;
      buzzFor(newActs).catch(function () {});   // their phones, straight away (2.30)
      var at = new Date().toISOString(), ids = {}; dn.forEach(function (d) { ids[d.id + '|' + d.at] = 1; });
      for (var i = 0; i < acts.length; i++) { acts[i].synced = at; if (actPics(acts[i])) acts[i].picsSent = picSig(acts[i]); await putEntry(acts[i]); }
      S.packDone = (S.packDone || []).map(function (d) { return ids[d.id + '|' + d.at] ? Object.assign({}, d, { sent: at }) : d; }); await kvSet('packDone:' + S.proj.project.id, S.packDone);
      var sids = {}; sn.forEach(function (s) { sids[s.id + '|' + s.at] = 1; });
      S.packSeen = (S.packSeen || []).map(function (s) { return sids[s.id + '|' + s.at] ? Object.assign({}, s, { sent: at }) : s; }); await kvSet('packSeen:' + S.proj.project.id, S.packSeen);
      var cids = {}; ch.forEach(function (c) { cids[c.id + '|' + c.at] = 1; });
      if (ch.length) { S.packChased = (S.packChased || []).map(function (c) { return cids[c.id + '|' + c.at] ? Object.assign({}, c, { sent: at }) : c; }).filter(function (c) { return !c.sent || locDay(c.at) === today(); }); await kvSet('packChased:' + S.proj.project.id, S.packChased); }
      S.syncedAt = at; if (S.view === 'days' && (acts.length || dn.length)) renderDays();
    } catch (e) { /* no signal or GitHub said no: it goes with the next try or the next ship */ }
    finally { syncBusy = false; }
  }
  window.addEventListener('online', function () { syncSoon(1000); shipLater(); });
  // a day that couldn't go (no signal): sent by itself when the phone is back online or the app opens (2.17)
  var shipLaterBusy = false;
  // A closed day that changes sends itself (2.21): a few seconds after the last edit, when there's signal; BTC files it and
  // gives the reviewer a card to sign again. Nothing to press.
  var autoBusy = false;
  async function autoSend() {
    if (autoBusy || !S.proj || S.proj.demo || !navigator.onLine || S.closeReq || (S.lastEdit && Date.now() - S.lastEdit < 5000)) return;
    var ds = daysOf().filter(function (d) { return d.unshipped && closedDay(d.day); }); if (!ds.length) return;
    autoBusy = true;
    try { S.shipPick = {}; ds.forEach(function (d) { S.shipPick[d.day] = true; }); await doShip({ auto: true }); }
    catch (e) { /* next time */ } finally { autoBusy = false; }
  }
  setInterval(autoSend, 6000);
  async function shipLater() {
    if (shipLaterBusy || !S.proj || S.proj.demo || !navigator.onLine) return;
    var w = await kvGet('shipLater:' + S.proj.project.id); if (!w || !w.days || !w.days.length) return;
    shipLaterBusy = true;
    try { S.shipPick = {}; w.days.forEach(function (d) { S.shipPick[d] = true; }); S.closeReq = w.close || null; await doShip(); }
    finally { shipLaterBusy = false; }
  }

  // Done or passed on, on site (2.8; pass on 2.11): off the list now, to BTC with the next ship; Undo for 6 seconds puts it back
  async function packMark(pid, to, why) {
    var a = ((S.pack && S.pack.actions) || []).filter(function (x) { return x.id === pid; })[0]; if (!a) return;
    if (!to && a.prio === 0 && !why) { renderDays(); p0Sheet(a); return; }   // a P0 asks why and the lesson before it's done (2.23)
    var who = to ? (S.proj.people || []).filter(function (p) { return p.handle === to; })[0] : null;
    S.packDone = (S.packDone || []).concat([Object.assign({ id: pid, file: a.file || '', at: new Date().toISOString() }, to ? { to: to } : {}, why ? { p0: why } : {})]);
    await kvSet('packDone:' + S.proj.project.id, S.packDone); buzz(to ? [8, 40, 8] : 10); S.openAct = null; renderDays(); sync(); syncSoon(6500);
    toast(to ? 'Passed on to ' + (who ? who.name.split(' ')[0] : '@' + to) : 'Done', false, { label: 'Undo', ms: 6000, fn: async function () { S.packDone = S.packDone.filter(function (d) { return d.id !== pid || d.sent; }); await kvSet('packDone:' + S.proj.project.id, S.packDone); renderDays(); } });
  }
  // P0 (2.23): raised only when works are stopped; closed only with why it got there and the lesson (Lessons learnt in BTC)
  var P0WHY = ['Late information', 'Design or drawing', 'Supplier or delivery', 'Permit or access', 'Coordination between trades', 'Plant or equipment', 'Weather', 'Other'];
  function stopAsk(title) {
    return new Promise(function (res) {
      S.stopRes = res;
      sheet('<div class="grip"></div><div class="p0k">P0 · works stopped</div><h2>Are works physically stopped right now?</h2>' + (title ? '<p><b>' + esc(title) + '</b></p>' : '') +
        '<p class="small">P0 is only for work that can’t go on. It’s logged, and asks why when it’s closed.</p>' +
        '<div class="list"><button type="button" class="p0yes" data-act="stopyes"><span class="lt"><b>Yes, works are stopped</b><span>Keep it P0</span></span></button><button type="button" data-act="stopno"><span class="lt"><b>No</b><span>Make it P1</span></span></button></div>');
    });
  }
  function p0Sheet(a) {
    S.p0For = a.id; S.p0Why = '';
    sheet('<div class="grip"></div><div class="p0k">Closing a P0</div><h2>' + esc(a.title) + '</h2><div class="sec">Why did it get to P0?</div><div class="p0why">' + P0WHY.map(function (w) { return '<button type="button" data-p0why="' + esc(w) + '">' + esc(w) + '</button>'; }).join('') + '</div>' +
      '<input type="text" id="p0-other" class="fld-in" placeholder="Other: say what" hidden>' +
      '<div class="sec">What would have caught it earlier?</div><textarea id="p0-l" class="fld-in" rows="2" placeholder="One line: the lesson"></textarea>' +
      '<label class="p0ns"><input type="checkbox" id="p0-ns"> Wasn’t a real stop</label>' +
      '<button type="button" class="btn primary" data-act="p0done" style="width:100%;min-height:52px;margin-top:12px">Done</button>');
  }
  function passSheet(pid) {
    var a = ((S.pack && S.pack.actions) || []).filter(function (x) { return x.id === pid; })[0]; if (!a) return;
    var ps = (S.proj.people || []).filter(function (p) { return p.team !== false && !(S.me && p.handle === S.me.handle); });
    S.passFor = pid;
    sheet('<div class="grip"></div><h2>Pass on</h2><p>' + esc(a.title) + '</p><div class="list">' + ps.map(function (p) { return '<button type="button" data-passto="' + esc(p.handle) + '"><span class="lt"><b>' + esc(p.name) + '</b><span>' + esc(p.role || '@' + p.handle) + '</span></span></button>'; }).join('') + '</div>' +
      '<button type="button" class="btn" data-act="closesheet" style="width:100%;margin-top:10px">Cancel</button>');
  }
  var swipedAt = 0;
  // Open card (2.18): one at a time. Tap it to open or close; Back, the left-edge swipe or a header tap closes it (it is a layer like the sheet).
  function setOpenAct(id) {
    S.openAct = id || null;
    if (id) { var fe = document.querySelector('.pa-sw.fresh[data-pid="' + (window.CSS && CSS.escape ? CSS.escape(id) : id) + '"]'); if (fe) markSeen(id, fe); }
    document.querySelectorAll('.pa-sw').forEach(function (el) { el.classList.toggle('open', !!id && el.dataset.pid === id); });
    if (id) { var el = document.querySelector('.pa-sw.open'); if (el) setTimeout(function () { el.scrollIntoView({ block: 'nearest', behavior: MOTION ? 'smooth' : 'auto' }); }, 120); }
  }
  // Swipe a row (2.11): right is done, left is pass on. Past a third of the row (or a quick flick) it goes; short of it, it springs back.
  // 2.27: an open card swipes too (not from its buttons), the swipe is always the card's (never the page's), and a buzz
  // where the phone can (Android) marks the point where letting go will do it.
  (function () {
    var sw = null;
    document.addEventListener('pointerdown', function (e) {
      var w = e.target.closest && e.target.closest('.pa-sw'); if (!w || w.classList.contains('insp') || e.target.closest('.pa-tick, .pa-d button') || e.button > 0) return;
      sw = { w: w, row: w.querySelector('.pa'), x: e.clientX, y: e.clientY, t: Date.now(), dx: 0, on: false, id: e.pointerId };
    });
    document.addEventListener('pointermove', function (e) {
      if (!sw || e.pointerId !== sw.id) return;
      var dx = e.clientX - sw.x, dy = e.clientY - sw.y;
      if (!sw.on) { if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { sw = null; return; } if (Math.abs(dx) < 10) return; sw.on = true; sw.row.style.transition = 'none'; try { sw.w.setPointerCapture(e.pointerId); } catch (x) { /* fine */ } }
      sw.dx = dx; sw.row.style.transform = 'translateX(' + dx + 'px)'; sw.w.dataset.dir = dx > 0 ? 'done' : 'pass';
      var go = Math.abs(dx) > sw.w.offsetWidth / 3; if (go !== sw.w.classList.contains('go')) { sw.w.classList.toggle('go', go); if (go) buzz(8); }
    });
    var end = function (e) {
      if (!sw || (e && e.pointerId !== sw.id)) return;
      var s = sw; sw = null; if (!s.on) return; swipedAt = Date.now();
      var far = Math.abs(s.dx) > s.w.offsetWidth / 3 || (Math.abs(s.dx) > 60 && Date.now() - s.t < 250);
      s.row.style.transition = '';
      if (far && s.dx > 0) { s.row.style.transform = 'translateX(110%)'; setTimeout(function () { packMark(s.w.dataset.pid); }, MOTION ? 160 : 0); }
      else { s.row.style.transform = ''; s.w.classList.remove('go'); if (far) passSheet(s.w.dataset.pid); }
    };
    document.addEventListener('pointerup', end); document.addEventListener('pointercancel', function () { if (sw) { sw.row.style.transition = ''; sw.row.style.transform = ''; sw.w.classList.remove('go'); sw = null; } });
  })();
  // the swipe hint shows on the first few days you have actions, then it's learnt (2.26)
  function hintLeft() { try { var k = 'btcwalk.hint', v = JSON.parse(localStorage.getItem(k) || '{"n":0,"d":""}'), d = today(); if (v.d !== d) { v.n++; v.d = d; localStorage.setItem(k, JSON.stringify(v)); } return v.n <= 3; } catch (e) { return true; } }
  function packHtml() {
    if (!S.pack && !S.packErr) return '';
    var t = today(), list = packList(), late = list.filter(function (a) { return a.due && a.due < t; }).length;
    list = list.slice().sort(function (a, b) { return (a.prio === 0 ? 0 : 1) - (b.prio === 0 ? 0 : 1) || (isFresh(b) ? 1 : 0) - (isFresh(a) ? 1 : 0); });   // P0 first (2.23), then NEW (2.12)
    if (S.openAct && !list.some(function (a) { return a.id === S.openAct; })) S.openAct = null;
    var show = S.packAll ? list : list.slice(0, 4);
    if (!list.length && !S.packErr && oweList().length) return '';   // only chases open: They owe us says it all
    // Quiet cards (2.13): plain tiles like the rest of the app; age is a small dot and a day count, NEW a thin violet edge
    var dueOf = function (a) {
      if (!a.due) return { txt: '', cls: '' };
      if (a.due < t) return { txt: Math.round((dayDate(t) - dayDate(a.due)) / 864e5) + 'd late', cls: ' late' };
      if (a.due === t) return { txt: 'today', cls: ' today' };
      var d = dayDate(a.due); return { txt: d.toLocaleDateString('en-NZ', { weekday: 'short' }) + ' ' + d.getDate(), cls: '' };
    };
    var PRI = { 0: ['P0', 'Works stopped'], 1: ['P1', 'Critical path'], 2: ['P2', 'This week'], 3: ['P3', 'Quiet window'] };   // the board's priorities (2.22; P0 2.23)
    var pn = function (a) { return a.prio === 0 || a.prio === 1 || a.prio === 3 ? a.prio : 2; };
    var ago = function (iso) { var m = Math.max(1, Math.round((Date.now() - new Date(iso)) / 60000)); return m < 60 ? m + ' min' : Math.round(m / 60) + ' h'; };
    // The open card (2.18): grows in place; everything about the action, then Done and Pass on. Swipe is off while it's open.
    var detail = function (a, days) {
      var pr = PRI[pn(a)];
      var rows = [['Priority', '<i class="pa-p p' + pn(a) + '">' + pr[0] + '</i> ' + pr[1]], a.raisedBy ? ['From', esc(a.raisedBy)] : null, a.kind === 'chase' && a.waitingOn ? ['Chasing', esc(a.waitingOn)] : null,
        a.with && a.with.length ? ['With', esc(a.with.map(function (x) { return '@' + x; }).join(' '))] : null, a.ref ? ['Ref', esc(a.ref)] : null,
        a.due ? ['Due', esc(dayLabel(a.due))] : null, a.given ? ['Given', esc(dayLabel(String(a.given).slice(0, 10))) + ' · ' + days + 'd'] : null].filter(Boolean);
      return '<div class="pa-d"><div><div class="pa-di">' + rows.map(function (r) { return '<div class="pa-r"><span>' + r[0] + '</span><b>' + r[1] + '</b></div>'; }).join('') +
        '<div class="pa-btns"><button type="button" class="btn primary" data-pa="done">✓ Mark done</button><button type="button" class="btn" data-pa="pass">Pass on</button></div></div></div></div>';
    };
    var row = function (a) {
      var nw = isFresh(a), ag = ageOf(a), days = a.given ? Math.max(0, Math.floor((Date.now() - new Date(a.given)) / 864e5)) : 0, du = dueOf(a);
      var giver = nw ? (S.proj.people || []).filter(function (p) { return p.handle === a.fresh.by; })[0] : null, gname = giver ? giver.name.split(' ')[0] : a.fresh && a.fresh.by ? '@' + a.fresh.by : '';
      if (a.insp) return inspRow(a, nw, gname, du, days);   // an inspection: cyan, no swipe, Start check (2.32)
      var meta = [a.kind === 'chase' ? '↗ chase ' + esc(a.waitingOn) : a.raisedBy ? '↙ from ' + esc(a.raisedBy) : '', a.with && a.with.length ? 'with ' + esc(a.with.map(function (x) { return '@' + x; }).join(' ')) : '', a.ref ? esc(a.ref) : ''].filter(Boolean).join(' · ');
      return '<div class="pa-sw' + (nw ? ' fresh' : '') + (S.openAct === a.id ? ' open' : '') + '" data-pid="' + esc(a.id) + '"><div class="pa-bg"><span class="pa-bd">✓ Done</span><span class="pa-bp">Pass on ⇢</span></div><div class="pa" style="--age:' + ag.toFixed(2) + '">' +
        (nw ? '<div class="pa-new"><i></i>' + (a.fresh.nudge ? 'Nudged by ' : 'New from ') + esc(gname) + ' · ' + ago(a.fresh.at) + '</div>' : '') +
        '<div class="pa-t"><b>' + '<i class="pa-p p' + pn(a) + (pn(a) <= 1 ? ' on' : '') + '">' + PRI[pn(a)][0] + '</i>' + esc(a.title) + '</b>' + (du.txt ? '<span class="pa-due' + du.cls + '">' + du.txt + '</span>' : '') + '</div>' +
        '<div class="pa-m' + (meta ? '' : ' bare') + '"><span>' + meta + '</span>' + '<span class="pa-age"><i></i>' + days + 'd</span>' + '</div>' + detail(a, days) + '</div></div>';
    };
    return '<div class="sec">Your actions' + (list.length ? ' · ' + list.length + (late ? ' · <span class="pa-late">' + late + ' late</span>' : '') : '') + '</div>' +
      (S.packErr && !S.pack ? '<div class="bar-warn">' + esc(S.packErr) + '</div>' : '') +
      (list.length ? '<div class="pas">' + show.map(row).join('') + (list.length > 4 ? '<button type="button" class="pa-more" data-act="packall">' + (S.packAll ? 'Show fewer' : 'All ' + list.length) + '</button>' : '') + '</div>' : S.pack && !oweList().length ? '<div class="allclear"><div><b>Nothing open</b><span>No actions or chases for you in BTC.</span></div></div>' : '') +
      (list.some(function (a) { return !a.insp; }) && hintLeft() ? '<div class="pa-hint">Tap to open · swipe right: done · left: pass on</div>' : '') +
      (function () { var w = (S.packDone || []).filter(function (d) { return !d.sent; }), nd = w.filter(function (d) { return !d.to; }).length, np = w.length - nd;
        return w.length ? '<div class="bar-info">' + [nd ? nd + ' done' : '', np ? np + ' passed on' : ''].filter(Boolean).join(', ') + ' here · ' + (dropReady(S.packCfg) ? 'goes to BTC as soon as there’s signal' : 'goes to BTC when you close the day') + '</div>' : ''; })();
  }

  // ---------- They owe us (2.33, Darath 5 Dec) ----------
  // Your chases (a reminder you own, waiting on a party: "chase @Beca ...") grouped by party, like BTC's Following up ›
  // Parties · they owe us. Tap a party for Call, Email and what they owe; swipe an item right to mark it chased today
  // (it goes to BTC and stamps the card, with Undo first); tap an item for "They've sent it", which closes it.
  // a chase's day on this phone's clock (2.35: the UTC date said "not chased yet" all morning in NZ)
  function locDay(iso) { var d = new Date(iso); if (isNaN(d)) return String(iso || '').slice(0, 10); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function chasedToday(a) { var t = today(); return (a.chased && a.chased.last && locDay(a.chased.last) === t) || (S.packChased || []).some(function (c) { return c.id === a.id && locDay(c.at) === t; }); }
  function chaseText(a) {
    var local = (S.packChased || []).filter(function (c) { return c.id === a.id && !c.sent; }).length, n = (a.chased ? a.chased.n : 0) + local;
    if (chasedToday(a)) return 'chased today' + (n > 1 ? ' · ' + n + '×' : '');
    if (!a.chased || !a.chased.last) return 'not chased yet';
    var d = dayDate(locDay(a.chased.last)); return 'chased ' + d.getDate() + ' ' + d.toLocaleDateString('en-NZ', { month: 'short' }) + (n > 1 ? ' · ' + n + '×' : '');
  }
  function contactOf(p) {
    var c = String((p && p.contact) || ''), em = (c.match(/[^\s,;<>]+@[^\s,;<>]+\.[a-z]{2,}/i) || [''])[0], ph = (c.replace(em, '').match(/\+?\d[\d\s()-]{6,}\d/) || [''])[0];
    return { email: em, phone: ph.replace(/[^\d+]/g, '') };
  }
  function oweHtml() {
    var list = oweList(); if (!list.length) return '';
    var t = today(), groups = {}, order = [];
    list.forEach(function (a) { var k = (a.party && a.party.name) || a.waitingOn || 'Someone'; if (!groups[k]) { groups[k] = []; order.push(k); } groups[k].push(a); });
    var lateOf = function (l) { return l.filter(function (a) { return a.due && a.due < t; }).length; };
    order.sort(function (x, y) { return lateOf(groups[y]) - lateOf(groups[x]) || groups[y].length - groups[x].length; });
    var late = lateOf(list);
    if (S.owOpen && !groups[S.owOpen]) S.owOpen = null;
    var dueTxt = function (a) { if (!a.due) return { t: 'no date', c: '' }; if (a.due < t) return { t: Math.round((dayDate(t) - dayDate(a.due)) / 864e5) + ' days late', c: ' late' }; if (a.due === t) return { t: 'Due today', c: '' }; var d = dayDate(a.due); return { t: 'Due ' + d.toLocaleDateString('en-NZ', { weekday: 'short' }) + ' ' + d.getDate(), c: '' }; };
    var item = function (a) {
      var du = dueTxt(a), on = S.owItem === a.id;
      if (a.mine === false) return '<div class="ow-sw ow-other" data-oid="' + esc(a.id) + '"><div class="ow-i"><b>' + esc(a.title) + '</b><div class="ow-m"><span class="' + du.c.trim() + '">' + du.t + '</span><span class="ow-who">' + esc(a.by || '?') + ' chasing</span><span class="ow-c">' + esc(chaseText(a)) + '</span></div></div></div>';   // someone else's chase (2.35): shown, not swiped
      return '<div class="ow-sw' + (on ? ' open' : '') + '" data-oid="' + esc(a.id) + '"><div class="ow-bg"><span>✓ Chased today</span></div><div class="ow-i">' +
        '<b>' + esc(a.title) + '</b><div class="ow-m"><span class="' + du.c.trim() + '">' + du.t + '</span><span class="ow-c' + (chasedToday(a) ? ' now' : '') + '">' + esc(chaseText(a)) + '</span></div>' +
        '<div class="ow-xd"><div><div class="ow-btns"><button type="button" class="btn" data-owdone="' + esc(a.id) + '">They’ve sent it</button>' + (chasedToday(a) ? '' : '<button type="button" class="btn" data-owchase="' + esc(a.id) + '">Chased today</button>') + '</div></div></div></div></div>';
    };
    var party = function (k) {
      var l = groups[k].slice().sort(function (x, y) { return String(x.due || '9').localeCompare(String(y.due || '9')); }), ln = lateOf(l), open = S.owOpen === k, p = l[0].party || { name: k }, ct = contactOf(p);
      var ini = k.replace(/[^A-Za-z ]/g, '').split(/\s+/).filter(Boolean).slice(0, 2).map(function (w) { return w[0]; }).join('').toUpperCase() || '?';
      var head = '<button type="button" class="ow-h" data-owp="' + esc(k) + '" aria-expanded="' + open + '"><span class="ow-av">' + esc(ini) + '</span><span class="ow-n"><b>' + esc(k) + '</b><span>' + esc(p.role || 'Outside party') + '</span></span>' +
        '<span class="ow-late' + (ln ? '' : ' none') + '">' + (ln ? ln + ' late' : 'none late') + '</span><span class="ow-cnt">' + l.length + '</span><span class="ow-chev"></span></button>';
      var subj = encodeURIComponent((S.proj.project.name || 'Job') + ': ' + l[0].title);
      var btns = (ct.phone || ct.email) ? '<div class="ow-ct">' + (ct.phone ? '<a class="btn" href="tel:' + esc(ct.phone) + '">Call</a>' : '') + (ct.email ? '<a class="btn" href="mailto:' + esc(ct.email) + '?subject=' + subj + '">Email</a>' : '') + '</div>' : '<div class="ow-noct">No contact saved for ' + esc(k) + ' in BTC (Project set-up › Outside parties)</div>';
      // 2.36 (Darath 7 Dec): a party opens in place like an action card (setOwOpen), never by drawing the page again
      return '<div class="ow' + (open ? ' open' : '') + '" data-owk="' + esc(k) + '">' + head + '<div class="ow-d"><div>' + btns + l.map(item).join('') + (hintLeft() && l.some(function (a) { return a.mine !== false; }) ? '<div class="ow-hint">Swipe right on one of yours: chased today · tap for more</div>' : '') + '</div></div></div>';
    };
    return '<div class="sec">They owe us · ' + list.length + (late ? ' · <span class="pa-late">' + late + ' late</span>' : '') + '</div><div class="ows">' + order.map(party).join('') + '</div>';
  }
  // They owe us opens and closes in place, the same as an action card (2.36, Darath 7 Dec): one party open at a time,
  // it grows where it sits and the page scrolls only as far as it needs to show it
  function setOwOpen(k) {
    S.owOpen = k || null; S.owItem = null;
    document.querySelectorAll('.ow').forEach(function (el) { el.classList.toggle('open', !!k && el.dataset.owk === k); });
    document.querySelectorAll('.ow-sw.open').forEach(function (el) { el.classList.remove('open'); });
    if (k) { var el = document.querySelector('.ow.open'); if (el) setTimeout(function () { el.scrollIntoView({ block: 'nearest', behavior: MOTION ? 'smooth' : 'auto' }); }, 280); }
  }
  function setOwItem(id) {
    S.owItem = id || null;
    document.querySelectorAll('.ow-sw').forEach(function (el) { el.classList.toggle('open', !!id && el.dataset.oid === id); });
    if (id) { var el = document.querySelector('.ow-sw.open'); if (el) setTimeout(function () { el.scrollIntoView({ block: 'nearest', behavior: MOTION ? 'smooth' : 'auto' }); }, 280); }
  }
  async function oweChase(id) {
    var a = oweList().filter(function (x) { return x.id === id; })[0]; if (!a || a.mine === false) return;
    if (chasedToday(a)) { toast('Already chased today'); return; }
    var c = { id: a.id, file: a.file || '', at: new Date().toISOString() };
    S.packChased = (S.packChased || []).concat([c]); await kvSet('packChased:' + S.proj.project.id, S.packChased); buzz(10); S.owItem = null; renderDays(); syncSoon(6500);
    var who = (a.party && a.party.name) || a.waitingOn || 'them';
    toast('Chased ' + who + ' today', false, { label: 'Undo', ms: 6000, fn: async function () { S.packChased = S.packChased.filter(function (x) { return !(x.id === c.id && x.at === c.at && !x.sent); }); await kvSet('packChased:' + S.proj.project.id, S.packChased); renderDays(); } });
  }
  // swipe an item right to mark it chased (the same feel as Your actions; there's no left)
  (function () {
    var sw = null;
    document.addEventListener('pointerdown', function (e) { var w = e.target.closest && e.target.closest('.ow-sw'); if (!w || w.classList.contains('ow-other') || e.target.closest('.ow-btns') || e.button > 0) return; sw = { w: w, row: w.querySelector('.ow-i'), x: e.clientX, y: e.clientY, t: Date.now(), dx: 0, on: false, id: e.pointerId }; });
    document.addEventListener('pointermove', function (e) {
      if (!sw || e.pointerId !== sw.id) return;
      var dx = Math.max(0, e.clientX - sw.x), dy = e.clientY - sw.y;
      if (!sw.on) { if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(e.clientX - sw.x)) { sw = null; return; } if (dx < 10) return; sw.on = true; sw.row.style.transition = 'none'; try { sw.w.setPointerCapture(e.pointerId); } catch (x) { /* fine */ } }
      sw.dx = dx; sw.row.style.transform = 'translateX(' + dx + 'px)';
      var go = dx > sw.w.offsetWidth / 3; if (go !== sw.w.classList.contains('go')) { sw.w.classList.toggle('go', go); if (go) buzz(8); }
    });
    document.addEventListener('pointerup', function (e) {
      if (!sw || e.pointerId !== sw.id) return; var s = sw; sw = null; if (!s.on) return; swipedAt = Date.now();
      var far = s.dx > s.w.offsetWidth / 3 || (s.dx > 60 && Date.now() - s.t < 250); s.row.style.transition = '';
      if (far) { s.row.style.transform = 'translateX(110%)'; setTimeout(function () { oweChase(s.w.dataset.oid); }, MOTION ? 160 : 0); } else { s.row.style.transform = ''; s.w.classList.remove('go'); }
    });
    document.addEventListener('pointercancel', function () { if (sw) { sw.row.style.transition = ''; sw.row.style.transform = ''; sw.w.classList.remove('go'); sw = null; } });
  })();

  // ---------- inspections (2.32, Darath 3 Dec) ----------
  // A dimension check (from Markup in BTC) or a checklist (from BTC's add box) comes in your actions as a cyan card.
  // Tap it to read it; Start check (Carry on once started) opens the inspection, where you stay until you end it: each
  // letter's measured size and photo (each item's tick, note and photo), and notes and photos on the inspection at any
  // time. End inspection sends it to BTC at once: it lands in your Field Notes and the sender is told. What you've done
  // is kept on the phone (kv insp:<project>:<action>) until you end it, so leaving and coming back carries on.
  // the inspections in hand: what's been done on each, for Carry on and the bar on its card; ended ones the pack still
  // lists stay hidden until BTC has taken them back
  async function inspWarm() {
    var list = ((S.pack && S.pack.actions) || []).filter(function (a) { return a.insp; }), ch = false;
    for (var i = 0; i < list.length; i++) { if (!S.inspSt || !S.inspSt[list[i].id]) { await inspState(list[i]); ch = true; } }
    var have = {}; ((S.pack && S.pack.actions) || []).forEach(function (a) { have[a.id] = 1; });
    var ended = S.inspEnded || {}; Object.keys(ended).forEach(function (k) { if (!have[k] && Date.now() - new Date(ended[k]) > 864e5) { delete ended[k]; ch = true; } });
    if (ch && S.view === 'days') renderDays();
  }
  function inspKey(id) { return 'insp:' + S.proj.project.id + ':' + id; }
  async function inspState(a) {
    S.inspSt = S.inspSt || {};
    if (!S.inspSt[a.id]) S.inspSt[a.id] = (await kvGet(inspKey(a.id))) || null;
    var st = S.inspSt[a.id] || { at: '', items: [], notes: [], photos: [] };
    (a.insp.items || []).forEach(function (x, i) { if (!st.items[i]) st.items[i] = { v: '', note: '', ph: [], done: false }; });
    S.inspSt[a.id] = st; return st;
  }
  function inspSave(a) { var st = S.inspSt && S.inspSt[a.id]; if (st) return kvSet(inspKey(a.id), st); }
  function inspDone(st, a) { return (a.insp.items || []).filter(function (x, i) { return answered(a, st && st.items[i]); }).length; }
  function inspLabel(a) { return a.insp.kind === 'dims' ? 'Dimension check' : 'Checklist'; }
  function inspThumb(a) {
    if (a.insp.kind === 'dims' && a.insp.pic) return '<span class="in-th"><img src="' + esc(a.insp.pic) + '" alt=""></span>';
    return '<span class="in-th list">' + (a.insp.items || []).slice(0, 3).map(function (x, i) { var y = S.inspSt && S.inspSt[a.id] && S.inspSt[a.id].items[i]; return '<i class="' + (y && y.done ? 'dn' : '') + '"><b style="width:' + (58 + (String(x.t).length * 7) % 42) + '%"></b></i>'; }).join('') + '</span>';
  }
  function inspRow(a, nw, gname, du, days) {
    var st = S.inspSt && S.inspSt[a.id], n = (a.insp.items || []).length, d = inspDone(st, a), going = !!(st && st.at);
    var left = a.insp.kind === 'dims' ? (going ? d + ' of ' + n + ' measured' : n + ' to measure') : (going ? d + ' of ' + n + ' done' : n + ' item' + (n === 1 ? '' : 's'));
    var from = (S.proj.people || []).filter(function (p) { return p.name === a.from; })[0];
    var meta = [from ? 'From ' + from.name.split(' ')[0] : a.from ? 'From ' + a.from.split(' ')[0] : '', a.insp.dwg || '', left].filter(Boolean).join(' · ');
    var items = (a.insp.items || []).map(function (x, i) { var y = st && st.items[i]; return '<li><span class="k">' + esc(x.k || '○') + '</span><span>' + esc(a.insp.kind === 'dims' ? (x.drawn ? x.drawn + ' mm on the drawing' : 'Measure') : x.t) + (y && (y.v || y.done) ? ' <b>' + esc(y.v ? y.v + ' mm' : '✓') + '</b>' : '') + '</span></li>'; }).join('');
    return '<div class="pa-sw insp' + (nw ? ' fresh' : '') + (S.openAct === a.id ? ' open' : '') + '" data-pid="' + esc(a.id) + '"><div class="pa">' +
      (nw ? '<div class="pa-new"><i></i>New from ' + esc(gname) + '</div>' : '') +
      '<div class="in-lab">' + inspLabel(a) + '</div>' +
      '<div class="in-row">' + inspThumb(a) + '<div class="in-tx"><b>' + esc(a.insp.name || a.title) + '</b>' + (du.txt ? '<span class="pa-due' + du.cls + '">' + du.txt + '</span>' : '') + '<span class="in-m">' + esc(meta) + '</span></div></div>' +
      (going && n ? '<div class="in-bar">' + (a.insp.items || []).map(function (x, i) { return '<span class="' + (i < d ? 'on' : '') + '"></span>'; }).join('') + '</div>' : '') +
      '<div class="pa-d"><div><div class="pa-di"><ol class="in-pre">' + items + '</ol></div></div></div>' +
      '<button type="button" class="in-go" data-inspgo="' + esc(a.id) + '">' + (going ? 'Carry on' : 'Start check') + '</button></div></div>';
  }
  // 2.32.2 (Darath, 3 Dec): the inspection is done in the day's chat, not on a screen of its own. Start check opens
  // today with the check's cyan bar pinned at the top (a tap on it shows the drawing full screen, the size being
  // asked ringed; End sends it). BTC asks each size or item as a bubble; you answer in the normal box with the usual
  // camera, and your answer stays as your own bubble with its photos. The screen only adds to the thread: the box,
  // the keyboard and the page never jump. Read the words robustly: any yes-word ticks, any no-word marks it not done
  // with your words as the reason, a size in mm, m or cm is a size, "C 1200" answers C, and anything else is a note.
  async function openInsp(id) {
    var a = packList().filter(function (x) { return x.id === id; })[0]; if (!a || !a.insp) return;
    var st = await inspState(a); if (!st.at) { st.at = new Date().toISOString(); inspSave(a); }
    S.inspId = id; S.inspCur = firstOpen(st, a); S.openAct = null; S.day = today(); S.view = 'day'; S.edit = null; S.findOpen = false; S.find = ''; S.dfl = 'all';
    render(); slide('fwd'); setTimeout(function () { var b = $('box'); if (b) try { b.focus({ preventScroll: true }); } catch (e) { /* the keyboard comes with a tap */ } }, 260);
  }
  function answered(a, y) { return !!y && (a.insp.kind === 'dims' ? !!String(y.v || '').trim() || !!y.na : !!y.done || !!y.na); }
  function firstOpen(st, a) { var its = a.insp.items || []; for (var i = 0; i < its.length; i++) if (!answered(a, st.items[i])) return i; return -1; }
  function firstOpenAfter(st, a, i) { var its = a.insp.items || []; for (var j = 1; j <= its.length; j++) { var k = (i + j) % its.length; if (k !== i && !answered(a, st.items[k])) return k; } return -1; }
  function inspAct() { return S.inspId ? packList().filter(function (x) { return x.id === S.inspId; })[0] : null; }
  function inspLive() { var a = inspAct(); return a && S.view === 'day' && S.day === today() && !S.edit ? a : null; }
  // the words: yes, no, a size, a letter
  var AFFIRM = /^(y|ya|yah|yes|yeah|yep|yup|yus|ye|ok|okay|okey|k|kk|o\.?k\.?|done|did|good|all good|good to go|g2g|fine|sweet|sweet as|choice|tick|ticked|checked|check|correct|confirmed|confirm|pass|passed|complete|completed|affirm|affirmative|sure|right|ready|installed|fitted|in place|on|tight|✓|✔|✅|👍|\+)$/;
  var NEGATE = /^(n|no|nope|nah|na|n\/a|n\.a\.?|not applicable|not possible|not poss|impossible|cant|can't|cannot|can not|couldnt|couldn't|unable|incomplete|not complete|not completed|not done|not finished|undone|missing|not there|not fitted|not installed|fail|failed|x|✗|✘|❌|skip|skipped|no access|not accessible|blocked|not ready|not yet|later|tbc|tba|pending|outstanding|unknown|\?)(\b|\s|$|[.,:;!-])/;
  function plain(t) { return String(t || '').toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' ').replace(/[.!,;:]+$/, '').trim(); }
  function sizeOf(t) {   // 958 · 958mm · 958 mm · 0.958 m · 95.8 cm · 1,200 → mm as a string, else ''
    var m = /^(-?\d{1,3}(?:[ ,]\d{3})+|-?\d+(?:[.,]\d+)?)\s*(mm|millimet(?:er|re)s?|cm|centimet(?:er|re)s?|m|met(?:er|re)s?)?$/i.exec(String(t || '').trim()); if (!m) return '';
    var raw = m[1].replace(/[ ]/g, ''), n = /^-?\d{1,3}(,\d{3})+$/.test(raw) ? +raw.replace(/,/g, '') : +raw.replace(',', '.'); if (!isFinite(n)) return '';
    var u = (m[2] || 'mm').toLowerCase(); if (/^c/.test(u)) n *= 10; else if (/^m(et|$)/.test(u) && u !== 'mm' && !/^mill/.test(u)) n *= 1000;
    return String(Math.round(n * 10) / 10);
  }
  function readReply(a, raw) {   // → { i, kind: 'size'|'yes'|'no'|'note', v, why }
    var t = String(raw || '').trim(), dims = a.insp.kind === 'dims', its = a.insp.items || [], i = null, m;
    if (dims && (m = /^([A-Za-z])\s*[:=\-.]?\s+(.+)$|^([A-Za-z])\s*[:=]\s*(.+)$|^([A-Za-z])(\d.*)$/.exec(t))) {   // "C 1200", "C: n/a", "C1200"
      var L = (m[1] || m[3] || m[5]).toUpperCase(), rest = m[2] || m[4] || m[6], k = its.map(function (x) { return String(x.k).toUpperCase(); }).indexOf(L);
      if (k >= 0 && (sizeOf(rest) || NEGATE.test(plain(rest)))) { i = k; t = rest; }
    }
    if (!dims && (m = /^#?(\d{1,2})[\s.:)-]+(.+)$/.exec(t)) && +m[1] >= 1 && +m[1] <= its.length && (AFFIRM.test(plain(m[2])) || NEGATE.test(plain(m[2])))) { i = +m[1] - 1; t = m[2]; }   // "3 ok" on a checklist
    var p = plain(t);
    if (dims) { var v = sizeOf(t); if (v) return { i: i, kind: 'size', v: v }; }
    else if (AFFIRM.test(p)) return { i: i, kind: 'yes' };
    if (NEGATE.test(p)) return { i: i, kind: 'no', why: t };
    if (!dims && /^(y|ok|done|yes)\b/.test(p) && p.split(' ').length <= 6) return { i: i, kind: 'yes', why: t.replace(/^\S+\s*[-,:;]?\s*/, '') };   // "ok, new gasket fitted": a tick with a note
    return { i: i, kind: 'note' };
  }
  async function inspReply(a, raw, photos) {
    var st = S.inspSt[a.id], its = a.insp.items || [], now = new Date().toISOString(), r = raw ? readReply(a, raw) : null;
    var keep = function (list) { return (list || []).map(function (src) { st.photos.push(src); return st.photos.length - 1; }); };
    if (!r) {   // a photo on its own: on the size or item being asked, else on the check as a note
      var ci = S.inspCur; if (ci != null && ci >= 0 && st.items[ci]) { st.items[ci].ph = (st.items[ci].ph || []).concat(keep(photos)); st.items[ci].phAt = now; } else st.notes.push({ t: '', time: now, ph: keep(photos) });
    } else if (r.kind === 'note' || (r.i == null && (S.inspCur == null || S.inspCur < 0))) st.notes.push({ t: raw, time: now, ph: keep(photos) });
    else {
      var at = r.i != null ? r.i : S.inspCur, y = st.items[at];
      y.ph = (y.ph || []).concat(keep(photos)); y.at = now; y.raw = raw;
      if (r.kind === 'size') { y.v = r.v; y.na = false; y.note = y.note && y.na ? '' : y.note; }
      else if (r.kind === 'yes') { y.done = true; y.na = false; if (r.why) y.note = r.why; }
      else { y.v = ''; y.done = false; y.na = true; y.note = r.why; }
      if (at === S.inspCur || S.inspCur == null || S.inspCur < 0 || answered(a, st.items[S.inspCur])) S.inspCur = firstOpenAfter(st, a, at);   // answered out of order: the one being asked stays asked
    }
    S.inspRe = null; await inspSave(a); buzz(6); inspPaint(true);
  }
  // the bar pinned at the top, the thread at the foot of the chat
  function inspBarHtml(a) {
    var st = S.inspSt[a.id], its = a.insp.items || [], n = its.length, d = inspDone(st, a), dims = a.insp.kind === 'dims';
    return '<div class="ibar" id="ibar"><button type="button" class="ibar-o" data-act="inspview" aria-label="' + (dims ? 'Show the drawing' : 'Show the list') + '">' + (dims && a.insp.pic ? '<span class="ibar-th"><img src="' + esc(a.insp.pic) + '" alt=""></span>' : '<span class="ibar-th list"><i></i><i></i><i></i></span>') +
      '<span class="ibar-t"><span class="ibar-k"><b>' + inspLabel(a) + '</b>' + esc([a.insp.dwg || '', d + ' of ' + n].filter(Boolean).join(' · ')) + '</span><span class="ibar-n">' + esc(a.insp.name || a.title) + '</span>' +
      '<span class="ibar-p">' + its.map(function (x, i) { return '<i class="' + (answered(a, st.items[i]) ? (st.items[i].na ? 'na' : 'on') : i === S.inspCur ? 'cur' : '') + '"></i>'; }).join('') + '</span></span></button>' +
      '<button type="button" class="ibar-end" data-act="inspendask">End</button></div>';
  }
  function askText(a, i) { var x = (a.insp.items || [])[i]; if (!x) return ''; return a.insp.kind === 'dims' ? '<b class="ik">' + esc(x.k) + '</b> · ' + esc(x.drawn ? x.drawn + ' mm on the drawing' : 'measure it') : '<span class="in-n">' + (i + 1) + ' of ' + a.insp.items.length + '</span> ' + esc(x.t || ''); }
  function inspThreadHtml(a) {
    var st = S.inspSt[a.id], its = a.insp.items || [], dims = a.insp.kind === 'dims', ev = [];
    st.items.forEach(function (y, i) { if (i < its.length && (answered(a, y) || (y.ph || []).length)) ev.push({ at: y.at || y.phAt || st.at, i: i }); });
    (st.notes || []).forEach(function (n, k) { ev.push({ at: n.time, n: k }); });
    ev.sort(function (p, q) { return String(p.at).localeCompare(String(q.at)); });
    var ph = function (ks) { return (ks || []).length ? '<span class="ib-ph">' + ks.map(function (k) { return st.photos[k] ? '<button type="button" data-inph="' + k + '" aria-label="See the photo"><img src="' + esc(st.photos[k]) + '" alt=""></button>' : ''; }).join('') + '</span>' : ''; };
    var h = '<div class="ith-start"><span>' + inspLabel(a) + ' started ' + hm(st.at) + '</span></div>';
    ev.forEach(function (e) {
      if (e.n != null) { var n = st.notes[e.n]; h += '<div class="ib me note"><span class="ib-k">Note on this check</span>' + (n.t ? '<span>' + esc(n.t) + '</span>' : '') + ph(n.ph) + '<span class="ib-tm">' + hm(n.time) + '</span></div>'; return; }
      var y = st.items[e.i], ok = answered(a, y);
      h += '<div class="ib bt">' + askText(a, e.i) + '</div>';
      h += '<div class="ib me' + (y.na ? ' na' : '') + '" data-inre="' + e.i + '" role="button" tabindex="0" aria-label="Change this answer">' + (ok ? (y.na ? '<span class="ib-k">Not ' + (dims ? 'measured' : 'done') + '</span><span>' + esc(y.note || 'n/a') + '</span>' : dims ? '<b>' + esc(y.v) + ' mm</b>' + (y.note ? '<span>' + esc(y.note) + '</span>' : '') : '<b>✓ Done</b>' + (y.note ? '<span>' + esc(y.note) + '</span>' : '')) : '<span class="ib-k">Photo for ' + (dims ? esc(its[e.i].k) : 'this item') + '</span>') + ph(y.ph) + '<span class="ib-tm">' + hm(y.at || y.phAt) + '</span></div>';
    });
    if (S.inspCur != null && S.inspCur >= 0) h += '<div class="ib bt ask" id="ib-ask">' + (S.inspRe === S.inspCur ? '<span class="ib-k">Changing it</span>' : '') + askText(a, S.inspCur) + '<span class="ib-h">' + (dims ? 'The size in mm, n/a and why, or a note. The camera puts a photo on it.' : 'y when it’s done, n/a and why if not, or a note. The camera puts a photo on it.') + '</span></div>';
    else h += '<div class="ib bt ask all" id="ib-ask">Everything’s in. Tap <b>End</b> at the top to send it to BTC, or keep adding notes and photos.</div>';
    return '<div class="ithread" id="ithread">' + h + '</div>';
  }
  function inspPh(a) { var dims = a.insp.kind === 'dims', x = (a.insp.items || [])[S.inspCur]; return x ? (dims ? x.k + ' in mm, n/a, or a note…' : 'y, n/a, or a note…') : 'A note or a photo…'; }
  function inspPaint(scroll) {   // only the bar and the thread change: the box keeps its words, its focus and the keyboard
    var a = inspLive(); if (!a) return; var bar = $('ibar'), th = $('ithread'), chat = $('chat'), b = $('box');
    if (bar) bar.outerHTML = inspBarHtml(a); if (th) th.outerHTML = inspThreadHtml(a); if (b) b.placeholder = inspPh(a);
    if (chat && (scroll || S.stick)) chat.scrollTop = chat.scrollHeight;
  }
  function inspView() {   // the drawing full screen, the size being asked ringed (pinch to zoom), or the list with its ticks
    var a = inspLive(); if (!a) return; var st = S.inspSt[a.id], its = a.insp.items || [];
    if (a.insp.kind !== 'dims' || !a.insp.pic) {
      sheet('<div class="grip"></div><h2>' + esc(a.insp.name || a.title) + '</h2><div class="ilist">' + its.map(function (x, i) { var y = st.items[i]; return '<div class="ili' + (i === S.inspCur ? ' cur' : '') + '"><span class="ilk ' + (y.na ? 'na' : y.done ? 'on' : '') + '">' + (y.na ? '–' : y.done ? '✓' : '') + '</span><span><b>' + esc(x.t || '') + '</b>' + (y.note ? '<small>' + esc(y.note) + '</small>' : '') + '</span></div>'; }).join('') + '</div><button type="button" class="btn" data-act="closesheet" style="width:100%;margin-top:12px">Back to the chat</button>'); return;
    }
    var x = its[S.inspCur] || null, img = new Image();
    img.onload = function () {
      var c = document.createElement('canvas'), w = img.naturalWidth || 960, h = img.naturalHeight || 600; c.width = w; c.height = h; var g = c.getContext('2d'); g.drawImage(img, 0, 0, w, h);
      if (x && x.box) { g.strokeStyle = '#34B9D6'; g.lineWidth = Math.max(3, w / 160); g.strokeRect(x.box.x * w, x.box.y * h, x.box.w * w, x.box.h * h); }
      showPhotos([{ src: c.toDataURL('image/jpeg', 0.9), e: { text: (a.insp.dwg ? a.insp.dwg + ' · ' : '') + (x ? x.k + ' · ' + (x.drawn ? x.drawn + ' mm on the drawing' : 'measure it') : a.insp.name) } }], 0);
    };
    img.onerror = function () { showPhotos([{ src: a.insp.pic, e: { text: a.insp.name } }], 0); };
    img.src = a.insp.pic;
  }
  function inspEndAsk() {
    var a = inspLive(); if (!a) return; var st = S.inspSt[a.id], n = (a.insp.items || []).length, d = inspDone(st, a), left = n - d, b = $('box'), pend = (b && b.value.trim()) || S.photos.length;
    sheet('<div class="grip"></div><h2>End the inspection?</h2><p>' + esc(a.insp.name || a.title) + '</p>' +
      (left ? '<p class="in-warn">' + left + (a.insp.kind === 'dims' ? ' not measured' : ' not answered') + '. They go to BTC as not done.</p>' : '<p>Everything’s in. It goes to BTC now and into your Field Notes.</p>') +
      (pend ? '<p class="in-warn">What you’re typing goes with it as a note.</p>' : '') +
      '<button type="button" class="btn primary" data-act="inspend" style="width:100%">End inspection</button><button type="button" class="btn" data-act="closesheet" style="width:100%;margin-top:8px">Keep going</button>');
  }
  async function inspEnd() {
    var a = inspAct(); if (!a) return; var st = S.inspSt[a.id];
    var b = $('box'), tx = b ? b.value.trim() : ''; if (tx || S.photos.length) { st.notes.push({ t: tx, time: new Date().toISOString(), ph: S.photos.map(function (src) { st.photos.push(src); return st.photos.length - 1; }) }); S.photos = []; S.draft = ''; if (b) b.value = ''; }
    var now = new Date().toISOString(), its = a.insp.items || [], dims = a.insp.kind === 'dims';
    var en = { id: uid(), proj: S.proj.project.id, day: today(), time: now, raw: 'Inspection: ' + (a.insp.name || a.title), type: 'insp', text: 'Inspection: ' + (a.insp.name || a.title), who: '', party: '', dir: '', area: '', itp: '', tag: '', location: S.loc ? S.loc.name : '',
      photos: st.photos.slice(), edited: false, shipped: false,
      insp: { card: a.id, file: a.file, kind: a.insp.kind, name: a.insp.name || a.title, dwg: a.insp.dwg || '', from: a.from || '', started: st.at || now, ended: now,
        items: its.map(function (x, i) { var y = st.items[i] || {}; return { k: x.k || '', t: x.t || '', drawn: x.drawn || '', v: dims && !y.na ? y.v || '' : '', note: y.note || '', done: dims ? !y.na && !!String(y.v || '').trim() : !y.na && !!y.done, na: !!y.na, ph: (y.ph || []).slice() }; }),
        notes: st.notes.slice() } };
    if (closedDay(en.day)) en.afterReview = now;   // the day was already closed (4 Dec): it goes in marked added after review, nobody signs again
    S.entries.push(en); await putEntry(en);
    S.inspEnded = S.inspEnded || {}; S.inspEnded[a.id] = now; await kvSet('inspEnded:' + S.proj.project.id, S.inspEnded);
    await kvSet(inspKey(a.id), null); delete S.inspSt[a.id];
    hideSheet(); S.inspId = null; S.inspCur = null; S.view = 'day'; S.day = today(); render(); sync();
    syncSoon(1500); buzz(12); toast('Inspection sent: it’s in your Field Notes, and ' + (a.from ? a.from.split(' ')[0] : 'the sender') + ' is told.');
  }
  function packsSettings() {
    var c = S.packCfg || {};
    sheet('<div class="grip"></div><h2>' + (S.proj && S.proj.demo ? 'Connect to BTC' : 'Your actions') + '</h2><p>Your job, your open actions and chases come from BTC by themselves, locked with the team password. Get the key and the password from whoever set up Phone packs in BTC (once).</p>' +
      '<div class="list"><label class="fld"><span>GitHub key</span><input type="password" id="pk-key" autocomplete="off" placeholder="' + (c.key ? '•••• saved' : 'github_pat_…') + '"></label>' +
      '<label class="fld"><span>Team password</span><input type="text" id="pk-pass" autocomplete="off" autocapitalize="off" value="' + esc(c.pass || '') + '" placeholder="four words"></label></div>' +
      // Cloudflare (2.30): the faster way, on trial beside GitHub
      '<p class="small" style="margin-top:14px"><b>Cloudflare (trial)</b>: the faster way. The Worker address and Cloudflare key from BTC’s Settings › Phone packs. Both sends everything both ways, so GitHub carries on if Cloudflare doesn’t.</p>' +
      '<div class="list"><label class="fld"><span>Worker address</span><input type="text" id="pk-cfurl" autocomplete="off" autocapitalize="off" spellcheck="false" value="' + esc((c.cf && c.cf.url) || '') + '" placeholder="btc-drop….workers.dev"></label>' +
      '<label class="fld"><span>Cloudflare key</span><input type="password" id="pk-cfkey" autocomplete="off" placeholder="' + (c.cf && c.cf.key ? '•••• saved' : 'from BTC') + '"></label>' +
      '<label class="fld"><span>Send through</span><select id="pk-route"><option value="github"' + (dropWay(c).route === 'github' ? ' selected' : '') + '>GitHub only</option><option value="both"' + (dropWay(c).route === 'both' ? ' selected' : '') + '>Both (trial)</option><option value="cf"' + (dropWay(c).route === 'cf' ? ' selected' : '') + '>Cloudflare only</option></select></label></div>' +
      // notifications (2.30): needs the Worker (address and key above), works even with Send through GitHub only
      // 2.30.1: a switch that shows the phone's real state (Darath read "Turn notifications off" as off)
      '<button type="button" class="pushsw' + (S.push && S.push.on ? ' on' : '') + '" role="switch" aria-checked="' + !!(S.push && S.push.on) + '" data-act="' + (S.push && S.push.on ? 'pushoff' : 'pushon') + '"><span class="pushsw-t"><b>Notifications</b><span>' + (S.push && S.push.on ? 'On: a new action for you, a nudge or a P0 buzzes this phone' : 'Off: tap to have this phone buzzed') + '</span></span><span class="pushsw-k" aria-hidden="true"></span></button>' +
      (S.push && S.push.on ? '<button type="button" class="btn" data-act="pushtest" style="min-height:48px;width:100%;margin:8px 0 4px">Send me a test buzz</button>' : '') +
      (S.packErr ? '<p class="small" style="color:var(--flow)">' + esc(S.packErr) + '</p>' : S.pack ? '<p class="small">Last from BTC ' + esc(dayLabel((S.pack.made || '').slice(0, 10))) + ' ' + hm(S.pack.made) + '.</p>' : '') +
      '<button type="button" class="btn primary" data-act="pksave" style="min-height:52px">Save</button>');
  }

  // ---------- ship ----------
  // The ship moment (2.0): a tick that draws itself, and where everything goes.
  function shippedSheet(pick, es) {
    var c = counts(es), ev = es.filter(function (e) { return e.type === 'itp'; }), evp = 0; ev.forEach(function (e) { evp += pics(e).length; });
    var lines = ev.filter(function (e) { return e.itp && e.line; }).map(function (e) { return e.itp + ' ' + e.line; }).filter(function (x, i, a) { return a.indexOf(x) === i; });
    var who = {}; es.forEach(function (e) { if (e.type === 'action') String(e.who || 'you').split(/\s+/).forEach(function (h) { who[S.me && h === S.me.handle ? 'you' : h] = 1; }); });
    var row = function (col, label, sub, n) { return n ? '<div><span class="dotl" style="background:' + col + '"></span><span class="lt"><b>' + label + '</b>' + (sub ? '<span>' + esc(sub) + '</span>' : '') + '</span><span class="rv">' + n + '</span></div>' : ''; };
    sheet('<div class="grip"></div><div class="shipped"><div class="tickc"><svg width="54" height="54" viewBox="0 0 52 52" role="img" aria-label="Sent"><circle class="ring-d" cx="26" cy="26" r="23" fill="none" stroke="#D4FF3A" stroke-width="3"/><path class="tick-d" d="M15 27l7 7 15-16" fill="none" stroke="#D4FF3A" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg></div>' +
      '<h2>' + (S.justClosed ? 'Day closed' : 'Sent') + '</h2><p>' + (S.sentDirect ? '<b>Sent straight to BTC.</b> ' : '') + (S.justClosed ? 'Signed and on the way to BTC' + (S.justClosed.reviewer ? ', where ' + esc(S.justClosed.reviewer) + ' gets it to review and sign' : '') + '.<br>' : '') + (pick.length === 1 ? (pick[0].day === today() ? 'Today' : esc(dayLabel(pick[0].day))) + ' is' : pick.length + ' days are') + ' on the way to BTC.<br>It lands in your Field Notes on the PC, and stays on this phone too.</p></div>' +
      '<div class="list">' + row('var(--note)', 'Notes', '', c.note) + row('var(--itp)', 'ITP evidence', evp ? evp + ' photo' + (evp === 1 ? '' : 's') + (lines.length ? ' → ' + lines.slice(0, 2).join(', ') + (lines.length > 2 ? '…' : '') : ' to sort on the PC') : '', c.itp) +
      row('var(--flow)', 'Clashes', 'to Build’s register', c.flowon) + row('var(--act)', 'Actions', 'cards for ' + Object.keys(who).join(', '), c.action) + '</div>' +
      '<button type="button" class="btn primary" data-act="closesheet" style="min-height:54px">Done</button>');
  }
  function fileName(pick) {
    var days = pick.map(function (d) { return d.day; }).sort(), code = (S.proj.project.code || 'BTC').replace(/[^A-Za-z0-9]+/g, '');
    var n = new Date(), hhmm = String(n.getHours()).padStart(2, '0') + String(n.getMinutes()).padStart(2, '0') + String(n.getSeconds()).padStart(2, '0');   // the time (1.7): each ship its own file; to the second, so two ships in one minute are two files (SYNC-7)
    return code + '_' + (S.me ? S.me.handle : 'X') + '_' + (days[days.length - 1] || today()) + (days.length > 1 ? '_' + days.length + 'days' : '') + '_' + hhmm + '.btcwalk.txt';
  }
  async function doShip(opt) {
    opt = opt || {};
    var CL = S.closeReq || null;
    var pick = daysOf().filter(function (d) { return (d.unshipped || (CL && d.day === CL.date)) && S.shipPick && S.shipPick[d.day]; });
    if (!pick.length) return;
    var es = [], pickDays = {}; pick.forEach(function (d) { es = es.concat(d.entries); pickDays[d.day] = true; });
    var gone = (S.gone || []).filter(function (g) { return pickDays[g.day]; });
    var body = { format: FORMAT, v: 1, project: { id: S.proj.project.id, code: S.proj.project.code, name: S.proj.project.name }, shippedBy: { name: S.me ? S.me.name : '', handle: S.me ? S.me.handle : '' }, shippedAt: new Date().toISOString(), app: 'BTC Walk ' + VERSION,
      walks: [], entries: es.map(function (e) { return { id: e.id, day: e.day, time: e.time, type: e.type, raw: e.raw, text: e.text, action: e.action, who: e.who, party: e.party || '', dir: e.dir || '', area: e.area, itp: e.itp, line: e.line || '', tag: e.tag, location: e.location, priority: e.priority, due: e.due, photos: sentPics(e) ? [] : pics(e), photo: sentPics(e) ? '' : pics(e)[0] || '', picsSent: sentPics(e) ? pics(e).length : undefined, edited: e.edited, wx: e.wx, crew: e.crew, lost: e.lost, was: e.was, wasType: e.wasType, amendedAt: e.amendedAt, cx: e.cx || undefined, insp: e.insp || undefined, afterReview: e.afterReview || undefined }; }), removed: gone.map(function (g) { return { id: g.id, day: g.day }; }), closures: [] };
    var wx = {}; for (var wi = 0; wi < pick.length; wi++) { var fc = await wxForecast(pick[wi].day), st0 = await wxStart(pick[wi].day); if (fc || st0) wx[pick[wi].day] = Object.assign({}, fc || { day: pick[wi].day, source: 'MET Norway', hours: {} }, st0 ? { start: st0 } : {}); }
    if (Object.keys(wx).length) body.weather = wx;
    if (CL) body.close = { date: CL.date, at: CL.at, sig: CL.sig, title: CL.title, reviewer: CL.reviewer };   // Close the day (2.9): signed here
    var dn = (S.packDone || []).filter(function (d) { return !d.sent; }); if (dn.some(function (d) { return !d.to; })) body.actionsDone = dn.filter(function (d) { return !d.to; }).map(function (d) { return { id: d.id, file: d.file, at: d.at, p0: d.p0 }; });   // ticked on site (2.8)
    if (dn.some(function (d) { return d.to; })) body.actionsPassed = dn.filter(function (d) { return d.to; }).map(function (d) { return { id: d.id, file: d.file, at: d.at, to: d.to }; });   // swiped left, passed on (2.11)
    var chs = (S.packChased || []).filter(function (c) { return !c.sent; }); if (chs.length) body.actionsChased = chs.map(function (c) { return { id: c.id, file: c.file, at: c.at }; });   // chased (2.33)
    var np2 = (S.newParties || []).filter(function (x) { return !(S.proj.parties || []).some(function (y) { return key(y.name) === key(x.name); }); });
    if (np2.length) body.parties = np2.map(function (x) { return { name: x.name, role: x.role || '', contact: x.contact || '' }; });   // new to BTC (2.4)   // the forecast BTC needs to draw the job's weather (2.1); logged weather goes as lines
    var name = fileName(pick);
    // 2.17: btc-drop is the only way in: no email, share sheet or Downloads. No key: set it up. No signal or GitHub says
    // no: the day waits (kv 'shipLater') and goes by itself when the phone is back online or the app opens.
    var shared = false;
    if (S.proj.demo) shared = 'demo';
    else {
      try { if (await dropSend(body, name)) shared = 'drop'; else { if (!opt.auto) { closeSheet(); toast('Set up sending first: Settings › BTC (the square at the top right).', true); } return; } }
      catch (e0) {
        await kvSet('shipLater:' + S.proj.project.id, { days: Object.keys(pickDays), close: CL || null, at: new Date().toISOString(), why: e0.message }); S.waitSig = Object.keys(pickDays);
        if (!opt.auto) { closeSheet(); toast((navigator.onLine ? 'Couldn’t reach BTC (' + e0.message + ')' : 'No signal') + ': it goes by itself as soon as it can.', true); } return;
      }
    }
    await kvSet('shipLater:' + S.proj.project.id, null); S.waitSig = [];
    var at = new Date().toISOString();
    if (CL) { S.closed = Object.assign({}, S.closed || {}); S.closed[CL.date] = CL.at; await kvSet('closed:' + S.proj.project.id, S.closed); if (CL.reviewer) await kvSet('reviewer:' + S.proj.project.id, CL.reviewer); S.closeReq = null; }
    for (var i = 0; i < es.length; i++) { es[i].shipped = true; es[i].shippedAt = at; await putEntry(es[i]); }
    for (var wd in wx) await kvSet('wxsent:' + S.proj.project.id + ':' + wd, wx[wd].at || at);   // BTC has this day's weather now (2.7)
    if (dn.length) { S.packDone = (S.packDone || []).map(function (d) { return d.sent ? d : Object.assign({}, d, { sent: at }); }); await kvSet('packDone:' + S.proj.project.id, S.packDone); }
    if (chs.length) { S.packChased = (S.packChased || []).map(function (c) { return c.sent ? c : Object.assign({}, c, { sent: at }); }); await kvSet('packChased:' + S.proj.project.id, S.packChased); }
    await wxRecalc();
    if (gone.length) { S.gone = (S.gone || []).filter(function (g) { return !pickDays[g.day]; }); await kvSet('gone:' + S.proj.project.id, S.gone); }
    S.shipPick = null;
    if (opt.quiet || opt.auto) { if (S.view === 'days') renderDays(); toast(opt.auto ? 'Change sent to BTC: your reviewer signs it again.' : 'Sent to BTC: ' + (pick.length === 1 ? (pick[0].day === today() ? 'today' : dayLabel(pick[0].day)) : pick.length + ' days') + '. Close the day when you’re done.'); return; }
    buzz([12, 60, 12]); S.view = 'days'; render();
    S.sentDirect = shared === 'drop'; shippedSheet(pick, es); S.justClosed = null;
  }


  // ---------- close the day (2.9): see the page, sign it, pick a reviewer, send ----------
  // The signature stays on this phone (kv 'sig'); a copy goes with the day it signs. Draw it with a finger, or take a
  // photo of it on paper: the paper turns clear and it's cropped to the ink (the same as BTC's team signatures).
  function myPerson() { return (S.proj.people || []).filter(function (p) { return S.me && p.handle === S.me.handle; })[0] || {}; }
  async function closeDaySheet(day) {
    day = day || today();
    var last = (await kvGet('reviewer:' + S.proj.project.id)) || '', ps = (S.proj.people || []).filter(function (p) { return p.team !== false && !(S.me && p.handle === S.me.handle); });
    var es = S.entries.filter(function (e) { return e.day === day && e.type !== 'weather'; }), c = counts(es), role = myPerson().role || '';
    sheet('<div class="grip"></div><h2>Close Day</h2><p>' + esc(dayLabel(day)) + ' · ' + es.length + ' line' + (es.length === 1 ? '' : 's') + (c.photo ? ' · ' + c.photo + ' photo' + (c.photo === 1 ? '' : 's') : '') + '</p>' +
      '<div class="list"><button type="button" data-act="closeprev" data-v="' + day + '"><span class="lt"><b>See the page</b><span>The day as it prints, weather on top</span></span></button></div>' +
      '<div class="sigrow">' + (S.sig ? '<img src="' + S.sig + '" alt="Your signature">' : '<span class="nosig">No signature yet</span>') + '<span class="lt"><b>' + esc(S.me ? S.me.name : '') + '</b><span>' + esc(role || 'Prepared by') + '</span></span><button type="button" class="btn" data-act="sigset" style="min-height:40px">' + (S.sig ? 'Change' : 'Add') + '</button></div>' +
      '<label class="fld"><span>Reviewer</span><select id="cl-rev"><option value="">Nobody, just sign</option>' + ps.map(function (p) { return '<option value="' + esc(p.handle) + '"' + (p.handle === last ? ' selected' : '') + '>' + esc(p.name + (p.role ? ' · ' + p.role : '')) + '</option>'; }).join('') + '</select></label>' +
      '<button type="button" class="btn primary" data-act="doclose" data-v="' + day + '" style="min-height:56px;font-size:17px"' + (S.sig ? '' : ' disabled') + '>Sign and Close Day</button>');
  }
  async function doClose(day) {
    if (!S.sig) { sigSheet(); return; }
    var sel = $('cl-rev'), rv = sel ? sel.value : '', rp = (S.proj.people || []).filter(function (p) { return p.handle === rv; })[0];
    S.closeReq = { date: day, at: new Date().toISOString(), sig: S.sig, title: myPerson().role || '', reviewer: rv };
    S.justClosed = { reviewer: rp ? rp.name : '' };
    S.shipPick = {}; daysOf().forEach(function (d) { if (d.unshipped || d.day === day) S.shipPick[d.day] = true; });
    await doShip();
    if (S.closeReq) { S.closeReq = null; S.justClosed = null; }   // not sent: nothing changes
  }
  function sigSheet() {
    sheet('<div class="grip"></div><h2>Your signature</h2><p>Kept on this phone. It goes on a day only when you close it.</p>' +
      (S.sig ? '<div class="sigrow"><img src="' + S.sig + '" alt="Your signature"><span class="lt"><b>Your signature now</b></span></div>' : '') +
      '<canvas id="sig-pad" width="900" height="300" class="sigpad" aria-label="Draw your signature here"></canvas>' +
      '<div class="row2"><button type="button" class="btn" data-act="sigclear">Clear</button><button type="button" class="btn" data-act="sigphoto">Photo of it on paper</button></div>' +
      '<input type="file" accept="image/*" capture="environment" id="sig-in" hidden>' +
      '<button type="button" class="btn primary" data-act="sigsave" style="min-height:54px">Use what I drew</button>');
    var cv = $('sig-pad'), x = cv.getContext('2d'), down = false, last = null; S.sigInked = false;
    x.lineWidth = 6; x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = '#142050';
    var at = function (e) { var b = cv.getBoundingClientRect(); return [(e.clientX - b.left) * cv.width / b.width, (e.clientY - b.top) * cv.height / b.height]; };
    cv.onpointerdown = function (e) { down = true; last = at(e); cv.setPointerCapture(e.pointerId); e.preventDefault(); };
    cv.onpointermove = function (e) { if (!down) return; var q = at(e); x.beginPath(); x.moveTo(last[0], last[1]); x.lineTo(q[0], q[1]); x.stroke(); last = q; S.sigInked = true; };
    cv.onpointerup = cv.onpointercancel = function () { down = false; };
    $('sig-in').onchange = async function () { var f = this.files && this.files[0]; if (!f) return; try { S.sig = await inkFromFile(f); await kvSet('sig', S.sig); toast('Signature saved.'); sigSheet(); } catch (e) { toast(e.message, true); } };
  }
  // keep in step with BTC's topbar.js inkOnly (2.37)
  function inkOnly(c) {
    var x = c.getContext('2d'), im = x.getImageData(0, 0, c.width, c.height), d = im.data, minX = c.width, minY = c.height, maxX = -1, maxY = -1;
    for (var i = 0; i < d.length; i += 4) {
      var l = 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2], k = (i / 4);
      if (d[i + 3] < 10 || l > 165) { d[i + 3] = 0; continue; }
      d[i + 3] = Math.min(255, Math.round((165 - l) * 2.2)); d[i] = 20; d[i + 1] = 32; d[i + 2] = 80;
      var px = k % c.width, py = (k - px) / c.width; if (px < minX) minX = px; if (px > maxX) maxX = px; if (py < minY) minY = py; if (py > maxY) maxY = py;
    }
    x.putImageData(im, 0, 0);
    if (maxX < 0) throw new Error('No signature found: sign on white paper with a dark pen, and fill the photo with it.');
    var pd = 6, w = Math.min(c.width, maxX - minX + 1 + 2 * pd), h = Math.min(c.height, maxY - minY + 1 + 2 * pd), o = document.createElement('canvas'), k2 = Math.min(1, 600 / w, 200 / h);
    o.width = Math.max(1, Math.round(w * k2)); o.height = Math.max(1, Math.round(h * k2));
    o.getContext('2d').drawImage(c, Math.max(0, minX - pd), Math.max(0, minY - pd), w, h, 0, 0, o.width, o.height);
    return o.toDataURL('image/png');
  }
  function inkFromFile(file) {
    return new Promise(function (res, rej) {
      var img = new Image(), u = URL.createObjectURL(file);
      img.onerror = function () { rej(new Error('That isn’t a picture.')); };
      img.onload = function () { var k = Math.min(1, 1600 / img.width, 1000 / img.height), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u); try { res(inkOnly(c)); } catch (e) { rej(e); } };
      img.src = u;
    });
  }

  // ---------- project, you, settings ----------
  async function loadProjectFile(file) {
    var p;
    try { p = JSON.parse(await file.text()); } catch (e) { toast('That isn’t a BTC project file.', true); return; }
    if (!p || p.format !== PFORMAT || !p.project || !p.project.id) { toast('That isn’t a BTC project file (make it in Build: ⋮ › Phone project file…).', true); return; }
    await takeProject(p);
  }
  // The job from btc-drop (2.14): Build sends it locked with the team password to projects/<job hash>.btcpack, so a phone
  // with the key and password loads its job by itself, and keeps it up to date, with no file to pick.
  async function takeProject(p, quiet, from) {
    if (quiet && S.proj && !S.proj.demo && S.proj.project.id === p.project.id) {   // the same job, newer: people, areas, ITPs and clashes update; your days stay
      p.loadedAt = new Date().toISOString(); await kvSet('project', p); S.proj = p; if (S.view === 'days') renderDays(); return;
    }
    p.loadedAt = new Date().toISOString();
    await kvSet('project', p); S.proj = p;
    S.entries = await allEntries(p.project.id); S.newParties = (await kvGet('parties:' + p.project.id)) || []; S.gone = (await kvGet('gone:' + p.project.id)) || [];
    var me = await kvGet('me:' + p.project.id); S.me = me || null; S.loc = null; await kvSet('loc', null);
    S.closed = (await kvGet('closed:' + p.project.id)) || {}; S.lastLine = (await kvGet('lastLine:' + p.project.id)) || null;   // each job its own closed days (SYNC-6)
    await loadCx();
    closeSheet(); S.view = 'days'; render();
    toast(from ? 'Moved to ' + p.project.name + ', the job BTC sends now. ' + from + '’s days stay on this phone (Settings › Job).' : 'Loaded ' + p.project.name + (p.made ? ' (from ' + dayLabel(p.made.slice(0, 10)) + ')' : '') + '.');
    if (!S.me) pickMe(); else packsLoad(true);
  }
  // Which job the phone is on (2.29, Darath 2 Dec): the phone follows BTC. A job BTC sends that this phone hasn't seen
  // before is a new job (a new project in BTC), so the phone moves to it by itself and says so; the old job's days stay on
  // the phone. Otherwise it stays on the job picked by hand in Settings › Job, else the newest BTC sends. It looks each time
  // the app opens or comes back (a minute apart at most), and Check now looks straight away.
  async function projSync(manual) {
    var cfg = S.packCfg || (await kvGet('packs')) || {}; if (!dropReady(cfg) || !navigator.onLine) { if (manual) toast(!navigator.onLine ? 'No signal: try again when you have some.' : 'Connect to BTC first (Settings › BTC).', true); return; }
    if (!manual && Date.now() - (S.projAt || 0) < 300000) return;   // on its own every 5 minutes (2.30: the 30-second look runs through here)
    S.projAt = Date.now();
    var H = { Authorization: 'Bearer ' + cfg.key, 'X-GitHub-Api-Version': '2022-11-28' }, base = 'https://api.github.com/repos/' + PACK_REPO + '/contents/';
    try {
      // 2.34: GitHub and Cloudflare both, the newest copy of each file wins (the work laptop can't always reach Cloudflare, so
      // a copy there can be old); each team's own part (.btcteam) and the job file (.btcpack); unlocked once per version.
      var way = dropWay(cfg), files = [], reached = false, want = /\.(btcpack|btcteam)$/;
      S.dropMemo = S.dropMemo || {};
      var take = async function (path, stamp, getText) {
        var k = path + '|' + stamp;
        if (!(k in S.dropMemo)) { var t = await getText(); if (t == null) return; S.dropMemo[k] = await packUnlock(t, cfg.pass).catch(function () { return 0; }); }
        if (S.dropMemo[k]) files.push(S.dropMemo[k]);
      };
      if (way.cf) {
        try { var cd = cfDrop(cfg), cl = (await cd.list('projects')).filter(function (f) { return want.test(f.name); }); reached = true;
          for (var c = 0; c < cl.length; c++) { try { await take(cl[c].path, (cl[c].at || '') + ':' + (cl[c].size || ''), function () { return cd.get(cl[c].path); }); } catch (e) { /* not ours, or an old password */ } }
        } catch (e) { if (!way.gh) throw e; }
      }
      if (way.gh) {
        var r = await fetch(base + 'projects', { headers: Object.assign({ Accept: 'application/vnd.github+json' }, H), cache: 'no-store' });
        if (r.status === 404 && !reached) { if (manual) toast('No job from BTC yet: opening the job in BTC’s Build sends it.', true); return; }
        if (!r.ok && r.status !== 404 && !reached) { if (manual) toast(r.status === 401 ? 'GitHub turned the key down: check it in Settings › BTC.' : 'GitHub answered ' + r.status + ': try again shortly.', true); return; }
        var list = r.ok ? (await r.json()).filter(function (f) { return f.type === 'file' && want.test(f.name); }) : [];
        for (var i = 0; i < list.length; i++) {
          try { await take(list[i].path, list[i].sha, async function () { var rr = await fetch(base + list[i].path, { headers: Object.assign({ Accept: 'application/vnd.github.raw' }, H), cache: 'no-store' }); return rr.ok ? rr.text() : null; }); } catch (e) { /* not ours, or an old password */ }
        }
      }
      // 2.36 (BTC 3.11, Darath 7 Dec): one job is one job. Before BTC 3.11 each PC sent the job under its own id, so the same
      // job came here once per PC; those old copies fold into the job's one copy, and a job forgotten here stays hidden.
      var jobs = jobsShown(foldOldCopies(jobsFromDrop(files)), (await kvGet('jobsForgot')) || {});
      jobs.sort(function (a, b) { return String(b.made || '').localeCompare(String(a.made || '')); });
      S.jobsAll = jobs; S.jobsAt = Date.now();
      if (!jobs.length) { if (manual) toast('No job from BTC opens with this team password.', true); return; }
      var ids = function (j) { return [j.project.id].concat(j.aliases || []); };
      var known = (await kvGet('jobsKnown')) || [], fresh = jobs.filter(function (j) { return !ids(j).some(function (id) { return known.indexOf(id) >= 0; }); });
      var allIds = []; jobs.forEach(function (j) { allIds = allIds.concat(ids(j)); });
      await kvSet('jobsKnown', allIds.concat(known.filter(function (id) { return allIds.indexOf(id) < 0; })));
      var pin = await kvGet('jobPin'), byId = function (id) { return jobs.filter(function (j) { return ids(j).indexOf(id) >= 0; })[0]; };
      var cur = S.proj && !S.proj.demo ? S.proj : null;
      // SYNC-1: a new job only takes the phone over when the person on this phone is one of its people (or the phone has no
      // job yet); any other job is only listed under Settings › Job. Otherwise the phone stays on the job it is on.
      var meOf = function (j) { if (!S.me) return null; var nm = String(S.me.name || '').trim().toLowerCase(); return (j.people || []).filter(function (x) { return nm ? String(x.name || '').trim().toLowerCase() === nm : x.handle === S.me.handle; })[0] || null; };
      var mineFresh = fresh.filter(function (j) { return !cur || !!meOf(j); });
      var want = mineFresh.length ? mineFresh[0] : (pin && byId(pin)) || (cur && byId(cur.project.id)) || jobs.filter(function (j) { return !!meOf(j); })[0] || jobs[0];
      if (mineFresh.length) await kvSet('jobPin', null);
      if (cur && want !== byId(cur.project.id) && S.me && !(await kvGet('me:' + want.project.id))) { var mw = meOf(want); if (mw) await kvSet('me:' + want.project.id, { name: mw.name, handle: mw.handle }); }   // the same person there: no Who are you?
      // the job this phone is on was an old copy: its lines, you and what's waiting to go carry over to the one copy
      if (cur && !mineFresh.length && byId(cur.project.id) && byId(cur.project.id).project.id !== cur.project.id && (!pin || byId(pin) === byId(cur.project.id))) want = byId(cur.project.id);
      if (want.aliases && want.aliases.length) { var moved = await carryOver(want); if (cur && want.aliases.indexOf(cur.project.id) >= 0) { if (pin) await kvSet('jobPin', want.project.id); await takeProject(want, false); toast(want.project.name + ' is one job again: ' + (moved ? moved + ' line' + (moved === 1 ? '' : 's') + ' carried over, ' : '') + 'nothing lost.'); return; } }
      if (cur && cur.project.id === want.project.id) { if ((want.made || '') > (cur.made || '')) await takeProject(want, true); else if (manual) toast('Up to date: ' + want.project.name + ', from BTC ' + whenLabel(want.made) + '.'); return; }
      if (cur && !mineFresh.length && !manual && !byId(cur.project.id)) { /* a job loaded by hand that BTC doesn't send, and nothing new: leave it */ }
      await takeProject(want, false, cur ? cur.project.name : '');
    } catch (e) { if (manual) toast('Couldn’t reach BTC: try again when you have signal.', true); }
  }
  // The job from what btc-drop holds (2.34, Darath 6 Dec): the newest job file for each job, with each team's ITPs from that
  // team's own part, sent by its own Build; a team with no part yet keeps what the job file has for it. Teams in the job's
  // order and an area name two teams share as "Aeration · Structures", the same as Build, so filing finds its way back.
  function jobsFromDrop(files) {
    var newest = function (a, b) { return !a || String(b.made || '') > String(a.made || '') ? b : a; }, jobs = {}, parts = {};
    files.forEach(function (f) {
      if (!f || !f.project || !f.project.id) return;
      if (f.format === PFORMAT) jobs[f.project.id] = newest(jobs[f.project.id], f);
      else if (f.format === 'btcteam' && f.team && f.team.id) { var k = f.project.id + '|' + f.team.id; parts[k] = newest(parts[k], f); }
    });
    return Object.keys(jobs).map(function (id) { return jobWithParts(jobs[id], Object.keys(parts).filter(function (k) { return parts[k].project.id === id; }).map(function (k) { return parts[k]; })); });
  }
  function jobWithParts(j, parts) {
    if (!parts.length) return j;
    var lc = function (v) { return String(v || '').toLowerCase().replace(/[^a-z0-9]+/g, ''); };
    var byTeam = {}; parts.forEach(function (p) { byTeam[p.team.id] = p; });
    var multi = j.teams && j.teams.length > 1, order = multi ? j.teams.map(function (t) { return { id: t.id, name: t.name }; }) : [{ id: 'job', name: '' }];
    parts.forEach(function (p) { if (!order.some(function (t) { return t.id === p.team.id; })) order.push({ id: p.team.id, name: p.team.name || '' }); });
    var bare = function (a) { var n = String(a.name || ''), sfx = a.team ? ' · ' + a.team : ''; return sfx && n.slice(-sfx.length) === sfx ? n.slice(0, -sfx.length) : n; };
    var areas = [], flowons = [], used = {}, made = j.made || '';
    order.forEach(function (t) {
      var p = byTeam[t.id], ownJob = !multi || order.length === 1;
      var src = p ? (p.areas || []) : (j.areas || []).filter(function (a) { return ownJob ? !a.team || a.team === t.name : a.team === t.name; }).map(function (a) { return { name: bare(a), itps: a.itps }; });
      var fl = p ? (p.flowons || []) : (j.flowons || []).filter(function (f) { return ownJob ? !f.team || f.team === t.name : f.team === t.name; });
      if (p && String(p.made || '') > made) made = p.made;
      src.forEach(function (a) {
        var name = a.name; if (used[lc(name)] && t.name) name = a.name + ' · ' + t.name;
        used[lc(name)] = 1; areas.push(multi ? { name: name, team: t.name, itps: a.itps || [] } : { name: name, itps: a.itps || [] });
      });
      fl.forEach(function (f) { flowons.push(multi ? Object.assign({}, f, { team: t.name }) : f); });
    });
    return Object.assign({}, j, { areas: areas, flowons: flowons, made: made, parts: parts.length });
  }
  // BTC 3.11 sends a job under the job's own id (project.shared, and was: the sending PC's old id). An older copy (no
  // shared) of the same job, by its id in was or by the same name, is folded in: left out of the list, its id kept in
  // aliases so the phone knows where its lines belong. A copy with no newer one to fold into stays as it is.
  function foldOldCopies(jobs) {
    var lc = function (v) { return String(v || '').trim().toLowerCase(); };
    var one = jobs.filter(function (j) { return j.project.shared; }).map(function (j) { return Object.assign({}, j, { aliases: [] }); });
    var out = one.slice();
    jobs.filter(function (j) { return !j.project.shared; }).forEach(function (j) {
      var to = one.filter(function (o) { return (o.project.was || []).indexOf(j.project.id) >= 0; })[0] || one.filter(function (o) { return lc(o.project.name) === lc(j.project.name); })[0];
      if (to) { if (to.aliases.indexOf(j.project.id) < 0) to.aliases.push(j.project.id); } else out.push(j);
    });
    one.forEach(function (o) { (o.project.was || []).forEach(function (id) { if (o.aliases.indexOf(id) < 0) o.aliases.push(id); }); });
    return out;
  }
  // Forget a job (2.36, Darath 7 Dec): Settings › Job › Edit. It stays off the list until BTC sends it again (a job deleted
  // in BTC never is); its lines stay on the phone. forgot: { <job id>: <when> }
  function jobsShown(jobs, forgot) { return jobs.filter(function (j) { var at = forgot[j.project.id]; return !at || String(j.made || '') > at; }); }
  // An old copy's lines, you, your actions' ticks and anything waiting to go move to the job's one copy, once per old id;
  // what an old copy's btc-drop inbox still holds (sent while BTC read another PC's inbox) moves to the job's inbox.
  async function carryOver(job) {
    var moved = 0, to = job.project.id, done = (await kvGet('carried')) || {};
    for (var i = 0; i < job.aliases.length; i++) {
      var from = job.aliases[i]; if (done[from]) continue;
      var es = await allEntries(from);
      for (var k = 0; k < es.length; k++) { es[k].proj = to; await putEntry(es[k]); moved++; }
      var keys = await tx('kv', 'readonly', function (st) { return st.getAllKeys(); });
      for (var n = 0; n < keys.length; n++) {
        var key = String(keys[n]), cut = key.length - from.length - 1;
        if (cut <= 0 || key.slice(cut) !== ':' + from) continue;
        var nk = key.slice(0, cut + 1) + to, a = await kvGet(key), b = await kvGet(nk);
        await kvSet(nk, mergeKept(b, a));
      }
      if (await inboxMove(from, to)) done[from] = new Date().toISOString();
      await kvSet('carried', done);
    }
    return moved;
  }
  // what the job's copy has wins; lists are put together (each thing once)
  function mergeKept(have, old) {
    if (have == null) return old;
    if (Array.isArray(have) && Array.isArray(old)) { var seen = {}, out = []; have.concat(old).forEach(function (x) { var k = x && x.id ? 'i' + x.id : 'j' + JSON.stringify(x); if (!seen[k]) { seen[k] = 1; out.push(x); } }); return out; }
    return have;
  }
  async function inboxMove(from, to) {
    var cfg = S.packCfg || (await kvGet('packs')) || {}; if (!dropReady(cfg) || !navigator.onLine) return false;
    var way = dropWay(cfg), a = (await sha256hex('btc-job:' + from)).slice(0, 16), b = (await sha256hex('btc-job:' + to)).slice(0, 16), ok = true;
    if (way.cf) {
      try { var cd = cfDrop(cfg), cl = (await cd.list('inbox/' + a)).filter(function (f) { return /\.lock$/.test(f.name); });
        for (var c = 0; c < cl.length; c++) { var t = await cd.get(cl[c].path); if (t != null) await cd.put('inbox/' + b + '/' + cl[c].name, t); await cd.del(cl[c].path); }
      } catch (e) { ok = false; }
    }
    if (way.gh) {
      var H = { Authorization: 'Bearer ' + cfg.key, 'X-GitHub-Api-Version': '2022-11-28' }, base = 'https://api.github.com/repos/' + PACK_REPO + '/contents/';
      try {
        var r = await fetch(base + 'inbox/' + a, { headers: Object.assign({ Accept: 'application/vnd.github+json' }, H), cache: 'no-store' });
        if (r.ok) {
          var list = (await r.json()).filter(function (f) { return f.type === 'file' && /\.lock$/.test(f.name); });
          for (var i = 0; i < list.length; i++) {
            var raw = await fetch(base + list[i].path, { headers: Object.assign({ Accept: 'application/vnd.github.raw' }, H), cache: 'no-store' }); if (!raw.ok) { ok = false; continue; }
            var txt = await raw.text(), dst = base + 'inbox/' + b + '/' + encodeURIComponent(list[i].name), got = await fetch(dst, { headers: Object.assign({ Accept: 'application/vnd.github+json' }, H), cache: 'no-store' });
            if (!got.ok) { var put = await fetch(dst, { method: 'PUT', cache: 'no-store', headers: Object.assign({ Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' }, H), body: JSON.stringify({ message: 'moved to the job (2.36)', content: b64(new TextEncoder().encode(txt)) }) }); if (!put.ok) { ok = false; continue; } }
            await fetch(base + list[i].path, { method: 'DELETE', cache: 'no-store', headers: Object.assign({ Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' }, H), body: JSON.stringify({ message: 'moved to the job (2.36)', sha: list[i].sha }) });
          }
        } else if (r.status !== 404) ok = false;
      } catch (e) { ok = false; }
    }
    return ok;
  }
  var whenLabel = function (iso) { if (!iso) return '?'; var d = iso.slice(0, 10); return (d === today() ? 'today' : dayLabel(d)) + ', ' + hm(iso); };
  // the job's teams (2.15, from the project file): @all-m&e, @all-structures
  function teamByWord(w) { var k = String(w || '').toLowerCase().replace(/[^a-z0-9]+/g, ''); return (S.proj && S.proj.teams || []).filter(function (t) { return t.id === k || String(t.name).toLowerCase().replace(/[^a-z0-9]+/g, '') === k; })[0] || null; }
  function pickMe() {
    var ps = (S.proj.people || []).filter(function (p) { return p.team !== false; });
    sheet('<div class="grip"></div><h2>Who are you?</h2><p>Your days go into your Field Notes in BTC. Pick yourself once on this phone.</p><div class="list">' +
      ps.map(function (p) { return '<button type="button" data-me="' + esc(p.handle) + '"><span class="lt"><b>' + esc(p.name) + '</b><span class="mono">@' + esc(p.handle) + '</span></span>' + (S.me && S.me.handle === p.handle ? '<span class="tag live">YOU</span>' : '') + '</button>'; }).join('') + '</div>');
  }
  // Settings (2.29, Darath 2 Dec): you first, then the job from BTC, on site, BTC, help. No more files to load or ship:
  // the job comes from BTC by itself, actions go straight away and Close Day sends the rest.
  var SQ = ['#B58CF0', '#4FA3E0', '#5FC48F', '#E8A33D', '#E58C8C', '#6CC5C9', '#C9A86C', '#F28FB8', '#8FB3F2', '#D6E07A'];
  function meColour(h) { h = String(h || ''); var n = 0; for (var i = 0; i < h.length; i++) n = (n * 31 + h.charCodeAt(i)) % 9973; return SQ[n % SQ.length]; }
  function meSquare() {
    var b = $('more'); if (!b) return;
    var h = S.me && S.me.handle ? S.me.handle.slice(0, 3) : '';
    b.textContent = h || '⋮'; b.classList.toggle('mesq', !!h); b.style.background = h ? meColour(h) : ''; b.setAttribute('aria-label', h ? 'You and settings: ' + S.me.name : 'Settings');
  }
  function row(act, title, sub, right) { return '<button type="button" data-act="' + act + '"><span class="lt"><b>' + title + '</b>' + (sub ? '<span>' + sub + '</span>' : '') + '</span>' + (right || '<span class="chev" aria-hidden="true">›</span>') + '</button>'; }
  var swHtml = function (on) { return '<span class="sw' + (on ? ' on' : '') + '" aria-hidden="true"></span>'; };
  function settings() {
    var p = S.proj, n = S.entries.length, cfg = S.packCfg || {}, on = dropReady(cfg), h = S.me && S.me.handle;
    var areas = (p.areas || []).length, itps = (p.areas || []).reduce(function (t, a) { return t + (a.itps || []).length; }, 0), more = (S.jobsAll || []).length > 1;
    sheet('<div class="grip"></div>' +
      '<button type="button" class="st-me" data-act="me"><span class="st-sq" style="background:' + (h ? meColour(h) : '#2A3033') + '">' + esc(h ? h.slice(0, 3) : '?') + '</span><span class="lt"><b>' + esc(S.me ? S.me.name : 'Pick who you are') + '</b><span>' + (S.me ? 'Your days go into your Field Notes in BTC' : 'Tap to pick yourself once on this phone') + '</span></span><span class="chev" aria-hidden="true">›</span></button>' +
      '<div class="st-sec">Job</div><div class="list">' +
        (p.demo ? row('pkset', 'Connect to BTC', 'The key and team password: your job and actions come by themselves') + row('jobs', 'Demo job', 'A made-up job to practise on') :
          row('jobs', esc(p.project.name), 'From BTC · updated ' + esc(whenLabel(p.made)) + ' · ' + areas + ' area' + (areas === 1 ? '' : 's') + ', ' + itps + ' ITP' + (itps === 1 ? '' : 's') + ', ' + (p.people || []).length + ((p.people || []).length === 1 ? ' person' : ' people') + (more ? ' · ' + S.jobsAll.length + ' jobs' : ''))) +
      '</div>' +
      '<div class="st-sec">You</div><div class="list">' +
        row('sigset', 'Signature', S.sig ? 'On your sign-offs and Close Day' : 'Not set: draw it, or a photo of it on paper', S.sig ? '<img class="st-sig" src="' + S.sig + '" alt="">' : '') +
      '</div>' +
      '<div class="st-sec">On site</div><div class="list">' +
        (canCx() ? row('cxset', 'Commissioning mode', S.cx ? 'Forces go to Commission, photos to the tag' : 'Forces to Commission, photos to the tag', swHtml(S.cx)) : '') +
        row('wxset', 'Weather', wxOn() ? 'Forecast from MET Norway' + (siteLoc() ? '' : ' · set the site location') : 'Fill in each day’s weather from MET Norway', swHtml(wxOn())) +
      '</div>' +
      '<div class="st-sec">BTC</div><div class="list">' +
        row('pkset', on ? 'Connected' : 'Not connected', on ? 'Your job and actions come from BTC; your lines go back' : 'Add the key and team password from whoever set up BTC', '<span class="st-dot' + (on ? ' on' : '') + '" aria-hidden="true"></span>') +
      '</div>' +
      '<div class="st-sec">Help</div><div class="list">' +
        row('howto', 'How to write', 'Clashes, @people, priorities, places') +
        (p.demo ? '' : row('demo', 'Try the demo', 'A made-up job to practise on; your job stays as it is')) +
        (function () { var o = oldShipped(); return o.length ? row('clearold', 'Free up space', 'Clear ' + o.length + ' line' + (o.length === 1 ? '' : 's') + ' older than a month (' + (JSON.stringify(o).length / 1048576).toFixed(1) + ' MB): they’re safe in BTC') : ''; })() +
        row('checkupd', 'BTC Walk ' + esc(VERSION), upd.seen && upd.seen !== VERSION ? 'Version ' + esc(upd.seen) + ' is out: tap to update' : 'Check for an update') +
      '</div>' +
      '<p class="st-foot">' + n + ' line' + (n === 1 ? '' : 's') + ' for this job on this phone. Keep BTC Walk on your Home Screen so the phone keeps them.</p>');
  }
  function jobsSheet() {
    var jobs = S.jobsAll || [], p = S.proj, ed = !!S.jobsEdit, many = jobs.filter(function (j) { return !(p && !p.demo && p.project.id === j.project.id); }).length > 0;
    sheet('<div class="grip"></div><div class="jb-head"><h2>Job</h2>' + (many || ed ? '<button type="button" class="jb-edit" data-act="jobsedit">' + (ed ? 'Done' : 'Edit') + '</button>' : '') + '</div><p>' + (ed ? 'Forget a job you don’t use: it goes from this list, and its lines stay on this phone. It comes back if BTC sends it again.' : 'The phone follows the job BTC sends. A new job in BTC comes here by itself; pick another to switch back.') + '</p>' +
      (jobs.length ? '<div class="list">' + jobs.map(function (j, k) { var here = p && !p.demo && p.project.id === j.project.id; return '<button type="button" ' + (ed && !here ? 'data-forget' : 'data-job') + '="' + k + '"' + (ed && here ? ' disabled' : '') + '><span class="lt"><b>' + esc(j.project.name) + '</b><span>Updated ' + esc(whenLabel(j.made)) + ' · ' + (j.areas || []).length + ' area' + ((j.areas || []).length === 1 ? '' : 's') + ' · ' + (j.people || []).length + ((j.people || []).length === 1 ? ' person' : ' people') + '</span></span>' + (here ? '<span class="tag live">HERE</span>' : ed ? '<span class="jb-forget">Forget</span>' : '<span class="chev" aria-hidden="true">›</span>') + '</button>'; }).join('') + '</div>' : '<p>' + (S.packCfg && S.packCfg.key ? 'Looking for jobs from BTC…' : 'Connect to BTC first: Settings › BTC.') + '</p>') +
      (ed ? '' : '<button type="button" class="btn primary" data-act="jobcheck" style="min-height:52px">Check now</button>'));
    if (!jobs.length && S.packCfg && S.packCfg.key) projSync(true).then(function () { if ((S.jobsAll || []).length) jobsSheet(); });
  }
  // Forget: off the list now, Undo for 6 seconds; the job's lines stay on the phone (2.36)
  async function forgetJob(j) {
    if (!j || (S.proj && !S.proj.demo && S.proj.project.id === j.project.id)) return;
    var forgot = (await kvGet('jobsForgot')) || {}, ids = [j.project.id].concat(j.aliases || []), was = {};
    ids.forEach(function (id) { was[id] = forgot[id]; forgot[id] = new Date().toISOString(); });
    await kvSet('jobsForgot', forgot);
    var keep = S.jobsAll; S.jobsAll = (S.jobsAll || []).filter(function (x) { return x !== j; });
    var left = (await allEntries(j.project.id)).filter(function (e) { return !e.shipped; }).length;
    if (!S.jobsAll.filter(function (x) { return !(S.proj && S.proj.project.id === x.project.id); }).length) S.jobsEdit = false;
    buzz(10); jobsSheet();
    toast('Forgot ' + j.project.name + (left ? '. Its ' + left + ' unsent line' + (left === 1 ? '' : 's') + ' stay on this phone' : ''), false, { label: 'Undo', ms: 6000, fn: async function () {
      var f = (await kvGet('jobsForgot')) || {}; ids.forEach(function (id) { if (was[id]) f[id] = was[id]; else delete f[id]; }); await kvSet('jobsForgot', f);
      S.jobsAll = keep; if (sheetOpen()) jobsSheet();
    } });
  }
  function howTo() {
    sheet('<div class="grip"></div><h2>How to write</h2><div class="st-help">' +
      '<p><b>plinth moved 25 mm ; shop drawing 25 mm shorter</b> is a clash (or use --).</p>' +
      '<p><b>@NH</b> makes it NH’s action. <b>P0</b> (works stopped) to <b>P3</b>, <b>fri</b>, <b>28-11</b> set priority and due.</p>' +
      '<p><b>lesson.</b> adds a lesson learnt.</p>' +
      '<p><b>@SBR 1</b> or <b>@ITP-06</b> tags where it is; <b>at SBR 1</b> on its own moves you there.</p>' +
      '<p>Tap <b>LOG AS</b> to change the type.</p>' +
      '<p>Lines stay on this phone until you close the day; actions and clashes go to BTC straight away.</p></div>');
  }
  // Sheets rise from the bottom and slide away; drag one down to close it (1.3).
  var sheetT = null;
  function sheet(html) { var s = $('sheet'); clearTimeout(sheetT); s.classList.remove('out'); s.innerHTML = '<div class="sheet" role="dialog" aria-modal="true">' + html + '</div>'; s.hidden = false; sync(); }
  function sheetOpen() { var s = $('sheet'); return !s.hidden && !s.classList.contains('out'); }
  function hideSheet(after) {
    var s = $('sheet'); if (!sheetOpen()) return;
    if (S.stopRes) { var sr0 = S.stopRes; S.stopRes = null; sr0(null); }   // the P0 question closed without an answer: nothing is saved
    s.classList.add('out'); clearTimeout(sheetT);
    sheetT = setTimeout(function () { s.hidden = true; s.innerHTML = ''; s.classList.remove('out'); if (after) after(); }, MOTION ? 200 : 0);
  }
  function closeSheet() { hideSheet(sync); }
  async function useDemo() {
    var p = JSON.parse(JSON.stringify(DEMO)); p.made = new Date().toISOString(); p.loadedAt = p.made;
    await kvSet('project', p); S.proj = p; S.entries = await allEntries(p.project.id); S.newParties = (await kvGet('parties:' + p.project.id)) || []; S.gone = (await kvGet('gone:' + p.project.id)) || [];
    S.me = (await kvGet('me:' + p.project.id)) || { name: 'Sam Rivers', handle: 'SR' }; await kvSet('me:' + p.project.id, S.me);
    S.closed = (await kvGet('closed:' + p.project.id)) || {};
    if (!S.entries.length) await seedDemo();
    await loadCx();
    closeSheet(); S.view = 'days'; render();
  }
  async function seedDemo() {   // two days so the list and search have something in them
    var y = addDays(today(), -1), t = today();
    var at = function (d, h, m) { var x = dayDate(d); x.setHours(h, m, 0, 0); return x.toISOString(); };
    var mk = function (d, h, m, raw, extra) { var p = parse(raw, d); return Object.assign({ id: 'demo-' + d + '-' + h + m, proj: 'demo-dragon', day: d, time: at(d, h, m), raw: raw, type: p.type, text: p.text, action: p.action, who: p.who, area: p.area, itp: p.itp, tag: '', location: '', priority: p.priority, due: p.due, photo: '', edited: false, shipped: false, notFound: p.notFound, there: !!p.there }, extra || {}); };
    var es = [
      mk(y, 7, 40, 'Toolbox: wet commissioning of the inlet works starts Thursday'),
      mk(y, 9, 15, 'Decanter weir checked end to end: 8 mm out @ITP-06'),
      mk(y, 9, 31, 'Decanter bracket moved 40 mm east ; mech shop drawing and limit switch to suit @ITP-06'),
      mk(y, 9, 48, 'Re-shim the decanter weir @NH P1 tomorrow @SBR 1'),
      mk(t, 8, 34, 'Screen 1 running, no debris carry-over @Inlet works'),
      mk(t, 8, 51, 'Screen channel 10 mm wider -- check the screen frame fits @Inlet works'),
      mk(t, 9, 2, 'Label the inlet pump isolators @AK fri @Inlet works')];
    es.slice(0, 4).forEach(function (e) { e.shipped = false; });
    for (var i = 0; i < es.length; i++) { S.entries.push(es[i]); await putEntry(es[i]); }
  }

  // ---------- evidence by ITP line (2.0) ----------
  // Every photo you've logged as ITP evidence, by ITP and line, from this phone alone: a ring for how many lines have
  // some, a line's photos in a grid, full screen to show the engineer, Share to send them on.
  function evOf(code, no) { return S.entries.filter(function (e) { return e.type === 'itp' && key(e.itp) === key(code) && (no == null || e.line === no); }).sort(function (a, b) { return a.time < b.time ? -1 : 1; }); }
  function ring(done, all, size) {
    var r0 = size / 2 - 5, c = 2 * Math.PI * r0, f = all ? done / all : 0;
    return '<svg class="ring" width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '" role="img" aria-label="' + done + ' of ' + all + ' lines have evidence"><circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r0 + '" fill="none" stroke="#1B2124" stroke-width="' + (size > 50 ? 7 : 5) + '"/>' +
      (done ? '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r0 + '" fill="none" stroke="#5CB8FF" stroke-width="' + (size > 50 ? 7 : 5) + '" stroke-linecap="round" stroke-dasharray="' + (c * f).toFixed(1) + ' ' + c.toFixed(1) + '" transform="rotate(-90 ' + size / 2 + ' ' + size / 2 + ')"/>' : '') +
      (size > 50 ? '<text x="' + size / 2 + '" y="' + (size / 2 + 5) + '" text-anchor="middle" fill="#F2F4F3" font-family="Geist, sans-serif" font-weight="800" font-size="15">' + done + '/' + all + '</text>' : '') + '</svg>';
  }
  function allItps() { var out = []; (S.proj.areas || []).forEach(function (a) { (a.itps || []).forEach(function (i) { out.push({ area: a.name, it: i }); }); }); return out; }
  function renderEvidence() {
    var code = S.evItp, html = '', head;
    if (!code) {
      var list = allItps(), any = S.entries.some(function (e) { return e.type === 'itp'; });
      head = '<span class="t"><b>Evidence</b><span>Photos by ITP line, from this phone</span></span>';
      html = list.map(function (x) {
        var ls = x.it.lines || [], ev = evOf(x.it.code), done = ls.filter(function (l) { return evOf(x.it.code, l.no).length; }).length, n = 0; ev.forEach(function (e) { n += pics(e).length; });
        if (!ls.length && !ev.length) return '';
        return '<button type="button" class="evrow" data-ev="' + esc(x.it.code) + '">' + ring(done, ls.length, 36) + '<span class="tx"><b>' + esc(x.it.code) + '</b> ' + esc(x.it.title || '') + '<small>' + esc(x.area) + ' · ' + done + ' of ' + ls.length + ' lines</small></span><span class="n' + (n ? '' : ' none') + '">' + (n ? n + ' photo' + (n === 1 ? '' : 's') : 'none yet') + '</span></button>';
      }).join('');
      var loose = S.entries.filter(function (e) { return e.type === 'itp' && !(e.itp && e.line); });
      if (loose.length) html += '<div class="kick">To sort on the PC</div><div class="bar-info">' + loose.length + ' ITP photo line' + (loose.length === 1 ? '' : 's') + ' logged without an ITP line. Build sorts them once the day is closed.</div>';
      if (!html) html = '<div class="empty"><b>No ITP evidence yet.</b><br>Log a photo with <b>@ITP-06 3.2</b> (or start with <b>ITP.</b>) and it shows up here by line.</div>';
      else if (!any) html = '<div class="bar-info">Log a photo with <b>@ITP-06 3.2</b> and it lands on that line here.</div>' + html;
    } else {
      var it = itpByCode(code) || { code: code, title: '', lines: [] }, ls = it.lines || [], done = ls.filter(function (l) { return evOf(code, l.no).length; }).length, tot = 0;
      evOf(code).forEach(function (e) { tot += pics(e).length; });
      head = '<span class="t"><b>' + esc(it.code) + '</b><span>' + esc(it.title || '') + '</span></span>';
      html = '<div class="ev-head">' + ring(done, ls.length, 64) + '<div><h1>Evidence</h1><p>' + done + ' of ' + ls.length + ' lines · ' + tot + ' photo' + (tot === 1 ? '' : 's') + ' from your phone</p></div></div>';
      var extra = evOf(code).filter(function (e) { return e.line && !ls.some(function (l) { return l.no === e.line; }); }).map(function (e) { return e.line; }).filter(function (x, i, a) { return a.indexOf(x) === i; });
      ls.concat(extra.map(function (n) { return { no: n, text: '' }; })).forEach(function (l) {
        var es = evOf(code, l.no), ps = []; es.forEach(function (e) { pics(e).forEach(function (p) { ps.push({ src: p, e: e }); }); });
        var on = S.evLine === l.no;
        html += '<button type="button" class="evrow' + (on ? ' on' : '') + '" data-evl="' + esc(l.no) + '"><span class="no">' + esc(l.no) + '</span><span class="tx">' + esc(l.text || 'Line ' + l.no) + (es.length ? '<small>' + esc(es[es.length - 1].text || '') + '</small>' : '') + '</span><span class="n' + (ps.length ? '' : ' none') + '">' + (ps.length ? ps.length + ' photo' + (ps.length === 1 ? '' : 's') : 'none yet') + '</span>' + (ps.length ? TICK.replace('currentColor', '#7BE0A6') : '') + '</button>';
        if (on && ps.length) {
          S.evPhotos = ps;
          html += '<div class="evgrid">' + ps.map(function (p, i) { return '<button type="button" data-ph="' + i + '" aria-label="Photo ' + (i + 1) + ' full screen"><img src="' + p.src + '" alt=""><span>' + hm(p.e.time) + '</span></button>'; }).join('') + '</div>' +
            '<div class="evbtns"><button type="button" class="btn primary" data-ph="0">Show full screen</button><button type="button" class="btn" data-act="shareev">Share</button></div>';
        }
      });
    }
    main.innerHTML = '<div class="dhead">' + '<button type="button" class="icon" data-act="back" aria-label="Back"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg></button>' + head + '</div><div class="scroll"><div class="pad">' + html + '</div></div>';
  }
  // Full screen (2.5): the Evidence photos, a line's photos, or the photos going with the line you're writing (S.viewBin:
  // a bin to take one off, with Undo). Tap the sides or swipe for the next and previous.
  function viewer(i) {
    var ps = S.evPhotos || [], p = ps[i]; if (!p) return; S.viewAt = i;
    var v = $('viewer'); if (!v) { v = document.createElement('div'); v.id = 'viewer'; document.body.appendChild(v); swipeOn(v); }
    v.className = 'viewer'; v.hidden = false;
    var e = p.e || {}, sub = [e.itp ? (e.itp + ' ' + (e.line || '')).trim() : '', e.day ? dayLabel(e.day) + ' ' + hm(e.time) : '', ps.length > 1 ? (i + 1) + ' of ' + ps.length : ''].filter(Boolean).join(' · ');
    v.innerHTML = '<img src="' + p.src + '" alt="Photo ' + (i + 1) + ' of ' + ps.length + '"><button type="button" class="vn p" data-act="vprev" aria-label="Previous photo"></button><button type="button" class="vn n" data-act="vnext" aria-label="Next photo"></button>' +
      '<div class="vcap">' + esc(e.text || '') + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</div><button type="button" class="vx" data-act="vclose" aria-label="Close">×</button>' +
      (S.viewBin ? '<button type="button" class="vbin" data-act="vbin" aria-label="Take this photo off the line">' + BIN + '<span>Take off</span></button>' : '');
    sync();
  }
  function swipeOn(v) {
    var x0 = null;
    v.addEventListener('touchstart', function (ev) { x0 = ev.touches.length === 1 ? ev.touches[0].clientX : null; }, { passive: true });
    v.addEventListener('touchend', function (ev) { if (x0 == null) return; var dx = ev.changedTouches[0].clientX - x0, n = (S.evPhotos || []).length; x0 = null; if (Math.abs(dx) > 50 && n > 1) viewer((S.viewAt + (dx < 0 ? 1 : n - 1)) % n); }, { passive: true });
  }
  function showPhotos(list, i, bin) { S.evPhotos = list; S.viewBin = !!bin; viewer(i || 0); }
  function viewerOpen() { var v = $('viewer'); return !!(v && !v.hidden); }
  function closeViewer() { var v = $('viewer'); if (v) { v.hidden = true; v.innerHTML = ''; } S.viewBin = false; sync(); }
  async function shareEvidence() {
    var ps = S.evPhotos || []; if (!ps.length) return;
    var files = ps.map(function (p, i) { var b = atob(p.src.split(',')[1] || ''), a = new Uint8Array(b.length); for (var k = 0; k < b.length; k++) a[k] = b.charCodeAt(k); return new File([a], (S.evItp + ' ' + S.evLine + ' ' + (i + 1)).replace(/[^A-Za-z0-9 .-]+/g, '') + '.jpg', { type: 'image/jpeg' }); });
    try {
      if (navigator.canShare && navigator.canShare({ files: files })) await navigator.share({ files: files, title: S.evItp + ' ' + S.evLine, text: S.evItp + ' ' + S.evLine + ' · ' + files.length + ' photo' + (files.length === 1 ? '' : 's') });
      else toast('This phone can’t share photos from here.', true);
    } catch (e) { if (!e || e.name !== 'AbortError') toast('Could not share: ' + e.message, true); }
  }

  // ---------- compile the day (2.6) ----------
  // Field Notes - Darath Ny - Thu 3 Dec 2026: the PDF's name, as BTC names its compiled field notes (2.31.1)
  function pdfName(day) { var x = new Date(String(day || today()) + 'T12:00:00'); var who = (S.me && S.me.name) || 'Field Notes'; return ('Field Notes - ' + who + ' - ' + x.toLocaleDateString('en-NZ', { weekday: 'short' }) + ' ' + x.getDate() + ' ' + x.toLocaleDateString('en-NZ', { month: 'short' }) + ' ' + x.getFullYear()).replace(/[\\/:*?"<>|]+/g, ' '); }
  // The day as a Field Notes page, like BTC's compiled diary (the same print colour, RGB 0 73 114): the job and who, the
  // weather, the lines running in places with their photos three across, then the clashes and actions raised, and a
  // sign-off. Share as PDF opens the phone's print box (Save as PDF, or share it from there).
  async function renderDayPrint() {
    var d = S.day, es = S.entries.filter(function (e) { return e.day === d; }).sort(function (a, b) { return a.time < b.time ? -1 : 1; });
    var lines = es.filter(function (e) { return e.type !== 'weather'; }), wl = es.filter(function (e) { return e.type === 'weather'; });
    var st = await wxStart(d).catch(function () { return null; });
    var TAG = { note: 'Note', flowon: 'Clash', action: 'Action', itp: 'ITP', delay: 'Delay', instruction: 'Instruction', crew: 'Crew', visitor: 'Visitor', insp: 'Check' };
    var wx = [st && st.sum ? 'Forecast at ' + (/^\d{1,2}:\d{2}$/.test(String(st.at)) ? st.at : hm(st.at)) + ': ' + st.sum : '', wl.map(function (e) { return 'Logged ' + hm(e.time) + ': ' + (wxWords(e.wx) || e.text); }).join(' · ')].filter(Boolean);
    var c = counts(es), lost = lines.filter(function (e) { return e.type === 'delay'; }).reduce(function (t, e) { return t + (+e.lost || 0); }, 0);
    var tot = [lines.length + ' line' + (lines.length === 1 ? '' : 's'), c.photo ? c.photo + ' photo' + (c.photo === 1 ? '' : 's') : '', c.flowon ? c.flowon + ' clash' + (c.flowon === 1 ? '' : 'es') : '', c.action ? c.action + ' action' + (c.action === 1 ? '' : 's') : '', lost ? fmtH(lost) + ' lost' : ''].filter(Boolean).join(' · ');
    // the page (2.9, the same design as BTC's compiled diary): weather band, the day in numbers, lines by place with each
    // line's photos under it as P1, P2…, the sign-off with your signature once the day is closed, then the photos full size
    var pno = 0, numbered = [], other = [], last = null, crewN = 0, recs = lines.filter(function (e) { return e.type === 'insp' && e.insp; });   // inspections: a record each after the photos, "1. Inspection record: <name>" (2.32, as BTC's)
    lines.filter(function (e) { return e.type === 'crew'; }).forEach(function (e) { (e.crew || []).forEach(function (x) { crewN += +x.n || 0; }); });
    var body = lines.map(function (e) {
      var pl = placeOf(e), h = '', ps = pics(e);
      if (!e.text && ps.length && e.type === 'note') { ps.forEach(function (x) { other.push({ src: x, cap: hm(e.time) + (pl ? ' · ' + pl : '') }); }); return ''; }
      if (pl !== last) h = '<div class="pp-place">' + esc(pl || 'Around site') + '</div>';
      last = pl;
      var ref = [e.itp && e.line ? e.itp + ' ' + e.line : '', e.who ? whoTxt(e.who) : '', e.party ? (e.dir === 'ours' ? '↙ from ' : '↗ chase ') + e.party : '', e.priority || '', e.due ? 'due ' + dayLabel(e.due) : '', e.type === 'delay' && e.lost ? fmtH(e.lost) + ' lost' : ''].filter(Boolean).join(' · ');
      var nums = ps.map(function (x) { pno++; numbered.push({ n: 'P' + pno, src: x, cap: hm(e.time) + (pl ? ' · ' + pl : '') + ' · ' + (TAG[e.type] || 'Note') + (e.text ? ': ' + e.text : '') }); return { n: 'P' + pno, src: x }; });
      if (e.type === 'insp') { e._p = nums; ref = [ref, 'record ' + (recs.indexOf(e) + 1)].filter(Boolean).join(' · '); }
      var see = nums.length ? ' <b class="pp-see">see ' + nums[0].n + (nums.length > 1 ? '–' + nums[nums.length - 1].n : '') + '</b>' : '';
      return h + '<div class="pp-l"><span class="pp-t">' + hm(e.time) + '</span><span class="pp-k k-' + esc(e.type) + '">' + esc(TAG[e.type] || 'Note') + '</span><div class="pp-b"><div>' + esc(e.type === 'insp' && e.insp ? (e.insp.kind === 'dims' ? 'Dimension check' : 'Checklist') + ': ' + (e.insp.name || '') + (e.insp.dwg ? ' on ' + e.insp.dwg : '') : e.text || '–') + (e.action ? ' <b>→ ' + esc(e.action) + '</b>' : '') + (e.was ? ' <i>(amended; was: ' + esc(e.was) + ')</i>' : '') + see + '</div>' +
        (ref ? '<div class="pp-r">' + esc(ref) + '</div>' : '') + (nums.length ? '<div class="pp-th">' + nums.map(function (x) { return '<span><img src="' + x.src + '" alt=""><b>' + x.n + '</b></span>'; }).join('') + '</div>' : '') + '</div></div>';
    }).join('');
    var times = lines.map(function (e) { return hm(e.time); }).sort(), me = myPerson(), closed = (S.closed || {})[d];
    var parts = st && st.sum ? String(st.sum).split(' · ') : [];
    var wxb = st || wl.length ? '<div class="pp-wx2"><b>' + esc(parts[0] || (wl[0] ? wxWords(wl[0].wx) || wl[0].text : '')) + '</b>' + (parts.length > 1 ? '<span class="pp-ws">' + parts.slice(1).map(esc).join(' · ') + '</span>' : '') +
      '<small>' + (st ? 'Forecast at ' + esc(/^\d{1,2}:\d{2}$/.test(String(st.at)) ? st.at : hm(st.at)) + ' · MET Norway' : 'Logged on site') + '</small>' +
      (wl.length ? '<div class="pp-wl">' + wl.map(function (e) { return '<span><b>' + hm(e.time) + '</b> ' + esc(wxWords(e.wx) || e.text) + '</span>'; }).join('') + '</div>' : '') + '</div>' : '<div class="pp-wx2 none"><b>No weather recorded</b></div>';
    var tile = function (n, l) { return '<div><b>' + esc(n) + '</b><span>' + esc(l) + '</span></div>'; };
    var numsH = '<div class="pp-nums">' + tile(times[0] || '–', 'on site') + tile(times.length ? times[times.length - 1] : '–', 'off site') + tile(crewN || '–', 'crew') + tile(lost ? fmtH(lost) : '0', 'lost time') + tile(c.flowon, 'clashes') + tile(c.action, 'actions') + tile(lines.filter(function (e) { return e.type === 'instruction'; }).length, 'instructions') + tile(c.photo, 'photos') + '</div>';
    var sgn = '<div class="pp-sgs"><div class="pp-sg"><span class="k">Prepared by</span>' + (closed && S.sig ? '<img src="' + S.sig + '" alt="Signature">' : '<span class="ln"></span>') + '<b>' + esc(S.me ? S.me.name : '') + '</b><span>' + esc(me.role || '') + '</span><span class="dt">' + (closed ? esc(dayLabel(String(closed).slice(0, 10)) + ', ' + hm(closed)) : 'Date') + '</span></div>' +
      '<div class="pp-sg"><span class="k">Reviewed by</span><span class="ln"></span><span>Name</span><span class="dt">Date</span></div></div>';
    var html = '<div class="paper"><header class="pp-h"><div class="pp-kick">Field Notes</div><h1>' + esc(dayLabel(d)) + '</h1><div class="pp-job">' + esc(S.proj.project.name || '') + ' · ' + esc(S.me ? S.me.name : '') + (me.role ? ' · ' + esc(me.role) : '') + '</div></header>' +
      wxb + numsH + (body || '<p class="pp-none">No commissioning activities recorded.</p>') +
      (numbered.length ? '<p class="pp-note">' + (numbered.length === 1 ? 'P1 is' : 'P1–P' + numbered.length + ' are') + ' printed full size after the sign-off.</p>' : '') + sgn +
      (numbered.length || other.length ? '<div class="pp-photos"><h2>Photos</h2>' + numbered.map(function (x) { return '<figure><span><img src="' + x.src + '" alt=""><b>' + x.n + '</b></span><figcaption><b>' + x.n + '</b> · ' + esc(x.cap) + '</figcaption></figure>'; }).join('') +
        (other.length ? '<h2>Other photos from the day</h2><div class="pp-ph">' + other.map(function (x) { return '<img src="' + x.src + '" alt="">'; }).join('') + '</div>' : '') + '</div>' : '') +
      recs.map(function (e, i) { var r = e.insp, ps = e._p || [], pr = function (ks) { return (ks || []).map(function (k) { return ps[k] ? ps[k].n : ''; }).filter(Boolean).join(', '); }, dims = r.kind === 'dims';
        return '<div class="pp-rec"><h2>' + (i + 1) + '. Inspection record: ' + esc(r.name || '') + '</h2><div class="pp-rm">' + esc([dims ? 'Dimension check' : 'Checklist', r.dwg ? 'drawing ' + r.dwg : '', r.from ? 'asked by ' + r.from : '', r.started ? 'started ' + hm(r.started) : '', r.ended ? 'ended ' + hm(r.ended) : '', e.afterReview ? 'added after review' : ''].filter(Boolean).join(' · ')) + '</div>' +
          '<table class="pp-rt"><tr><th></th>' + (dims ? '<th class="n">Drawing</th><th class="n">Measured</th>' : '<th>Item</th>') + '<th>Note</th><th class="n">Photos</th></tr>' + (r.items || []).map(function (x) {
            return '<tr><td>' + (dims ? '<span class="pp-rk">' + esc(x.k) + '</span>' : (x.done ? '✓' : '○')) + '</td>' + (dims ? '<td class="n">' + esc(x.drawn || '') + '</td><td class="n"><b>' + (x.v ? esc(x.v) : '<i>not measured</i>') + '</b></td>' : '<td>' + esc(x.t || '') + (x.done ? '' : ' <i>(not ticked)</i>') + '</td>') + '<td>' + esc(x.note || '') + '</td><td class="n">' + esc(pr(x.ph)) + '</td></tr>'; }).join('') + '</table>' +
          ((r.notes || []).length ? '<div class="pp-rn">' + r.notes.map(function (n) { var q = pr(n.ph); return '<div><b>' + hm(n.time) + '</b> ' + esc(n.t || '') + (q ? ' <i>(' + esc(q) + ')</i>' : '') + '</div>'; }).join('') + '</div>' : '') + '</div>'; }).join('') +
      '<div class="pp-foot">Compiled ' + esc(dayLabel(today())) + ' ' + hm(new Date().toISOString()) + ' from BTC Walk' + (closedDay(S.day) ? '' : ' · day still open') + '</div></div>';
    recs.forEach(function (e) { delete e._p; });
    if (S.view !== 'dayprint') return;
    main.innerHTML = '<div class="dhead noprint"><button type="button" class="icon" data-act="back" aria-label="Back to the day"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg></button>' +
      '<span class="t"><b>Compile this day</b><span>' + esc(dayLabel(d)) + ' · ' + esc(tot) + '</span></span></div><div class="scroll"><div class="pad pp-wrap">' + html + '</div></div>' +
      '<div class="foot"><button type="button" class="btn" data-act="print">Share as PDF</button>' + (!(S.closed || {})[d] ? '<button type="button" class="btn primary" data-act="closeday" data-v="' + d + '">Close Day</button>' : '<button type="button" class="btn primary" data-act="back">Done</button>') + '</div>';
  }

  // ---------- the week's recap (2.0) ----------
  function renderRecap() {
    var t = today(), wk = weekOf(t), es = wk.es, c = counts(es), per = [], mx = 0;
    for (var i = 0; i < 7; i++) { var d = addDays(wk.from, i), n = es.filter(function (e) { return e.day === d; }).length; if (i < 5 || n) { per.push({ d: d, n: n }); mx = Math.max(mx, n); } }
    var busiest = per.slice().sort(function (a, b) { return b.n - a.n; })[0], places = {};
    es.forEach(function (e) { var w = e.location || e.area; if (w) places[w] = (places[w] || 0) + 1; });
    var top = Object.keys(places).sort(function (a, b) { return places[b] - places[a]; })[0];
    var ds = daysOf().filter(function (d) { return d.day >= wk.from && d.day <= wk.to; }), waiting = toClose(ds, today()).length;
    var note = es.length ? 'Busiest day ' + ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][dayDate(busiest.d).getDay()] + (top ? ', mostly at ' + top : '') + '. ' + (waiting ? waiting + ' day' + (waiting === 1 ? '' : 's') + ' not closed yet.' : 'Every day closed.') : 'Nothing logged this week yet.';
    var html = '<div class="hello"><div class="k">' + (dayDate(t).getDay() === 5 ? 'Friday · ' : '') + 'Week ' + weekNo(t) + '</div><h1>Your week,<br><span>on the record.</span></h1></div>' +
      '<div class="recap"><div class="bars">' + per.map(function (p) { return '<div><div class="bh"><div class="b' + (p.n && p.n === mx ? ' top' : '') + '" style="height:' + (mx ? Math.max(4, Math.round(90 * p.n / mx)) : 4) + 'px"></div></div><small>' + WD[dayDate(p.d).getDay()].charAt(0) + '</small></div>'; }).join('') + '</div>' +
      '<div class="rstats"><div><b>' + es.length + '</b><span>lines logged</span></div><div><b>' + c.photo + '</b><span>photos</span></div><div><b style="color:var(--itp)">' + itpLinesDone(es) + '</b><span>ITP lines evidenced</span></div><div><b style="color:var(--flow)">' + c.flowon + '</b><span>clashes caught early</span></div></div>' +
      '<div class="rnote">' + esc(note) + '</div></div>' +
      (waiting ? '<div class="bar-warn">' + waiting + ' day' + (waiting === 1 ? '' : 's') + ' not closed<button type="button" data-act="ship">Close</button></div>' : es.length ? '<div class="allclear"><i>' + TICK.replace('currentColor', '#7BE0A6') + '</i><div><b>All clear</b><span>Everything is in BTC. Nothing waiting.</span></div></div>' : '');
    main.innerHTML = '<div class="dhead noprint">' + '<button type="button" class="icon" data-act="back" aria-label="Back"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg></button>' + '<span class="t"><b>This week</b><span>' + esc(dayLabel(wk.from)) + ' – ' + esc(dayLabel(wk.to)) + '</span></span></div><div class="scroll"><div class="pad">' + html + '</div></div>' +
      '<div class="foot"><button type="button" class="btn" data-act="print">Share as PDF</button>' + (!(S.closed || {})[d] ? '<button type="button" class="btn primary" data-act="closeday" data-v="' + d + '">Close Day</button>' : '<button type="button" class="btn primary" data-act="back">Done</button>') + '</div>';
  }

  // ---------- free up space (2.0) ----------
  function oldShipped() { var cut = addDays(today(), -30); return S.entries.filter(function (e) { return e.shipped && e.day < cut; }); }
  async function clearOld() {
    var es = oldShipped(); if (!es.length) { toast('Nothing to clear: nothing in BTC older than a month.'); return; }
    var mb = JSON.stringify(es).length / 1048576;
    if (!confirm('Clear ' + es.length + ' line' + (es.length === 1 ? '' : 's') + ' older than a month (' + mb.toFixed(1) + ' MB)? They’re safe in BTC, but they’ll be gone from this phone.')) return;
    for (var i = 0; i < es.length; i++) await delEntry(es[i].id);
    var ids = {}; es.forEach(function (e) { ids[e.id] = 1; }); S.entries = S.entries.filter(function (e) { return !ids[e.id]; });
    closeSheet(); render(); toast('Cleared ' + es.length + ' line' + (es.length === 1 ? '' : 's') + ' (' + mb.toFixed(1) + ' MB).');
  }

  // ---------- weather (2.1) ----------
  // The forecast for the site comes from MET Norway (api.met.no, free with credit, commercial use allowed), only once
  // someone has read and accepted their terms in ⋮ › Weather, for the site's location (the project file's, or this phone's
  // once, with permission). It's modelled weather, a forecast. A weather word on its own line ("rainy", "fine, windy")
  // or weather. logs what it's actually like; that wins for the part it says (sky, temperature, wind), and the rest stays
  // the forecast. A logged sky holds until the forecast clearly moves on (wet: two dry, clearing hours in a row;
  // dry: two hours of the forecast changing its mind), or someone logs again. Logged rain the forecast missed makes the rest
  // of that day lean wetter. Each hour from 07:00 to 17:00 (wider if lines are logged outside) gets one call.
  var WXSKY = { fine: 'Fine', cloudy: 'Cloudy', showers: 'Showers', rain: 'Rain', heavy: 'Heavy rain' };
  var WET = { showers: 1, rain: 1, heavy: 1 };
  function wxWords(w) { if (!w) return ''; var o = []; if (w.sky) o.push(WXSKY[w.sky].toLowerCase()); if (w.temp != null) o.push(w.temp + '°'); else if (w.feel) o.push(w.feel); if (w.wind != null) o.push(w.wind + ' km/h'); else if (w.windy) o.push('windy'); else if (w.windy === false) o.push('calm'); return o.join(', '); }
  function wxOn() { return !!(S.wx && S.wx.on); }
  function siteLoc() { var p = S.proj || {}; if (p.site && p.site.lat != null) return p.site; return S.wx && S.wx.loc || null; }
  function skyOf(f, wetter) {
    if (!f) return null;
    var mm = f.mm || 0, cl = f.cloud == null ? 50 : f.cloud;
    if (mm >= 2.5) return 'heavy'; if (mm >= 0.5) return 'rain'; if (mm > 0) return 'showers';
    if (wetter && cl >= 60) return 'showers';
    return cl >= 60 ? 'cloudy' : 'fine';
  }
  var COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  function compass(deg) { return deg == null ? '' : COMPASS[Math.round(((deg % 360) + 360) % 360 / 45) % 8]; }
  async function wxFetch(force) {
    if (!wxOn() || !navigator.onLine) return;
    var loc = siteLoc(); if (!loc) return;
    var last = S.wx.at || 0; if (!force && Date.now() - last < 30 * 60000) return;
    try {
      var url = 'https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=' + (+loc.lat).toFixed(4) + '&lon=' + (+loc.lon).toFixed(4);
      var res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) { S.wx.err = 'MET Norway answered ' + res.status + (res.status === 403 ? ' (refused)' : res.status === 429 ? ' (too many requests)' : ''); S.wx.errAt = Date.now(); await kvSet('wx', S.wx); return false; }
      var j = await res.json(), ts = (j.properties && j.properties.timeseries) || [], byDay = {};
      ts.forEach(function (t) {
        var d = new Date(t.time), day = ymd(d), h = d.getHours(), det = (t.data.instant || {}).details || {}, n1 = t.data.next_1_hours || null;
        if (!n1) return;
        (byDay[day] = byDay[day] || {})[h] = { t: det.air_temperature, ws: det.wind_speed != null ? Math.round(det.wind_speed * 3.6) : null, wd: det.wind_from_direction, cloud: det.cloud_area_fraction, mm: (n1.details || {}).precipitation_amount || 0, sym: (n1.summary || {}).symbol_code || '' };
      });
      // keep the hours already past as they were last seen; replace the rest with the newest forecast
      var nowH = new Date().getHours(), t0 = today();
      for (var day in byDay) {
        if (day < t0) continue;
        var keep = (await kvGet('wxf:' + S.proj.project.id + ':' + day)) || {};
        var hrs = keep.hours || {};
        Object.keys(byDay[day]).forEach(function (h) { if (day > t0 || +h >= nowH || !hrs[h]) hrs[h] = byDay[day][h]; });
        await kvSet('wxf:' + S.proj.project.id + ':' + day, { day: day, source: 'MET Norway', at: new Date().toISOString(), loc: { lat: +(+loc.lat).toFixed(4), lon: +(+loc.lon).toFixed(4) }, hours: hrs });
      }
      // the day starts with a forecast (2.2): the first time today's forecast arrives it's kept as it stood, never changed
      var snapKey = 'wxs:' + S.proj.project.id + ':' + t0, snap = await kvGet(snapKey);
      if (!snap) { var fct = await kvGet('wxf:' + S.proj.project.id + ':' + t0); if (fct) { var hs0 = wxDay(fct, [], []); await kvSet(snapKey, { at: new Date().toISOString(), sum: wxSummary(hs0), sky: mainSky(hs0) }); } }
      S.wx.at = Date.now(); S.wx.err = ''; await kvSet('wx', S.wx);
      await wxRecalc();
      if (S.view === 'day') renderDay(); else if (S.view === 'days') renderDays();
      return true;
    } catch (e) { S.wx.err = navigator.onLine ? 'MET Norway didn’t answer' : 'No signal'; S.wx.errAt = Date.now(); try { await kvSet('wx', S.wx); } catch (e2) { /* next time */ } return false; }   // carry on without, but say so in ⋮ › Weather (2.7)
  }
  function mainSky(hrs) { var wet = hrs.filter(function (x) { return WET[x.sky]; }); if (wet.length) return wet.sort(function (a, b) { return ['showers', 'rain', 'heavy'].indexOf(b.sky) - ['showers', 'rain', 'heavy'].indexOf(a.sky); })[0].sky; var c = hrs.filter(function (x) { return x.sky === 'cloudy'; }).length; return c > hrs.filter(function (x) { return x.sky === 'fine'; }).length ? 'cloudy' : hrs.some(function (x) { return x.sky; }) ? 'fine' : 'cloudy'; }
  // Weather BTC hasn't had (2.7): a day with lines whose forecast never went in a ship (it arrived after the lines were
  // shipped), or an earlier day whose final forecast is newer than the one sent. It makes the day "to ship" on its own.
  async function wxRecalc() {
    var owed = {};
    if (S.proj && wxOn()) {
      var t = today(), from = addDays(t, -14), seen = {};
      for (var i = 0; i < S.entries.length; i++) {
        var d = S.entries[i].day; if (seen[d] || d < from || d > t) continue; seen[d] = 1;
        var fc = await wxForecast(d); if (!fc || !fc.hours || !Object.keys(fc.hours).length) continue;
        var sent = await kvGet('wxsent:' + S.proj.project.id + ':' + d);
        if (!sent || (d < t && String(sent) < String(fc.at || ''))) owed[d] = true;
      }
    }
    var was = JSON.stringify(S.wxOwed || {}); S.wxOwed = owed;
    if (was !== JSON.stringify(owed)) { if (S.view === 'days') renderDays(); }
  }
  async function wxStart(day) { return S.proj ? ((await kvGet('wxs:' + S.proj.project.id + ':' + day)) || null) : null; }
  function wxRefresh() { if (S.view === 'day') renderDay(); }
  async function wxForecast(day) { return S.proj ? ((await kvGet('wxf:' + S.proj.project.id + ':' + day)) || null) : null; }
  // The day's weather, hour by hour: forecast hours (may be none) and the logged lines (from anyone) → one call per hour.
  function wxDay(fc, logs, extraHours) {
    // a 12-hour window from 7am, for now (2.37.1 / Walk 2.9.1; shifts carparked: Darath, 25 Nov). extraHours is kept for later.
    var hours = fc && fc.hours || {}, lo = 7, hi = 18;
    logs = (logs || []).filter(function (e) { return e.wx; }).slice().sort(function (a, b) { return a.time < b.time ? -1 : 1; });
    var hr = function (e) { return new Date(e.time).getHours(); };
    var wetter = logs.some(function (e) { return e.wx.sky && WET[e.wx.sky] && hours[hr(e)] && !WET[skyOf(hours[hr(e)])]; });
    var fsky = function (h) { return skyOf(hours[h], wetter && logs.some(function (e) { return e.wx.sky && WET[e.wx.sky] && hr(e) <= h; })); };
    var out = [], hold = null;
    for (var h = lo; h <= hi; h++) {
      var f = hours[h] || null, here = logs.filter(function (e) { return hr(e) === h && e.wx.sky; }), lastHere = here[here.length - 1];
      if (lastHere) hold = { sky: lastHere.wx.sky, from: h, by: lastHere.by || '', at: lastHere.time, fAt: fsky(h) };
      if (hold && hold.from < h) {
        var a = fsky(h), b = fsky(h + 1), gone = false;
        if (WET[hold.sky]) gone = h >= hold.from + 2 && a === 'fine' && (b === 'fine' || b == null);
        else { var catA = a ? !!WET[a] : null, catB = b ? !!WET[b] : null, cat0 = hold.fAt ? !!WET[hold.fAt] : null; gone = a != null && cat0 != null && catA !== cat0 && (catB == null || catB === catA); }
        if (gone) hold = null;
      }
      var tl = logs.filter(function (e) { return hr(e) === h && e.wx.temp != null; }).pop(), wl = logs.filter(function (e) { return hr(e) === h && (e.wx.wind != null || e.wx.windy != null); }).pop();
      var sky = hold ? hold.sky : fsky(h);
      out.push({ h: h, sky: sky, logged: !!hold, by: hold ? hold.by : '', at: hold ? hold.at : '', mark: !!lastHere,
        t: tl ? tl.wx.temp : f && f.t != null ? Math.round(f.t) : null, tLogged: !!tl, ws: wl && wl.wx.wind != null ? wl.wx.wind : f ? f.ws : null, wd: f ? f.wd : null, windy: wl ? wl.wx.windy : null, wLogged: !!wl });
    }
    return out;
  }
  function wxSummary(hrs) {
    var known = hrs.filter(function (x) { return x.sky; }); if (!known.length) return '';
    var segs = [];
    known.forEach(function (x) { var g = segs[segs.length - 1]; if (g && g.sky === x.sky) { g.to = x.h; if (x.logged) g.logged = g.logged || x; } else segs.push({ sky: x.sky, from: x.h, to: x.h, logged: x.logged ? x : null }); });
    var part = function (g, i) {
      var name = WXSKY[g.sky], t = g.from === known[0].h && g.to === known[known.length - 1].h ? '' : g.from === known[0].h ? (g.to < 12 ? ' morning' : ' until ' + pad(g.to + 1) + ':00') : g.to === known[known.length - 1].h ? (g.from >= 12 ? (i ? ' after' : ' afternoon') : ' from ' + pad(g.from) + ':00') : ' ' + pad(g.from) + ':00–' + pad(g.to + 1) + ':00';
      var lg = g.logged && g.logged.at ? ' (' + (g.logged.by ? g.logged.by + ' ' : '') + 'logged ' + hm(g.logged.at) + ')' : '';
      return (i ? name.toLowerCase() : name) + t + lg;
    };
    var ts = hrs.map(function (x) { return x.t; }).filter(function (v) { return v != null; });
    var ws = hrs.map(function (x) { return x.ws; }).filter(function (v) { return v != null; }), dirs = {}; hrs.forEach(function (x) { var c = compass(x.wd); if (c) dirs[c] = (dirs[c] || 0) + 1; });
    var dir = Object.keys(dirs).sort(function (a, b) { return dirs[b] - dirs[a]; })[0] || '';
    var windy = hrs.some(function (x) { return x.windy; });
    return segs.map(part).join(', ') + (ts.length ? ' · ' + Math.min.apply(null, ts) + (Math.max.apply(null, ts) !== Math.min.apply(null, ts) ? '–' + Math.max.apply(null, ts) : '') + '°' : '') +
      (ws.length ? ' · ' + (dir ? dir + ' ' : '') + Math.min.apply(null, ws) + (Math.max.apply(null, ws) !== Math.min.apply(null, ws) ? '–' + Math.max.apply(null, ws) : '') + ' km/h' : windy ? ' · windy' : '');
  }
  var WXICON = {
    fine: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#FFD66B" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
    cloudy: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#C9D0CD" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M7 18h10a4 4 0 0 0 .5-7.97A6 6 0 0 0 6 11a3.5 3.5 0 0 0 1 7z"/></svg>',
    showers: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#5CB8FF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 15h10a4 4 0 0 0 .5-7.97A6 6 0 0 0 6 8a3.5 3.5 0 0 0 1 7z"/><path d="M10 18l-1 2M15 18l-1 2"/></svg>',
    rain: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#5CB8FF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 14h10a4 4 0 0 0 .5-7.97A6 6 0 0 0 6 7a3.5 3.5 0 0 0 1 7z"/><path d="M8 17l-1 3M12 17l-1 3M16 17l-1 3"/></svg>',
    heavy: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#5CB8FF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 13h10a4 4 0 0 0 .5-7.97A6 6 0 0 0 6 6a3.5 3.5 0 0 0 1 7z"/><path d="M13 14l-2 4h3l-2 4"/><path d="M7 16l-1 3M18 16l-1 3"/></svg>' };
  function wxStrip(hrs, sum) {
    if (!hrs.some(function (x) { return x.sky; })) return '';
    var marks = hrs.filter(function (x) { return x.mark; }), lastMark = marks[marks.length - 1];
    return '<button type="button" class="wx" data-act="wxdetail" aria-label="Weather: ' + esc(sum) + '. Tap for the hour by hour.">' +
      '<span class="wx-row">' + hrs.map(function (x) { return '<span class="wx-h' + (WET[x.sky] ? ' wet' : '') + (x.logged ? ' lg' : '') + (x.mark ? ' mk' : '') + '">' + (x.sky ? WXICON[x.sky] : '<span class="wx-q">·</span>') + '<small>' + (x.t != null ? x.t + '°' : '') + '</small></span>'; }).join('') + '</span>' +
      '<span class="wx-ax">' + hrs.map(function (x, i) { return '<span>' + (i % 2 === 0 ? pad(x.h) : '') + '</span>'; }).join('') + '</span>' +
      '<span class="wx-s">' + (lastMark ? '<span class="wx-by">' + esc((lastMark.by ? lastMark.by + ' ' : '') + 'logged ' + WXSKY[lastMark.sky].toLowerCase() + ' ' + hm(lastMark.at)) + '</span>' : '') + esc(sum) + '</span></button>';
  }
  async function wxCalc(d, es) {
    var fc = await wxForecast(d), logs = es.filter(function (e) { return e.type === 'weather'; }).map(function (e) { return Object.assign({}, e, { by: S.me ? S.me.handle : '' }); });
    if (!fc && !logs.length) return null;
    var hs = es.map(function (e) { return new Date(e.time).getHours(); }), hrs = wxDay(fc, logs, hs);
    return { day: d, hrs: hrs, fc: fc, logs: logs };
  }
  // A day starts with the forecast as it stood when the day began (2.2), small, then what was logged; tap for the hour by hour.
  async function wxBlock(d, es) {
    var w = await wxCalc(d, es), st = await wxStart(d);
    if (!w && !st) return '';
    if (w) S.wxShown = w;
    var lg = w ? w.logs : [];
    return '<button type="button" class="wxf" data-act="wxdetail"><span class="wxf-i">' + WXICON[st ? st.sky : mainSky(w.hrs)] + '</span><span class="wxf-t">' +
      (st ? '<b>Forecast at ' + hm(st.at) + '</b> · ' + esc(st.sum) : '<b>Weather</b> · ' + esc(wxSummary(w.hrs))) +
      (lg.length ? '<span class="wxf-l">Logged: ' + lg.map(function (e) { return esc(wxWords(e.wx) + ' ' + hm(e.time)); }).join(' · ') + '</span>' : '') + '</span></button>';
  }
  // Home: what it's doing now, small, after the greeting (2.2).
  async function wxNow() {
    var t = today(), es = S.entries.filter(function (e) { return e.day === t; }), w = await wxCalc(t, es); if (!w) return '';
    S.wxShown = w;
    // the weather now is this hour's, even before 7am or after 7pm (2.9.2: it used to fall back to the evening's sky)
    var h = new Date().getHours(), cur = w.hrs.filter(function (x) { return x.h === h; })[0], f = w.fc && w.fc.hours && w.fc.hours[h];
    if (!cur && f) cur = { h: h, sky: skyOf(f), t: f.t != null ? Math.round(f.t) : null, ws: f.ws, wd: f.wd };
    if (!cur || !cur.sky) return '';
    var ws = cur.ws != null ? (compass(cur.wd) ? compass(cur.wd) + ' ' : '') + cur.ws : cur.windy ? 'windy' : '';
    return '<button type="button" class="wxc' + (cur.logged ? ' lg' : '') + '" data-act="wxdetail" aria-label="Weather now"><span class="wxc-t">' + WXICON[cur.sky] + '<b>' + (cur.t != null ? cur.t + '°' : WXSKY[cur.sky]) + '</b>' + (cur.logged ? '<i></i>' : '') + '</span>' +
      '<span class="wxc-s">' + [cur.t != null ? WXSKY[cur.sky] : '', ws].filter(Boolean).join(' · ') + '</span></button>';
  }
  function wxDetail() {
    var w = S.wxShown; if (!w) return;
    var rows = w.hrs.map(function (x) {
      return '<div><span class="mono" style="width:44px">' + pad(x.h) + ':00</span><span style="width:22px">' + (x.sky ? WXICON[x.sky] : '') + '</span><span class="lt"><b>' + (x.sky ? WXSKY[x.sky] : '–') + (x.logged ? ' · logged' : ' · forecast') + '</b><span>' +
        [x.t != null ? x.t + '°' + (x.tLogged ? ' (logged)' : '') : '', x.ws != null ? compass(x.wd) + ' ' + x.ws + ' km/h' + (x.wLogged ? ' (logged)' : '') : x.windy ? 'windy (logged)' : '', x.logged && x.at ? (x.by ? x.by + ' ' : '') + 'logged ' + hm(x.at) : ''].filter(Boolean).join(' · ') + '</span></span></div>';
    }).join('');
    var logs = w.logs.map(function (e) { return '<button type="button" data-e="' + esc(e.id) + '"><span class="mono" style="width:44px">' + hm(e.time) + '</span><span class="lt"><b>' + esc(e.raw || e.text) + '</b><span>Tap to change or delete</span></span></button>'; }).join('');
    sheet('<div class="grip"></div><h2>Weather</h2><p>' + esc(wxSummary(w.hrs)) + '</p>' +
      (logs ? '<div class="sec">Logged on site</div><div class="list">' + logs + '</div>' : '') +
      '<div class="sec">Hour by hour</div><div class="list wxl">' + rows + '</div>' +
      '<p class="small">' + (w.fc ? 'The forecast is modelled weather from MET Norway (yr.no), not a reading on site. ' : 'No forecast for this day: only what was logged. ') + 'Type what it’s actually like (rainy, pissing down since lunch, 8 deg and gusty); it wins for what it says.</p>');
  }
  // where the weather stands (2.7), so it never fails quietly
  function wxStatus() {
    if (!siteLoc()) return 'No site location: set it below, on site';
    var last = S.wx.at ? 'Last forecast ' + dayLabel(ymd(new Date(S.wx.at))) + ' ' + hm(new Date(S.wx.at).toISOString()) : 'No forecast yet';
    if (S.wx.err && (!S.wx.at || S.wx.errAt > S.wx.at)) return S.wx.err + ' at ' + hm(new Date(S.wx.errAt).toISOString()) + (S.wx.at ? ' · ' + last.toLowerCase() : '');
    var owed = Object.keys(S.wxOwed || {}).length;
    return last + (owed ? ' · ' + owed + ' day' + (owed === 1 ? '' : 's') + ' of weather to send to BTC' : ' · BTC has it');
  }
  function wxSettings() {
    var on = wxOn(), loc = siteLoc();
    sheet('<div class="grip"></div><h2>Weather</h2><p>BTC Walk can fill in each day’s weather from <b>MET Norway</b> (yr.no): free, credited, and allowed for work use. It’s a modelled forecast for the site; what you log on site wins.</p>' +
      '<p>MET Norway keeps the phone’s internet address and the site’s location in its logs. Nothing else about the job is sent. Its terms are a legal agreement for you to read and accept yourself: <a href="https://api.met.no/doc/TermsOfService" target="_blank" rel="noopener">api.met.no/doc/TermsOfService</a></p>' +
      '<div class="list">' + (on ? '<button type="button" data-act="wxoff"><span class="lt"><b>Weather is on</b><span>Accepted ' + esc(S.wx.acceptedAt ? dayLabel(S.wx.acceptedAt.slice(0, 10)) : '') + '. Tap to turn it off.</span></span></button>'
        : '<button type="button" data-act="wxon"><span class="lt"><b>I’ve read MET Norway’s terms and accept them</b><span>Turns weather on for this phone</span></span></button>') +
      (on ? '<button type="button" data-act="wxtry"><span class="lt"><b>' + esc(wxStatus()) + '</b><span>Try now</span></span></button>' : '') +
      '<button type="button" data-act="wxhere"><span class="lt"><b>Site location: ' + (loc ? (+loc.lat).toFixed(3) + ', ' + (+loc.lon).toFixed(3) + ((S.proj.site && S.proj.site.lat != null) ? ' (project file)' : '') : 'not set') + '</b><span>Use where this phone is now (on site)</span></span></button></div>' +
      '<p class="small">Weather data: MET Norway, CC BY 4.0.</p>');
  }

  // ---------- pull-down stretch (2.0) ----------
  // Pull past the top or the bottom of a list and it stretches, with more resistance the further you go; let go and it
  // springs back. Our own, so it feels the same on iPhone and Android (the lists scroll inside the app, where the phone's
  // own stretch doesn't reach).
  var st = null;
  function stretchable() { main.querySelectorAll('.scroll > .pad, .chat').forEach(function (el) { el.classList.add('stretchy'); }); }
  function resist(d) { var a = Math.abs(d), k = 140 * (1 - Math.exp(-a / 260)); return d < 0 ? -k : k; }
  main.addEventListener('touchstart', function (ev) {
    st = null; if (!MOTION || ev.touches.length !== 1 || sw) return;
    var sc = ev.target.closest('.scroll, .chat'); if (!sc) return;
    var el = sc.classList.contains('chat') ? sc : sc.firstElementChild; if (!el) return;
    st = { sc: sc, el: el, y: ev.touches[0].clientY, x: ev.touches[0].clientX, d: 0, on: false };
  }, { passive: true });
  main.addEventListener('touchmove', function (ev) {
    if (!st) return;
    var y = ev.touches[0].clientY, dy = y - st.y, dx = ev.touches[0].clientX - st.x, sc = st.sc;
    if (!st.on) {
      if (Math.abs(dx) > Math.abs(dy)) { st = null; return; }
      var top = sc.scrollTop <= 0 && dy > 4, bot = sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 1 && dy < -4;
      if (!top && !bot) return;
      st.on = true; st.y = y; dy = 0; st.el.classList.remove('springback');
    }
    st.d = resist(dy);
    if ((st.d > 0 && sc.scrollTop > 0) || (st.d < 0 && sc.scrollTop + sc.clientHeight < sc.scrollHeight - 1)) st.d = 0;
    st.el.style.transform = st.d ? 'translateY(' + st.d.toFixed(1) + 'px)' : '';
  }, { passive: true });
  function letGo() {
    if (!st) return; var el = st.el, was = st.on && st.d; st = null;
    if (!was) return;
    el.classList.add('springback'); el.style.transform = '';
    setTimeout(function () { el.classList.remove('springback'); }, 480);
  }
  main.addEventListener('touchend', letGo, { passive: true });
  main.addEventListener('touchcancel', letGo, { passive: true });

  // ---------- drawing ----------
  function render() {
    $('proj').textContent = (S.proj.project.code || S.proj.project.name || '') + ' ▾'; meSquare();
    $('find').classList.toggle('on', S.view === 'findall');
    var was = S.shown; S.shown = S.view; document.body.classList.toggle('inday', S.view === 'day');   // 2.28: a day has one header
    if (S.view === 'day') renderDay();  else if (S.view === 'dayprint') renderDayPrint(); else if (S.view === 'findall') renderFindAll(); else if (S.view === 'evidence') renderEvidence(); else if (S.view === 'recap') renderRecap(); else renderDays();
    if (was && was !== S.view) slide(S.view === 'days' || (S.view === 'day' && was === 'dayprint') ? 'back' : 'fwd');
    stretchable();
    sync(); toastPlace();
  }
  // Motion (1.3): a screen slides in from the right going in, from the left coming back; quick, no bounce, and none at
  // all if the phone asks for reduced motion. A short buzz on send and ship (Android; iPhone doesn't let web apps buzz).
  var MOTION = !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  function slide(dir) { if (!MOTION) return; main.classList.remove('in-fwd', 'in-back'); void main.offsetWidth; main.classList.add('in-' + dir); }
  main.addEventListener('animationend', function (ev) { if (ev.target === main) main.classList.remove('in-fwd', 'in-back'); });
  function buzz(p) { try { if (MOTION && navigator.vibrate) navigator.vibrate(p); } catch (e) { /* no buzz here */ } }

  // ---------- Back (1.1) ----------
  // The phone's Back steps through the app: it closes a sheet, an edit or the day's search first, then takes you from a day
  // (or search) to the days. On the days, Back once says "Press back again to leave"; a second Back leaves. Each open layer
  // is one history entry above a guard entry; sync() keeps the count in step with what's open after every draw.
  var H = { n: 0, guard: false, skip: 0, leaving: null };
  function layers() { return (S.view !== 'days' ? 1 : 0) + (S.view === 'dayprint' ? 1 : 0) + (sheetOpen() ? 1 : 0) + (S.view === 'day' && S.edit ? 1 : 0) + (S.view === 'day' && S.findOpen ? 1 : 0) + (S.view === 'evidence' && S.evItp ? 1 : 0) + (viewerOpen() ? 1 : 0) + (S.view === 'days' && S.openAct ? 1 : 0); }
  function sync() {
    if (!H.ready) return;
    if (!H.guard) { history.pushState({ walk: 'guard' }, ''); H.guard = true; }
    var want = layers();
    while (H.n < want) { history.pushState({ walk: 'layer' }, ''); H.n++; }
    if (H.n > want) { H.skip++; history.go(want - H.n); H.n = want; }
  }
  function closeTop() {
    if (viewerOpen()) { closeViewer(); return; }
    if (sheetOpen()) { hideSheet(); return; }
    if (S.view === 'days' && S.openAct) { setOpenAct(null); return; }
    if (S.view === 'evidence' && S.evItp) { S.evItp = null; S.evLine = null; renderEvidence(); slide('back'); return; }
    if (S.view === 'day' && S.edit) { S.edit = null; S.as = null; renderDay(); return; }
    if (S.view === 'day' && S.findOpen) { S.findOpen = false; S.find = ''; renderDay(); return; }
    if (S.view === 'dayprint') { S.view = 'day'; render(); return; }
    if (S.view === 'day' && S.inspId) { var ai = inspAct(); var bx = $('box'); if (ai && bx && bx.value.trim()) S.draft = ''; if (ai) inspSave(ai); S.inspId = null; S.inspCur = null; S.view = 'days'; render(); slide('back'); return; }   // paused: Carry on picks it up
    if (S.view !== 'days') { S.view = 'days'; S.edit = null; S.findOpen = false; S.find = ''; render(); }
  }
  window.addEventListener('popstate', function () {
    if (H.skip) { H.skip--; return; }
    if (H.n > 0) { H.n--; closeTop(); sync(); return; }
    // the guard went: one more Back leaves the app
    H.guard = false; toast('Press back again to leave');
    clearTimeout(H.leaving); H.leaving = setTimeout(function () { if (!H.guard) { history.pushState({ walk: 'guard' }, ''); H.guard = true; } }, 2600);
  });
  function openDay(d) { wxFetch(); S.openAct = null; S.dfl = 'all'; S.view = 'day'; S.day = d; S.find = ''; S.findOpen = false; S.edit = null; S.as = null; render(); }

  document.addEventListener('click', async function (ev) {
    var pac = ev.target.closest && ev.target.closest('.pa-sw');
    if (pac) {   // an action card (2.18): tap opens or closes it; its buttons are Done and Pass on
      if (Date.now() - swipedAt < 350) return;
      var ig = ev.target.closest('[data-inspgo]'); if (ig) { buzz(8); openInsp(ig.dataset.inspgo); return; }   // Start check / Carry on (2.32)
      var pb = ev.target.closest('.pa-d button'), pid = pac.dataset.pid;
      if (pb) { if (pb.dataset.pa === 'done') { pac.classList.remove('open'); packMark(pid); } else passSheet(pid); return; }
      if (ev.target.closest('.pa-d')) return;
      setOpenAct(S.openAct === pid ? null : pid); sync(); buzz(6); return;
    }
    var owc = ev.target.closest && ev.target.closest('[data-owchase]'); if (owc) { oweChase(owc.dataset.owchase); return; }
    var owd = ev.target.closest && ev.target.closest('[data-owdone]'); if (owd) { S.owItem = null; packMark(owd.dataset.owdone); return; }
    var owh = ev.target.closest && ev.target.closest('[data-owp]'); if (owh) { setOwOpen(S.owOpen === owh.dataset.owp ? null : owh.dataset.owp); buzz(6); return; }
    var owi = ev.target.closest && ev.target.closest('.ow-sw:not(.ow-other)'); if (owi && !ev.target.closest('a')) { if (Date.now() - swipedAt < 350) return; setOwItem(S.owItem === owi.dataset.oid ? null : owi.dataset.oid); buzz(4); return; }
    var ip = ev.target.closest && ev.target.closest('[data-inph]'); if (ip && inspLive()) { var aa = inspLive(), ss = S.inspSt[aa.id]; showPhotos(ss.photos.map(function (src) { return { src: src, e: { text: aa.insp.name } }; }), +ip.dataset.inph); return; }
    var ir = ev.target.closest && ev.target.closest('[data-inre]'); if (ir && inspLive()) {   // a tap on one of your answers: ask it again, your answer in the box to change
      var a2 = inspLive(), i2 = +ir.dataset.inre, y2 = S.inspSt[a2.id].items[i2]; S.inspCur = i2; S.inspRe = i2; inspPaint(true); var bx = $('box'); if (bx) { bx.value = y2 && y2.raw ? y2.raw : ''; grow(); reads(); try { bx.focus({ preventScroll: true }); } catch (e) { /* fine */ } } buzz(4); return; }
    var dfb = ev.target.closest && ev.target.closest('[data-dfl]');
    if (dfb) { S.dfl = dfb.dataset.dfl; renderDay(); buzz(4); return; }   // the day's filters (2.28)
    var t = ev.target.closest('button, [data-day], [data-e], [data-jump], [data-put], [data-line], [data-me], [data-filter], [data-fix]');
    if (t && t.dataset.ins != null) { var bi = $('box'); if (!bi) return; var cur = bi.value; bi.value = /^\w+\.$/.test(t.dataset.ins.trim()) ? t.dataset.ins + cur.replace(/^\s+/, '') : cur.replace(/\s*$/, '') + (cur.trim() ? ' ' : '') + t.dataset.ins.replace(/^\s+/, ''); S.draft = bi.value; bi.focus(); bi.setSelectionRange(bi.value.length, bi.value.length); grow(); reads(); buzz(4); return; }
    if (t && t.dataset.ev) { S.evItp = t.dataset.ev; S.evLine = null; renderEvidence(); slide('fwd'); sync(); return; }
    if (t && t.dataset.evl) { S.evLine = S.evLine === t.dataset.evl ? null : t.dataset.evl; renderEvidence(); return; }
    if (t && t.dataset.p0why) { S.p0Why = t.dataset.p0why; document.querySelectorAll('[data-p0why]').forEach(function (o) { o.classList.toggle('on', o === t); }); $('p0-other').hidden = S.p0Why !== 'Other'; return; }
    if (t && t.dataset.passto) { var pp = S.passFor; S.passFor = null; closeSheet(); if (pp) packMark(pp, t.dataset.passto); return; }
    if (t && t.dataset.ph != null) { S.viewBin = false; viewer(+t.dataset.ph); return; }
    var lph = ev.target.closest && ev.target.closest('[data-lph]');
    if (lph && !(S.edit && lph.closest('[data-e="' + S.edit + '"]'))) {   // a line's photo: full screen, not edit
      var lp = lph.dataset.lph.split('|'), le = S.entries.filter(function (x) { return x.id === lp[0]; })[0];
      if (le) { ev.preventDefault(); showPhotos(pics(le).map(function (src) { return { src: src, e: le }; }), +lp[1]); return; }
    }
    if (t && t.dataset.tph != null) { showPhotos(S.photos.map(function (src) { return { src: src, e: {} }; }), +t.dataset.tph, true); return; }
    if (!t) { if (ev.target.id === 'sheet') closeSheet(); return; }
    if (t.id === 'more' || t.id === 'proj') { settings(); return; }
    if (t.id === 'cxchip' || t.id === 'cxband') { cxSheet(); return; }
    if (t.id === 'find') { S.view = S.view === 'findall' ? 'days' : 'findall'; render(); return; }
    if (t.dataset.day) { openDay(t.dataset.day); return; }
    if (t.dataset.put) { var b = $('box'), v = b.value, pos = b.selectionStart || v.length, i = v.lastIndexOf('@', pos - 1); b.value = v.slice(0, i + 1) + t.dataset.put + ' ' + v.slice(pos); b.focus(); var np = i + 2 + t.dataset.put.length; b.setSelectionRange(np, np); S.draft = b.value; reads(); return; }
    if (t.dataset.line) { var bl = $('box'), vl = bl.value, pl2 = bl.selectionStart || vl.length, head2 = vl.slice(0, pl2).replace(/\d[\d.]*$/, ''); bl.value = head2 + t.dataset.line + ' ' + vl.slice(pl2); var np2 = head2.length + t.dataset.line.length + 1; bl.focus(); bl.setSelectionRange(np2, np2); S.draft = bl.value; reads(); return; }
    if (t.dataset.e) {
      var e = S.entries.filter(function (x) { return x.id === t.dataset.e; })[0]; if (!e) return;
      if (sheetOpen()) { hideSheet(); if (S.view !== 'day' || S.day !== e.day) openDay(e.day); }
      if (S.find) { S.find = ''; S.findOpen = false; renderDay(); var el = document.querySelector('[data-e="' + e.id + '"]'); if (el) { el.scrollIntoView({ block: 'center' }); el.classList.add('sel'); setTimeout(function () { el.classList.remove('sel'); }, 1400); } return; }
      S.edit = e.id; S.photos = pics(e).slice(); S.as = e.type; renderDay(); var bx = $('box'); bx.focus(); return;
    }
    if (t.dataset.jump) { var j = S.entries.filter(function (x) { return x.id === t.dataset.jump; })[0]; if (!j) return; openDay(j.day); var el2 = document.querySelector('[data-e="' + j.id + '"]'); if (el2) { el2.scrollIntoView({ block: 'center' }); el2.classList.add('sel'); setTimeout(function () { el2.classList.remove('sel'); }, 1400); } return; }
    if (t.dataset.me) { var pp = (S.proj.people || []).filter(function (x) { return x.handle === t.dataset.me; })[0]; S.me = { name: pp.name, handle: pp.handle }; await kvSet('me:' + S.proj.project.id, S.me); meSquare(); await loadCx(); closeSheet(); toast('You’re ' + pp.name + '.'); render(); S.pack = null; packsLoad(true); return; }
    if (t.dataset.forget != null) { forgetJob((S.jobsAll || [])[+t.dataset.forget]); return; }   // 2.36
    if (t.dataset.job != null) { var jb = (S.jobsAll || S.jobsFound || [])[+t.dataset.job]; S.jobsFound = null; if (jb) { await kvSet('jobPin', jb.project.id); if (S.proj && !S.proj.demo && S.proj.project.id === jb.project.id) { closeSheet(); return; } await takeProject(jb); } return; }
    if (t.dataset.filter) { S.filter = t.dataset.filter; renderFindAll(); return; }
    if (t.dataset.fix) { closeSheet(); var fx = S.entries.filter(function (x) { return x.id === t.dataset.fix; })[0]; openDay(fx.day); S.edit = fx.id; S.as = 'flowon'; renderDay(); var bb = $('box'); bb.value = (fx.raw || fx.text) + ' ; '; bb.focus(); reads(); return; }
    var act = t.dataset.act;
    if (!act) return;
    if (act === 'today') openDay(today());
    else if (act === 'back') { if ((S.view === 'evidence' && S.evItp) || S.view === 'dayprint') { history.back(); return; } if (S.inspId) { var ai0 = inspAct(); if (ai0) inspSave(ai0); S.inspId = null; S.inspCur = null; }   /* an inspection pauses: Carry on picks it up */ S.view = 'days'; S.edit = null; render(); }
    else if (act === 'daymore') { sheet('<div class="grip"></div><h2>' + esc(dayLabel(S.day)) + '</h2><div class="list"><button type="button" data-act="compileday"><span class="lt"><b>Compile this day</b><span>The Field Notes page for this day, to read, sign or share</span></span></button><button type="button" data-act="opensettings"><span class="lt"><b>Settings</b><span>' + esc(S.proj.project.name) + ': project, you, actions, weather</span></span></button></div>'); }
    else if (act === 'opensettings') { hideSheet(function () { settings(); }); }
    else if (act === 'compileday') { var toPrint = function () { S.edit = null; S.findOpen = false; S.find = ''; S.view = 'dayprint'; render(); }; if (sheetOpen()) hideSheet(toPrint); else toPrint(); }
    else if (act === 'evidence') { S.view = 'evidence'; S.evItp = null; S.evLine = null; render(); }
    else if (act === 'recap') { S.view = 'recap'; render(); }
    else if (act === 'closesheet') { S.passFor = null; closeSheet(); }
    else if (act === 'print') { var was = document.title; document.title = pdfName(S.day); var back = function () { document.title = was; window.removeEventListener('afterprint', back); }; window.addEventListener('afterprint', back); window.print(); }   // 2.31.1: the PDF named like BTC's
    else if (act === 'shareev') shareEvidence();
    else if (act === 'vclose') history.back();
    else if (act === 'vprev' || act === 'vnext') { var nn = (S.evPhotos || []).length; if (nn) viewer((S.viewAt + (act === 'vnext' ? 1 : nn - 1)) % nn); }
    else if (act === 'undo') { var u = toastUndo; toastUndo = null; hideToast(); if (u) { await u.fn(); toast('Undone'); } }
    else if (act === 'closesheet') closeSheet();
    else if (act === 'clearold') clearOld();
    else if (act === 'wxdetail') wxDetail();
    else if (act === 'wxset') wxSettings();
    else if (act === 'cxset') cxSheet();
    else if (act === 'cxon') setCx(true);
    else if (act === 'cxoff') setCx(false);
    else if (act === 'pkset') { packsSettings(); pushKeep(true).then(function () { if (sheetOpen() && $('sheet').querySelector('.pushsw')) packsSettings(); }); }
    else if (act === 'pushon') { if (await pushOn()) packsSettings(); }
    else if (act === 'pushoff') { await pushOff(); packsSettings(); }
    else if (act === 'pushtest') { await pushTest(); }
    else if (act === 'jobs') { S.jobsEdit = false; if (S.proj && S.proj.demo && !dropReady(S.packCfg)) packsSettings(); else jobsSheet(); }
    else if (act === 'jobsedit') { S.jobsEdit = !S.jobsEdit; buzz(6); jobsSheet(); }
    else if (act === 'jobcheck') { toast('Looking for your job in BTC…'); await projSync(true); if (sheetOpen()) jobsSheet(); }
    else if (act === 'howto') howTo();
    else if (act === 'packall') { S.packAll = !S.packAll; renderDays(); }
    else if (act === 'owclose') { S.owOpen = null; S.owItem = null; renderDays(); }
    else if (act === 'pksave') {
      var c0 = (await kvGet('packs')) || {}, k0 = ($('pk-key') || {}).value || '', p0 = (($('pk-pass') || {}).value || '').trim();
      k0 = k0.trim(); if (k0) { if (!/^(github_pat_|ghp_)[A-Za-z0-9_]{20,}$/.test(k0)) { toast('That doesn’t look like a GitHub key (github_pat_…).', true); return; } c0.key = k0; }
      var cu0 = (($('pk-cfurl') || {}).value || '').trim(), ck0 = (($('pk-cfkey') || {}).value || '').trim(), rt0 = ($('pk-route') || {}).value || 'github';
      c0.cf = c0.cf || {}; c0.cf.url = cu0; if (ck0) c0.cf.key = ck0; c0.route = rt0;
      if (rt0 !== 'github' && !(c0.cf.url && c0.cf.key)) { toast('Put in the Worker address and the Cloudflare key, or send through GitHub only.', true); return; }
      if (rt0 !== 'cf' && !c0.key) { toast('This needs the GitHub key too (or pick Cloudflare only).', true); return; }
      if (!p0) { toast('The team password is needed.', true); return; }
      if (rt0 !== 'github') { try { await cfDrop(c0).ping(); } catch (e) { toast('Cloudflare: ' + e.message + '. Check the address and key.', true); return; } }
      c0.pass = p0; await kvSet('packs', c0); S.packCfg = c0; closeSheet(); toast('Getting your job from BTC…'); await projSync(true); if (!S.me || S.proj.demo) return; await packsLoad(false); if (S.pack && !S.packErr) toast(packList().length + ' open for you');
    }
    else if (act === 'wxon') { S.wx = Object.assign(S.wx || {}, { on: true, acceptedAt: new Date().toISOString() }); await kvSet('wx', S.wx); wxSettings(); if (!siteLoc()) toast('Now set the site location: tap “Use where this phone is now” on site.'); else wxFetch(true); }
    else if (act === 'wxtry') { if (!navigator.onLine) { toast('No signal: try again when you have some.', true); return; } toast('Getting the forecast…'); var okw = await wxFetch(true); wxSettings(); toast(okw ? 'Forecast in. ' + (Object.keys(S.wxOwed || {}).length ? 'It goes to BTC with Close Day.' : 'BTC has it.') : (S.wx.err || 'No forecast') + '.', !okw); }
    else if (act === 'wxoff') { S.wx.on = false; await kvSet('wx', S.wx); wxSettings(); }
    else if (act === 'wxhere') {
      if (!navigator.geolocation) { toast('This phone can’t share its location here.', true); return; }
      navigator.geolocation.getCurrentPosition(async function (pos) { S.wx = Object.assign(S.wx || {}, { loc: { lat: +pos.coords.latitude.toFixed(4), lon: +pos.coords.longitude.toFixed(4) }, at: 0 }); await kvSet('wx', S.wx); wxSettings(); toast('Site location set.'); wxFetch(true); },
        function () { toast('No location: allow it for BTC Walk in the phone’s settings, then try again.', true); }, { enableHighAccuracy: false, timeout: 15000 });
    }
    else if (act === 'update') doUpdate();
    else if (act === 'checkupd') { closeSheet(); checkUpdate(true); }
    else if (act === 'earlier') { S.showEarlier = true; renderDays(); }
    else if (act === 'ship') { var oc = toClose(daysOf(), today()); closeDaySheet(oc.length ? oc[0].day : today()); }
    else if (act === 'stopyes' || act === 'stopno') { var sr = S.stopRes; S.stopRes = null; closeSheet(); if (sr) sr(act === 'stopyes' ? 0 : 1); }
    else if (act === 'p0done') {
      var pw = S.p0Why === 'Other' ? ($('p0-other').value.trim() ? 'Other: ' + $('p0-other').value.trim() : '') : S.p0Why, pl = $('p0-l').value.trim();
      if (!pw) { toast('Pick why it got to P0.', true); return; } if (!pl) { toast('Say what would have caught it earlier: it’s the lesson.', true); $('p0-l').focus(); return; }
      var pid0 = S.p0For; S.p0For = null; closeSheet(); packMark(pid0, null, { why: pw, lesson: pl, notStop: $('p0-ns') ? $('p0-ns').checked : false });
    }
    else if (act === 'closedinfo') toast('Closed and in BTC. A change you make now goes by itself' + ((S.closed || {})[today()] ? ' and your reviewer signs again' : '') + '.');
    else if (act === 'closeday') { closeSheet(); closeDaySheet(t.dataset.v || today()); }
    else if (act === 'sendnow') { closeSheet(); var sn = daysOf().filter(function (d) { return d.unshipped; }); if (!sn.length) { toast('Nothing new to send: BTC has it all.'); return; } S.shipPick = {}; sn.forEach(function (d) { S.shipPick[d.day] = true; }); await doShip({ quiet: true, why: 'now' }); }
    else if (act === 'closeprev') { closeSheet(); S.day = t.dataset.v; S.view = 'dayprint'; S.fromClose = true; render(); }
    else if (act === 'doclose') doClose(t.dataset.v);
    else if (act === 'sigset') sigSheet();
    else if (act === 'sigclear') sigSheet();
    else if (act === 'sigphoto') $('sig-in').click();
    else if (act === 'sigsave') { if (!S.sigInked) { toast('Sign in the box first, or use a photo.', true); return; } try { S.sig = inkOnly($('sig-pad')); } catch (e) { toast(e.message, true); return; } await kvSet('sig', S.sig); toast('Signature saved.'); if (S.view === 'days' && !(S.closed || {})[today()]) closeDaySheet(today()); else closeSheet(); }
    else if (act === 'doship') doShip();
    else if (act === 'send') send();
    else if (act === 'photo') $('photo-in').click();   // the camera, straight away
    else if (act === 'pics') $('pics-in').click();     // several from the phone's photos (1.9)
    else if (act === 'nophoto') { S.photos.splice(+t.dataset.i || 0, 1); renderDay(); }
    else if (act === 'vbin') {   // take a photo off the line you're writing (2.5), with Undo
      var bi2 = S.viewAt, gone = S.photos[bi2]; if (gone == null) return;
      S.photos.splice(bi2, 1); history.back(); renderDay(); buzz(8);
      toast('Photo taken off', false, { label: 'Undo', fn: function () { S.photos.splice(Math.min(bi2, S.photos.length), 0, gone); if (S.view === 'day') renderDay(); } });
    }
    else if (act === 'findday') { S.findOpen = !S.findOpen; if (!S.findOpen) S.find = ''; renderDay(); var fd = $('find-day'); if (fd) fd.focus(); }
    else if (act === 'flip') { var bf = $('box'); if (bf) { bf.value = flipText(bf.value); S.draft = bf.value; bf.focus(); reads(); } }
    else if (act === 'as') { var cur = $('box') ? (S.as || parse($('box').value, S.day).type) : 'note', cy = cycle(); S.as = cy[(cy.indexOf(cur) + 1) % cy.length]; reads(); }
    else if (act === 'lastline') { var bx2 = $('box'); bx2.value = bx2.value.replace(/\s*$/, '') + ' @' + S.lastLine.itp + ' ' + S.lastLine.line; S.draft = bx2.value; bx2.focus(); reads(); }
    else if (act === 'unloc') { S.loc = null; await kvSet('loc', null); renderDay(); }
    else if (act === 'cancel') { S.edit = null; S.as = null; S.photos = []; renderDay(); }
    else if (act === 'delete') { var dl = S.edit; var gel = document.querySelector('[data-e="' + dl + '"]'); if (gel && MOTION) { gel.style.height = gel.offsetHeight + 'px'; void gel.offsetWidth; gel.classList.add('gone'); await new Promise(function (r) { setTimeout(r, 200); }); } var dx = S.entries.filter(function (x) { return x.id === dl; })[0]; S.entries = S.entries.filter(function (x) { return x.id !== dl; }); await delEntry(dl);
      if (dx && dx.shippedAt) { S.gone = (S.gone || []).concat([{ id: dl, day: dx.day }]); await kvSet('gone:' + S.proj.project.id, S.gone); S.lastEdit = Date.now(); }   // shipped already: BTC takes it out next ship
      S.edit = null; S.photos = []; renderDay(); buzz(6);
      toast(dx && dx.shippedAt ? (closedDay(dx.day) ? 'Deleted. It comes out of BTC by itself.' : 'Deleted. It’s out of BTC when you close the day.') : 'Deleted', false, dx ? { label: 'Undo', fn: async function () {
        S.entries.push(dx); await putEntry(dx);
        if (dx.shippedAt) { S.gone = (S.gone || []).filter(function (g) { return g.id !== dx.id; }); await kvSet('gone:' + S.proj.project.id, S.gone); }
        if (S.view === 'day') renderDay();
      } } : null); }
    else if (act === 'load') $('proj-in').click();
    else if (act === 'inspend') inspEnd();
    else if (act === 'inspview') inspView();
    else if (act === 'inspendask') inspEndAsk();
    else if (act === 'me') pickMe();
    else if (act === 'demo') useDemo();
  });
  $('sheet').addEventListener('click', function (ev) { if (ev.target.id === 'sheet') closeSheet(); });
  async function addPics() {
    var fs = Array.prototype.slice.call(this.files || []); this.value = ''; if (!fs.length) return;
    var room = MAXPICS - S.photos.length, bad = 0, keep = S.edit ? null : ($('box') || {}).value;
    if (fs.length > room) toast('Up to ' + MAXPICS + ' photos on a line; the first ' + Math.max(room, 0) + ' are in.', true);
    for (var i = 0; i < Math.min(fs.length, room); i++) { try { S.photos.push(await shrink(fs[i])); } catch (e) { bad++; } }
    if (keep != null) S.draft = keep;
    if (S.photos.length) buzz(6);
    renderDay(); var b = $('box'); if (b) b.focus();
    if (bad) toast(bad === 1 ? 'Could not use one of those photos.' : 'Could not use ' + bad + ' of those photos.', true);
  }
  $('photo-in').addEventListener('change', addPics);
  $('pics-in').addEventListener('change', addPics);
  $('proj-in').addEventListener('change', function () { var f = this.files && this.files[0]; this.value = ''; if (f) loadProjectFile(f); });

  // Keyboard down: iPhone can leave the page scrolled up under the status bar; put it back (1.9).
  document.addEventListener('focusout', function () { setTimeout(function () { var a = document.activeElement; if (!a || !/^(TEXTAREA|INPUT)$/.test(a.tagName)) { if (window.scrollY || document.documentElement.scrollTop) window.scrollTo(0, 0); } }, 120); });
  if (window.visualViewport) window.visualViewport.addEventListener('resize', function () { if (window.visualViewport.height >= window.innerHeight - 1 && window.scrollY) window.scrollTo(0, 0); });

  // ---------- updates (2.0.1) ----------
  // Each time the app opens or comes back on screen (and every 10 minutes while it's open) it asks for version.json,
  // straight from the site (never a saved copy). A newer version shows a bar: tap to update. Your lines are in the
  // phone's storage, not in the app's files, so updating never touches them. version.json changes with VERSION.
  var upd = { seen: '', at: 0 };
  async function checkUpdate(force) {
    if (!force && Date.now() - upd.at < 60000) return; upd.at = Date.now();
    try {
      var r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) return;
      var v = (await r.json()).v;
      if (v && v !== VERSION) showUpdate(v); else if (force) toast('You’re on the newest: BTC Walk ' + VERSION + '.');
    } catch (e) { if (force) toast('No signal: can’t check for an update now.', true); }
  }
  function showUpdate(v) {
    upd.seen = v; var b = $('upd');
    if (!b) { b = document.createElement('button'); b.type = 'button'; b.id = 'upd'; b.className = 'upd'; b.dataset.act = 'update'; document.body.insertBefore(b, document.body.firstChild); }
    b.innerHTML = '<span>New version ' + esc(v) + '</span><b>Tap to update</b>';
  }
  async function doUpdate() {
    var b = $('upd'); if (b) b.innerHTML = '<span>Updating…</span>';
    try {
      if (navigator.serviceWorker) { var reg = await navigator.serviceWorker.getRegistration(); if (reg) await reg.update(); }
      if (window.caches) { var ks = await caches.keys(); await Promise.all(ks.filter(function (k) { return !/-fonts$/.test(k); }).map(function (k) { return caches.delete(k); })); }
    } catch (e) { /* reload anyway */ }
    location.reload();
  }
  // ---------- Wings Friday (2.20, an Easter egg) ----------
  // Every Friday from 11:00 one person in the M&E team is drawn to buy everyone chicken wings, in either mode. The draw is
  // worked out from the week and the team's initials, so every phone and PC gets the same person: BTC's top bar has the
  // same code (wingsPick), kept in step by hand. Nobody pays twice before everyone has paid once. Shown once per Friday to
  // people in M&E (and All teams); a job without teams draws from everyone. Not in the demo. BTCWalk.wings(true) shows it now.
  function wingsHash(t) { var h = 2166136261; for (var i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function wingsRand(a) { return function () { a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function wingsPick(pool, day) {   // pool: initials; day: 'YYYY-MM-DD' (a Friday)
    pool = pool.map(function (x) { return String(x).toUpperCase(); }).filter(function (x, i, a) { return x && a.indexOf(x) === i; }).sort();
    if (!pool.length) return '';
    var d = day.split('-'), w = Math.round((Date.UTC(+d[0], +d[1] - 1, +d[2]) - Date.UTC(2026, 0, 2)) / 6048e5), n = pool.length;
    var round = Math.floor(w / n), r = wingsRand(wingsHash('wings|' + round + '|' + pool.join(','))), o = pool.slice();
    for (var i = o.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = o[i]; o[i] = o[j]; o[j] = t; }
    return o[((w % n) + n) % n];
  }
  function wingsCheck(force) {
    if (!force) return;   // 2.38 (Darath 10 Dec): turned off; it never shows by itself. BTCWalk.wings(true) still shows it.
    try {
      var p = S.proj; if (!p || (p.demo && !force) || !S.me) return;
      var now = new Date(), day = today();
      if (!force && (now.getDay() !== 5 || now.getHours() < 11)) return;
      if (!force && localStorage.getItem('btc.wings:' + p.project.id) === day) return;
      var ts = p.teams || [], first = ts[0] ? ts[0].id : '';
      var mE = ts.length ? ts.filter(function (t) { return /^m\s*&?\s*e$/i.test(String(t.name).trim()) || t.id === 'me'; })[0] || ts.filter(function (t) { return (t.apps || []).indexOf('commission') >= 0; })[0] || null : null;
      var people = (p.people || []).filter(function (x) { return x.team !== false; });
      var inM = function (x) { return !ts.length || (x.group || first) === (mE && mE.id); };
      var pool = people.filter(function (x) { return x.group !== 'all' && inM(x); }).map(function (x) { return x.handle; });
      var mine = people.filter(function (x) { return x.handle === S.me.handle; })[0];
      if (!pool.length || (ts.length && !mE) || (!force && !(mine && (mine.group === 'all' || inM(mine))))) return;
      var who = wingsPick(pool, day), w = people.filter(function (x) { return String(x.handle).toUpperCase() === who; })[0] || { handle: who, name: who };
      try { localStorage.setItem('btc.wings:' + p.project.id, day); } catch (e) { /* fine */ }
      wingsShow(w, who === String(S.me.handle).toUpperCase());
    } catch (e) { /* an Easter egg never gets in the way */ }
  }
  function wingsShow(w, you) {
    if ($('wings')) return;
    var nm = esc(w.name || w.handle), first = esc(String(w.name || w.handle).split(' ')[0]), cols = ['#FFB020', '#FF6A3D', '#3DDC84', '#5CB8FF', '#B595FF', '#F2F4F5'], conf = '';
    for (var k = 0; k < 46; k++) conf += '<i style="left:' + Math.round(Math.random() * 100) + '%;background:' + cols[k % cols.length] + ';animation-duration:' + (1.6 + Math.random() * 1.8).toFixed(2) + 's;animation-delay:' + (Math.random() * .6).toFixed(2) + 's"></i>';
    var ov = document.createElement('div'); ov.id = 'wings'; ov.className = 'wings'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'Wings Friday');
    ov.innerHTML = '<div class="wc">' + conf + '<div class="we" aria-hidden="true">🍗</div><div class="wk">Wings Friday</div>' +
      (you ? '<h2>Congratulations, ' + first + '!</h2><p>You’re buying everyone chicken wings. Wallet out.</p><button type="button">Fine 😩</button>'
        : '<h2>Congratulations, ' + nm + '!</h2><p>' + first + ' is buying everyone chicken wings today.</p><button type="button">Ha. Cheers ' + first + '</button>') + '</div>';
    document.body.appendChild(ov); buzz([30, 60, 30, 60, 120]);
    var close = function () { ov.remove(); };
    ov.querySelector('button').onclick = close; ov.addEventListener('click', function (e) { if (e.target === ov) close(); });
  }
  setTimeout(function () { wingsCheck(false); }, 2500);
  setInterval(function () { if (document.visibilityState === 'visible') wingsCheck(false); }, 60000);
  setInterval(function () { if (document.visibilityState === 'visible' && dropReady(S.packCfg) && navigator.onLine && S.view === 'days') packsLoad(true); }, 30000);   // your actions within 30 s while Home is open (2.30)
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') { checkUpdate(); wxFetch(); packsLoad(true); shipLater(); wingsCheck(false); pushKeep(); } });
  setInterval(function () { if (document.visibilityState === 'visible') checkUpdate(); }, 600000);

  // ---------- start ----------
  (async function start() {
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* best effort */ }
    if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(function () { /* offline cache is a bonus */ });
    var p = await kvGet('project');
    if (!p) { H.ready = true; history.replaceState({ walk: 'root' }, ''); await useDemo(); checkUpdate(); return; }
    S.proj = p; S.entries = await allEntries(p.project.id); S.newParties = (await kvGet('parties:' + p.project.id)) || [];
    S.push = (await kvGet('push')) || null; setTimeout(function () { pushKeep(true); }, 3000);   // notifications follow the job and person (2.30)
    S.me = (await kvGet('me:' + p.project.id)) || null; S.loc = (await kvGet('loc')) || null; S.lastLine = (await kvGet('lastLine:' + p.project.id)) || null; S.gone = (await kvGet('gone:' + p.project.id)) || [];
    S.wx = (await kvGet('wx')) || {};
    S.sig = (await kvGet('sig')) || ''; S.closed = (await kvGet('closed:' + p.project.id)) || {};
    await loadCx();
    H.ready = true; history.replaceState({ walk: 'root' }, ''); render();
    if (!S.me && !p.demo) pickMe();
    checkUpdate(); wxFetch(); wxRecalc(); packsLoad(true); setTimeout(shipLater, 3000);
  })();
  // Swipe back on iPhone (1.2). A Home Screen app on iPhone has no swipe-back of its own, so BTC Walk does it: start at
  // the left edge and drag right, the same steps as Back on Android. Only in the Home Screen app on iPhone (in Safari,
  // Safari's own swipe does it); on the days there's nowhere further back, so it does nothing.
  var IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var HOME = navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
  S.edgeSwipe = IOS && HOME;
  var sw = null;
  document.addEventListener('touchstart', function (ev) {
    sw = null;
    // 2.27: only from the outer sliver, never on Home (an open card closes with a tap) and never from an action card
    if (!S.edgeSwipe || S.view === 'days' || ev.touches.length !== 1 || ev.touches[0].clientX > 16 || H.n < 1 || (ev.target.closest && ev.target.closest('canvas, [data-nodrag], .pa-sw'))) return;
    sw = { x: ev.touches[0].clientX, y: ev.touches[0].clientY, dx: 0, el: sheetOpen() ? $('sheet').firstElementChild : main };
  }, { passive: true });
  document.addEventListener('touchmove', function (ev) {
    if (!sw) return;
    var t = ev.touches[0], dx = t.clientX - sw.x, dy = t.clientY - sw.y;
    if (Math.abs(dy) > 60 && Math.abs(dy) > dx) { if (sw.el) sw.el.style.transform = ''; sw = null; return; }
    sw.dx = Math.max(0, dx); if (sw.el) sw.el.style.transform = 'translateX(' + Math.min(sw.dx, 160) * 0.6 + 'px)';
  }, { passive: true });
  document.addEventListener('touchend', function () {
    if (!sw) return;
    var go = sw.dx > 70; if (sw.el) sw.el.style.transform = ''; sw = null;
    if (go && H.n > 0) history.back();
  }, { passive: true });
  document.addEventListener('touchcancel', function () { if (sw && sw.el) sw.el.style.transform = ''; sw = null; }, { passive: true });
  var sd = null;
  $('sheet').addEventListener('touchstart', function (ev) {
    var sh = $('sheet').firstElementChild; sd = null;
    if (!sh || ev.touches.length !== 1 || sw || sh.scrollTop > 0 || !sh.contains(ev.target) || ev.target.closest('canvas, [data-nodrag]')) return;   // drawing a signature never drags the sheet (2.22)
    sd = { y: ev.touches[0].clientY, dy: 0, el: sh };
  }, { passive: true });
  $('sheet').addEventListener('touchmove', function (ev) {
    if (!sd) return;
    sd.dy = Math.max(0, ev.touches[0].clientY - sd.y);
    if (sd.dy > 6) { sd.el.style.transition = 'none'; sd.el.style.transform = 'translateY(' + sd.dy + 'px)'; }
  }, { passive: true });
  $('sheet').addEventListener('touchend', function () {
    if (!sd) return;
    var el = sd.el, go = sd.dy > 110; sd = null;
    el.style.transition = ''; el.style.transform = '';
    if (go) { if (H.n > 0) history.back(); else closeSheet(); }
  }, { passive: true });
  // The keyboard (1.1): the app shrinks to the space above it instead of being pushed up. Android does it from the viewport
  // tag (interactive-widget=resizes-content); iPhone overlays the keyboard, so the app follows the visible area itself.
  if (window.visualViewport) {
    var fit = function () { var v = window.visualViewport; document.body.style.height = v.height + 'px'; document.body.style.transform = v.offsetTop ? 'translateY(' + v.offsetTop + 'px)' : ''; };
    window.visualViewport.addEventListener('resize', fit); window.visualViewport.addEventListener('scroll', fit); fit();
  }
  window.BTCWalk = { parse: parse, state: S, version: VERSION, render: function () { render(); }, loadProjectFile: loadProjectFile, wings: wingsCheck, wingsPick: wingsPick, _t: { jobsFromDrop: jobsFromDrop, jobsSheet: jobsSheet, foldOldCopies: foldOldCopies, inspWarm: inspWarm, render: render, kvSet: kvSet, kvGet: kvGet, readReply: readReply, sizeOf: sizeOf } };
})();
