// Fuseboxes (brief v0.57, Laurent 2026-11-12, R241 to R248): the model, the tap and the floor's power state.
// Rules: rules/power.js. Numbers: CONFIG.power. Placement: LEVEL.fuseboxes. What goes dark is done by the
// modules that own it (Look lamps, Doors, Hazards sensors and cables), told through game.js.
// Look [R248: "one big vertical throw switch"]: a dark steel box on the wall with two copper contact clips, and a
// big two-bladed copper lever with a black cross handle that swings up (on) or down (off). Placeholder details (CLAUDE).
var Power = (function () {
  var boxes = [];
  var P = function () { return CONFIG.power; };
  var bo = null; // 2026-11-30 Moondocks rolling blackouts (rules/blackout.js): the state on a map with rules.blackouts, else null

  function angleFor(on) { return on ? Math.PI / 2 - P().leverTurn : Math.PI / 2 + P().leverTurn; }

  function build(scene, def) {
    var S = P().size, g = new THREE.Group(), wallT = CONFIG.level.wallThickness;
    g.position.set(def.x + def.nx * wallT / 2, P().height, def.z + def.nz * wallT / 2);
    g.rotation.y = Math.atan2(def.nx, def.nz); // local +z faces into the room
    var steel = new THREE.MeshLambertMaterial({ color: 0x3a3f42 }), dark = new THREE.MeshLambertMaterial({ color: 0x1c1f21 });
    var copper = new THREE.MeshPhongMaterial({ color: 0xa8643a, specular: 0x553322, shininess: 40 }), black = new THREE.MeshLambertMaterial({ color: 0x111111 });
    var back = new THREE.Mesh(new THREE.BoxGeometry(S.w, S.h, S.d), steel); back.position.z = S.d / 2; g.add(back);
    var panel = new THREE.Mesh(new THREE.BoxGeometry(S.w - 0.1, S.h - 0.1, 0.02), dark); panel.position.z = S.d + 0.01; g.add(panel);
    // Contact clips top and bottom (where the blades sit when on / off) and the hinge block in the middle
    var front = S.d + 0.02, reach = 0.3;
    [reach, -reach].forEach(function (y) {
      [-0.07, 0.07].forEach(function (x) { var c = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.07, 0.07), copper); c.position.set(x, y, front + 0.035); g.add(c); });
    });
    var hinge = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.08, 0.08), dark); hinge.position.set(0, 0, front + 0.04); g.add(hinge);
    // The lever: built pointing up (+y) from the hinge; rotation.x swings it out and down
    var lever = new THREE.Group(); lever.position.set(0, 0, front + 0.06); g.add(lever);
    [-0.07, 0.07].forEach(function (x) { var b = new THREE.Mesh(new THREE.BoxGeometry(0.018, reach + 0.06, 0.05), copper); b.position.set(x, (reach + 0.06) / 2, 0); lever.add(b); });
    var bar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.2, 8), black); bar.rotation.z = Math.PI / 2; bar.position.y = reach + 0.08; lever.add(bar);
    var grip = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.12, 8), black); grip.position.y = reach + 0.16; lever.add(grip);
    var axle = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.24, 8), copper); axle.rotation.z = Math.PI / 2; lever.add(axle);
    scene.add(g);
    return { def: def, group: g, lever: lever, st: PowerRules.create(), angle: angleFor(true) };
  }

  function init(scene, level) { boxes = ((level && level.fuseboxes) || []).map(function (d) { return build(scene, d); }); reset(); }

  // A new run: every fusebox on [FIXED: "Fuseboxes are on by default"]
  function reset() { boxes.forEach(function (b) { b.st = PowerRules.create(); b.angle = angleFor(true); b.lever.rotation.x = b.angle; }); }

  function update(dt) {
    boxes.forEach(function (b) {
      PowerRules.step(b.st, dt);
      var want = angleFor(b.st.on), spd = 2 * P().leverTurn / P().leverTime, d = want - b.angle;
      b.angle += Math.sign(d) * Math.min(Math.abs(d), spd * dt);
      b.lever.rotation.x = b.angle;
    });
  }

  // The fusebox the player is looking at within reach (like Doors.target), with its distance
  function target(px, pz, yaw) {
    var fx = -Math.sin(yaw), fz = -Math.cos(yaw), best = null, bestD = 1e9;
    boxes.forEach(function (b) {
      var dx = b.group.position.x - px, dz = b.group.position.z - pz, dist = Math.sqrt(dx * dx + dz * dz);
      if (dist > CONFIG.player.interactRange) return;
      var dot = dist > 1e-3 ? (dx * fx + dz * fz) / dist : 1;
      if (dot < 0.55 && dist > 0.9) return;
      if (dist < bestD) { bestD = dist; best = b; }
    });
    return best ? { box: best, dist: bestD } : null;
  }

  // 2026-11-30 (R2044): in a blackout a throw does nothing ('dead')
  function flip(b) { return BlackoutRules.out(bo) ? 'dead' : PowerRules.flip(b.st, P()); }

  // Is this floor powered? The cycle 1 ship is one floor; a floor with no fusebox is always powered
  function on(floor) {
    if (bo && BlackoutRules.out(bo)) return false; // 2026-11-30: a blackout puts every floor out
    var f = floor || 1, b = boxes.filter(function (x) { return (x.def.floor || 1) === f; })[0];
    return b ? b.st.on : true;
  }

  return {
    init: init, reset: reset, update: update, target: target, flip: flip, on: on,
    all: function () { return boxes; }, // 2026-11-17 (R559): Pirates locked in walk to one and switch it back on
    // 2026-11-30 Moondocks rolling blackouts (B2). blackoutReset(level): a new run (on when level.blackouts); blackoutStep(dt): 'warn' |
    // 'cut' | 'back' | 'restored' | null; out(): every floor's power is out; lampMul(k): lamp k's flicker 0..1; blackoutForce('warn' | 'cut' | 'back')
    blackoutReset: function (level, rng) { bo = level && level.blackouts ? BlackoutRules.create(CONFIG.blackouts, rng) : null; },
    blackoutStep: function (dt) { return bo ? BlackoutRules.step(bo, dt, CONFIG.blackouts) : null; },
    blackoutForce: function (what) { return bo ? BlackoutRules.force(bo, what, CONFIG.blackouts) : null; },
    out: function () { return BlackoutRules.out(bo); },
    flickering: function () { return !!bo && (bo.phase === 'warning' || bo.phase === 'returning'); },
    lampMul: function (k) { return bo ? BlackoutRules.lampMul(bo, CONFIG.blackouts, k) : 1; },
    blackoutState: function () { return bo ? { on: true, phase: bo.phase, t: +bo.t.toFixed(2), time: +bo.time.toFixed(1), nextCut: +bo.cutAt.toFixed(1), count: bo.count, out: BlackoutRules.out(bo) } : { on: false }; },
    // Debug / tests
    state: function () { return boxes.map(function (b) { return { id: b.def.id, on: b.st.on, wait: +b.st.wait.toFixed(2), flips: b.st.flips, x: b.group.position.x, z: b.group.position.z }; }); },
    set: function (v) { boxes.forEach(function (b) { b.st.on = !!v; b.st.wait = 0; }); }
  };
})();
