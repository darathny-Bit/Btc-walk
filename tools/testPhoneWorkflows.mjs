// testPhoneWorkflows: a test agent that uses BTC Walk the way an engineer does on site, on the phones people carry, and
// flags any UI that looks wrong while it works: words spilling out of their box or cut off, text covered by something
// else, text too faint or too small, buttons too small for a thumb, words jammed against the screen edge, too many bright
// things on one screen, sheets running off the screen, a page that scrolls sideways, and any script error.
// It walks real workflows in the demo job (Dragon WWTP): Home and Your actions (open, swipe done, Undo, pass on),
// Settings and each of its pages, writing a day (a note, an action with chips, a clash, the @ list, an ITP line with
// photos, the keyboard up), editing and deleting a line with Undo, the photo viewer, searching a day and every day,
// a day's page, the week, Evidence, closing a day with a signature, a P0, and Commissioning mode.
//
// Run from the btc-walk folder with a local server (python3 -m http.server 8767), then
//   node tools/testPhoneWorkflows.mjs [phone]      phone: se iphone promax galaxy pixel | all (default)
// Screenshots (the whole screen) and the report go to /tmp/testPhoneWorkflows/<phone>/ (report.json, one PNG per step).
// Needs Playwright and Chrome (PLAYWRIGHT=/path/to/playwright/index.mjs CHROME=/usr/bin/google-chrome).
import { mkdirSync, writeFileSync } from 'node:fs';
const PW = process.env.PLAYWRIGHT || '/opt/npm-tools/node_modules/playwright/index.mjs';
const { chromium } = await import(PW);
const BASE = process.env.WALK_URL || 'http://127.0.0.1:8767/index.html';
const IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const AND = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const PHONES = {
  se: { width: 375, height: 667, dpr: 2, ua: IOS, kb: 260 },         // iPhone SE: the smallest screen still sold
  iphone: { width: 393, height: 852, dpr: 3, ua: IOS, kb: 336 },     // iPhone 15 / 16
  promax: { width: 430, height: 932, dpr: 3, ua: IOS, kb: 346 },     // iPhone Pro Max
  galaxy: { width: 360, height: 780, dpr: 3, ua: AND, kb: 300 },     // a Galaxy A, the common Android
  pixel: { width: 412, height: 915, dpr: 2.625, ua: AND, kb: 320 },  // Pixel 7
};
const which = process.argv[2] || 'all';
const list = which === 'all' ? Object.keys(PHONES) : which.split(',');

