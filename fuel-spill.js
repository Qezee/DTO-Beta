// FuelSpill (2026-11-23, Laurent R1361): "Fuel Can spills gas when shot, gas ignites when fire or a thrown cigarette touches
// it. The spilled gas looks like a black water puddle." Rules: rules/fuel-spill.js. Numbers: CONFIG.fuelSpill.
// FuelSpill.init(scene); reset(); shot(box) when a shot hits (or an AP round passes) a shot box tagged fuelCan (world.js);
// update(dt, ctx) with ctx { fires: Weapons.fireZones(), sparks: [{ x, y, z }], addFire(x, z, cfg, wall, near), onNoise(kind, r, at) }.
// A can spills once a run. The puddle is a black, shiny disc (the water puddle's look, darker) that spreads round the can's
// foot; lit, it is covered in fire patches (Weapons fire: hurts, scares, shows) for burnTime and fades away under them.
var FuelSpill = (function () {
  var scene = null, puddles = [], spilled = {}, fireCfg = null, geo = null;
  function C() { return CONFIG.fuelSpill; }

  function makeMesh(p) {
    var L = C().look;
    if (!geo) { geo = new THREE.CircleGeometry(1, 40); geo.rotateX(-Math.PI / 2); }
    var m = new THREE.Mesh(geo, new THREE.MeshPhongMaterial({ color: L.colour, specular: L.specular, shininess: L.shininess, transparent: true, opacity: L.opacity, depthWrite: false }));
    m.position.set(p.x, p.base + L.y, p.z); m.renderOrder = 1; m.scale.set(p.r, 1, p.r);
    scene.add(m); return m;
  }
  function cfg() {
    var S = C();
    if (!fireCfg || fireCfg.patchTime !== S.burnTime || fireCfg.patchRadius !== S.patchRadius || fireCfg.patchDps !== S.patchDps)
      fireCfg = { family: 'fuel', fuelSpill: true, patchRadius: S.patchRadius, patchDps: S.patchDps, patchTime: S.burnTime };
    return fireCfg;
  }

  function shot(box) {
    if (!C().on || !box || !box.fuelCan) return false;
    var can = box.fuelCan;
    if (spilled[can.id]) return false;
    spilled[can.id] = true;
    var p = FuelRules.create(C(), can); p.mesh = makeMesh(p);
    puddles.push(p);
    if (typeof Sfx !== 'undefined') Sfx.from({ x: p.x, z: p.z }, 20).fuelSpill(1);
    return true;
  }

  function light(p, ctx) {
    if (!FuelRules.ignite(p)) return;
    var c = cfg();
    FuelRules.firePoints(C(), p).forEach(function (q) { ctx.addFire(q.x, q.z, c, null, p.base); }); // p.base: the floor the puddle lies on (2026-11-28)
    if (typeof Sfx !== 'undefined') Sfx.from({ x: p.x, z: p.z }, 30).fuelIgnite(1);
    if (ctx.onNoise) ctx.onNoise('fuelIgnite', C().noise, { x: p.x, z: p.z });
  }

  function update(dt, ctx) {
    if (!puddles.length) return;
    var src = { fires: ctx.fires || [], sparks: ctx.sparks || [] };
    puddles = puddles.filter(function (p) {
      var ev = FuelRules.step(C(), p, dt);
      if (ev === 'burnt') { scene.remove(p.mesh); p.mesh.material.dispose(); return false; }
      if (p.state === 'burning') p.mesh.material.opacity = C().look.opacity * Math.max(0, 1 - p.t / C().burnTime);
      else if (FuelRules.ignites(C(), p, src)) light(p, ctx);
      p.mesh.scale.set(p.r, 1, p.r);
      return true;
    });
    // A puddle that just caught can light the next one (its fire patches are in next frame's fires)
  }

  function reset() {
    puddles.forEach(function (p) { scene.remove(p.mesh); p.mesh.material.dispose(); });
    puddles = []; spilled = {};
  }

  return {
    init: function (sc) { scene = sc; },
    reset: reset, shot: shot, update: update,
    list: function () { return puddles.map(function (p) { return { id: p.id, x: +p.x.toFixed(2), z: +p.z.toFixed(2), r: +p.r.toFixed(2), state: p.state, t: +p.t.toFixed(2) }; }); },
    // test hook: light a puddle by hand
    lightNow: function (id, ctx) { var p = puddles.filter(function (q) { return q.id === id; })[0]; if (p) light(p, ctx); return !!p; }
  };
})();
