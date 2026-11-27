// Visor (2026-11-21, Laurent, helmets-build-plan.md step 8b): the edge of a face-covering helmet or the Welder Mask, seen from inside,
// drawn on a canvas over the 3D view and under the HUD (z-index 4; #hud is 5). Looks per piece in CONFIG.helmets.visor [CLAUDE].
//   Visor.set(id)  -> show the visor of helmet id ('raiderHelmet', 'rogueHelmet', 'evaHelmet', 'weldingMask'), null hides it
//   Visor.current() -> the id shown, or null
// kind 'rim':    a dark rounded frame round the screen edge (inset = frame width, share of the short side; round = corner radius),
//                a soft inner edge, a faint tint over the view, an optional glare streak (the EVA's glass)
// kind 'tint':   only the tint over the view, no frame (the Rogue Helmet, 2026-11-24, Laurent R1419)
// kind 'window': the Welder Mask: everything dark except a wide slot (w x h of the screen, centre at y), a steel frame with rivets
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
  function draw() {
    var V = C(), v = V[id];
    if (!v || V.on === false || hidden) { cv.style.display = 'none'; return; }
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    var g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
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
    cv.style.display = 'block';
  }
  function set(next) {
    ensure();
    id = next || null;
    if (!id) { cv.style.display = 'none'; return; }
    draw();
  }
  function hide(on) { hidden = !!on; if (cv) { if (hidden) cv.style.display = 'none'; else if (id) draw(); } }
  return { set: set, hide: hide, current: function () { return id; }, redraw: function () { if (cv && id) draw(); } };
})();
