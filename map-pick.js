// 2026-11-19 (Laurent): the map selector on the main menu, to test the BluuPrints maps.
// Lists every .json in levels/maps/ (run.sh serves that folder at maps/, with a file listing) and reloads the
// game page with ?map=<name>. The other address settings stay (?fresh=1 and so on), except ?start=N, which
// belongs to one map. Mouse: pick from the list (loads at once). Controller: < and > step the list, LOAD loads.
var MapPick = (function () {
  function $(id) { return document.getElementById(id); }
  var SHIP = 'ship'; // ?map=ship: the cycle 1 ship (map-loader.js)

  function addressMap() {
    var m = /[?&]map=([^&#]+)/.exec(location.search || '');
    return m ? decodeURIComponent(m[1]).replace(/\.json$/, '') : ((CONFIG.level && CONFIG.level.defaultMap) || SHIP);
  }
  function defaultMap() { return (CONFIG.level && CONFIG.level.defaultMap) || SHIP; }
  function demo() { return !!(CONFIG.build && CONFIG.build.demo); } // 2026-11-26: the demo lists the final maps only

  // 2026-11-19 (Laurent): the final, up-to-date maps (CONFIG.level.finalMaps) come first, in their own colour, with a button each
  function finals() { return (CONFIG.level && CONFIG.level.finalMaps) || []; }
  function finalOf(name) { return finals().filter(function (f) { return f.file === name; })[0] || null; }
  function label(name) {
    if (name === SHIP) return 'ship (cycle 1 ship)';
    var f = finalOf(name), d = name === defaultMap() ? ' (default)' : '';
    if (demo()) return f ? f.name.toUpperCase() : name;
    return f ? f.name.toUpperCase() + '  FINAL' + d : name + d;
  }

  // The address for a map: keeps the other settings, drops map and start
  function urlFor(name) {
    var keep = (location.search || '').replace(/^\?/, '').split('&').filter(function (p) {
      return p && !/^(map|start)=/.test(p);
    });
    if (name !== defaultMap()) keep.unshift('map=' + encodeURIComponent(name));
    return location.pathname + (keep.length ? '?' + keep.join('&') : '');
  }
  function load(name) { if (name) location.href = urlFor(name); }

  // The file names in the server's listing of maps/ (skips macOS "._" copies and anything not .json)
  function namesFrom(html) {
    var out = [], re = /href="([^"]+)"/g, m;
    while ((m = re.exec(html))) {
      var f = decodeURIComponent(m[1]);
      if (/^[^./][^/]*\.json$/.test(f)) out.push(f.replace(/\.json$/, ''));
    }
    return out;
  }

  var sel = null, note = null, current = null;
  // 2026-11-22 walkable HUB: with the ship loaded, the list shows the map you last raided (the terminal's START RAID goes there)
  function shownPick() {
    var hm = CONFIG.hubWalk && CONFIG.hubWalk.map, last = null;
    if (!hm || current !== hm) return current;
    try { last = localStorage.getItem('dto.raidMap'); } catch (e) {}
    return last && last !== hm ? last : defaultMap();
  }

  // names: the files the server lists. The final maps go in their own group on top (only the ones that exist, once the
  // listing is in; before it, all of them), the rest below in name order, then the ship.
  function fill(names) {
    var have = names.length ? names : finals().map(function (f) { return f.file; });
    var top = finals().map(function (f) { return f.file; }).filter(function (n) { return have.indexOf(n) >= 0; });
    var rest = names.filter(function (n) { return top.indexOf(n) < 0; }).sort();
    if (top.indexOf(current) < 0 && rest.indexOf(current) < 0 && current !== SHIP) rest.unshift(current);
    if (demo()) rest = []; else rest.push(SHIP);
    sel.innerHTML = '';
    [['FINAL MAPS', top, 'mapFinal'], ['TEST MAPS', rest, '']].forEach(function (grp) {
      if (!grp[1].length) return;
      var g = document.createElement('optgroup'); g.label = grp[0]; if (grp[2]) g.className = grp[2];
      grp[1].forEach(function (n) {
        var o = document.createElement('option'); o.value = n; o.textContent = label(n);
        if (grp[2]) o.className = grp[2];
        if (n === shownPick()) o.selected = true;
        g.appendChild(o);
      });
      sel.appendChild(g);
    });
    quick(top);
    sync();
  }
  // The quick buttons under the list: one per final map, the one being played lit
  function quick(top) {
    var row = $('mapFinalRow'); if (!row) return;
    row.innerHTML = top.length && !demo() ? '<span class="mapName">FINAL</span>' : '';
    top.forEach(function (n) {
      var b = document.createElement('button'), f = finalOf(n);
      b.textContent = f.name.toUpperCase(); b.title = 'Reload the game on ' + f.name + ' (' + n + '.json, the final version)';
      if (n === current) b.classList.add('mapOn');
      b.onclick = function () { if (n !== current) load(n); };
      row.appendChild(b);
    });
  }
  function sync() { // LOAD is lit only when the pick is not the map being played; the list shows the final colour on a final map
    var btn = $('mapLoadBtn'); if (btn) btn.classList.toggle('mapDirty', sel.value !== current);
    sel.classList.toggle('mapFinal', !!finalOf(sel.value));
  }
  function step(d) {
    var n = sel.options.length; if (!n) return;
    sel.selectedIndex = (sel.selectedIndex + d + n) % n; sync();
  }

  function build() {
    var menu = $('menu'), start = $('startBtn');
    if (!menu || !start || $('mapPick')) return;
    current = addressMap();
    var row = document.createElement('div'); row.id = 'mapRow';
    row.innerHTML = '<span class="mapName">MAP</span>' +
      '<button id="mapPrev" title="Previous map">&lt;</button>' +
      '<select id="mapPick" title="Pick a map: the game reloads on it"></select>' +
      '<button id="mapNext" title="Next map">&gt;</button>' +
      '<button id="mapLoadBtn" title="Reload the game on the picked map">LOAD</button>';
    var fin = document.createElement('div'); fin.id = 'mapFinalRow';
    fin.style.setProperty('--final', (CONFIG.level && CONFIG.level.finalColour) || '#6fd8c8');
    row.style.setProperty('--final', (CONFIG.level && CONFIG.level.finalColour) || '#6fd8c8');
    note = document.createElement('div'); note.id = 'mapNote'; note.className = 'note';
    start.parentNode.insertBefore(row, start.nextSibling);
    row.parentNode.insertBefore(fin, row.nextSibling);
    fin.parentNode.insertBefore(note, fin.nextSibling);
    sel = $('mapPick');
    $('mapPrev').onclick = function () { step(-1); };
    $('mapNext').onclick = function () { step(1); };
    $('mapLoadBtn').onclick = function () { if (sel.value !== current) load(sel.value); };
    sel.onchange = function () { sync(); load(sel.value); };
    // keys typed in the list must not reach the game's keyboard handlers
    sel.addEventListener('keydown', function (e) { e.stopPropagation(); });

    var err = typeof MapLoader !== 'undefined' && MapLoader.error && MapLoader.error();
    note.textContent = err ? 'The map "' + current + '" did not load (see the console): this is the cycle 1 ship.' : '';
    fill([]);
    if (demo()) return; // the demo has no server listing: the final maps are the list
    try {
      var xhr = new XMLHttpRequest();
      xhr.open('GET', 'maps/?v=' + Date.now(), true);
      xhr.onload = function () {
        var names = xhr.status === 200 ? namesFrom(xhr.responseText) : [];
        if (names.length) fill(names);
        else if (!err) note.textContent = 'No map list: start the game with run.sh to list the BluuPrints maps.';
      };
      xhr.onerror = function () { if (!err) note.textContent = 'No map list: start the game with run.sh to list the BluuPrints maps.'; };
      xhr.send(null);
    } catch (e) { /* file:// pages can't list the folder */ }
  }

  build();
  return { current: function () { return current; }, urlFor: urlFor, load: load, namesFrom: namesFrom };
})();
