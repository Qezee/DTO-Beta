// SkinCache (2026-11-26, Laurent: "Yes, keep them"): the Sector skins painted by skin-paint.js are kept in the browser
// (IndexedDB, about 65 MB for Asclepius) and reused on the next load instead of painted again (about 1.2 s of Asclepius's load).
//   - Only on the game page (index.html sets DTO_GAME_PAGE), only for the 'real' painter, CONFIG.look.sectorSkins.cache !== false.
//   - The read starts while the other scripts load; game.js starts the game through SkinCache.wait(init) once it is done
//     (at most CONFIG.look.sectorSkins.cacheWaitMs, then the game starts without it and paints as before).
//   - A stored skin is found by its exact inputs: skin id, surface, seed, the skin's settings and the painter's settings (JSON).
//     When skin-paint.js or sector-skins.js changes (their text, read at load), the whole store is emptied: an edited painter
//     never shows an old skin. Pixels are stored as painted (alpha always 255), so a reused skin is the same, pixel for pixel.
//   - New paintings are stored after the game has started, a few at a time when the page is idle.
// SkinCache.info() -> { state, version, stored, hits, misses, saved, readMs }; SkinCache.clear() empties it (next load paints all).
var SkinCache = (function () {
  var DB = 'dto-skin-cache', STORE = 'skins', META = '__version';
  var state = 'off', db = null, version = null, mem = new Map(), waiters = [], queue = [], flushing = false;
  var stats = { hits: 0, misses: 0, saved: 0, stored: 0, readMs: 0 }, t0 = performance.now();
  function cfg() { return (typeof CONFIG !== 'undefined' && CONFIG.look && CONFIG.look.sectorSkins) || {}; }
  function wanted() {
    return typeof window !== 'undefined' && window.DTO_GAME_PAGE && typeof indexedDB !== 'undefined' && typeof fetch !== 'undefined' &&
      cfg().cache !== false && !/[?&]noskincache/.test(location.search);
  }
  function fnv(s, h) { h = h === undefined ? 0x811c9dc5 | 0 : h; for (var i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h; }
  function done(st) {
    if (state === 'ready' || state === 'off') return;
    state = st; stats.readMs = Math.round(performance.now() - t0);
    var w = waiters; waiters = [];
    w.forEach(function (fn) { fn(); });
  }
  function fail(e) { if (e) console.warn('SkinCache: off (' + (e.message || e) + ')'); mem.clear(); done('off'); }

  function start() {
    if (!wanted()) return;
    state = 'loading';
    var limit = cfg().cacheWaitMs || 4000;
    setTimeout(function () { if (state === 'loading') fail('read took over ' + limit + ' ms'); }, limit);
    Promise.all(['skin-paint.js', 'sector-skins.js'].map(function (f) { return fetch(f, { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error(f + ' ' + r.status); return r.text(); }); }))
      .then(function (texts) {
        version = (fnv(texts[1], fnv(texts[0])) >>> 0).toString(36);
        var req = indexedDB.open(DB, 1);
        req.onupgradeneeded = function () { req.result.createObjectStore(STORE); };
        req.onerror = function () { fail(req.error); };
        req.onsuccess = function () {
          db = req.result;
          var tx = db.transaction(STORE, 'readonly'), st = tx.objectStore(STORE), vr = st.get(META);
          vr.onsuccess = function () {
            if (vr.result !== version) { // a new painter (or the first load): start empty
              var w = db.transaction(STORE, 'readwrite'), ws = w.objectStore(STORE); ws.clear(); ws.put(version, META);
              w.oncomplete = function () { done('ready'); }; w.onerror = function () { fail(w.error); };
              return;
            }
            var all = st.getAll(), keys = st.getAllKeys();
            tx.oncomplete = function () {
              var vals = all.result || [], ks = keys.result || [];
              for (var i = 0; i < ks.length; i++) if (ks[i] !== META) mem.set(ks[i], vals[i]);
              stats.stored = mem.size; done('ready');
            };
          };
          tx.onerror = function () { fail(tx.error); };
        };
      })
      .catch(fail);
  }

  // fn runs once the read is over (at once when there is nothing to wait for)
  function wait(fn) { if (state === 'loading') { var w0 = performance.now(); waiters.push(function () { stats.waitedMs = Math.round(performance.now() - w0); fn(); }); } else { stats.waitedMs = 0; fn(); } }

  function keyOf(skinId, surface, seed, skin, P) { return JSON.stringify([skinId, surface, seed, skin, P]); }
  function canvasOf(e) {
    if (!e) return null;
    var c = document.createElement('canvas'); c.width = e.w; c.height = e.h;
    c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(e.px), e.w, e.h), 0, 0);
    return c;
  }
  // The painted canvases { map, bump, spec, emit } for these inputs, or null (then paint, and give the result to put)
  function get(key) {
    if (state !== 'ready') return null;
    var e = mem.get(key);
    if (!e) { stats.misses++; return null; }
    mem.delete(key); stats.hits++;
    return { map: canvasOf(e.map), bump: canvasOf(e.bump), spec: canvasOf(e.spec), emit: canvasOf(e.emit) };
  }
  function put(key, cv) {
    if (state !== 'ready' || !db) return;
    // an older painting of the same skin surface (its settings changed since) is replaced, not kept beside the new one
    var same = key.slice(0, key.indexOf(',', key.indexOf(',') + 1) + 1), old = [];
    mem.forEach(function (v, k) { if (k.indexOf(same) === 0) old.push(k); });
    old.forEach(function (k) { mem.delete(k); });
    queue.push([key, cv, old]);
    if (!flushing) { flushing = true; setTimeout(flush, cfg().cacheSaveDelayMs || 1500); } // once the game has started, when the page is idle
  }
  function pixels(c) {
    if (!c) return null;
    var d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    return { w: c.width, h: c.height, px: d.buffer };
  }
  function flush() {
    if (!queue.length || !db) { flushing = false; return; }
    var idle = window.requestIdleCallback || function (fn) { return setTimeout(function () { fn({ timeRemaining: function () { return 8; } }); }, 50); };
    idle(function (dl) {
      var tx = null;
      try {
        tx = db.transaction(STORE, 'readwrite'); var st = tx.objectStore(STORE);
        do { var q = queue.shift(), cv = q[1]; (q[2] || []).forEach(function (k) { st.delete(k); }); st.put({ map: pixels(cv.map), bump: pixels(cv.bump), spec: pixels(cv.spec), emit: pixels(cv.emit) }, q[0]); stats.saved++; }
        while (queue.length && dl.timeRemaining() > 4);
      } catch (e) { console.warn('SkinCache: not saved (' + (e.message || e) + ')'); queue = []; flushing = false; return; }
      tx.oncomplete = function () { flush(); };
      tx.onerror = tx.onabort = function () { console.warn('SkinCache: not saved (' + (tx.error && tx.error.message) + ')'); queue = []; flushing = false; };
    }, { timeout: 2000 });
  }
  function clear() { mem.clear(); if (db) { var w = db.transaction(STORE, 'readwrite'); w.objectStore(STORE).clear(); } }
  function info() { return { state: state, version: version, stored: stats.stored, hits: stats.hits, misses: stats.misses, saved: stats.saved, waiting: queue.length, readMs: stats.readMs, waitedMs: stats.waitedMs }; }

  start();
  return { wait: wait, keyOf: keyOf, get: get, put: put, clear: clear, info: info, on: function () { return state === 'ready'; } };
})();
