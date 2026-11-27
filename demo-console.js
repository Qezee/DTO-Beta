// The hidden debug console (2026-11-26, Laurent, R1572): far smaller than the debug panel, there in the demo too. Hold Shift + 3 + Space
// (CONFIG.build.console.keys, KeyboardEvent.code, so the key marked 3 on any layout) for holdS seconds, in the menu, the HUB or a raid;
// the same again (or CLOSE) shuts it. Buttons: god mode, add Bolts, unlock all maps (save flag debug.allMaps, rules/spacemap.js),
// finish the active quests (QuestRules.forceAll: their goals count as met, hand them in for the rewards).
var DemoConsole = (function () {
  var held = {}, holdT = 0, el = null, god = false, note = '';
  function K() { return (CONFIG.build && CONFIG.build.console) || { keys: [], holdS: 1.5, bolts: 100 }; }
  function allHeld() {
    var ks = K().keys || []; if (!ks.length) return false;
    return ks.every(function (g) { return [].concat(g).some(function (c) { return held[c]; }); });
  }
  function check() {
    if (allHeld()) { if (!holdT) holdT = setTimeout(function () { holdT = 0; if (allHeld()) { toggle(); held = {}; } }, K().holdS * 1000); }
    else if (holdT) { clearTimeout(holdT); holdT = 0; }
  }
  window.addEventListener('keydown', function (e) { if (e.repeat) return; held[e.code] = true; check(); }, true);
  window.addEventListener('keyup', function (e) { delete held[e.code]; check(); }, true);
  window.addEventListener('blur', function () { held = {}; check(); });

  function save() { return typeof Save !== 'undefined' ? Save.current() : null; }
  function redraw() {
    try { if (typeof Hub !== 'undefined' && Hub.shown && Hub.shown()) Hub.render(); } catch (e) {}
    try { if (typeof HubWalk !== 'undefined' && HubWalk.refresh && save()) HubWalk.refresh(save()); } catch (e) {}
  }
  function act(k) {
    var s = save(), H = CONFIG.hub;
    if (k === 'close') { toggle(); return; }
    if (k === 'god') { god = !god; if (window.DTO && DTO.setGod) DTO.setGod(god); note = 'GOD MODE ' + (god ? 'ON' : 'OFF'); }
    else if (!s) note = 'NO SAVE IN USE: CONTINUE A SAVE FIRST';
    else if (k === 'bolts') { var n = K().bolts || 100; note = HubRules.earn(H, s, n) ? '+' + n + ' BOLTS IN THE STASH' : 'NO ROOM IN THE STASH'; }
    else if (k === 'maps') { (s.flags = s.flags || {})['debug.allMaps'] = true; note = 'ALL MAPS UNLOCKED'; }
    else if (k === 'quests') { var ids = QuestRules.forceAll(s); note = ids.length ? ids.length + (ids.length === 1 ? ' QUEST' : ' QUESTS') + ' READY TO HAND IN' : 'NO ACTIVE QUESTS'; }
    if (s && k !== 'god') { Save.write(); redraw(); }
    render();
  }
  function render() {
    if (!el) return;
    var B = 'style="display:block;width:100%;margin:6px 0;padding:8px 10px;font:inherit;letter-spacing:1px;background:#14100c;color:#f2f2f2;border:1px solid #6a5a48;cursor:pointer"';
    el.innerHTML = '<div style="color:#ff8a2a;margin-bottom:8px;letter-spacing:2px">DEBUG</div>' +
      '<button ' + B + ' data-k="god">GOD MODE: ' + (god ? 'ON' : 'OFF') + '</button>' +
      '<button ' + B + ' data-k="bolts">ADD ' + (K().bolts || 100) + ' BOLTS</button>' +
      '<button ' + B + ' data-k="maps">UNLOCK ALL MAPS</button>' +
      '<button ' + B + ' data-k="quests">FINISH ACTIVE QUESTS</button>' +
      '<button ' + B + ' data-k="close">CLOSE</button>' +
      '<div style="min-height:16px;margin-top:6px;font-size:12px;color:#c8b8a0">' + note + '</div>';
  }
  function toggle() {
    if (el) { el.parentNode.removeChild(el); el = null; note = ''; return; }
    if (document.pointerLockElement) document.exitPointerLock(); // a raid pauses, the ship shows its settings screen, under the console
    el = document.createElement('div'); el.id = 'demoConsole';
    el.style.cssText = 'position:fixed;right:24px;top:24px;width:260px;z-index:9700;padding:14px;background:rgba(8,6,4,0.94);border:1px solid #ff8a2a;' +
      'font-family:var(--mono, monospace);font-size:13px;color:#f2f2f2';
    el.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) { e.stopPropagation(); act(b.dataset.k); } });
    el.addEventListener('mousedown', function (e) { e.stopPropagation(); });
    document.body.appendChild(el);
    render();
  }
  return { toggle: toggle, open: function () { return !!el; } };
})();
