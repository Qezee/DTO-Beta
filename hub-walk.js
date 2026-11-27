// Walkable HUB, W1 and W2 (2026-11-22, Laurent; hub-walk-plan.md, R1176 to R1187): the parts of the walkable HUB ship that are
// not plain map (levels/maps/hub-ship.json, its "hub" block): the traders as grey stand-in figures with a name plate in their
// credit colour (R1181), shown only once unlocked (R1180); the always-solid blockers (the Old Man on the stairs R1178, the
// Matron's doorway R1179); and what Interact reaches: a trader, the Raid terminal, the stash locker (R1182).
// game.js drives it (startWalk, walkTick); tunables in CONFIG.hubWalk.
var HubWalk = (function () {
  var W = CONFIG.hubWalk || {}, data = null, figs = {}, blocks = [], live = [], points = [], decor = 0;
  var addons = {}; // 2026-11-22 built HUB add-ons: id -> { group, solid, point }, shown once built (the Jukebox first)

  function plate(text, colour) {
    var P = W.plate, c = document.createElement('canvas'), x = c.getContext('2d');
    c.width = 512; c.height = 96;
    x.fillStyle = 'rgba(8,8,8,0.72)'; x.fillRect(0, 0, 512, 96);
    x.strokeStyle = colour; x.lineWidth = 4; x.strokeRect(4, 4, 504, 88);
    x.fillStyle = colour; x.font = 'bold 46px "Share Tech Mono", Menlo, monospace'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(text.toUpperCase(), 256, 50);
    var tex = new THREE.CanvasTexture(c), sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
    sp.scale.set(P.width, P.width * 96 / 512, 1);
    return sp;
  }

  // A grey stand-in body (R1181: no faces, no outfits until Laurent describes them). pose 'stand' or 'sit'. Origin at the feet / seat base.
  function figure(pose) {
    var F = W.figure, g = new THREE.Group(), m = new THREE.MeshLambertMaterial({ color: F.colour }), dark = new THREE.MeshLambertMaterial({ color: F.dark });
    function box(w, h, d, x, y, z, mat) { var b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat || m); b.position.set(x, y, z); b.castShadow = true; g.add(b); return b; }
    var head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), m); head.castShadow = true;
    if (pose === 'sit') {
      box(0.36, 0.14, 0.46, 0, 0.07, -0.05, dark);              // thighs, forward (-z)
      box(0.14, 0.45, 0.14, -0.1, -0.2, -0.26, dark); box(0.14, 0.45, 0.14, 0.1, -0.2, -0.26, dark); // shins down to the step below
      box(0.4, 0.56, 0.24, 0, 0.42, 0.12);                      // torso
      box(0.1, 0.46, 0.12, -0.26, 0.42, 0.06); box(0.1, 0.46, 0.12, 0.26, 0.42, 0.06); // arms
      head.position.set(0, 0.86, 0.1);
    } else {
      box(0.14, 0.84, 0.16, -0.1, 0.42, 0, dark); box(0.14, 0.84, 0.16, 0.1, 0.42, 0, dark); // legs
      box(0.42, 0.6, 0.24, 0, 1.14, 0);                          // torso
      box(0.1, 0.58, 0.12, -0.27, 1.12, 0); box(0.1, 0.58, 0.12, 0.27, 1.12, 0); // arms
      head.position.set(0, 1.6, 0);
    }
    g.add(head);
    g.userData.top = head.position.y + 0.14;
    return g;
  }

  // 2026-11-22: a trader's own model in place of the grey stand-in (CONFIG.hubWalk.models). The models face +z, the stand-ins -z,
  // so the model is turned half round inside its group; the group keeps the stand-in's origin and userData.top.
  function model(id, pose) {
    if (!(W.models && W.models[id])) return null;
    // 2026-11-26: the other four traders (models/traders.js)
    var make = id === 'oldMan' ? typeof OldManModel !== 'undefined' && OldManModel.make
      : typeof TraderModels !== 'undefined' && TraderModels.has(id) && function (o) { return TraderModels.make(id, o); };
    if (!make) return null;
    var g = new THREE.Group(), m = make({ pose: pose }); m.rotation.y = Math.PI; g.add(m);
    g.userData.top = m.userData.top; g.userData.model = m;
    return g;
  }

  function build(scene, level, ground) {
    data = level.hub || null; figs = {}; blocks = []; points = [];
    if (!data) return;
    space(scene);
    (data.blocks || []).forEach(function (b) { blocks.push({ minX: b.minX, maxX: b.maxX, minZ: b.minZ, maxZ: b.maxZ, top: b.top || 4, mat: 'metal', hubBlock: b.id }); });
    (data.traders || []).forEach(function (t) {
      var tr = HubRules.trader(CONFIG.hub, t.id); if (!tr) return;
      var g = model(t.id, t.pose) || figure(t.pose), y = t.y || 0;
      g.position.set(t.x, y, t.z); g.rotation.y = t.yaw || 0;
      var pl = plate(tr.name, tr.credit); pl.position.set(0, g.userData.top + W.plate.above, 0); g.add(pl);
      scene.add(g);
      var r = W.figure.radius;
      figs[t.id] = { def: t, trader: tr, group: g, solid: { minX: t.x - r, maxX: t.x + r, minZ: t.z - r, maxZ: t.z + r, top: y + 1.8, mat: 'metal', hubTrader: t.id } };
    });
    // 2026-11-24 (Laurent: a vending machine in the HUB): map hub.machines [{ id, x, z, w, d, h, facing, y? }], each a standing machine
    // (ContainerLook, look from CONFIG.hub.machines) that blocks the way and is talked to like a trader (its own shop page, rules/hub.js).
    (data.machines || []).forEach(function (m) {
      var mc = (CONFIG.hub.machines || []).filter(function (c) { return c.id === m.id; })[0]; if (!mc || typeof ContainerLook === 'undefined') return;
      var y = typeof m.y === 'number' ? m.y : ground ? ground(m.x, m.z) : 0, side = m.facing === 'e' || m.facing === 'w', hw = (side ? m.d : m.w) / 2, hd = (side ? m.w : m.d) / 2;
      var look = ContainerLook.build(mc.look || m.id, { x: m.x, z: m.z, w: m.w, d: m.d, h: m.h, facing: m.facing || 's', base: y }); scene.add(look.group);
      blocks.push({ minX: m.x - hw, maxX: m.x + hw, minZ: m.z - hd, maxZ: m.z + hd, top: y + m.h, mat: 'metal', hubBlock: 'machine:' + m.id });
      var fx = { e: 1, w: -1, n: 0, s: 0 }[m.facing || 's'], fz = { e: 0, w: 0, n: -1, s: 1 }[m.facing || 's'];
      points.push({ kind: 'machine', id: m.id, x: m.x + fx * 0.5, z: m.z + fz * 0.5, label: mc.name });
    });
    (data.points || []).forEach(function (p) { points.push({ kind: p.kind, id: p.id, x: p.x, z: p.z, label: p.label }); });
    raidScreen(scene, level, ground);
    decor = 0; (data.decor || []).forEach(function (d) { if (addDecor(scene, d, ground)) decor++; });
    addons = {};
    if (W.jukebox && typeof Jukebox !== 'undefined') { // 2026-11-22: the Jukebox in your quarters, hidden until built
      var K = W.jukebox, jg = Jukebox.model(), hx = (Math.abs(Math.sin(K.yaw)) > 0.5 ? K.d : K.w) / 2, hz = (Math.abs(Math.sin(K.yaw)) > 0.5 ? K.w : K.d) / 2;
      jg.position.set(K.x, ground ? ground(K.x, K.z) : 0, K.z); jg.rotation.y = K.yaw; jg.visible = false; scene.add(jg);
      addons.jukebox = { group: jg, solid: { minX: K.x - hx, maxX: K.x + hx, minZ: K.z - hz, maxZ: K.z + hz, top: K.h, mat: 'metal', hubAddon: 'jukebox' },
        point: { kind: 'jukebox', id: 'jukebox', x: K.x + Math.sin(K.yaw) * 0.3, z: K.z + Math.cos(K.yaw) * 0.3, label: 'Jukebox' } };
    }
  }

  // 2026-11-23 (Laurent: "Make the colour of the Raid screen prop on the HUB match the colour of your UI"): the Raid terminal's wall
  // screen (prop W.raidScreen.prop) gets a face of its own drawn in the player's UI colour (UiLook.colour(): the same setting as the
  // inventory and the watch), laid just in front of the prop's own face and redrawn when the colour changes. Its contents: the RAID
  // TERMINAL label and the space map's places round Bastion (CONFIG.hub.spaceMap), as the RAID tab shows them [CLAUDE layout].
  var screenTex = null;
  function raidScreen(scene, level, ground) {
    var R = W.raidScreen || {}, def = (level.props || []).concat(level.fixtures || []).filter(function (p) { return p.id === (R.prop || 'hubTerminal'); })[0]; // a wall screen is a fixture (map-loader placeFixtures)
    if (!def) { screenTex = null; return; }
    var f = def.facing || 'e', nx = f === 'e' ? 1 : f === 'w' ? -1 : 0, nz = f === 's' ? 1 : f === 'n' ? -1 : 0;
    var along = nx ? def.d : def.w, depth = nx ? def.w : def.d, out = Math.min(depth, 0.08) + 0.006;
    var fw = along - 0.08, fh = def.h - 0.08, base = (def.base || 0) + (def.y || 0) + (def.y == null && ground ? ground(def.x, def.z) : 0);
    var c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * fh / fw);
    screenTex = new THREE.CanvasTexture(c); screenTex.userData = { canvas: c };
    var m = new THREE.Mesh(new THREE.PlaneGeometry(fw, fh), new THREE.MeshBasicMaterial({ map: screenTex }));
    m.position.set(def.x - nx * depth / 2 + nx * out, base + def.h / 2, def.z - nz * depth / 2 + nz * out);
    m.rotation.y = Math.atan2(nx, nz); m.userData.hubRaidScreen = true;
    scene.add(m);
    drawScreen();
  }
  function drawScreen() {
    if (!screenTex) return;
    var P = (typeof UiLook !== 'undefined' && UiLook.colour && UiLook.colour()) || (CONFIG.ui.palettes || {}).player || { main: '#f0b43c', second: '#ff4a4a', third: '#f2f2f2' };
    var c = screenTex.userData.canvas, x = c.getContext('2d'), w = c.width, h = c.height;
    var rgb = [1, 3, 5].map(function (i) { return parseInt(P.main.substr(i, 2), 16); }), a = function (k) { return 'rgba(' + rgb.join(',') + ',' + k + ')'; };
    x.fillStyle = '#050505'; x.fillRect(0, 0, w, h);
    x.fillStyle = 'rgba(' + rgb.map(function (v) { return Math.round(v * 0.08); }).join(',') + ',1)'; x.fillRect(0, 0, w, h);
    x.strokeStyle = a(0.8); x.lineWidth = 4; x.strokeRect(10, 10, w - 20, h - 20);
    x.fillStyle = a(0.9); x.fillRect(10, 10, w - 20, 54);
    x.fillStyle = '#050505'; x.font = 'bold 34px "Share Tech Mono", Menlo, monospace'; x.textBaseline = 'middle'; x.fillText('RAID TERMINAL', 26, 38);
    var SM = (CONFIG.hub && CONFIG.hub.spaceMap) || {}, places = SM.places || [], cx = w * 0.3, cy = 64 + (h - 64) / 2, r = Math.min(w * 0.22, (h - 64) / 2 - 18);
    x.strokeStyle = a(0.45); x.lineWidth = 2;
    [1, 0.66, 0.33].forEach(function (k) { x.beginPath(); x.arc(cx, cy, r * k, 0, Math.PI * 2); x.stroke(); });
    x.beginPath(); x.moveTo(cx - r, cy); x.lineTo(cx + r, cy); x.moveTo(cx, cy - r); x.lineTo(cx, cy + r); x.stroke();
    x.fillStyle = P.third; x.beginPath(); x.arc(cx, cy, 6, 0, Math.PI * 2); x.fill(); // Bastion
    x.font = '22px "Share Tech Mono", Menlo, monospace';
    places.forEach(function (p, i) {
      var on = !!p.file, px = cx + p.x / 100 * r, py = cy + p.z / 100 * r;
      x.fillStyle = on ? a(1) : a(0.35); x.fillRect(px - 4, py - 4, 8, 8);
      var ty = 92 + i * Math.min(34, (h - 110) / Math.max(1, places.length));
      x.fillStyle = on ? a(1) : a(0.35); x.fillText((on ? '> ' : '  ') + p.name.toUpperCase(), w * 0.58, ty);
    });
    x.fillStyle = 'rgba(0,0,0,0.22)'; for (var y = 0; y < h; y += 4) x.fillRect(0, y, w, 2); // scanlines
    screenTex.needsUpdate = true;
  }
  if (typeof UiLook !== 'undefined' && UiLook.onColour) UiLook.onColour(drawScreen);

  // 2026-11-23 (R1386): what the nook's porthole looks out on: stars and the ice planet Bastion, far outside the hull. Never fogged,
  // never lit by the ship's lamps. Seen only through the porthole (the hull walls hide it everywhere else). CONFIG.hubWalk.space.
  function space(scene) {
    var S = W.space; if (!S) return;
    var g = new THREE.Group(), n = S.stars, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), seed = 7;
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    var cs = (S.starColours || [0xffffff]).map(function (c) { return new THREE.Color(c); });
    for (var i = 0; i < n; i++) {
      var u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, rr = Math.sqrt(1 - u * u), b = 0.35 + rnd() * 0.65, c = cs[Math.floor(rnd() * cs.length)];
      pos[i * 3] = rr * Math.cos(a) * S.radius; pos[i * 3 + 1] = u * S.radius; pos[i * 3 + 2] = rr * Math.sin(a) * S.radius;
      col[i * 3] = c.r * b; col[i * 3 + 1] = c.g * b; col[i * 3 + 2] = c.b * b;
    }
    var geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    var stars = new THREE.Points(geo, new THREE.PointsMaterial({ size: S.starSize, sizeAttenuation: true, vertexColors: true, fog: false, depthWrite: false, map: dot(), transparent: true, alphaTest: 0.05 }));
    follow(stars, [0, 0, 0]); g.add(stars);
    var P = S.planet;
    if (P) {
      var sg = new THREE.SphereGeometry(P.r, 48, 32), sun = new THREE.Vector3().fromArray(P.sun).normalize(), nrm = sg.attributes.normal, vc = new Float32Array(nrm.count * 3);
      var lit = new THREE.Color(P.lit), mid = new THREE.Color(P.mid), dark = new THREE.Color(P.dark), band = new THREE.Color(P.bands), tmp = new THREE.Color(), v = new THREE.Vector3();
      for (var k = 0; k < nrm.count; k++) {
        v.fromBufferAttribute(nrm, k);
        var l = v.dot(sun), stripe = 0.5 + 0.5 * Math.sin(v.y * 9 + Math.sin(v.x * 5) * 0.8); // icy bands
        tmp.copy(mid).lerp(band, stripe * 0.8).lerp(lit, Math.max(0, l) * 0.7);
        tmp.lerp(dark, Math.min(1, Math.max(0, 0.15 - l) * 3)); // the night side
        vc[k * 3] = tmp.r; vc[k * 3 + 1] = tmp.g; vc[k * 3 + 2] = tmp.b;
      }
      sg.setAttribute('color', new THREE.BufferAttribute(vc, 3));
      var d = new THREE.Vector3().fromArray(P.dir).normalize().multiplyScalar(P.dist);
      var pm = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })); follow(pm, d.toArray()); g.add(pm);
    }
    g.traverse(function (o) { o.frustumCulled = false; o.userData.hubSpace = true; });
    scene.add(g);
  }
  function dot() { // a soft round star
    var c = document.createElement('canvas'); c.width = c.height = 32; var x = c.getContext('2d'), gr = x.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c);
  }
  // a skybox piece: moved to the camera (plus its offset) just before it is drawn, so it looks infinitely far and stays in the draw distance
  function follow(o, off) {
    o.onBeforeRender = function (r, sc, cam) { o.matrixWorld.makeTranslation(cam.position.x + off[0], cam.position.y + off[1], cam.position.z + off[2]); };
  }

  // W3 (2026-11-22): set dressing made of the game's own item models (the Scrapper's junk, the Old Man's things). Never looted, no
  // floor glow, never a hand-placed-only item (Plasma). y left out = on whatever is under it (ground: floor, step, counter, crate).
  function addDecor(scene, d, ground) {
    var never = (CONFIG.loot && CONFIG.loot.handPlacedOnly) || [];
    if (never.some(function (k) { return d.item.indexOf(k) === 0; }) || typeof ItemLook === 'undefined') return false;
    var it = LootRules.pickItem(CONFIG.loot, d.item, null, Math.random, CONFIG.meds, CONFIG.weapons); if (!it) { console.warn('HUB decor: no item ' + d.item); return false; }
    var g = ItemLook.floor(it); if (!g) return false;
    var glow = g.getObjectByName('glow'); if (glow) glow.parent.remove(glow);
    var y = typeof d.y === 'number' ? d.y : ground ? ground(d.x, d.z) : 0;
    g.position.set(d.x, y + 0.003, d.z); g.rotation.y = d.yaw || 0;
    g.traverse(function (o) { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } });
    scene.add(g);
    return true;
  }

  // Who is in the ship for this save (R1180): unlocked traders only
  function refresh(save) {
    live = [];
    Object.keys(figs).forEach(function (id) {
      var f = figs[id], on = !!save && HubRules.isOpen(save, id);
      f.group.visible = on;
      if (on) live.push(f);
    });
    Object.keys(addons).forEach(function (id) { addons[id].on = !!save && HubRules.hasAddon(save, id); addons[id].group.visible = addons[id].on; });
  }
  function builtAddons() { return Object.keys(addons).filter(function (id) { return addons[id].on; }).map(function (id) { return addons[id]; }); }
  function solids() { return blocks.concat(live.map(function (f) { return f.solid; }), builtAddons().map(function (a) { return a.solid; })); }

  // What Interact would reach: the nearest target in range that you are roughly facing. eye: { x, z }, yaw (0 = -z).
  function pick(x, z, yaw) {
    var fx = -Math.sin(yaw), fz = -Math.cos(yaw), best = null, bestD = 1e9, cosMax = Math.cos(W.facingAngle);
    function test(o) {
      var dx = o.x - x, dz = o.z - z, d = Math.hypot(dx, dz);
      if (d > o.range || d < 1e-3) return;
      if ((dx * fx + dz * fz) / d < cosMax) return;
      if (d < bestD) { bestD = d; best = o; }
    }
    live.forEach(function (f) { test({ kind: 'trader', id: f.def.id, x: f.def.x, z: f.def.z, range: W.talkRange, label: f.trader.name }); });
    points.forEach(function (p) { test({ kind: p.kind, id: p.id, x: p.x, z: p.z, range: W.interactRange, label: p.label }); });
    builtAddons().forEach(function (a) { var p = a.point; test({ kind: p.kind, id: p.id, x: p.x, z: p.z, range: W.interactRange, label: p.label }); });
    return best;
  }
  function promptOf(t, key) {
    if (!t) return '';
    if (t.kind === 'trader') return '[' + key + '] Talk to ' + t.label;
    if (t.kind === 'raid') return '[' + key + '] Raid terminal';
    if (t.kind === 'machine') return '[' + key + '] Use the ' + t.label.toLowerCase();
    if (t.kind === 'stash') return '[' + key + '] Open your stash';
    if (t.kind === 'jukebox') { var js = Jukebox.state(), n = CONFIG.hubWalk.jukebox.tracks.length; return '[' + key + '] Jukebox: ' + (js.track < 0 ? 'play' : (js.track + 1 >= n ? 'stop (' : 'next track (') + js.name + (js.paused ? ' paused)' : ' playing)')); }
    return '[' + key + '] ' + (t.label || t.kind);
  }

  function info() {
    return { on: !!data, traders: Object.keys(figs), live: live.map(function (f) { return f.def.id; }), blocks: blocks.length, decor: decor, points: points.map(function (p) { return p.id; }), addons: builtAddons().map(function (a) { return a.point.id; }) };
  }

  return { build: build, refresh: refresh, solids: solids, pick: pick, promptOf: promptOf, info: info, on: function () { return !!data; } };
})();
