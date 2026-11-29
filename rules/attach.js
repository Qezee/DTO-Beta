// Weapon attachments (2026-11-17, Laurent; sixteen items since 2026-11-21): pure rules, no Three.js. Numbers and mounts in CONFIG.attachments.
//   AttachRules.hasSlots(A, weaponId)              -> true for the guns that take attachments (A.weapons)
//   AttachRules.mount(A, views, weaponId, slot, attId) -> the mount for that item on the gun's in-game model, or null. The mount key is the item's
//                                                    `mount` (e.g. 'magwell', 'foregrip', 'laser'), else its slot; attId may be left out (slot key)
//   AttachRules.slotOf(A, attId)                   -> the slot an attachment goes in ('sight', ...) or null
//   AttachRules.fits(A, views, weaponId, attId)    -> true when that attachment can go on that gun (listed in `fits` and the gun has the mount)
//   AttachRules.put(A, views, weaponId, attach, attId) -> { ok, attach (new object), old (id it replaced, or null), slot }
//   AttachRules.take(attach, slot, A)              -> { attach (new object), id (taken, or null), charge (a flashlight's battery, or undefined) }
//   AttachRules.fix(A, attach)                     -> attach with every item in its own slot (2026-11-21: lasers and lights moved from 'mag' to
//                                                    'tactical'; an older save's attach.mag = 'laserTip' comes back as attach.tactical, when that slot is free)
//   AttachRules.slotOpen(A, views, weaponId, slot) -> true when at least one attachment for that slot fits that gun
//   AttachRules.isLight(A, attId)                  -> true for a flashlight that goes on a gun (2026-11-21)
//   AttachRules.powered(A, attId)                  -> true for an item that runs on a battery: every Tactical item (lasers too) and every light (2026-11-22, Laurent)
//   AttachRules.chargeKey(A, attId)                -> where its charge lives on the gun: 'lightCharge' (Tactical), 'sightCharge' (a battery sight, the Apex, 2026-11-28), or null
//   AttachRules.list(A, attach)                    -> [{ slot, id }] in slot order (empty slots have id null)
//   AttachRules.mods(A, attach)                    -> every number the attachments on a gun change, merged (neutral values when none)
//   AttachRules.effective(A, cfg, attach)          -> a copy of the gun's cfg with the numbers that live in it (magazine, reload, aim time, noise, spread)
//   AttachRules.recoil(A, mods, aiming)            -> the recoil multiplier for one shot (stacked, never below A.recoilFloor)
//   AttachRules.aimWalk(C, mods)                   -> how much of your walking speed you keep while aiming (C = CONFIG.aim)
//   AttachRules.zoomFov(aimFov, zoom)              -> the aim field of view (degrees) at that magnification (x2 = half the tangent)
//   AttachRules.summary(A, id)                     -> the one-line effect text of an attachment item
//   AttachRules.twinCfg(cfg, mods)                 -> 2026-11-29: the cfg of a Twin Clip's quick flip reload (reloadTime x mods.twinReload), or cfg
//   AttachRules.twinNext(fast, mods)               -> after a reload ends: is the next one the quick flip? (a Twin Clip alternates; none: false)
// attach objects are { sight: 'redDot', mag: 'extMag', ... } (and lightCharge: 0..1 while a flashlight is in the tactical slot, 2026-11-21) or undefined; they are never changed in place (each call returns a new one).
var AttachRules = (function () {
  function hasSlots(A, id) { return !!A && (A.weapons || []).indexOf(id) >= 0; }
  function def(A, attId) { return (A.items || {})[attId] || null; }
  function slotOf(A, attId) { var d = def(A, attId); return d ? d.slot : null; }
  function mount(A, views, id, slot, attId) {
    if (!hasSlots(A, id)) return null;
    var byOpt = (A.mounts || {})[id], opt = views && views[id] ? views[id].option : null;
    var m = byOpt && opt && byOpt[opt], d = attId ? def(A, attId) : null, key = d && d.mount ? d.mount : slot;
    if (m && attId && m[attId]) return m[attId]; // 2026-11-22: a mount for one item (the Carbine P/Q's forward sight place for the GDS, Hoverdot, Apex)
    return m && m[key] ? m[key] : null;
  }
  function fits(A, views, id, attId) {
    var d = def(A, attId);
    if (!d || (A.slots || []).indexOf(d.slot) < 0) return false;
    if (d.fits !== 'all' && (d.fits || []).indexOf(id) < 0) return false;
    return !!mount(A, views, id, d.slot, attId);
  }
  // 2026-11-21: numbers are kept too, 0 included (attach.lightCharge: the battery of a flashlight on the gun, 0..1)
  function copy(attach, A) { var o = {}; for (var k in attach || {}) if (attach[k] || attach[k] === 0) o[k] = attach[k]; return A ? fixIn(A, o) : o; }
  function fixIn(A, o) {
    (A.slots || []).forEach(function (k) {
      var id = o[k], d = id && typeof id === 'string' ? def(A, id) : null;
      if (d && d.slot !== k && (A.slots || []).indexOf(d.slot) >= 0) { delete o[k]; if (!o[d.slot]) o[d.slot] = id; }
    });
    return o;
  }
  function needsFix(A, attach) { return (A.slots || []).some(function (k) { var d = attach && attach[k] ? def(A, attach[k]) : null; return !!(d && d.slot !== k); }); }
  function fix(A, attach) { return attach && needsFix(A, attach) ? copy(attach, A) : attach; }
  function slotOpen(A, views, id, slot) {
    var I = A.items || {};
    for (var k in I) if (I[k].slot === slot && fits(A, views, id, k)) return true;
    return false;
  }
  // 2026-11-21: a flashlight (an item with cat 'light') keeps its battery on the gun as attach.lightCharge; charge: the item's (default 1).
  // oldCharge: the charge of a flashlight that came off (else undefined).
  function isLight(A, attId) { var d = def(A, attId); return !!(d && (d.cat === 'light' || (d.mods && d.mods.light))); } // a light item, or a gun-only one (XLS-6 Red Laser)
  // 2026-11-22 (Laurent): "all Tactical Attachments use batteries just like Flashlights": the Laser Tip too. Its battery is attach.lightCharge as well.
  // 2026-11-28 (Laurent): a sight with battery: true (the Apex Sight) runs on Batteries too; its charge on the gun is attach.sightCharge
  function powered(A, attId) { var d = def(A, attId); return !!d && (isLight(A, attId) || d.slot === 'tactical' || !!d.battery); }
  // Where a powered item keeps its charge on the gun: 'sightCharge' for a sight, 'lightCharge' for the Tactical item; null: no battery
  function chargeKey(A, attId) { return !powered(A, attId) ? null : slotOf(A, attId) === 'sight' ? 'sightCharge' : 'lightCharge'; }
  function put(A, views, id, attach, attId, charge) {
    if (!fits(A, views, id, attId)) return { ok: false, attach: attach, old: null, slot: slotOf(A, attId) };
    var slot = slotOf(A, attId), o = copy(attach, A), old = o[slot] || null, ok = old ? chargeKey(A, old) : null, nk = chargeKey(A, attId);
    var oldCharge = ok ? (o[ok] === undefined ? 1 : o[ok]) : undefined;
    o[slot] = attId;
    if (ok) delete o[ok];
    if (nk) o[nk] = charge === undefined || charge === null ? 1 : charge;
    return { ok: true, attach: o, old: old, slot: slot, oldCharge: oldCharge };
  }
  function take(attach, slot, A) {
    var o = copy(attach, A), id = o[slot] || null, ch;
    delete o[slot];
    var k = id ? (A ? chargeKey(A, id) : slot === 'sight' ? null : 'lightCharge') : null;
    if (k) { ch = o[k] === undefined ? (A ? 1 : undefined) : o[k]; delete o[k]; } // an older save's Laser Tip (or Apex Sight) had no battery: a full one
    return { attach: o, id: id, charge: ch };
  }
  function list(A, attach) { attach = fix(A, attach); return (A.slots || []).map(function (s) { return { slot: s, id: (attach && attach[s]) || null }; }); }

  // ---- What the attachments on a gun change ----
  // Multipliers multiply, magAdd adds (magMul, 2026-11-21: x the gun's own magazine, the Drum Mag), the rest (noise, flash, zoom, flags) take the last item that sets them (slot order).
  var MULS = ['reloadMul', 'recoilMul', 'hipRecoilMul', 'adsMul', 'aimWalkMul', 'spreadMul', 'slugRangeMul', 'shotVol', 'fireIntervalMul', 'aimBloomMul', 'climbMul', 'twinReload']; // shotVol: the shot sound's volume (the Silencer, 2026-11-21)
  // 2026-11-29: fireIntervalMul x the time between rounds (the Booster), aimBloomMul x the firing and moving spread while aimed (the Bracer Stock),
  // climbMul x the climb a string of rounds adds (the Stub Grip), twinReload x the reload time of every second reload (the Twin Clip)
  function mods(A, attach) {
    var o = { magAdd: 0, magMul: 1, reloadMul: 1, recoilMul: 1, hipRecoilMul: 1, adsMul: 1, aimWalkMul: 1, spreadMul: 1, slugRangeMul: 1, shotVol: 1,
      fireIntervalMul: 1, aimBloomMul: 1, climbMul: 1, twinReload: 1,
      noise: null, flash: null, sound: null, zoom: 1, aimZoom: 1, outline: false, laser: false, laserColour: null, light: null, grip: false, dot: null, lowlight: false };
    attach = fix(A, attach);
    (A.slots || []).forEach(function (slot) {
      var d = def(A, attach && attach[slot]); if (!d) return;
      var m = d.mods || {};
      if (m.magAdd) o.magAdd += m.magAdd;
      if (m.magMul) o.magMul *= m.magMul;
      MULS.forEach(function (k) { if (m[k]) o[k] *= m[k]; });
      if (m.noise) o.noise = m.noise;
      if (m.flash) o.flash = m.flash;
      if (m.sound) o.sound = m.sound;
      if (m.zoom) o.zoom = m.zoom;
      if (m.aimZoom) o.aimZoom = m.aimZoom; // 2026-11-21: the whole view magnified while aimed (the Apex Sight); no scope overlay
      if (m.outline) o.outline = true;
      if (m.laser) o.laser = true;
      if (m.laser && d.laserColour !== undefined) o.laserColour = d.laserColour; // 2026-11-29: the Blue and Red Laser Tips
      if (m.lowlight) o.lowlight = true; // 2026-11-29: the Lowlight Scope
      if (m.light) o.light = m.light; // 2026-11-21: a flashlight on the gun (its CONFIG.flashlights.stats id)
      if (d.dot) o.dot = d.dot;
      if (d.grip || d.mount === 'foregrip') o.grip = true;
    });
    return o;
  }
  // The gun's numbers that live in its cfg: magazine size, reload times, aim time, noise, spread. The per-shot ones (recoil, flash, slug range)
  // are read from mods() when a round is fired. cfg is not changed; a new object comes back (the same object when nothing applies).
  function effective(A, cfg, attach) {
    var m = mods(A, attach);
    if (!m.magAdd && m.magMul === 1 && m.reloadMul === 1 && m.adsMul === 1 && !m.noise && m.spreadMul === 1 && m.fireIntervalMul === 1) return cfg;
    var o = {}; for (var k in cfg) o[k] = cfg[k];
    if ((m.magAdd || m.magMul !== 1) && cfg.magSize) o.magSize = Math.round(cfg.magSize * m.magMul) + m.magAdd;
    if (m.reloadMul !== 1) { if (cfg.reloadTime) o.reloadTime = cfg.reloadTime * m.reloadMul; if (cfg.shellTime) o.shellTime = cfg.shellTime * m.reloadMul; }
    if (m.adsMul !== 1 && cfg.adsTime) o.adsTime = cfg.adsTime * m.adsMul;
    if (m.noise) o.noise = m.noise;
    if (m.fireIntervalMul !== 1) { if (cfg.fireInterval) o.fireInterval = cfg.fireInterval * m.fireIntervalMul; if (cfg.burstInterval) o.burstInterval = cfg.burstInterval * m.fireIntervalMul; o.fireCarry = true; } // 2026-11-29: the Booster (fireCarry: CombatRules.fire keeps the faster rate between frames)
    if (m.spreadMul !== 1) { if (cfg.spreadHip) o.spreadHip = cfg.spreadHip * m.spreadMul; if (cfg.spreadAim) o.spreadAim = cfg.spreadAim * m.spreadMul; }
    return o;
  }
  function recoil(A, m, aiming) {
    var k = m.recoilMul * (aiming ? 1 : m.hipRecoilMul), floor = A.recoilFloor || 0;
    return k < floor ? floor : k;
  }
  function aimWalk(C, m) {
    var base = C && C.walkMul !== undefined ? C.walkMul : 1, k = base * (m ? m.aimWalkMul : 1);
    return k > 1 ? 1 : k;
  }
  function zoomFov(aimFov, zoom) {
    if (!zoom || zoom <= 1) return aimFov;
    var r = Math.PI / 180;
    return 2 * Math.atan(Math.tan(aimFov * r / 2) / zoom) / r;
  }
  function twinCfg(cfg, m) { if (!m || !(m.twinReload < 1) || !cfg.reloadTime || cfg.reloadMode === 'shell') return cfg; var o = {}; for (var k in cfg) o[k] = cfg[k]; o.reloadTime = cfg.reloadTime * m.twinReload; return o; }
  function twinNext(fast, m) { return !!(m && m.twinReload < 1) && !fast; }
  function summary(A, attId) { var d = def(A, attId); return d && d.text ? d.text : ''; }
  return { hasSlots: hasSlots, mount: mount, slotOf: slotOf, fits: fits, put: put, take: take, list: list, copy: copy, fix: fix, slotOpen: slotOpen, isLight: isLight, powered: powered, chargeKey: chargeKey,
    mods: mods, effective: effective, recoil: recoil, twinCfg: twinCfg, twinNext: twinNext, aimWalk: aimWalk, zoomFov: zoomFov, summary: summary };
})();
