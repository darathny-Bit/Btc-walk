// BTC Walk: keeps the app's own files on the phone so it opens with no signal. Your lines live in the app's storage, not here.
const CACHE = 'btc-walk-2.31.1';
const FILES = ['./', 'index.html', 'app.js?v=44', 'styles.css?v=32', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png?v=2', 'icons/icon-512.png?v=2', 'icons/apple-touch-icon.png?v=2'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && !/-fonts$/.test(k)).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  // the Geist fonts (2.0): kept on the phone after the first load, so the look holds with no signal
  if (e.request.method === 'GET' && /^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) {
    e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((r) => { const c = r.clone(); caches.open(CACHE + '-fonts').then((k) => k.put(e.request, c)); return r; })));
    return;
  }
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // the network first, checked with the site every time (never GitHub's 10-minute copy, 2.0.1), the phone's copy when there's no signal
  e.respondWith(fetch(e.request.url, { cache: 'no-cache' }).then((r) => { const c = r.clone(); caches.open(CACHE).then((k) => k.put(e.request, c)); return r; }).catch(() => caches.match(e.request, { ignoreSearch: false }).then((r) => r || caches.match('index.html'))));
});

// ---------- notifications (2.30) ----------
// A buzz from the btc-drop Worker carries nothing. The phone wakes here, reads its own settings (the app's storage),
// unlocks what's new with the team password and writes the message itself: a note from someone's phone first, else
// what's new in your actions from BTC. Whatever happens, a notification shows (phones insist on it).
const PACK_REPO = 'darathny-Bit/btc-drop';
function swDb() {
  return new Promise((res, rej) => {
    const r = indexedDB.open('btc-walk', 1);
    r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('kv'); const s = d.createObjectStore('entries', { keyPath: 'id' }); s.createIndex('proj', 'proj'); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
async function kv(k, v) {
  const d = await swDb();
  return new Promise((res, rej) => {
    const t = d.transaction('kv', v === undefined ? 'readonly' : 'readwrite'), s = t.objectStore('kv'), q = v === undefined ? s.get(k) : s.put(v, k);
    t.oncomplete = () => res(v === undefined ? q.result : undefined); t.onerror = () => rej(t.error);
  });
}
const unb64 = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0));
async function sha256hex(text) { const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)); return Array.from(new Uint8Array(h), (x) => x.toString(16).padStart(2, '0')).join(''); }
async function unlock(text, pass) {   // packUnlock in app.js (and BTC's), kept in step by hand
  const j = JSON.parse(text);
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: unb64(j.salt), iterations: j.iter || 310000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(j.iv) }, key, unb64(j.data))));
}
function cfCalls(cfg) {
  let base = String(cfg.cf.url).trim().replace(/\/+$/, ''); if (!/^https?:\/\//i.test(base)) base = 'https://' + base;
  const enc = (p) => String(p).split('/').map(encodeURIComponent).join('/'), H = { Authorization: 'Bearer ' + cfg.cf.key };
  return {
    list: (d) => fetch(base + '/l/' + enc(d.replace(/\/?$/, '/')), { headers: H, cache: 'no-store' }).then((r) => (r.ok ? r.json() : [])),
    get: (p) => fetch(base + '/o/' + enc(p), { headers: H, cache: 'no-store' }).then((r) => (r.ok ? r.text() : null)),
    del: (p) => fetch(base + '/o/' + enc(p), { method: 'DELETE', headers: H }).catch(() => null),
  };
}
const tagOf = (t) => 'btc-' + String(t || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 60);
async function whatsNew() {
  const p = await kv('project'), cfg = (await kv('packs')) || {};
  if (!p || p.demo || !cfg.pass) return null;
  const me = await kv('me:' + p.project.id); if (!me) return null;
  const job = (await sha256hex('btc-job:' + p.project.id)).slice(0, 16), cf = cfg.cf && cfg.cf.url && cfg.cf.key ? cfCalls(cfg) : null;
  // 1. a note from someone's phone ("@AK fit the guard" sent a moment ago)
  if (cf) {
    const seen = (await kv('notesSeen')) || [], list = (await cf.list('notes/' + job + '/' + me.handle)).filter((f) => seen.indexOf(f.path) < 0).sort((a, b) => (a.name < b.name ? 1 : -1));
    for (const f of list) {
      try {
        const n = await unlock(await cf.get(f.path), cfg.pass);
        await kv('notesSeen', seen.concat(list.map((x) => x.path)).slice(-200)); list.forEach((x) => cf.del(x.path));
        const shownT = (await kv('pushTags')) || {}; shownT[tagOf(n.text)] = Date.now(); await kv('pushTags', shownT);   // so BTC's buzz for the same action doesn't repeat it
        if (n.test) return { title: 'Test from BTC', body: n.text, tag: 'btc-test-' + Date.now() };
        return { title: (/^P0/i.test(n.prio || '') ? 'P0 · works stopped · ' : 'New from ') + (n.from || n.by || 'BTC'), body: n.text + (list.length > 1 ? '  (+' + (list.length - 1) + ' more)' : ''), tag: tagOf(n.text) };
      } catch (e) { /* an old password, or not ours */ }
    }
  }
  // 2. what's new in your actions from BTC (given to you, nudged, a P0)
  let text = null; const path = 'packs/' + job + '/' + me.handle + '.btcpack', route = cf ? (cfg.route || 'both') : 'github';
  if (cf && route !== 'github') text = await cf.get(path);
  if (text == null && cfg.key && route !== 'cf') { const r = await fetch('https://api.github.com/repos/' + PACK_REPO + '/contents/' + path.split('/').map(encodeURIComponent).join('/'), { headers: { Authorization: 'Bearer ' + cfg.key, Accept: 'application/vnd.github.raw', 'X-GitHub-Api-Version': '2022-11-28' }, cache: 'no-store' }); if (r.ok) text = await r.text(); }
  if (text == null) return null;
  const pk = await unlock(text, cfg.pass), key = 'pushSeen:' + p.project.id, seenF = (await kv(key)) || {};
  const shownT = (await kv('pushTags')) || {}, recent = (a) => shownT[tagOf(a.title)] && Date.now() - shownT[tagOf(a.title)] < 2 * 864e5;
  const cand = (pk.actions || []).filter((a) => (a.fresh && a.fresh.at && a.fresh.at > (seenF[a.id] || '')) || (a.prio === 0 && !seenF[a.id]))
    .sort((a, b) => (a.prio === 0 ? 0 : 1) - (b.prio === 0 ? 0 : 1) || String((b.fresh || {}).at || '').localeCompare(String((a.fresh || {}).at || '')));
  cand.forEach((a) => { seenF[a.id] = (a.fresh && a.fresh.at) || '0'; }); await kv(key, seenF);
  const tell = cand.filter((a) => !recent(a) || (a.fresh && a.fresh.nudge)); if (!tell.length) return null;   // already shown from the sender's note
  cand.length = 0; cand.push(...tell);
  const a = cand[0], who = a.fresh && a.fresh.by ? ((p.people || []).filter((x) => x.handle === a.fresh.by)[0] || {}).name || a.fresh.by : '', by = who ? ' from ' + who : '';
  return { title: a.prio === 0 ? 'P0 · works stopped' + by : (a.fresh && a.fresh.nudge ? 'Nudge' : 'New') + by, body: a.title + (cand.length > 1 ? '  (+' + (cand.length - 1) + ' more)' : ''), tag: tagOf(a.title) };
}
self.addEventListener('push', (e) => {
  e.waitUntil((async () => {
    let n = null; try { n = await whatsNew(); } catch (err) { /* say something anyway */ }
    n = n || { title: 'BTC', body: 'Something new for you. Tap to open.', tag: 'btc-new' };
    await self.registration.showNotification(n.title, { body: n.body, tag: n.tag, renotify: false, icon: 'icons/icon-192.png?v=2', badge: 'icons/icon-192.png?v=2', data: { url: './' } });
  })());
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => { for (const c of cs) if ('focus' in c) return c.focus(); return self.clients.openWindow('./'); }));
});
