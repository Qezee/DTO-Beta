// Loot containers in the world (M4): contents rolled at run start (rules/loot.js), revealed one item
// about every second while the container is open [FIXED], and a small lamp on top:
// amber = not fully searched yet, dim = searched.
var Loot = (function () {
  var scene, boxes = [], lampOn, lampOff, drops = [], corpseN = 0;
  var boosts = []; // 2026-11-28: the active quests' shelfBoost entries (set by game.js before reset, LootRules.shelfBoost)
  var keyOff = []; // 2026-11-28: hand-placed key names (keyItem) left out this run (a done quest's keyRounds, set by game.js before reset)
  var sure = []; // 2026-11-28: placed loot keys never emptied this run (the active quests' raid.sureLoot, set by game.js before reset)

  function init(sc) {
    scene = sc;
    if (typeof ContainerBatch !== 'undefined') ContainerBatch.init(sc); // 2026-11-19: shut containers drawn per room (container-batch.js)
    lampOn = new THREE.MeshBasicMaterial({ color: 0xf0b43c });
    lampOff = new THREE.MeshBasicMaterial({ color: 0x3a3f40 });
    boxes = LEVEL.containers.map(function (c) {
      var ct = CONFIG.loot.containers[c.type || 'locker'] || {}, b = { def: c, lamp: null, look: null, floor: !!ct.floor, items: [], revealed: 0, t: 0, opened: false, openAmt: 0 };
      if (b.floor) return b; // Free loot: no box, its item lies on the floor
      if (ct.rack) { // 2026-11-17: the weapon rack: its weapons hang on it in plain view and are taken with E like free loot (no search, no lamp)
        if (!c.facing && typeof ContainerLook !== 'undefined') c.facing = ContainerLook.autoFacing(c, LEVEL.spaces);
        b.floor = true; b.rack = PropLook.build(Object.assign({}, c, { type: 'weaponRack', y: 0 })); scene.add(b.rack.group);
        return b;
      }
      var lk = typeof ContainerLook !== 'undefined' ? ContainerLook.lookFor(c.type || 'locker') : null; // 2026-11-12: the new types draw themselves (world.js leaves them out);
      if (lk && !c.facing) c.facing = ContainerLook.autoFacing(c, LEVEL.spaces);                   // 2026-11-13: the original three have no facing
      if (lk) { b.look = ContainerLook.build(lk, c); scene.add(b.look.group); }                     // 2026-11-13: so do the original three once a model is picked
      b.lamp = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.14), lampOn);
      b.lamp.position.set(c.x, (c.base || 0) + (c.wall ? (c.y || 0) : 0) + c.h + 0.025, c.z);
      if (b.look && b.look.lamp) { // 2026-11-13: on a part of the model that never moves (a lid model: flat on the front of the body)
        var lp = b.look.lamp; b.look.group.updateMatrixWorld(true);
        b.lamp.position.copy(b.look.group.localToWorld(new THREE.Vector3(lp.x, lp.y, lp.z)));
        b.lamp.rotation.y = b.look.group.rotation.y; if (lp.front) b.lamp.scale.z = 0.2;
      }
      scene.add(b.lamp);
      return b;
    });
  }

  // Roll every container for a new run. Items: revealed ones first, then the hidden ones.
  function reset(rand) {
    var L = CONFIG.loot;
    drops.forEach(function (d) { scene.remove(d.mesh); }); drops = [];
    boxes.filter(function (b) { return b.corpse; }).forEach(removeBox); // dead Pirates from the last run
    boxes.forEach(function (b) {
      var sy = b.floor && !b.rack ? shelfY(b.def.x, b.def.z, rand || Math.random) : null; // 2026-11-18: free loot inside an open shelf: on a board, from the Shelf loot pool (R768)
      var ts = b.floor && !b.rack && sy == null ? topSpot(b.def.x, b.def.z) : null; // 2026-11-19: ...or on a desk, table, trash pile or counter: its top, from its pool
      var pool = sy != null && L.containers.shelfLoot ? 'shelfLoot' : ts ? ts.pool : (b.def.type || 'locker');
      // 2026-11-23 (Laurent): Free loot holding a quest item ('quest:<id>', BluuPrints "Quest Item" + number) stays empty here; QuestRaid.start
      // puts the item on this spot only while its quest is active (Loot.placeFree). Its spot is kept for it (b.spot), so no loose loot lands there.
      if (b.floor && !b.rack && /^quest:/.test(b.def.loot || '')) { b.items = []; b.spot = ts ? { x: ts.x, z: ts.z, y: ts.y } : { x: b.def.x, z: b.def.z, y: sy == null ? 0 : sy }; b.revealed = 0; return; }
      var bo = b.def.loot ? null : LootRules.shelfBoost(L, boosts, pool, b.def.sector || 'common', rand || Math.random, CONFIG.meds, CONFIG.weapons); // 2026-11-28: a quest's shelf boost
      b.items = bo ? [bo] : LootRules.roll(L, pool, b.def.sector || 'common', rand || Math.random, CONFIG.meds, CONFIG.weapons, b.def.loot); // def.loot: chosen in BluuPrints (2026-11-16)
      // 2026-11-23 (Laurent): every container but Safes, Stashes and Vaultboxes (CONFIG.loot.emptyExcept) is empty one run in three
      // (CONFIG.loot.emptyChance), Free loot included. Quest items (handled above) and keys, rolled or placed by hand, are never emptied
      if (L.emptyChance && (L.emptyExcept || []).indexOf(b.def.type || 'locker') < 0 && !b.corpse && !b.def.keyItem && !/^(key|quest)/.test(b.def.loot || '') && sure.indexOf(b.def.loot) < 0 && (rand || Math.random)() < L.emptyChance) b.items = [];
      // 2026-11-28 (Laurent): a container's own luck rule (CONFIG.loot.luckyContainers): an extra item now and then, never emptied
      var lk = LootRules.lucky(L, (typeof LEVEL !== 'undefined' && LEVEL && LEVEL.keyMap && LEVEL.keyMap.file) || '', b.def.id, rand || Math.random);
      if (lk) b.items.push(lk);
      // 2026-11-22 (R1250): a named key placed by hand in BluuPrints (container field keyItem). Free loot holds only the key
      var hk = b.def.keyItem && keyOff.indexOf(b.def.keyItem) < 0 ? LootRules.namedKeyItem(L, b.def.keyItem) : null;
      if (b.def.keyItem && !hk && b.floor && !b.rack) b.items = []; // 2026-11-28: a key spot whose key is left out this run lies empty
      if (hk) { if (b.floor && !b.rack) b.items = [hk]; else b.items.unshift(hk); }
      b.revealed = 0; b.t = 0; b.opened = false; b.openAmt = 0;
      if (b.look) { b.look.set(0); b.lookAmt = 0; b.look.dark(false); }
      if (b.rack) { b.items.forEach(function (it, i) { hang(b, it, i); }); b.items = []; return; } // the weapon rack: one weapon per row
      if (b.floor) b.at = ts ? { x: ts.x, z: ts.z, y: ts.y } : { x: b.def.x, z: b.def.z, y: sy == null ? 0 : sy }; // 2026-11-27: where a quest item put here lies (placeFree)
      if (b.floor) { b.items.forEach(function (it) { if (ts) drop(it, ts.x, ts.z, { y: ts.y }); else drop(it, b.def.x, b.def.z, sy == null ? null : { y: sy }); }); b.items = []; return; } // Free loot: the item lies there (on a shelf board when it is inside an open shelf, on a prop's top spot inside one); E picks it up
      b.lamp.material = lampOn;
    });
    shelfSpawn(rand || Math.random);
    propSpawn(rand || Math.random);
    tomatoSpawn(rand || Math.random);
  }

  // 2026-11-26 (Laurent): Feral Tomatoes on the soil of live overgrown planters (LEVEL.tomatoSpots, world.js; CONFIG.loot.tomatoSpawn):
  // each spot holds one tomato, empty like placed Free loot (CONFIG.loot.emptyChance) unless tomatoSpawn.chance is set. A burnt
  // planter's spots are off (planter-fire.js); a dead planter has none. New every run
  function tomatoSpawn(rand) {
    var L = CONFIG.loot, S = L.tomatoSpawn; if (!S || !S.item) return;
    var ch = S.chance != null ? S.chance : 1 - (L.emptyChance || 0);
    (LEVEL.tomatoSpots || []).forEach(function (tp) {
      if (tp.off) return;
      tp.spots.forEach(function (s) {
        if (rand() >= ch) return;
        if (drops.some(function (d) { return Math.abs(d.y - s.y) < 0.05 && Math.hypot(d.x - s.x, d.z - s.z) < 0.3; })) return;
        var it = LootRules.entryItem(L, S.item, rand, CONFIG.meds, CONFIG.weapons);
        if (it) drop(it, s.x, s.z, { y: s.y });
      });
    });
  }

  // 2026-11-19 (Laurent: "Like we did for the shelves, add loose loot with a loose loot table for other props"): every spot on a desk,
  // standing table, trash pile or counter top (LEVEL.lootTops, world.js) rolls CONFIG.loot.propSpawn.chance[pool] for one item from that
  // prop's pool, in the Sector of its room. A spot next to an item already there (placed Free loot) is skipped; none in a hangar. New every run
  function propSpawn(rand) {
    var L = CONFIG.loot, S = L.propSpawn; if (!S || !S.chance) return;
    (LEVEL.lootTops || []).forEach(function (tp) {
      var ch = S.chance[tp.pool]; if (!ch || !L.containers[tp.pool] || !tp.spots.length) return;
      var sp = LevelGraph.spaceAt(LEVEL, (tp.x0 + tp.x1) / 2, (tp.z0 + tp.z1) / 2), sector = (sp && sp.sector) || 'common';
      if (sp && typeof HangarRules !== 'undefined' && HangarRules.isHangar(sp) && CONFIG.doors.hangarNoLoot !== false) return;
      tp.spots.forEach(function (s) {
        if (rand() >= ch) return;
        if (drops.some(function (d) { return Math.abs(d.y - s.y) < 0.05 && Math.hypot(d.x - s.x, d.z - s.z) < (S.spacing || 0.6) * 0.6; })) return;
        if (boxes.some(function (b) { return b.spot && Math.abs(b.spot.y - s.y) < 0.05 && Math.hypot(b.spot.x - s.x, b.spot.z - s.z) < (S.spacing || 0.6) * 0.6; })) return; // a quest item's spot
        LootRules.roll(L, tp.pool, sector, rand, CONFIG.meds, CONFIG.weapons).forEach(function (it) { drop(it, s.x, s.z, { y: s.y }); });
      });
    });
  }
  // Free loot placed inside a loose-loot prop's footprint (2026-11-19): the prop's pool and its spot nearest the placed point; null = none
  function topSpot(x, z) {
    var tp = (LEVEL.lootTops || []).filter(function (q) { return q.spots.length && x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1; })[0];
    if (!tp) return null;
    var best = tp.spots[0]; tp.spots.forEach(function (s) { if (Math.hypot(s.x - x, s.z - z) < Math.hypot(best.x - x, best.z - z)) best = s; });
    return { pool: tp.pool, x: best.x, y: best.y, z: best.z };
  }

  // 2026-11-18 (Laurent, R771: shelves fill themselves): every open shelf has spots along its length on each loot board (up to
  // CONFIG.propModels.shelf.lootTop); each spot rolls CONFIG.loot.shelfSpawn.chance to hold one item from the Shelf loot pool, in
  // the Sector of the room it stands in. A spot next to free loot placed there already is skipped. New items every run.
  function shelfSpawn(rand) {
    var L = CONFIG.loot, S = L.shelfSpawn, top = (CONFIG.propModels.shelf || {}).lootTop || 1.6;
    if (!S || !S.chance || !L.containers.shelfLoot) return;
    (LEVEL.shelves || []).forEach(function (sh) {
      var alongX = sh.x1 - sh.x0 >= sh.z1 - sh.z0, len = alongX ? sh.x1 - sh.x0 : sh.z1 - sh.z0, n = Math.max(1, Math.floor((len - 2 * S.inset) / S.spacing));
      var cx = (sh.x0 + sh.x1) / 2, cz = (sh.z0 + sh.z1) / 2, sp = LevelGraph.spaceAt(LEVEL, cx, cz), sector = (sp && sp.sector) || 'common';
      if (!sh.shuttle && sp && typeof HangarRules !== 'undefined' && HangarRules.isHangar(sp) && CONFIG.doors.hangarNoLoot !== false) return; // 2026-11-19: a hangar's shelves stay empty; the shuttle's rack fills
      var busy = sh.busy || []; // 2026-11-19: spots taken by the rack's own boxes (the shuttle)
      sh.ys.forEach(function (y) {
        if (y - (sh.base || 0) > top) return;
        for (var i = 0; i < n; i++) {
          if (rand() >= S.chance) continue;
          var a = -len / 2 + S.inset + (i + 0.5) * (len - 2 * S.inset) / n, x = alongX ? cx + a : cx, z = alongX ? cz : cz + a;
          if (drops.some(function (d) { return Math.abs(d.y - y) < 0.05 && Math.hypot(d.x - x, d.z - z) < S.spacing * 0.6; })) continue;
          if (busy.some(function (q) { return Math.abs(q.y - y) < 0.05 && Math.hypot(q.x - x, q.z - z) < q.r; })) continue;
          var bo = LootRules.shelfBoost(L, boosts, 'shelfLoot', sector, rand, CONFIG.meds, CONFIG.weapons); // 2026-11-28: a quest's shelf boost
          (bo ? [bo] : LootRules.roll(L, 'shelfLoot', sector, rand, CONFIG.meds, CONFIG.weapons)).forEach(function (it) { drop(it, x, z, { y: y }); });
        }
      });
    });
  }

  // Pirates (2026-11-13): a dead Pirate is a container holding its gear and everything it took (R254, brief: Pirates). def: { x, z, w, d, h }; items: its grid
  function addCorpse(def, items) {
    var d = Object.assign({ id: 'pirate-body-' + (++corpseN), type: 'pirateBody', sector: 'common', w: 0.9, d: 0.9, h: 0.3 }, def);
    var b = { def: d, lamp: null, look: null, floor: false, corpse: true, items: items.slice(), revealed: 0, t: 0, opened: false, openAmt: 0 };
    b.lamp = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.14), lampOn);
    b.lamp.position.set(d.x, (d.base || 0) + d.h + 0.25, d.z); scene.add(b.lamp);
    boxes.push(b);
    return b;
  }
  function removeBox(b) { var i = boxes.indexOf(b); if (i >= 0) boxes.splice(i, 1); if (b.lamp) scene.remove(b.lamp); }
  // A Pirate takes an item out of a container (revealed or not): the player finds less there (R254)
  function removeItem(b, it) {
    var i = b.items.indexOf(it);
    if (i < 0) return false;
    b.items.splice(i, 1); if (i < b.revealed) b.revealed--;
    return true;
  }

  // A weapon on rack b, row i (2026-11-17): its model on the clamp pads (a box in its rarity colour if it has none), then a floor item
  // whose spot is just in front of the rack and whose height is the row's, so looking at a row picks that weapon
  function hang(b, it, i) {
    var q = b.rack.slots[i]; if (!q) return;
    var R = CONFIG.propModels.weaponRack, side = b.def.facing === 'e' || b.def.facing === 'w', W = side ? b.def.d : b.def.w;
    var g = typeof ItemLook !== 'undefined' ? ItemLook.hung(it, W * R.fitW, R.fitH) : null;
    if (!g) {
      var col = new THREE.Color(CONFIG.loot.rarityColour[it.rarity] || '#9a9a9a');
      g = new THREE.Group(); var m = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.15, 0.05), new THREE.MeshLambertMaterial({ color: col, emissive: col.clone().multiplyScalar(0.3) }));
      m.position.set(0, 0.075, 0.025); g.add(m);
    }
    var fx = Math.sin(q.yaw), fz = Math.cos(q.yaw), out = R.padDepth;
    g.position.set(q.x + fx * out * 0.5, q.y, q.z + fz * out * 0.5); g.rotation.y = q.yaw; scene.add(g);
    drop(it, q.x + fx * (out + 0.1), q.z + fz * (out + 0.1), { mesh: g, y: q.y + 0.05 });
  }

  // The first time a container is opened: the opened state (darker body, lid or door open)
  function markOpened(b) { if (!b.opened) { b.opened = true; if (b.look) b.look.dark(true); } }
  // 2026-11-19: what glows while the F prompt is up for container b (AimGlow): its model, a dead Pirate's body, or a stand-in box
  function glowObj(b) {
    if (b.look && b.look.group) { b.glowAt = performance.now(); return b.look.group; } // glowAt: ContainerBatch lets it draw itself while it glows
    if (b.body && b.body.parent) return b.body;
    return typeof AimGlow !== 'undefined' ? AimGlow.box(b.def, scene) : null;
  }
  function info(b) { return CONFIG.loot.containers[b.def.type || 'locker']; }
  function searched(b) { return b.revealed >= b.items.length; }

  // The container the player is facing within reach (closest point of its box), or null.
  // clear(x, y, z, cx, cy, cz) (2026-11-19, Laurent: "containers can be accessed from beyond walls"): true when the hand
  // reaches the container's closest point (x, y, z) or its middle (cx, cy, cz) with no wall, shut door or glass between;
  // a container that fails it is skipped. y: the eye height (the closest point's height is clamped to the box).
  // 2026-11-19 (Laurent: "very close and loot right at whatever they want to loot"): within CONFIG.loot.containerReach of its
  // closest point, and with pitch given, the view ray from the eye must hit its box (grown by containerAim). No pitch: the old
  // facing test (tools and tests).
  // 2026-11-28 (Laurent: "first aid box containers are not lootable"): a wall container (first aid box, wall cabinet) hangs at
  // def.y above its floor (ContainerLook builds it there), so its box starts there too; it was tested on the floor, under the model
  function bottom(c) { return (c.base || 0) + (c.wall ? (c.y || 0) : 0); }
  function aimHits(c, ex, ey, ez, vx, vy, vz, maxT) {
    var g = CONFIG.loot.containerAim || 0, y0 = bottom(c) - g, y1 = bottom(c) + (c.h || 1) + g;
    var lo = [c.x - c.w / 2 - g, y0, c.z - c.d / 2 - g], hi = [c.x + c.w / 2 + g, y1, c.z + c.d / 2 + g], o = [ex, ey, ez], v = [vx, vy, vz];
    var t0 = 0, t1 = maxT;
    for (var k = 0; k < 3; k++) {
      if (Math.abs(v[k]) < 1e-9) { if (o[k] < lo[k] || o[k] > hi[k]) return false; continue; }
      var a = (lo[k] - o[k]) / v[k], b = (hi[k] - o[k]) / v[k];
      if (a > b) { var q = a; a = b; b = q; }
      t0 = Math.max(t0, a); t1 = Math.min(t1, b); if (t0 > t1) return false;
    }
    return t0 + 1e-6; // 2026-11-28: how far along the ray it enters the box (always > 0, so a hit stays truthy)
  }
  function target(px, pz, yaw, clear, ey, pitch) {
    var fx = -Math.sin(yaw), fz = -Math.cos(yaw), best = null, R = CONFIG.loot.containerReach || CONFIG.player.interactRange, bestD = R, bestT = Infinity;
    var aim = typeof pitch === 'number' && typeof ey === 'number', cp = Math.cos(pitch || 0), vx = fx * cp, vy = Math.sin(pitch || 0), vz = fz * cp;
    boxes.forEach(function (b) {
      if (b.floor) return;
      var c = b.def;
      var cx = Math.max(c.x - c.w / 2, Math.min(px, c.x + c.w / 2)), cz = Math.max(c.z - c.d / 2, Math.min(pz, c.z + c.d / 2));
      var dx = cx - px, dz = cz - pz, d = Math.sqrt(dx * dx + dz * dz);
      if (!(d < R)) return; // 2026-11-28 stutter fix: out of reach can never win below (both tests need d < R), so the aim ray is not cast for all 1,741 containers a frame
      var tx = c.x - px, tz = c.z - pz, tl = Math.sqrt(tx * tx + tz * tz) || 1;
      var facing = aim ? aimHits(c, px, ey, pz, vx, vy, vz, R + 2.5) : (tx * fx + tz * fz) / tl > 0.55;
      // 2026-11-28 (Laurent): a dead Pirate lying on a prop or container: between a body and a container both in reach and aimed at,
      // the one the view ray meets first wins (the body when you look at it, the drawer when you look at its front)
      var byRay = aim && facing && best && (b.corpse || best.corpse) && d < R;
      if (byRay ? facing < bestT : d < bestD && facing) {
        if (clear) {
          var y0 = bottom(c), y1 = y0 + (c.h || 1), cy = Math.max(y0, Math.min(ey, y1));
          if (!clear(cx, cy, cz, c.x, y0 + (y1 - y0) * 0.75, c.z)) return;
        }
        best = b; bestD = d; bestT = aim ? facing : Infinity;
      }
    });
    return best ? { box: best, dist: bestD } : null;
  }

  // Advance the search of the open container. Returns true when an item was just revealed.
  function update(dt, open) {
    boxes.forEach(function (b) {
      if (b.floor) return;
      if (b.look) { var goal = b.opened ? 1 : 0; b.openAmt += Math.max(-dt * 3, Math.min(dt * 3, goal - b.openAmt)); if (b.openAmt !== b.lookAmt) { b.lookAmt = b.openAmt; b.look.set(b.openAmt); } } // the lid or door swings (2026-11-24: posed again only when it moves; 1,741 containers on Asclepius)
      var blink = !searched(b) && (b !== open);
      b.lamp.material = searched(b) ? lampOff : lampOn;
      b.lamp.visible = CONFIG.loot.searchLamp !== false && (!blink || (performance.now() % 1200) < 900); // 2026-11-16 (Laurent): off
    });
    if (typeof ContainerBatch !== 'undefined') ContainerBatch.update(boxes);
    if (!open || searched(open)) return false;
    open.t += dt;
    var ri = CONFIG.loot.revealInterval / (CONFIG.stats && CONFIG.stats.fx ? CONFIG.stats.fx.lootMul : 1); // 2026-11-29: Dexterity (looting speed)
    if (open.t >= ri) { open.t -= ri; open.revealed++; return true; }
    return false;
  }

  // Take a revealed item out (it is going into the player's grid)
  function take(b, it) {
    var i = b.items.indexOf(it);
    if (i < 0 || i >= b.revealed) return false;
    b.items.splice(i, 1); b.revealed--;
    return true;
  }
  // Put an item in: it goes with the revealed ones (you know what you put there)
  function put(b, it) { b.items.splice(b.revealed, 0, it); b.revealed++; it.x = it.y = -1; }

  // 2026-11-18 (Laurent: free loot inside a shelf): the top of one of the shelf's boards at or under CONFIG.propModels.shelf.lootTop,
  // picked at random each run [CLAUDE]; null = not inside an open shelf (level.shelves, world.js)
  function shelfY(x, z, rand) {
    var top = (CONFIG.propModels.shelf || {}).lootTop || 1.6;
    var sh = (LEVEL.shelves || []).filter(function (q) { return x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1; })[0];
    if (!sh) return null;
    var ys = sh.ys.filter(function (y) { return y - (sh.base || 0) <= top; });
    return ys[Math.min(ys.length - 1, Math.floor(rand() * ys.length))];
  }

  // ---- Items on the floor (R39): a discarded item falls in front of the player; E picks it up again ----
  // o (2026-11-18, a stuck Shiv): { mesh (already placed in the scene), y (m: its height, for looking at it), stuck: true }
  function drop(it, x, z, o) {
    if (o && o.mesh) { it.x = it.y = -1; drops.push({ item: it, x: x, z: z, y: o.y || 0, stuck: !!o.stuck, mesh: o.mesh }); return; }
    // A plain box in the item's rarity colour, sized by its grid footprint: CONFIG.loot.dropCell metres per cell
    // Round 49 step 2: items with a model (meds, ammo, weapons, keys) show it, with a faint rarity glow (ItemLook.floor)
    var g = typeof ItemLook !== "undefined" ? ItemLook.floor(it) : null;
    if (!g) {
      var C = CONFIG.loot, cellM = C.dropCell, w = it.w * cellM, d = it.h * cellM;
      var hgt = C.dropHeight + C.dropHeightPerCell * Math.min(it.w, it.h);
      g = new THREE.Group();
      var col = new THREE.Color(C.rarityColour[it.rarity] || "#9a9a9a");
      var box = new THREE.Mesh(new THREE.BoxGeometry(w, hgt, d), new THREE.MeshLambertMaterial({ color: col, emissive: col.clone().multiplyScalar(0.3) }));
      box.position.y = hgt / 2; g.add(box);
    }
    // 2026-11-29 (Laurent: "things set on the ground sometimes become invisible when put on top of props"): with a rest function
    // (game.js setRest) an item lies on the top of a low prop or container under it, and on the raised floor at the height it was
    // dropped from (o.near), not one higher up; it lay at the floor height inside the piece before (pickable, unseen)
    var rs = !(o && typeof o.y === 'number') && restFn ? restFn(x, z, o && typeof o.near === 'number' ? o.near : null) : null;
    var gy = o && typeof o.y === 'number' ? o.y : typeof rs === 'number' ? rs : typeof LevelGraph !== 'undefined' && typeof LEVEL !== 'undefined' ? LevelGraph.standAt(LEVEL, x, z) : 0;
    // 2026-11-23 (Laurent: keys could not be seen, only their prompt): a raised floor is drawn with a 2 cm floor skin over its top (world.js),
    // which buried a flat keycard lying at the top; an item on a raised floor lies on the skin
    if (!(o && typeof o.y === 'number') && typeof LEVEL !== 'undefined' && (LEVEL.platforms || []).some(function (b) { return Math.abs(b.top - gy) < 0.005 && x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1; })) gy += 0.02; // o.y: a shelf board (2026-11-18) // 2026-11-18: a sunk room's floor, or a raised floor
    g.position.set(x, gy, z); g.rotation.y = Math.random() * Math.PI;
    scene.add(g);
    it.x = it.y = -1;
    drops.push({ item: it, x: x, z: z, y: gy, mesh: g });
  }
  // The floor item the player is facing within reach (looking down at it counts), or null.
  // With pitch and eye height: `looking` is true when the view ray points at the item (within CONFIG.loot.lookAngle
  // degrees, in 3D); game.js then lets the pickup win over a door or container nearby (fix 2026-11-11).
  // clear(x, y, z) (2026-11-19): as for target(), a floor item behind a wall, shut door or glass can't be picked up
  function dropTarget(px, pz, yaw, pitch, eyeY, clear) {
    var fx = -Math.sin(yaw), fz = -Math.cos(yaw), best = null, bestD = CONFIG.loot.dropReach, look = null, lookDot = -2;
    var threeD = typeof pitch === 'number', cp = Math.cos(pitch || 0), vx = fx * cp, vy = Math.sin(pitch || 0), vz = fz * cp;
    var minDot = Math.cos((CONFIG.loot.lookAngle || 20) * Math.PI / 180);
    drops.forEach(function (d) {
      var dx = d.x - px, dz = d.z - pz, dist = Math.sqrt(dx * dx + dz * dz);
      if (dist >= CONFIG.loot.dropReach) return;
      if (clear && !clear(d.x, (d.y || 0) + 0.08, d.z)) return;
      if (!threeD && dist < bestD && (dist < 0.5 || (dx * fx + dz * fz) / dist > 0.6)) { best = d; bestD = dist; } // no pitch (tools): the old nearest-in-front rule; in the game you must aim (2026-11-19)
      if (threeD) {
        var dy = (d.y || 0) + 0.08 - eyeY, // 2026-11-18: a stuck Shiv sits up on a wall
            l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1, dot = (dx * vx + dy * vy + dz * vz) / l;
        if (dot > minDot && dot > lookDot) { look = d; lookDot = dot; }
      }
    });
    if (look) return { drop: look, dist: Math.sqrt((look.x - px) * (look.x - px) + (look.z - pz) * (look.z - pz)), looking: true };
    return best ? { drop: best, dist: bestD, looking: false } : null;
  }
  // 2026-11-23: put an item on a placed Free loot spot (a quest item, QuestRaid.start): where its own item would lie (prop top, shelf board, floor)
  function placeFree(b, it) {
    var sp = b.spot || b.at || { x: b.def.x, z: b.def.z, y: 0 };
    drop(it, sp.x, sp.z, sp.y ? { y: sp.y } : null);
  }
  // restFn(x, z, near) -> the height an item set down at (x, z) rests at (a prop top, a raised floor, the floor), or null
  var restFn = null;
  function setRest(fn) { restFn = typeof fn === 'function' ? fn : null; }
  function rest(x, z, near) { return restFn ? restFn(x, z, near) : null; }
  function pick(d) { var i = drops.indexOf(d); if (i < 0) return false; drops.splice(i, 1); scene.remove(d.mesh); return true; }

  return { setSure: function (l) { sure = l || []; }, setKeyOff: function (l) { keyOff = l || []; }, setBoosts: function (l) { boosts = l || []; }, drop: drop, setRest: setRest, rest: rest, placeFree: placeFree, dropTarget: dropTarget, pick: pick, drops: function () { return drops; },
    init: init, reset: reset, addCorpse: addCorpse, glowObj: glowObj, removeBox: removeBox, removeItem: removeItem, markOpened: markOpened, target: target, update: update, take: take, put: put, info: info, searched: searched,
    all: function () { return boxes; }, byId: function (id) { return boxes.filter(function (b) { return b.def.id === id; })[0]; } };
})();
