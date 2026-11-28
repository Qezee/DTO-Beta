// Map objectives (2026-11-23, Laurent R1394 to R1397): quest objectives marked in BluuPrints, kept in the map file.
// No graphics; shared by the game, BluuPrints and Bounty.
//
// Map file:
//   objectives: [{ id, kind, label, tool?, time? }]          the map's list (Map settings in BluuPrints)
//     kind 'repair': hold Interact at each of its props with `tool` in your inventory for `time` s (tool '' = no tool)
//     kind 'mark':   a Light Stick that comes to rest in each of its rooms
//     kind 'fetch':  the rooms where the quest item can spawn
//   props[].objectives  = [objective ids]   the props of a repair objective
//   spaces[].objectives = [objective ids]   the rooms of a mark or fetch objective
//
// A quest goal names one: { kind: 'repair', map: 'test-map', objective: 'waterTank', text } and the game fills in
// props (or rooms), tool, time and label from the map when it reads the quest (resolveDefs). The goal's own text, item,
// count stay. A goal with no objective works as before (props / rooms written in the goal).
var ObjectiveRules = (function () {
  var KINDS = [
    { id: 'repair', label: 'Repair props', on: 'props' },
    { id: 'mark', label: 'Mark rooms (Light Stick)', on: 'spaces' },
    { id: 'fetch', label: 'Fetch item rooms', on: 'spaces' }
  ];
  var DEFAULT_TOOL = 'upgrade:multitool', DEFAULT_TIME = 5; // R1396: picked per objective, Multitool by default

  function kindOf(id) { return KINDS.filter(function (k) { return k.id === id; })[0] || null; }
  function list(map) { return Array.isArray(map && map.objectives) ? map.objectives : []; }
  function idsOf(o) { return Array.isArray(o && o.objectives) ? o.objectives : []; }
  function find(map, id) { return list(map).filter(function (q) { return q.id === id; })[0] || null; }

  // Every objective of a map with its props and rooms: { id: { id, kind, label, tool, time, props: [], rooms: [] } }
  function resolve(map) {
    var out = {};
    list(map).forEach(function (q) {
      if (!q || !q.id) return;
      var o = { id: q.id, kind: q.kind, label: q.label || q.id, props: [], rooms: [] };
      if (q.kind === 'repair') { o.tool = q.tool === undefined ? DEFAULT_TOOL : q.tool; o.time = q.time > 0 ? q.time : DEFAULT_TIME; }
      out[q.id] = o;
    });
    ((map && map.props) || []).forEach(function (p) { idsOf(p).forEach(function (id) { if (out[id] && out[id].kind === 'repair') out[id].props.push(p.id); }); });
    ((map && map.spaces) || []).forEach(function (s) { idsOf(s).forEach(function (id) { if (out[id] && out[id].kind !== 'repair') out[id].rooms.push(s.id); }); });
    return out;
  }

  // One goal with its objective filled in from objs (resolve's result); the goal itself is not changed
  function fillGoal(g, objs) {
    if (!g || !g.objective) return g;
    var o = objs && objs[g.objective], c = {};
    Object.keys(g).forEach(function (k) { c[k] = g[k]; });
    if (!o) { c.missing = true; if (c.kind === 'repair') c.props = []; else c.rooms = []; return c; }
    if (o.kind === 'repair') { c.props = g.nth != null ? o.props.slice(g.nth, g.nth + 1) : o.props.slice(); c.tool = o.tool; c.time = o.time; c.label = o.label; } // nth (2026-11-28): one machine of the objective, a subtask each
    else c.rooms = o.rooms.slice();
    return c;
  }
  // Quest definitions with every objective goal filled. objsOf(mapFile) -> resolve(map) or null (map not readable).
  // Definitions with no objective goal are returned as they are.
  function resolveDefs(defs, objsOf) {
    return (defs || []).map(function (d) {
      if (!d || !(d.goals || []).some(function (g) { return g && g.objective; })) return d;
      var c = {}; Object.keys(d).forEach(function (k) { c[k] = d[k]; });
      c.goals = d.goals.map(function (g) { return g && g.objective ? fillGoal(g, objsOf ? objsOf(g.map) : null) : g; });
      return c;
    });
  }

  // Problems for BluuPrints' checks and the console: an empty objective, a mark that points nowhere, a kind on the wrong element
  function check(map) {
    var w = [], R = resolve(map), seen = {};
    list(map).forEach(function (q) {
      if (!q || !q.id) { w.push('an objective has no id'); return; }
      if (seen[q.id]) w.push('objective ' + q.id + ' is listed twice'); seen[q.id] = true;
      if (!kindOf(q.kind)) w.push('objective ' + q.id + ' has an unknown kind "' + q.kind + '"');
      var o = R[q.id];
      if (o && kindOf(q.kind) && !(q.kind === 'repair' ? o.props.length : o.rooms.length))
        w.push('objective "' + (q.label || q.id) + '" has no ' + (q.kind === 'repair' ? 'props' : 'rooms') + ' yet');
    });
    [['props', 'prop'], ['spaces', 'room']].forEach(function (L) {
      ((map && map[L[0]]) || []).forEach(function (e) {
        idsOf(e).forEach(function (id) {
          var q = find(map, id);
          if (!q) w.push(L[1] + ' ' + e.id + ' is marked for objective ' + id + ', which is not in the map\'s list');
          else if ((q.kind === 'repair') !== (L[0] === 'props')) w.push(L[1] + ' ' + e.id + ' cannot be part of ' + q.kind + ' objective ' + id);
        });
      });
    });
    return w;
  }

  // BluuPrints: rename (to = new id) or delete (to = null) an objective everywhere it is used
  function rename(map, from, to) {
    var n = 0;
    ['props', 'spaces'].forEach(function (L) {
      ((map && map[L]) || []).forEach(function (e) {
        var ids = idsOf(e), i = ids.indexOf(from); if (i < 0) return;
        n++;
        if (to && ids.indexOf(to) < 0) ids[i] = to; else ids.splice(i, 1);
        if (!ids.length) delete e.objectives;
      });
    });
    return n;
  }
  function uses(map, id) {
    var n = 0; ['props', 'spaces'].forEach(function (L) { ((map && map[L]) || []).forEach(function (e) { if (idsOf(e).indexOf(id) >= 0) n++; }); });
    return n;
  }
  // A new id from a label: "Water Tank" -> "waterTank", made unique on the map
  function newId(map, label) {
    var base = String(label || 'objective').replace(/[^A-Za-z0-9]+/g, ' ').trim().split(' ').map(function (w, i) {
      return i ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : w.toLowerCase();
    }).join('') || 'objective';
    var id = base, n = 2; while (find(map, id)) id = base + n++;
    return id;
  }
  // Toggle membership of an element (prop or space) in an objective
  function toggle(e, id, on) {
    var ids = idsOf(e).slice(), i = ids.indexOf(id);
    if (on && i < 0) ids.push(id); else if (!on && i >= 0) ids.splice(i, 1);
    if (ids.length) e.objectives = ids; else delete e.objectives;
  }

  return { KINDS: KINDS, DEFAULT_TOOL: DEFAULT_TOOL, DEFAULT_TIME: DEFAULT_TIME, kindOf: kindOf, list: list, find: find, idsOf: idsOf,
    resolve: resolve, fillGoal: fillGoal, resolveDefs: resolveDefs, check: check, rename: rename, uses: uses, newId: newId, toggle: toggle };
})();
