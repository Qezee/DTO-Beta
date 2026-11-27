// Anatomy (2026-11-24, Laurent: "a form of cyberpunk anatomy chart like this, in the terminal style"): the CHARACTER tab's figure box.
// A skeleton x-ray in the middle, six callout boxes joined to it by thin lines, each a detail drawing of one body part with one stat.
// Anatomy.svg(items) -> an SVG string (viewBox 300 x 380). items: [{ key, label, value, next, pts }] in any order; key is one of
//   precision (skull), strength (shoulder), health (ribcage), dexterity (hand), endurance (pelvis), speed (knee and foot).
//   value: the readout ("100 HP"); next: the value after one more point, or '' / null; pts: the stat's points, shown top right.
// Colours come from the UI palette (var(--amber), var(--txt)), so the chart follows the player's UI colour. Nothing here is a number: the
// caller passes real values only. Tunables are in CONFIG.ui.anatomy (config.js). No emojis, no invented text.
var Anatomy = (function () {
  'use strict';
  var W = 380, H = 340, BW = 104, BH = 96, SK = 0.93; // SK: the skeleton's scale; it is drawn in a 300 x 380 space and fitted by body()
  // where each callout box sits (x, y of its top-left) and where its leader line ends on the skeleton
  // 'to' is a point on the skeleton in its own drawing space; callout() fits it with fit()
  var SLOT = {
    precision: { x: 272, y: 4,   to: [163, 36],  side: 'r' },
    health:    { x: 272, y: 122, to: [172, 100], side: 'r' },
    endurance: { x: 272, y: 240, to: [176, 180], side: 'r' },
    strength:  { x: 4,   y: 4,   to: [111, 80],  side: 'l' },
    dexterity: { x: 4,   y: 122, to: [97, 206],  side: 'l' },
    speed:     { x: 4,   y: 240, to: [134, 262], side: 'l' }
  };
  function fit(p) { return [(p[0] - 150) * SK + W / 2, (p[1] - 12) * SK]; }

  var LINE = 'fill="none" stroke="var(--amber)" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"';
  var GLOW = 'fill="rgba(var(--uiR),0.10)" stroke="var(--amber)" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"';

  function cfg() { return (typeof CONFIG !== 'undefined' && CONFIG.ui && CONFIG.ui.anatomy) || { scan: true }; }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function mir(d, axis) { // mirror a path made of absolute M/L/C/Q/Z commands (x y pairs) across x = axis (default 150)
    var a2 = 2 * (axis == null ? 150 : axis);
    return d.replace(/(-?\d+(?:\.\d+)?)[ ,](-?\d+(?:\.\d+)?)/g, function (m, x, y) { return (a2 - +x) + ' ' + y; });
  }

  // ---- the full skeleton, centre x = 150, feet at about y = 352 ----
  function skeleton() {
    var g = [];
    // skull, jaw, neck
    g.push('<ellipse cx="150" cy="38" rx="14" ry="17" ' + GLOW + '/>');
    g.push('<path d="M139 48 Q150 66 161 48" ' + LINE + '/>');
    g.push('<circle cx="144" cy="36" r="3.2" ' + LINE + '/><circle cx="156" cy="36" r="3.2" ' + LINE + '/>');
    g.push('<path d="M150 40 L148 45 L152 45 Z" ' + LINE + '/>');
    g.push('<path d="M144 55 L156 55 M145 58 L155 58" ' + LINE + '/>');
    // spine: a stack of small vertebrae from the neck to the pelvis
    for (var y = 62; y < 176; y += 6.5) g.push('<rect x="146.5" y="' + y.toFixed(1) + '" width="7" height="4.4" rx="1.2" ' + GLOW + '/>');
    // collar bones and shoulder joints
    var clav = 'M150 70 Q132 68 118 76';
    g.push('<path d="' + clav + '" ' + LINE + '/><path d="' + mir(clav) + '" ' + LINE + '/>');
    g.push('<circle cx="115" cy="78" r="5" ' + GLOW + '/><circle cx="185" cy="78" r="5" ' + GLOW + '/>');
    // ribcage: sternum and six pairs of ribs
    g.push('<path d="M150 74 L150 122" ' + LINE + ' stroke-width="2"/>');
    for (var i = 0; i < 6; i++) {
      var ry = 80 + i * 8.6, w = 28 - i * 2.2, d = 'M149 ' + ry.toFixed(1) + ' Q' + (150 - w).toFixed(1) + ' ' + (ry - 3).toFixed(1) + ' ' + (150 - w + 1).toFixed(1) + ' ' + (ry + 10).toFixed(1);
      g.push('<path d="' + d + '" ' + LINE + '/><path d="' + mir(d) + '" ' + LINE + '/>');
    }
    // pelvis
    var wing = 'M150 160 C130 154 117 168 121 186 C125 197 141 197 150 188';
    g.push('<path d="' + wing + '" ' + GLOW + '/><path d="' + mir(wing) + '" ' + GLOW + '/>');
    g.push('<path d="M144 176 L150 190 L156 176" ' + LINE + '/>');
    // arms: humerus, elbow, forearm (two bones), hand
    var arm = 'M114 82 L106 134 M106 134 L99 190 M108 136 L103 190';
    g.push('<path d="' + arm + '" ' + LINE + ' stroke-width="1.8"/><path d="' + mir(arm) + '" ' + LINE + ' stroke-width="1.8"/>');
    g.push('<circle cx="106" cy="135" r="3.4" ' + GLOW + '/><circle cx="194" cy="135" r="3.4" ' + GLOW + '/>');
    var hand = 'M95 192 L103 192 L105 206 L93 206 Z M93 206 L91 217 M96 206 L95 219 M99 206 L99 220 M102 206 L103 218 M105 206 L108 214';
    g.push('<path d="' + hand + '" ' + LINE + '/><path d="' + mir(hand) + '" ' + LINE + '/>');
    // legs: hip, femur, knee, tibia and fibula, ankle, foot
    var leg = 'M138 194 L134 258 M134 258 L131 336 M139 258 L136 336 M131 336 L127 350 L146 352 L143 344 L136 336';
    g.push('<path d="' + leg + '" ' + LINE + ' stroke-width="1.8"/><path d="' + mir(leg) + '" ' + LINE + ' stroke-width="1.8"/>');
    g.push('<circle cx="137" cy="192" r="5" ' + GLOW + '/><circle cx="163" cy="192" r="5" ' + GLOW + '/>');
    g.push('<ellipse cx="136" cy="262" rx="7" ry="6" ' + GLOW + '/><ellipse cx="164" cy="262" rx="7" ry="6" ' + GLOW + '/>');
    return g.join('');
  }

  // ---- detail drawings, each in a local 80 x 44 area (origin top-left of the picture) ----
  var DETAIL = {
    precision: function () { // skull with an aiming mark on the eye socket
      return '<ellipse cx="40" cy="20" rx="14" ry="17" ' + GLOW + '/><circle cx="34" cy="19" r="4" ' + LINE + '/><circle cx="46" cy="19" r="4" ' + LINE + '/>' +
        '<path d="M40 24 L38 30 L42 30 Z M32 36 L48 36 M35 33 L35 39 M40 33 L40 39 M45 33 L45 39" ' + LINE + '/>' +
        '<path d="M46 12 L46 8 M46 26 L46 30 M40 19 L36 19 M52 19 L56 19" stroke="var(--txt)" stroke-width="0.8" fill="none"/>';
    },
    strength: function () { // shoulder: collar bone, joint, upper arm bone
      return '<path d="M4 14 Q22 8 34 16" ' + LINE + '/><circle cx="42" cy="20" r="9" ' + GLOW + '/><path d="M36 16 Q42 10 48 16" ' + LINE + '/>' +
        '<path d="M37 28 L35 44 M47 28 L49 44" ' + LINE + ' stroke-width="1.6"/><path d="M52 14 Q62 6 70 12" ' + LINE + '/>';
    },
    health: function () { // ribcage with the heart inside
      var r = '', i;
      for (i = 0; i < 4; i++) { var y = 8 + i * 9, d = 'M40 ' + y + ' Q18 ' + (y - 2) + ' ' + (20 - i) + ' ' + (y + 10); r += '<path d="' + d + '" ' + LINE + '/><path d="' + mir(d, 40) + '" ' + LINE + '/>'; }
      return r + '<path d="M40 4 L40 42" ' + LINE + ' stroke-width="1.8"/><path d="M40 33 C28 25 30 16 36 17 C38 17 40 19 40 21 C40 19 42 17 44 17 C50 16 52 25 40 33 Z" fill="rgba(var(--uiR),0.28)" stroke="var(--txt)" stroke-width="1"/>';
    },
    dexterity: function () { // hand
      return '<path d="M28 24 L52 24 L54 40 L26 40 Z" ' + GLOW + '/>' +
        '<path d="M28 24 L22 6 M33 24 L31 2 M39 24 L40 0 M45 24 L48 2 M52 24 L60 12" ' + LINE + ' stroke-width="1.6"/>' +
        '<path d="M26 40 L50 40" ' + LINE + '/><circle cx="22" cy="6" r="1.4" ' + LINE + '/><circle cx="31" cy="2" r="1.4" ' + LINE + '/><circle cx="40" cy="0.5" r="1.4" ' + LINE + '/><circle cx="48" cy="2" r="1.4" ' + LINE + '/>';
    },
    endurance: function () { // pelvis and base of the spine
      var wing = 'M40 14 C22 8 8 20 12 36 C16 46 32 44 40 36';
      return '<path d="' + wing + '" ' + GLOW + '/><path d="' + mir(wing, 40) + '" ' + GLOW + '/>' +
        '<rect x="36" y="0" width="8" height="5" rx="1.2" ' + GLOW + '/><rect x="36" y="6.5" width="8" height="5" rx="1.2" ' + GLOW + '/><path d="M33 26 L40 38 L47 26" ' + LINE + '/>';
    },
    speed: function () { // knee joint and foot
      return '<path d="M35 0 L34 14 M45 0 L46 14" ' + LINE + ' stroke-width="1.6"/><ellipse cx="34" cy="16" rx="8" ry="5" ' + GLOW + '/><ellipse cx="46" cy="16" rx="8" ry="5" ' + GLOW + '/>' +
        '<circle cx="40" cy="22" r="3.4" ' + LINE + '/><path d="M35 26 L34 36 M45 26 L46 36" ' + LINE + ' stroke-width="1.6"/>' +
        '<path d="M26 38 L24 43 L56 43 L52 38 Z" ' + GLOW + '/>';
    }
  };

  function callout(it) {
    var sl = SLOT[it.key]; if (!sl) return '';
    var to = fit(sl.to), x = sl.x, y = sl.y, ex = sl.side === 'l' ? x + BW : x, ey = y + 40, tx = to[0], ty = to[1], mx = sl.side === 'l' ? ex + 8 : ex - 8;
    var s = '<path d="M' + ex + ' ' + ey + ' L' + mx + ' ' + ey + ' L' + tx + ' ' + ty + '" fill="none" stroke="var(--amber)" stroke-width="0.8" stroke-dasharray="2 2" opacity="0.8"/>';
    s += '<circle cx="' + tx + '" cy="' + ty + '" r="1.8" fill="var(--txt)"/>';
    s += '<rect x="' + x + '" y="' + y + '" width="' + BW + '" height="' + BH + '" fill="rgba(0,0,0,0.5)" stroke="var(--amber)" stroke-width="1"/>';
    s += '<path d="M' + x + ' ' + (y + 12) + ' L' + x + ' ' + y + ' L' + (x + 12) + ' ' + y + '" fill="none" stroke="var(--txt)" stroke-width="2"/>'; // bright corner, like the terminal boxes
    s += '<g transform="translate(' + (x + (BW - 80) / 2) + ' ' + (y + 8) + ')">' + DETAIL[it.key]() + '</g>';
    s += '<text x="' + (x + 5) + '" y="' + (y + 66) + '" class="anLbl">' + esc(it.label) + '</text>';
    if (it.pts != null) s += '<text x="' + (x + BW - 5) + '" y="' + (y + 66) + '" text-anchor="end" class="anPts">' + esc(it.pts) + '</text>';
    s += '<text x="' + (x + 5) + '" y="' + (y + 79) + '" class="anVal">' + esc(it.value) + '</text>';
    if (it.next) s += '<text x="' + (x + 5) + '" y="' + (y + 91) + '" class="anNext">&gt;&gt; ' + esc(it.next) + '</text>';
    return s;
  }

  function svg(items) {
    var c = cfg(), out = '<svg class="anSvg" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMid meet" aria-hidden="true">';
    out += '<g class="anBody" transform="translate(' + W / 2 + ' 0) scale(' + SK + ') translate(-150 -12)">' + skeleton() + '</g>';
    if (c.scan !== false) out += '<rect class="anScan" x="130" y="4" width="120" height="2" fill="var(--txt)" opacity="0.5"/>';
    (items || []).forEach(function (it) { out += callout(it); });
    return out + '</svg>';
  }

  return { svg: svg, SLOT: SLOT };
})();