// ---- what looks wrong, measured on the screen as it is now ----
const CHECK = () => {
  const out = [], W = innerWidth, H = innerHeight, S_VIEW = () => (window.BTCWalk && window.BTCWalk.state.view) || '';
  const sheetEl = document.querySelector('#sheet:not([hidden]) .sheet, #sheet:not([hidden]) > div'), viewer = document.querySelector('.viewer:not([hidden]), #viewer:not([hidden])');
  const layer = viewer || (sheetEl && !document.getElementById('sheet').classList.contains('out') ? document.getElementById('sheet') : null);
  const shown = (e) => { const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || r.bottom < 0 || r.top > H || r.right < 0 || r.left > W) return false; for (let n = e; n && n !== document.body; n = n.parentElement) { const s = getComputedStyle(n); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity < 0.05) return false; } return true; };
  const opac = (e) => { let o = 1; for (let n = e; n; n = n.parentElement) o *= +getComputedStyle(n).opacity; return o; };
  const rgb = (c) => { c = String(c); const m = c.match(/[\d.]+/g); if (!m || m.length < 3) return null; const k = /^color\(srgb/.test(c) ? 255 : 1; return { r: +m[0] * k, g: +m[1] * k, b: +m[2] * k, a: m[3] == null ? 1 : +m[3] }; };
  const L = (c) => { const f = (v) => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(c.r) + .7152 * f(c.g) + .0722 * f(c.b); };
  const media = (e) => !!e.closest('img,video,canvas,svg,.paper,.pa-bg,.ow-bg,[data-paper]');   // the day's page is paper, printed as it is; a card's swipe colours sit under it on purpose
  // the colour under an element: blend see-through backgrounds down to the first solid one
  const bgOf = (e) => { const stack = []; for (let n = e; n; n = n.parentElement) { const s = getComputedStyle(n); if (s.backgroundImage !== 'none' && n !== e && !/gradient/.test(s.backgroundImage)) return null; const c = rgb(s.backgroundColor); if (c && c.a > 0) { stack.push(c); if (c.a > 0.95) break; } } let base = { r: 0, g: 0, b: 0 }; for (let i = stack.length - 1; i >= 0; i--) { const c = stack[i]; base = { r: c.r * c.a + base.r * (1 - c.a), g: c.g * c.a + base.g * (1 - c.a), b: c.b * c.a + base.b * (1 - c.a) }; } return base; };
  const name = (e) => { const c = typeof e.className === 'string' ? e.className.trim().split(/\s+/).slice(0, 2).join('.') : ''; return (e.id ? '#' + e.id : e.tagName.toLowerCase() + (c ? '.' + c : '')) + ' “' + (e.innerText || e.value || e.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 40) + '”'; };
  if (document.documentElement.scrollWidth > W + 1 || document.body.scrollWidth > W + 1) out.push({ k: 'sideways', t: 'the screen scrolls sideways by ' + (Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - W) + 'px' });
  const seen = new Set();
  const add = (k, e, t) => { const key = k + name(e); if (seen.has(key) || out.length > 60) return; seen.add(key); out.push({ k, t: t + ': ' + name(e) }); };
  // only what the person can see and reach: with a sheet or the photo viewer up, what's inside it
  const els = [...document.querySelectorAll('body *')].filter((e) => shown(e) && !media(e) && (!layer || layer.contains(e) || e.closest('#toast')));
  const scroller = (e) => { for (let n = e.parentElement; n && n !== document.body; n = n.parentElement) { const s = getComputedStyle(n); if (/(auto|scroll|hidden)/.test(s.overflowY + s.overflowX)) return n; } return null; };
  // seen whole: inside every box that clips it (a scrolled list, a card), not part-way under a bar on purpose
  const whole = (e, r) => { for (let n = e.parentElement; n && n !== document.body; n = n.parentElement) { const s = getComputedStyle(n); if (/(auto|scroll|hidden)/.test(s.overflowY + s.overflowX)) { const q = n.getBoundingClientRect(); if (r.top < q.top - 1 || r.bottom > q.bottom + 1 || r.left < q.left - 1 || r.right > q.right + 1) return false; } } return true; };
  const textBox = (e) => { const rs = []; for (const c of e.childNodes) if (c.nodeType === 3 && c.textContent.trim()) { const rg = document.createRange(); rg.selectNodeContents(c); rs.push(...[...rg.getClientRects()].filter((q) => q.width > 0)); } if (!rs.length) return null; return { left: Math.min(...rs.map((q) => q.left)), right: Math.max(...rs.map((q) => q.right)), top: Math.min(...rs.map((q) => q.top)), bottom: Math.max(...rs.map((q) => q.bottom)) }; };
  // a thumb's reach: the box plus any ::after that makes the target bigger
  const reach = (e, r) => { const a = getComputedStyle(e, '::after'); if (a.content !== 'none' && a.position === 'absolute') { const t = -parseFloat(a.top) || 0, b = -parseFloat(a.bottom) || 0, l = -parseFloat(a.left) || 0, rr = -parseFloat(a.right) || 0; return { w: r.width + Math.max(0, l) + Math.max(0, rr), h: r.height + Math.max(0, t) + Math.max(0, b) }; } return { w: r.width, h: r.height }; };
  let bright = 0;
  for (const e of els) {
    const s = getComputedStyle(e), r = e.getBoundingClientRect();
    const own = [...e.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim());
    const clipsOnPurpose = /ellipsis/.test(s.textOverflow) || s.overflow !== 'visible';
    if (own && !clipsOnPurpose && e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 3 && s.whiteSpace !== 'normal') add('spill', e, 'words run out of their box (' + e.scrollWidth + ' in ' + e.clientWidth + 'px)');
    if (own && !clipsOnPurpose && /^(BUTTON|A|SPAN|LABEL|B|SMALL|I|EM)$/.test(e.tagName) && e.clientHeight > 0 && s.overflowY === 'visible' && e.children.length < 3) { const tb = textBox(e); if (tb && (tb.bottom > r.bottom + 2 || tb.top < r.top - 2)) add('spill', e, 'words run out of the bottom of their box'); }
    if (own && e.parentElement) {
      const p = e.parentElement, ps = getComputedStyle(p), pr = p.getBoundingClientRect();
      if ((ps.overflowX === 'hidden' || ps.overflow === 'hidden') && r.right > pr.right + 2 && !/ellipsis/.test(s.textOverflow + ps.textOverflow) && s.position !== 'absolute' && pr.width > 20) add('cut', e, 'words cut off on the right');
    }
    // words that should be on one line but wrap (short buttons, chips, tags)
    if ((e.tagName === 'BUTTON' || /\b(btn|chip|tag|as|tool|pill)\b/.test(typeof e.className === 'string' ? e.className : '')) && own) {
      const tn = [...e.childNodes].find((c) => c.nodeType === 3 && c.textContent.trim()); const words = tn ? tn.textContent.trim() : '';
      if (words && words.length < 22 && !e.closest('.e, .list, .evrow, .day, .pa-sw, .ow-sw')) { const rg = document.createRange(); rg.selectNodeContents(tn); const tops = new Set([...rg.getClientRects()].filter((q) => q.width > 1).map((q) => Math.round(q.top))); if (tops.size > 1) add('wrap', e, 'a short button or chip wraps onto two lines'); }
    }
    // text jammed against the edge of the screen
    if (own) { const tb = textBox(e); if (tb && /ellipsis/.test(s.textOverflow)) { tb.left = Math.max(tb.left, r.left); tb.right = Math.min(tb.right, r.right); } if (tb && (tb.left < 10 || tb.right > W - 10) && whole(e, tb) && !e.closest('.sug, .dfl, .filters')) add('edge', e, 'words touch the edge of the screen (' + Math.round(tb.left) + '–' + Math.round(tb.right) + ' of ' + W + ')'); }
    // too small for a thumb (44 px is the rule; flag under 40)
    if ((e.tagName === 'BUTTON' || e.tagName === 'A' || e.tagName === 'INPUT' || e.tagName === 'TEXTAREA' || e.getAttribute('role') === 'button') && !e.disabled && !e.closest('.e-ph, .e') && !(e.tagName === 'A' && e.closest('p'))) {
      const z = reach(e, r); if ((z.h < (z.w >= 200 ? 34 : 40) || z.w < 40) && !(e.closest('.sug, .reads, .dfl, .thumbs, .filters') && z.h >= 34)) add('small', e, 'too small to tap (' + Math.round(z.w) + '×' + Math.round(z.h) + ')');
    }
    // text too small to read on site
    if (own && parseFloat(s.fontSize) > 0 && parseFloat(s.fontSize) < 11 && (e.innerText || '').trim().length > 1) add('tiny', e, 'text ' + s.fontSize + ' is too small to read');
    // sheets and pop-ups running off the screen
    if ((s.position === 'fixed' || s.position === 'absolute') && r.width > 120 && r.height > 60 && /sheet|toast|viewer|menu|pop/i.test(e.className + ' ' + e.id)) {
      if (r.right > W + 2 || r.left < -2 || (r.bottom > H + 2 && e.scrollHeight <= e.clientHeight + 2) || r.top < -2) add('offscreen', e, 'runs off the screen (' + Math.round(r.left) + ',' + Math.round(r.top) + ' → ' + Math.round(r.right) + ',' + Math.round(r.bottom) + ')');
    }
    // bright boxes (the lime accent and white chips): one or two on a screen, never more
    { const c = rgb(s.backgroundColor); if (c && c.a > 0.6 && L(c) > 0.5 && r.width * r.height > 1200) bright++; }
    // faint text
    if (own && r.width > 4 && (e.innerText || '').trim().length > 1) {
      const fg = rgb(s.color), bg = bgOf(e);
      if (fg && bg && fg.a > 0.2) { const a = L(fg), b = L(bg), ratio = (Math.max(a, b) + .05) / (Math.min(a, b) + .05), o = opac(e);
        const big = parseFloat(s.fontSize) >= 18 || (parseFloat(s.fontSize) >= 14 && +s.fontWeight >= 700);
        if (o > 0.6 && ratio < (big ? 3 : 4.5) && !e.disabled && !e.closest('[disabled],.off,.dim')) add('faint', e, 'text too faint ' + ratio.toFixed(1) + ':1'); }
    }
    // text covered by something that isn't part of it (a toast over the line you just sent, a bar over a button)
    if (own && r.width > 6 && r.height > 6 && r.top >= 0 && r.bottom <= H && r.left >= 0 && r.right <= W) {
      const toastOk = S_VIEW() !== 'day';   // a passing toast may float over a list; on a day it must never hide what you just logged
      if (whole(e, r)) { const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        if (t && !e.contains(t) && !t.contains(e) && !(layer && !layer.contains(e)) && !(toastOk && t.closest('#toast'))) add('covered', e, 'covered by ' + name(t).slice(0, 50)); }
    }
  }
  if (bright > 3) out.push({ k: 'bright', t: bright + ' bright boxes on one screen (the lime is for one or two things)' });
  return out;
};

