// World flags store (2026-11-20, Laurent; world-flags-plan.md W2). The only file that reads and writes the player's flags.
// Until the HUB save file exists (Laurent: "When we design the HUB, we'll make a save file system") they live in this
// browser's localStorage under CONFIG-free key 'dto.worldFlags' as { id: true }. Changes show on the next map load only.
// Until quests exist they are set from the debug panel only (R960).
//
// WorldFlags.list()            ids that are on, for this load
// WorldFlags.isOn(id)
// WorldFlags.set(id, on)       saved at once; seen on the next map load (the quest system calls this later)
// WorldFlags.clear()           all off
// WorldFlags.fromAddress()     true when ?flags=a,b in the address decides this load (tests; not saved, ?flags= = none)
var WorldFlags = (function () {
  var KEY = 'dto.worldFlags', mem = null;
  function addr() {
    if (typeof location === 'undefined') return null;
    var m = /[?&]flags=([^&#]*)/.exec(location.search || '');
    if (!m) return null;
    var o = {}; decodeURIComponent(m[1]).split(',').forEach(function (k) { k = k.trim(); if (k) o[k] = true; });
    return o;
  }
  // 2026-11-20 (HUB H2): with a save in use, its flags are the stored ones (save.js); a tab with no save keeps the old key
  function fromSave() { return typeof Save !== 'undefined' && Save.current() ? Save.current() : null; }
  function stored() {
    var sv = fromSave(); if (sv) { if (!sv.flags) sv.flags = {}; return sv.flags; }
    if (mem) return mem;
    mem = {};
    try { var v = JSON.parse(localStorage.getItem(KEY) || '{}'); if (v && typeof v === 'object') Object.keys(v).forEach(function (k) { if (v[k]) mem[k] = true; }); } catch (e) {}
    return mem;
  }
  function save() { if (fromSave()) { Save.write(); return; } try { localStorage.setItem(KEY, JSON.stringify(mem || {})); } catch (e) {} }
  function current() { return addr() || stored(); }
  function list() { return Object.keys(current()).sort(); }
  function isOn(id) { return !!current()[id]; }
  function set(id, on) { var m = stored(); if (on) m[String(id)] = true; else delete m[String(id)]; save(); }
  function clear() { var sv = fromSave(); if (sv) sv.flags = {}; else mem = {}; save(); }

  // Debug panel, "World flags" group (index.html #dbgFlags): one tick box per flag the loaded map names, then reload
  function panel() {
    var box = typeof document !== 'undefined' && document.getElementById('dbgFlags');
    if (!box || typeof MapLoader === 'undefined') return;
    var info = MapLoader.flags ? MapLoader.flags() : null, html = [];
    var flags = info ? info.declared.slice() : [];
    (info ? info.used : []).forEach(function (k) { if (!flags.some(function (f) { return f.id === k; })) flags.push({ id: k, label: k + ' (not declared)' }); });
    if (!flags.length) html.push('<div class="dbgHint">This map uses no world flags.</div>');
    flags.forEach(function (f) {
      html.push('<label><input type="checkbox" data-flag="' + String(f.id).replace(/"/g, '') + '"' + (stored()[f.id] ? ' checked' : '') + '> ' +
        String(f.label || f.id).replace(/</g, '&lt;') + '</label>');
    });
    if (info) html.push('<div class="dbgHint">On this load: ' + (info.on.length ? info.on.join(', ') : 'none') + (addr() ? ' (from ?flags= in the address)' : '') +
      '. ' + info.removed + ' left out, ' + info.changed + ' changed. Changes show on the next load.</div>');
    html.push('<button id="dbgFlagsReload" type="button">Reload map with these flags</button> <button id="dbgFlagsClear" type="button">Clear all flags</button>');
    box.innerHTML = html.join('');
    Array.prototype.forEach.call(box.querySelectorAll('input[data-flag]'), function (cb) {
      cb.addEventListener('change', function () { set(cb.getAttribute('data-flag'), cb.checked); });
    });
    function reload() { // drop ?flags= so the saved flags decide the next load
      var q = (location.search || '').replace(/^\?/, '').split('&').filter(function (p) { return p && !/^flags=/.test(p); });
      location.href = location.pathname + (q.length ? '?' + q.join('&') : '');
    }
    document.getElementById('dbgFlagsReload').addEventListener('click', reload);
    document.getElementById('dbgFlagsClear').addEventListener('click', function () { clear(); panel(); });
  }
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', panel); else setTimeout(panel, 0);
  }

  return { list: list, isOn: isOn, set: set, clear: clear, fromAddress: function () { return !!addr(); }, panel: panel, KEY: KEY };
})();
