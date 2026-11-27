// HelmetRules (2026-11-21, Laurent, helmets-build-plan.md, R1105 to R1111): helmets and the Welder Mask. Pure: no DOM, no Three.js.
//   HelmetRules.stats(H, id)                    -> CONFIG.helmets.stats[id] or null
//   HelmetRules.slotOf(H, id)                   -> 'helmet' | 'mask' | null (2026-11-26: both go in the one HEADGEAR slot)
//   HelmetRules.cover(H, helmetId, faceId)      -> { skull, face, faceCovered, muffle, visor, mount }
//        skull / face: Armour Level over that part of the head (the higher of helmet and mask); faceCovered: no smoking, no drinking;
//        muffle: the EVA Helmet's hearing; visor: the piece whose visor edge shows on screen (or null); mount: where the head light
//        sits: 'helmet', 'face' (the Welder Mask, no helmet) or null (the FLASHLIGHT slot, loose on the head)
//   HelmetRules.zone(fx, fz, tx, tz, sx, sz, arcDeg) -> 'face' | 'skull': the head part a hit lands on. (fx, fz) where the target
//        faces, (tx, tz) the target, (sx, sz) where the shot came from. Within arcDeg of straight ahead = face; no source = skull
//   HelmetRules.headLevel(cover, zone)          -> Armour Level of that part (0 = bare: a head hit ignores armour, as before)
//   HelmetRules.canMask(H, helmetId, maskId)    -> '' when that mask can go on that helmet, otherwise why not ('visor': the helmet
//        covers the face, R1530; 'notMask', 'notHelmet')
//   HelmetRules.parts(H, worn)                  -> { helmet, mask } ids of a HEADGEAR item: a helmet with or without its mask
//        (worn.mask), or a mask worn alone (helmet null)
//   HelmetRules.coverOf(H, worn)                -> cover() of that HEADGEAR item
//   HelmetRules.label(it)                       -> the item's name, with its mask (", with Welder Mask") as a gun shows its attachments
var HelmetRules = (function () {
  function stats(H, id) { return (id && H && H.stats && H.stats[id]) || null; }
  function slotOf(H, id) { var s = stats(H, id); return s ? s.slot : null; }
  function cover(H, helmetId, faceId) {
    var h = stats(H, helmetId), f = stats(H, faceId);
    var skull = Math.max(h ? h.skull || 0 : 0, f ? f.skull || 0 : 0), face = Math.max(h ? h.face || 0 : 0, f ? f.face || 0 : 0);
    var hFace = !!(h && h.face > 0), fFace = !!(f && f.face > 0);
    return {
      skull: skull, face: face, faceCovered: hFace || fFace, muffle: !!((h && h.muffle) || (f && f.muffle)),
      visor: hFace ? helmetId : fFace ? faceId : null,
      mount: h ? 'helmet' : f ? 'face' : null
    };
  }
  function zone(fx, fz, tx, tz, sx, sz, arcDeg) {
    if (sx === undefined || sx === null || !isFinite(sx) || !isFinite(sz)) return 'skull';
    var dx = sx - tx, dz = sz - tz, d = Math.sqrt(dx * dx + dz * dz), fl = Math.sqrt(fx * fx + fz * fz);
    if (d < 1e-6 || fl < 1e-6) return 'skull';
    var cos = (dx * fx + dz * fz) / (d * fl);
    return cos >= Math.cos((arcDeg === undefined ? 70 : arcDeg) * Math.PI / 180) ? 'face' : 'skull';
  }
  function headLevel(cv, z) { return !cv ? 0 : z === 'face' ? cv.face : cv.skull; }
  function canMask(H, helmetId, maskId) {
    var h = stats(H, helmetId), m = stats(H, maskId);
    if (!m || m.slot !== 'mask') return 'notMask';
    if (!h || h.slot !== 'helmet') return 'notHelmet';
    if (h.face > 0) return 'visor';
    return '';
  }
  function parts(H, worn) {
    var id = worn && worn.item;
    if (slotOf(H, id) === 'mask') return { helmet: null, mask: id };
    if (slotOf(H, id) === 'helmet') return { helmet: id, mask: worn.mask && slotOf(H, worn.mask.item) === 'mask' ? worn.mask.item : null };
    return { helmet: null, mask: null };
  }
  function coverOf(H, worn) { var p = parts(H, worn); return cover(H, p.helmet, p.mask); }
  function label(it) { return !it ? '' : it.mask ? it.name + ', with ' + it.mask.name : it.name; }
  return { stats: stats, slotOf: slotOf, cover: cover, zone: zone, headLevel: headLevel, canMask: canMask, parts: parts, coverOf: coverOf, label: label };
})();