// ---- the workflows ----
const wait = (p, ms) => p.waitForTimeout(ms);
async function tap(p, sel, ms = 700) { const l = typeof sel === 'string' ? (sel.startsWith('text=') ? p.getByText(sel.slice(5), { exact: false }).first() : p.locator(sel).first()) : sel; await l.click({ timeout: 4000 }); await wait(p, ms); }
async function act(p, a, ms = 700) { await tap(p, '[data-act="' + a + '"]', ms); }
async function typeLine(p, text) { await p.locator('#box').click(); await p.locator('#box').fill(''); await p.keyboard.type(text, { delay: 8 }); await wait(p, 350); }
async function send(p) { await act(p, 'send', 900); }
async function closeSheet(p) { await p.evaluate(() => { const s = document.getElementById('sheet'); if (s && !s.hidden) history.back(); }); await wait(p, 600); await p.evaluate(() => { const s = document.getElementById('sheet'); if (s && !s.hidden) s.hidden = true; }); }
async function home(p) { for (let i = 0; i < 4; i++) { const v = await p.evaluate(() => window.BTCWalk.state.view); if (v === 'days') break; await p.goBack().catch(() => {}); await wait(p, 500); } await closeSheet(p); }
async function keyboard(p, ph, up) { await p.setViewportSize({ width: ph.width, height: up ? ph.height - ph.kb : ph.height }); await wait(p, 450); }
async function photos(p, n) {   // as if picked from the phone: n site photos onto the photos button's input
  await p.evaluate(async (n) => {
    const dt = new DataTransfer();
    for (let i = 0; i < n; i++) { const c = new OffscreenCanvas(1200, 900), g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 1200, 900); gr.addColorStop(0, ['#6b7a80', '#8a7f6a', '#5a6b5a'][i % 3]); gr.addColorStop(1, '#2a2f33'); g.fillStyle = gr; g.fillRect(0, 0, 1200, 900); g.fillStyle = '#c8c2b0'; g.fillRect(200 + i * 40, 300, 700, 260); g.fillStyle = '#e9e4d6'; g.font = 'bold 60px sans-serif'; g.fillText('FLANGE ' + (i + 1), 300, 460);
      const b = await c.convertToBlob({ type: 'image/jpeg', quality: 0.8 }); dt.items.add(new File([b], 'IMG_' + (2040 + i) + '.jpg', { type: 'image/jpeg' })); }
    const inp = document.getElementById('pics-in'); inp.files = dt.files; inp.dispatchEvent(new Event('change', { bubbles: true }));
  }, n); await wait(p, 1500);
}
async function swipe(p, sel, dx) {   // a finger drag across a card
  await p.locator(sel).first().evaluate((el) => el.scrollIntoView({ block: 'center' })); await wait(p, 300);   // clear of the bars, as a thumb would
  const b = await p.locator(sel).first().boundingBox(); if (!b) throw new Error('no card to swipe');
  const y = b.y + b.height / 2, x0 = b.x + Math.min(40, b.width / 4); await p.mouse.move(x0, y); await p.mouse.down();
  for (let i = 1; i <= 12; i++) { await p.mouse.move(x0 + dx * i / 12, y); await wait(p, 16); } await p.mouse.up(); await wait(p, 700);
}
// Your actions come from BTC in a pack; the demo has none, so the agent gives it a realistic one
const PACK = () => { const d = (n) => { const x = new Date(); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); }; const ago = (h) => new Date(Date.now() - h * 36e5).toISOString();
  return { v: 1, made: new Date().toISOString(), actions: [
    { id: 'a1', file: 'f', title: 'Inlet screen 1 tripped on overload: works stopped until the motor is checked', prio: 0, due: d(0), given: ago(3), fresh: { by: 'AK', at: ago(0.4) } },
    { id: 'a2', file: 'f', title: 'Chase the cable schedule rev C', kind: 'chase', waitingOn: 'Beca', prio: 1, due: d(-3), given: ago(24 * 9) },
    { id: 'a3', file: 'f', title: 'Walk the decanter with the supplier before the SAT', prio: 2, due: d(2), given: ago(30), with: ['AK', 'NH'], ref: 'ITP-06 3.2' },
    { id: 'a4', file: 'f', title: 'O&M manuals for the blowers', raisedBy: 'Beca', prio: 2, due: d(6), given: ago(24 * 4) },
    { id: 'a5', file: 'f', title: 'Replace the isolator label on RAS pump 2', prio: 3, given: ago(24 * 2) },
    { id: 'a6', file: 'f', title: 'Toolbox talk on confined space entry', prio: 2, due: d(1), given: ago(5), fresh: { by: 'NH', at: ago(1), nudge: true } },
    // They owe us: your chases, by party
    { id: 'c1', file: 'f', title: 'Cable schedule rev C', kind: 'chase', waitingOn: 'Beca', prio: 1, due: d(-9), given: ago(24 * 12), chased: { last: ago(72), n: 2 }, party: { name: 'Beca', role: 'Designer', contact: 'Sam Patel, 021 555 0142, sam.patel@beca.example' } },
    { id: 'c2', file: 'f', title: 'RFI 14: decanter plinth dimensions', kind: 'chase', waitingOn: 'Beca', prio: 2, due: d(-3), given: ago(24 * 6), party: { name: 'Beca', role: 'Designer', contact: 'Sam Patel, 021 555 0142, sam.patel@beca.example' } },
    { id: 'c3', file: 'f', title: 'Comments on the blower submittal', kind: 'chase', waitingOn: 'Beca', prio: 2, due: d(4), given: ago(30), chased: { last: ago(96), n: 1 }, party: { name: 'Beca', role: 'Designer', contact: 'Sam Patel, 021 555 0142, sam.patel@beca.example' } },
    { id: 'c4', file: 'f', title: 'Discharge consent sign-off for the outfall shutdown', kind: 'chase', waitingOn: 'Dragon District Council', prio: 2, due: d(-1), given: ago(24 * 8), party: { name: 'Dragon District Council', role: 'Consenting', contact: 'consents@council.example' } },
    { id: 'c6', file: 'f', title: 'Odour cover hold-down detail', kind: 'chase', mine: false, by: 'RC', byName: 'Raf C', waitingOn: 'Beca', prio: 2, due: d(2), party: { name: 'Beca', role: 'Designer', contact: 'Sam Patel, 021 555 0142, sam.patel@beca.example' } },
    { id: 'c5', file: 'f', title: 'Decanter FAT report', kind: 'chase', waitingOn: 'Alfa Laval', prio: 3, due: d(6), given: ago(24 * 2), party: { name: 'Alfa Laval', role: 'Supplier: decanter', contact: '' } },
  ] }; };

