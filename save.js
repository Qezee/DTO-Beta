// Save slots in this browser (HUB menu H2, 2026-11-20, Laurent; R967, R988; hub-menu-plan.md). The only file that reads and
// writes saves. Shape and checks: rules/save.js. Loaded right after config.js and the rules, before world-flags.js, because
// the world flags of the save in use decide how the map is built when the page loads.
//
// Each browser tab plays one slot at a time (sessionStorage), so picking another slot reloads the page (its flags apply).
// ?slot=N in the address opens that slot (tests). A Test run plays with no save: nothing is written (R992).
//
// Save.slots()          [summary or null] for slots 1..3
// Save.slot()           the slot this tab plays (0 = none);  Save.current() its save (null = none)
// Save.create(n, mode, name, smokeSensitive)  a new save in slot n;  Save.remove(n);  Save.use(n) -> true when the page must reload
// Save.write()          writes the current save (after any change)
// Save.live()           true while the HUB or a HUB raid is on (false in a Test run): the Trust Factor, smoked counter
//                       and raid counts go to the save then;  Save.setLive(on)
var Save = (function () {
  var H = CONFIG.hub, PRE = 'dto.save.', SES = 'dto.save.session', VIEW = 'dto.hub.view', MIG = 'dto.save.migrated';
  var slot = 0, cur = null, live = false;

  function invShape() { var I = CONFIG.inventory; return { cols: I.cols, rows: I.rows, quick: (I.quick && I.quick.keys || []).length }; }
  function known(it) { return SaveRules.knownItem(CONFIG.loot, CONFIG.meds, CONFIG.weapons, it); }
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} return null; }
  function ss(k, v) { try { if (v === undefined) return sessionStorage.getItem(k); if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) {} return null; }

  // 2026-11-29 (Laurent: Asclepius renamed Lazarus): items named after the old name take the new one when a slot is read
  // (CONFIG.hub.itemRenames: old text -> new text, in the saved JSON), so a saved Asclepius Elevator Key is kept, not dropped as unknown
  function renamed(txt) {
    if (!txt) return txt;
    var R = H.itemRenames || {};
    Object.keys(R).forEach(function (a) { if (txt.indexOf(a) >= 0) txt = txt.split(a).join(R[a]); });
    return txt;
  }
  function read(n) {
    var raw = null; try { raw = JSON.parse(renamed(ls(PRE + n)) || 'null'); } catch (e) { console.warn('Save slot ' + n + ' could not be read'); }
    if (!raw) return null;
    var r = SaveRules.check(H, raw, known, invShape(), function (it) { return SaveRules.sizeOf(CONFIG.loot, it); }); // 2026-11-21: old items take today's size
    r.warnings.forEach(function (w) { console.warn('Save slot ' + n + ': ' + w); });
    return r.save;
  }
  function put(n, s) {
    try { localStorage.setItem(PRE + n, JSON.stringify(s)); return true; }
    catch (e) { console.warn('Save slot ' + n + ' could not be written', e); return false; }
  }

  function slots() { var out = []; for (var n = 1; n <= H.slots; n++) out.push(SaveRules.summary(read(n))); return out; }

  // The first save ever made takes the world flags, Trust Factor and smoked counter kept in this browser before saves existed [CLAUDE]
  function migrate(s) {
    if (ls(MIG)) return;
    try { var f = JSON.parse(ls('dto.worldFlags') || '{}'); Object.keys(f || {}).forEach(function (k) { if (f[k]) s.flags[k] = true; }); } catch (e) {}
    var t = parseFloat(ls(CONFIG.trust.storageKey)); if (isFinite(t)) s.trust = t;
    var m = parseFloat(ls('dto.smoked')); if (isFinite(m)) s.smoked = m;
    ls(MIG, '1');
  }

  function create(n, mode, name, smokeSensitive) {
    var s = SaveRules.create(H, mode, Date.now(), invShape());
    s.name = name || ''; // R1012: typed on the slot picker
    s.build = CONFIG.build && CONFIG.build.demo ? 'demo' : 'dev'; // 2026-11-26: which build made this save (rules/save.js)
    s.smokeSensitive = !!smokeSensitive; // 2026-11-25 (Laurent): the NEW SAVE card's Smoke Sensitive switch
    migrate(s);
    put(n, s);
    return s;
  }
  function remove(n) {
    ls(PRE + n, null);
    if (n === slot) { slot = 0; cur = null; live = false; ss(SES, null); }
  }
  // Play slot n in this tab. Returns true when the page must reload (another slot was loaded: its world flags differ)
  function use(n) {
    if (n === slot && cur) return false;
    var s = read(n); if (!s) return false;
    settle(n, s);
    var applied = typeof WorldFlags !== 'undefined' ? WorldFlags.list().join() : '';
    var want = Object.keys(s.flags).filter(function (k) { return s.flags[k]; }).sort().join();
    ss(SES, String(n));
    if (slot || applied !== want) return true; // the map on screen was built with other flags
    slot = n; cur = s; fresh(s);
    if (typeof SmokeMode !== 'undefined') SmokeMode.apply(); // 2026-11-25: this save's Smoke Sensitive mode (item names, models)
    if (typeof UiLook !== 'undefined' && UiLook.applyColour) UiLook.applyColour(); // 2026-11-23: this save's UI colour
    return false;
  }
  // H4 (2026-11-20): the save in use gets fresh uids on load, so its items never share one with items made this session (the
  // uid counter starts again at every page load; the shop picks rows by uid)
  function fresh(s) {
    if (typeof LootRules !== 'undefined' && LootRules.newUid) SaveRules.relabel(s, LootRules.newUid);
    if (H.testUnlockAll) H.traders.forEach(function (t) { HubRules.unlock(H, s, t.id); }); // TESTING switch (CONFIG.hub.testUnlockAll)
  }
  function write() { if (!cur || !slot) return false; cur.played = Date.now(); return put(slot, cur); }

  function view(v) { if (v === undefined) return ss(VIEW); ss(VIEW, v); return v; }

  // A raid from the HUB ended (H2: counts only; XP and loot come with H3)
  function raidEnded(died) {
    if (!live || !cur) return;
    cur.raids++; if (died) cur.deaths++; else cur.extracts++;
    write();
  }

  // R997 (HUB H3): a save still marked "in raid" when this tab takes it (the page was closed or reloaded mid-raid) gets that raid's
  // death by its mode, from the loadout carried in (what was found that raid is gone with it). cut = what the HUB says about it.
  var cut = null;
  function settle(n, s) {
    if (!s || !s.inRaid) return;
    var d = ProgressRules.death(H, s.mode, s.loadout, Math.random);
    s.loadout = d.loadout;
    d.rescued.forEach(function (k) { if (!InvRules.autoAdd(s.loadout.inv, k, CONFIG.loot.stackLimit) && !InvRules.autoAdd(s.stash, k, CONFIG.loot.stackLimit)) d.lost.push(k); });
    if (d.resetCharacter) SaveRules.resetCharacter(s);
    if (s.raidLong && typeof HubRules !== 'undefined') HubRules.restock(H, s, Infinity, Math.random); // STOCKroom (R1004): it reached the restock time
    s.raidLong = false;
    s.inRaid = false; s.smoked = 0; s.raids++; s.deaths++;
    put(n, s);
    cut = { lost: d.lost.length, reset: !!d.resetCharacter, mode: s.mode };
    console.warn('Save slot ' + n + ': the last raid was left mid-raid, counted as a death (R997)', cut);
  }

  // On load: the slot this tab plays (?slot=N wins)
  (function () {
    var q = typeof location !== 'undefined' && /[?&]slot=(\d+)/.exec(location.search || '');
    var n = q ? +q[1] : +(ss(SES) || 0);
    if (n >= 1 && n <= H.slots) { var s = read(n); if (s) { slot = n; cur = s; ss(SES, String(n)); if (q) view('hub:character'); } }
    if (!cur) ss(SES, null);
  })();

  return { fresh: function () { if (cur) fresh(cur); }, slots: slots, slot: function () { return slot; }, current: function () { return cur; }, create: create, remove: remove, use: use,
    write: write, live: function () { return live && !!cur; }, setLive: function (on) { live = !!on; }, view: view, raidEnded: raidEnded,
    read: read, settle: function () { if (cur && slot) settle(slot, cur); }, // called by Hub.init (InvRules loads after this file)
    cut: function () { var c = cut; cut = null; return c; } };
})();
