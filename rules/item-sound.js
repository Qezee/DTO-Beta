// Item sounds (2026-11-25, Laurent: "a unique sound effect for each item/item type for when a player picks it up, moves it
// from a grid space to another or opens its dossier tab"; one placeholder per category for now, some exceptions).
// Pure rules: which sound group an item belongs to and the recording keys to look for, most specific first.
// Settings: CONFIG.audio.itemSounds (S). Playback: Sfx.item(event, it) in sfx.js.
//   ItemSoundRules.group(S, it)   -> its group (one of Laurent's recordings): S.items[item id] (an exception), else
//                                    S.weapons[weapon family], else S.cats[category], else S.cats.unknown
//   ItemSoundRules.keys(S, it)    -> the names a recording can have, most specific first: the item's own id, its group.
//                                    A recording file is <key>-<event>[-n].mp3 or <key>[-n].mp3 (every event) in assets/audio/items/
//   ItemSoundRules.id(it)         -> the item's own id (it.item for named loot, the weapon id, ammo family, med kind...)
var ItemSoundRules = (function () {
  function id(it) {
    if (!it) return '';
    if (it.kind === 'weapon') return it.weapon || '';
    if (it.kind === 'ammo') return it.family ? it.family + 'Ammo' : '';
    if (it.kind === 'med') return it.item || (it.med ? it.med + 'Med' : '');
    if (it.kind === 'key') return 'keycard';
    return it.item || it.id || '';
  }
  function family(it) {
    if (!it || it.kind !== 'weapon' || typeof CONFIG === 'undefined' || !CONFIG.weapons[it.weapon]) return '';
    return CONFIG.weapons[it.weapon].family || '';
  }
  function cat(it) { return (it && (it.cat || it.kind)) || 'unknown'; }
  function group(S, it) {
    if (!it) return (S.cats && S.cats.unknown) || Object.keys(S.groups)[0];
    var own = S.items && S.items[id(it)]; if (own && S.groups[own]) return own;
    var fam = S.weapons && S.weapons[family(it)]; if (fam && S.groups[fam]) return fam;
    var c = S.cats && S.cats[cat(it)]; if (c && S.groups[c]) return c;
    return (S.cats && S.cats.unknown) || Object.keys(S.groups)[0];
  }
  function keys(S, it) {
    var out = [];
    [id(it), group(S, it)].forEach(function (k) { if (k && out.indexOf(k) < 0) out.push(k); });
    return out;
  }
  return { id: id, group: group, keys: keys, cat: cat };
})();

// Container sounds (2026-11-25, Laurent: "the same as the item sounds but for each container type"). Settings:
// CONFIG.audio.containerSounds (S). Playback: Sfx.boxOpen / boxClose / rummage(type) in sfx.js.
//   ContainerSoundRules.type(b)      -> a container's type (b: a Loot box or its def; a corpse is pirateBody; no type = locker,
//                                       as loot.js reads it)
//   ContainerSoundRules.group(S, t)  -> its group: S.types[t], else S.fallback
//   ContainerSoundRules.keys(S, t)   -> recording names, most specific first: the type itself, then its group
var ContainerSoundRules = (function () {
  function type(b) {
    if (!b) return '';
    if (typeof b === 'string') return b;
    var d = b.def || b;
    if (b.corpse && !d.type) return 'pirateBody';
    return d.type || 'locker';
  }
  function group(S, t) {
    var g = S.types && S.types[type(t)];
    return g && S.groups[g] ? g : S.fallback;
  }
  function keys(S, t) {
    var out = [];
    [type(t), group(S, t)].forEach(function (k) { if (k && out.indexOf(k) < 0) out.push(k); });
    return out;
  }
  return { type: type, group: group, keys: keys };
})();
