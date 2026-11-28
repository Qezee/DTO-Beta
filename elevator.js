// The elevator (brief v1.67, R616 to R633; floor-links-build-plan.md F4): its call buttons, floor panels and floor signs, the
// car's state, and its doors. Rules: rules/elevator.js. Numbers: CONFIG.floorLinks.elevator. Placement: LEVEL.elevators
// (map-loader.js buildElevators: one car room and door per floor it stops at).
// The game (game.js) gives the hooks: what to do when a ride starts (depart) and ends (arrive: move everything in the car),
// and which group each floor's meshes go in. Looks are placeholders (CLAUDE): a dark steel plate with round lit buttons,
// an amber floor number over each door.
var Elevator = (function () {
  var list = [], hooks = {}, blinkT = 0;
  var COL = { dark: 0x0a0a0a, locked: 0xc0281c, ready: 0xd08a1a, go: 0x3ccf5a, here: 0x8fd0a0 };
  function C() { return CONFIG.floorLinks.elevator; }
  function powered(f) { return typeof Power === 'undefined' || Power.on(f); }

  // ---- Looks ----
  var plateMat = null, rimMat = null;
  function mats() {
    if (plateMat) return;
    plateMat = new THREE.MeshLambertMaterial({ color: 0x2c3134 }); rimMat = new THREE.MeshLambertMaterial({ color: 0x15181a });
  }
  function place(g, at) { g.position.set(at.x, at.y, at.z); g.rotation.y = Math.atan2(at.nx, at.nz); return g; } // local +z faces out of the wall
  function lamp(g, x, y) {
    var m = new THREE.MeshBasicMaterial({ color: COL.dark }), b = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.03, 12), m);
    b.rotation.x = Math.PI / 2; b.position.set(x, y, 0.04); g.add(b);
    var ring = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.02, 12), rimMat); ring.rotation.x = Math.PI / 2; ring.position.set(x, y, 0.03); g.add(ring);
    return m;
  }
  function callButton(at) {
    mats();
    var g = place(new THREE.Group(), at), plate = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.26, 0.03), plateMat); plate.position.z = 0.015; g.add(plate);
    return { group: g, light: lamp(g, 0, 0.02), last: -1 };
  }
  // One button per stop, lowest at the bottom. btnY: button i's height on the panel (m, from the panel's middle)
  // 2026-11-28: buttons 0.16 m apart (were 0.1) so each one is easy to aim at [CLAUDE]
  var BTN_GAP = 0.16;
  function panelH(n) { return 0.06 + BTN_GAP * n; }
  function btnY(n, i) { return -panelH(n) / 2 + 0.03 + BTN_GAP * (i + 0.5); }
  function floorPanel(at, stops) {
    mats();
    var g = place(new THREE.Group(), at), h = panelH(stops.length), plate = new THREE.Mesh(new THREE.BoxGeometry(0.18, h, 0.03), plateMat);
    plate.position.z = 0.015; g.add(plate);
    var lights = {};
    stops.forEach(function (f, i) { lights[f] = { mat: lamp(g, 0, btnY(stops.length, i)), last: -1 }; });
    return { group: g, lights: lights };
  }
  // The floor sign over each door: one canvas per elevator (the floor the car is at, an arrow while it rides)
  function signCanvas() { var cv = document.createElement('canvas'); cv.width = 128; cv.height = 64; return { cv: cv, tex: new THREE.CanvasTexture(cv), text: '' }; }
  function signMesh(sc, at) {
    var m = new THREE.MeshBasicMaterial({ map: sc.tex, color: 0xffffff }), g = place(new THREE.Group(), at);
    var back = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.26, 0.03), rimMat); back.position.z = 0.015; g.add(back);
    var face = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.22), m); face.position.z = 0.032; g.add(face);
    return { group: g, mat: m, last: -1 };
  }
  function drawSign(sc, txt) {
    if (txt === sc.text) return;
    sc.text = txt;
    var c = sc.cv.getContext('2d'); c.fillStyle = '#080808'; c.fillRect(0, 0, 128, 64);
    c.fillStyle = '#e09a2a'; c.font = 'bold 44px monospace'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, 64, 35);
    sc.tex.needsUpdate = true;
  }

  // ---- Build and reset ----
  // h: { group(floor) -> THREE.Object3D, depart(el, fromStop, toStop), arrive(el, fromStop, toStop), button(el, stop, kind, result) }
  function init(scene, level, h) {
    hooks = h || {}; list = [];
    (level.elevators || []).forEach(function (E) {
      var floors = E.stops.map(function (S) { return S.floor; });
      var el = { def: E, st: ElevatorRules.create(floors, E.start), stops: {}, sign: signCanvas(), aiAt: null, aiCallT: 0 };
      E.stops.forEach(function (S) {
        var parent = (hooks.group && hooks.group(S.floor)) || scene;
        var call = callButton(S.fit.call), panel = floorPanel(S.fit.panel, floors), sign = signMesh(el.sign, S.fit.sign);
        parent.add(call.group); parent.add(panel.group); parent.add(sign.group);
        el.stops[S.floor] = { S: S, call: call, panel: panel, sign: sign };
      });
      list.push(el);
    });
    reset();
  }
  // A new run: every car at its start floor (the airlock floor when it stops there, else its lowest), doors shut, locked (R109)
  function reset() {
    list.forEach(function (el) {
      el.st = ElevatorRules.create(el.st.stops, el.def.start); el.aiAt = null; el.aiCallT = 0;
      el.def.stops.forEach(function (S) { var d = door(S); if (d) { d.state.force = false; } });
    });
  }

  function door(S) { return typeof Doors !== 'undefined' ? Doors.byId(S.door) : null; }
  function stopAt(el, f) { return el.stops[f] ? el.stops[f].S : null; }
  function doorState(el) { return function (f) { var d = door(stopAt(el, f)); return d ? d.state.state : 'closed'; }; }
  function close(S) {
    var d = door(S); if (!d) return;
    if (d.state.state === 'open') d.state.wantClose = true;
  }
  function open(S, force) {
    var d = door(S); if (!d) return;
    d.state.force = !!force;
    if (d.state.state === 'closed' && hooks.ding && powered(S.floor)) hooks.ding(S); // 2026-11-18 (Laurent): the ding, just before the doors open (not with the power out)
    if (d.state.state === 'closed' || d.state.state === 'closing') { d.state.state = 'opening'; d.state.wantClose = false; }
  }

  // ---- Each frame ----
  function update(dt) {
    blinkT += dt;
    list.forEach(function (el) {
      el.aiCallT = Math.max(0, el.aiCallT - dt);
      var ev = ElevatorRules.step(el.st, dt, doorState(el), powered, C());
      ev.forEach(function (e) {
        if (e.e === 'close') close(stopAt(el, e.floor));
        else if (e.e === 'open') open(stopAt(el, e.floor), e.force);
        else if (e.e === 'opened') { var d = door(stopAt(el, e.floor)); if (d) d.state.force = false; }
        else if (e.e === 'depart' && hooks.depart) hooks.depart(el, stopAt(el, e.from), stopAt(el, e.to));
        else if (e.e === 'arrive' && hooks.arrive) hooks.arrive(el, stopAt(el, e.from), stopAt(el, e.to));
      });
      paint(el);
    });
  }
  // Button and sign colours: dark without power, red while locked, amber ready, green while the car comes or goes there
  function paint(el) {
    var st = el.st, moving = st.phase === 'closing' || st.phase === 'riding', blink = Math.floor(blinkT * 3) % 2 === 0;
    drawSign(el.sign, st.phase === 'riding' ? (st.to > st.from ? '▲' : '▼') + st.to : String(st.at));
    Object.keys(el.stops).forEach(function (k) {
      var f = +k, s = el.stops[k], live = powered(f), col;
      if (!live) col = COL.dark;
      else if (!st.unlocked) col = COL.locked;
      else if (moving && st.to === f) col = blink ? COL.go : COL.dark;
      else if (st.at === f && !moving) col = COL.here;
      else col = COL.ready;
      if (s.call.last !== col) { s.call.light.color.setHex(col); s.call.last = col; }
      var sc = live ? 0xffffff : 0x000000; if (s.sign.last !== sc) { s.sign.mat.color.setHex(sc); s.sign.last = sc; }
      // The panel inside the car at this floor: the button of the floor it is going to blinks, the others amber
      Object.keys(s.panel.lights).forEach(function (j) {
        var L = s.panel.lights[j], c = !live ? COL.dark : !st.unlocked ? COL.locked : moving && st.to === +j ? (blink ? COL.go : COL.dark) : +j === st.at ? COL.here : COL.ready;
        if (L.last !== c) { L.mat.color.setHex(c); L.last = c; }
      });
    });
  }

  // ---- The player ----
  // The button in front of the player within reach: { el, stop (S), kind: 'call' | 'panel', dist } or null. The panel can
  // only be used from inside the car, the call button only from outside it.
  // 2026-11-28 (Laurent: Floor 1 hard to press from Floor 2, Floor 2 from Floors 1 and 3): on the panel you aim at one floor's
  // button (pitch, eyeY: the look ray's height where it meets the panel picks the nearest button); target.to is that floor.
  // Without pitch (old callers) the panel keeps the old next-stop press.
  function target(px, pz, yaw, pitch, eyeY) {
    var fx = -Math.sin(yaw), fz = -Math.cos(yaw), best = null, R = CONFIG.player.interactRange;
    list.forEach(function (el) {
      el.def.stops.forEach(function (S) {
        var inCar = ElevatorRules.inRect(S.rect, px, pz);
        [['call', S.fit.call], ['panel', S.fit.panel]].forEach(function (c) {
          if ((c[0] === 'panel') !== inCar) return;
          var dx = c[1].x - px, dz = c[1].z - pz, dist = Math.sqrt(dx * dx + dz * dz);
          if (dist > R) return;
          var dot = dist > 1e-3 ? (dx * fx + dz * fz) / dist : 1;
          if (dot < 0.55 && dist > 0.9) return;
          if (!best || dist < best.dist) best = { el: el, stop: S, kind: c[0], dist: dist, at: c[1] };
        });
      });
    });
    if (best && best.kind === 'panel' && pitch != null && eyeY != null) best.to = aimedFloor(best, px, pz, yaw, pitch, eyeY);
    if (best) delete best.at;
    return best;
  }
  // The floor whose panel button the look ray passes nearest (the ray meets the panel's wall plane; looking along the wall:
  // the height at the panel's distance)
  function aimedFloor(t, px, pz, yaw, pitch, eyeY) {
    var at = t.at, cp = Math.cos(pitch), dx = -Math.sin(yaw) * cp, dz = -Math.cos(yaw) * cp, dy = Math.sin(pitch);
    var toN = (at.x - px) * at.nx + (at.z - pz) * at.nz, dN = dx * at.nx + dz * at.nz, s;
    if (dN < -0.05 && toN < 0) s = toN / dN; // facing the wall the panel is on
    else s = t.dist / Math.max(0.05, cp);
    var y = eyeY + dy * s - at.y, floors = t.el.st.stops, n = floors.length, pick = floors[0], bestD = Infinity;
    floors.forEach(function (f, i) { var d = Math.abs(btnY(n, i) - y); if (d < bestD) { bestD = d; pick = f; } });
    return pick;
  }
  // Where pressing that button sends the car: the button's own floor (call), else the next stop from here (panel; with two
  // stops, the other floor)
  function destOf(t) { return t.kind === 'call' ? t.stop.floor : t.to != null ? t.to : ElevatorRules.nextStop(t.el.st, t.stop.floor); }
  // Press it. Returns ElevatorRules.request's answer ('open', 'coming', 'queued', 'dead', 'locked', 'bad').
  // A press from the car's panel while it already stands there with its doors open sends it to the next stop.
  function press(t) {
    var st = t.el.st;
    // The panel of a car room the car is not at (shut doors: only a teleport gets you there) does nothing
    var r = t.kind === 'panel' && (st.at !== t.stop.floor || st.phase === 'riding' || st.phase === 'closing') ? 'bad' : ElevatorRules.request(st, destOf(t), powered, t.stop.floor);
    if (r === 'open') open(t.stop);
    if (hooks.button) hooks.button(t.el, t.stop, t.kind, r);
    return r;
  }
  // What the prompt says about that button: { text, can } (can: a press does something)
  function describe(t) {
    var st = t.el.st, f = t.stop.floor, to = destOf(t), live = powered(st.at);
    if (!powered(f)) return { text: 'Elevator: no power', can: false };
    if (!st.unlocked) return { text: 'locked', can: false };
    if (t.kind === 'call') {
      if ((st.phase === 'closing' || st.phase === 'riding') && st.to === f) return { text: 'Elevator coming...', can: false };
      if (st.at === f && st.phase !== 'closing' && st.phase !== 'riding') {
        var dd = door(t.stop); return dd && dd.state.state === 'closed' ? { text: 'Open the elevator', can: true } : { text: 'Elevator', can: false };
      }
      if (!live) return { text: 'Elevator: no power on Floor ' + st.at, can: false };
      return { text: 'Call the elevator', can: true };
    }
    if (st.phase === 'closing' || st.phase === 'riding') return { text: 'Going to Floor ' + st.to + '...', can: false };
    if (st.at !== f) return { text: 'Elevator', can: false };
    if (to === f) { var dh = door(t.stop); return dh && dh.state.state === 'closed' ? { text: 'Floor ' + f + ': open the doors', can: true } : { text: 'Floor ' + f + ' (here)', can: false }; }
    return { text: 'Go to Floor ' + to, can: true };
  }
  function unlock(el) { (el ? [el] : list).forEach(function (e) { e.st.unlocked = true; }); }

  // ---- Enemies (R620) ----
  function byDoor(doorId) {
    for (var i = 0; i < list.length; i++) for (var k in list[i].stops) if (list[i].stops[k].S.door === doorId) return { el: list[i], S: list[i].stops[k].S };
    return null;
  }
  function bySpace(spaceId) {
    for (var i = 0; i < list.length; i++) for (var k in list[i].stops) if (list[i].stops[k].S.space === spaceId) return { el: list[i], S: list[i].stops[k].S };
    return null;
  }
  // Can an enemy use this elevator door to get on? (unlocked for the run, and powered on the door's floor)
  function usable(doorId) { var b = byDoor(doorId); return !!b && b.el.st.unlocked && powered(b.S.floor); }
  // An enemy at the closed door calls the car (at most twice a second; calling again changes nothing)
  function aiCall(doorId) {
    var b = byDoor(doorId); if (!b || b.el.aiCallT > 0) return null;
    b.el.aiCallT = 0.5;
    var k0 = stKey(b.el.st), d0 = door(b.S), shut = !!d0 && d0.state.state !== 'open' && d0.state.state !== 'opening';
    var r = ElevatorRules.request(b.el.st, b.S.floor, powered);
    if (r === 'open') open(b.S);
    if (stKey(b.el.st) !== k0 || (r === 'open' && shut)) aiClack(b, 'call', r); // F5: you hear it press the button (once, not every retry)
    return r;
  }
  // An enemy in the car (space carSpace) wants to go to the car on floor of space toSpace: once the car stands there with its
  // doors open, it waits pressDelay s (so others can get in), then presses
  function aiPress(carSpace, toSpace) {
    var b = bySpace(carSpace), to = bySpace(toSpace); if (!b || !to || b.el !== to.el) return null;
    var st = b.el.st;
    if (st.phase !== 'idle' || st.at !== b.S.floor) { b.el.aiAt = null; return 'wait'; }
    if (b.el.aiAt == null) b.el.aiAt = blinkT; // the elevator's own clock (update): the first enemy ready in the car starts it
    if (blinkT - b.el.aiAt < C().pressDelay) return 'wait';
    b.el.aiAt = null;
    var k0 = stKey(st), r = ElevatorRules.request(st, to.S.floor, powered, b.S.floor);
    if (stKey(st) !== k0) aiClack(b, 'panel', r);
    return r;
  }
  // F5: an enemy's press that changed something plays the button's relay clack (game.js elevButton), like yours
  function stKey(st) { return st.phase + '|' + st.at + '|' + st.to + '|' + st.want; }
  function aiClack(b, kind, r) { if (hooks.button && r !== 'dead' && r !== 'bad' && r !== 'locked') hooks.button(b.el, b.S, kind, r); }
  // Where an enemy should stand in the car (space carSpace), clear of the doorway: one of three spots across the car at
  // 60% of its depth from the door, picked by k (its id). null when carSpace is not a car.
  // into (optional): m in from the door line instead (an Astropod: just clear of the doorway, in the middle)
  function spot(carSpace, k, into) {
    var b = bySpace(carSpace); if (!b) return null;
    var S = b.S, r = S.rect, d = S.doorAt, deep = d.axis === 'z' ? r.z1 - r.z0 : r.x1 - r.x0, wide = d.axis === 'z' ? r.x1 - r.x0 : r.z1 - r.z0;
    var lat = into == null ? ((k % 3) - 1) * Math.min(0.65, wide / 2 - 0.45) : 0;
    into = into == null ? deep * 0.6 : into;
    return d.axis === 'z' ? { x: d.x + lat, z: d.z - d.nz * into } : { x: d.x - d.nx * into, z: d.z + lat };
  }
  // How far (m) a point is inside the car from its door line (negative: outside), and how deep the car is inside its walls
  function inDepth(carSpace, x, z) { var b = bySpace(carSpace); if (!b) return -1; var d = b.S.doorAt; return -((x - d.x) * d.nx + (z - d.z) * d.nz); }
  function depth(doorId) { var b = byDoor(doorId); if (!b) return 0; var r = b.S.rect; return (b.S.doorAt.axis === 'z' ? r.z1 - r.z0 : r.x1 - r.x0) - CONFIG.level.wallThickness; }
  // Is the car on its way to this door's floor (called, closing, riding there, or opening there)?
  function coming(doorId) {
    var b = byDoor(doorId); if (!b) return false;
    var st = b.el.st, f = b.S.floor;
    return ((st.phase === 'closing' || st.phase === 'riding') && st.to === f) || (st.phase === 'opening' && st.at === f) || st.want === f;
  }
  // Is the car at this stop now, idle or with its doors open (so walking in makes sense)?
  function carHere(carSpace) { var b = bySpace(carSpace); return !!b && b.el.st.at === b.S.floor && b.el.st.phase !== 'riding' && b.el.st.phase !== 'closing'; }

  function state() {
    return list.map(function (el) {
      var st = el.st;
      return { id: el.def.id, at: st.at, phase: st.phase, to: st.to, t: +st.t.toFixed(2), want: st.want, unlocked: st.unlocked, rides: st.rides,
        doors: el.def.stops.map(function (S) { var d = door(S); return { floor: S.floor, door: S.door, state: d ? d.state.state : null, powered: powered(S.floor) }; }) };
    });
  }

  return { init: init, reset: reset, update: update, target: target, press: press, describe: describe, unlock: unlock, destOf: destOf,
    usable: usable, aiCall: aiCall, aiPress: aiPress, carHere: carHere, spot: spot, coming: coming, inDepth: inDepth, depth: depth, byDoor: byDoor, bySpace: bySpace, state: state,
    all: function () { return list; } };
})();
