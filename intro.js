// The new-save intro (2026-11-26, Laurent): a new save fades to black and shows CONFIG.intro.text, then the player spawns in the HUB.
// Intro.begin(go)  the screen fades to black, then go() runs (hub.js enter: it may reload the page to load the ship).
//                  A sessionStorage mark carries the black screen and the line across that reload, over the loading screen.
// Intro.ready()    the player is in the HUB (game.js startWalk, hub.js open): once the line has been up showS, it fades out.
// Loaded right after config.js (index.html loader list). Numbers: CONFIG.intro.
var Intro = (function () {
  var KEY = 'dto.intro', el = null, txt = null, shownAt = 0, ending = false, safety = 0;
  function C() { return (typeof CONFIG !== 'undefined' && CONFIG.intro) || { text: '', fadeS: 1, showS: 5 }; }
  function ss(v) { try { if (v === undefined) return sessionStorage.getItem(KEY); if (v === null) sessionStorage.removeItem(KEY); else sessionStorage.setItem(KEY, v); } catch (e) { return null; } }
  function make(black) {
    if (el) return;
    var early = document.getElementById('introBlack'); // loading.js's plain black, put up first thing on the reload
    el = document.createElement('div'); el.id = 'introBlack';
    el.style.cssText = 'position:fixed;inset:0;z-index:9600;background:#000;display:flex;align-items:center;justify-content:center;pointer-events:auto;' +
      'opacity:' + (black ? 1 : 0) + ';transition:opacity ' + C().fadeS + 's linear';
    txt = document.createElement('div');
    txt.style.cssText = 'max-width:780px;padding:0 32px;color:#f2f2f2;text-align:center;font-family:var(--label, "Helvetica Neue", Arial, sans-serif);' +
      'font-size:26px;line-height:1.5;letter-spacing:2px;opacity:0;transition:opacity 0.8s linear';
    txt.textContent = C().text;
    el.appendChild(txt);
    (document.body || document.documentElement).appendChild(el);
    if (early) early.parentNode.removeChild(early);
  }
  function showText() { if (!txt) return; txt.style.opacity = '1'; if (!shownAt) shownAt = Date.now(); }
  function begin(go) {
    make(false);
    ss(String(Date.now()));
    void el.offsetWidth; el.style.opacity = '1';
    setTimeout(function () { showText(); go(); }, C().fadeS * 1000);
    safety = setTimeout(finish, 60000); // never left black for good (a load that never reaches the HUB)
  }
  function ready() {
    if (!el || ending) return;
    ending = true;
    var left = Math.max(0, C().showS * 1000 - (Date.now() - (shownAt || Date.now())));
    if (!shownAt) showText();
    setTimeout(function () { el.style.opacity = '0'; setTimeout(finish, C().fadeS * 1000 + 50); }, left);
  }
  function finish() { clearTimeout(safety); ss(null); if (el && el.parentNode) el.parentNode.removeChild(el); el = txt = null; shownAt = 0; ending = false; }
  // A page loaded mid-intro (the reload into the ship): black at once, the line back on
  if (ss()) { make(true); showText(); safety = setTimeout(finish, 60000); }
  return { begin: begin, ready: ready, on: function () { return !!el; } };
})();