const STEPS = [
  // Home and Your actions
  ['home', async (p) => { const me = p.locator('[data-me]'); if (await me.count()) await tap(p, me); }],
  ['your actions', async (p) => { await p.evaluate((pk) => { const S = window.BTCWalk.state; S.pack = pk; S.packErr = ''; window.BTCWalk.render(); }, PACK()); await wait(p, 900); }],
  ['an action opened', async (p) => tap(p, '.pa-sw >> nth=1')],
  ['every action', async (p) => { await tap(p, '.pa-sw.open .pa-t'); const more = p.locator('.pa-more, [data-act="packall"]'); if (await more.count()) await tap(p, more.first()); }],
  ['swiped done, Undo', async (p) => swipe(p, '.pa-sw >> nth=2', 260)],
  ['pass it on', async (p) => { await wait(p, 6500); await tap(p, '.pa-sw >> nth=3'); await tap(p, '.pa-sw.open [data-pa="pass"]'); }],
  ['they owe us', async (p) => { await closeSheet(p); await p.evaluate(() => { const s = document.querySelector('.scroll'); const o = document.querySelector('.ows'); if (s && o) s.scrollTo(0, o.offsetTop - 120); }); await wait(p, 400); }],
  ['a party opened', async (p) => tap(p, '[data-owp="Beca"]')],
  ['chased today, Undo', async (p) => swipe(p, '.ow-sw >> nth=1', 260)],
  ['an item opened', async (p) => { await wait(p, 6500); await tap(p, '.ow-sw >> nth=2'); }],
  ['a party with no contact', async (p) => { await tap(p, '[data-owp="Alfa Laval"]'); }],
  ['home, scrolled down', async (p) => { await p.evaluate(() => { const b = document.querySelector('[data-act="owclose"]'); b && b.click(); }); await wait(p, 300); await closeSheet(p); await p.evaluate(() => { const s = document.querySelector('.scroll'); s && s.scrollTo(0, 99999); }); await wait(p, 400); }],
  // Settings
  ['settings', async (p) => { await p.evaluate(() => document.querySelector('.scroll')?.scrollTo(0, 0)); await tap(p, '#more'); }],
  ['settings, further down', async (p) => { await p.evaluate(() => { const s = [...document.querySelectorAll('#sheet *')].find((n) => n.scrollHeight > n.clientHeight + 4 && /(auto|scroll)/.test(getComputedStyle(n).overflowY)); s && s.scrollTo(0, 99999); }); await wait(p, 400); }],
  ['settings: you', async (p) => { await p.evaluate(() => { const s = [...document.querySelectorAll('#sheet *')].find((n) => n.scrollHeight > n.clientHeight + 4); s && s.scrollTo(0, 0); }); await act(p, 'me'); }],
  ['settings: connect to BTC', async (p) => { await closeSheet(p); await tap(p, '#more'); await act(p, 'pkset'); }],
  ['settings: job', async (p) => { await closeSheet(p); await tap(p, '#more'); await act(p, 'jobs'); }],
  ['settings: signature', async (p) => { await closeSheet(p); await tap(p, '#more'); await act(p, 'sigset'); }],
  ['a signature drawn', async (p) => { const b = await p.locator('#sig-pad').boundingBox(); await p.mouse.move(b.x + 30, b.y + b.height * .6); await p.mouse.down(); for (let i = 0; i < 30; i++) await p.mouse.move(b.x + 30 + i * (b.width - 60) / 30, b.y + b.height * (.6 - .3 * Math.sin(i / 3))); await p.mouse.up(); await wait(p, 300); }],
  ['settings: weather', async (p) => { await act(p, 'sigsave'); await closeSheet(p); await tap(p, '#more'); await act(p, 'wxset'); }],
  ['settings: how to write', async (p) => { await closeSheet(p); await tap(p, '#more'); await act(p, 'howto'); }],
  // A day
  ['today', async (p) => { await closeSheet(p); await act(p, 'today', 900); }],
  ['typing a note', async (p) => typeLine(p, 'Pump plinth grouted, curing till Friday')],
  ['keyboard up', async (p, ph) => keyboard(p, ph, true)],
  ['note sent, Undo', async (p) => send(p)],
  ['the @ list', async (p) => { await wait(p, 6200); await typeLine(p, 'chase the cable schedule @'); }],
  ['an action with its chips', async (p) => { await p.keyboard.type('AK P1 fri', { delay: 8 }); await wait(p, 300); }],
  ['LOG AS changed', async (p) => act(p, 'as', 400)],
  ['action sent', async (p) => { await act(p, 'as', 200); await act(p, 'as', 200); await act(p, 'as', 200); await send(p); }],
  ['a clash', async (p) => { await wait(p, 6200); await typeLine(p, 'Plinth moved 25 mm ; shop drawing for the pump frame to be 25 mm shorter'); }],
  ['ITP lines offered', async (p) => { await send(p); await wait(p, 6200); await typeLine(p, 'bolts torqued @ITP-06 '); }],
  ['three photos on the line', async (p) => { const s = p.locator('#sug button').first(); if (await s.count()) await tap(p, s); await photos(p, 3); }],
  ['keyboard down, photos sent', async (p, ph) => { await send(p); await keyboard(p, ph, false); }],
  ['the photo viewer', async (p) => { await wait(p, 6200); await tap(p, '[data-lph] >> nth=-1', 900); }],
  ['a long line', async (p) => { await p.goBack(); await wait(p, 600); await typeLine(p, 'S1-AIT-420-DO-PROBE-CALIBRATION-CERTIFICATE-REV-B-SIGNED-OFF and https://heb.sharepoint.com/sites/CWTP/Shared%20Documents/QA/ITP-06 checked'); await send(p); }],
  ['editing a line', async (p) => { await wait(p, 6200); await tap(p, '.e >> nth=1'); }],
  ['deleted, Undo', async (p) => act(p, 'delete', 700)],
  ['only the clashes', async (p) => { await wait(p, 6200); await tap(p, '[data-dfl="flowon"]'); }],
  ['search this day', async (p) => { await tap(p, '[data-dfl="all"]'); await act(p, 'findday', 400); await p.keyboard.type('plinth', { delay: 10 }); await wait(p, 400); }],
  ['day ⋮', async (p) => { await act(p, 'findday', 300); await act(p, 'daymore'); }],
  ['the day’s page', async (p) => { await act(p, 'compileday', 1500); }],
  ['the day’s page, further down', async (p) => { await p.evaluate(() => { const s = document.querySelector('.scroll, main > div'); s && s.scrollTo(0, 99999); }); await wait(p, 400); }],
  ['a P0 asks', async (p) => { await p.goBack(); await wait(p, 700); await typeLine(p, 'Inlet screen 2 tripped, works stopped P0 @AK'); await send(p); }],
  ['P0 logged', async (p) => { const y = p.locator('[data-act="stopyes"]'); if (await y.count()) await tap(p, y); }],
  // Search, the week, Evidence, closing a day
  ['search every day', async (p) => { await home(p); await tap(p, '#find', 500); await p.keyboard.type('screen', { delay: 10 }); await wait(p, 500); }],
  ['the week', async (p) => { await home(p); await act(p, 'recap', 1000); }],
  ['evidence', async (p) => { await home(p); await act(p, 'evidence', 900); }],
  ['an ITP’s evidence', async (p) => tap(p, '[data-ev] >> nth=0', 900)],
  ['a line’s photos', async (p) => { const l = p.locator('[data-evl]'); if (await l.count()) await tap(p, l.first(), 900); }],
  ['close an earlier day', async (p) => { await home(p); await tap(p, '.bar-warn [data-act="closeday"]', 900); }],
  ['close today', async (p) => { await closeSheet(p); await home(p); await tap(p, '.foot [data-act="closeday"]', 900); }],
  ['day closed', async (p) => { const d = p.locator('[data-act="doclose"]'); if (await d.count()) await tap(p, d, 2500); }],
  // Commissioning mode
  ['commissioning mode', async (p) => { await closeSheet(p); await home(p); await tap(p, '#more'); const c = p.locator('[data-act="cxon"], [data-act="cxset"]'); await tap(p, c.first()); const on = p.locator('[data-act="cxon"]'); if (await on.count()) await tap(p, on.first()); await closeSheet(p); }],
  ['a force', async (p) => { await act(p, 'today', 900); await typeLine(p, 'S1-AIT-420 forced to 5 mg/L ; remove after the DO probe is calibrated @S1-AIT-420'); }],
  ['force sent', async (p) => { await send(p); await wait(p, 6200); }],
];

