// Keycards per map and the Keycard Wallet (2026-11-22, Laurent; keycards-build-plan.md, R1257 to R1266).
// M1: the looks (tools/keycard-viewer.html). M2: item-models.js builds every map key with Keycards.build (ItemLook spec { kind: 'key', unique, map, hex }).
//
// Laurent: every map has its own card design and every key its own colour; The RIG = hard corporate cards with LysCo
// branding (ref-7), Asclepius = medical-shaped see-through acrylic tags (ref-2). Printed: the key's name, the map's logo
// (TODO_LOGO when a map has none), a random set of numbers and codes, seeded by the key's name so a key always reads the same.
// Colours: Claude's suggested sets (keycards-build-plan.md), Laurent picks or changes them.
//
// Keycards.SETS = CONFIG.keycards.sets: { name, maps, prefixes, logo, family, look, keys: [{ name, colour, hex }], spare: [{ colour, hex }] }
// Keycards.LOOKS[setId][A|B]: { name, note }; Keycards.WALLET_LOOKS[A|B|C]: { name, note }
// Keycards.build(setId, look, keyName, hex, opts) -> THREE.Group lying flat, face up (+y), its bottom at y = 0, centred.
//   opts.chain: Asclepius tags get their short ball chain. userData: { w, d } footprint (m), tris.
// Keycards.drawFace(g, W, H, setId, look, keyName, hex) draws a card's face on a 2D canvas (the model's texture).
// Keycards.buildWallet(look, open, cards) -> THREE.Group; cards = [hex...] shown inside when open (up to 12).
// Keycards.codes(keyName) -> { id, ref, serial, num, bits } (seeded).
var Keycards = (function () {
  'use strict';
  var PI = Math.PI, MM = 0.001;

  // ---------- data ----------
  // The sets (colours, logo, picked design per map) live in CONFIG.keycards (config.js); rules in rules/keycards.js.
  var SETS = CONFIG.keycards.sets;
  var LOOKS = { // the options shown in the viewer, per design family
    rig: {
      A: { name: 'A. Hazard badge', note: 'Portrait badge after ref-7: a black card under a clear acrylic sheet held by four black screws, hazard stripes in the key colour top and bottom, the two-tone LysCo mark at the top, white LysCo mark on an orange plate at the bottom, the key name, ID and REF numbers, three warning marks and a code block.' },
      B: { name: 'B. Framed card', note: 'Landscape card: a slate metal frame with an orange LysCo inlay line over an insert in the key colour, brass contacts on the left end, two screws; the key name, the LysCo mark and the codes printed on the insert.' }
    },
    asc: {
      A: { name: 'A. Acrylic tag', tint: true, note: 'After ref-2: a tag cut from fluorescent acrylic in the key colour, its edges glowing, a clear front sheet offset on top, two ears with chain holes, frosted etching: diagonal stripes, a big two-digit number, the key name, the Lazarus logo and a code line.' },
      B: { name: 'B. Medical capsule', tint: true, note: 'A pill-shaped tag: tinted acrylic under a clear sheet, a medical cross cut through both (its edges glow), an etched pulse line, the key name, the Lazarus logo and the codes; a chain hole at the right end.' }
    }
  };
  // 2026-11-22: designs for the future maps (Grand Station, Prison, Battlecruiser), from Laurent's other references
  LOOKS.sd = { A: { name: 'SD-card frame (ref-1)', note: 'An SD-card shaped black frame with blue groove lines, brass contacts at the left end, three screws; a holographic insert in the key colour slides out of the right side, printed with the key name, a bar, the logo, a + mark and the codes.' } };
  LOOKS.flat = { A: { name: 'Printed card A (ref-3)', note: 'A thin flat card: black with a white band and lanyard slot at the left end, a key-colour corner block with a big number, a code block, the key name and the logo.' } };
  LOOKS.tether = { A: { name: 'Tethered card (ref-4)', note: 'A thick brushed-steel card with key-colour side rails, three raised ribs, a green circuit chip window, a logo plate; on a black cable to a triangular steel fob.' } };
  LOOKS.frame = { A: { name: 'Framed acrylic A: L frame (ref-5)', tint: true, note: 'A fluorescent acrylic sheet in the key colour, etched with an ID box, code block, name box, ruler and circuit traces; a light grey printed frame on its left and top with grip ribs, a big screw, a key-colour square and two small lights, a hanging tab.' } };
  LOOKS.rugged = { A: { name: 'Rugged case A: panel (ref-6)', note: 'A thick case whose shell is the key colour, a lanyard slot at the top, an inset brushed-steel panel with four screws, a key-colour plate with a code block, arrows and vents, the key name; three steel connector teeth at the bottom.' } };
  var WALLET_PICK = CONFIG.keycards.walletPick; // R1271 (Laurent): the Rubber pouch
  var WALLET_LOOKS = {
    A: { name: 'A. Polymer case', note: 'A slate polymer clamshell with a LysCo-orange band and the LysCo mark, two latches; open, the 12 cards stand in slots.' },
    B: { name: 'B. Steel rack', note: 'A brushed steel case with a ribbed sliding cover and black rubber corners; open, the cover slides back over the 12 cards.' },
    C: { name: 'C. Rubber pouch', note: 'A black rubber-coated pouch with a fold-over flap and an orange pull tab; open, the card tops show over the edge.' }
  };

  // Laurent's logos cut to grids (sketches/logos/png-grid.py; LysCo two-tone: L = Lys, C = the orange CO), run-length coded.
  var LOGO = {
    lysco: { w: 140, rows: [
      'L9.131',
      'L9.131',
      'L9.78C18.12C19.4',
      'L9.75C23.7C25.1',
      'L9.74C25.5C26.1',
      'L9.73C26.4C28',
      'L9.72C28.3C28',
      'L9.72C28.2C29',
      'L9.71C29.2C29',
      'L9.11L7.14L7.6L13.13C29.2C29',
      'L9.11L8.12L8.4L17.11C28.3C29',
      'L9.11L8.12L8.2L20.10C10.8C10.2C11.9C10',
      'L9.11L9.11L7.3L21.9C10.8C10.2C10.10C9.1',
      'L9.12L8.10L8.2L23.8C9.9C9.3C10.10C9.1',
      'L9.12L8.10L8.2L23.7C10.9C10.2C10.9C10.1',
      'L9.12L8.10L7.3L24.6C10.8C11.2C10.9C10.1',
      'L9.13L8.8L8.3L8.8L8.6C10.8C10.3C10.9C10.1',
      'L9.13L8.8L8.3L7.9L8.6C10.20C11.9C10.1',
      'L9.13L8.8L7.4L7.9L8.5C11.20C10.9C11.1',
      'L9.14L8.6L8.4L7.23C9.21C10.10C9.2',
      'L9.14L8.6L8.4L8.21C10.21C10.9C10.2',
      'L9.14L8.6L7.5L14.15C10.21C10.9C10.2',
      'L9.15L7.6L7.5L19.10C10.20C11.9C10.2',
      'L9.15L8.4L8.5L22.7C10.20C11.9C10.2',
      'L9.15L8.4L7.7L22.5C11.20C10.9C11.2',
      'L9.16L7.4L7.8L22.67',
      'L9.16L8.3L7.10L20.4C10.9C10.2C10.9C10.3',
      'L9.16L8.2L7.15L16.4C10.8C11.2C10.9C10.3',
      'L9.17L7.2L7.22L9.4C10.8C11.2C10.9C10.3',
      'L9.17L7.2L7.23L8.3C11.8C10.2C11.8C11.3',
      'L9.7L7.3L15.3L8.13L8.3C11.8C10.2C11.8C11.3',
      'L9.7L8.3L14.3L8.13L8.4C9.9C10.3C9.10C9.4',
      'L9.7L8.3L14.3L8.13L8.3C29.2C29.4',
      'L9.7L8.4L12.3L9.13L8.3C29.2C29.4',
      'L25.3L12.3L30.3C28.3C29.4',
      'L25.3L12.3L30.3C28.3C28.5',
      'L24.5L10.4L30.3C28.3C28.5',
      'L24.5L10.5L28.4C27.4C27.6',
      'L23.6L10.5L27.6C25.5C26.7',
      'L22.8L8.8L24.8C23.7C24.8',
      '.1L17.12L8.12L17.14C16.15C16.12',
      '.30L7.103',
      '.29L8.103',
      '.1L36.103',
      '.1L35.104',
      '.2L34.104',
      '.3L32.105',
      '.3L32.105',
      '.4L30.106',
      '.5L27.108',
      '.6L24.110'] },
    asclepius: { w: 180, rows: [
      '.19L6.155',
      '.18L7.155',
      '.17L8.155',
      '.16L9.155',
      '.15L10.155',
      '.15L10.4L15.6L18.1L5.17L18.1L18.4L5.1L5.10L6.3L15.3',
      '.14L11.2L18.4L19.1L5.17L18.1L19.3L5.1L5.10L6.2L18.1',
      '.13L12.2L19.2L20.1L5.17L18.1L20.2L5.1L5.10L6.1L19.1',
      '.12L13.1L20.2L20.1L5.17L18.1L20.2L5.1L5.10L6.1L20',
      '.11L14.1L20.2L20.1L5.17L18.1L21.1L5.1L5.10L6.1L20',
      '.11L7.1L6.1L6.9L5.2L5.16L5.17L5.14L6.9L6.1L5.1L5.10L6.1L5.9L6',
      '.10L7.2L6.1L5.17L5.16L5.17L5.14L6.9L6.1L5.1L5.10L6.1L5.15',
      '.9L7.3L6.1L17.5L5.16L5.17L15.4L6.9L6.1L5.1L5.10L6.1L17.3',
      '.8L8.3L6.1L19.3L5.16L5.17L15.4L6.9L6.1L5.1L5.10L6.1L18.2',
      '.7L18.1L20.2L5.16L5.17L15.4L21.1L5.1L5.10L6.1L19.1',
      '.6L19.2L19.2L5.16L5.17L15.4L20.2L5.1L5.10L6.2L19',
      '.6L19.3L18.2L5.16L5.17L15.4L20.2L5.1L5.10L6.3L18',
      '.5L20.5L16.2L5.16L5.17L15.4L19.3L5.1L5.10L6.4L17',
      '.4L21.16L5.2L5.16L5.17L5.14L18.4L5.1L5.10L6.16L5',
      '.3L7.9L6.1L5.10L5.2L5.16L5.17L5.14L6.16L5.1L6.9L6.1L5.10L5',
      '.2L7.10L6.1L20.2L20.1L21.1L18.1L6.16L5.1L21.1L20',
      '.2L7.10L6.1L20.2L20.1L21.1L18.1L6.16L5.1L20.2L20',
      '.1L7.11L6.2L19.2L20.1L21.1L18.1L6.16L5.2L19.2L19.1',
      'L7.12L6.2L18.4L19.1L21.1L18.1L6.16L5.3L17.4L18.1',
      'L6.13L6.4L15.6L18.1L21.1L18.1L6.16L5.4L15.6L15.3'] }
  };
  // 2026-11-29 (Laurent: Asclepius renamed Lazarus, "use a placeholder branding logo with the words written out in a simple font"): a text
  // logo until his new logo file arrives; then it becomes a pixel grid like the others (rows), cut from his file
  LOGO.lazarus = { text: 'LAZARUS' };
  var LOGO_ROWS = {};
  function logoRows(id) {
    if (LOGO_ROWS[id]) return LOGO_ROWS[id];
    var out = LOGO[id].rows.map(function (r) { var s = '', m, re = /([.LC])(\d+)/g; while ((m = re.exec(r))) s += new Array(+m[2] + 1).join(m[1]); return s; });
    return (LOGO_ROWS[id] = out);
  }
  // Draws a logo w px wide at (x, y) top-left; ink = { L: colour, C: colour } (C missing = L). Returns its height.
  function drawLogo(g, id, x, y, w, ink) {
    if (LOGO[id] && LOGO[id].text) { // a placeholder text logo, stretched to w wide; returns its height
      var T = LOGO[id].text, fh = 100; g.save(); g.font = 'bold ' + fh + 'px Arial, Helvetica, sans-serif';
      var tw = g.measureText(T).width || 1, sz = Math.max(1, fh * w / tw);
      g.font = 'bold ' + sz.toFixed(2) + 'px Arial, Helvetica, sans-serif'; g.fillStyle = ink.L; g.textBaseline = 'top'; g.textAlign = 'left';
      g.fillText(T, x, y); g.restore(); return sz * 0.75;
    }
    if (!LOGO[id]) { g.save(); g.fillStyle = ink.L; g.font = 'bold ' + Math.round(w * 0.16) + 'px ' + FONT; g.textBaseline = 'top'; g.fillText('TODO_LOGO', x, y); g.restore(); return w * 0.2; }
    var R = logoRows(id), cs = w / R[0].length;
    for (var j = 0; j < R.length; j++) {
      var row = R[j], i = 0;
      while (i < row.length) { var c = row[i], k = i; while (k < row.length && row[k] === c) k++;
        if (c !== '.') { g.fillStyle = (c === 'C' && ink.C) ? ink.C : ink.L; g.fillRect(x + i * cs, y + j * cs, (k - i) * cs + 0.4, cs + 0.4); }
        i = k; }
    }
    return R.length * cs;
  }

  // ---------- seeded codes ----------
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function digits(r, n) { var s = ''; for (var i = 0; i < n; i++) s += Math.floor(r() * 10); return s; }
  function letter(r) { return 'ABCDEFGHJKLMNPRSTUVWXYZ'[Math.floor(r() * 23)]; }
  var CODES = {};
  function codes(name) {
    if (CODES[name]) return CODES[name];
    var r = rng(hash('keycard:' + name)), bits = [];
    for (var i = 0; i < 21 * 21; i++) bits.push(r() < 0.5 ? 1 : 0);
    return (CODES[name] = {
      id: digits(r, 6),
      ref: letter(r) + letter(r) + '-' + digits(r, 4) + '-' + letter(r),
      serial: letter(r) + letter(r) + letter(r) + '-' + digits(r, 4) + '/' + letter(r) + Math.floor(r() * 9 + 1),
      num: digits(r, 2),
      bits: bits
    });
  }

  // ---------- 2D face drawing ----------
  var FONT = '"DIN Condensed", "Bahnschrift", "Arial Narrow", "Helvetica Neue", Arial, sans-serif';
  function hexA(hex, a) { var n = parseInt(hex.slice(1), 16); return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')'; }
  function shade(hex, f) { var n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map(function (v) { return Math.max(0, Math.min(255, Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f))); });
    return '#' + c.map(function (v) { return (v < 16 ? '0' : '') + v.toString(16); }).join(''); }
  function text(g, s, x, y, px, col, align, weight, track) {
    g.save(); g.font = (weight || 'bold') + ' ' + Math.round(px) + 'px ' + FONT; g.fillStyle = col; g.textAlign = align || 'left'; g.textBaseline = 'alphabetic';
    if (track && g.letterSpacing !== undefined) g.letterSpacing = track + 'px';
    g.fillText(s, x, y); g.restore();
  }
  function fitText(g, s, x, y, maxW, px, col, align, weight) { // shrinks px until s fits maxW
    g.save(); g.font = (weight || 'bold') + ' ' + Math.round(px) + 'px ' + FONT;
    var w = g.measureText(s).width; if (w > maxW) px *= maxW / w; g.restore();
    text(g, s, x, y, px, col, align, weight); return px;
  }
  function stripes(g, x, y, w, h, a, b, step, slant) { // diagonal hazard stripes clipped to the box
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = b; g.fillRect(x, y, w, h); g.fillStyle = a;
    for (var s = -h * 2; s < w + h * 2; s += step * 2) { g.beginPath(); g.moveTo(x + s, y + h); g.lineTo(x + s + step, y + h); g.lineTo(x + s + step + h * slant, y); g.lineTo(x + s + h * slant, y); g.closePath(); g.fill(); }
    g.restore();
  }
  function qr(g, x, y, s, bits, ink, paper) { // a 21 x 21 code block with three finder squares
    var n = 21, c = s / n; if (paper) { g.fillStyle = paper; g.fillRect(x - c, y - c, s + 2 * c, s + 2 * c); }
    g.fillStyle = ink;
    function finder(i, j) { g.fillRect(x + i * c, y + j * c, 7 * c, 7 * c); g.clearRect && 0; g.fillStyle = paper || '#000'; g.fillRect(x + (i + 1) * c, y + (j + 1) * c, 5 * c, 5 * c); g.fillStyle = ink; g.fillRect(x + (i + 2) * c, y + (j + 2) * c, 3 * c, 3 * c); }
    for (var j = 0; j < n; j++) for (var i = 0; i < n; i++) {
      var inF = (i < 8 && j < 8) || (i > 12 && j < 8) || (i < 8 && j > 12);
      if (!inF && bits[j * n + i]) g.fillRect(x + i * c, y + j * c, c + 0.3, c + 0.3);
    }
    finder(0, 0); finder(14, 0); finder(0, 14);
  }
  function warnIcon(g, kind, x, y, s, col) { // small marks in a box: warning triangle, padlock, bolt
    g.save(); g.strokeStyle = col; g.fillStyle = col; g.lineWidth = s * 0.07;
    g.strokeRect(x, y, s, s);
    var cx = x + s / 2, cy = y + s / 2;
    if (kind === 0) { g.beginPath(); g.moveTo(cx, y + s * 0.18); g.lineTo(x + s * 0.84, y + s * 0.8); g.lineTo(x + s * 0.16, y + s * 0.8); g.closePath(); g.stroke();
      g.fillRect(cx - s * 0.035, y + s * 0.4, s * 0.07, s * 0.22); g.fillRect(cx - s * 0.035, y + s * 0.67, s * 0.07, s * 0.07); }
    else if (kind === 1) { g.fillRect(x + s * 0.28, y + s * 0.46, s * 0.44, s * 0.34); g.beginPath(); g.arc(cx, y + s * 0.44, s * 0.15, PI, 0); g.stroke(); }
    else { g.beginPath(); g.moveTo(x + s * 0.56, y + s * 0.14); g.lineTo(x + s * 0.3, y + s * 0.54); g.lineTo(x + s * 0.48, y + s * 0.54); g.lineTo(x + s * 0.42, y + s * 0.86); g.lineTo(x + s * 0.7, y + s * 0.44); g.lineTo(x + s * 0.52, y + s * 0.44); g.closePath(); g.fill(); }
    g.restore();
  }

  // Face sizes in mm (w across, h down the face) per set and look
  var DIM = { rig: { A: [56, 86], B: [86, 54] }, asc: { A: [52, 76], B: [84, 44] } };

  var FACE = {
    rigA: function (g, W, H, name, hex, c) { // ref-7 layout, portrait
      var u = W / 56;
      g.fillStyle = '#121416'; g.fillRect(0, 0, W, H);
      stripes(g, 0, 0, W, 15 * u, hex, '#121416', 4.2 * u, 0.9);
      stripes(g, 0, H - 13 * u, W, 13 * u, hex, '#121416', 4.2 * u, 0.9);
      // top logo plate (two-tone LysCo on slate)
      g.fillStyle = '#23272b'; g.fillRect(W * 0.2, 2.6 * u, W * 0.6, 10 * u); g.strokeStyle = hex; g.lineWidth = 0.6 * u; g.strokeRect(W * 0.2, 2.6 * u, W * 0.6, 10 * u);
      var lh = W * 0.42 * 51 / 140; drawLogo(g, 'lysco', W * 0.29, 2.6 * u + (10 * u - lh) / 2, W * 0.42, { L: '#f2f2ee', C: '#ffa300' });
      // name block
      g.fillStyle = hex; g.fillRect(4 * u, 18.5 * u, 1.4 * u, 17 * u);
      fitText(g, name.toUpperCase(), 7.5 * u, 24.5 * u, W - 11 * u, 6.2 * u, '#f4f4f0');
      text(g, 'ID#: ' + c.id, 7.5 * u, 30 * u, 3.4 * u, '#c9ccce', 'left', 'bold');
      text(g, 'REF#: ' + c.ref, 7.5 * u, 34.6 * u, 3.4 * u, '#c9ccce', 'left', 'bold');
      for (var i = 0; i < 3; i++) warnIcon(g, i, 7.5 * u + i * 8.5 * u, 38.5 * u, 6.5 * u, '#e9e9e4');
      text(g, c.serial, W - 4 * u, 44 * u, 2.6 * u, hex, 'right', 'bold');
      // code block
      qr(g, W / 2 - 11 * u, 48.5 * u, 22 * u, c.bits, '#101112', '#f2f2ee');
      // bottom orange plate, all-white LysCo (Laurent: white on orange)
      g.fillStyle = '#ffa300'; g.fillRect(W * 0.26, H - 11.6 * u, W * 0.48, 9.6 * u);
      var bh = W * 0.34 * 51 / 140; drawLogo(g, 'lysco', W * 0.33, H - 11.6 * u + (9.6 * u - bh) / 2, W * 0.34, { L: '#ffffff', C: '#ffffff' });
    },
    rigB: function (g, W, H, name, hex, c, logo) { // the insert under the frame, landscape; the frame covers a 6 mm rim and the left 22 mm
      var u = W / 86;
      var grd = g.createLinearGradient(0, 0, W, H); grd.addColorStop(0, shade(hex, -0.15)); grd.addColorStop(1, shade(hex, -0.45));
      g.fillStyle = grd; g.fillRect(0, 0, W, H);
      g.strokeStyle = hexA('#ffffff', 0.08); g.lineWidth = 0.5 * u; // fine guilloche lines
      for (var k = 0; k < 26; k++) { g.beginPath(); for (var x = 0; x <= W; x += 2 * u) { var yy = k * 2.4 * u + Math.sin(x / (7 * u) + k * 0.5) * 1.6 * u; if (x === 0) g.moveTo(x, yy); else g.lineTo(x, yy); } g.stroke(); }
      var x0 = 26 * u, ink = '#f6f1e2';
      g.fillStyle = ink; g.fillRect(x0, 9 * u, W - x0 - 8 * u, 0.9 * u);
      fitText(g, name.toUpperCase(), x0, 20.5 * u, W - x0 - 9 * u, 8.4 * u, ink);
      g.fillRect(x0, 23 * u, W - x0 - 8 * u, 0.9 * u);
      var lw = 26 * u; drawLogo(g, logo || 'none', x0, 27 * u, lw, { L: ink, C: '#ffa300' });
      text(g, 'ID ' + c.id, W - 8 * u, 31 * u, 3.4 * u, ink, 'right');
      text(g, c.ref, W - 8 * u, 36 * u, 3.4 * u, ink, 'right');
      text(g, c.serial, x0, 44 * u, 3 * u, hexA(ink, 0.8), 'left');
      qr(g, W - 18 * u, 38.5 * u, 9.5 * u, c.bits, shade(hex, -0.7), ink);
    },
    ascA: function (g, W, H, name, hex, c, logo) { // frosted etching only (transparent background); W x H covers the 52 x 76 outline
      var u = W / 52, fr = 'rgba(255,255,255,0.72)', fr2 = 'rgba(255,255,255,0.5)';
      g.save();
      stripes(g, 4 * u, 17 * u, W - 8 * u, 8 * u, fr, 'rgba(0,0,0,0)', 4 * u, 0.9);
      stripes(g, 4 * u, 50 * u, W - 8 * u, 8 * u, fr, 'rgba(0,0,0,0)', 4 * u, 0.9);
      g.restore();
      // big number (outlined like an etched stencil)
      g.save(); g.font = 'bold ' + Math.round(22 * u) + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      g.fillStyle = fr; g.fillText(c.num, W / 2, 46.5 * u); g.restore();
      // logo, name and code line
      var lw = 30 * u, lh = drawLogo(g, logo || 'lazarus', (W - lw) / 2, 60 * u, lw, { L: fr }); // 2026-11-29: the set's logo (was always Asclepius')
      fitText(g, name.toUpperCase(), W / 2, 60 * u + lh + 4.2 * u, W - 12 * u, 3.4 * u, fr, 'center');
      text(g, c.serial + '  ' + c.ref, W / 2, 60 * u + lh + 8 * u, 2.4 * u, fr2, 'center');
      g.strokeStyle = fr; g.lineWidth = 0.5 * u; g.strokeRect(3.5 * u, 15.5 * u, W - 7 * u, 44 * u);
    },
    ascB: function (g, W, H, name, hex, c, logo) { // etching on the capsule, 84 x 44; the cross sits at the left end (x 8..30 mm)
      var u = W / 84, fr = 'rgba(255,255,255,0.72)', fr2 = 'rgba(255,255,255,0.5)';
      var x0 = 34 * u;
      var lw = 34 * u; drawLogo(g, logo || 'lazarus', x0, 6.5 * u, lw, { L: fr });
      fitText(g, name.toUpperCase(), x0, 19 * u, W - x0 - 9 * u, 5.4 * u, fr);
      // pulse line
      g.strokeStyle = fr; g.lineWidth = 0.7 * u; g.beginPath();
      var py = 26.5 * u, pts = [[0, 0], [8, 0], [10, -1.5], [12, 0], [14, 0], [15.5, 3], [17.5, -6.5], [19.5, 4], [21, 0], [26, 0], [28, -2], [30, 0], [38, 0]];
      pts.forEach(function (p, i) { var x = x0 + p[0] * u, y = py + p[1] * u; if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.stroke();
      text(g, c.serial, x0, 35 * u, 3.1 * u, fr2);
      text(g, 'ID ' + c.id + '   ' + c.ref, x0, 39.5 * u, 2.6 * u, fr2);
      text(g, c.num, W - 9.5 * u, 37.5 * u, 7 * u, fr, 'right');
    }
  };
  function fam(setId) { return (SETS[setId] && SETS[setId].family) || 'rig'; }
  // A design: 'family:look' (e.g. 'rugged:A'), or a bare look ('A') of the set's own family, or nothing (the set's pick)
  function res(setId, look) {
    var S = SETS[setId] || {};
    if (look && String(look).indexOf(':') > 0) { var p = String(look).split(':'); return { f: p[0], l: p[1] }; }
    return { f: S.family || 'rig', l: look || S.look || 'A' };
  }
  function famLooks(setId) { return LOOKS[fam(setId)]; }
  // The designs the viewer offers for a set: its `options` ('family:look'), else every look of its family
  function designs(setId) {
    var S = SETS[setId], ids = S.options || Object.keys(LOOKS[S.family] || {}).map(function (l) { return S.family + ':' + l; });
    return ids.map(function (id) { var r = res(setId, id), L = (LOOKS[r.f] || {})[r.l] || { name: id, note: '' }; return { id: id, name: L.name, note: L.note, tint: !!L.tint, picked: r.f === S.family && r.l === S.look }; });
  }
  function dimOf(setId, look) { var r = res(setId, look); return DIM[r.f][r.l]; }
  function drawFace(g, W, H, setId, look, name, hex) {
    var r = res(setId, look), f = FACE[r.f + r.l], S = SETS[setId]; if (f) f(g, W, H, name, hex, codes(name), S ? S.logo : null);
  }

  // ---------- 3D ----------
  var PX_PER_MM = 10;
  function faceTex(setId, look, name, hex) {
    var d = dimOf(setId, look), cv = document.createElement('canvas'); cv.width = d[0] * PX_PER_MM; cv.height = d[1] * PX_PER_MM;
    drawFace(cv.getContext('2d'), cv.width, cv.height, setId, look, name, hex);
    var t = new THREE.CanvasTexture(cv); t.anisotropy = 4; return t;
  }
  function shape(pts, holes) {
    var s = new THREE.Shape(); pts.forEach(function (p, i) { if (i) s.lineTo(p[0] * MM, p[1] * MM); else s.moveTo(p[0] * MM, p[1] * MM); }); s.closePath();
    (holes || []).forEach(function (h) { var p = new THREE.Path();
      if (h.r) p.absarc(h.x * MM, h.y * MM, h.r * MM, 0, PI * 2, true);
      else h.pts.forEach(function (q, i) { if (i) p.lineTo(q[0] * MM, q[1] * MM); else p.moveTo(q[0] * MM, q[1] * MM); });
      s.holes.push(p); });
    return s;
  }
  function chamfer(w, h, c) { var x = w / 2, y = h / 2; return [[-x + c, -y], [x - c, -y], [x, -y + c], [x, y - c], [x - c, y], [-x + c, y], [-x, y - c], [-x, -y + c]]; }
  function rounded(w, h, r, seg) { var x = w / 2 - r, y = h / 2 - r, out = [], n = seg || 4;
    [[x, -y, -PI / 2], [x, y, 0], [-x, y, PI / 2], [-x, -y, PI]].forEach(function (c) { for (var i = 0; i <= n; i++) { var a = c[2] + i / n * PI / 2; out.push([c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]); } });
    return out; }
  function stadium(w, h, seg) { var r = h / 2, x = w / 2 - r, out = [], n = seg || 10, i, a;
    for (i = 0; i <= n; i++) { a = -PI / 2 + i / n * PI; out.push([x + Math.cos(a) * r, Math.sin(a) * r]); }
    for (i = 0; i <= n; i++) { a = PI / 2 + i / n * PI; out.push([-x + Math.cos(a) * r, Math.sin(a) * r]); }
    return out; }
  function rectPts(cx, cy, w, h) { return [[cx - w / 2, cy - h / 2], [cx + w / 2, cy - h / 2], [cx + w / 2, cy + h / 2], [cx - w / 2, cy + h / 2]].reverse(); }
  function crossPts(cx, cy, s, t) { var a = s / 2, b = t / 2; return [[cx - b, cy - a], [cx + b, cy - a], [cx + b, cy - b], [cx + a, cy - b], [cx + a, cy + b], [cx + b, cy + b], [cx + b, cy + a], [cx - b, cy + a], [cx - b, cy + b], [cx - a, cy + b], [cx - a, cy - b], [cx - b, cy - b]].reverse(); }
  // extruded slab lying flat: its bottom at y0 (m), depth dm (mm). The shape's +y becomes -z (away from a camera at +z).
  function slab(s, dm, y0, bevel) {
    var g = new THREE.ExtrudeGeometry(s, { depth: dm * MM, bevelEnabled: !!bevel, bevelThickness: (bevel || 0) * MM, bevelSize: (bevel || 0) * MM, bevelSegments: 1, curveSegments: 10 });
    g.rotateX(-PI / 2); g.translate(0, y0 + (bevel || 0) * MM, 0); return g;
  }
  // a flat face over a shape, planar UVs over a W x H mm box centred at (0, 0)
  function faceGeo(s, Wmm, Hmm, y) {
    var g = new THREE.ShapeGeometry(s, 10), p = g.attributes.position, uv = g.attributes.uv;
    for (var i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / (Wmm * MM) + 0.5, p.getY(i) / (Hmm * MM) + 0.5);
    g.rotateX(-PI / 2); g.translate(0, y, 0); return g;
  }
  function phong(o) { return new THREE.MeshPhongMaterial(o); }
  function screw(grp, x, z, y, r, col) {
    var h = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.0008, 10), phong({ color: col, shininess: 70, specular: 0x666666 })); h.position.set(x, y + 0.0004, z); grp.add(h);
    var sl = new THREE.Mesh(new THREE.BoxGeometry(r * 1.5, 0.0002, r * 0.28), phong({ color: 0x050505 })); sl.position.set(x, y + 0.00085, z); sl.rotation.y = 0.6; grp.add(sl);
  }
  function tris(grp) { var n = 0; grp.traverse(function (o) { if (o.isMesh) { var g = o.geometry; n += g.index ? g.index.count / 3 : g.attributes.position.count / 3; } }); return Math.round(n); }

  var BUILD = {
    rigA: function (grp, name, hex, opts, setId) {
      var W = 56, H = 86, s = shape(chamfer(W, H, 5));
      grp.add(new THREE.Mesh(slab(s, 1.2, 0), phong({ color: 0x15171a, shininess: 30 })));
      grp.add(new THREE.Mesh(faceGeo(shape(chamfer(W, H, 5)), W, H, 0.00121), phong({ map: faceTex(setId, 'rig:A', name, hex), shininess: 40 })));
      var clear = shape(chamfer(W - 1.6, H - 1.6, 4.4), [{ x: -22, y: 37, r: 1.6 }, { x: 22, y: 37, r: 1.6 }, { x: -22, y: -37, r: 1.6 }, { x: 22, y: -37, r: 1.6 }]);
      grp.add(new THREE.Mesh(slab(clear, 1.0, 0.00122), phong({ color: 0xdfe8ee, transparent: true, opacity: 0.16, shininess: 120, specular: 0xffffff, depthWrite: false })));
      [[-22, 37], [22, 37], [-22, -37], [22, -37]].forEach(function (p) { screw(grp, p[0] * MM, -p[1] * MM, 0.00222, 1.8 * MM, 0x1a1a1a); });
      return [W, H];
    },
    rigB: function (grp, name, hex, opts, setId) {
      var W = 86, H = 54;
      // insert (key colour), its face printed
      var ins = shape(rounded(W - 2, H - 2, 3));
      grp.add(new THREE.Mesh(slab(ins, 0.9, 0), phong({ color: new THREE.Color(hex).multiplyScalar(0.6), shininess: 20 })));
      grp.add(new THREE.Mesh(faceGeo(shape(rounded(W - 2, H - 2, 3)), W, H, 0.00091), phong({ map: faceTex(setId, 'rig:B', name, hex), shininess: 60, specular: 0x333333 })));
      // frame: outline with a window over the print; left block 22 mm wide carries the contacts
      var outer = chamfer(W, H, 6), win = [[-17, -21], [30, -21], [37, -14], [37, 21], [-17, 21]].reverse();
      grp.add(new THREE.Mesh(slab(shape(outer, [{ pts: win }]), 1.4, 0.0009), [phong({ color: 0x2a2f34, shininess: 45, specular: 0x444444 }), phong({ color: 0x3a4046, shininess: 30 })]));
      // orange inlay line round the window, brass contacts, screws
      var inl = new THREE.Mesh(slab(shape([[-19, -23], [31, -23], [39, -15], [39, 23], [-19, 23]], [{ pts: [[-18.2, -22.2], [30.6, -22.2], [38.2, -14.6], [38.2, 22.2], [-18.2, 22.2]].reverse() }]), 0.15, 0.00231), phong({ color: 0xffa300, emissive: 0x331d00 }));
      grp.add(inl);
      var pad = new THREE.Mesh(new THREE.BoxGeometry(12 * MM, 0.0003, 36 * MM), phong({ color: 0xc8862a, shininess: 90, specular: 0xffe0a0 })); pad.position.set(-34 * MM, 0.0024, 0); grp.add(pad);
      for (var i = 0; i < 7; i++) { var ln = new THREE.Mesh(new THREE.BoxGeometry(12.2 * MM, 0.0001, 0.35 * MM), phong({ color: 0xffe27a, emissive: 0x332200 })); ln.position.set(-34 * MM, 0.00257, (-15 + i * 5) * MM); grp.add(ln); }
      var dot = new THREE.Mesh(new THREE.CylinderGeometry(2.2 * MM, 2.2 * MM, 0.0004, 12), phong({ color: 0x0c0d0e })); dot.position.set(-22 * MM, 0.0025, -16 * MM); grp.add(dot);
      screw(grp, -22 * MM, 17 * MM, 0.0023, 1.7 * MM, 0x55595e); screw(grp, 40 * MM, 20 * MM, 0.0023, 1.7 * MM, 0x55595e);
      return [W, H];
    },
    ascA: function (grp, name, hex, opts, setId) {
      var W = 52, H = 76, col = new THREE.Color(hex);
      var out = [[-26, -34], [-22, -38], [22, -38], [26, -34], [26, 20], [23, 23], [23, 34], [19, 38], [10, 38], [6, 34], [-6, 34], [-10, 38], [-19, 38], [-23, 34], [-23, 23], [-26, 20]];
      var holes = [{ x: -16.5, y: 33.5, r: 2 }, { x: 16.5, y: 33.5, r: 2 }, { pts: rectPts(-16, -32, 8, 3.6) }];
      var edge = phong({ color: col, emissive: col.clone().multiplyScalar(0.85), shininess: 80 });
      var body = phong({ color: col, emissive: col.clone().multiplyScalar(0.42), transparent: true, opacity: 0.9, shininess: 110, specular: 0xffffff, depthWrite: false });
      grp.add(new THREE.Mesh(slab(shape(out, holes), 2.0, 0), [body, edge]));
      // clear front sheet, a little smaller and offset (its edges catch the glow)
      var front = out.map(function (p) { return [p[0] * 0.965 + 0.6, p[1] * 0.965 - 0.4]; });
      var fHoles = [{ x: -16.5 * 0.965 + 0.6, y: 33.5 * 0.965 - 0.4, r: 2 }, { x: 16.5 * 0.965 + 0.6, y: 33.5 * 0.965 - 0.4, r: 2 }];
      grp.add(new THREE.Mesh(slab(shape(front, fHoles), 1.0, 0.002), [phong({ color: 0xeaf4ff, transparent: true, opacity: 0.06, shininess: 140, specular: 0xffffff, depthWrite: false }), phong({ color: col.clone().lerp(new THREE.Color(0xffffff), 0.25), emissive: col.clone().multiplyScalar(0.5), transparent: true, opacity: 0.7 })]));
      grp.add(new THREE.Mesh(faceGeo(shape(out), W, H, 0.00201), phong({ map: faceTex(setId, 'asc:A', name, hex), transparent: true, depthWrite: false, shininess: 10 })));
      [[-19, 26], [19, 26]].forEach(function (p) { screw(grp, p[0] * MM, -p[1] * MM, 0.003, 1.5 * MM, 0xb9bec4); });
      if (opts && opts.chain) chain(grp, [[-16.5, 33.5], [16.5, 33.5]]);
      return [W, H];
    },
    ascB: function (grp, name, hex, opts, setId) {
      var W = 84, H = 44, col = new THREE.Color(hex);
      var out = stadium(W, H, 12), crossH = { pts: crossPts(-22, 0, 22, 7.5) }, hole = { x: 36, y: 0, r: 2.2 };
      var edge = phong({ color: col, emissive: col.clone().multiplyScalar(0.85), shininess: 80 });
      var body = phong({ color: col, emissive: col.clone().multiplyScalar(0.42), transparent: true, opacity: 0.9, shininess: 110, specular: 0xffffff, depthWrite: false });
      grp.add(new THREE.Mesh(slab(shape(out, [crossH, hole]), 2.0, 0), [body, edge]));
      var front = stadium(W - 3, H - 3, 12);
      grp.add(new THREE.Mesh(slab(shape(front, [{ pts: crossPts(-22, 0, 24, 9.5) }, { x: 36, y: 0, r: 2.6 }]), 1.0, 0.002), [phong({ color: 0xeaf4ff, transparent: true, opacity: 0.06, shininess: 140, specular: 0xffffff, depthWrite: false }), phong({ color: col.clone().lerp(new THREE.Color(0xffffff), 0.25), emissive: col.clone().multiplyScalar(0.5), transparent: true, opacity: 0.7 })]));
      grp.add(new THREE.Mesh(faceGeo(shape(out), W, H, 0.00201), phong({ map: faceTex(setId, 'asc:B', name, hex), transparent: true, depthWrite: false, shininess: 10 })));
      if (opts && opts.chain) chain(grp, [[36, 0]]);
      return [W, H];
    }
  };
  // ================= Future maps (2026-11-22, Laurent: "prepare the keycards for the eventual Grand Station, Prison and
  // Battlecruiser maps based on the images I've shared"): five designs from ref-1, ref-3, ref-4, ref-5, ref-6. Which map takes which
  // is Laurent's pick; CONFIG.keycards sets list each map's candidates in `options` (first = shown until picked).
  function canvasTex(wmm, hmm, draw) { var cv = document.createElement('canvas'); cv.width = wmm * PX_PER_MM; cv.height = hmm * PX_PER_MM; draw(cv.getContext('2d'), cv.width, cv.height); var t = new THREE.CanvasTexture(cv); t.anisotropy = 4; return t; }
  function brushed(g, W, H, base, seed) { // brushed steel: a base fill with fine light and dark streaks
    g.fillStyle = base; g.fillRect(0, 0, W, H); var r = rng(seed);
    for (var i = 0; i < 600; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.03)'; g.fillRect(r() * W * 0.3, r() * H, W * (0.4 + r() * 0.7), 1); }
  }
  function tri(g, cx, cy, s, down, col, fill) { g.save(); g.strokeStyle = col; g.fillStyle = col; g.lineWidth = s * 0.14; g.beginPath();
    if (down) { g.moveTo(cx - s / 2, cy - s * 0.4); g.lineTo(cx + s / 2, cy - s * 0.4); g.lineTo(cx, cy + s * 0.45); } else { g.moveTo(cx - s / 2, cy + s * 0.4); g.lineTo(cx + s / 2, cy + s * 0.4); g.lineTo(cx, cy - s * 0.45); }
    g.closePath(); if (fill) g.fill(); else g.stroke(); g.restore(); }
  function traces(g, r, x0, y0, w, h, col, lw, n) { // circuit traces ending in pads
    g.save(); g.strokeStyle = col; g.fillStyle = col; g.lineWidth = lw;
    for (var i = 0; i < n; i++) { var x = x0 + (i + 0.5) * w / n, y = y0, y1 = y0 + h * (0.35 + r() * 0.5);
      g.beginPath(); g.moveTo(x, y); g.lineTo(x, y1 - lw * 4); g.lineTo(x + (r() < 0.5 ? -1 : 1) * lw * 4, y1); g.stroke();
      g.beginPath(); g.arc(x + (r() < 0.5 ? -1 : 1) * 0, y1, lw * 1.8, 0, PI * 2); g.stroke(); }
    g.restore(); }

  // ---- 2D faces ----
  FACE.sdA = function (g, W, H, name, hex, c, logo) { // ref-1: the insert's printed face (50 x 52 mm; the frame window shows x 0..42)
    var u = W / 50, r = rng(hash('sd:' + name));
    g.fillStyle = shade(hex, -0.1); g.fillRect(0, 0, W, H);
    g.lineWidth = 0.55 * u; // holographic swirl lines
    for (var k = 0; k < 44; k++) { g.strokeStyle = k % 2 ? hexA('#000000', 0.16) : hexA('#ffffff', 0.12); g.beginPath();
      for (var x = 0; x <= W; x += 1.5 * u) { var y = k * 1.3 * u + Math.sin(x / (5 * u) + k * 0.7) * 1.4 * u + Math.sin(x / (13 * u) - k) * 2 * u; if (x === 0) g.moveTo(x, y); else g.lineTo(x, y); } g.stroke(); }
    var ink = '#f3ecd2', glow = hexA('#fff6d8', 0.35);
    g.save(); g.shadowColor = glow; g.shadowBlur = 2.5 * u;
    g.strokeStyle = ink; g.lineWidth = 1.4 * u; g.strokeRect(3 * u, 6 * u, 38 * u, 40 * u);
    fitText(g, name.toUpperCase(), 6 * u, 22 * u, 32 * u, 8.5 * u, ink);
    g.fillStyle = ink; g.fillRect(6 * u, 25 * u, 32 * u, 1.3 * u);
    drawLogo(g, logo || 'none', 6 * u, 29 * u, 20 * u, { L: ink, C: ink });
    g.fillRect(44 * u, 14 * u, 1.4 * u, 26 * u); g.fillRect(40.5 * u, 20.3 * u, 8.4 * u, 1.4 * u); // the + mark past the window
    text(g, c.serial, 6 * u, 41 * u, 2.8 * u, ink); text(g, 'ID ' + c.id, 6 * u, 44.5 * u, 2.6 * u, hexA(ink, 0.8));
    g.restore();
  };
  FACE.flatA = function (g, W, H, name, hex, c, logo) { // ref-3: a flat printed card, 86 x 54
    var u = W / 86;
    g.fillStyle = '#141517'; g.fillRect(0, 0, W, H);
    g.save(); g.translate(0, 0); g.fillStyle = '#e9e9e4'; // white band across the left end, punched (the slot is a hole in the model)
    g.beginPath(); g.moveTo(0, 0); g.lineTo(16 * u, 0); g.lineTo(11 * u, H); g.lineTo(0, H); g.closePath(); g.fill(); g.restore();
    g.save(); g.translate(5.5 * u, H - 4 * u); g.rotate(-PI / 2); text(g, c.serial, 0, 0, 3 * u, '#141517'); g.restore();
    // key-colour corner block with the big number
    g.fillStyle = hex; g.beginPath(); g.moveTo(58 * u, 0); g.lineTo(W, 0); g.lineTo(W, 24 * u); g.lineTo(54 * u, 24 * u); g.closePath(); g.fill();
    text(g, c.num, 62 * u, 20 * u, 18 * u, '#141517', 'left');
    qr(g, 64.5 * u, 29.5 * u, 18 * u, c.bits, '#141517', '#f2f2ee');
    fitText(g, name.toUpperCase(), 19 * u, 22 * u, 34 * u, 7 * u, '#f4f4f0');
    g.fillStyle = hex; g.fillRect(19 * u, 25 * u, 26 * u, 1 * u);
    drawLogo(g, logo || 'none', 19 * u, 31 * u, 22 * u, { L: '#f4f4f0', C: '#f4f4f0' });
    text(g, 'ID ' + c.id + '   ' + c.ref, 19 * u, 48 * u, 2.8 * u, '#9fa3a6');
  };
  FACE.tetherA = function (g, W, H, name, hex, c, logo) { // ref-4: the steel top between the rails, 54 x 86 (portrait)
    var u = W / 54;
    brushed(g, W, H, '#b9bec3', hash('t:' + name));
    // logo plate top left, the chip window right, engraved name down the middle
    g.fillStyle = '#26292c'; g.fillRect(9 * u, 7 * u, 18 * u, 8 * u);
    drawLogo(g, logo || 'none', 10.5 * u, 8.5 * u, 15 * u, { L: '#f2f2ee', C: hex });
    g.fillStyle = '#1d2a14'; g.fillRect(31 * u, 30 * u, 13 * u, 22 * u);
    var r = rng(hash('chip:' + name)); traces(g, r, 31.5 * u, 31 * u, 12 * u, 20 * u, '#b8d23a', 0.45 * u, 6);
    g.strokeStyle = '#d9b44a'; g.lineWidth = 0.6 * u; g.strokeRect(31 * u, 30 * u, 13 * u, 22 * u);
    g.save(); g.translate(26 * u, 78 * u); g.rotate(-PI / 2); fitText(g, name.toUpperCase(), 0, 0, 40 * u, 5 * u, '#3d4246'); g.restore();
    text(g, c.serial, 31 * u, 58 * u, 2.6 * u, '#3d4246'); text(g, c.ref, 31 * u, 62 * u, 2.6 * u, '#3d4246');
    g.strokeStyle = 'rgba(40,44,48,0.5)'; g.lineWidth = 0.4 * u; g.strokeRect(8 * u, 20 * u, 38 * u, 4 * u);
  };
  FACE.frameA = function (g, W, H, name, hex, c, logo) { // ref-5: etching on the acrylic, 54 x 76 (the frame covers the left 9 mm and top 9 mm)
    var u = W / 54, ink = 'rgba(10,12,14,0.62)', ink2 = 'rgba(10,12,14,0.45)';
    var x0 = 13 * u;
    g.strokeStyle = ink; g.lineWidth = 0.5 * u; g.strokeRect(x0, 12 * u, 36 * u, 7 * u);
    text(g, c.num + c.id.slice(0, 2), x0 + 2 * u, 17.6 * u, 4.6 * u, ink);
    drawLogo(g, logo || 'none', x0 + 22 * u, 13 * u, 12 * u, { L: ink, C: ink });
    qr(g, x0, 22 * u, 13 * u, c.bits, ink, null);
    text(g, 'ID ' + c.id, x0 + 16 * u, 26 * u, 3 * u, ink); text(g, 'ID#', x0 + 16 * u, 29 * u, 2.2 * u, ink2);
    g.strokeStyle = ink; g.strokeRect(x0 - 1 * u, 37 * u, 37 * u, 15 * u);
    fitText(g, name.toUpperCase(), x0 + 1 * u, 44 * u, 33 * u, 4.6 * u, ink);
    text(g, c.ref, x0 + 1 * u, 49.5 * u, 2.8 * u, ink2);
    for (var i = 0; i < 34; i++) g.fillRect(x0 + i * u, 56 * u, 0.3 * u, (i % 5 ? 1.2 : 2.4) * u); // a ruler line
    var r = rng(hash('fr:' + name)); traces(g, r, x0, 61 * u, 36 * u, 11 * u, ink, 0.5 * u, 7);
  };
  FACE.ruggedA = function (g, W, H, name, hex, c, logo) { // ref-6: the steel panel, 44 x 62
    var u = W / 44;
    brushed(g, W, H, '#8e9297', hash('r:' + name));
    g.fillStyle = 'rgba(255,255,255,0.08)'; for (var s = 0; s < 4; s++) { g.save(); g.translate(4 * u, (10 + s * 4) * u); g.transform(1, 0, -0.8, 1, 0, 0); g.fillRect(0, 0, 3 * u, 2.4 * u); g.restore(); }
    g.fillStyle = hex; g.fillRect(12 * u, 6 * u, 20 * u, 22 * u); // the key-colour plate (ref-6 right card)
    g.fillStyle = shade(hex, -0.35); g.fillRect(12 * u, 6 * u, 20 * u, 1 * u);
    qr(g, 16.5 * u, 10 * u, 11 * u, c.bits, shade(hex, -0.6), null);
    text(g, c.num + '-' + c.id.slice(2, 4), 22 * u, 26 * u, 2.4 * u, shade(hex, -0.6), 'center');
    tri(g, 22 * u, 34 * u, 4 * u, false, '#2a2d30', false);
    for (var v = 0; v < 5; v++) { g.fillStyle = '#2a2d30'; g.fillRect(17 * u, (38 + v * 1.7) * u, 10 * u, 0.8 * u); }
    tri(g, 22 * u, 50 * u, 4 * u, true, '#2a2d30', false);
    fitText(g, name.toUpperCase(), 22 * u, 57 * u, 36 * u, 3.6 * u, '#24272a', 'center');
    text(g, c.serial, 22 * u, 60.5 * u, 2.2 * u, '#3a3e42', 'center');
    g.save(); g.translate(38 * u, 46 * u); g.rotate(-PI / 2); drawLogo(g, logo || 'none', 0, 0, 14 * u, { L: '#2a2d30', C: '#2a2d30' }); g.restore();
  };
  DIM.sd = { A: [50, 52] }; DIM.flat = { A: [86, 54] }; DIM.tether = { A: [54, 86] }; DIM.frame = { A: [54, 76] }; DIM.rugged = { A: [44, 62] };

  // ---- 3D ----
  BUILD.sdA = function (grp, name, hex, opts, setId) { // ref-1: an SD-card frame over a holographic insert in the key colour
    var W = 86, H = 56;
    var outer = [[-43, -24], [-39, -28], [43, -28], [43, 18], [33, 28], [-20, 28], [-24, 24], [-43, 24]];
    var win = [[-2, -22], [38, -22], [38, 14], [30, 22], [-2, 22]].reverse(), con = rectPts(-34, 0, 12, 34);
    var frame = shape(outer, [{ pts: win }, { pts: con }]);
    var ftex = canvasTex(W, H, function (g, Wp, Hp) { var u = Wp / W; g.fillStyle = '#17181c'; g.fillRect(0, 0, Wp, Hp);
      g.strokeStyle = '#5b6aa0'; g.lineWidth = 0.6 * u; var ox = Wp / 2, oy = Hp / 2;
      function path(p, d) { g.beginPath(); p.forEach(function (q, i) { var X = ox + q[0] * u, Y = oy - q[1] * u; if (i) g.lineTo(X, Y); else g.moveTo(X, Y); }); g.closePath(); g.stroke(); }
      path(outer.map(function (q) { return [q[0] * 0.94, q[1] * 0.88]; }));
      path([[-4, -24], [40, -24], [40, 15], [31, 24], [-4, 24]]); path([[-42, -19], [-26, -19], [-26, 19], [-42, 19]]);
      g.beginPath(); g.moveTo(ox - 24 * u, oy - 6 * u); g.lineTo(ox - 10 * u, oy - 6 * u); g.lineTo(ox - 7 * u, oy - 12 * u); g.stroke(); });
    grp.add(new THREE.Mesh(slab(frame, 1.6, 0.0008), [phong({ color: 0x17181c, shininess: 60, specular: 0x555566 }), phong({ color: 0x23252b, shininess: 40 })]));
    grp.add(new THREE.Mesh(faceGeo(shape(outer, [{ pts: win }, { pts: con }]), W, H, 0.00241), phong({ map: ftex, shininess: 60, specular: 0x444455 })));
    var ins = new THREE.Group(); ins.position.x = 21 * MM; grp.add(ins);
    var ip = [[-25, -26], [25, -26], [25, 18], [17, 26], [-25, 26]];
    ins.add(new THREE.Mesh(slab(shape(ip), 0.8, 0), phong({ color: new THREE.Color(hex).multiplyScalar(0.7) })));
    ins.add(new THREE.Mesh(faceGeo(shape(ip), 50, 52, 0.00081), phong({ map: faceTex(setId, 'sd:A', name, hex), shininess: 90, specular: 0x666666 })));
    var pad = new THREE.Mesh(new THREE.BoxGeometry(12 * MM, 0.0003, 34 * MM), phong({ color: 0xc27b22, shininess: 90, specular: 0xffd890 })); pad.position.set(-34 * MM, 0.00095, 0); grp.add(pad);
    for (var i = 0; i < 7; i++) { var ln = new THREE.Mesh(new THREE.BoxGeometry(12.2 * MM, 0.0001, 0.3 * MM), phong({ color: 0xffe27a, emissive: 0x332200 })); ln.position.set(-34 * MM, 0.0011, (-15 + i * 5) * MM); grp.add(ln); }
    screw(grp, 28 * MM, -24.5 * MM, 0.0024, 1.6 * MM, 0x2a2c33); screw(grp, -10 * MM, 9 * MM, 0.0024, 1.6 * MM, 0x2a2c33); screw(grp, -10 * MM, -9 * MM, 0.0024, 1.6 * MM, 0x2a2c33);
    return [W + 3, H];
  };
  BUILD.flatA = function (grp, name, hex, opts, setId) { // ref-3: a thin printed card with a lanyard slot
    var W = 86, H = 54, s = shape(rounded(W, H, 3.5), [{ pts: rounded(3.2, 13, 1.5).reverse().map(function (p) { return [p[0] - 39, p[1]]; }) }]);
    grp.add(new THREE.Mesh(slab(s, 0.8, 0), phong({ color: 0x141517 })));
    grp.add(new THREE.Mesh(faceGeo(shape(rounded(W, H, 3.5), [{ pts: rounded(3.2, 13, 1.5).reverse().map(function (p) { return [p[0] - 39, p[1]]; }) }]), W, H, 0.00081), phong({ map: faceTex(setId, 'flat:A', name, hex), shininess: 35 })));
    return [W, H];
  };
  BUILD.tetherA = function (grp, name, hex, opts, setId) { // ref-4: a thick card, key-colour rails, steel ribs, a chip window, a cable and fob
    var W = 54, H = 86, col = new THREE.Color(hex);
    var body = [[-27, -40], [-23, -43], [23, -43], [27, -40], [27, 36], [20, 43], [-20, 43], [-27, 36]];
    grp.add(new THREE.Mesh(slab(shape(body), 3.2, 0), phong({ color: 0x9da2a7, shininess: 40 })));
    grp.add(new THREE.Mesh(faceGeo(shape(body), W, H, 0.00321), phong({ map: faceTex(setId, 'tether:A', name, hex), shininess: 55, specular: 0x555555 })));
    var rail = phong({ color: col, shininess: 50, specular: 0x444444 });
    [-1, 1].forEach(function (sd) { var p = [[23, -43], [27, -40], [27, 36], [20, 43], [15, 43], [21, 34], [21, -12], [16, -18], [16, -43]].map(function (q) { return [q[0] * sd, q[1]]; }); if (sd < 0) p.reverse();
      grp.add(new THREE.Mesh(slab(shape(p), 1.4, 0.0032), rail)); });
    for (var i = 0; i < 3; i++) { var rb = new THREE.Mesh(new THREE.BoxGeometry(5 * MM, 1.1 * MM, 30 * MM), phong({ color: 0x80868c, shininess: 70, specular: 0x888888 })); rb.position.set((-12 + i * 7) * MM, 0.0037, 24 * MM); grp.add(rb); }
    if (opts && opts.chain) { // the cable and the triangular fob
      var cv = new THREE.CatmullRomCurve3([[0, 3, -43], [4, 3, -56], [16, 2, -64], [34, 2, -60], [46, 2, -44]].map(function (p) { return new THREE.Vector3(p[0] * MM, p[1] * MM, p[2] * MM); }));
      grp.add(new THREE.Mesh(new THREE.TubeGeometry(cv, 30, 0.7 * MM, 5, false), phong({ color: 0x2a2c2e })));
      var fob = new THREE.Mesh(slab(shape([[-9, -6], [9, -6], [0, 9]], [{ x: 0, y: -0.5, r: 2 }]), 2.4, 0), phong({ color: 0xa8adb2, shininess: 60 })); fob.position.set(46 * MM, 0, -38 * MM); fob.rotation.y = 0.5; grp.add(fob);
      var clip = new THREE.Mesh(new THREE.BoxGeometry(5 * MM, 2.4 * MM, 6 * MM), phong({ color: 0x8a8f94 })); clip.position.set(0, 0.0032, -44 * MM); grp.add(clip);
    }
    return [W, H];
  };
  BUILD.frameA = function (grp, name, hex, opts, setId) { // ref-5: a grey printed frame round a fluorescent acrylic sheet
    var W = 58, H = 80, col = new THREE.Color(hex);
    var sheet = rounded(54, 76, 3);
    var edge = phong({ color: col, emissive: col.clone().multiplyScalar(0.8), shininess: 80 });
    var body = phong({ color: col, emissive: col.clone().multiplyScalar(0.22), transparent: true, opacity: 0.94, shininess: 70, specular: 0x666666, depthWrite: false }); // loop 1: less glow wash, richer colour
    grp.add(new THREE.Mesh(slab(shape(sheet), 2, 0), [body, edge]));
    grp.add(new THREE.Mesh(faceGeo(shape(sheet), 54, 76, 0.00201), phong({ map: faceTex(setId, 'frame:A', name, hex), transparent: true, depthWrite: false, shininess: 10 })));
    var grey = phong({ color: 0xbfc3c6, shininess: 25 });
    var L = [[-29, -40], [-20, -40], [-18, -36], [-18, 29], [22, 29], [24, 31], [24, 37], [29, 37], [29, 40], [-29, 40]];
    grp.add(new THREE.Mesh(slab(shape(L), 3, 0), grey));
    var tab = new THREE.Mesh(slab(shape(rounded(12, 10, 3), [{ x: 0, y: 0, r: 2.4 }]), 3, 0), grey); tab.position.set(28 * MM, 0, -27 * MM); grp.add(tab);
    for (var i = 0; i < 6; i++) { var g1 = new THREE.Mesh(new THREE.BoxGeometry(5 * MM, 0.8 * MM, 1.3 * MM), grey); g1.position.set(-24 * MM, 0.0034, (-6 + i * 3) * MM); grp.add(g1); } // grip ribs
    var sq = new THREE.Mesh(new THREE.BoxGeometry(5.5 * MM, 1 * MM, 5.5 * MM), phong({ color: col, emissive: col.clone().multiplyScalar(0.3) })); sq.position.set(6 * MM, 0.0035, -34.5 * MM); grp.add(sq);
    [[-8, 0xffb000], [-3, 0x3cff6a]].forEach(function (s) { var led = new THREE.Mesh(new THREE.BoxGeometry(4 * MM, 0.8 * MM, 1.6 * MM), phong({ color: s[1], emissive: new THREE.Color(s[1]).multiplyScalar(0.6) })); led.position.set(s[0] * MM, 0.0034, -34.5 * MM); grp.add(led); });
    var bolt = new THREE.Mesh(new THREE.CylinderGeometry(3.4 * MM, 3.4 * MM, 1.6 * MM, 16), phong({ color: 0xd4d7da, shininess: 90, specular: 0xffffff })); bolt.position.set(-23.5 * MM, 0.0038, 22 * MM); grp.add(bolt);
    var sl = new THREE.Mesh(new THREE.BoxGeometry(4.6 * MM, 0.3 * MM, 0.8 * MM), phong({ color: 0x55585c })); sl.position.set(-23.5 * MM, 0.0047, 22 * MM); sl.rotation.y = 0.7; grp.add(sl);
    return [W + 5, H];
  };
  BUILD.ruggedA = function (grp, name, hex, opts, setId) { // ref-6: a thick rugged case, shell in the key colour, a steel panel, connector teeth
    var W = 58, H = 92, col = new THREE.Color(hex);
    var shell = [[-29, -38], [-25, -43], [25, -43], [29, -38], [29, 30], [26, 40], [8, 40], [6, 45], [-6, 45], [-8, 40], [-26, 40], [-29, 30]];
    grp.add(new THREE.Mesh(slab(shape(shell, [{ pts: rounded(12, 3.4, 1.5).reverse().map(function (p) { return [p[0], p[1] + 41.5]; }) }]), 6.4, 0, 0.8), [phong({ color: col, shininess: 22 }), phong({ color: col.clone().multiplyScalar(0.8), shininess: 18 })]));
    var panel = chamfer(44, 62, 6);
    var pg = new THREE.Group(); pg.position.z = 6 * MM; grp.add(pg);
    pg.add(new THREE.Mesh(slab(shape(panel), 1.0, 0.0076), phong({ color: 0x7d8186, shininess: 40 })));
    pg.add(new THREE.Mesh(faceGeo(shape(panel), 44, 62, 0.00861), phong({ map: faceTex(setId, 'rugged:A', name, hex), shininess: 45, specular: 0x444444 })));
    [[-18, 27], [18, 27], [-18, -27], [18, -27]].forEach(function (p) { screw(pg, p[0] * MM, -p[1] * MM, 0.0086, 1.7 * MM, 0xa9adb2); });
    var steel = phong({ color: 0x8e9398, shininess: 50, specular: 0x666666 });
    [-15, 0, 15].forEach(function (x) { var t = new THREE.Mesh(new THREE.BoxGeometry(12 * MM, 5 * MM, 7 * MM), steel); t.position.set(x * MM, 3 * MM, 45.5 * MM); grp.add(t); });
    return [W, H + 6];
  };

  // ================= Loop 1 on Grand Station and Prison (2026-11-22, Laurent: "let's loop on the Grand Station and Prison models") =================
  function strokePts(g, pts, ox, oy, u) { g.beginPath(); pts.forEach(function (q, i) { var X = ox + q[0] * u, Y = oy - q[1] * u; if (i) g.lineTo(X, Y); else g.moveTo(X, Y); }); g.closePath(); g.stroke(); }
  function circleLogo(g, logo, cx, cy, r, ink) { g.save(); g.strokeStyle = ink; g.lineWidth = r * 0.09; g.beginPath(); g.arc(cx, cy, r, 0, PI * 2); g.stroke(); drawLogo(g, logo || 'none', cx - r * 0.8, cy - r * 0.18, r * 1.6, { L: ink, C: ink }); g.restore(); }
  function padTraces(g, r, x, y0, y1, len, n, ink, lw, right) { // traces running to the sheet edge, a ring pad on each
    g.save(); g.strokeStyle = ink; g.lineWidth = lw;
    for (var i = 0; i < n; i++) { var y = y0 + (y1 - y0) * i / Math.max(1, n - 1), x1 = x + (right ? 1 : -1) * len * (0.6 + r() * 0.4);
      g.beginPath(); g.moveTo(x, y); g.lineTo(x1, y); g.stroke(); g.beginPath(); g.arc(x1 + (right ? 1 : -1) * lw * 2, y, lw * 2, 0, PI * 2); g.stroke(); }
    g.restore(); }
  var FB_SHEET = [[-27, -30], [-19, -38], [19, -38], [27, -30], [27, 28], [20, 38], [-27, 38]];   // frame:B, 54 x 76
  var FC_SHEET = [[-41, -26], [30, -26], [41, -16], [41, 15], [30, 26], [-41, 26]];               // frame:C, 82 x 52
  FACE.frameB = function (g, W, H, name, hex, c, logo) { // ref-5 green card: border following the cut sheet, header, code, emblem circle, ID box, ruler, traces
    var u = W / 54, ox = W / 2, oy = H / 2, ink = 'rgba(8,10,12,0.66)', ink2 = 'rgba(8,10,12,0.45)', r = rng(hash('fb:' + name));
    g.strokeStyle = ink; g.lineWidth = 0.5 * u; strokePts(g, FB_SHEET.map(function (q) { return [q[0] * 0.9, q[1] * 0.93]; }), ox, oy, u);
    g.strokeRect(ox - 14 * u, oy - 32 * u, 22 * u, 6 * u); text(g, c.num + '-' + c.id.slice(0, 3), ox - 12 * u, oy - 27.6 * u, 4 * u, ink);
    qr(g, ox - 13 * u, oy - 23 * u, 11 * u, c.bits, ink, null);
    circleLogo(g, logo, ox + 15 * u, oy - 19 * u, 6 * u, ink);
    g.strokeRect(ox - 15 * u, oy - 9 * u, 33 * u, 22 * u);
    text(g, c.id.slice(0, 2) + '-' + c.id, ox - 12 * u, oy - 3 * u, 3.6 * u, ink); text(g, 'ID#', ox - 12 * u, oy - 0.4 * u, 2.2 * u, ink2);
    fitText(g, name.toUpperCase(), ox - 12 * u, oy + 6.5 * u, 28 * u, 4.4 * u, ink); g.fillStyle = ink; g.fillRect(ox - 12 * u, oy + 8 * u, 26 * u, 0.5 * u);
    text(g, c.ref, ox - 12 * u, oy + 11.4 * u, 2.5 * u, ink2);
    for (var i = 0; i < 38; i++) g.fillRect(ox - 19 * u + i * u, oy + 18 * u, 0.3 * u, (i % 5 ? 1.2 : 2.6) * u);
    for (var v = 0; v < 3; v++) g.fillRect(ox - 24.5 * u, oy + (-4 + v * 2.2) * u, 3 * u, 1.1 * u); // vent slits
    traces(g, r, ox - 17 * u, oy + 22 * u, 34 * u, 12 * u, ink, 0.5 * u, 6);
  };
  FACE.frameC = function (g, W, H, name, hex, c, logo) { // ref-5 orange card: landscape, logo box, rank boxes, vents, traces to the right edge
    var u = W / 82, ox = W / 2, oy = H / 2, ink = 'rgba(8,10,12,0.66)', ink2 = 'rgba(8,10,12,0.45)', r = rng(hash('fc:' + name));
    g.strokeStyle = ink; g.lineWidth = 0.5 * u;
    g.strokeRect(ox - 26 * u, oy - 22 * u, 42 * u, 13 * u); g.strokeRect(ox - 26 * u, oy - 22 * u, 13 * u, 13 * u);
    drawLogo(g, logo || 'none', ox - 25 * u, oy - 17 * u, 11 * u, { L: ink, C: ink });
    fitText(g, name.toUpperCase(), ox - 11 * u, oy - 13.5 * u, 25 * u, 4.6 * u, ink);
    g.strokeRect(ox - 26 * u, oy - 6 * u, 42 * u, 17 * u);
    text(g, 'ID ' + c.id, ox - 23 * u, oy + 0.5 * u, 3.6 * u, ink); text(g, c.ref, ox - 23 * u, oy + 3.6 * u, 2.4 * u, ink2);
    text(g, c.serial, ox + 13 * u, oy + 8 * u, 3.2 * u, ink, 'right'); text(g, c.num, ox + 13 * u, oy + 2 * u, 5 * u, ink, 'right');
    for (var v = 0; v < 7; v++) g.fillRect(ox + (-12 + v * 2.6) * u, oy + 15 * u, 1.3 * u, 3 * u);
    padTraces(g, r, ox + 22 * u, oy - 15 * u, oy + 12 * u, 13 * u, 7, ink, 0.5 * u, true);
  };
  FACE.ruggedB = function (g, W, H, name, hex, c, logo) { // ref-6 left card: the steel emblem plate (20 x 18)
    var u = W / 20; brushed(g, W, H, '#9a9ea3', hash('rb:' + name));
    g.strokeStyle = 'rgba(30,32,35,0.5)'; g.lineWidth = 0.3 * u; g.strokeRect(1 * u, 1 * u, W - 2 * u, H - 2 * u);
    g.lineWidth = 1.3 * u; g.strokeStyle = '#2a2d30'; g.beginPath(); g.moveTo(5 * u, 4 * u); g.lineTo(15 * u, 4 * u); g.lineTo(10 * u, 12.5 * u); g.closePath(); g.stroke();
    if (logo) drawLogo(g, logo, 4 * u, 13.5 * u, 12 * u, { L: '#2a2d30', C: '#2a2d30' }); else text(g, c.ref, 10 * u, 16 * u, 1.6 * u, '#3a3e42', 'center');
  };
  FACE.ruggedBbar = function (g, W, H, name, hex, c) { // the middle steel bar (10 x 48): the key name running down it, arrow at the bottom
    var u = W / 10; brushed(g, W, H, '#93979c', hash('rbb:' + name));
    g.save(); g.translate(6.4 * u, 40 * u); g.rotate(-PI / 2); fitText(g, name.toUpperCase(), 0, 0, 32 * u, 4.2 * u, '#2c2f33'); g.restore();
    g.save(); g.translate(8.6 * u, 40 * u); g.rotate(-PI / 2); text(g, c.serial, 0, 0, 1.7 * u, '#43474b'); g.restore();
    tri(g, 5 * u, 44.5 * u, 3.4 * u, true, '#2c2f33', false);
  };
  FACE.ruggedC = function (g, W, H, name, hex, c, logo) { // the printed card behind the window (42 x 64)
    var u = W / 42; g.fillStyle = '#eceae4'; g.fillRect(0, 0, W, H);
    g.fillStyle = hex; g.fillRect(0, 0, W, 11 * u); g.fillStyle = shade(hex, -0.3); g.fillRect(0, 11 * u, W, 1 * u);
    drawLogo(g, logo || 'none', 3 * u, 2.5 * u, 16 * u, { L: '#ffffff', C: '#ffffff' });
    text(g, c.num, W - 3 * u, 9 * u, 8 * u, '#ffffff', 'right');
    fitText(g, name.toUpperCase(), 3 * u, 21 * u, 36 * u, 5.4 * u, '#1d1f22');
    g.fillStyle = hex; g.fillRect(3 * u, 23 * u, 20 * u, 0.9 * u);
    qr(g, 3 * u, 27 * u, 16 * u, c.bits, '#1d1f22', null);
    text(g, 'ID', 22 * u, 30 * u, 2.4 * u, '#6a6d70'); text(g, c.id, 22 * u, 34 * u, 3.6 * u, '#1d1f22');
    text(g, 'REF', 22 * u, 38.5 * u, 2.4 * u, '#6a6d70'); text(g, c.ref, 22 * u, 42.5 * u, 3.2 * u, '#1d1f22');
    stripes(g, 0, H - 9 * u, W, 6 * u, hex, '#1d1f22', 3 * u, 0.9);
    text(g, c.serial, W / 2, H - 0.8 * u, 2.2 * u, '#1d1f22', 'center');
  };
  FACE.flatB = function (g, W, H, name, hex, c, logo) { // ref-3, closer: a white ribbon with a punched hole, the colour tab with number and code
    var u = W / 86; g.fillStyle = '#17181a'; g.fillRect(0, 0, W, H);
    g.save(); g.fillStyle = 'rgba(255,255,255,0.05)'; g.font = 'bold ' + Math.round(13 * u) + 'px ' + FONT; g.fillText(c.num + c.num, 18 * u, 50 * u); g.restore();
    g.save(); g.translate(0, 0); g.fillStyle = '#e8e8e2'; g.beginPath(); g.moveTo(0, 8 * u); g.lineTo(56 * u, 0); g.lineTo(60 * u, 0); g.lineTo(60 * u, 7 * u); g.lineTo(0, 15 * u); g.closePath(); g.fill();
    g.translate(14 * u, 11.6 * u); g.rotate(-0.135); text(g, c.serial + '   ' + c.ref, 0, 0, 2.8 * u, '#17181a'); g.restore();
    fitText(g, name.split(' ').slice(0, -1).join(' ').toUpperCase() || name.toUpperCase(), 6 * u, 30 * u, 46 * u, 9 * u, '#f2f2ee');
    fitText(g, (name.split(' ').length > 1 ? name.split(' ').slice(-1)[0] : '').toUpperCase(), 6 * u, 40 * u, 46 * u, 9 * u, '#f2f2ee');
    text(g, c.id + c.ref.replace(/-/g, ''), 6 * u, 46 * u, 2.4 * u, '#8f9396');
    drawLogo(g, logo || 'none', 6 * u, 48.5 * u, 14 * u, { L: '#8f9396', C: '#8f9396' });
    g.save(); g.translate(62 * u, -1 * u); FACE.flatBtab(g, 26 * u, 34 * u, name, hex, c); g.restore(); // the raised tab, drawn under it too (the flat previews)
  };
  FACE.flatBtab = function (g, W, H, name, hex, c) { // the raised colour tab (26 x 34)
    var u = W / 26; g.fillStyle = hex; g.fillRect(0, 0, W, H);
    g.fillStyle = shade(hex, -0.7); g.font = 'bold ' + Math.round(14 * u) + 'px ' + FONT; g.textAlign = 'right'; g.fillText(c.num, W - 2 * u, 13.5 * u);
    qr(g, 4 * u, 16 * u, 15 * u, c.bits, shade(hex, -0.7), null);
  };
  DIM.frame.B = [54, 76]; DIM.frame.C = [82, 52]; DIM.rugged.B = [20, 18]; DIM.rugged.C = [42, 64]; DIM.flat.B = [86, 54];
  LOOKS.frame.B = { name: 'Framed acrylic B: bracket', tint: true, note: 'Closer to ref-5 (the green card): the acrylic sheet has cut corners and an etched border; the grey frame has a top bar with two small lights and a key-colour square, a round ear with a hole, a left rail with a slot and grip ribs, a big slotted screw, and a diagonal bracket with hatching and a pin holding the right edge. Etched: number box, code block, the logo in a circle, ID box with the key name, ruler, circuit traces.' };
  LOOKS.frame.C = { name: 'Framed acrylic C: landscape', tint: true, note: 'After ref-5 (the orange card): a landscape sheet with cut right corners; the grey frame holds its left end (key-colour square and two lights, an ear with a hole) and part of the top (hatching, a boss with a hole); a screw at the bottom left; etched logo box, name, ID box, vents, and circuit traces running out to the right edge.' };
  LOOKS.rugged.B = { name: 'Rugged case B: ribbed', note: 'After ref-6 (the left card): the key-colour shell bulges at the sides; on its face a raised U loop, a steel emblem plate with a triangle, hatching either side, and three steel bars running down off the bottom as the connector teeth, the key name down the middle bar.' };
  LOOKS.rugged.C = { name: 'Rugged case C: badge holder', note: 'A new direction for the Prison: a thick bumper frame in the key colour round a clear window, a printed card behind it (key-colour band with the logo and a big number, the key name, a code block, ID and REF, hazard stripes), a lanyard ear at the top and two steel side clips.' };
  LOOKS.flat.B = { name: 'Printed card B: tab', note: 'Closer to ref-3: a black card, a white ribbon across the top left with a punched hole and the codes, the key name large on two lines, and a raised key-colour tab overlapping the top right corner with a big number and a code block.' };

  BUILD.frameB = function (grp, name, hex, opts, setId) {
    var col = new THREE.Color(hex);
    var edge = phong({ color: col, emissive: col.clone().multiplyScalar(0.8), shininess: 80 });
    var body = phong({ color: col, emissive: col.clone().multiplyScalar(0.22), transparent: true, opacity: 0.94, shininess: 70, specular: 0x666666, depthWrite: false }); // loop 1: less glow wash, richer colour
    grp.add(new THREE.Mesh(slab(shape(FB_SHEET), 2, 0), [body, edge]));
    grp.add(new THREE.Mesh(faceGeo(shape(FB_SHEET), 54, 76, 0.00201), phong({ map: faceTex(setId, 'frame:B', name, hex), transparent: true, depthWrite: false, shininess: 10 })));
    var grey = phong({ color: 0xbfc3c6, shininess: 25 }), dark = phong({ color: 0x2a2c2e });
    grp.add(new THREE.Mesh(slab(shape([[-31, 33], [12, 33], [14, 35], [14, 43], [-31, 43]]), 3.6, 0), grey));                       // top bar
    at(grp, new THREE.Mesh(slab(shape(rounded(10, 9, 4.4, 5), [{ x: 0, y: 0, r: 2.2 }]), 3.6, 0), grey), 19 * MM, 0, -39 * MM); // ear
    grp.add(new THREE.Mesh(slab(shape([[-32, -12], [-23, -12], [-23, 33], [-32, 33]], [{ pts: rectPts(-27.5, 20, 2.2, 14) }]), 3.6, 0), grey)); // left rail with a slot
    for (var i = 0; i < 5; i++) at(grp, new THREE.Mesh(new THREE.BoxGeometry(6 * MM, 0.9 * MM, 1.2 * MM), grey), -27.5 * MM, 0.0041, (2 + i * 2.6) * MM);
    var br = [[24, 10], [31, 3], [31, -28], [24, -38], [18, -32], [24, -24], [24, 6]]; grp.add(new THREE.Mesh(slab(shape(br), 3.6, 0), grey)); // right bracket
    for (var h = 0; h < 4; h++) { var hb = new THREE.Mesh(new THREE.BoxGeometry(1.2 * MM, 0.7 * MM, 6 * MM), dark); hb.position.set(27.5 * MM, 0.0038, (4 + h * 3.4) * MM); hb.rotation.y = 0.7; grp.add(hb); }
    var pin = new THREE.Mesh(new THREE.CylinderGeometry(3 * MM, 3 * MM, 1.4 * MM, 14), grey); pin.position.set(26 * MM, 0.0043, -4 * MM); grp.add(pin);
    var sq = new THREE.Mesh(new THREE.BoxGeometry(6 * MM, 1 * MM, 6 * MM), phong({ color: col, emissive: col.clone().multiplyScalar(0.3) })); sq.position.set(-3 * MM, 0.0041, -38 * MM); grp.add(sq);
    [[-17, 0x3cff6a, -39.6], [-17, 0xff7a00, -36.4]].forEach(function (s) { var led = new THREE.Mesh(new THREE.BoxGeometry(7 * MM, 0.8 * MM, 1.8 * MM), phong({ color: s[1], emissive: new THREE.Color(s[1]).multiplyScalar(0.6) })); led.position.set(s[0] * MM, 0.004, s[2] * MM); grp.add(led); });
    var bolt = new THREE.Mesh(new THREE.CylinderGeometry(3.6 * MM, 3.6 * MM, 1.8 * MM, 16), phong({ color: 0xd4d7da, shininess: 90, specular: 0xffffff })); bolt.position.set(-23 * MM, 0.0045, -6 * MM); grp.add(bolt);
    var sl = new THREE.Mesh(new THREE.BoxGeometry(5 * MM, 0.3 * MM, 0.8 * MM), dark); sl.position.set(-23 * MM, 0.0055, -6 * MM); sl.rotation.y = -0.5; grp.add(sl);
    return [64, 82];
  };
  BUILD.frameC = function (grp, name, hex, opts, setId) {
    var col = new THREE.Color(hex);
    var edge = phong({ color: col, emissive: col.clone().multiplyScalar(0.8), shininess: 80 });
    var body = phong({ color: col, emissive: col.clone().multiplyScalar(0.22), transparent: true, opacity: 0.94, shininess: 70, specular: 0x666666, depthWrite: false }); // loop 1: less glow wash, richer colour
    grp.add(new THREE.Mesh(slab(shape(FC_SHEET), 2, 0), [body, edge]));
    grp.add(new THREE.Mesh(faceGeo(shape(FC_SHEET), 82, 52, 0.00201), phong({ map: faceTex(setId, 'frame:C', name, hex), transparent: true, depthWrite: false, shininess: 10 })));
    var grey = phong({ color: 0xbfc3c6, shininess: 25 }), dark = phong({ color: 0x2a2c2e });
    grp.add(new THREE.Mesh(slab(shape([[-49, -30], [-34, -30], [-31, -27], [-31, 26], [-34, 31], [-49, 31]], [{ x: -43, y: 25, r: 2.4 }]), 3.6, 0), grey)); // left block with an ear hole
    grp.add(new THREE.Mesh(slab(shape([[-31, 26], [8, 26], [10, 28], [26, 28], [30, 32], [-31, 32]]), 3.2, 0), grey)); // top bar
    for (var h = 0; h < 4; h++) { var hb = new THREE.Mesh(new THREE.BoxGeometry(1.2 * MM, 0.7 * MM, 5 * MM), dark); hb.position.set((-6 + h * 3.4) * MM, 0.0035, -29 * MM); hb.rotation.y = 0.7; grp.add(hb); }
    var boss = new THREE.Mesh(slab(shape(rounded(8, 8, 3.8, 5), [{ x: 0, y: 0, r: 1.8 }]), 3.6, 0), grey); boss.position.set(18 * MM, 0, -29 * MM); grp.add(boss);
    var sq = new THREE.Mesh(new THREE.BoxGeometry(6.5 * MM, 1 * MM, 6.5 * MM), phong({ color: col, emissive: col.clone().multiplyScalar(0.3) })); sq.position.set(-40 * MM, 0.0041, 5 * MM); grp.add(sq);
    [[-42.5, 0x2a7bff], [-38, 0x3cff6a]].forEach(function (s) { var led = new THREE.Mesh(new THREE.BoxGeometry(2.2 * MM, 0.8 * MM, 7 * MM), phong({ color: s[1], emissive: new THREE.Color(s[1]).multiplyScalar(0.6) })); led.position.set(s[0] * MM, 0.004, 15 * MM); grp.add(led); });
    for (var i = 0; i < 4; i++) at(grp, new THREE.Mesh(new THREE.BoxGeometry(1.2 * MM, 0.9 * MM, 6 * MM), grey), (-34 + i * 2.6) * MM, 0.0041, 26 * MM);
    var bolt = new THREE.Mesh(new THREE.CylinderGeometry(3.8 * MM, 3.8 * MM, 1.8 * MM, 16), phong({ color: 0xd4d7da, shininess: 90, specular: 0xffffff })); bolt.position.set(-31 * MM, 0.0045, 25 * MM); grp.add(bolt);
    var sl = new THREE.Mesh(new THREE.BoxGeometry(5.4 * MM, 0.3 * MM, 0.8 * MM), dark); sl.position.set(-31 * MM, 0.0055, 25 * MM); sl.rotation.y = 0.4; grp.add(sl);
    return [90, 62];
  };
  BUILD.ruggedB = function (grp, name, hex, opts, setId) {
    var col = new THREE.Color(hex), shellM = phong({ color: col, shininess: 22 }), sideM = phong({ color: col.clone().multiplyScalar(0.8), shininess: 18 });
    var shell = [[-26, -40], [-22, -44], [22, -44], [26, -40], [26, -20], [29, -14], [29, 14], [26, 20], [26, 38], [22, 44], [8, 44], [6, 41], [-6, 41], [-8, 44], [-22, 44], [-26, 38], [-26, 20], [-29, 14], [-29, -14], [-26, -20]];
    grp.add(new THREE.Mesh(slab(shape(shell, [{ pts: rounded(11, 3, 1.4).reverse().map(function (p) { return [p[0], p[1] + 37]; }) }]), 6.4, 0, 0.8), [shellM, sideM]));
    var top = 0.0080, steel = phong({ color: 0x92979c, shininess: 55, specular: 0x777777 });
    // raised U loop in the shell colour round the emblem and bars
    var loopO = [[-19, -30], [-19, 22], [-14, 27], [14, 27], [19, 22], [19, -30], [15, -30], [15, 20], [12, 23], [-12, 23], [-15, 20], [-15, -30]];
    grp.add(new THREE.Mesh(slab(shape(loopO), 0.9, top), shellM));
    var em = new THREE.Group(); em.position.set(0, 0, -12 * MM); grp.add(em);
    em.add(new THREE.Mesh(slab(shape(chamfer(20, 18, 2)), 1.0, top), steel));
    em.add(new THREE.Mesh(faceGeo(shape(chamfer(20, 18, 2)), 20, 18, top + 0.00101), phong({ map: faceTex(setId, 'rugged:B', name, hex), shininess: 50 })));
    [-1, 1].forEach(function (sd) { for (var h = 0; h < 5; h++) { var hb = new THREE.Mesh(new THREE.BoxGeometry(1.5 * MM, 0.5 * MM, 5 * MM), phong({ color: col.clone().multiplyScalar(0.62) })); hb.position.set(sd * 13 * MM, top + 0.00025, (-20 + h * 3.6) * MM); hb.rotation.y = sd * 0.7; grp.add(hb); } });
    [-9.5, 0, 9.5].forEach(function (x, i) { // three steel bars running off the bottom: the connector teeth
      var bar = new THREE.Group(); bar.position.set(x * MM, 0, 24 * MM); grp.add(bar);
      at(bar, new THREE.Mesh(new THREE.BoxGeometry(8.5 * MM, 1.6 * MM, 52 * MM), steel), 0, top - 0.0006, 0);
      if (i === 1) { var f = new THREE.Mesh(new THREE.PlaneGeometry(8.5 * MM, 52 * MM), phong({ map: canvasTex(10, 48, function (g, W, H) { FACE.ruggedBbar(g, W, H, name, hex, codes(name)); }), shininess: 50 })); f.rotation.x = -PI / 2; f.position.y = top + 0.00021; bar.add(f); }
      else { var tr = new THREE.Mesh(new THREE.BoxGeometry(3 * MM, 0.2 * MM, 3 * MM), phong({ color: 0x2c2f33 })); tr.position.set(0, top + 0.0003, 22 * MM); bar.add(tr); }
    });
    var tm = new THREE.Mesh(new THREE.PlaneGeometry(30 * MM, 6 * MM), phong({ map: canvasTex(30, 6, function (g, W, H) { var u = W / 30; text(g, codes(name).serial + '  ' + codes(name).num, W / 2, 4.2 * u, 2.6 * u, 'rgba(0,0,0,0.55)', 'center'); }), transparent: true }));
    tm.rotation.x = -PI / 2; tm.position.set(0, 0.0080 + 0.0002, -33 * MM); grp.add(tm);
    return [58, 98];
  };
  BUILD.ruggedC = function (grp, name, hex, opts, setId) {
    var col = new THREE.Color(hex), W = 58, H = 92;
    grp.add(new THREE.Mesh(slab(shape(rounded(54, 84, 6)), 2, 0), phong({ color: 0x2b2e31, shininess: 20 })));            // back plate
    var card = new THREE.Group(); card.position.z = 2 * MM; grp.add(card);
    card.add(new THREE.Mesh(faceGeo(shape(rounded(42, 64, 1.5)), 42, 64, 0.0026), phong({ map: faceTex(setId, 'rugged:C', name, hex), shininess: 30 })));
    var ring = shape(rounded(W, 88, 8, 5), [{ pts: rounded(44, 66, 3).reverse().map(function (p) { return [p[0], p[1] - 2]; }) }]);
    grp.add(new THREE.Mesh(slab(ring, 6, 0, 1), [phong({ color: col, shininess: 25 }), phong({ color: col.clone().multiplyScalar(0.78), shininess: 18 })]));
    var win = new THREE.Mesh(slab(shape(rounded(45, 67, 3)), 0.8, 0.0052), phong({ color: 0xe6f0f6, transparent: true, opacity: 0.14, shininess: 140, specular: 0xffffff, depthWrite: false })); win.position.z = 2 * MM; grp.add(win);
    var ear = new THREE.Mesh(slab(shape([[-10, 42], [10, 42], [8, 50], [-8, 50]], [{ pts: rounded(10, 2.6, 1.2).reverse().map(function (p) { return [p[0], p[1] + 46.5]; }) }]), 4, 0.001), phong({ color: col.clone().multiplyScalar(0.85) })); grp.add(ear);
    [-1, 1].forEach(function (sd) { var cl = new THREE.Mesh(new THREE.BoxGeometry(3 * MM, 5 * MM, 14 * MM), phong({ color: 0xa7acb1, shininess: 70, specular: 0x888888 })); cl.position.set(sd * 29.6 * MM, 4 * MM, 0); grp.add(cl); });
    return [W + 2, H + 8];
  };
  BUILD.flatB = function (grp, name, hex, opts, setId) {
    var W = 86, H = 54, hole = { pts: rounded(5, 2.6, 1.2).reverse().map(function (p) { return [p[0] - 35, p[1] + 19]; }) };
    grp.add(new THREE.Mesh(slab(shape(rounded(W, H, 3.5), [hole]), 0.8, 0), phong({ color: 0x17181a })));
    grp.add(new THREE.Mesh(faceGeo(shape(rounded(W, H, 3.5), [hole]), W, H, 0.00081), phong({ map: faceTex(setId, 'flat:B', name, hex), shininess: 35 })));
    var tab = new THREE.Group(); tab.position.set(32 * MM, 0, -11 * MM); grp.add(tab);
    tab.add(new THREE.Mesh(slab(shape(rounded(26, 34, 3)), 0.6, 0.0008), phong({ color: col0(hex) })));
    tab.add(new THREE.Mesh(faceGeo(shape(rounded(26, 34, 3)), 26, 34, 0.00141), phong({ map: canvasTex(26, 34, function (g, Wp, Hp) { FACE.flatBtab(g, Wp, Hp, name, hex, codes(name)); }), shininess: 40 })));
    return [W + 4, H + 4];
  };
  function col0(hex) { return new THREE.Color(hex); }
  function at(parent, m, x, y, z) { m.position.set(x, y, z); parent.add(m); return m; }

  // ================= Asclepius loop (2026-11-22, Laurent: "now loop on the Asclepius'"; R1272 said the first ones were too pastel) =================
  // ref-2 read again: a clear etched front sheet over a fluorescent back frame; the colour is on the frame, its side tabs and edges.
  var AC_TAG = [[-24, -38], [19, -38], [24, -33], [24, -8], [26, -6], [26, 29], [22, 33], [22, 38], [9, 38], [6, 35], [-6, 35], [-9, 38], [-22, 38], [-22, 33], [-26, 29], [-26, 0], [-24, -2]];
  function etchStripes(g, x, y, w, h, fr, u) { stripes(g, x, y, w, h, fr, 'rgba(0,0,0,0)', 4.4 * u, 0.85); }
  FACE.ascC = function (g, W, H, name, hex, c, logo) { // ref-2 layout: stripe bands, a big number, emblem and three text lines
    var u = W / 52, fr = 'rgba(255,255,255,0.78)', fr2 = 'rgba(255,255,255,0.55)', ox = W / 2, oy = H / 2;
    etchStripes(g, ox - 21 * u, oy - 30 * u, 42 * u, 7 * u, fr, u);
    g.save(); g.font = 'bold ' + Math.round(23 * u) + 'px ' + FONT; g.textAlign = 'center'; g.fillStyle = fr; g.fillText(c.num, ox, oy + 6 * u); g.restore();
    etchStripes(g, ox - 21 * u, oy + 9 * u, 42 * u, 7 * u, fr, u);
    var lw = 14 * u; drawLogo(g, logo || 'none', ox - lw / 2, oy + 18.5 * u, lw, { L: fr2 });
    fitText(g, name.toUpperCase(), ox, oy + 26.5 * u, 40 * u, 3 * u, fr, 'center');
    text(g, 'ID ' + c.id + '   ' + c.ref, ox, oy + 29.8 * u, 2.4 * u, fr, 'center');
    text(g, c.serial, ox, oy + 32.6 * u, 2.4 * u, fr2, 'center');
    g.strokeStyle = fr2; g.lineWidth = 0.4 * u; strokePts(g, AC_TAG.map(function (q) { return [q[0] * 0.92, q[1] * 0.94]; }), ox, oy, u);
  };
  FACE.ascD = function (g, W, H, name, hex, c, logo) { // solid colour: dark stencil number, white stripes and text
    var u = W / 52, ox = W / 2, oy = H / 2, dark = shade(hex, -0.82), fr = 'rgba(255,255,255,0.9)';
    etchStripes(g, ox - 21 * u, oy - 30 * u, 42 * u, 7 * u, fr, u);
    g.save(); g.font = 'bold ' + Math.round(23 * u) + 'px ' + FONT; g.textAlign = 'center'; g.fillStyle = dark; g.fillText(c.num, ox, oy + 6 * u); g.restore();
    etchStripes(g, ox - 21 * u, oy + 9 * u, 42 * u, 7 * u, 'rgba(0,0,0,0.55)', u);
    var lw = 16 * u; drawLogo(g, logo || 'none', ox - lw / 2, oy + 18.5 * u, lw, { L: fr });
    fitText(g, name.toUpperCase(), ox, oy + 26.8 * u, 40 * u, 3.2 * u, fr, 'center');
    text(g, 'ID ' + c.id + '   ' + c.ref, ox, oy + 30.2 * u, 2.4 * u, dark, 'center');
    text(g, c.serial, ox, oy + 33 * u, 2.4 * u, dark, 'center');
  };
  FACE.ascE = function (g, W, H, name, hex, c, logo) { // a medical cross, 62 x 62: number at the centre, name across, logo up, codes down
    var u = W / 62, ox = W / 2, oy = H / 2, fr = 'rgba(255,255,255,0.8)', fr2 = 'rgba(255,255,255,0.55)';
    g.save(); g.font = 'bold ' + Math.round(15 * u) + 'px ' + FONT; g.textAlign = 'center'; g.fillStyle = fr; g.fillText(c.num, ox, oy + 5.4 * u); g.restore();
    g.strokeStyle = fr; g.lineWidth = 0.6 * u; g.strokeRect(ox - 10 * u, oy - 10 * u, 20 * u, 20 * u);
    var lw = 14 * u; drawLogo(g, logo || 'none', ox - lw / 2, oy - 20 * u, lw, { L: fr });
    g.save(); g.translate(ox - 12 * u, oy); g.rotate(-PI / 2); fitText(g, name.toUpperCase(), 0, -1.5 * u, 18 * u, 3 * u, fr, 'center'); g.restore();
    g.save(); g.translate(ox + 12 * u, oy); g.rotate(PI / 2); fitText(g, name.toUpperCase(), 0, -1.5 * u, 18 * u, 3 * u, fr, 'center'); g.restore();
    text(g, c.serial, ox, oy + 16 * u, 2.4 * u, fr, 'center'); text(g, c.ref, ox, oy + 19.4 * u, 2.4 * u, fr2, 'center');
    etchStripes(g, ox - 8 * u, oy + 22 * u, 16 * u, 4 * u, fr2, u);
  };
  DIM.asc.C = [52, 76]; DIM.asc.D = [52, 76]; DIM.asc.E = [62, 62];
  LOOKS.asc.C = { name: 'C. Sandwich tag', tint: false, note: 'Closer to ref-2: a clear front sheet etched with stripe bands, a big number, the logo, the key name and two code lines, over a fluorescent back frame in the key colour that shows at the edges, the side tabs and a stepped corner; two screws at the top, one at the bottom, chain holes, a slot at the bottom left. The colour is a deep rim, not a pale wash.' };
  LOOKS.asc.D = { name: 'D. Solid colour', tint: true, note: 'The ref-2 shape cut from solid fluorescent acrylic in the key colour (not see-through, no pale wash): white stripes above, dark stripes below, the big number in a dark stencil, the logo, name and codes; a clear cover sheet with three screws.' };
  LOOKS.asc.E = { name: 'E. Medical cross', tint: true, note: 'Medical shaped: a rounded cross of fluorescent acrylic in the key colour with glowing edges and a clear front cross; the big number in a box at the centre, the key name up both side arms, the logo in the top arm, the codes in the bottom arm; a chain hole at the top.' };

  BUILD.ascC = function (grp, name, hex, opts, setId) {
    var col = new THREE.Color(hex);
    // back: the fluorescent frame (a ring of the tag outline) with its side tabs
    var inner = AC_TAG.map(function (q) { return [q[0] * 0.8, q[1] * 0.86]; }).reverse();
    var edge = phong({ color: col.clone().multiplyScalar(0.45), emissive: col.clone().multiplyScalar(0.62), shininess: 80 }); // the glow carries the edge: lit colour halved so a bright hue does not clip, still glows in the dark
    var solid = phong({ color: col, emissive: col.clone().multiplyScalar(0.12), shininess: 90, specular: 0x555555 });
    var back = AC_TAG.map(function (q) { return [q[0] + 1.2, q[1] - 1.0]; });
    grp.add(new THREE.Mesh(slab(shape(back, [{ pts: inner.map(function (q) { return [q[0] + 1.2, q[1] - 1.0]; }) }, { x: -15 + 1.2, y: 35.6 - 1, r: 1.6 }, { x: 15 + 1.2, y: 35.6 - 1, r: 1.6 }]), 1.8, 0), [solid, edge]));
    // a dark backing behind the clear middle, so the etching reads (the photo's dark mat)
    grp.add(new THREE.Mesh(slab(shape(inner.slice().reverse()), 0.4, 0), phong({ color: 0x101214, shininess: 10 })));
    // front: clear sheet with the etching
    var holes = [{ x: -15, y: 35.6, r: 1.6 }, { x: 15, y: 35.6, r: 1.6 }, { pts: rectPts(-17, -33, 7, 2.8) }];
    grp.add(new THREE.Mesh(slab(shape(AC_TAG, holes), 2.0, 0.0018), [phong({ color: col.clone().lerp(new THREE.Color(0xffffff), 0.75), transparent: true, opacity: 0.16, shininess: 140, specular: 0xffffff, depthWrite: false }),
      phong({ color: col.clone().lerp(new THREE.Color(0xffffff), 0.4), emissive: col.clone().multiplyScalar(0.35), transparent: true, opacity: 0.75 })]));
    grp.add(new THREE.Mesh(faceGeo(shape(AC_TAG, holes), 52, 76, 0.00381), phong({ map: faceTex(setId, 'asc:C', name, hex), transparent: true, depthWrite: false, shininess: 10 })));
    [[-19, 30], [19, 30], [0, -34]].forEach(function (p) { screw(grp, p[0] * MM, -p[1] * MM, 0.0038, 1.5 * MM, 0xb9bec4); });
    if (opts && opts.chain) chain(grp, [[-15, 35.6], [15, 35.6]]);
    return [54, 78];
  };
  BUILD.ascD = function (grp, name, hex, opts, setId) {
    var col = new THREE.Color(hex), holes = [{ x: -15, y: 35.6, r: 1.6 }, { x: 15, y: 35.6, r: 1.6 }, { pts: rectPts(-17, -33, 7, 2.8) }];
    grp.add(new THREE.Mesh(slab(shape(AC_TAG, holes), 2.4, 0), [phong({ color: col, emissive: col.clone().multiplyScalar(0.18), shininess: 90, specular: 0x666666 }), phong({ color: col.clone().multiplyScalar(0.45), emissive: col.clone().multiplyScalar(0.62) })]));
    grp.add(new THREE.Mesh(faceGeo(shape(AC_TAG, holes), 52, 76, 0.00241), phong({ map: faceTex(setId, 'asc:D', name, hex), transparent: true, depthWrite: false, shininess: 60 })));
    var cover = AC_TAG.map(function (q) { return [q[0] * 0.96 - 0.6, q[1] * 0.96 + 0.5]; });
    grp.add(new THREE.Mesh(slab(shape(cover, [{ x: -15 * 0.96 - 0.6, y: 35.6 * 0.96 + 0.5, r: 1.6 }, { x: 15 * 0.96 - 0.6, y: 35.6 * 0.96 + 0.5, r: 1.6 }]), 1.0, 0.0024), [phong({ color: 0xeaf4ff, transparent: true, opacity: 0.08, shininess: 140, specular: 0xffffff, depthWrite: false }), phong({ color: 0xdfe8ee, transparent: true, opacity: 0.4 })]));
    [[-19, 30], [19, 30], [0, -34]].forEach(function (p) { screw(grp, p[0] * MM, -p[1] * MM, 0.0034, 1.5 * MM, 0x6a3cff); });
    if (opts && opts.chain) chain(grp, [[-15, 35.6], [15, 35.6]]);
    return [52, 76];
  };
  function crossOutline(s, t, r) { // a cross s across, arms t wide, rounded ends (radius r)
    var a = s / 2, b = t / 2, out = [], n = 4;
    function arc(cx, cy, a0) { for (var i = 0; i <= n; i++) { var an = a0 + i / n * PI / 2; out.push([cx + Math.cos(an) * r, cy + Math.sin(an) * r]); } }
    out.push([b, -b]); arc(a - r, -b + r, -PI / 2); arc(a - r, b - r, 0); out.push([b, b]); arc(b - r, a - r, 0); arc(-b + r, a - r, PI / 2);
    out.push([-b, b]); arc(-a + r, b - r, PI / 2); arc(-a + r, -b + r, PI); out.push([-b, -b]); arc(-b + r, -a + r, PI); arc(b - r, -a + r, -PI / 2);
    return out;
  }
  BUILD.ascE = function (grp, name, hex, opts, setId) {
    var col = new THREE.Color(hex), cr = crossOutline(62, 24, 4), hole = { x: 0, y: 26, r: 2 };
    var edge = phong({ color: col.clone().multiplyScalar(0.45), emissive: col.clone().multiplyScalar(0.62), shininess: 80 });
    var body = phong({ color: col, emissive: col.clone().multiplyScalar(0.14), transparent: true, opacity: 0.92, shininess: 90, specular: 0x666666, depthWrite: false });
    grp.add(new THREE.Mesh(slab(shape(cr, [hole]), 2.2, 0), [body, edge]));
    var fr = crossOutline(58, 20, 3).map(function (q) { return [q[0] - 0.6, q[1] + 0.6]; });
    grp.add(new THREE.Mesh(slab(shape(fr, [{ x: -0.6, y: 26.6, r: 2.4 }]), 1.0, 0.0022), [phong({ color: 0xeaf4ff, transparent: true, opacity: 0.08, shininess: 140, specular: 0xffffff, depthWrite: false }), phong({ color: col.clone().lerp(new THREE.Color(0xffffff), 0.3), emissive: col.clone().multiplyScalar(0.45), transparent: true, opacity: 0.7 })]));
    grp.add(new THREE.Mesh(faceGeo(shape(cr, [hole]), 62, 62, 0.00221), phong({ map: faceTex(setId, 'asc:E', name, hex), transparent: true, depthWrite: false, shininess: 10 })));
    [[-26, 0], [26, 0]].forEach(function (p) { screw(grp, p[0] * MM, -p[1] * MM, 0.0032, 1.4 * MM, 0xb9bec4); });
    if (opts && opts.chain) chain(grp, [[0, 26]]);
    return [62, 62];
  };

  function chain(grp, holes) { // short ball chain loops out of the hole(s), lying on the table
    var m = phong({ color: 0xc4c8cc, shininess: 100, specular: 0xffffff }), geo = new THREE.SphereGeometry(0.0011, 6, 4);
    var pts = [];
    if (holes.length === 2) { for (var i = 0; i <= 40; i++) { var t = i / 40, x = holes[0][0] + (holes[1][0] - holes[0][0]) * t, y = holes[0][1] + Math.sin(t * PI) * 26; pts.push([x, y]); } }
    else { for (var j = 0; j <= 46; j++) { var a = j / 46 * PI * 2; pts.push([holes[0][0] + 14 + Math.cos(a + PI) * 14, holes[0][1] + Math.sin(a + PI) * 11]); } }
    pts.forEach(function (p) { var b = new THREE.Mesh(geo, m); b.position.set(p[0] * MM, 0.0011, -p[1] * MM); grp.add(b); });
  }

  function build(setId, look, name, hex, opts) {
    var rs = res(setId, look); look = rs.f + ':' + rs.l;
    var grp = new THREE.Group(), f = BUILD[rs.f + rs.l];
    var d = f(grp, name, hex, opts || {}, setId);
    grp.userData = { w: d[0] * MM, d: d[1] * MM, setId: setId, look: look, key: name, hex: hex };
    grp.userData.tris = tris(grp);
    return grp;
  }

  // ---------- Keycard Wallet ----------
  // Outside about 98 x 68 x 26 mm (12 cards stood in 4 x 3 order is a game abstraction; the case shows 12 slots).
  function cardSlab(hex, w, h) { var m = new THREE.Mesh(new THREE.BoxGeometry(w * MM, h * MM, 0.9 * MM), phong({ color: hex, shininess: 40 })); return m; }
  function standCards(grp, cards, x0, y0, z0, w, h, pitch) { // cards stood on edge, facing +z, front to back
    (cards || []).slice(0, 12).forEach(function (hex, i) { var c = cardSlab(hex, w, h); c.position.set(x0 * MM, (y0 + h / 2) * MM, (z0 - i * pitch) * MM); grp.add(c); });
  }
  var WALLET = {
    A: function (grp, open, cards) {
      var W = 98, D = 68, slate = phong({ color: 0x2b3035, shininess: 25 }), orange = phong({ color: 0xffa300, shininess: 30 });
      var base = new THREE.Mesh(slab(shape(rounded(W, D, 6)), 14, 0), slate); grp.add(base);
      var band = new THREE.Mesh(new THREE.BoxGeometry(W * MM + 0.0004, 5 * MM, 18 * MM), orange); band.position.set(0, 7 * MM, 0); grp.add(band);
      var lid = new THREE.Group(), lidM = new THREE.Mesh(slab(shape(rounded(W, D, 6)), 10, 0), slate); lid.add(lidM);
      // LysCo mark on the lid top
      var cv = document.createElement('canvas'); cv.width = 512; cv.height = 190; var g = cv.getContext('2d'); g.clearRect(0, 0, 512, 190); drawLogo(g, 'lysco', 16, 8, 480, { L: '#e8e8e4', C: '#ffa300' });
      var mark = new THREE.Mesh(new THREE.PlaneGeometry(44 * MM, 16 * MM), phong({ map: new THREE.CanvasTexture(cv), transparent: true })); mark.rotation.x = -PI / 2; mark.position.set(0, 10.05 * MM, 0); lid.add(mark);
      [-1, 1].forEach(function (s) { var l = new THREE.Mesh(new THREE.BoxGeometry(12 * MM, 9 * MM, 3 * MM), orange); l.position.set(s * 28 * MM, 0, -(D / 2 + 1.2) * MM); lid.add(l); });
      // hinge along the back edge (+z = front, -z = back)
      var hinge = new THREE.Group(); hinge.position.set(0, 14 * MM, -D / 2 * MM); grp.add(hinge);
      lid.position.set(0, 0, D / 2 * MM); hinge.add(lid);
      if (open) { hinge.rotation.x = -1.9; standCards(grp, cards, 0, 2, 26, 86, 54 * 0.42, 4.2); }
      [-1, 1].forEach(function (s) { var l = new THREE.Mesh(new THREE.BoxGeometry(12 * MM, 6 * MM, 3 * MM), orange); l.position.set(s * 28 * MM, 11 * MM, (D / 2 + 1.2) * MM); grp.add(l); });
    },
    B: function (grp, open, cards) {
      var W = 96, D = 64, H = 22, steel = phong({ color: 0x9aa1a8, shininess: 80, specular: 0x888888 }), rub = phong({ color: 0x151515, shininess: 8 });
      var box = new THREE.Mesh(slab(shape(rounded(W, D, 3)), H - 2, 0), steel); grp.add(box);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (c) { var k = new THREE.Mesh(new THREE.BoxGeometry(9 * MM, (H + 0.6) * MM, 9 * MM), rub); k.position.set(c[0] * (W / 2 - 3.5) * MM, (H / 2) * MM - 0.0007, c[1] * (D / 2 - 3.5) * MM); grp.add(k); });
      var cover = new THREE.Group(); var cp = new THREE.Mesh(new THREE.BoxGeometry((W - 14) * MM, 2 * MM, (D - 4) * MM), steel); cover.add(cp);
      for (var i = 0; i < 9; i++) { var r = new THREE.Mesh(new THREE.BoxGeometry((W - 22) * MM, 0.8 * MM, 1.6 * MM), steel); r.position.set(0, 1.3 * MM, (-24 + i * 6) * MM); cover.add(r); }
      cover.position.set(0, (H - 1) * MM, 0); grp.add(cover);
      if (open) { cover.position.z = -(D - 18) * MM; cover.position.y = (H + 0.1) * MM; standCards(grp, cards, 0, 4, 22, 84, 22, 3.8); }
      var lip = new THREE.Mesh(new THREE.BoxGeometry(10 * MM, 3 * MM, 3 * MM), rub); lip.position.set(0, (H - 1) * MM, ((D - 4) / 2) * MM); cover.add(lip);
    },
    C: function (grp, open, cards) {
      // 2026-11-22 (M3): rubber lightened from 0x1c1e20 and an orange edge on the flap, so it reads in a dark inventory cell
      var W = 100, D = 70, H = 20, rubber = phong({ color: 0x3a3f44, shininess: 14 }), orange = phong({ color: 0xff8a1a, shininess: 20, emissive: 0x2a1200 });
      var body = new THREE.Mesh(slab(shape(rounded(W, D, 10, 2)), H - 4, 0, 2), rubber); grp.add(body);
      var seam = new THREE.Mesh(slab(shape(rounded(W - 3, D - 3, 9, 2), [{ pts: rounded(W - 4.2, D - 4.2, 8.4, 2).reverse() }]), 0.4, (H - 1.5) * MM), phong({ color: 0x3a3d40 })); grp.add(seam);
      var flapG = new THREE.Group(); flapG.position.set(0, H * MM, -D / 2 * MM); grp.add(flapG);
      var flap = new THREE.Mesh(slab(shape(rounded(W - 2, D * 0.7, 9, 2)), 2.4, 0), rubber); flap.position.set(0, 0, (D * 0.35) * MM); flapG.add(flap);
      var tab = new THREE.Mesh(new THREE.BoxGeometry(14 * MM, 1.6 * MM, 12 * MM), orange); tab.position.set(0, 1.4 * MM, (D * 0.7 + 2) * MM); flapG.add(tab);
      var rim = new THREE.Mesh(slab(shape(rounded(W - 2, D * 0.7, 9, 2), [{ pts: rounded(W - 7, D * 0.7 - 5, 6.5, 2).reverse() }]), 0.5, 2.4 * MM), orange); rim.position.set(0, 0, (D * 0.35) * MM); flapG.add(rim);
      if (open) { flapG.rotation.x = -2.3; standCards(grp, cards, 0, 4, 22, 86, 22, 3.9); }
    }
  };
  function buildWallet(look, open, cards) {
    var grp = new THREE.Group(); WALLET[look](grp, !!open, cards);
    grp.scale.setScalar(CONFIG.keycards.walletScale || 1); // 2026-11-23 (Laurent): 2x
    grp.userData = { look: look, open: !!open, tris: tris(grp) }; return grp;
  }

  function allKeys(setId) { // named keys then the spare colours as "NEXT KEY n"
    var S = SETS[setId], out = S.keys.map(function (k) { return { name: k.name, colour: k.colour, hex: k.hex, spare: false }; });
    S.spare.forEach(function (s, i) { out.push({ name: 'Next Key ' + (i + 1), colour: s.colour, hex: s.hex, spare: true }); });
    return out;
  }

  return { SETS: SETS, LOOKS: LOOKS, WALLET_LOOKS: WALLET_LOOKS, WALLET_PICK: WALLET_PICK, DIM: DIM, dimOf: dimOf, famLooks: famLooks, fam: fam, designs: designs, LOOKS_ALL: LOOKS, build: build, buildWallet: buildWallet, drawFace: drawFace,
    drawLogo: drawLogo, codes: codes, allKeys: allKeys };
})();
