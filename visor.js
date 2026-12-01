// Visor (2026-11-21, Laurent, helmets-build-plan.md step 8b): the edge of a face-covering helmet or the Welder Mask, seen from inside,
// drawn on a canvas over the 3D view and under the HUD (z-index 4; #hud is 5). Looks per piece in CONFIG.helmets.visor [CLAUDE].
//   Visor.set(id)  -> show the visor of helmet id ('raiderHelmet', 'rogueHelmet', 'evaHelmet', 'weldingMask'), null hides it
//   Visor.current() -> the id shown, or null
// kind 'rim':    a dark rounded frame round the screen edge (inset = frame width, share of the short side; round = corner radius),
//                a soft inner edge, a faint tint over the view, an optional glare streak (the EVA's glass)
// kind 'tint':   only the tint over the view, no frame (the Rogue Helmet, 2026-11-24, Laurent R1419)
// kind 'window': the Welder Mask: everything dark except a wide slot (w x h of the screen, centre at y), a steel frame with rivets
// kind 'lenses': the Poacher's Mask (2026-11-30): everything dark except two eyepieces (round, oval or teardrop), rims, fog, scratches
// A piece may hold labelled looks: { pick, looks: { A: {...} } }; ?visor=C tries look C. Visor.paint(g, W, H, look) draws one anywhere.
var Visor = (function () {
  var cv = null, id = null, W = 0, H = 0, hidden = false; // hidden: the inventory is open
  function C() { return CONFIG.helmets.visor; }
  function ensure() {
    if (cv) return cv;
    cv = document.createElement('canvas'); cv.id = 'visor';
    cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:4;display:none';
    document.body.appendChild(cv);
    window.addEventListener('resize', function () { if (id) draw(); });
    return cv;
  }
  function rr(g, x, y, w, h, r) { g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  // 2026-11-30: a piece may carry labelled looks to choose from ({ pick: 'A', looks: { A: {...}, ... } }); ?visor=C in the URL
  // tries another look in a raid
  function look(v) {
    if (!v || !v.looks) return v;
    var q = typeof location !== 'undefined' && /[?&]visor=([A-Za-z0-9]+)/.exec(location.search), k = q && v.looks[q[1]] ? q[1] : v.pick;
    return v.looks[k] || v.looks[Object.keys(v.looks)[0]];
  }
  // ---- the gas mask's eyepieces (kind 'lenses'). Sizes are shares of the screen's short side unless named otherwise:
  // shape 'circle' | 'oval' | 'tear' (an oval pulled to a point toward the nose); rx, ry (r for both): radii; gap: centre to centre,
  // share of the SHORT SIDE (2026-11-30: aspect-proof; the lenses overlap at the screen centre so the crosshair
  // stays clear); y: centre height, share of the height; tilt: radians, the outer edge up; pull: how far a tear's nose corner
  // reaches; rimW / frame: the rubber rim round each lens; ring / ringW: a thin metal ring inside the rim; soft: inner shadow depth;
  // glare: a glint's alpha; fog: alpha of a breath fog over the bottom of each lens (fogH: its height, share of the lens); fogColour;
  // scratches: fine marks on the glass (count per lens, scratchAlpha); grime: dark specks round the lens edge (count);
  // nose: alpha of the mask's nose piece, a soft dark shape rising into the bottom of the view between the lenses ----
  function lensPts(cx, cy, side, s, v) {
    var rx = s * (v.rx || v.r), ry = s * (v.ry || v.r), tl = (v.tilt || 0) * side, pts = [], n = 64;
    var dx = -side * 0.7071, dy = 0.7071; // toward the nose: inward and down
    for (var i = 0; i < n; i++) {
      var t = i / n * Math.PI * 2, x = Math.cos(t) * rx, y = Math.sin(t) * ry;
      if (v.shape === 'tear') { var l = Math.hypot(x / rx, y / ry), d = Math.max(0, (x / rx * dx + y / ry * dy) / (l || 1)); var w = Math.pow(d, 4) * (v.pull || 0.3) * s; x += dx * w; y += dy * w; }
      var c = Math.cos(tl), sn = Math.sin(tl); pts.push([cx + x * c - y * sn, cy + x * sn + y * c]);
    }
    return pts;
  }
  function poly(g, pts) { g.moveTo(pts[0][0], pts[0][1]); for (var i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); g.closePath(); }
  function rnd(seed) { var x = seed; return function () { x = (x * 16807) % 2147483647; return (x - 1) / 2147483646; }; }
  function lensesPaint(g, W, H, s, v) {
    var cy = H * v.y, ry = s * (v.ry || v.r), sides = [-1, 1], P = sides.map(function (sd) { return lensPts(W / 2 + sd * s * v.gap / 2, cy, sd, s, v); });
    g.fillStyle = v.colour; g.fillRect(0, 0, W, H);
    g.globalAlpha = 1; g.globalCompositeOperation = 'destination-out'; // cut each lens out (they may overlap on a narrow window)
    P.forEach(function (pts) { g.beginPath(); poly(g, pts); g.fill(); });
    g.globalCompositeOperation = 'source-over';
    if (v.tint) { g.save(); g.beginPath(); poly(g, P[0]); poly(g, P[1]); g.clip('nonzero'); g.fillStyle = v.tint; g.fillRect(0, 0, W, H); g.restore(); } // once over both, not twice in the overlap
    P.forEach(function (pts, k) {
      var sd = sides[k], cx = W / 2 + sd * s * v.gap / 2, r = rnd(7 + k * 31), other = P[1 - k];
      function outsideOther() { g.beginPath(); g.rect(0, 0, W, H); poly(g, other); g.clip('evenodd'); } // nothing of this lens's edge drawn inside the other lens
      g.save(); g.beginPath(); poly(g, pts); g.clip();
      if (v.fog) { var fh = ry * 2 * (v.fogH || 0.4), fg = g.createLinearGradient(0, cy + ry, 0, cy + ry - fh); fg.addColorStop(0, 'rgba(' + (v.fogColour || '200,205,200') + ',' + v.fog + ')'); fg.addColorStop(1, 'rgba(' + (v.fogColour || '200,205,200') + ',0)'); g.fillStyle = fg; g.fillRect(0, cy + ry - fh - s * 0.05, W, fh + s * 0.1); }
      if (v.scratches) { g.strokeStyle = 'rgba(255,255,255,' + (v.scratchAlpha || 0.08) + ')'; g.lineWidth = 1; for (var i = 0; i < v.scratches; i++) { var x0 = cx + (r() - 0.5) * ry * 1.8, y0 = cy + (r() - 0.5) * ry * 1.8, a = r() * Math.PI, L = s * (0.02 + r() * 0.08); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + Math.cos(a) * L, y0 + Math.sin(a) * L); g.stroke(); } }
      g.save(); outsideOther();
      if (v.soft) { // inner shadow: the rim stroked wide and blurred, inside the clip
        g.shadowColor = v.colour; g.shadowBlur = s * v.soft; g.strokeStyle = v.colour; g.lineWidth = s * v.soft * 0.8; g.beginPath(); poly(g, pts); g.stroke(); g.shadowBlur = 0;
      }
      if (v.grime) { g.fillStyle = 'rgba(10,9,6,0.55)'; for (var j = 0; j < v.grime; j++) { var p = pts[Math.floor(r() * pts.length)], f = 0.75 + r() * 0.25; g.beginPath(); g.arc(cx + (p[0] - cx) * f, cy + (p[1] - cy) * f, s * (0.002 + r() * 0.006), 0, Math.PI * 2); g.fill(); } }
      g.restore(); g.restore();
      g.save(); outsideOther();
      if (v.ring) { g.strokeStyle = v.ring; g.lineWidth = s * (v.ringW || 0.006); g.beginPath(); poly(g, pts); g.stroke(); }
      g.strokeStyle = v.frame || '#151515'; g.lineWidth = s * (v.rimW || 0.02); g.beginPath(); poly(g, pts.map(function (q) { var e = 1 + (v.rimW || 0.02) * s * 0.5 / Math.max(1, Math.hypot(q[0] - cx, q[1] - cy)); return [cx + (q[0] - cx) * e, cy + (q[1] - cy) * e]; })); g.stroke();
      if (v.glare) { var rx = s * (v.rx || v.r); g.strokeStyle = 'rgba(255,255,255,' + v.glare + ')'; g.lineWidth = s * 0.012; g.beginPath(); g.ellipse(cx, cy, rx * 0.8, ry * 0.8, (v.tilt || 0) * sd, Math.PI * 1.1, Math.PI * 1.4); g.stroke(); }
      g.restore();
    });
    if (v.nose) { // the nose piece: a soft dark hump at the bottom centre
      var nw = s * 0.22, nb = H, nt = cy + ry * 0.55, ng = g.createLinearGradient(0, nt, 0, nb);
      ng.addColorStop(0, 'rgba(5,5,5,0)'); ng.addColorStop(0.35, 'rgba(5,5,5,' + v.nose + ')'); ng.addColorStop(1, 'rgba(5,5,5,' + v.nose + ')');
      g.fillStyle = ng; g.beginPath(); g.moveTo(W / 2 - nw, nb); g.quadraticCurveTo(W / 2 - nw * 0.35, nt, W / 2, nt); g.quadraticCurveTo(W / 2 + nw * 0.35, nt, W / 2 + nw, nb); g.closePath(); g.fill();
    }
  }

  function draw() {
    var V = C(), v = look(V[id]);
    if (!v || V.on === false || hidden) { cv.style.display = 'none'; return; }
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    var g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    paint(g, W, H, v);
    cv.style.display = 'block';
  }
  // Draws look v over a W x H area of context g (the options page draws into its own canvases with it)
  function paint(g, W, H, v) {
    var s = Math.min(W, H);
    if (v.tint) { g.fillStyle = v.tint; g.fillRect(0, 0, W, H); }
    g.globalAlpha = v.alpha === undefined ? 1 : v.alpha;
    if (v.kind === 'window') {
      var ww = W * v.w, wh = H * v.h, wx = (W - ww) / 2, wy = H * v.y - wh / 2, soft = s * (v.soft || 0);
      g.fillStyle = v.colour; g.beginPath(); g.rect(0, 0, W, H); rr(g, wx, wy, ww, wh, s * 0.01); g.fill('evenodd');
      if (soft > 0) { // a soft shadow just inside the slot
        g.save(); g.beginPath(); rr(g, wx, wy, ww, wh, s * 0.01); g.clip();
        g.shadowColor = v.colour; g.shadowBlur = soft * 2; g.strokeStyle = v.colour; g.lineWidth = soft; g.beginPath(); rr(g, wx - soft / 2, wy - soft / 2, ww + soft, wh + soft, s * 0.01); g.stroke(); g.restore();
      }
      g.globalAlpha = 1;
      var fw = s * 0.022; g.strokeStyle = v.frame || '#444'; g.lineWidth = fw; g.beginPath(); rr(g, wx - fw / 2, wy - fw / 2, ww + fw, wh + fw, s * 0.012); g.stroke();
      g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = 1.5; g.beginPath(); rr(g, wx - 1, wy - 1, ww + 2, wh + 2, s * 0.01); g.stroke();
      var n = v.rivets || 0; g.fillStyle = v.rivetColour || '#6a6e72';
      for (var i = 0; i < n; i++) { var rx = wx + ww * (i + 0.5) / n; [wy - fw * 1.6, wy + wh + fw * 1.6].forEach(function (ry) { g.beginPath(); g.arc(rx, ry, fw * 0.32, 0, Math.PI * 2); g.fill(); }); }
    } else if (v.kind === 'lenses') { // 2026-11-30: the Poacher's Mask (a gas mask): dark all round two eyepieces
      lensesPaint(g, W, H, s, v);
    } else if (v.kind === 'tint') { /* the tint above is all */
    } else { // rim
      var ins = s * v.inset, rad = s * v.round, soft2 = s * (v.soft || 0);
      g.fillStyle = v.colour; g.beginPath(); g.rect(0, 0, W, H); rr(g, ins, ins, W - ins * 2, H - ins * 2, rad); g.fill('evenodd');
      if (soft2 > 0) { // the frame's inner edge fades into the view
        var steps = 6; for (var k = 1; k <= steps; k++) { var e = soft2 * k / steps; g.globalAlpha = (v.alpha || 1) * 0.5 * (1 - k / (steps + 1)); g.beginPath(); g.rect(0, 0, W, H); rr(g, ins + e, ins + e, W - (ins + e) * 2, H - (ins + e) * 2, Math.max(2, rad - e)); g.fill('evenodd'); }
      }
      g.globalAlpha = 1;
      if (v.glare) { // a faint streak on the glass, top left
        var gr = g.createLinearGradient(W * 0.1, H * 0.05, W * 0.35, H * 0.4);
        gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,' + v.glare + ')'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.beginPath(); g.moveTo(W * 0.12, H * 0.08); g.lineTo(W * 0.2, H * 0.08); g.lineTo(W * 0.34, H * 0.42); g.lineTo(W * 0.28, H * 0.42); g.closePath(); g.fill();
      }
    }
    g.globalAlpha = 1;
  }
  function set(next) {
    ensure();
    id = next || null;
    if (!id) { cv.style.display = 'none'; return; }
    draw();
  }
  function hide(on) { hidden = !!on; if (cv) { if (hidden) cv.style.display = 'none'; else if (id) draw(); } }
  return { set: set, hide: hide, current: function () { return id; }, redraw: function () { if (cv && id) draw(); }, paint: paint, look: look };
})();