mkdirSync('/tmp/testPhoneWorkflows', { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const summary = {};
for (const ph of list) {
  const P = PHONES[ph]; const dir = '/tmp/testPhoneWorkflows/' + ph; mkdirSync(dir, { recursive: true });
  const ctx = await browser.newContext({ viewport: { width: P.width, height: P.height }, deviceScaleFactor: P.dpr, isMobile: true, hasTouch: true, userAgent: P.ua, locale: 'en-NZ', timezoneId: 'Pacific/Auckland' });
  const p = await ctx.newPage(); const flags = [], errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('dialog', (d) => d.dismiss());
  await p.goto(BASE); await wait(p, 1600);
  let n = 0;
  for (const [step, fn] of STEPS) {
    n++;
    try { await fn(p, P); } catch (e) { flags.push({ step, k: 'flow', t: 'could not do it: ' + String(e.message).split('\n')[0].slice(0, 140) }); }
    await wait(p, 350);
    const found = await p.evaluate(CHECK).catch((e) => [{ k: 'flow', t: 'check failed: ' + e.message }]);
    found.forEach((f) => flags.push({ step, ...f }));
    await p.screenshot({ path: dir + '/' + String(n).padStart(2, '0') + '-' + step.replace(/[^a-z0-9]+/gi, '-').replace(/-$/, '') + '.png' });
  }
  errs.forEach((t) => flags.push({ step: '(page)', k: 'error', t }));
  writeFileSync(dir + '/report.json', JSON.stringify(flags, null, 1));
  summary[ph] = flags.length;
  console.log('\n== ' + ph + ' (' + P.width + '×' + P.height + '): ' + flags.length + ' flag' + (flags.length === 1 ? '' : 's'));
  for (const f of flags) console.log('  [' + f.k + '] ' + f.step + ': ' + f.t);
  await ctx.close();
}
await browser.close();
const total = Object.values(summary).reduce((a, b) => a + b, 0);
console.log('\n' + JSON.stringify(summary), total ? 'FLAGS' : 'CLEAN');
process.exit(total ? 1 : 0);
