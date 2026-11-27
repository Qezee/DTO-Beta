// Item tags (2026-11-21, Laurent; R1037 to R1040): coloured dots the player puts on an item TYPE (tag one Toolbox, every Toolbox
// shows it) from the Dossier, shown on the item's tile wherever it is drawn in a grid (inventory, stash, containers, the TRADERS
// tab), never on loose loot. Several dots per type; picking a dot again removes it. Pure rules here; ItemTags (item-tags.js)
// keeps the store (the save's `tags`, or the browser for a test run) and draws the dots.
//   TagRules.colours(T, palettes) -> [{ id, hex, name }] in CONFIG.inventory.tags.colours order, hex read from the UI palettes
//   TagRules.key(it)              -> the item type's key (also the Dossier's description key)
//   TagRules.list(store, it)      -> the colour ids on its type, in colour order
//   TagRules.toggle(store, it, id, T) -> the new list (store changed in place; an empty list is deleted)
var TagRules = (function () {
  function colours(T, pal) {
    return T.colours.map(function (c) { var p = pal[c.palette] || {}; return { id: c.id, hex: p[c.slot] || '#888888', name: c.name }; });
  }
  function key(it) {
    if (!it) return '';
    if (it.kind === 'weapon') return 'weapon:' + it.weapon;
    if (it.kind === 'med') return 'med:' + it.rarity + ':' + it.med;
    if (it.kind === 'ammo') return 'ammo:' + it.family + (it.variant ? ':' + it.variant : '');
    if (it.kind === 'key') return it.unique || 'key:' + (it.level || 1);
    return it.item || it.id || '';
  }
  function order(T, ids) { var all = T.colours.map(function (c) { return c.id; }); return ids.filter(function (i) { return all.indexOf(i) >= 0; }).sort(function (a, b) { return all.indexOf(a) - all.indexOf(b); }); }
  function list(store, it, T) { var k = key(it), l = (store && k && store[k]) || []; return T ? order(T, l) : l.slice(); }
  function toggle(store, it, id, T) {
    var k = key(it); if (!k) return [];
    var l = (store[k] || []).slice(), i = l.indexOf(id);
    if (i >= 0) l.splice(i, 1); else l.push(id);
    l = order(T, l);
    if (l.length) store[k] = l; else delete store[k];
    return l.slice();
  }
  return { colours: colours, key: key, list: list, toggle: toggle };
})();
