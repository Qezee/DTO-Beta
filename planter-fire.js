// PlanterFire (2026-11-26, Laurent): overgrown planters catch fire. Rules: rules/planter-fire.js. Numbers: CONFIG.planterFire.
// World.build keeps each live burnable planter out of the room batch (folded into one mesh per material on its own, so its model
// can be swapped) and lists it in LEVEL.planters: { id, def, ceil, group, box }. Fire touching one for catchTime lights it:
// fire patches along its long sides for burnTime (they hurt and scare like Torch fire); turnAt through the burn its foliage turns
// into the dead planter's dry stems (def.burnt, models/asclepius-props.js). The moment it catches, the world flag
// 'planterBurnt:<map>:<id>' is set (WorldFlags), so MapLoader builds it dead on every later raid of that map.
//   PlanterFire.init(scene, level)    after the world is built
//   PlanterFire.update(dt, ctx)       ctx { fires: Weapons.fireZones(), addFire(x, z, cfg, wall), onNoise(kind, r, at) }
//   PlanterFire.reset()               a new run on the same load: fires out; one still burning turns dead now
//   PlanterFire.list()                [{ id, state, heat, t }] (debug)
//   PlanterFire.burn(id)              light one at once (debug)
var PlanterFire = (function () {
  var scene = null, items = [], fireCfg = null;
  function C() { return CONFIG.planterFire; }
  function cfg() {
    var S = C();
    if (!fireCfg || fireCfg.patchTime !== S.burnTime || fireCfg.patchRadius !== S.patchRadius || fireCfg.patchDps !== S.patchDps)
      fireCfg = { family: 'fuel', planterFire: true, patchRadius: S.patchRadius, patchDps: S.patchDps, patchTime: S.burnTime };
    return fireCfg;
  }
  function mapFile() { return typeof MapLoader !== 'undefined' && MapLoader.loaded ? MapLoader.loaded() : null; }

  function init(sc, level) {
    scene = sc;
    items = ((level && level.planters) || []).map(function (rec) {
      return { rec: rec, p: PlanterFireRules.create({ id: rec.id, minX: rec.box.minX, maxX: rec.box.maxX, minZ: rec.box.minZ, maxZ: rec.box.maxZ, base: rec.box.base, top: rec.box.top }) };
    });
  }

  // The planter's model, rebuilt with its foliage dead, in the same group (room culling keeps its record of the group)
  function turnDead(it) {
    var rec = it.rec, g = rec.group;
    if (!g || rec.dead || typeof PropLook === 'undefined') return;
    rec.dead = true;
    if (rec.tomato) rec.tomato.off = true; // its Feral Tomato spots are off from the next run (a tomato lying there now stays)
    var b = PropLook.build(Object.assign({}, rec.def, { burnt: true }), rec.ceil);
    g.children.slice().forEach(function (c) { g.remove(c); });
    b.group.children.slice().forEach(function (c) { g.add(c); });
    if (typeof StaticBatch !== 'undefined') StaticBatch.fold(g);
    g.traverse(function (o) { if (o.isMesh) o.userData.noBatch = true; });
    g.updateMatrixWorld(true);
  }

  function light(it, ctx) {
    var c = cfg(), p = it.p;
    PlanterFireRules.firePoints(C(), p).forEach(function (q) { ctx.addFire(q.x, q.z, c, { y: q.y, nx: q.nx, nz: q.nz }); });
    var at = { x: (p.minX + p.maxX) / 2, z: (p.minZ + p.maxZ) / 2 };
    if (typeof Sfx !== 'undefined') Sfx.from(at, 30).fuelIgnite(0.8);
    if (ctx.onNoise) ctx.onNoise('planterFire', C().noise, at);
    var m = mapFile();
    if (m && typeof WorldFlags !== 'undefined') WorldFlags.set(PlanterFireRules.flagId(m, it.rec.id), true); // dead on every later raid of this map
  }

  function update(dt, ctx) {
    if (!C().on || !items.length) return;
    var fires = ctx.fires || [];
    items.forEach(function (it) {
      if (it.p.state === 'dead') return;
      var ev = PlanterFireRules.step(C(), it.p, dt, it.p.state === 'live' && fires.length > 0 && PlanterFireRules.touching(C(), it.p, fires));
      if (ev === 'lit') light(it, ctx);
      else if (ev === 'turn' || ev === 'out') turnDead(it);
    });
  }

  function reset() {
    items.forEach(function (it) {
      if (it.p.state === 'burning') { it.p.state = 'dead'; turnDead(it); }
      else if (it.p.state === 'live') it.p.heat = 0;
    });
  }
  function burn(id, ctx) {
    var it = items.filter(function (q) { return q.rec.id === id; })[0];
    if (!it || it.p.state !== 'live') return false;
    it.p.state = 'burning'; it.p.t = 0;
    light(it, ctx || { addFire: function (x, z, c, w) { Weapons.addFire(x, z, c, w); } });
    return true;
  }
  function list() { return items.map(function (it) { return { id: it.rec.id, state: it.p.state, heat: it.p.heat, t: it.p.t }; }); }

  return { init: init, update: update, reset: reset, list: list, burn: burn };
})();
