// Watch face styles in the UI revamp kit (Laurent 2026-11-21: "change the screen on the watch to match the new ui style, give
// me 5 variations"). Same contents as the old face (R744, R755): health bars, the armour layer and the Epic med's extra bars,
// stamina, the med-use progress; bars only, no words or digits (unreadable at arm's length). Kit: uneven bevelled corners,
// solid amber slabs, hatching, tick rulers with every fifth long, notch marks; amber first, red only for low health / empty
// stamina, the med colour for med things. Look sheet tools/watch-face-sheet.html.
// LOCKED 2026-11-21 (Laurent: "Save the A result from the second loop, and the B, C, D, and E from the second loop"): all five
// as they stood after the second distinctness pass, except C: the first pass's Ladders (Laurent preferred it over Steps).
// Frozen copy history/watch-face-loop2-2026-11-21.js. Don't redesign them.
// 2026-11-22 (Laurent): "Add the remaining Extraction timer time on player's watch", digits on every face (his pick): MM:SS of
// run time left before the airlock closes (st.extractLeft, s; none when left out, as in the HUB), red for the last
// CONFIG.extract.warnMinutes like the HUD clock. Only digits on the faces; A, C and D were nudged to make room, B and E use free space.
// They are player choices, picked in the wardrobe (with the bracelets and lighter skins, R975); the save keeps the pick
// in save.wardrobe.watchFace and the watch reads it (watch.js faceStyle()).
//
// WatchFace.draw(ctx, W, H, st, style, pal)   draws the whole face (background to CRT finish). st as Watch.draw gets it;
//                                             pal: a key of CONFIG.ui.palettes ('player' when left out)
// WatchFace.palettes()                     the palette keys, for the wardrobe and the debug panel
// WatchFace.has(style)                    true for 'A' to 'E'; '' or anything else keeps watch.js's old face
// WatchFace.names                         { A: 'Columns', ... } for the debug panel and the sheet
var WatchFace = (function () {
  var c = null, K = null; // the context and colours of the draw in progress
  var names = { A: 'Columns', B: 'Dial', C: 'Ladders', D: 'Slab', E: 'Hairline' };
  var HI = '#ffd88a', INK = '#130c02', GLOW = '';
  // Colours follow a UI palette (CONFIG.ui.palettes, Laurent 2026-11-21: the player can match the watch to any of the six), in
  // the UI's roles: main = bars, frames, slabs, labels; second = tick rulers, rails, corner dashes; third = highlights (the
  // frame's bright bar, D's lit pips); warn = low health and empty stamina. The med (blue) and armour (steel) keep their colours.
  var mainRGB = '240,180,60', secRGB = '240,180,60';
  function M(a) { return 'rgba(' + mainRGB + ',' + a + ')'; }
  function S(a) { return 'rgba(' + secRGB + ',' + a + ')'; }
  function rgb(hex) { var h = hex.replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&'); var v = parseInt(h, 16); return [(v >> 16) & 255, (v >> 8) & 255, v & 255]; }
  function lighten(hex, k) { var c3 = rgb(hex); return 'rgb(' + c3.map(function (v) { return Math.round(v + (255 - v) * k); }).join(',') + ')'; }
  function palette(key) {
    var PP = (CONFIG.ui && CONFIG.ui.palettes) || {}, TR = (CONFIG.ui && CONFIG.ui.palettesTry) || {}, P = (key && key.indexOf('try:') === 0 && TR[key.slice(4)]) || PP[key] || PP.player || { main: '#f0b43c', second: '#f0b43c', third: '#ffd88a', warn: '#e0503c' }, base = CONFIG.watch.colours;
    mainRGB = rgb(P.main).join(','); secRGB = rgb(P.second).join(','); HI = P.third; GLOW = M(0.55);
    return { amber: P.main, red: P.warn, extra: base.extra, bg: base.bg, dim: M(0.16) };
  }

  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  // the shared numbers: bars of health, armour and extra, stamina as 0..1, the state colours
  function read(st) {
    var P = CONFIG.player, per = P.maxHp / P.hpBars, n = P.hpBars;
    var sm = st.staminaMax || 1, sv = typeof st.stamina === 'number' ? st.stamina : sm;
    var low = st.hp <= per * 3;
    return {
      n: n, per: per, hp: st.hp / per, low: low,
      ar: (st.armour || 0) / per, ex: (st.extra || 0) / per,
      na: Math.ceil((st.armour || 0) / per - 1e-6), ne: Math.ceil((st.extra || 0) / per - 1e-6),
      sta: clamp(sv / sm), staEmpty: !!st.staminaEmpty, use: st.use >= 0 ? clamp(st.use) : -1,
      hc: low ? K.red : K.amber, sc: st.staminaEmpty ? K.red : K.amber,
      arc: (CONFIG.armour && CONFIG.armour.hudColour) || '#c4ccd2',
      left: typeof st.extractLeft === 'number' && st.extractLeft >= 0 ? st.extractLeft : -1, // s of run left, -1 = none
      tc: st.airlockSoon ? K.red : K.amber
    };
  }
  function fill(i, v) { return clamp(v - i); } // how full bar i is when v bars are left

  // ---- kit parts ----
  function bev(x, y, w, h, k) { // a path with each corner cut by k[0] top left, k[1] top right, k[2] bottom right, k[3] bottom left
    c.beginPath();
    c.moveTo(x + k[0], y); c.lineTo(x + w - k[1], y); c.lineTo(x + w, y + k[1]); c.lineTo(x + w, y + h - k[2]);
    c.lineTo(x + w - k[2], y + h); c.lineTo(x + k[3], y + h); c.lineTo(x, y + h - k[3]); c.lineTo(x, y + k[0]); c.closePath();
  }
  function glow(on, col) { c.shadowColor = on ? (col || GLOW) : 'transparent'; c.shadowBlur = on ? 7 : 0; }
  function hatch(x, y, w, h, col, step, lw) { // 45 degree hatching clipped to the rect (or the current path when x is null)
    c.save();
    if (x !== null) { c.beginPath(); c.rect(x, y, w, h); }
    c.clip();
    var b = x === null ? [0, 0, c.canvas.width, c.canvas.height] : [x, y, w, h];
    c.strokeStyle = col; c.lineWidth = lw || 3; c.beginPath();
    for (var d = -b[3]; d < b[2]; d += step || 10) { c.moveTo(b[0] + d, b[1] + b[3]); c.lineTo(b[0] + d + b[3], b[1]); }
    c.stroke(); c.restore();
  }
  function frame(x, y, w, h, k, col) { // the kBev box: outline, the bright bar after the top-left corner, dashes bottom right
    glow(false); bev(x, y, w, h, k); c.strokeStyle = col || M(0.6); c.lineWidth = 2; c.stroke();
    c.fillStyle = HI; c.fillRect(x + k[0] + 10, y - 1, 56, 4);
    c.fillStyle = S(0.6); for (var i = 0; i < 6; i++) c.fillRect(x + w - k[2] - 46 + i * 6, y + h - 6, 3, 3);
  }
  function ticks(x, y, w, n, h, col, every) { // a tick ruler: n + 1 ticks, every 'every'-th long
    glow(false); c.fillStyle = col || S(0.7);
    for (var i = 0; i <= n; i++) { var big = every && i % every === 0, tx = Math.round(x + w * i / n); c.fillRect(tx - (big ? 1 : 0.5), y, big ? 3 : 1.5, big ? h : h * 0.55); }
  }
  function vticks(x, y, h, n, w, col, every) {
    glow(false); c.fillStyle = col || S(0.7);
    for (var i = 0; i <= n; i++) { var big = every && i % every === 0, ty = Math.round(y + h * i / n); c.fillRect(x, ty - (big ? 1 : 0.5), big ? w : w * 0.55, big ? 3 : 1.5); }
  }
  // one bar: a dim bevelled cell, filled part 'f' from the bottom (dir 'up'), from the left ('right') or held from the top ('down')
  function cell(x, y, w, h, k, f, col, dir, emptyStyle) {
    bev(x, y, w, h, k);
    if (emptyStyle === 'hatch') { hatch(null, 0, 0, 0, K.dim, 8, 2); }
    else { glow(false); c.fillStyle = K.dim; c.fill(); }
    if (f <= 0) return;
    c.save(); bev(x, y, w, h, k); c.clip(); glow(true, col === K.amber ? GLOW : col); c.fillStyle = col;
    if (dir === 'right') c.fillRect(x, y, w * f, h);
    else c.fillRect(x, y + h * (1 - f), w, h * f);
    c.restore();
  }
  function notch(x, y, col, down) { // a small glowing triangle pointing at a value
    glow(true, col === K.amber ? GLOW : col); c.fillStyle = col; c.beginPath();
    if (down) { c.moveTo(x - 8, y); c.lineTo(x + 8, y); c.lineTo(x, y + 10); } else { c.moveTo(x - 8, y + 10); c.lineTo(x + 8, y + 10); c.lineTo(x, y); }
    c.closePath(); c.fill(); glow(false);
  }
  function slab(x, y, w, h, col, cut) { // solid slab, the right end cut
    glow(false); c.fillStyle = col; c.beginPath(); c.moveTo(x, y); c.lineTo(x + w - (cut || 0), y); c.lineTo(x + w, y + h); c.lineTo(x, y + h); c.closePath(); c.fill();
  }
  function useStrip(x, y, w, h, use) { // med in use: a hatched track in the med colour, filled solid
    if (use < 0) return;
    hatch(x, y, w, h, 'rgba(90,168,255,0.28)', 8, 2);
    glow(true, 'rgba(90,168,255,0.7)'); c.fillStyle = K.extra; c.fillRect(x, y, w * use, h); glow(false);
    c.fillStyle = K.extra; c.fillRect(x, y - 3, 2, h + 6); c.fillRect(x + w - 2, y - 3, 2, h + 6);
  }
  // armour then extra bars along a row of cells (each per bar)
  function layerRow(R, x, y, bw, h, gap, k, dir) {
    var xx = x;
    for (var i = 0; i < R.na; i++) { cell(xx, y, bw, h, k, fill(i, R.ar), R.arc, dir || 'up'); xx += bw + gap; }
    for (var j = 0; j < R.ne; j++) { cell(xx, y, bw, h, k, fill(j, R.ex), K.extra, dir || 'up'); xx += bw + gap; }
  }
  // the time left as MM:SS (2026-11-22), IBM Plex Mono like every number in the UI; align 'left' | 'center' | 'right'
  function mmss(t) { t = Math.ceil(t); var m = Math.floor(t / 60), sec = t % 60; return (m < 10 ? '0' : '') + m + ':' + (sec < 10 ? '0' : '') + sec; }
  function timeText(R, x, y, px, align, col, lit) {
    if (R.left < 0) return;
    c.font = '600 ' + px + 'px "IBM Plex Mono", Menlo, monospace'; c.textAlign = align || 'left'; c.textBaseline = 'alphabetic';
    glow(lit !== false, col === K.amber ? GLOW : col); c.fillStyle = col || R.tc; c.fillText(mmss(R.left), x, y); glow(false);
  }
  function finish(W, H) { // CRT: scanlines and a vignette, as the old face
    glow(false);
    c.fillStyle = 'rgba(0,0,0,0.28)'; for (var y = 0; y < H; y += 4) c.fillRect(0, y, W, 2);
    var g = c.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.62);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.55)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  }

  // Each face has its own form so they read apart (Laurent 2026-11-21, "make each of the 5 more distinct"):
  // A upright columns, solid; B round, no box; C ladders of rungs (the first version, Laurent's pick); D inverted, a solid amber slab with black blocks;
  // E hairlines and hatching, no solid fills.

  // ---- A Columns: everything stands up. A slab across the top (the med fills it), ten tall bevelled health columns,
  // short layer columns under them, one tall stamina column on the right ----
  function A(W, H, R) {
    frame(8, 8, W - 16, H - 16, [0, 34, 0, 14]);
    var x0 = 22, x1 = 300, n = R.n, gap = 6, bw = (x1 - x0 - gap * (n - 1)) / n;
    var sh = R.left >= 0 ? 32 : 16, ct = R.left >= 0 ? 56 : 44, ch = 244 - ct; // 2026-11-22: room for the time in the top slab
    slab(x0, 18, x1 - x0 + 20, sh, R.use >= 0 ? 'rgba(90,168,255,0.22)' : R.hc !== K.amber ? R.hc : R.tc, 16); // red for low health or the last minutes
    if (R.use >= 0) { c.save(); c.beginPath(); c.rect(x0, 18, (x1 - x0 + 20) * R.use, sh); c.clip(); slab(x0, 18, x1 - x0 + 20, sh, K.extra, 16); c.restore(); }
    timeText(R, x0 + 8, 18 + sh - 5, 30, 'left', INK, false); // cut out of the slab, black
    for (var i = 0; i < n; i++) { // pillars: the spent part only outlined, so the ones left stand as solid columns
      var px = x0 + i * (bw + gap), f = fill(i, R.hp);
      bev(px, ct, bw, ch, [0, 9, 0, 0]); glow(false); c.strokeStyle = M(0.3); c.lineWidth = 1.5; c.stroke();
      if (f > 0) { c.save(); bev(px, ct, bw, ch, [0, 9, 0, 0]); c.clip(); glow(true, R.hc === K.amber ? GLOW : R.hc); c.fillStyle = R.hc; c.fillRect(px, ct + ch * (1 - f), bw, ch * f); c.restore(); }
    }
    slab(x0 - 4, 248, x1 - x0 + 8, 10, S(0.7), 0); hatch(x0 - 4, 248, x1 - x0 + 8, 10, INK, 6, 2); // the plinth
    vticks(x1 + 4, ct, ch, n, 8, null, 5);
    for (var b = 0; b < n; b++) { glow(false); c.fillStyle = M(0.07); c.fillRect(x0 + b * (bw + gap), 266, bw, 26); }
    layerRow(R, x0, 266, bw, 26, gap, [0, 5, 0, 0], 'up');
    slab(322, 18, 38, sh, R.sc, 10);
    cell(322, ct, 38, 292 - ct, [0, 12, 0, 0], R.sta, R.sc, 'up');
    glow(false); c.fillStyle = INK; for (var s = 1; s < n; s++) c.fillRect(322, ct + (292 - ct) * s / n - 1, 38, 2); // cut into ten
  }

  // ---- B Dial: round. A bezel with ticks all the way round, health on a 270 degree arc of ten segments, the layer arc
  // outside it, stamina on an inner arc, the med on the innermost ring, a crosshair block in the middle ----
  function B(W, H, R) {
    var cx = W / 2, cy = H / 2 + 6, n = R.n, a0 = Math.PI * 0.75, sweep = Math.PI * 1.5, gapA = 0.04;
    glow(false); c.strokeStyle = M(0.6); c.lineWidth = 2; c.beginPath(); c.arc(cx, cy, 150, 0, Math.PI * 2); c.stroke();
    c.strokeStyle = S(0.7); for (var t = 0; t < 60; t++) { var an = t / 60 * Math.PI * 2, l = t % 5 === 0 ? 10 : 4; c.lineWidth = t % 5 === 0 ? 3 : 1.5; c.beginPath(); c.moveTo(cx + Math.cos(an) * 146, cy + Math.sin(an) * 146); c.lineTo(cx + Math.cos(an) * (146 - l), cy + Math.sin(an) * (146 - l)); c.stroke(); }
    function seg(i, f, rA, rB, col, total) {
      var t0 = a0 + sweep * i / total + gapA / 2, t1 = a0 + sweep * (i + 1) / total - gapA / 2;
      c.beginPath(); c.arc(cx, cy, rB, t0, t1); c.arc(cx, cy, rA, t1, t0, true); c.closePath();
      glow(false); c.fillStyle = K.dim; c.fill();
      if (f > 0) { var tf = t0 + (t1 - t0) * f; c.beginPath(); c.arc(cx, cy, rB, t0, tf); c.arc(cx, cy, rA, tf, t0, true); c.closePath(); glow(true, col === K.amber ? GLOW : col); c.fillStyle = col; c.fill(); }
    }
    for (var i = 0; i < n; i++) seg(i, fill(i, R.hp), 98, 132, R.hc, n);
    var k = 0;
    for (var a = 0; a < R.na; a++) seg(k++, fill(a, R.ar), 120 + 16, 120 + 22, R.arc, n);
    for (var e = 0; e < R.ne; e++) seg(k++, fill(e, R.ex), 120 + 16, 120 + 22, K.extra, n);
    glow(false); c.lineWidth = 6; c.strokeStyle = K.dim; c.beginPath(); c.arc(cx, cy, 82, a0, a0 + sweep); c.stroke(); // stamina: one thin unbroken arc
    if (R.sta > 0) { glow(true, R.sc === K.amber ? GLOW : R.sc); c.strokeStyle = R.sc; c.beginPath(); c.arc(cx, cy, 82, a0, a0 + sweep * R.sta); c.stroke(); }
    var sa = a0 + sweep * R.sta; c.lineWidth = 3; c.strokeStyle = R.sc; c.beginPath(); c.moveTo(cx + Math.cos(sa) * 74, cy + Math.sin(sa) * 74); c.lineTo(cx + Math.cos(sa) * 94, cy + Math.sin(sa) * 94); c.stroke(); glow(false);
    if (R.use >= 0) { c.lineWidth = 7; c.strokeStyle = 'rgba(90,168,255,0.2)'; c.beginPath(); c.arc(cx, cy, 60, a0, a0 + sweep); c.stroke(); glow(true, 'rgba(90,168,255,0.7)'); c.strokeStyle = K.extra; c.beginPath(); c.arc(cx, cy, 60, a0, a0 + sweep * R.use); c.stroke(); glow(false); }
    var bx = cx - 26, by = cy - 26;
    bev(bx, by, 52, 52, [0, 10, 0, 0]); hatch(null, 0, 0, 0, M(0.22), 8, 2);
    c.save(); bev(bx, by, 52, 52, [0, 10, 0, 0]); c.clip(); glow(true, R.hc === K.amber ? GLOW : R.hc); c.fillStyle = R.hc; c.fillRect(bx, by + 52 * (1 - clamp(R.hp / n)), 52, 52); c.restore();
    timeText(R, cx, cy + 124, 30, 'center', R.tc); // 2026-11-22: in the dial's open bottom
    glow(false); c.fillStyle = M(0.6); c.fillRect(cx - 40, cy - 1, 10, 2); c.fillRect(cx + 30, cy - 1, 10, 2); c.fillRect(cx - 1, cy - 40, 2, 10); c.fillRect(cx - 1, cy + 30, 2, 10);
  }

  // ---- C Ladders (the first version, Laurent's pick 2026-11-21 over the second pass's Steps): three columns of rungs
  // filling from the bottom: health (wide), the armour / extra column beside it, stamina (narrow) on the right with the med
  // bar between; a slab heads each column ----
  function C(W, H, R) {
    frame(8, 8, W - 16, H - 16, [0, 0, 28, 12]);
    var top = R.left >= 0 ? 76 : 42, bot = H - 26, n = R.n, rg = 5, rh = (bot - top - rg * (n - 1)) / n; // 2026-11-22: a row for the time under the slabs
    timeText(R, 22, 66, 30, 'left', R.tc);
    function col(x, w, v, colr, cut) {
      for (var i = 0; i < n; i++) cell(x, bot - (i + 1) * rh - i * rg, w, rh, [0, cut, 0, 0], fill(i, v), colr, 'right');
    }
    slab(22, 20, 168, 14, R.hc, 14); col(22, 168, R.hp, R.hc, 8);
    vticks(196, top, bot - top, n * 2, 12, null, 10);
    // armour then extra, stacked in one column from the bottom
    var stackN = R.na + R.ne;
    if (stackN > 0) slab(218, 20, 44, 14, R.na ? R.arc : K.extra, 10);
    for (var j = 0; j < stackN; j++) {
      var isA = j < R.na, f = isA ? fill(j, R.ar) : fill(j - R.na, R.ex);
      cell(218, bot - (j + 1) * rh - j * rg, 44, rh, [0, 6, 0, 0], f, isA ? R.arc : K.extra, 'right');
    }
    // med in use: a vertical bar between, filling up
    if (R.use >= 0) { hatch(276, top, 16, bot - top, 'rgba(90,168,255,0.28)', 8, 2); glow(true, 'rgba(90,168,255,0.7)'); c.fillStyle = K.extra; c.fillRect(276, bot - (bot - top) * R.use, 16, (bot - top) * R.use); glow(false); }
    slab(304, 20, 58, 14, R.sc, 12);
    for (var s = 0; s < n; s++) cell(304, bot - (s + 1) * rh - s * rg, 58, rh, [0, 0, 0, 0], clamp(R.sta * n - s), R.sc, 'right');
  }

  // ---- D Slab: inverted. The face is a solid slab in the health colour; the bars are black: ten heavy blocks (spent ones
  // hatched), the layer as small blocks, stamina as chevrons cut out of a black band, the med along the bottom ----
  function D(W, H, R) {
    glow(false); c.fillStyle = R.hc; c.fillRect(0, 0, W, H);
    c.fillStyle = INK; bev(10, 10, W - 20, H - 20, [26, 0, 0, 26]); c.lineWidth = 4; c.strokeStyle = INK; c.stroke();
    var x0 = 24, x1 = W - 24, n = R.n, half = Math.ceil(n / 2), gap = 9, bw = (x1 - x0 - gap * (half - 1)) / half, bh = 66;
    for (var i = 0; i < n; i++) {
      var row = i < half ? 0 : 1, ci = row ? i - half : i, x = x0 + ci * (bw + gap), y = 26 + row * (bh + gap), f = fill(i, R.hp);
      var k = row ? [0, 0, 12, 0] : [12, 0, 0, 0];
      bev(x, y, bw, bh, k); c.lineWidth = 3; c.strokeStyle = INK; c.stroke();
      bev(x, y, bw, bh, k); hatch(null, 0, 0, 0, 'rgba(19,12,2,0.35)', 9, 3);
      if (f > 0) { c.save(); bev(x, y, bw, bh, k); c.clip(); c.fillStyle = INK; c.fillRect(x, y + bh * (1 - f), bw, bh * f); c.restore(); }
      if (f >= 1) { c.fillStyle = R.low ? lighten(K.red, 0.45) : HI; c.fillRect(x + bw - 16, y + bh - 16, 8, 8); } // a lit pip: the block is on
    }
    var sy = 26 + 2 * (bh + gap) + 2, sw = (x1 - x0 - 6 * (n - 1)) / n;
    var xx = x0;
    for (var a = 0; a < R.na; a++) { c.fillStyle = INK; c.fillRect(xx, sy, sw, 16); c.fillStyle = R.arc; c.fillRect(xx + 3, sy + 3 + 10 * (1 - fill(a, R.ar)), sw - 6, 10 * fill(a, R.ar)); xx += sw + 6; }
    for (var e = 0; e < R.ne; e++) { c.fillStyle = INK; c.fillRect(xx, sy, sw, 16); c.fillStyle = K.extra; c.fillRect(xx + 3, sy + 3 + 10 * (1 - fill(e, R.ex)), sw - 6, 10 * fill(e, R.ex)); xx += sw + 6; }
    var tm = R.left >= 0, by = 196, bh2 = tm ? 42 : 50; c.fillStyle = INK; c.fillRect(x0, by, x1 - x0, bh2); // 2026-11-22: 8 px lower band for the time
    var cw = (x1 - x0 - 12) / n;
    for (var s = 0; s < n; s++) {
      var cx = x0 + 6 + s * cw, fs = clamp(R.sta * n - s);
      c.beginPath(); c.moveTo(cx, by + 8); c.lineTo(cx + cw - 14, by + 8); c.lineTo(cx + cw - 3, by + bh2 / 2); c.lineTo(cx + cw - 14, by + bh2 - 8); c.lineTo(cx, by + bh2 - 8); c.lineTo(cx + 10, by + bh2 / 2); c.closePath();
      c.fillStyle = M(0.16); c.fill();
      if (fs > 0) { c.save(); c.clip(); c.fillStyle = R.staEmpty ? K.red : lighten(K.amber, 0.35); c.fillRect(cx, by, cw * fs, bh2); c.restore(); }
    }
    var my = tm ? 246 : 262, mh = tm ? 16 : 24;
    c.fillStyle = INK; c.fillRect(x0, my, x1 - x0, mh);
    if (R.use >= 0) { c.fillStyle = K.extra; c.fillRect(x0 + 4, my + 4, (x1 - x0 - 8) * R.use, mh - 8); }
    else { c.fillStyle = M(0.25); for (var d = 0; d < 6; d++) c.fillRect(x1 - 50 + d * 7, my + mh / 2 - 2, 4, 4); }
    if (tm) { c.fillStyle = INK; bev(x1 - 140, 268, 140, 36, [12, 0, 0, 0]); c.fill(); timeText(R, x1 - 8, 297, 30, 'right', R.left <= CONFIG.extract.warnMinutes * 60 ? K.red : lighten(K.amber, 0.35)); }
  }

  // ---- E Hairline: no solid fills. Thin outlines and rulers; the bars that are left are filled with fine hatching, a
  // needle marks each value; corner registration marks instead of a frame ----
  function hline(x, y, w, h) { glow(false); c.strokeStyle = M(0.45); c.lineWidth = 1.5; c.strokeRect(x + 0.5, y + 0.5, w, h); }
  function hfill(x, y, w, h, col) { hatch(x, y, w, h, col, 4, 1.6); glow(true, col === K.amber ? GLOW : col); c.strokeStyle = col; c.lineWidth = 1.5; c.strokeRect(x + 0.5, y + 0.5, w, h); glow(false); }
  function needle(x, y0, y1, col) { glow(true, col === K.amber ? GLOW : col); c.fillStyle = col; c.fillRect(x - 1, y0, 2, y1 - y0); c.beginPath(); c.moveTo(x - 6, y0 - 8); c.lineTo(x + 6, y0 - 8); c.lineTo(x, y0); c.closePath(); c.fill(); glow(false); }
  function E(W, H, R) {
    glow(false); c.fillStyle = M(0.16); // a dotted schematic grid behind everything
    for (var gx = 16; gx < W; gx += 16) for (var gy = 16; gy < H; gy += 16) c.fillRect(gx, gy, 1.5, 1.5);
    c.fillStyle = M(0.7);
    [[10, 10, 1, 1], [W - 10, 10, -1, 1], [10, H - 10, 1, -1], [W - 10, H - 10, -1, -1]].forEach(function (m) { c.fillRect(m[0] - (m[2] < 0 ? 22 : 0), m[1] - (m[3] < 0 ? 2 : 0), 22, 2); c.fillRect(m[0] - (m[2] < 0 ? 2 : 0), m[1] - (m[3] < 0 ? 22 : 0), 2, 22); });
    var x0 = 30, x1 = W - 30, n = R.n, gap = 5, bw = (x1 - x0 - gap * (n - 1)) / n;
    for (var a = 0; a < R.na + R.ne; a++) { var isA = a < R.na, f = isA ? fill(a, R.ar) : fill(a - R.na, R.ex), bx = x0 + a * (bw + gap); hline(bx, 32, bw, 12); if (f > 0) hfill(bx, 32, bw * f, 12, isA ? R.arc : K.extra); }
    ticks(x0, 56, x1 - x0, n * 2, 10, S(0.55), 10);
    for (var i = 0; i < n; i++) { var bx2 = x0 + i * (bw + gap), f2 = fill(i, R.hp); hline(bx2, 72, bw, 86); if (f2 > 0) hfill(bx2, 72 + 86 * (1 - f2), bw, 86 * f2, R.hc); }
    needle(x0 + clamp(R.hp / n) * (x1 - x0), 64, 166, R.hc);
    ticks(x0, 190, x1 - x0, n * 2, 10, S(0.55), 10);
    hline(x0, 206, x1 - x0, 26); if (R.sta > 0) hfill(x0, 206, (x1 - x0) * R.sta, 26, R.sc);
    needle(x0 + R.sta * (x1 - x0), 198, 240, R.sc);
    timeText(R, W / 2, 306, 30, 'center', R.tc); // 2026-11-22: along the bottom edge
    if (R.use >= 0) { glow(false); c.strokeStyle = 'rgba(90,168,255,0.4)'; c.setLineDash([4, 4]); c.lineWidth = 2; c.beginPath(); c.moveTo(x0, 266); c.lineTo(x1, 266); c.stroke(); c.setLineDash([]); needle(x0 + R.use * (x1 - x0), 256, 276, K.extra); hfill(x0, 262, (x1 - x0) * R.use, 8, K.extra); }
  }

  var STYLES = { A: A, B: B, C: C, D: D, E: E };
  function draw(ctx, W, H, st, style, pal) {
    c = ctx; K = palette(pal || 'player');
    var R = read(st);
    c.save(); c.shadowBlur = 0; c.fillStyle = K.bg; c.fillRect(0, 0, W, H);
    STYLES[style](W, H, R);
    finish(W, H);
    c.restore();
  }
  return { draw: draw, has: function (s) { return !!STYLES[s]; }, names: names, palettes: function () { return Object.keys((CONFIG.ui && CONFIG.ui.palettes) || { player: 1 }); } };
})();
