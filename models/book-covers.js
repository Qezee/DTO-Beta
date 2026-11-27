// Book covers (2026-11-21, Laurent: "10 books with different names, colours and covers ... symbols such as a sun, a bird,
// a tree, a spaceship, a pistol"). Ten options for Laurent to pick from in tools/book-viewer.html. Titles, colours and
// symbols here are Claude's proposals; the ones he keeps move into CONFIG (loot item art) after the pick.
// BookCovers.LIST: the ten options { id, title, author, cloth (cover colour), ink (print colour), symbol, w, d, t (m), layout }.
// layout (2026-11-21, Laurent: a different composition for each cover): classic, split, bleed, medallion, stacked, inset, band,
//   sidebar, quiet, diamond; drawn by LAYOUT[layout] in drawCover.
// BookCovers.build(id) -> THREE.Group: a closed hardback lying flat, front cover up (+y), spine on -x, its bottom at y = 0.
//   Parts: 'back', 'pages', 'front' (the printed cover, canvas texture on its top face), 'spine' (title on the spine).
//   About 60 triangles. Phong materials like the item kit.
// BookCovers.drawCover(g, W, H, b) draws one cover on a 2D canvas (used by the model and the viewer's flat sheet).
var BookCovers = (function () {
  'use strict';
  var LIST = [
    { id: 'dawn',    title: 'THE LONG DAWN',        author: 'R. ASHFORD',   cloth: '#7a2418', ink: '#d9a640', symbol: 'sun',      w: 0.18,  d: 0.13,  t: 0.032, layout: 'split' },
    { id: 'birds',   title: 'BIRDS OF OLD EARTH',   author: 'M. LINDQVIST', cloth: '#1f5a5c', ink: '#e8e0cc', symbol: 'bird',     w: 0.18,  d: 0.13,  t: 0.026, layout: 'bleed' },
    { id: 'tree',    title: 'THE LAST TREE',        author: 'A. OKAFOR',    cloth: '#2c4a2a', ink: '#d8cfa8', symbol: 'tree',     w: 0.175, d: 0.125, t: 0.03, layout: 'medallion' },
    { id: 'star',    title: 'STARWARD',             author: 'J. VANCE-ITO', cloth: '#1c2640', ink: '#c8ccd4', symbol: 'ship',     w: 0.18,  d: 0.13,  t: 0.036, layout: 'stacked' },
    { id: 'armoury', title: 'THE ARMOURY',         author: 'C. DOYLE',     cloth: '#a8823e', ink: '#1a1612', symbol: 'armoury',  w: 0.17,  d: 0.12,  t: 0.024, layout: 'inset' },
    { id: 'europa',  title: "BASTION'S TIDES",      author: 'S. MARCHETTI', cloth: '#3e5a78', ink: '#eef0f0', symbol: 'waves',    w: 0.18,  d: 0.13,  t: 0.028, layout: 'band' },
    { id: 'engine',  title: 'THE QUIET ENGINE',     author: 'ADAMAN LYS',  cloth: '#2a2b2e', ink: '#e07a2a', symbol: 'gear',     w: 0.18,  d: 0.13,  t: 0.04, layout: 'sidebar' },
    { id: 'night',   title: 'SMALL HOURS',          author: 'E. MORROW',    cloth: '#4a2a4e', ink: '#e8d8a8', symbol: 'moon',     w: 0.165, d: 0.12,  t: 0.022, layout: 'quiet' },
    { id: 'rings',   title: 'THE RINGED WORLD',     author: 'P. ADEYEMI',   cloth: '#c8a030', ink: '#2a1e10', symbol: 'planet',   w: 0.18,  d: 0.13,  t: 0.034, layout: 'diamond' },
    { id: 'astropod', title: 'ASTROPOD ECOLOGY',   author: 'F. JASS',      cloth: '#141414', ink: '#d8d4c8', symbol: 'astropod',   w: 0.18,  d: 0.13,  t: 0.03, layout: 'classic' }
  ];
  var BY = {}; LIST.forEach(function (b) { BY[b.id] = b; });
  var FONT = '"Helvetica Neue", Helvetica, Arial, sans-serif', SERIF = 'Georgia, "Times New Roman", serif';

  // ---- symbols: each drawn in a box s wide centred at (cx, cy), in the current fillStyle / strokeStyle ----
  var SYM = {
    sun: function (g, cx, cy, s) {
      g.beginPath(); g.arc(cx, cy, s * 0.2, 0, Math.PI * 2); g.fill();
      for (var i = 0; i < 16; i++) { var a = i * Math.PI / 8, r0 = s * 0.27, r1 = i % 2 ? s * 0.38 : s * 0.48, wa = 0.09;
        g.beginPath(); g.moveTo(cx + Math.cos(a - wa) * r0, cy + Math.sin(a - wa) * r0); g.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
        g.lineTo(cx + Math.cos(a + wa) * r0, cy + Math.sin(a + wa) * r0); g.closePath(); g.fill(); }
    },
    bird: function (g, cx, cy, s) { // a swallow in flight: two swept wings, a forked tail
      g.save(); g.translate(cx, cy); g.scale(s / 100, s / 100); g.beginPath();
      g.moveTo(-6, -4); g.bezierCurveTo(-20, -30, -40, -38, -50, -36); g.bezierCurveTo(-36, -24, -24, -10, -12, 2);
      g.lineTo(-14, 30); g.lineTo(-4, 14); g.lineTo(0, 8); g.lineTo(4, 14); g.lineTo(14, 30); g.lineTo(12, 2);
      g.bezierCurveTo(24, -10, 36, -24, 50, -36); g.bezierCurveTo(40, -38, 20, -30, 6, -4);
      g.bezierCurveTo(4, -14, -4, -14, -6, -4); g.closePath(); g.fill();
      g.beginPath(); g.arc(0, -12, 6, 0, Math.PI * 2); g.fill(); g.restore();
    },
    tree: function (g, cx, cy, s) { // a round crown on a trunk with roots
      g.save(); g.translate(cx, cy); g.scale(s / 100, s / 100);
      [[0, -22, 26], [-20, -8, 20], [20, -8, 20], [-12, -36, 18], [12, -36, 18], [0, -4, 18]].forEach(function (c) { g.beginPath(); g.arc(c[0], c[1], c[2], 0, Math.PI * 2); g.fill(); });
      g.beginPath(); g.moveTo(-5, 4); g.lineTo(-6, 34); g.lineTo(-18, 44); g.lineTo(18, 44); g.lineTo(6, 34); g.lineTo(5, 4); g.closePath(); g.fill();
      g.restore();
    },
    ship: function (g, cx, cy, s) { // a rocket climbing, fins and a flame, with three stars
      g.save(); g.translate(cx, cy); g.rotate(-0.5); g.scale(s / 100, s / 100);
      g.beginPath(); g.moveTo(0, -46); g.bezierCurveTo(14, -30, 14, 10, 10, 22); g.lineTo(-10, 22); g.bezierCurveTo(-14, 10, -14, -30, 0, -46); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(-10, 4); g.lineTo(-22, 26); g.lineTo(-10, 22); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(10, 4); g.lineTo(22, 26); g.lineTo(10, 22); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(-6, 26); g.lineTo(0, 44); g.lineTo(6, 26); g.closePath(); g.fill();
      g.save(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(0, -16, 5, 0, Math.PI * 2); g.fill(); g.restore();
      g.restore();
      [[-0.36, -0.3, 3], [0.34, -0.38, 2.5], [0.3, 0.3, 2]].forEach(function (p) { g.beginPath(); g.arc(cx + p[0] * s, cy + p[1] * s, p[2] * s / 100 * 1.6, 0, Math.PI * 2); g.fill(); });
    },
    pistol: function (g, cx, cy, s) { // an old revolver in profile, muzzle left
      g.save(); g.translate(cx, cy); g.scale(s / 100, s / 100);
      g.fillRect(-48, -16, 58, 10);                       // barrel
      g.fillRect(-48, -20, 4, 4);                         // front sight
      g.beginPath(); g.roundRect ? g.roundRect(-2, -20, 28, 22, 4) : g.rect(-2, -20, 28, 22); g.fill(); // cylinder and frame
      g.beginPath(); g.moveTo(22, -18); g.lineTo(32, -26); g.lineTo(34, -20); g.lineTo(26, -10); g.closePath(); g.fill(); // hammer
      g.beginPath(); g.moveTo(20, -2); g.bezierCurveTo(30, 6, 36, 26, 40, 40); g.lineTo(22, 42); g.bezierCurveTo(20, 24, 12, 10, 8, 2); g.closePath(); g.fill(); // grip
      g.lineWidth = 3.5; g.beginPath(); g.arc(6, 6, 8, 0, Math.PI); g.stroke(); // trigger guard
      g.restore();
    },
    armoury: function (g, cx, cy, s) { // a heater shield, a rim cut inside it, and a pistol across its face (a dark gap round the gun)
      g.save(); g.translate(cx, cy); g.scale(s / 100, s / 100);
      function shield(sc) { g.beginPath(); g.moveTo(-34 * sc, -40 * sc); g.lineTo(34 * sc, -40 * sc); g.quadraticCurveTo(36 * sc, 10 * sc, 0, 46 * sc); g.quadraticCurveTo(-36 * sc, 10 * sc, -34 * sc, -40 * sc); g.closePath(); }
      shield(1); g.fill();
      g.save(); g.globalCompositeOperation = 'destination-out'; g.lineWidth = 2.5; shield(0.84); g.stroke();
      g.lineWidth = 9; g.save(); g.translate(1, 0); g.scale(0.74, 0.74); gunPath(g); g.stroke(); g.restore(); g.restore();
      g.save(); g.translate(1, 0); g.scale(0.74, 0.74); gunPath(g); g.fill(); g.restore();
      g.restore();
    },
    waves: function (g, cx, cy, s) { // a moon over three waves
      g.beginPath(); g.arc(cx, cy - s * 0.18, s * 0.17, 0, Math.PI * 2); g.fill();
      g.lineWidth = s * 0.05; g.lineCap = 'round';
      for (var r = 0; r < 3; r++) { var y = cy + s * 0.1 + r * s * 0.12; g.beginPath();
        for (var i = 0; i <= 24; i++) { var x = cx - s * 0.45 + i * s * 0.9 / 24, yy = y + Math.sin(i / 24 * Math.PI * 4 + r) * s * 0.03; i ? g.lineTo(x, yy) : g.moveTo(x, yy); }
        g.stroke(); }
    },
    gear: function (g, cx, cy, s) {
      var n = 10, r0 = s * 0.32, r1 = s * 0.42; g.beginPath();
      for (var i = 0; i < n * 4; i++) { var a = i * Math.PI * 2 / (n * 4), r = (i % 4 < 2) ? r1 : r0; i ? g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r) : g.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
      g.closePath(); g.moveTo(cx + s * 0.13, cy); g.arc(cx, cy, s * 0.13, 0, Math.PI * 2, true); g.fill('evenodd');
    },
    moon: function (g, cx, cy, s) { // a crescent and four stars
      g.beginPath(); g.arc(cx - s * 0.04, cy, s * 0.3, 0, Math.PI * 2); g.arc(cx + s * 0.08, cy - s * 0.06, s * 0.26, 0, Math.PI * 2, true); g.fill('evenodd');
      [[0.3, -0.3, 0.05], [0.38, 0.05, 0.035], [0.22, 0.3, 0.04], [-0.38, -0.36, 0.03]].forEach(function (p) { star(g, cx + p[0] * s, cy + p[1] * s, p[2] * s); });
    },
    planet: function (g, cx, cy, s) { // a ringed planet, tilted
      g.save(); g.translate(cx, cy); g.rotate(-0.35);
      g.lineWidth = s * 0.05; g.beginPath(); g.ellipse(0, 0, s * 0.46, s * 0.13, 0, Math.PI, Math.PI * 2); g.stroke(); // back of the ring
      g.beginPath(); g.arc(0, 0, s * 0.25, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(0, 0, s * 0.46, s * 0.13, 0, 0, Math.PI); g.stroke(); // front of the ring
      g.restore();
    },
    astropod: function (g, cx, cy, s) { // an Astropod's face head-on, made to frighten: blind (no eyes, R10); a low, wide carapace of
      // three plates hooked at the ends, clawed front legs reaching out, whip antennae, a hanging split maw of long interlocking
      // needles, narrow serrated mandibles; dark gaps keep each part apart at book size
      g.save(); g.translate(cx, cy - s * 0.05); g.scale(s / 74, s / 74); g.lineCap = 'round'; g.lineJoin = 'round';
      function tri(a, b, c) { g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(c[0], c[1]); g.closePath(); g.fill(); }
      function cut(fn) { g.save(); g.globalCompositeOperation = 'destination-out'; fn(); g.restore(); }
      function plate(y, hw, rise) { g.beginPath(); g.moveTo(-hw - 12, y + 2);
        g.quadraticCurveTo(-hw + 2, y + 2, -hw + 3, y + 11); g.quadraticCurveTo(-hw * 0.45, y - rise, 0, y - rise);
        g.quadraticCurveTo(hw * 0.45, y - rise, hw - 3, y + 11); g.quadraticCurveTo(hw - 2, y + 2, hw + 12, y + 2);
        g.quadraticCurveTo(hw - 1, y + 14, hw - 9, y + 16); g.quadraticCurveTo(0, y + 6, -hw + 9, y + 16);
        g.quadraticCurveTo(-hw + 1, y + 14, -hw - 12, y + 2); g.closePath(); }
      // whip antennae, long, falling past everything
      g.lineWidth = 1.8; [-1, 1].forEach(function (k) { g.beginPath(); g.moveTo(k * 14, -8); g.bezierCurveTo(k * 48, -30, k * 70, -10, k * 64, 30); g.quadraticCurveTo(k * 62, 46, k * 56, 54); g.stroke(); });
      // carapace, back to front; each plate drawn, then a dark gap cut along its front edge so the next one stands apart
      [[-38, 52, 8], [-29, 46, 7], [-20, 40, 6]].forEach(function (p) { var y = p[0], hw = p[1];
        cut(function () { g.lineWidth = 5; plate(y, hw, p[2]); g.stroke(); }); plate(y, hw, p[2]); g.fill();
        [-2, -1, 1, 2].forEach(function (i) { var x = i * hw * 0.24, yy = y - p[2] + Math.pow(i / 4, 2) * 10, o = i < 0 ? -1 : 1; tri([x - 2.4, yy + 1.5], [x + 2.4, yy + 1.5], [x + o * (4 + Math.abs(i) * 3), yy - 6]); }); // rim barbs
      });
      // front legs: two pairs reaching forward from under the plates, a knee, a big hooked claw
      g.lineWidth = 3.2;
      [[-1, 0], [1, 0], [-1, 1], [1, 1]].forEach(function (q) { var k = q[0], b = q[1], r = [k * (26 - b * 4), -6 + b * 8], kn = [k * (54 - b * 8), -10 + b * 14], ft = [k * (48 - b * 14), 26 + b * 14];
        cut(function () { g.lineWidth = 6; g.beginPath(); g.moveTo(kn[0], kn[1]); g.lineTo(ft[0], ft[1]); g.stroke(); });
        g.lineWidth = 3.2; g.beginPath(); g.moveTo(r[0], r[1]); g.lineTo(kn[0], kn[1]); g.lineTo(ft[0], ft[1]); g.stroke();
        g.beginPath(); g.arc(kn[0], kn[1], 2.4, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.moveTo(ft[0] + k * 2.5, ft[1] - 1); g.quadraticCurveTo(ft[0] - k * 1, ft[1] + 10, ft[0] - k * 8, ft[1] + 8); g.lineTo(ft[0] - k * 2, ft[1] + 4); g.lineTo(ft[0] - k * 2.5, ft[1] - 2); g.closePath(); g.fill(); });
      // the head: a low brow tucked under the front plate (a dark gap round it), no eyes, opening below into the two halves of the maw
      function head() { g.beginPath(); g.moveTo(-28, -6); g.quadraticCurveTo(0, -14, 28, -6); g.quadraticCurveTo(29, 10, 19, 24); g.quadraticCurveTo(10, 36, 0, 38);
        g.quadraticCurveTo(-10, 36, -19, 24); g.quadraticCurveTo(-29, 10, -28, -6); g.closePath(); }
      cut(function () { g.lineWidth = 5; head(); g.stroke(); }); head(); g.fill();
      cut(function () {
        g.beginPath(); g.moveTo(0, -5); g.bezierCurveTo(14, -4, 19, 12, 13, 28); g.quadraticCurveTo(8, 38, 0, 42); g.quadraticCurveTo(-8, 38, -13, 28);
        g.bezierCurveTo(-19, 12, -14, -4, 0, -5); g.closePath(); g.fill(); // the gaping maw
        g.lineWidth = 1.3; [-1, 1].forEach(function (k) { g.beginPath(); g.moveTo(k * 7, -10); g.quadraticCurveTo(k * 18, -9, k * 25, -3); g.stroke(); }); // brow ridge
      });
      // heavy curved fangs from both lips, hooking in and down, offset so they interlock; two more hang from the top of the maw
      [[3, 10.5, 6], [11, 14.2, 8.5], [19, 14.6, 9], [27, 12.4, 7.5], [34, 8.4, 5]].forEach(function (n) {
        [-1, 1].forEach(function (k) { var y = n[0] + (k > 0 ? 3.5 : 0), x = k * n[1], L = n[2];
          g.beginPath(); g.moveTo(x, y - 2.4); g.quadraticCurveTo(x - k * L * 0.6, y - 1, x - k * L, y + 4); g.quadraticCurveTo(x - k * L * 0.45, y + 1.6, x, y + 2.4); g.closePath(); g.fill(); }); });
      [-1, 1].forEach(function (k) { g.beginPath(); g.moveTo(k * 4.5, -3); g.quadraticCurveTo(k * 3.5, 2, k * 3.2, 7); g.quadraticCurveTo(k * 2, 2, k * 1, -3); g.closePath(); g.fill(); });
      // drool strands hanging from the maw
      g.lineWidth = 1; [[-4, 40, 50], [-1, 41, 58], [3, 41, 54], [6, 39, 47]].forEach(function (d) { g.beginPath(); g.moveTo(d[0], d[1]); g.quadraticCurveTo(d[0] + 1.5, (d[1] + d[2]) / 2, d[0], d[2]); g.stroke(); g.beginPath(); g.arc(d[0], d[2] + 1.2, 1.2, 0, Math.PI * 2); g.fill(); });
      // narrow sickle mandibles from the head's lower sides, curving down and in, tips apart; saw teeth inside; a dark gap round each
      function mand(k) { g.beginPath(); g.moveTo(k * 20, 12); g.bezierCurveTo(k * 32, 20, k * 32, 40, k * 16, 52); g.lineTo(k * 10, 54);
        g.quadraticCurveTo(k * 24, 40, k * 17, 22); g.closePath(); }
      [-1, 1].forEach(function (k) { cut(function () { g.lineWidth = 4; mand(k); g.stroke(); }); mand(k); g.fill();
        [[24, 21], [31, 23.5], [38, 23], [45, 19.5]].forEach(function (p) { tri([k * p[1], p[0] - 1.8], [k * p[1], p[0] + 1.8], [k * (p[1] - 5), p[0] + 1.5]); }); });
      g.restore();
    }
  };
  function gunPath(g) { g.beginPath(); g.moveTo(-48, -16); g.lineTo(-48, -20); g.lineTo(-44, -20); g.lineTo(-44, -16); g.lineTo(-2, -16);
    g.lineTo(-2, -20); g.lineTo(22, -20); g.lineTo(32, -26); g.lineTo(34, -20); g.lineTo(26, -10); g.lineTo(26, -2);
    g.bezierCurveTo(32, 8, 36, 26, 40, 40); g.lineTo(22, 42); g.bezierCurveTo(20, 26, 14, 14, 10, 6); g.quadraticCurveTo(6, 14, 0, 8);
    g.lineTo(0, 2); g.lineTo(-2, 2); g.lineTo(-2, -6); g.lineTo(-48, -6); g.closePath(); }
  function star(g, x, y, r) { g.beginPath(); for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.42 : r; i ? g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : g.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); g.fill(); }

  function fitText(g, txt, maxW, px, weight, font) { var p = px; do { g.font = weight + ' ' + p + 'px ' + font; p -= 1; } while (g.measureText(txt).width > maxW && p > 6); }
  // Helpers for the layouts. sym() draws the symbol on its own layer (cut-outs show what is under it) in any colour.
  function sym(g, W, H, b, cx, cy, size, col) { var lay = document.createElement('canvas'); lay.width = W; lay.height = H; var lg = lay.getContext('2d');
    lg.fillStyle = col || b.ink; lg.strokeStyle = col || b.ink; SYM[b.symbol](lg, cx, cy, size); g.drawImage(lay, 0, 0); }
  function wrap(g, txt, maxW) { var words = txt.split(' '), lines = [], cur = '';
    words.forEach(function (w) { var t = cur ? cur + ' ' + w : w; if (g.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }); lines.push(cur); return lines; }
  function title(g, b, x, y, maxW, px, lh, align, col, font) { // wrapped title, lines centred on y as a block
    g.textAlign = align || 'center'; g.textBaseline = 'middle'; g.fillStyle = col || b.ink; g.font = '700 ' + px + 'px ' + (font || SERIF);
    var lines = wrap(g, b.title, maxW), y0 = y - (lines.length - 1) * lh / 2;
    lines.forEach(function (l, i) { fitText(g, l, maxW, px, '700', font || SERIF); g.fillText(l, x, y0 + i * lh); }); return lines.length; }
  function author(g, b, x, y, maxW, px, align, col) { g.textAlign = align || 'center'; g.textBaseline = 'middle'; g.fillStyle = col || b.ink; fitText(g, b.author, maxW, px, '500', FONT); g.fillText(b.author, x, y); }
  function frame(g, W, H, b, m, thin) { g.strokeStyle = b.ink; g.lineWidth = W * (thin ? 0.004 : 0.012); g.strokeRect(m, m, W - 2 * m, H - 2 * m); }
  function rule(g, x0, x1, y, w, col) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); }
  var LAYOUT = {
    classic: function (g, W, H, b) { // title at the top, the symbol in the middle, the author at the foot
      // no frame (Laurent, 2026-11-21: removed on Astropod Ecology)
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = b.ink; fitText(g, b.title, W * 0.76, W * 0.1, '700', SERIF); g.fillText(b.title, W / 2, H * 0.16); // one line, shrunk to fit
      sym(g, W, H, b, W / 2, H * 0.51, W * 0.5); author(g, b, W / 2, H * 0.9, W * 0.6, W * 0.03); // small (Laurent, 2026-11-21)
    },
    split: function (g, W, H, b) { // the top 60 % printed solid in the ink colour, the symbol knocked out of it in the cloth colour; title and author below
      g.fillStyle = b.ink; g.fillRect(0, 0, W, H * 0.6);
      sym(g, W, H, b, W / 2, H * 0.3, W * 0.62, b.cloth);
      title(g, b, W / 2, H * 0.73, W * 0.8, W * 0.105, W * 0.115);
      rule(g, W * 0.4, W * 0.6, H * 0.84, 2, b.ink); author(g, b, W / 2, H * 0.9, W * 0.6, W * 0.05);
    },
    bleed: function (g, W, H, b) { // a huge symbol running off the right edge; title stacked and left-aligned at the bottom left; author top left
      sym(g, W, H, b, W * 0.6, H * 0.36, W * 0.92);
      author(g, b, W * 0.08, H * 0.07, W * 0.6, W * 0.05, 'left');
      rule(g, W * 0.08, W * 0.35, H * 0.105, 2, b.ink);
      g.font = '700 ' + (W * 0.12) + 'px ' + SERIF; var lines = wrap(g, b.title, W * 0.6);
      lines.forEach(function (l, i) { g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = b.ink; fitText(g, l, W * 0.84, W * 0.12, '700', SERIF); g.fillText(l, W * 0.08, H * 0.93 - (lines.length - 1 - i) * W * 0.13); });
    },
    medallion: function (g, W, H, b) { // the symbol in a ringed circle in the middle; author small at the top, title big at the bottom
      author(g, b, W / 2, H * 0.09, W * 0.6, W * 0.048);
      rule(g, W * 0.2, W * 0.8, H * 0.13, 1.5, b.ink);
      g.strokeStyle = b.ink; g.lineWidth = W * 0.014; g.beginPath(); g.arc(W / 2, H * 0.43, W * 0.32, 0, Math.PI * 2); g.stroke();
      g.lineWidth = W * 0.004; g.beginPath(); g.arc(W / 2, H * 0.43, W * 0.35, 0, Math.PI * 2); g.stroke();
      sym(g, W, H, b, W / 2, H * 0.44, W * 0.4);
      title(g, b, W / 2, H * 0.83, W * 0.84, W * 0.12, W * 0.13);
    },
    stacked: function (g, W, H, b) { // the title huge, one word a line, filling the top; a thin rule; small symbol bottom right, author bottom left
      var words = b.title.split(' '), n = words.length, px = Math.min(W * 0.34, H * 0.42 / n);
      words.forEach(function (w, i) { g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = b.ink; fitText(g, w, W * 0.86, px, '900', FONT); g.fillText(w, W * 0.07, H * 0.12 + (i + 1) * px * 0.95); });
      rule(g, W * 0.07, W * 0.93, H * 0.66, 3, b.ink);
      sym(g, W, H, b, W * 0.7, H * 0.81, W * 0.36);
      author(g, b, W * 0.07, H * 0.92, W * 0.4, W * 0.05, 'left');
    },
    inset: function (g, W, H, b) { // author between two rules at the top; a solid panel in the ink colour with the symbol knocked out; title below
      rule(g, W * 0.1, W * 0.9, H * 0.06, 1.5, b.ink); author(g, b, W / 2, H * 0.095, W * 0.6, W * 0.048); rule(g, W * 0.1, W * 0.9, H * 0.13, 1.5, b.ink);
      g.fillStyle = b.ink; g.fillRect(W * 0.14, H * 0.18, W * 0.72, H * 0.5);
      g.strokeStyle = b.cloth; g.lineWidth = 2; g.strokeRect(W * 0.17, H * 0.18 + W * 0.03, W * 0.66, H * 0.5 - W * 0.06);
      sym(g, W, H, b, W / 2, H * 0.43, W * 0.52, b.cloth);
      title(g, b, W / 2, H * 0.8, W * 0.84, W * 0.13, W * 0.14);
    },
    band: function (g, W, H, b) { // the symbol big in the upper part; a solid band across the lower third carrying the title in the cloth colour; author under it
      sym(g, W, H, b, W / 2, H * 0.32, W * 0.68);
      g.fillStyle = b.ink; g.fillRect(0, H * 0.63, W, H * 0.17);
      title(g, b, W / 2, H * 0.715, W * 0.86, W * 0.11, W * 0.11, 'center', b.cloth);
      author(g, b, W / 2, H * 0.89, W * 0.6, W * 0.05);
    },
    sidebar: function (g, W, H, b) { // a solid stripe down the left with the author running up it; title right-aligned at the top; symbol low
      g.fillStyle = b.ink; g.fillRect(0, 0, W * 0.16, H);
      g.save(); g.translate(W * 0.08, H * 0.5); g.rotate(-Math.PI / 2); author(g, b, 0, 0, H * 0.7, W * 0.07, 'center', b.cloth); g.restore();
      g.font = '700 ' + (W * 0.12) + 'px ' + SERIF; var lines = wrap(g, b.title, W * 0.66);
      lines.forEach(function (l, i) { g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillStyle = b.ink; fitText(g, l, W * 0.72, W * 0.12, '700', SERIF); g.fillText(l, W * 0.92, H * 0.12 + i * W * 0.135); });
      rule(g, W * 0.5, W * 0.92, H * 0.12 + lines.length * W * 0.135, 2, b.ink);
      sym(g, W, H, b, W * 0.58, H * 0.7, W * 0.52);
    },
    quiet: function (g, W, H, b) { // corner marks only, much empty cloth; a small symbol above the title in the middle, author under it
      g.strokeStyle = b.ink; g.lineWidth = 2; var m = W * 0.07, L = W * 0.1;
      [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]].forEach(function (c) { g.beginPath(); g.moveTo(c[0] + c[2] * L, c[1]); g.lineTo(c[0], c[1]); g.lineTo(c[0], c[1] + c[3] * L); g.stroke(); });
      sym(g, W, H, b, W / 2, H * 0.4, W * 0.26);
      title(g, b, W / 2, H * 0.56, W * 0.8, W * 0.1, W * 0.11);
      rule(g, W * 0.44, W * 0.56, H * 0.63, 1.5, b.ink);
      author(g, b, W / 2, H * 0.68, W * 0.6, W * 0.045);
    },
    diamond: function (g, W, H, b) { // a double rule with the author at the top; the symbol in a diamond; title in two lines at the bottom
      rule(g, W * 0.08, W * 0.92, H * 0.07, 3, b.ink); rule(g, W * 0.08, W * 0.92, H * 0.085, 1, b.ink);
      author(g, b, W / 2, H * 0.12, W * 0.6, W * 0.048);
      var cx = W / 2, cy = H * 0.44, r = W * 0.36; g.strokeStyle = b.ink; g.lineWidth = W * 0.012;
      g.beginPath(); g.moveTo(cx, cy - r); g.lineTo(cx + r, cy); g.lineTo(cx, cy + r); g.lineTo(cx - r, cy); g.closePath(); g.stroke();
      sym(g, W, H, b, cx, cy, W * 0.42);
      title(g, b, W / 2, H * 0.84, W * 0.84, W * 0.11, W * 0.12);
      rule(g, W * 0.08, W * 0.92, H * 0.95, 1, b.ink);
    }
  };
  // A front cover: cloth colour, the book's layout (title, symbol, author), then a light wear pass (rubbed edges, a few scuffs)
  function drawCover(g, W, H, b) {
    g.fillStyle = b.cloth; g.fillRect(0, 0, W, H);
    (LAYOUT[b.layout] || LAYOUT.classic)(g, W, H, b);
    wear(g, W, H, b.id);
  }
  function rnd(seed) { var s = 0; for (var i = 0; i < seed.length; i++) s = (s * 31 + seed.charCodeAt(i)) >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function wear(g, W, H, id) {
    var r = rnd(id); g.save();
    var gr = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.7);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.35)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    for (var i = 0; i < 40; i++) { g.fillStyle = 'rgba(255,255,255,' + (0.03 + r() * 0.05) + ')'; g.fillRect(r() * W, r() * H, 1 + r() * W * 0.08, 1 + r() * 2); }
    g.restore();
  }
  function drawSpine(g, W, H, b) { // W along the spine's length, H its thickness
    g.fillStyle = b.cloth; g.fillRect(0, 0, W, H);
    g.fillStyle = b.ink; g.fillRect(W * 0.04, H * 0.12, W * 0.004, H * 0.76); g.fillRect(W * 0.956, H * 0.12, W * 0.004, H * 0.76);
    g.textAlign = 'center'; g.textBaseline = 'middle'; fitText(g, b.title, W * 0.7, H * 0.5, '700', SERIF); g.fillText(b.title, W * 0.46, H * 0.54);
    fitText(g, b.author.split(' ').pop(), W * 0.12, H * 0.12, '500', FONT); g.fillText(b.author.split(' ').pop(), W * 0.88, H * 0.54);
    wear(g, W, H, b.id + 's');
  }
  var texCache = {};
  function tex(key, w, h, draw) {
    if (texCache[key]) return texCache[key];
    var cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h);
    var t = new THREE.CanvasTexture(cv); t.anisotropy = 4;
    return (texCache[key] = t);
  }
  function hex(c) { return new THREE.Color(c); }
  function build(id) {
    var b = BY[id] || LIST[0], g = new THREE.Group(); g.name = 'book_' + b.id;
    var cl = new THREE.MeshPhongMaterial({ color: hex(b.cloth), shininess: 6 });
    var pagesM = new THREE.MeshPhongMaterial({ color: 0xd8d0b8, shininess: 2 });
    // w = the book's height (along z, the spine's length), d = its width (along x); spine on -x
    var bt = 0.003, H = b.w, Wd = b.d;
    var back = new THREE.Mesh(new THREE.BoxGeometry(Wd, bt, H), cl); back.position.y = bt / 2; back.name = 'back'; g.add(back);
    var pages = new THREE.Mesh(new THREE.BoxGeometry(Wd - 0.006, b.t - 2 * bt, H - 0.008), pagesM); pages.position.set(0.001, b.t / 2, 0); pages.name = 'pages'; g.add(pages);
    // front board: the cover texture on its top face (+y = group 2 of BoxGeometry); the canvas top is at -z
    var coverT = tex('c_' + b.id, 368, 512, function (gg, W, Hh) { drawCover(gg, W, Hh, b); });
    var front = new THREE.Mesh(new THREE.BoxGeometry(Wd, bt, H), [cl, cl, new THREE.MeshPhongMaterial({ map: coverT, shininess: 6 }), cl, cl, cl]);
    front.position.y = b.t - bt / 2; front.name = 'front'; g.add(front);
    var spineT = tex('s_' + b.id, 512, 96, function (gg, W, Hh) { drawSpine(gg, W, Hh, b); });
    var spine = new THREE.Mesh(new THREE.BoxGeometry(0.006, b.t, H + 0.002), [cl, new THREE.MeshPhongMaterial({ map: spineT, shininess: 6 }), cl, cl, cl, cl]);
    spine.position.set(-Wd / 2 - 0.001, b.t / 2, 0); spine.name = 'spine'; g.add(spine);
    g.userData.book = b;
    return g;
  }
  return { LIST: LIST, build: build, drawCover: drawCover, drawSpine: drawSpine };
})();
