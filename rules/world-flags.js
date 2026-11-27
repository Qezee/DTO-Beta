// World flags (2026-11-20, Laurent; plan world-flags-plan.md, R958 to R960): map elements that depend on quest flags,
// applied on the next map load only. No drawing here, so it can be tested.
//
// A flag is a name that is on or off for the player's game (all off at the start). In the map file (BluuPrints):
//   map.flags: [{ id, label, notes }]          the flags this map uses (label: BluuPrints and the debug panel only, R958)
//   on any element of any list (spaces, doors, walls and their wall doors, props, containers, ammo, hazards, platforms,
//   stairs, railings, shafts, elevators, fuseboxes, ...):
//     onlyWhen: 'id' or ['id', ...]          left out unless every listed flag is on
//     goneWhen: 'id' or ['id', ...]          left out once every listed flag is on
//     changes:  [{ when: 'id' or [...], set: { field: value } }]   once every flag in `when` is on, these fields are set,
//                                              in order; a value of null (or false for a tick box) removes the field
//
// WorldFlagRules.apply(map, on)      on: list of flag ids that are on (or { id: true }). Gives { map, warnings, removed, changed }:
//                                     a copy of the map for this load. The map passed in is never changed.
// WorldFlagRules.used(map)           every flag id the map's elements name, sorted
// WorldFlagRules.check(map)          warnings that do not depend on which flags are on (flags used but not declared)
// WorldFlagRules.conditional(el)     true when an element has onlyWhen, goneWhen or changes
var WorldFlagRules = (function () {
  var SKIP = { flags: 1, floors: 1, sectors: 1, zones: 1, rules: 1 }; // lists that are not map elements
  var META = ['onlyWhen', 'goneWhen', 'changes'];

  function ids(v) { return v == null || v === '' ? [] : (Array.isArray(v) ? v : [v]).filter(function (x) { return x != null && x !== ''; }).map(String); }
  function onSet(on) {
    var s = {};
    if (Array.isArray(on)) on.forEach(function (k) { s[String(k)] = true; });
    else if (on && typeof on === 'object') Object.keys(on).forEach(function (k) { if (on[k]) s[k] = true; });
    return s;
  }
  function all(list, s) { return list.length > 0 && list.every(function (k) { return !!s[k]; }); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function conditional(el) { return !!el && (ids(el.onlyWhen).length > 0 || ids(el.goneWhen).length > 0 || (Array.isArray(el.changes) && el.changes.length > 0)); }
  var ONE = { spaces: 'space', doors: 'door', 'wall doors': 'wall door', fuseboxes: 'fusebox', props: 'prop', containers: 'container', stairs: 'stair', railings: 'railing', shafts: 'shaft', elevators: 'elevator', hazards: 'hazard', platforms: 'platform', walls: 'wall' };
  function name(listName, el) { return (ONE[listName] || listName) + ' ' + (el.id != null ? el.id : '?') + (el.label ? ' (' + el.label + ')' : ''); }

  // Every element list in the map, with wall doors inside walls: [{ list, path, owner }]
  function lists(map) {
    var out = [];
    Object.keys(map || {}).forEach(function (k) {
      var v = map[k];
      if (SKIP[k] || !Array.isArray(v) || !v.some(function (e) { return e && typeof e === 'object' && !Array.isArray(e); })) return;
      out.push({ key: k, arr: v });
      if (k === 'walls') v.forEach(function (w) { if (w && Array.isArray(w.doors)) out.push({ key: 'wall doors', arr: w.doors, wall: w }); });
    });
    return out;
  }

  function used(map) {
    var s = {};
    lists(map).forEach(function (L) {
      L.arr.forEach(function (el) {
        if (!el || typeof el !== 'object') return;
        ids(el.onlyWhen).concat(ids(el.goneWhen)).forEach(function (k) { s[k] = true; });
        (Array.isArray(el.changes) ? el.changes : []).forEach(function (c) { ids(c && c.when).forEach(function (k) { s[k] = true; }); });
      });
    });
    return Object.keys(s).sort();
  }

  function declared(map) {
    var s = {};
    (Array.isArray(map && map.flags) ? map.flags : []).forEach(function (f) { if (f && f.id != null) s[String(f.id)] = true; });
    return s;
  }

  function check(map) {
    var d = declared(map);
    return used(map).filter(function (k) { return !d[k]; }).map(function (k) { return 'flag "' + k + '" is used but not in the map\'s Flags list (a typo or a rename?)'; });
  }

  // Elements that must never be left out: the airlocks and exits (the raid needs a way in and out)
  function vital(listName, el) { return (listName === 'doors' || listName === 'wall doors') && (!!el.exit || !!el.airlockSet); }

  function apply(map, on) {
    var s = onSet(on), out = clone(map || {}), warnings = check(map || {}), removed = [], changed = [];
    lists(out).forEach(function (L) {
      var keep = [];
      L.arr.forEach(function (el) {
        if (!el || typeof el !== 'object') { keep.push(el); return; }
        var only = ids(el.onlyWhen), gone = ids(el.goneWhen);
        var out1 = (only.length && !all(only, s)) || (gone.length && all(gone, s));
        if (out1 && vital(L.key, el)) {
          warnings.push(name(L.key, el) + ' is an airlock or exit: kept although its flags would leave it out');
          out1 = false;
        }
        if (out1) { removed.push({ list: L.key, id: el.id }); return; }
        if (Array.isArray(el.changes)) el.changes.forEach(function (c) {
          if (!c || !c.set || typeof c.set !== 'object' || !all(ids(c.when), s)) return;
          Object.keys(c.set).forEach(function (f) {
            if (META.indexOf(f) >= 0 || f === 'id') { warnings.push(name(L.key, el) + ': a change cannot set "' + f + '"'); return; }
            var v = c.set[f];
            if (v === null || v === false) delete el[f]; else el[f] = clone(v);
          });
          changed.push({ list: L.key, id: el.id, when: ids(c.when) });
        });
        META.forEach(function (f) { delete el[f]; });
        keep.push(el);
      });
      L.arr.length = 0; Array.prototype.push.apply(L.arr, keep);
    });

    // Things that lean on a space that is now left out
    var gone = {};
    removed.forEach(function (r) { if (r.list === 'spaces') gone[r.id] = true; });
    if (Object.keys(gone).length) {
      if (Array.isArray(out.doors)) out.doors = out.doors.filter(function (d) {
        var lost = (d.a != null && gone[d.a]) || (d.b != null && gone[d.b]);
        if (!lost) return true;
        if (vital('doors', d)) { warnings.push(name('doors', d) + ' leads into a space that is left out, but it is an airlock or exit: kept'); return true; }
        warnings.push(name('doors', d) + ' left out with the space it leads into');
        removed.push({ list: 'doors', id: d.id });
        return false;
      });
      if (Array.isArray(out.fuseboxes)) out.fuseboxes.forEach(function (f) {
        if (f.space != null && gone[f.space]) warnings.push(name('fuseboxes', f) + ' belongs to a space that is left out');
      });
    }
    return { map: out, warnings: warnings, removed: removed, changed: changed };
  }

  return { apply: apply, used: used, check: check, conditional: conditional, ids: ids };
})();
