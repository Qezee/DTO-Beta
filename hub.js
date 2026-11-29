// The save slots on the main menu and the HUB screen (HUB menu H2, 2026-11-20, Laurent; hub-menu-plan.md).
// Five tabs: STASH (H3: the inventory screen beside the stash), TRADERS (H4: The Old Man's shop), CHARACTER (level, XP, stat points),
// UPGRADES (bigger stash), RAID (map list and START RAID). Rules: rules/progress.js, rules/save.js, rules/hub.js. Saves: save.js.
var Hub = (function () {
  var H = CONFIG.hub, handlers = null, tab = 'character', confirmDel = 0, newSlot = 0, cutNote = '', newName = '', nameMissing = false, newSmoke = false; // R1012; newSmoke: 2026-11-25 the Smoke Sensitive switch on the NEW SAVE card: the name typed for a new save
  var TABS = [['raid', 'RAID'], ['stash', 'STASH'], ['traders', 'TRADERS'], ['quests', 'QUESTS'], ['character', 'CHARACTER'], ['upgrades', 'UPGRADES']]; // 2026-11-27: RAID first, left of STASH (Laurent). // QUESTS: Laurent 2026-11-20, after TRADERS [CLAUDE] (R1015)
  var MODES = {
    easy: 'On death you keep your weapons, keys, armour and flashlight, and lose half of the other loot you carried.',
    normal: 'On death you lose everything you carried.',
    hardcore: 'On death you lose everything you carried, plus your level, XP and stat points.',
    smoke: 'Cigarettes are replaced by candy bars: Nutrient Bar, Roach Bar, Spring Hills and PER4M Bar. They work the same.' // 2026-11-25 (Laurent) [CLAUDE wording]
  };
  var STAT_NAMES = { hp: 'HEALTH', speed: 'SPEED', endurance: 'ENDURANCE', strength: 'STRENGTH', dexterity: 'DEXTERITY', precision: 'PRECISION' };
  function $(id) { return document.getElementById(id); }
  function modeName(m) { return String((H.modeNames && H.modeNames[m]) || m).toUpperCase(); } // 2026-11-27 (Laurent): Easy, Hard, Lethal (CONFIG.hub.modeNames)
  function esc(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
  function date(ms) { if (!ms) return ''; var d = new Date(ms), p = function (v) { return (v < 10 ? '0' : '') + v; }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()); }
  function x2(v) { return 'x' + (Math.round(v * 100) / 100); }

  // ---------- main menu: the three slots ----------
  function slotsHtml() {
    var list = Save.slots(), h = ['<div class="slotHead">SAVES</div>'];
    list.forEach(function (s, i) {
      var n = i + 1, here = Save.slot() === n;
      if (newSlot === n) {
        h.push('<div class="slotCard pick"><div class="slotName">SLOT ' + n + ' &nbsp;/&nbsp; NEW SAVE: NAME, THEN A GAME MODE</div>' +
          '<div class="nameRow"><label for="newName">NAME</label><input id="newName" maxlength="' + H.nameMax + '" autocomplete="off" spellcheck="false" value="' + esc(newName).replace(/"/g, '&quot;') + '">' +
          '<span class="nameNote' + (nameMissing ? ' bad' : '') + '">' + (nameMissing ? 'TYPE A NAME FIRST' : 'UP TO ' + H.nameMax + ' LETTERS') + '</span></div>');
        h.push('<div class="modeRow smokeRow"><button data-smoke="1" class="' + (newSmoke ? 'on' : '') + '" aria-pressed="' + newSmoke + '">SMOKE SENSITIVE: ' + (newSmoke ? 'ON' : 'OFF') + '</button><span>' + MODES.smoke + '</span></div>'); // 2026-11-25 (Laurent)
        H.modes.forEach(function (m) { h.push('<div class="modeRow"><button data-mode="' + m + '" data-slot="' + n + '">' + modeName(m) + '</button><span>' + MODES[m] + '</span></div>'); });
        h.push('<div class="modeNote">Your stash is always kept. The mode and Smoke Sensitive cannot be changed later.</div><button data-cancel="1">CANCEL</button></div>');
        return;
      }
      if (!s) { h.push('<div class="slotCard empty"><div class="slotName">SLOT ' + n + ' &nbsp;/&nbsp; EMPTY</div><button data-new="' + n + '">NEW SAVE</button></div>'); return; }
      h.push('<div class="slotCard' + (here ? ' here' : '') + '"><div class="slotName">SLOT ' + n + ' &nbsp;/&nbsp; ' + (s.name ? esc(s.name.toUpperCase()) + ' &nbsp;/&nbsp; ' : '') + modeName(s.mode) + (s.smokeSensitive ? ' &nbsp;/&nbsp; SMOKE SENSITIVE' : '') + ' &nbsp;/&nbsp; LEVEL ' + s.level + '</div>' +
        '<div class="slotInfo">' + s.raids + (s.raids === 1 ? ' raid' : ' raids') + ' &nbsp;/&nbsp; last played ' + date(s.played) + '</div>' +
        '<button data-cont="' + n + '">CONTINUE</button> <button data-del="' + n + '" class="del">' + (confirmDel === n ? 'SURE? DELETE' : 'DELETE') + '</button></div>');
    });
    return h.join('');
  }
  function renderSlots() {
    var box = $('saveSlots'); if (!box) return;
    box.innerHTML = slotsHtml();
    wire(box);
    var ni = $('newName'); if (ni) { ni.oninput = function () { newName = ni.value; }; ni.onkeydown = function (e) { e.stopPropagation(); }; if (nameMissing || !newName) ni.focus(); }
  }
  function onSlots(e) {
    var b = e.target.closest('button'); if (!b) return;
    var d = b.dataset;
    if (d.new) { newSlot = +d.new; confirmDel = 0; newName = ''; nameMissing = false; newSmoke = false; renderSlots(); return; }
    if (d.smoke) { newSmoke = !newSmoke; renderSlots(); return; } // 2026-11-25 (Laurent): Smoke Sensitive mode
    if (d.cancel) { newSlot = 0; nameMissing = false; renderSlots(); return; }
    if (d.mode) {
      var nm = newName.replace(/\s+/g, ' ').trim().slice(0, H.nameMax);
      if (!nm) { nameMissing = true; renderSlots(); return; } // R1012: a new save needs a name [CLAUDE: required]
      var n = +d.slot; Save.create(n, d.mode, nm, newSmoke); newSlot = 0; newSmoke = false; nameMissing = false; newName = '';
      if (typeof Intro !== 'undefined') Intro.begin(function () { enter(n); }); else enter(n); // 2026-11-26 (Laurent): fade to black, the welcome line, then the HUB
      return;
    }
    if (d.cont) { enter(+d.cont); return; }
    if (d.del) {
      var k = +d.del;
      if (confirmDel !== k) { confirmDel = k; renderSlots(); return; }
      confirmDel = 0; Save.remove(k); renderSlots(); return;
    }
  }
  function enter(n) {
    // 2026-11-23: the save's loading screen; the slot's line on it is read before Save.use (which may reload the page)
    var ship = !!(handlers && handlers.walkable && handlers.walkable()); // walkable HUB on: a picked save goes straight into the ship (R1388)
    var sv = Save.read(n), o = typeof Loading !== 'undefined' ? { kind: 'save', file: 'save', to: ship ? 'SHIP' : 'HUB', name: 'SLOT ' + n + (sv && sv.name ? ' / ' + sv.name : '') + (sv ? ' / ' + modeName(sv.mode) : '') } : null;
    if (ship) {
      // this page is not the ship (or must be rebuilt for the slot's world flags): load the ship map, the save's screen across the reload
      if (Save.use(n) || !handlers.walkHere()) { if (o) Loading.show(Loading.arm(o)); Save.view('walk'); location.href = MapPick.urlFor((CONFIG.hubWalk && CONFIG.hubWalk.map) || 'hub-ship'); return; }
      if (o) { o.minMs = (CONFIG.hub.loading || {}).saveMinMs; Loading.show(o); }
      Save.setLive(true); handlers.walk(); // already on the ship: walk at once, under the save's screen
      if (o) Loading.done();
      return;
    }
    if (Save.use(n)) { if (o) Loading.show(Loading.arm(o)); Save.view('hub:' + tab); location.reload(); return; } // another slot's world flags: rebuild the map
    if (o) { o.minMs = (CONFIG.hub.loading || {}).saveMinMs; Loading.show(o); }
    tab = 'character'; open();
    if (o) Loading.done(); // no reload: up for a short moment (saveMinMs), then fades onto the HUB
  }

  // ---------- the HUB screen ----------
  function open(t, trader) {
    if (!Save.current()) { toMenu(); return; }
    if (trader && HubRules.isOpen(Save.current(), trader) && shop.who !== trader) { shop.who = trader; shop.quest = null; shop.qNote = ''; shop.buy = null; shop.sell = null; shop.sure = null; } // walkable HUB: talking to a trader opens their page
    if (!trader && HubRules.isMachine(H, shop.who)) shop.who = 'oldMan'; // 2026-11-24: the vending machine's page only opens from the machine itself
    Save.setLive(true);
    // 2026-11-27 (Laurent, Prologue onboarding): until the Prologue is accepted, every way into the menu (Tab, a trader, the locker,
    // the raid terminal) opens the Old Man's trader screen, on STOCK until his QUESTS tab is clicked (onboarding.js lights it)
    if (typeof Onboarding !== 'undefined' && Onboarding.forced()) {
      t = 'traders';
      if (shop.who !== 'oldMan') { shop.who = 'oldMan'; shop.quest = null; shop.qNote = ''; shop.buy = null; shop.sell = null; shop.sure = null; }
      if (Onboarding.stage() !== 'accept') shop.left = 'stock';
    }
    if (typeof Onboarding !== 'undefined' && Onboarding.stage() === 'handIn') shop.left = 'stock'; // 2026-11-27 (Laurent): the Prologue's hand-in: his QUESTS tab is clicked again
    if (typeof Intro !== 'undefined') Intro.ready(); // 2026-11-26: the menu-only HUB ends the intro too
    if (t) tab = t;
    var c = Save.cut(); if (c) cutNote = 'Your last raid was left before the end (page closed or reloaded): it counted as a death. ' + c.lost + (c.lost === 1 ? ' item' : ' items') + ' lost' + (c.reset ? ', and your level, XP and stat points.' : '.');
    UI.show('hub');
    render();
  }
  function toMenu() {
    stashOff(); if (typeof Dossier !== 'undefined') Dossier.hide();
    Save.setLive(false); Save.view('menu');
    putMapRows($('menu'));
    UI.show('menu');
    renderSlots();
  }

  function render() {
    var s = Save.current(), scr = $('hub'); if (!s || !scr) return;
    Save.view('hub:' + tab);
    scr.innerHTML = '<div class="crossGrid"></div><div class="hubWrap' + (tab === 'traders' || tab === 'character' || tab === 'quests' ? ' wide' : '') + '">' + tabsHtml() +
      '<div class="hubBody" id="hubBody">' + (cutNote ? '<div class="hubNote hubCut">' + esc(cutNote) + '</div>' : '') + body(s) + '</div></div>';
    if (tab === 'raid') { putMapRows($('hubMapSlot')); if (typeof SpaceMap !== 'undefined') SpaceMap.mount($('hubSpaceMap'), { onStart: spaceStart, save: Save.current() }); var tm = scr.querySelector('.smTest'); if (tm) tm.ontoggle = function () { testOpen = tm.open; }; }
    wire(scr);
    var shopInv = tab === 'traders' && shop.right === 'inv' && shop.left !== 'quests'; // 2026-11-27: the QUESTS tab hides the stash side (R1816)
    if (tab === 'stash' && typeof Onboarding !== 'undefined') Onboarding.step('stash'); // 2026-11-27: the Prologue's Access Stash
    if (tab === 'stash') stashOn(s); else if (!shopInv) stashOff(); else { var bar0 = $('hubStashBar'); if (bar0) bar0.classList.add('hidden'); }
    if (tab === 'traders') fillGrids(s);
    if (tab === 'traders' || tab === 'quests') fillQuestItems(scr); // 2026-11-27: the quest item grids
    if (tab === 'traders') document.body.dataset.uiPal = shop.who; else delete document.body.dataset.uiPal; // UI palettes: the trader's on the whole TRADERS page (R1031)
    centerTabs(scr);
    if (tab === 'traders' || tab === 'quests') showPop(); // 2026-11-21: a quest pop-up still to be seen (also after a reload)
  }

  // ---- HUB H3: the STASH tab is the game's inventory screen (invui.js) with the stash beside your loadout; the HUB's
  // title and tabs stay on top of it in their own bar ----
  function stashOn(s) {
    if (invShopOpen && handlers && handlers.closeStash) handlers.closeStash(); // the shop's INVENTORY tab had it open without the stash
    invShopOpen = false;
    var bar = $('hubStashBar');
    if (!bar) { bar = document.createElement('div'); bar.id = 'hubStashBar'; document.body.appendChild(bar); bar.addEventListener('click', onHub); }
    bar.innerHTML = tabsHtml();
    bar.classList.remove('hidden');
    wire(bar); centerTabs(bar);
    if (handlers && handlers.openStash) handlers.openStash();
  }
  function stashOff() {
    invShopOpen = false;
    var bar = $('hubStashBar'); if (bar) bar.classList.add('hidden');
    if (handlers && handlers.closeStash) handlers.closeStash();
  }

  // Laurent's wireframes (2026-11-20): one row of tabs along the top, no title bar, and a small round button at its right end
  // (MAIN MENU [CLAUDE], R1011). The STASH tab's fixed bar uses the same row.
  // 2026-11-20 UI revamp, R1019 B (Laurent): the picked tab big in the middle of the row, its neighbours small on each side (the row
  // slides, centerTabs), Q / E and LB / RB step (R1024, CONFIG.ui.kit.tabKeys), every tab also listed small under the rule.
  function tabsHtml() {
    var K = (CONFIG.ui.kit && CONFIG.ui.kit.tabKeys) || ['q', 'e'];
    var ship = handlers && handlers.walkable && handlers.walkable();
    return '<div class="hubTabs tabsB' + (ship ? ' withShip' : '') + '"><button class="tbKey" data-step="-1" title="Previous tab">' + K[0].toUpperCase() + ' <i>LB</i></button><div class="tbTrack"><div class="tbRail">' +
      TABS.map(function (t, i) { return '<button data-tab="' + t[0] + '" class="' + (t[0] === tab ? 'lit' : '') + '"><small>0' + (i + 1) + '</small>' + t[1] + '</button>'; }).join('') +
      '</div></div><button class="tbKey" data-step="1" title="Next tab">' + K[1].toUpperCase() + ' <i>RB</i></button>' +
      (ship ? '<button id="hubShipBtn" class="hubShip" title="Back to the ship (Esc)">SHIP</button>' : '') + // 2026-11-22 walkable HUB
      '<button id="hubMenuBtn" class="hubRound" title="Main menu" aria-label="Main menu"><i></i></button>' +
      '<div class="tbIndex">' + TABS.map(function (t) { return '<button data-tab="' + t[0] + '" class="' + (t[0] === tab ? 'lit' : '') + '">' + t[1] + '</button>'; }).join('<span>&middot;</span>') + '</div></div>';
  }
  function centerTabs(root) { // slide the row so the picked tab sits in the middle
    [].forEach.call((root || document).querySelectorAll('.tabsB .tbTrack'), function (tr) {
      var rail = tr.firstChild, lit = rail && rail.querySelector('button.lit'); if (!lit) return;
      rail.style.transform = 'translateX(' + Math.round(tr.clientWidth / 2 - (lit.offsetLeft + lit.offsetWidth / 2)) + 'px)';
    });
  }
  function goTab(t) {
    if (t === tab) return;
    if (typeof Dossier !== 'undefined') Dossier.hide(); // 2026-11-21: the Dossier belongs to the tab it was opened on
    if (tab === 'raid' && t !== 'raid') putMapRows($('menu')); if (tab === 'stash' && t !== 'stash') stashOff(); if (tab === 'traders' && t !== 'traders') shopInvOff();
    if (tab === 'traders' && HubRules.isMachine(H, shop.who)) shop.who = 'oldMan'; // 2026-11-24: leaving the vending machine's page
    tab = t; cutNote = ''; render();
  }
  function step(dir) { var i = TABS.map(function (t) { return t[0]; }).indexOf(tab); goTab(TABS[(i + dir + TABS.length) % TABS.length][0]); if (window.Sfx && Sfx.tabSwitch) Sfx.tabSwitch(); } // 2026-11-25: Q / E play the tab sound
  function back() { // back to walking the ship, whatever is open on the menu (Esc; Tab on the STASH tab, game.js)
    if (trade) tradeClose(false); if ($('questPop') && popOk()) return; // 2026-11-28: a pop-up after this one (the Shooting Range's) shows first
    stashOff(); if (typeof Dossier !== 'undefined') Dossier.hide(); handlers.walk();
  }
  function shown() { var h0 = $('hub'); return !!(h0 && !h0.classList.contains('hidden') && Save.current()); }
  function tabKey(e) {
    if ($('questPop') || $('tradePop')) return; // a pop-up is up: no tab steps behind it
    if (!shown() || e.metaKey || e.ctrlKey || e.altKey) return;
    var tg = e.target; if (tg && (tg.tagName === 'INPUT' || tg.tagName === 'SELECT' || tg.tagName === 'TEXTAREA')) return;
    var K = (CONFIG.ui.kit && CONFIG.ui.kit.tabKeys) || ['q', 'e'], k = (e.key || '').toLowerCase();
    if (k === K[0] || k === K[1]) { step(k === K[0] ? -1 : 1); e.preventDefault(); e.stopPropagation(); }
  }

  function body(s) {
    if (tab === 'character') return character(s);
    if (tab === 'traders') return traders(s);
    if (tab === 'stash') return stash(s);
    if (tab === 'upgrades') return upgrades(s);
    if (tab === 'quests') return quests(s);
    return raid(s);
  }

  // 2026-11-24 (Laurent): the figure box is a skeleton x-ray with six stat callouts (anatomy.js). Values are the same readouts as the STATS panel;
  // 'next' shows the value after one more point while there are points to spend.
  function anatomy(s, e, can, val) {
    var MAP = { hp: 'health', precision: 'precision', strength: 'strength', dexterity: 'dexterity', endurance: 'endurance', speed: 'speed' };
    return Anatomy.svg(ProgressRules.STATS.map(function (k) {
      var nx = {}; for (var j in s.stats) nx[j] = s.stats[j]; nx[k]++;
      return { key: MAP[k], label: STAT_NAMES[k], pts: s.stats[k], value: val(k, e), next: can ? val(k, ProgressRules.effects(H, nx)) : '' };
    }));
  }

  function character(s) {
    var need = ProgressRules.toNext(H, s.level), pct = Math.min(100, 100 * s.xp / need), e = ProgressRules.effects(H, s.stats);
    var can = s.statPoints > 0;
    function val(k, ef) {
      return k === 'hp' ? ef.hpMax + ' HP' : k === 'endurance' ? ef.staminaMax + ' stamina' : k === 'precision' ? Math.round(100 * (1 - ef.recoilMul)) + '% less recoil' : x2({ speed: ef.speedMul, strength: ef.meleeMul, dexterity: ef.reloadMul, precision: ef.spreadMul }[k]);
    }
    // 2026-11-29 stat review (R1975 to R1981): each line names the main effect, then the side effects (numbers in CONFIG.hub.statsSide)
    var WHAT = { hp: 'health; Bleeds wear off sooner, meds and food heal more, hits shake you less',
      endurance: 'stamina bar; refills sooner and faster, an empty bar hurts less',
      speed: 'walk, sprint and crouch speed; swim faster, less slowed in water, full speed sooner',
      strength: 'melee damage and throw distance; pry doors faster, shove further, Axe and Hammer recover faster',
      dexterity: 'reload and looting speed; swap weapons and use meds and food faster, quieter reloads and looting',
      precision: 'gun recoil and bullet spread; less sway and a smaller jolt when hit while aiming' };
    // Laurent's wireframe (2026-11-20): left, the name and level box over the character figure; middle, STATS (two small boxes,
    // the points and +, then the stat); right, the record. NAME is typed when the save is made (R1012); the figure is a placeholder.
    var rows = ProgressRules.STATS.map(function (k) {
      var nx = {}; for (var j in s.stats) nx[j] = s.stats[j]; nx[k]++;
      var cap = (CONFIG.ui.kit && CONFIG.ui.kit.statBar) || 10, pNow = Math.min(100, 100 * s.stats[k] / cap), pNext = Math.min(100, 100 * (s.stats[k] + 1) / cap); // UI revamp: split bar, now and after the +
      return '<div class="statRow2"><span class="statPts">' + UiLook.seg7(String(s.stats[k]), 26) + '</span>' +
        '<button data-stat="' + k + '"' + (can ? ' class="lit"' : ' disabled') + '>+</button>' +
        '<div class="statTxt"><div class="statTop"><span class="statName">' + STAT_NAMES[k] + '</span><span class="statVal">' + val(k, e) + (can ? ' <em>&rarr; ' + val(k, ProgressRules.effects(H, nx)) + '</em>' : '') + '</span></div>' +
        '<div class="segBar" style="--p:' + pNow.toFixed(1) + '%;--p2:' + (can ? pNext : pNow).toFixed(1) + '%"></div>' +
        '<div class="statEff">' + WHAT[k] + '</div></div></div>';
    }).join('');
    return '<div class="charWrap">' +
      '<div class="charLeft"><div class="box2 charName"><div class="charNm' + (s.name ? ' named' : '') + '">' + (s.name ? esc(s.name.toUpperCase()) : 'NO NAME') + '</div>' +
      '<div class="charLvRow"><span class="charLv">LEVEL</span>' + UiLook.seg7((s.level < 10 ? '0' : '') + s.level, 44) +
      '<div class="charXp"><div class="xpLine">XP ' + s.xp + ' / ' + need + '</div><div class="segBar" style="--p:' + pct.toFixed(1) + '%;--p2:' + pct.toFixed(1) + '%"></div></div></div>' +
      '<div class="xpLine">STAT POINTS <b>' + s.statPoints + '</b></div>' +
      '<div class="hubNote">SLOT ' + Save.slot() + ' &nbsp;/&nbsp; ' + modeName(s.mode) + '</div></div>' +
      colourBox() +
      '<div class="box2 charFig"><div class="figure anFig">' + anatomy(s, e, can, val) + '</div></div></div>' +
      '<div class="box2 charStats"><div class="hbar">STATS <small>' + (can ? s.statPoints + ' TO SPEND' : '') + '</small></div>' + rows +
      '<div class="hubNote">XP comes when you extract: raid time, kills and the items you found. Each level gives a stat point.</div>' +
      '<div class="hubNote">Stats take effect in raids from milestone H5.</div></div>' +
      '<div class="box2 charRec"><div class="hbar">RECORD</div>' + record(s) + '</div></div>';
  }

  // 2026-11-23 (Laurent: "Yes, add it"): the UI COLOUR picker, the one setting for the inventory, the HUB's Raid screen and the
  // watch face (UiLook.setColour). One swatch per palette: yours (Amber) and each unlocked trader's (R1390), named after them; each
  // shows the palette's three colours. R1390: it moves to the wardrobe screen once there is one; until then on the CHARACTER tab.
  function colourBox() {
    if (typeof UiLook === 'undefined' || !UiLook.colourKey) return '';
    var P = CONFIG.ui.palettes || {}, now = UiLook.colourKey();
    var btns = Object.keys(P).filter(function (k) { return UiLook.colourOpen(k); }).map(function (k) { // R1390: a trader's colour once that trader is unlocked
      var tr = k === 'player' ? null : HubRules.trader(H, k), name = k === 'player' ? 'AMBER' : (tr ? tr.name : k).toUpperCase(), p = P[k];
      return '<button data-uicol="' + k + '" class="uiCol' + (k === now ? ' lit' : '') + '" title="' + esc(name) + '">' +
        '<span class="uiSw"><i style="background:' + p.main + '"></i><i style="background:' + p.second + '"></i><i style="background:' + p.third + '"></i></span>' +
        '<span class="uiColName">' + esc(name) + '</span></button>';
    }).join('');
    return '<div class="box2 charCol"><div class="hbar">UI COLOUR</div><div class="uiColRow">' + btns + '</div><div class="hubNote">Your inventory, the Raid screen and your watch.</div></div>';
  }

  // The right box of the CHARACTER tab: lifetime counts (Laurent 2026-11-20: raids played, survived, MIA, Pirate kills, Astropod
  // kills of every genus; the rest [CLAUDE], R1013). Raid counts include raids from before the record existed; the rest do not.
  function record(s) {
    var R = H.record, rec = s.record || { kills: {}, time: 0, longest: 0, items: 0, xp: 0 }, k = rec.kills || {};
    function hm(sec) { var m = Math.floor((sec || 0) / 60); return Math.floor(m / 60) + 'h ' + (m % 60 < 10 ? '0' : '') + (m % 60) + 'm'; }
    function ms(sec) { var m = Math.floor((sec || 0) / 60), x = Math.floor((sec || 0) % 60); return m + ':' + (x < 10 ? '0' : '') + x; }
    function row(label, v, sub) { return '<div class="recRow' + (sub ? ' recSub' : '') + '"><span>' + label + '</span><b>' + v + '</b></div>'; }
    var h = ['<div class="recHead">RAIDS</div>',
      row('RAIDS PLAYED', s.raids), row('RAIDS SURVIVED', s.extracts), row('MIA', s.deaths),
      row('SURVIVAL RATE', s.raids ? Math.round(100 * s.extracts / s.raids) + '%' : '-'),
      row('TIME IN RAIDS', hm(rec.time)), row('LONGEST RAID SURVIVED', rec.longest ? ms(rec.longest) : '-'),
      '<div class="recHead">KILLS</div>',
      row('PIRATE KILLS', k.pirate || 0),
      row('ASTROPOD KILLS <small>(EVERY GENUS)</small>', SaveRules.killsOf(s, R.astropodae))];
    var M = R.merge || {}; // 2026-11-26 (Laurent): tiny Centipedes count as Centipedes, no row of their own; Egg Clusters burst not shown
    R.astropodae.forEach(function (t) {
      if (M[t]) return;
      var n = (k[t] || 0) + Object.keys(M).filter(function (m) { return M[m] === t; }).reduce(function (a, m) { return a + (k[m] || 0); }, 0);
      h.push(row(R.names[t].toUpperCase(), n, true));
    });
    h.push('<div class="recHead">LOOT</div>', row('ITEMS EXTRACTED <small>(FOUND IN RAID)</small>', rec.items), row('XP EARNED', rec.xp),
      row('STASH WORTH <small>(ESTIMATED, TODAY\'S PRICES)</small>', crHtml(null, HubRules.stashWorth(H, CONFIG.loot, s)))); // 2026-11-26 (Laurent): the Matron's market
    if (s.raids > 0 && !rec.time) h.push('<div class="hubNote">Kills, time, items and XP count from the raids played after 2026-11-20.</div>');
    return h.join('');
  }

  // ---- HUB H4 (2026-11-20): the TRADERS tab. Left: the trader list (four locked rows show no name), the trader's header, the
  // portrait slot and greeting (placeholders, R1001), the log and the pick. Middle: STOCK, the trader's items packed into a grid.
  // Right (Laurent 2026-11-20): two tabs, STASH (the stash grid as it is laid out) and INVENTORY (the game's own inventory screen,
  // laid out as in a raid: flashlight, armour, bag, your grid, the bag's grid under it, weapons, quick slots; game.js
  // openStash(true) places it over the panel). Every grid cell is CONFIG.inventory.cellPx, always (Laurent); what does not fit
  // scrolls. Item tiles are the inventory's own (InvUI.itemEl). Bought items go to the stash. Selling: anything at the top of the
  // stash, your grid, the bag's grid, equipped gear and quick slots (R1000); not inside cases [CLAUDE]; Uncommon and up ask again
  // [CLAUDE]. 2026-11-28 (Laurent: "match the Inventory and stash controls"): click picks, drag or Ctrl-click trades (the stash's
  // transfer), right-click shows the Dossier, double-click opens a storage item; ENTER trades, arrows step through the items,
  // left / right switch sides. Stock and prices: CONFIG.hub.stock, made in STOCKroom (tools/stockroom.html).
  // opens (2026-11-28, Laurent: several storage windows at once): the uids of the storage items open on the STASH tab, oldest first.
  // multi (2026-11-28, Laurent: "quick select multiple items to batch sell"): the uids picked with Shift-click or a Shift-drag across them.
  var shop = { who: 'oldMan', buy: null, sell: null, side: 'buy', sure: null, log: [], right: 'stash', left: 'stock', quest: null, opens: [], multi: [], // left: STOCK or QUESTS (2026-11-21)
     stockMax: 12, stockMin: 4, cols: 6 }; // stock columns [CLAUDE] (max 12 since the 2026-11-20 wireframe)
  var invShopOpen = false;
  var SLOT = { weapon: 'IN HAND', armour: 'ARMOUR', light: 'LIGHT', worn: 'WORN', wallet: 'KEYCARDS', quick: 'QUICK' };
  function cellPx() { return CONFIG.inventory.cellPx || 58; }
  function itemName(it) {
    if (it.kind === 'weapon') return CONFIG.weapons[it.weapon] ? CONFIG.weapons[it.weapon].name : it.weapon;
    if (it.kind === 'ammo') return LootRules.ammoName(CONFIG.loot, it);
    if (it.kind === 'med') { var m = CONFIG.meds[it.rarity] && CONFIG.meds[it.rarity][it.med]; return (m && m.name) || it.rarity + ' med'; }
    if (it.kind === 'key') return it.unique || 'Level ' + (it.level || 1) + ' key';
    return it.name || '???';
  }
  function countOf(it) { return LootRules.cellPct(CONFIG.loot, it) !== null ? 0 : (it.kind === 'ammo' || it.stack) && it.count > 1 ? it.count : 0; } // 2026-11-28: a Fuel Cell or Plasma Charge shows its percentage on the tile, no xN
  function make(key) { return LootRules.pickItem(CONFIG.loot, key, null, Math.random, CONFIG.meds, CONFIG.weapons); }
  // STOCK (STOCKroom S2, 2026-11-20): the trader's shelf in the save (HubRules.shelf), one tile per row, packed shop.cols wide.
  // A rolled row shows one sample item (kept per key so tiles don't change between draws) with its copies in the corner (x2,
  // or the infinity sign for an Always item, R1006); an item you sold shows as it was (R1011). key = the row's id (HubRules.rowId).
  var samples = {};
  function stockRows() {
    var s = Save.current(); if (!s) return [];
    var g = InvRules.create(shop.cols, 200);
    return HubRules.shelf(H, s, shop.who).map(function (r) {
      var it = r.sold ? JSON.parse(JSON.stringify(r.item)) : samples[r.key] || (samples[r.key] = make(r.key));
      return { key: HubRules.rowId(r), it: it, row: r };
    }).filter(function (x) { return x.it && InvRules.autoAdd(g, x.it, {}); });
  }
  function rowById(id) { return stockRows().filter(function (x) { return x.key === id; })[0] || null; }
  function buyPrice(id) { var x = rowById(id); return x ? HubRules.rowPrice(H, shop.who, x.row, Save.current()) : 0; }
  // What can be sold, in order: the stash, or (INVENTORY tab) your grid, the bag's grid, then equipped gear and quick slots
  function mine(s, only) {
    var out = [], lo = s.loadout;
    function add(g, from) { g.items.slice().sort(function (a, b) { return a.y - b.y || a.x - b.x; }).forEach(function (it) { out.push({ it: it, grid: g, from: from }); }); }
    if (only !== 'inv') add(s.stash, 'STASH');
    // 2026-11-27 (Laurent: "should be able to open storage while trading to sell items from within"): what is in the storage item
    // open on the STASH tab (shop.open) or in the INVENTORY tab's case panel can be sold too
    // 2026-11-28: every storage item open (several at once)
    if (only !== 'inv') shop.opens = shop.opens.filter(function (u) { var oc = deepFind([s.stash], u); if (oc && oc.inner) { add(oc.inner, oc.name.toUpperCase()); return true; } return false; });
    var ics = only !== 'stash' && invShopOpen && InvUI.openCases ? InvUI.openCases() : [], lg = lo && lo.inv ? [lo.inv, lo.inv.worn && lo.inv.worn.inner, lo.inv.wallet && lo.inv.wallet.inner].filter(Boolean) : [];
    ics.forEach(function (ic) { var lc = lg.length ? deepFind(lg, ic.uid) : null; if (lc && lc.inner) add(lc.inner, lc.name.toUpperCase()); });
    if (only !== 'stash' && lo && lo.inv) {
      add(lo.inv, 'INVENTORY');
      if (lo.inv.worn && lo.inv.worn.inner) add(lo.inv.worn.inner, 'BAG');
      if (lo.inv.wallet && lo.inv.wallet.inner) add(lo.inv.wallet.inner, 'KEYCARDS'); // 2026-11-28
      HubRules.equipped(lo).forEach(function (r) { out.push({ it: r.it, grid: 'equipped', from: SLOT[r.slot] }); });
    }
    return out;
  }
  function deepFind(grids, uid) { // an item by uid in these grids or inside their storage items, at any depth
    for (var i = 0; i < grids.length; i++) { var g = grids[i]; if (!g || !g.items) continue;
      for (var j = 0; j < g.items.length; j++) { var o = g.items[j]; if (o.uid === uid) return o; if (o.inner) { var f = deepFind([o.inner], uid); if (f) return f; } } }
    return null;
  }
  function fullBag(it) { return !!(it && it.inner && it.inner.items && it.inner.items.length); } // 2026-11-27: a storage item with something in it can't be sold
  function rowOf(s, uid) { return mine(s).filter(function (r) { return r.it.uid === uid; })[0] || null; }
  function giftsTo(it) { var ts = H.stock && H.stock.traders && H.stock.traders[shop.who]; return !!(ts && ts.gifts) || !!(it && HubRules.giftItem(H, shop.who, HubRules.keyOf(it))); } // 2026-11-26: or this item is one he takes as a gift (R1570) // 2026-11-24: the Prisoner takes gifts, buys nothing
  function sellPrice(it) { return HubRules.sellCredits(H, CONFIG.loot, shop.who, it, Save.current()); } // null = this trader won't buy it (STOCKroom)
  // 2026-11-24 (Laurent): a trader's greeting is one of CONFIG.hub.traders[].greetings, picked at random when the page opens (changing trader re-picks); TODO_GREETING until written
  function greetingFor(t) {
    var g = t.greetings || [];
    if (!g.length) return 'TODO_GREETING';
    if (shop.greetWho !== t.id) { shop.greetWho = t.id; shop.greetLine = g[Math.floor(Math.random() * g.length)]; }
    var s0 = Save.current(); // 7 (2026-11-28): a rumour, when one is going, is the Matron's greeting
    if (hasMarket(t.id) && s0 && s0.market) { var ru = MarketRules.rumours(H.market, s0.market); if (ru.length) return ru[0].text; }
    return typeof SmokeMode !== 'undefined' ? SmokeMode.line(shop.greetLine) : shop.greetLine; // R1469: the Prisoner's candy bar line in Smoke Sensitive saves
  }
  function say(line) { shop.log.push({ who: shop.who, line: line }); if (shop.log.length > 5) shop.log.shift(); } // who: whose credits a line's CR are
  // 2026-11-23 (Laurent): one universal HUB credit, every amount in one colour (CONFIG.hub.creditColour: 'ui' = the player's UI
  // colour, R1401 left blank [CLAUDE]; or a hex). The trader letter box is gone (it told the credits apart). t is kept for old callers.
  function crCol() { var c = H.creditColour || 'ui'; if (c !== 'ui') return c; var p = typeof UiLook !== 'undefined' && UiLook.colour && UiLook.colour(); return (p && p.main) || '#f0b43c'; }
  function crTag() { return (H.currency && H.currency.label) || 'CR'; } // 2026-11-23: the unit is Bolts (CONFIG.hub.currency); say() lines still write 'CR', the log turns it into this
  function crHtml(t, n) { return '<span class="cr" style="--cc:' + crCol() + '">' + (n === null || n === undefined ? '' : n + ' ') + crTag() + '</span>'; }

  // ---- The MARKET tab (2026-11-23, Laurent; rules/market.js, CONFIG.hub.market): a broken-line chart of every line's price
  // multiplier over the last restocks (R1403), a dashed x1 line, the HOT band (R1409), each line's name at its end; under it, the
  // multipliers now. Drawn as SVG in the trader's page.
  function hasMarket(id) { var ts = H.stock && H.stock.traders[id]; return !!(ts && ts.market && H.market); }
  function hasFactions(id) { return !!(H.factions && H.factions.trader === id); } // 2026-11-28 (Laurent): the Prisoner's FACTIONS tab
  function marketView(s) {
    var C = H.market, m = s.market = MarketRules.check(C, s.market), hist = m.history, n = Math.max(2, C.history);
    var hi = 0; hist.forEach(function (h) { Object.keys(h).forEach(function (k) { if (h[k] > hi) hi = h[k]; }); });
    var top = Math.max(3, Math.ceil(hi)), stepV = top <= 3 ? 0.5 : top <= 6 ? 1 : 2; // the chart grows with the prices (Cigarettes, Soda can go high)
    var W = 420, Hh = 200, L = 30, R = 96, T = 8, B = 20, pw = W - L - R, ph = Hh - T - B;
    function x(i) { return L + pw * (i + (n - hist.length)) / (n - 1); }
    function y(v) { return T + ph * (1 - Math.min(v, top) / top); }
    var g = '<rect x="' + L + '" y="' + y(top) + '" width="' + pw + '" height="' + (y(C.hot) - y(top)) + '" class="mkHot"/>' +
      '<text x="' + (L + 4) + '" y="' + (y(top) + 12) + '" class="mkHotT">HOT</text>';
    var ticks = [1]; for (var tv = 0; tv <= top + 1e-9; tv += stepV) if (tv !== 1) ticks.push(tv);
    ticks.forEach(function (v) { g += '<line x1="' + L + '" x2="' + (L + pw) + '" y1="' + y(v) + '" y2="' + y(v) + '" class="' + (v === 1 ? 'mkBase' : 'mkGrid') + '"/><text x="' + (L - 4) + '" y="' + (y(v) + 3) + '" class="mkAx">x' + v + '</text>'; });
    for (var i = 0; i < n; i++) g += '<text x="' + (L + pw * i / (n - 1)) + '" y="' + (Hh - 6) + '" class="mkAx mkX">' + (i === n - 1 ? 'NOW' : '-' + (n - 1 - i)) + '</text>';
    var ends = [];
    C.lines.forEach(function (l) {
      var pts = hist.map(function (h, i) { return x(i).toFixed(1) + ',' + y(h[l.id] === undefined ? 1 : h[l.id]).toFixed(1); });
      g += '<polyline points="' + pts.join(' ') + '" class="mkLine" style="stroke:' + l.colour + '"/>';
      hist.forEach(function (h, i) { g += '<circle cx="' + x(i).toFixed(1) + '" cy="' + y(h[l.id] === undefined ? 1 : h[l.id]).toFixed(1) + '" r="2.2" style="fill:' + l.colour + '"/>'; });
      ends.push({ l: l, y: y(m.lines[l.id].mult) });
    });
    ends.sort(function (a, b) { return a.y - b.y; }); // names at the lines' ends, pushed apart so they never overlap
    for (var k = 1; k < ends.length; k++) if (ends[k].y < ends[k - 1].y + 11) ends[k].y = ends[k - 1].y + 11;
    var over = ends.length ? ends[ends.length - 1].y - (Hh - B) : 0; if (over > 0) ends.forEach(function (e) { e.y -= over; });
    ends.forEach(function (e) { g += '<text x="' + (L + pw + 6) + '" y="' + (e.y + 3).toFixed(1) + '" class="mkName" style="fill:' + e.l.colour + '">' + esc(e.l.name) + '</text>'; });
    var rows = C.lines.map(function (l) {
      var v = m.lines[l.id].mult, h = v >= C.hot;
      var left = C.limit ? Math.max(0, C.limit.units - ((m.taken && m.taken[l.id]) || 0)) : null; // 8: units left at the full price
      return '<div class="mkRow" title="' + (left === null ? '' : left ? left + ' more at the full price this restock' : 'She has enough until the next restock: x' + C.limit.past + ' of the price') + '"><i style="background:' + l.colour + '"></i><span>' + esc(l.name) + '</span><b>x' + v.toFixed(2) + '</b>' +
        (m.lines[l.id].link ? '<em class="mkLink">LINKED</em>' : '') + (h ? '<em>HOT</em>' : '') + (left === 0 ? '<em class="mkFull">FULL</em>' : '') + '</div>';
    }).join('');
    return '<div class="mkWrap">' + marketExtras(s, m) + '<div class="mkHead mkChartHead">PRICES, LAST ' + C.history + ' RESTOCKS</div><svg class="mkChart" viewBox="0 0 ' + W + ' ' + Hh + '" preserveAspectRatio="xMidYMid meet">' + g + '</svg>' +
      '<div class="mkRows">' + rows + '</div><div class="hubNote">Prices change at each restock. What you sell her now counts at the next one. She takes ' + (C.limit ? C.limit.units : '') + ' of each line per restock at the full price, then pays less. Sell from here: drag an item from your side onto this panel, right-click it, or pick it and press SELL.</div></div>';
  }

  // 2026-11-28 (market-demand-plan.md): under the chart, the rumours (7), the Wanted list (1) and the pre-order (4)
  var mkNames = {};
  function mkName(k) { if (!mkNames[k]) { var it = make(k); mkNames[k] = it ? itemName(it).toUpperCase() : k; } return mkNames[k]; }
  // 2026-11-28 (Laurent: "make them more obvious for the player to read and understand"): the three boxes sit at the top of the
  // MARKET panel, above the chart, side by side when there is room. Each has a coloured edge, a title, one plain line saying what it
  // means, and the numbers in Bolts [CLAUDE: layout, colours, words].
  function marketExtras(s, m) {
    var C = H.market, T = HubRules.trader(H, 'matron'), L = CONFIG.loot, out = '';
    function bolts(n) { return crHtml(T, n); }
    function one(key, mode) { var p = HubRules.price(H, key, 'sell', 'matron', s, mode); return p === null ? 0 : Math.max(H.sellMin || 1, Math.floor(p)); }
    function have(key) { return QuestRules.have(s, key, HubRules.keyOf); }
    // 7. Rumours: her words, with the line and which way it goes
    var ru = MarketRules.rumours(C, m);
    if (ru.length) out += '<div class="mkBox mkRumour"><div class="mkHead">WORD IN THE HALL</div><div class="mkSub">What she has heard. It comes true at the next restock.</div>' +
      ru.map(function (r) { return '<div class="mkRu"><span class="mkDir ' + r.dir + '">' + esc(r.name) + (r.dir === 'up' ? ' &#9650; UP' : ' &#9660; DOWN') + '</span><q>' + esc(r.text) + '</q></div>'; }).join('') + '</div>';
    // 1. The Wanted list: her price now against the usual one, how many more, how many you have
    var w = (m.wanted || []);
    if (w.length) out += '<div class="mkBox mkWanted"><div class="mkHead">WANTED THIS RESTOCK</div><div class="mkSub">She pays x' + w[0].mult + ' for these until she has enough or the next restock.</div>' +
      w.map(function (x) {
        var hv = have(x.key);
        return '<div class="mkWant' + (x.left ? '' : ' done') + '"><b class="mkItem">' + esc(mkName(x.key)) + '</b>' +
          (x.left ? '<span class="mkPrice">' + bolts(one(x.key, 'ref')) + ' <s>USUALLY ' + one(x.key, 'line') + '</s></span><small>' + x.left + ' MORE' + (hv ? ' / YOU HAVE ' + hv : '') + '</small>' : '<small>FILLED</small>') + '</div>'; }).join('') + '</div>';
    // 4. The pre-order: what, how many, pay, deadline, what you have; a bar of what is delivered
    var o = m.order, P = C.preorder || {};
    function rows(list) { return '<div class="mkFacts">' + list.map(function (r) { return '<span>' + r[0] + '</span><b>' + r[1] + '</b>'; }).join('') + '</div>'; }
    function rs(n) { return n + (n === 1 ? ' RESTOCK' : ' RESTOCKS') + ' (' + (n === 1 ? 'ABOUT 1 RAID' : 'ABOUT ' + n + ' RAIDS') + ')'; }
    if (o && o.state === 'offer') {
      var each = HubRules.orderPrice(H, s);
      out += '<div class="mkBox mkOrder offer"><div class="mkHead">PRE-ORDER <em>NEW OFFER</em></div><div class="mkSub">Bring her these before the deadline. Each one is paid when you hand it in.</div>' +
        rows([['SHE WANTS', esc(o.need + ' x ' + mkName(o.key))], ['PAYS', bolts(each) + ' each, ' + bolts(each * o.need) + ' in all'], ['DEADLINE', rs(P.restocks || 3)], ['YOU HAVE', have(o.key)]]) +
        '<div class="mkWarn">Once accepted it can\'t be dropped. Late: you keep what was paid, but no offers for ' + (P.cooldown || 3) + ' restocks.</div>' +
        '<div class="mkBtns"><button data-mkorder="accept" class="lit">ACCEPT</button><button data-mkorder="decline">DECLINE</button></div></div>';
    } else if (o && o.state === 'open') {
      var hv = have(o.key), n = Math.min(hv, o.need - o.got);
      out += '<div class="mkBox mkOrder open' + (o.left === 1 ? ' late' : '') + '"><div class="mkHead">PRE-ORDER: ' + esc(mkName(o.key)) + '</div>' +
        '<div class="mkBar"><i style="width:' + Math.round(100 * o.got / o.need) + '%"></i><span>' + o.got + ' / ' + o.need + ' DELIVERED</span></div>' +
        rows([['PAYS', bolts(o.price) + ' each'], ['TIME LEFT', o.left === 1 ? 'LAST RESTOCK: deliver before your next raid' : rs(o.left)], ['YOU HAVE', hv]]) +
        '<div class="mkBtns"><button data-mkorder="deliver"' + (n > 0 ? ' class="lit"' : ' disabled') + '>' + (n > 0 ? 'DELIVER ' + n + ' FOR ' + (n * o.price) + ' BOLTS' : 'NOTHING TO DELIVER') + '</button></div></div>';
    } else if (m.cooldown > 0) out += '<div class="mkBox mkOrder"><div class="mkHead">PRE-ORDER</div><div class="mkSub">No offers for ' + rs(m.cooldown).toLowerCase() + '. The last one was late.</div></div>';
    return out ? '<div class="mkBoxes">' + out + '</div>' : '';
  }
  // 2026-11-28 (Laurent): the Prisoner's FACTIONS tab. Each faction's Trust Factor with you, and BRIBE: its price in Bolts for +1
  // (CONFIG.hub.factions, HubRules.bribe). Mercenaries: the Trust Factor their mood reads.
  function factionsView(s, t) {
    var F = H.factions, bal = HubRules.balance(H, s);
    var rows = F.list.map(function (f) {
      var v = HubRules.factionTrust(H, CONFIG.trust, s, f.id), top = HubRules.atMaxTrust(H, CONFIG.trust, s, f.id), can = !top && bal >= f.bribe;
      return '<div class="fcRow"><span class="fcName">' + esc(f.name) + '</span><span class="fcTrust" title="Trust Factor">' + UiLook.seg7(String(v), 22) + '</span>' +
        '<span class="fcPrice">' + crHtml(t, f.bribe) + ' <small>FOR +1</small></span>' +
        '<button data-bribe="' + f.id + '"' + (can ? ' class="lit"' : top ? ' disabled title="Trust Factor at its highest (+' + CONFIG.trust.max + ')"' : ' disabled title="Not enough Bolts in the stash"') + '>BRIBE</button></div>';
    }).join('');
    return '<div class="mkWrap"><div class="mkBox fcBox"><div class="mkHead">TRUST FACTOR</div>' + rows + '</div>' +
      '<div class="hubNote">Each bribe is paid from the Bolts in your stash and adds +1 to that faction\'s Trust Factor (from ' + CONFIG.trust.min + ' to +' + CONFIG.trust.max + ').</div></div>';
  }
  function bribeDo(id) {
    var s = Save.current(); if (!s) return;
    var f = HubRules.faction(H, id), r = HubRules.bribe(H, CONFIG.trust, s, id);
    if (r.ok) { say('BRIBED THE ' + f.name + ' FOR ' + r.bolts + ' CR. TRUST ' + r.trust + '.'); if (window.Sfx && Sfx.menuClick) Sfx.menuClick(); }
    else say(r.reason === 'bolts' ? 'NOT ENOUGH BOLTS: ' + r.bolts + ' CR.' : r.reason === 'max' ? 'THE ' + f.name + ' TRUST YOU ALL THEY CAN.' : 'NO SUCH FACTION.');
    Save.write(); renderShop();
  }
  // 2026-11-28: a word on the MARKET tab when she has something for you: a pre-order offer, units you can deliver, or a Wanted item you have
  function marketBadge(s) {
    var m = s && s.market; if (!m || !H.market) return '';
    function have(k) { return QuestRules.have(s, k, HubRules.keyOf); }
    var o = m.order, t = o && o.state === 'offer' ? 'OFFER' : o && o.state === 'open' && o.got < o.need && have(o.key) ? 'DELIVER' : (m.wanted || []).some(function (w) { return w.left && have(w.key); }) ? 'WANTED' : '';
    return t ? ' <small class="mkBadge">' + t + '</small>' : '';
  }
  function orderDo(what) {
    var s = Save.current(); if (!s) return;
    if (what === 'accept') { if (HubRules.acceptOrder(H, s).ok) say('PRE-ORDER ACCEPTED.'); }
    else if (what === 'decline') { HubRules.declineOrder(H, s); say('PRE-ORDER DECLINED.'); }
    else {
      var r = HubRules.deliverOrder(H, s);
      if (r.ok) say('DELIVERED ' + r.n + ' FOR ' + r.credits + ' CR.' + (r.done ? ' PRE-ORDER DONE.' : ''));
      else say(r.reason === 'stash full' ? 'NO ROOM IN THE STASH FOR THE BOLTS.' : 'NOTHING TO DELIVER.');
    }
    Save.write(); renderShop();
  }

  function traders(s) {
    if (!HubRules.isOpen(s, shop.who)) shop.who = 'oldMan';
    if (shop.left === 'market' && !hasMarket(shop.who)) shop.left = 'stock';
    if (shop.left === 'factions' && !hasFactions(shop.who)) shop.left = 'stock';
    if (shop.left === 'quests' && HubRules.isMachine(H, shop.who)) shop.left = 'stock'; // 2026-11-24: a machine has no quests
    if (typeof Onboarding !== 'undefined' && Onboarding.want('accept')) { shop.who = 'oldMan'; shop.left = 'quests'; shop.quest = Onboarding.quest(); } // 2026-11-27: held on the Prologue until it is accepted
    if (typeof Onboarding !== 'undefined' && Onboarding.want('handIn') && shop.who === 'oldMan' && shop.left === 'quests') shop.quest = Onboarding.quest(); // and picked for its hand-in
    var t = HubRules.trader(H, shop.who), col = t.credit, mach = HubRules.isMachine(H, shop.who); // mach (2026-11-24): the HUB vending machine: no portrait, no quests
    // Laurent's wireframe (2026-11-20): left column, the trader (portrait, then the name and lines of text) over STOCK; right
    // column, STASH and INVENTORY as tabs over one big grid. The right column is as wide as the stash grid, at most 62% (the rest scrolls).
    // R1014 (Laurent, second wireframe): the trader switch is a column of square buttons with a profile silhouette on the trader
    // box's right edge, one per trader, each outlined in its credit colour; the picked trader's colour also outlines STOCK.
    // Locked traders: the square stays (outline dimmed), no name in its tooltip [CLAUDE].
    var SIL = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8.5" r="4.6"/><path d="M3 24c0-6 4-9.5 9-9.5s9 3.5 9 9.5z"/></svg>'; // placeholder silhouette
    var strip = H.traders.map(function (r) {
      var open = HubRules.isOpen(s, r.id);
      return '<button class="trPick' + (open ? '' : ' locked') + (r.id === shop.who ? ' lit' : '') + '" style="border-color:' + r.credit + ';color:' + r.credit + '"' +
        (open ? ' data-trader="' + r.id + '" title="' + esc(r.name) + '"' : ' disabled title="Locked"') + '>' + (r.portrait ? '<span class="trFace"><img src="' + r.portrait + '" alt=""></span>' : SIL) + '</button>'; // 2026-11-22 (Laurent): the trader's portrait, cropped to the face; locked ones show it too, dimmed (ui-look.css)
    }).join('');
    var log = shop.log.length ? shop.log.map(function (l) { var w = HubRules.trader(H, l.who || shop.who) || t; return '<div>| &gt;&gt; ' + esc(l.line || l).replace(/(\d+) CR\b/g, function (m, n) { return crHtml(w, n); }) + '</div>'; }).join('') : '<div>| &gt;&gt; <span class="dim">' + (mach && t.blurb ? esc(t.blurb) : esc(greetingFor(t))) + '</span></div>';
    var right = shop.right === 'inv' ? '<div class="shopInvSlot" id="shopInvSlot"></div>'
      : '<div class="shopCases" id="shopCases"></div>' + // 2026-11-28: one window per open storage item (fillGrids)
        '<div class="shopScroll" id="shopSellList"><div class="shopGrid" id="shopStashGrid"></div></div>';
    var rightW = s.stash.cols * cellPx() + 46, nNew = mach ? 0 : QuestRules.offered(questDefs(), s, t.id).available.length;
    // 2026-11-27 (Laurent, R1816 A): the STOCK / QUESTS / MARKET tabs sit above the trader's picture and greeting. On QUESTS the stash side
    // is hidden (kept in the page, display none) and the screen shifts: the trader's picture, greeting and icons make one row across
    // the top, the quest list and description fill the whole width below (ui-look.css .shopWrap.qMode).
    var qMode = shop.left === 'quests';
    return '<div class="shopWrap' + (qMode ? ' qMode' : '') + '" style="grid-template-columns: ' + (qMode ? 'minmax(0, 1fr)' : 'minmax(0, 1fr) min(' + rightW + 'px, 62%)') + '">' +
      // Laurent 2026-11-20: folder tabs that stick out of their box's outline (STOCK, STASH / INVENTORY on top; the trader squares
      // on the trader box's right edge); the picked tab is open into its box (no line between them)
      '<div class="shopLeft">' +
      // 2026-11-21 (Laurent): a QUESTS tab beside STOCK, the trader's quests to browse, accept and complete (traderQuests)
      '<div class="tabRow shopLTabs"><button data-left="stock" class="fTab' + (shop.left === 'stock' ? ' lit" style="border-color:' + col + ';--tc:' + col : '') + '">STOCK</button>' +
      (mach ? '' : '<button data-left="quests" class="fTab' + (shop.left === 'quests' ? ' lit" style="border-color:' + col + ';--tc:' + col : '') + '">QUESTS' + (nNew ? ' <small>' + nNew + ' NEW</small>' : '') + '</button>') +
      (hasMarket(t.id) ? '<button data-left="market" class="fTab' + (shop.left === 'market' ? ' lit" style="border-color:' + col + ';--tc:' + col : '') + '">MARKET' + marketBadge(s) + '</button>' : '') + // 2026-11-23 the Matron's market
      (hasFactions(t.id) ? '<button data-left="factions" class="fTab' + (shop.left === 'factions' ? ' lit" style="border-color:' + col + ';--tc:' + col : '') + '">FACTIONS</button>' : '') + // 2026-11-28 the Prisoner's factions
      '<small>' + (shop.left === 'quests' ? 'ACCEPT, COMPLETE' : shop.left === 'market' ? 'LAST ' + H.market.history + ' RESTOCKS' : shop.left === 'factions' ? 'TRUST, BRIBE' : 'BUY') + '</small></div>' +
      '<div class="trRow"><div class="box2 shopCard"><div class="portrait">' + (t.portrait ? '<img src="' + t.portrait + '" alt="">' : mach ? esc(t.name.toUpperCase()) : 'PORTRAIT TODO') + '</div><div class="shopInfo">' +
      '<div class="trName" style="border-color:' + col + '"><span>' + esc(t.name.toUpperCase()) + '</span><span class="trCr" style="color:' + crCol() + '">' + UiLook.seg7(String(HubRules.balance(H, s)), 22) + ' ' + crTag() + '</span></div>' +
      '<div class="shopLog">' + log + '<div>| &gt;&gt; _</div></div>' +
      '</div></div><div class="trStrip">' + strip + '</div></div>' +
      '<div class="shopStockT">' +
      '<div class="box2 shopSide shopStock" id="shopStockBox" style="border-color:' + col + ';--bc:' + col + '">' +
      (shop.left === 'quests' ? traderQuests(s, t) : shop.left === 'market' ? marketView(s) : shop.left === 'factions' ? factionsView(s, t) :
      '<div class="shopScroll" id="shopBuyList"><div class="shopGrid" id="shopStockGrid"></div><div class="hubNote" id="shopStockNone"></div></div>' +
      '<div class="shopFoot"><div class="shopPick" id="shopPickBuy"></div><button id="shopBuyBtn" class="big">BUY</button></div>') + '</div></div></div>' +
      '<div class="tabbed"><div class="tabRow"><button data-right="stash" class="fTab' + (shop.right === 'stash' ? ' lit' : '') + '">STASH</button>' +
      '<button data-right="inv" class="fTab' + (shop.right === 'inv' ? ' lit' : '') + '">INVENTORY</button><small><span id="shopStashUsed"></span> SELL</small></div>' +
      '<div class="box2 shopSide shopMine">' + right + '<div class="shopFoot"><div class="shopPick" id="shopPickSell"></div><button id="shopSellBtn" class="big">SELL</button></div></div></div>' +
      '</div><div class="shopKeys">' + (qMode ? '&uarr;&darr; NEXT QUEST &nbsp;/&nbsp; ENTER ACCEPT, COMPLETE &nbsp;/&nbsp; RIGHT-CLICK OR DOUBLE-CLICK AN ITEM: ITS DOSSIER' : 'CLICK PICK &nbsp;/&nbsp; SHIFT-CLICK PICK MANY &nbsp;/&nbsp; DRAG, CTRL-CLICK OR ENTER BUY, SELL &nbsp;/&nbsp; RIGHT-CLICK DOSSIER &nbsp;/&nbsp; DOUBLE-CLICK OPEN &nbsp;/&nbsp; &uarr;&darr; NEXT ITEM &nbsp;/&nbsp; &larr;&rarr; STOCK, YOUR ITEMS') + '</div>';
  }

  // The grids, drawn after the tab's HTML is in place. One cell size everywhere: CONFIG.inventory.cellPx.
  var tiles = { buy: {}, sell: {} };
  function tile(it, side, id) {
    var c = cellPx(), sz = InvRules.size(it), el = InvUI.itemEl(it, sz.w || 1, sz.h || 1, c);
    el.style.left = (it.x || 0) * c + 2 + 'px'; el.style.top = (it.y || 0) * c + 2 + 'px';
    var price = side === 'buy' ? buyPrice(id) : sellPrice(it);
    // 2026-11-22 (Laurent, R1345): no item name in the price tooltip either
    el.title = (countOf(it) ? 'x' + countOf(it) + ' ' : '') + '(' + String(it.rarity).toLowerCase() + '): ' + (price === null ? 'this trader won\'t buy it.' : (side === 'buy' ? 'buy for ' : 'sell for ') + price + ' Bolts. Ctrl-click to ' + (side === 'buy' ? 'buy.' : 'sell.'));
    if (price === null) el.style.opacity = '0.45'; // STOCKroom: refused items are dimmed
    if (side === 'sell' && price !== null && hasMarket(shop.who) && Save.current().market) { // 2026-11-28: the Wanted tag (1) and her limit (8)
      var MK = Save.current().market, k0 = HubRules.keyOf(it), want = MarketRules.wantedOf(MK, k0), lft = MarketRules.limitLeft(H.market, MK, k0);
      if (want) { var wt = document.createElement('span'); wt.textContent = 'WANTED'; wt.className = 'mkTag'; el.appendChild(wt); el.title += ' Wanted: x' + want.mult + ' for ' + want.left + ' more.'; }
      if (lft !== null) el.title += lft ? ' ' + lft + ' more of this line at the full price this restock.' : ' She has enough: x' + H.market.limit.past + ' until the next restock.';
    }
    if (side === 'sell' && fullBag(it) && price !== null) { el.style.opacity = '0.6'; el.title = 'Empty it first to sell it. Double-click to open it.'; } // 2026-11-27 (Laurent)
    var srow = side === 'buy' ? rowById(id) : null;
    if (srow && srow.row.given && !HubRules.resaleOf(H, shop.who)) el.title = 'Given to ' + HubRules.trader(H, shop.who).name + '. Not for sale.'; // 2026-11-24; 2026-11-26 the Prisoner sells hers
    var gives = side === 'sell' && giftsTo(it); if (gives && price !== null) el.title = el.title.replace(/sell for 0 Bolts\. Ctrl-click to sell\./, 'give it away (no Bolts).');
    if (srow) { // copies on the shelf (R1006): x2, the infinity sign for Always items; an item you sold is marked SOLD
      var n = document.createElement('span'), r = srow.row;
      n.textContent = r.free ? 'FREE' : r.given ? 'GIVEN' : r.gift ? 'GIFT' : r.sold ? 'SOLD' : r.always ? '\u221e' : r.count > 1 ? 'x' + r.count : '';
      n.style.cssText = 'position:absolute;left:3px;top:1px;font-size:11px;line-height:1;color:#fff;text-shadow:0 0 3px #000,0 0 3px #000;pointer-events:none;z-index:2';
      if (n.textContent) el.appendChild(n);
    }
    // 2026-11-28 (Laurent): the stash's controls. Ctrl-click trades (taken on the press: a Mac turns Ctrl-click into a right-click)
    el.onclick = function (e) { if (dragGone() || e.ctrlKey || e.shiftKey) return; if (side === 'sell' && shop.multi.indexOf(id) >= 0 && shop.multi.length > 1 && keepMulti) { keepMulti = false; return; } pick(side, id); };
    el.onmousedown = function (e) {
      if (e.button === 0 && e.shiftKey && side === 'sell') { e.preventDefault(); multiStart(id); return; } // 2026-11-28: Shift-click picks more than one
      if (e.button === 0 && e.ctrlKey) { e.preventDefault(); ctrlTrade(side, id); return; }
      keepMulti = side === 'sell' && shop.multi.indexOf(id) >= 0; // a press on a picked item keeps the picks (drag them all onto the STOCK)
      dragStart(e, side, id, el); }; // 2026-11-22 (Laurent): drag stock onto your side to buy, your items onto the stock to sell
    if (side === 'sell') el.onmouseenter = function () { multiOver(id); };
    el.oncontextmenu = function (e) { e.preventDefault(); if (e.ctrlKey) return; pick(side, id); if (typeof Dossier !== 'undefined') Dossier.show(it, side === 'buy' ? 'BUY' : 'SELL'); }; // right-click: the Dossier and its tags
    el.ondblclick = function () {
      if (side === 'sell' && it.inner) { // 2026-11-27: a storage item opens (again: closes); 2026-11-28: several can be open, the oldest closes past CONFIG.inventory.maxCases
        var oi = shop.opens.indexOf(it.uid); if (oi >= 0) shop.opens.splice(oi, 1); else { shop.opens.push(it.uid); while (shop.opens.length > Math.max(1, CONFIG.inventory.maxCases || 1)) shop.opens.shift(); }
        shop.sell = null; shop.sure = null; if (window.Sfx && Sfx.pickup) Sfx.pickup(); renderShop(); return; }
      pick(side, id); };
    tiles[side][id] = el;
    return el;
  }
  function ctrlTrade(side, id) {
    if (trade) return;
    if (side === 'sell' && shop.multi.length > 1 && shop.multi.indexOf(id) >= 0) { shop.side = 'sell'; shop.sell = id; doSell(); return; } // 2026-11-28: Ctrl-click a picked item sells all the picks
    if (side === 'sell') shop.multi = [];
    shop.side = side; if (shop[side] !== id) shop.sure = null; shop[side] = id; if (side === 'buy') doBuy(); else doSell(); }
  function pick(side, id) { if (side === 'sell' && shop.multi.length) { shop.multi = []; shop.sure = null; } shop.side = side; if (shop[side] !== id) shop.sure = null; shop[side] = id; pickUi(); }
  // ---- 2026-11-28 (Laurent: "quick select multiple items to batch sell multiple items at once"). Shift-click an item of yours (STASH or
  // INVENTORY tab, an open storage item's too) adds it to the picks, or takes it off; hold Shift and sweep over more items to pick them
  // all (or take them all off, when the sweep started on a picked one). A plain click picks one again. SELL, ENTER, Ctrl-click on a
  // picked item or a drag of one onto the STOCK sells every pick in one go (the trader's own prices; the ones he won't buy, and storage
  // items with something left in them, stay). [CLAUDE] controls.
  var sweep = null, keepMulti = false;
  function multiSet(id, on) {
    var i = shop.multi.indexOf(id);
    if (on && i < 0) { if (!shop.multi.length && shop.sell != null && shop.sell !== id && rowOf(Save.current(), shop.sell)) shop.multi.push(shop.sell); shop.multi.push(id); } // the item picked before joins in
    else if (!on && i >= 0) shop.multi.splice(i, 1);
    shop.side = 'sell'; shop.sure = null; shop.sell = on ? id : shop.multi[shop.multi.length - 1] || null;
  }
  function multiStart(id) {
    if (id == null || trade) return;
    var on = shop.multi.indexOf(id) < 0;
    multiSet(id, on); sweep = { on: on }; pickUi();
  }
  function multiOver(id) { if (!sweep || id == null) return; if ((shop.multi.indexOf(id) >= 0) !== sweep.on) { multiSet(id, sweep.on); pickUi(); } }
  document.addEventListener('mouseup', function () { sweep = null; });
  function multiRows(s) { var out = []; shop.multi.forEach(function (u) { var r = rowOf(s, u); if (r) out.push(r); }); return out; }
  // Is every item inside storage item it picked too (so it is empty by the time its turn comes)?
  function emptiedBy(it) { return !it.inner || (it.inner.items || []).every(function (o) { return shop.multi.indexOf(o.uid) >= 0 && emptiedBy(o); }); }
  function multiSum(rows) {
    var o = { n: 0, cr: 0, refused: 0, full: 0, rare: false, gift: false };
    rows.forEach(function (r) {
      var p = sellPrice(r.it);
      if (p === null) { o.refused++; return; }
      if (fullBag(r.it) && !emptiedBy(r.it)) { o.full++; return; }
      o.n++; o.cr += p; if (r.it.rarity !== 'common') o.rare = true; if (giftsTo(r.it)) o.gift = true;
    });
    return o;
  }
  // Sells (or gives) every pick: the items inside storage first, so a storage item emptied by the sale goes after them
  function doSellMany(asked) {
    var s = Save.current(); if (!s) return;
    var rows = multiRows(s), sum = multiSum(rows);
    if (!sum.n) { say('NOTHING PICKED THAT ' + (sum.refused ? 'HE WILL BUY.' : 'CAN BE SOLD.')); renderShop(); return; }
    if (sum.rare && !asked && shop.sure !== 'multi') { shop.sure = 'multi'; pickUi(); return; } // Uncommon and up among them: asks again
    shop.sure = null;
    var left = shop.multi.slice(), n = 0, cr = 0, gave = 0, lines = [], inv0 = false, stop = false, moved = true;
    while (moved && left.length && !stop) {
      moved = false;
      left.slice().forEach(function (u) {
        if (stop) return;
        var r = rowOf(s, u); if (!r) { left.splice(left.indexOf(u), 1); return; }
        if (sellPrice(r.it) === null || fullBag(r.it)) return; // refused, or not empty (yet)
        var res = HubRules.sell(H, s, shop.who, r.it, r.grid);
        if (!res.ok) { if (res.reason === 'stash full') { stop = true; lines.push('NO ROOM IN THE STASH FOR THE BOLTS.'); } else left.splice(left.indexOf(u), 1); return; }
        left.splice(left.indexOf(u), 1); moved = true; n++;
        if (r.grid !== s.stash) inv0 = true;
        if (res.gift) { gave++; if (res.say) lines.push(res.say); (res.unlocked || []).forEach(function (id) { lines.push('NEW LIGHTER: ' + LighterRules.entry(CONFIG.smoking.colours, id).name); }); }
        else cr += res.credits || 0;
      });
    }
    if (n) say(gave === n ? 'GAVE ' + n + ' ITEMS.' : 'SOLD ' + (n - gave) + ' ITEMS FOR ' + cr + ' CR.' + (gave ? ' GAVE ' + gave + '.' : ''));
    lines.forEach(say);
    shop.multi = left.filter(function (u) { return !!rowOf(s, u); }); if (shop.multi.length < 2) shop.multi = [];
    shop.sell = null; Save.write();
    if (inv0 && invShopOpen && handlers.refreshLoadout) handlers.refreshLoadout();
    renderShop();
  }
  function gridBox(box, cols, rows) { var c = cellPx(); box.style.width = cols * c + 'px'; box.style.height = rows * c + 'px'; box.style.backgroundSize = c + 'px ' + c + 'px'; }
  function fillGrids(s) {
    tiles = { buy: {}, sell: {} };
    var sb = $('shopStockGrid'), c = cellPx(), box = $('shopStockBox');
    if (sb) { // STOCK tab (the QUESTS tab has no grid)
    // STOCK: as many columns as its box (the left column, wireframe 2026-11-20) holds, stockMin to stockMax
    shop.cols = Math.max(shop.stockMin, Math.min(shop.stockMax, Math.floor(((box ? box.clientWidth : 400) - 46) / c)));
    var st = stockRows();
    var tsNo = H.stock && H.stock.traders[shop.who], none = tsNo && !Object.keys(tsNo.sells || {}).length && tsNo.buysTypes && !tsNo.buysTypes.length; // the Prisoner (2026-11-23)
    $('shopStockNone').textContent = none ? 'BUYS NOTHING, SELLS NOTHING.' : st.length ? '' : 'Nothing on the shelf. It restocks after a raid of ' + (H.stock ? H.stock.restockMin : 8) + ' minutes or more.';
    if (st.length) {
      var rows = 0; st.forEach(function (r) { var z = InvRules.size(r.it); rows = Math.max(rows, r.it.y + z.h); });
      gridBox(sb, shop.cols, rows);
      st.forEach(function (r) { sb.appendChild(tile(r.it, 'buy', r.key)); });
    } else { sb.style.width = sb.style.height = '0'; }
    }
    if (shop.right === 'stash') {
      shopInvOff();
      var ab = $('shopStashGrid');
      gridBox(ab, s.stash.cols, s.stash.rows);
      s.stash.items.forEach(function (it) { ab.appendChild(tile(it, 'sell', it.uid)); });
      // 2026-11-27: the open storage item's grid over the stash; its items sell like the stash's. 2026-11-28 (Laurent): one window per
      // open storage item, side by side, the newest last; a storage item inside one opens too
      var cws = $('shopCases'), ocs = shop.opens.map(function (u) { return deepFind([s.stash], u); }).filter(function (o) { return o && o.inner; });
      if (cws) {
        cws.innerHTML = ''; cws.classList.toggle('many', ocs.length > 1);
        ocs.forEach(function (oc) {
          var cw = document.createElement('div'); cw.className = 'shopCase';
          cw.innerHTML = '<div class="shopCaseHead"><span></span><button type="button" data-shopclose="' + esc(String(oc.uid)) + '">CLOSE</button></div><div class="shopCaseScroll"><div class="shopGrid"></div></div>';
          cw.querySelector('span').textContent = oc.name.toUpperCase() + ' ' + InvRules.usedCells(oc.inner) + ' / ' + oc.inner.cols * oc.inner.rows;
          var cg = cw.querySelector('.shopGrid'); gridBox(cg, oc.inner.cols, oc.inner.rows);
          oc.inner.items.forEach(function (it) { var t0 = tile(it, 'sell', it.uid); if (shop.opens.indexOf(it.uid) >= 0) t0.classList.add('opened'); cg.appendChild(t0); });
          cws.appendChild(cw);
        });
      }
      Array.prototype.forEach.call(ab.children, function (el) { if (el._item && shop.opens.indexOf(el._item.uid) >= 0) el.classList.add('opened'); });
      $('shopStashUsed').textContent = InvRules.usedCells(s.stash) + ' / ' + s.stash.cols * s.stash.rows + ' CELLS /';
    } else if (shop.left === 'quests') shopInvOff(); else shopInvOn(); // 2026-11-27 (R1816): no INVENTORY overlay while QUESTS hides the stash side
    pickUi();
  }

  // ---- the INVENTORY tab: the game's inventory screen over the panel; clicks pick and sell instead of dragging ----
  function shopInvOn() {
    if (!invShopOpen) { if (handlers.closeStash) handlers.closeStash(); if (handlers.openStash) handlers.openStash(true); invShopOpen = true; }
    else InvUI.render();
    var inv = $('inv'); inv.classList.add('shopMode');
    shopInvPlace();
  }
  function shopInvOff() { if (invShopOpen && handlers.closeStash) handlers.closeStash(); invShopOpen = false; }
  function shopInvPlace() {
    var slot = $('shopInvSlot'), inv = $('inv'); if (!slot || !inv || !invShopOpen) return;
    var r = slot.getBoundingClientRect();
    inv.style.left = r.left + 'px'; inv.style.top = r.top + 'px'; inv.style.width = r.width + 'px'; inv.style.height = r.height + 'px';
  }
  // The save item behind an inventory tile: a WEAPON slot by its number, the rest by uid (the loadout is a copy with the same uids)
  function invUid(el) {
    var s = Save.current(), wb = el.closest('[id^="invWeapon"]');
    if (wb) { var w = s.loadout.weapons[+wb.id.replace('invWeapon', '')]; return w ? w.uid : null; }
    var it = el._item; return it && rowOf(s, it.uid) ? it.uid : null;
  }
  function invGrab(e) {
    var inv = $('inv'); if (!inv || !inv.classList.contains('shopMode')) return;
    var el = e.target.closest('.item');
    if (e.target === inv) return; // its own scroll bars
    if (!el && e.target.closest('.invCaseP .invHead')) return; // 2026-11-27: an open case's title bar (move it, CLOSE)
    // 2026-11-28 (Laurent: "move items from inside storage in the inventory to other storage or to the inventory"): a plain press goes on
    // to the inventory screen, which drags as in a raid (between your grids, the bag, open storage items, the slots); let go over the
    // STOCK, it sells (InvUI.shopDrop). The press also picks the item. A double-click opens a storage item there (invui.js).
    if (e.type === 'mousedown' && e.button === 0 && !e.ctrlKey && !e.shiftKey && !e.altKey) {
      var u0 = el ? invUid(el) : null; invDragUid = u0;
      if (u0 != null) { if (shop.multi.indexOf(u0) >= 0 && shop.multi.length > 1) { shop.side = 'sell'; shop.sell = u0; pickUi(); } else pick('sell', u0); }
      return;
    }
    e.stopPropagation(); e.preventDefault();
    if (!el) return;
    var uid = invUid(el); if (uid == null) return;
    // 2026-11-28 (Laurent): the stash's controls: Ctrl-click sells, right-click the Dossier, Shift-click picks more than one
    if (e.type === 'mousedown') { if (e.button === 0 && e.ctrlKey) { ctrlTrade('sell', uid); return; } if (e.button === 0 && e.shiftKey) multiStart(uid); return; }
    if (e.type === 'contextmenu') { if (e.ctrlKey) return; pick('sell', uid); if (typeof Dossier !== 'undefined') Dossier.show(el._item, 'SELL'); }
  }
  var invDragUid = null;
  // The inventory screen's drop over the STOCK (or the Matron's MARKET): sells what was dragged (all the picks, when it is one of them)
  function invShopDrop(e) {
    var b = $('shopStockBox'); if (!b || !(shop.left === 'stock' || shop.left === 'market')) return false;
    var r = b.getBoundingClientRect(); if (e.clientX < r.left || e.clientX >= r.right || e.clientY < r.top || e.clientY >= r.bottom) return false;
    var uid = invDragUid; invDragUid = null;
    if (uid != null) setTimeout(function () { sellAsk(uid); }, 0); // after the inventory screen has put the item back
    return true;
  }
  // After the inventory screen draws (shop mode): the picks outlined again, and the save's loadout follows what was moved
  function invAfter() {
    if (!invShopOpen || (InvUI.dragging && InvUI.dragging()) || !handlers.syncLoadout) { invMarks(); return; }
    handlers.syncLoadout(); pickUi(); // pickUi marks them, and its line says where the picked item is now
  }
  // Shift held over the inventory screen's items while sweeping: each one joins the picks
  document.addEventListener('mouseover', function (e) {
    if (!sweep || !invShopOpen) return;
    var el = e.target && e.target.closest ? e.target.closest('#inv .item') : null; if (!el) return;
    multiOver(invUid(el));
  });
  function invMarks() { // the picked item outlined in the inventory screen
    var inv = $('inv'); if (!inv || !inv.classList.contains('shopMode')) return;
    [].forEach.call(inv.querySelectorAll('.item'), function (el) {
      var u = invUid(el), on = shop.sell != null && u === shop.sell;
      el.classList.toggle('shopSel', on); el.classList.toggle('shopFocus', on && shop.side === 'sell');
      el.classList.toggle('shopMulti', u != null && shop.multi.length > 1 && shop.multi.indexOf(u) >= 0); // 2026-11-28
    });
  }

  // The picked items, the BUY / SELL buttons and the line that names the pick, without drawing the grids again (keeps double-clicks)
  function pickUi() {
    var s = Save.current(); if (!s) return;
    if (shop.buy && !tiles.buy[shop.buy]) shop.buy = null;
    var row = shop.sell != null ? rowOf(s, shop.sell) : null; if (!row) shop.sell = null;
    if (shop.multi.length) { var seen0 = mine(s, shop.right).map(function (r) { return r.it.uid; }); shop.multi = shop.multi.filter(function (u) { return seen0.indexOf(u) >= 0; }); } // 2026-11-28: only picks still on this tab
    var many = shop.multi.length > 1;
    ['buy', 'sell'].forEach(function (side) {
      for (var k in tiles[side]) { var el = tiles[side][k], on = String(k) === String(shop[side]); el.classList.toggle('shopSel', on); el.classList.toggle('shopFocus', on && shop.side === side);
        if (side === 'sell') el.classList.toggle('shopMulti', many && shop.multi.some(function (u) { return String(u) === String(k); })); }
    });
    invMarks();
    var bb = $('shopBuyBtn'), sb = $('shopSellBtn'); if (!sb) return;
    var given = shop.buy && rowById(shop.buy) && rowById(shop.buy).row.given && !HubRules.resaleOf(H, shop.who); // 2026-11-24: a gift can't be bought back; 2026-11-26 the Prisoner sells hers (resale)
    if (bb) { bb.disabled = !shop.buy || !!given; bb.classList.toggle('lit', !!shop.buy && !given); }
    var refused = row && sellPrice(row.it) === null; // STOCKroom: this trader won't buy it
    var full = !refused && row && fullBag(row.it); // 2026-11-27 (Laurent): a storage item with something in it can't be sold
    var ms = many ? multiSum(multiRows(s)) : null; // 2026-11-28: several picked
    sb.disabled = !row || refused || full; sb.classList.toggle('lit', !!row && !refused && !full); var G = giftsTo(row && row.it);
    if (ms) { sb.disabled = !ms.n; sb.classList.toggle('lit', !!ms.n); } sb.textContent = refused ? (G ? 'WON\'T TAKE' : 'WON\'T BUY') : full ? 'EMPTY IT FIRST' : row && shop.sure === shop.sell ? (G ? 'SURE? GIVE' : 'SURE? SELL') : G ? 'GIVE' : 'SELL'; // 2026-11-24: the Prisoner takes gifts
    // one pick line per side, beside its button (wireframe 2026-11-20); the side the arrows act on is lit
    var bi = shop.buy && tiles.buy[shop.buy] && tiles.buy[shop.buy]._item, bRow = shop.buy ? rowById(shop.buy) : null;
    var T = HubRules.trader(H, shop.who);
    function line(it, side) {
      return it ? '&gt; ' + esc(itemName(it).toUpperCase()) + (countOf(it) ? ' x' + countOf(it) : '') + '<br><small>' + String((CONFIG.loot.rarityLabel || {})[it.rarity] || it.rarity).toUpperCase() + ' / ' + (it.w || 1) + 'x' + (it.h || 1) + (side === 'sell' && row ? ' / ' + row.from : '') +
        ' / ' + (side === 'buy' ? (given ? 'GIVEN, NOT FOR SALE' : bRow && bRow.row.free ? 'FREE, TAKE IT' : 'BUY ' + crHtml(T, buyPrice(shop.buy))) : sellPrice(it) === null ? 'WON\'T BUY THIS' : G ? 'GIVE (NO BOLTS)' : 'SELL ' + crHtml(T, sellPrice(it))) + '</small>' : '<small>PICK AN ITEM TO ' + side.toUpperCase() + '</small>';
    }
    var pb = $('shopPickBuy'), ps = $('shopPickSell');
    if (pb) pb.innerHTML = line(bi, 'buy'); ps.innerHTML = line(row && row.it, 'sell');
    if (ms) { // 2026-11-28: the picks, counted and priced together
      sb.textContent = !ms.n ? (ms.refused ? 'WON\'T BUY' : 'EMPTY IT FIRST') : (shop.sure === 'multi' ? 'SURE? ' : '') + (ms.gift ? 'GIVE ' : 'SELL ') + ms.n;
      ps.innerHTML = '&gt; ' + shop.multi.length + ' ITEMS PICKED<br><small>' + (ms.n ? (ms.gift ? 'GIVE ' + ms.n : 'SELL ' + ms.n + ' FOR ' + crHtml(T, ms.cr)) : 'NONE CAN BE SOLD') +
        (ms.refused ? ' / ' + ms.refused + ' HE WON\'T BUY' : '') + (ms.full ? ' / ' + ms.full + ' NOT EMPTY' : '') + ' / SHIFT-CLICK TO ADD OR DROP</small>';
    }
    if (pb) pb.classList.toggle('on', shop.side === 'buy'); ps.classList.toggle('on', shop.side === 'sell');
    var f = shop.side === 'buy' ? tiles.buy[shop.buy] : tiles.sell[shop.sell];
    if (f && f.scrollIntoView) f.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  // Buy the picked stock row. 2026-11-22 (Laurent): a row with more than one copy (or an Always row) asks how many first (tradePop);
  // the copies not taken stay on the shelf. inv true: into your inventory grid (dropped on the INVENTORY tab), else the stash.
  function doBuy(inv) {
    var s = Save.current(); if (!s || !shop.buy) return;
    var row = rowById(shop.buy), nm = row ? itemName(row.it).toUpperCase() : shop.buy; // named before the last copy leaves the shelf
    var into = inv && s.loadout && s.loadout.inv ? s.loadout.inv : null, where = into ? 'INTO YOUR INVENTORY' : 'INTO THE STASH';
    var many = row && (row.row.always || row.row.count > 1), max = HubRules.buyable(H, s, shop.who, shop.buy), rid = shop.buy;
    function go(n) {
      var r = HubRules.buyMany(H, CONFIG.loot, CONFIG.meds, CONFIG.weapons, s, shop.who, rid, n, make, CONFIG.loot.stackLimit, into);
      if (r.ok && row && row.row.gift) { say('GIFT CLAIMED. EVERYTHING IN THE BOX IS IN THE STASH.'); Save.write(); }
      else if (r.ok) { say('BOUGHT ' + nm + (r.n > 1 ? ' x' + r.n : '') + ' FOR ' + r.cost + ' CR. ' + where + '.' + (r.n < n ? ' NO ROOM FOR THE REST.' : '')); Save.write(); if (into && handlers.refreshLoadout) handlers.refreshLoadout(); }
      else say({ credits: 'NOT ENOUGH BOLTS FOR ' + nm + '.', 'stash full': 'NO ROOM IN THE STASH FOR ' + nm + '.', 'gift room': 'NOT ENOUGH ROOM IN THE STASH FOR EVERYTHING IN THE BOX.', 'no room': 'NO ROOM IN YOUR INVENTORY FOR ' + nm + '.', locked: 'TRADER LOCKED.', given: 'A GIFT. NOT FOR SALE.' }[r.reason] || 'CANNOT BUY ' + nm + ' (' + r.reason + ').');
      renderShop();
    }
    if (many && max > 1) { tradePop({ kind: 'buy', it: row.it, max: max, unit: buyPrice(rid), onAccept: go }); return; }
    go(1);
  }
  function doSell() {
    if (shop.multi.length > 1) { doSellMany(); return; } // 2026-11-28: the picks, all at once
    var s = Save.current(); if (!s || shop.sell == null) return;
    var row = rowOf(s, shop.sell); if (!row) return;
    var it = row.it, nm = itemName(it).toUpperCase();
    if (it.rarity !== 'common' && shop.sure !== it.uid) { shop.sure = it.uid; pickUi(); return; } // Uncommon and up: asks again (a drag's pop-up already asked)
    shop.sure = null;
    var r = HubRules.sell(H, s, shop.who, it, row.grid);
    if (r.ok) {
      if (r.gift) { var LC = CONFIG.smoking.colours, un = (r.unlocked || []).map(function (id) { return LighterRules.entry(LC, id).name; }); // 2026-11-24: a gift to the Prisoner
        say('GAVE ' + nm + (countOf(it) ? ' x' + countOf(it) : '') + '.'); if (r.say) say(r.say); un.forEach(function (n) { say('NEW LIGHTER: ' + n); }); } // one short line each: the log box is one line wide
      else say('SOLD ' + nm + (countOf(it) ? ' x' + countOf(it) : '') + ' FOR ' + r.credits + ' CR.');
      shop.sell = null; Save.write();
      if (invShopOpen && row.grid !== s.stash && handlers.refreshLoadout) handlers.refreshLoadout(); // the inventory screen shows the loadout again
    }
    else say(r.reason === 'stash full' ? 'NO ROOM IN THE STASH FOR THE BOLTS.' : r.reason === 'not empty' ? 'EMPTY THE ' + nm + ' FIRST.' : r.reason === 'refused' ? 'WON\'T BUY ' + nm + '.' : 'CANNOT SELL ' + nm + ' (' + r.reason + ').');
    renderShop();
  }
  function renderShop() { // keeps the scroll where it was
    var ids = ['shopBuyList', 'shopSellList'], keep = ids.map(function (id) { var e = $(id); return e ? [e.scrollTop, e.scrollLeft] : null; });
    var inv = $('inv'), it0 = inv ? inv.scrollTop : 0;
    render();
    ids.forEach(function (id, i) { var e = $(id); if (e && keep[i]) { e.scrollTop = keep[i][0]; e.scrollLeft = keep[i][1]; } });
    if (inv && invShopOpen) inv.scrollTop = it0;
  }
  function shopKey(e) {
    var scr = $('hub'); if (tab !== 'traders' || !scr || scr.classList.contains('hidden') || !Save.current()) return;
    var k = e.key;
    if ($('tradePop')) return; // tradeKey has the keys
    if ($('questPop')) { if (k === 'Enter' || k === 'Escape' || k === ' ') { e.preventDefault(); popOk(); } return; } // the quest pop-up takes the keys while it is up
    if (shop.left === 'quests' && shop.side === 'buy' && (k === 'ArrowUp' || k === 'ArrowDown' || k === 'Enter')) { e.preventDefault(); questKey(k); return; } // the QUESTS tab: step the list, ENTER accepts or completes
    if ((k === 'ArrowLeft' || k === 'ArrowRight') && shop.left === 'quests') { e.preventDefault(); return; } // 2026-11-27 (R1816): no sell side on QUESTS
    if (k === 'ArrowLeft' || k === 'ArrowRight') { shop.side = k === 'ArrowLeft' ? 'buy' : 'sell'; e.preventDefault(); pickUi(); return; }
    if (k === 'ArrowUp' || k === 'ArrowDown') {
      e.preventDefault();
      var keys = shop.side === 'buy' ? stockRows().map(function (r) { return r.key; }) : mine(Save.current(), shop.right).map(function (r) { return r.it.uid; });
      if (!keys.length) return;
      var i = keys.indexOf(shop[shop.side]), n = i < 0 ? 0 : Math.max(0, Math.min(keys.length - 1, i + (k === 'ArrowUp' ? -1 : 1)));
      shop[shop.side] = keys[n]; shop.sure = null; pickUi(); return;
    }
    if (k === 'Enter') { e.preventDefault(); if (shop.side === 'buy') doBuy(); else doSell(); }
  }

  // ---- Trade pop-ups (2026-11-22, Laurent): BUY a row with more than one copy asks how many (- / + / ACCEPT / DECLINE); a sale
  // dragged onto the STOCK asks to confirm. Space accepts, Tab declines (also Enter / Esc [CLAUDE]); arrows or + / - change the
  // number. o: { kind 'buy' | 'sell', it, max (buy), unit (CR each, buy), credits (sell), onAccept(n), onDecline }
  var trade = null;
  function tradePop(o) {
    tradeClose(false);
    var scr = $('hub'), T = HubRules.trader(H, shop.who); if (!scr) return;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); // Space must not also press the last clicked button
    var pad = typeof Input !== 'undefined' && Input.device && Input.device() === 'pad'; // the key names on the buttons follow the last device used
    trade = o; o.n = 1; // starts at 1 [CLAUDE]; the copies not taken stay on the shelf
    var el = document.createElement('div'); el.id = 'tradePop'; el.className = 'qPopBack';
    el.innerHTML = '<div class="box2 qPop tPop" style="border-color:' + T.credit + ';--bc:' + T.credit + '">' +
      '<div class="qPopHead" style="color:' + T.credit + '">' + (o.kind === 'buy' ? 'BUY FROM ' : giftsTo(o.it) ? 'GIVE TO ' : 'SELL TO ') + esc(T.name.toUpperCase()) + '</div>' +
      '<div class="tPopItem"><div id="tradePopTile"></div><span>' + (o.label ? esc(o.label) : esc(itemName(o.it).toUpperCase()) + (o.kind === 'sell' && countOf(o.it) ? ' x' + countOf(o.it) : '')) + '</span></div>' + // label (2026-11-28): several picks
      (o.kind === 'buy' ? '<div class="tPopQty"><button data-q="-1">&minus;</button><b id="tradePopN"></b><button data-q="1">+</button><small>OF ' + o.max + '</small></div>' : '') +
      '<div class="qPopLine lit" id="tradePopCost"></div>' +
      '<div class="tPopBtns"><button id="tradePopNo" class="big">DECLINE <small>' + (pad ? 'B' : 'TAB') + '</small></button><button id="tradePopYes" class="big lit">ACCEPT <small>' + (pad ? 'A' : 'SPACE') + '</small></button></div></div>';
    scr.appendChild(el); document.body.classList.add('tradePopUp'); // over the INVENTORY tab's screen too (ui-look.css)
    var sz = InvRules.size(o.it), t = InvUI.itemEl(o.it, sz.w || 1, sz.h || 1, cellPx()); t.style.position = 'relative'; t.style.left = t.style.top = '0';
    $('tradePopTile').appendChild(t);
    el.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.q) tradeStep(+b.dataset.q); else if (b.id === 'tradePopYes') tradeClose(true); else if (b.id === 'tradePopNo') tradeClose(false);
    });
    tradeShow();
    if (window.Sfx && Sfx.menuClick) Sfx.menuClick();
  }
  function tradeShow() {
    var o = trade; if (!o) return;
    var T = HubRules.trader(H, shop.who), n = $('tradePopN'); if (n) n.textContent = o.n;
    $('tradePopCost').innerHTML = o.kind === 'buy' ? 'TOTAL ' + crHtml(T, o.n * o.unit) : (o.gift !== undefined ? o.gift : giftsTo(o.it)) ? 'A GIFT: NO BOLTS' : 'YOU GET ' + crHtml(T, o.credits);
  }
  function tradeStep(d) { var o = trade; if (!o || o.kind !== 'buy') return; o.n = Math.max(1, Math.min(o.max, o.n + d)); tradeShow(); }
  function tradeClose(ok) {
    var o = trade, el = $('tradePop'); trade = null; if (el) el.remove(); document.body.classList.remove('tradePopUp');
    if (!o) return;
    if (ok) o.onAccept(o.n); else { if (o.onDecline) o.onDecline(); say('NO DEAL.'); renderShop(); }
  }
  function tradeKey(e) {
    if (!trade || !$('tradePop')) return;
    var k = e.key;
    if (k === ' ' || k === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); tradeClose(true); return; }
    if (k === 'Tab' || k === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); tradeClose(false); return; }
    if (k === 'ArrowUp' || k === 'ArrowRight' || k === '+' || k === '=') { e.preventDefault(); e.stopImmediatePropagation(); tradeStep(1); return; }
    if (k === 'ArrowDown' || k === 'ArrowLeft' || k === '-') { e.preventDefault(); e.stopImmediatePropagation(); tradeStep(-1); return; }
    e.stopImmediatePropagation(); // nothing else behind the pop-up
  }
  // The pad in a trade pop-up (2026-11-22, Laurent): A accepts, B declines, D-pad or right stick right / up +1, left / down -1.
  // u = the game's pad menu input (player.js a.ui). Returns true when a pop-up was up (it takes the pad; nothing behind it moves).
  function tradePad(u) {
    if (!trade || !$('tradePop') || !u) return false;
    if (u.a) { tradeClose(true); return true; }
    if (u.bPressed) { tradeClose(false); return true; }
    if (u.nav === 'right' || u.nav === 'up') tradeStep(1); else if (u.nav === 'left' || u.nav === 'down') tradeStep(-1);
    return true;
  }
  // Sell with a confirm pop-up (a drag onto the STOCK)
  function sellAsk(uid) {
    var s = Save.current(), row = s && rowOf(s, uid); if (!row) return;
    if (shop.multi.length > 1 && shop.multi.indexOf(uid) >= 0) { // 2026-11-28: one of the picks dragged onto the STOCK: all of them, one pop-up
      var ms = multiSum(multiRows(s)); shop.side = 'sell'; shop.sell = uid; pickUi();
      if (!ms.n) { say('NONE OF THESE CAN BE SOLD HERE.'); renderShop(); return; }
      tradePop({ kind: 'sell', it: row.it, label: ms.n + ' ITEMS', credits: ms.cr, gift: ms.gift, onAccept: function () { doSellMany(true); } });
      return;
    }
    shop.side = 'sell'; shop.sell = uid; pickUi();
    var got = sellPrice(row.it);
    if (got === null) { say('WON\'T BUY ' + itemName(row.it).toUpperCase() + '.'); renderShop(); return; }
    if (row.it.inner && row.it.inner.items && row.it.inner.items.length) { say('EMPTY THE ' + itemName(row.it).toUpperCase() + ' FIRST.'); renderShop(); return; }
    tradePop({ kind: 'sell', it: row.it, credits: got, onAccept: function () { shop.sell = uid; shop.sure = uid; doSell(); } });
  }

  // ---- Drag between the two sides (2026-11-22, Laurent): a STOCK tile dropped on your side (STASH or INVENTORY tab) buys it, into
  // that place; one of your items dropped on the STOCK sells it. A drag starts after CONFIG.hub.dragPx of movement, so a click
  // still picks. The tile stays where it is; a ghost follows the mouse.
  var drag = null, dragEnd = 0;
  function dragGone() { return Date.now() - dragEnd < 250; } // the click that ends a drag picks nothing
  function dragStart(e, side, id, el) {
    if (e.button !== 0 || trade) return;
    if (side === 'buy' && shop.left !== 'stock') return;
    drag = { side: side, id: id, el: el, x: e.clientX, y: e.clientY, ghost: null };
    e.preventDefault();
  }
  function dragTarget(x, y) {
    var at = document.elementFromPoint(x, y); if (!at || !drag) return null;
    if (drag.side === 'buy') {
      if (shop.right === 'inv' && at.closest('#inv')) return 'inv';
      if (at.closest('.shopMine')) return shop.right === 'inv' ? 'inv' : 'stash';
      return null;
    }
    return at.closest('#shopStockBox') && (shop.left === 'stock' || shop.left === 'market') ? 'stock' : null; // 2026-11-27 (Laurent): sell to the Matron from her MARKET tab too
  }
  function dragMove(e) {
    if (!drag) return;
    if (!drag.ghost) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < ((H && H.dragPx) || 5)) return;
      var r = drag.el.getBoundingClientRect(), g = drag.el.cloneNode(true);
      g.id = ''; g.className += ' tradeGhost'; g.style.cssText += ';position:fixed;left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px;height:' + r.height + 'px;pointer-events:none;z-index:70;opacity:0.85';
      drag.dx = drag.x - r.left; drag.dy = drag.y - r.top; drag.ghost = g; document.body.appendChild(g);
      drag.el.style.opacity = '0.4';
      document.body.classList.add(drag.side === 'buy' ? 'tradeDragBuy' : 'tradeDragSell');
    }
    drag.ghost.style.left = e.clientX - drag.dx + 'px'; drag.ghost.style.top = e.clientY - drag.dy + 'px';
    var t = dragTarget(e.clientX, e.clientY);
    document.body.classList.toggle('tradeDropOk', !!t);
  }
  function dragUp(e) {
    if (!drag) return;
    var d = drag; drag = null;
    if (!d.ghost) return; // a click, not a drag
    d.ghost.remove(); d.el.style.opacity = '';
    document.body.classList.remove('tradeDragBuy', 'tradeDragSell', 'tradeDropOk');
    dragEnd = Date.now();
    drag = d; var t = dragTarget(e.clientX, e.clientY); drag = null;
    if (!t) return;
    if (d.side === 'buy') { shop.side = 'buy'; shop.buy = d.id; doBuy(t === 'inv'); }
    else sellAsk(d.id);
  }

  // ---- The trader's QUESTS tab (2026-11-21, Laurent: "browse, accept, and complete the available quests"). Left: the trader's
  // quests in groups (AVAILABLE, ACTIVE, FINISHED, and LATER for a level lock [CLAUDE]); right: the picked quest's briefing,
  // goals with counts and rewards; the foot button accepts or completes it. Quests that wait on another quest stay hidden.
  // Rules: rules/quests.js; quests: CONFIG.hub.quests.list (none yet; the debug panel's "Sample quests" adds TODO ones).
  var QS_KEY = 'dto.hub.questSamples';
  function samplesOn() { if (CONFIG.build && CONFIG.build.demo) return false; try { return sessionStorage.getItem(QS_KEY) === '1'; } catch (e) { return false; } } // 2026-11-26: never in the demo (the 21 real quests only)
  function questDefs() { var Q = H.quests || {}; return objDefs((Q.list || []).concat(samplesOn() ? Q.samples || [] : [])); }
  // 2026-11-23 (R1394): goals that name a map objective take its props / rooms, tool, time and label from the map file
  function objDefs(d) { return typeof ObjectiveRules !== 'undefined' && typeof MapLoader !== 'undefined' && MapLoader.objectivesOf ? ObjectiveRules.resolveDefs(d, MapLoader.objectivesOf) : d; }
  var qNames = {};
  function keyName(key) { if (!(key in qNames)) { var it = questMake(key); qNames[key] = it ? itemName(it) : key; } return qNames[key]; }
  function mapName(m) { return ((H.quests && H.quests.maps) || {})[m] || m; }
  function goalText(g) {
    if (g.text) return g.text;
    var n = Math.max(1, g.count || 1), on = g.map ? ' ON ' + mapName(g.map) : '';
    if (g.kind === 'kill') { var nm = ((H.record && H.record.names) || {})[g.who] || g.who; return 'KILL ' + n + ' ' + nm + on; }
    if (g.kind === 'extract') return 'EXTRACT' + (g.map ? ' FROM ' + mapName(g.map) : '') + (n > 1 ? ' ' + n + ' TIMES' : '');
    if (g.kind === 'handIn') return 'HAND IN ' + n + ' ' + keyName(g.item);
    if (g.kind === 'fetch') return 'FIND ' + (n > 1 ? n + ' ' : 'THE ') + keyName(g.item) + on;
    if (g.kind === 'repair') return 'REPAIR ' + ((g.props || []).length > 1 ? (g.props || []).length + ' ' : 'THE ') + (g.label || 'TODO_MACHINE') + on;
    if (g.kind === 'own') return 'FIND ' + keyName(g.item) + on; // 2026-11-27
    if (g.kind === 'mark') return 'MARK ' + ((g.rooms || []).length > 1 ? (g.rooms || []).length + ' ROOMS' : 'THE ROOM') + ' WITH A LIGHT STICK' + on;
    if (g.kind === 'reach') return 'GET TO THE ROOM' + on; // 2026-11-28 (every quest's Reach goal has its own text)
    return 'TODO_GOAL_TEXT'; // flag goals: the flag's id is never shown (R958)
  }
  function rewardHtml(d, t, noItems) { // noItems (2026-11-27): the items are in a grid above
    var r = d.rewards || {}, out = [];
    if (r.xp) out.push('+' + r.xp + ' XP');
    if (r.credits) out.push(crHtml(t, r.credits));
    if (!noItems) (r.items || []).forEach(function (x) { out.push(esc(keyName(x.item).toUpperCase()) + ((x.count || 1) > 1 ? ' x' + x.count : '')); });
    (r.unlock || []).forEach(function (id) { var u = HubRules.trader(H, id); if (u) out.push('UNLOCKS ' + esc(u.name.toUpperCase())); });
    (r.flags || []).forEach(function (f) { var nm = ((H.quests && H.quests.flagNames) || {})[f]; if (nm) out.push(esc(nm)); }); // 2026-11-26: a flag reward that has a name
    return out.length ? out.join(' &nbsp;/&nbsp; ') : noItems && (r.items || []).length ? '' : '<span class="dim">NONE</span>';
  }
  // 2026-11-27 (Laurent, R1808, R1809): clue words, marked by hand with *asterisks* in a quest's dialogue or task text, lit amber bold
  function clueHtml(str) { return esc(str).replace(/\*([^*\n]+)\*/g, '<b class="qClue">$1</b>'); }
  // 2026-11-27 (Laurent): a quest's items in grids, seen before accepting and on the QUESTS tabs: what its goals ask for (fetch,
  // hand-in, own), what it gives on accept and its reward items. Right-click or double-click a tile: its Dossier (R1810).
  function questItems(d) {
    var need = [], give = [], rew = [];
    (d.goals || []).forEach(function (g) { if ((g.kind === 'fetch' || g.kind === 'handIn' || g.kind === 'own') && g.item) need.push({ item: g.item, count: g.kind === 'own' ? 1 : g.count || 1 }); });
    if (d.start && d.start.lighter) give.push({ lighter: true });
    ((d.start && d.start.items) || []).forEach(function (x) { give.push({ item: x.item, count: x.count || 1 }); });
    ((d.rewards && d.rewards.items) || []).forEach(function (x) { rew.push({ item: x.item, count: x.count || 1 }); });
    return { need: need, give: give, rew: rew };
  }
  function itemsBox(list) { return list.length ? '<div class="qItems" data-qitems="' + esc(JSON.stringify(list)).replace(/"/g, '&quot;') + '"></div>' : ''; }
  var qTiles = {}; // one made item per key, so a tile does not change between draws
  function questTile(x) {
    if (x.lighter) return { kind: 'lighter', rarity: 'common', name: 'Lighter', look: typeof LighterRules !== 'undefined' ? LighterRules.look(CONFIG.smoking.colours, Save.current()).id : null };
    if (!(x.item in qTiles)) qTiles[x.item] = questMake(x.item) || null;
    var it = qTiles[x.item]; if (!it) return null;
    it = JSON.parse(JSON.stringify(it));
    if ((it.kind === 'ammo' || it.stack) && x.count > 1) it.count = x.count; // a stack shows its count on the tile
    return it;
  }
  function fillQuestItems(root) {
    if (!root || typeof InvUI === 'undefined' || !InvUI.itemEl) return;
    var c = Math.round(cellPx() * 0.8);
    Array.prototype.forEach.call(root.querySelectorAll('.qItems[data-qitems]'), function (box) {
      var list = []; try { list = JSON.parse(box.dataset.qitems); } catch (e) {}
      box.removeAttribute('data-qitems');
      list.forEach(function (x) {
        var it = questTile(x); if (!it) return;
        var sz = x.lighter ? { w: 2, h: 1 } : InvRules.size(it), cell = document.createElement('div'); cell.className = 'qPopItem';
        var el = InvUI.itemEl(it, sz.w || 1, sz.h || 1, c); el.style.position = 'relative'; el.style.left = el.style.top = '0';
        if (x.lighter) el.innerHTML = '';
        cell.appendChild(el);
        var nm = document.createElement('span'); nm.textContent = (x.lighter ? 'LIGHTER' : itemName(it).toUpperCase()) + (x.count > 1 && !countOf(it) ? ' x' + x.count : countOf(it) ? ' x' + countOf(it) : ''); cell.appendChild(nm);
        if (!x.lighter) {
          var dos = function (e) { e.preventDefault(); e.stopPropagation(); if (typeof Dossier !== 'undefined') Dossier.show(it, null); };
          el.oncontextmenu = dos; el.ondblclick = dos;
        }
        box.appendChild(cell);
      });
    });
  }
  // The quest's details, shared by the trader's QUESTS tab and the drop-down on the QUESTS tables (2026-11-27, Laurent: "the objectives
  // should be the first thing listed under the quest's name", in the trader's colour, R1809). o: { st (QuestRules.blocked), defs,
  // live (in a raid: [{ goal, now, need }] for this quest, QuestRules.live), table (true: the drop-down, no name bar) }
  function questInfo(d, s, t, o) {
    o = o || {}; var st = o.st, defs = o.defs || questDefs(), gs = QuestRules.goals(d, s, HubRules.keyOf);
    if (o.live) o.live.forEach(function (r) { var g = gs[r.goal]; if (g && !g.ok) { g.now = r.now; g.ok = r.now >= r.need; g.lastRaid = false; } });
    var goals = gs.map(function (g) {
      return '<div class="tqGoal' + (g.ok ? ' ok' : '') + '" style="--tc:' + t.credit + '"><span>' + (g.ok ? '[X] ' : '[ ] ') + esc(goalText(g.goal).toUpperCase()) + '</span>' + (st === 'active' && g.need > 1 ? '<b>' + (g.lastRaid && g.now ? '<small>LAST RAID </small>' : '') + g.now + ' / ' + g.need + '</b>' : '') + '</div>';
    }).join('') || '<div class="tqGoal ok"><span>TODO_GOALS</span></div>';
    var I = questItems(d), oneRaid = d.oneRaid ? ' <small>' + ((d.goals || []).some(function (g) { return g.kind === 'mark'; }) ? 'ALL MARKS IN ONE RAID' : 'ALL KILLS IN ONE RAID') + '</small>' : '';
    return (o.table ? '' : '<div class="tqName" style="border-color:' + t.credit + '">' + esc((d.name || d.id).toUpperCase()) + '</div>') +
      '<div class="tqLabel tqObjL" style="color:' + t.credit + '">OBJECTIVES' + oneRaid + '</div><div class="tqGoals">' + goals + '</div>' +
      (o.table ? '' : '<div class="shopSub">' + esc((d.location || 'Any location').toUpperCase()) + (d.level > 1 ? ' / LEVEL ' + d.level + '+' : '') + '</div>') +
      (I.need.length ? '<div class="tqLabel">ITEMS TO BRING</div>' + itemsBox(I.need) : '') +
      (d.dialogue ? '<div class="tqSay"><span style="color:' + t.credit + '">' + esc(t.name.toUpperCase()) + '</span>' + clueHtml(d.dialogue) + '</div>' : '') + // 2026-11-24 (R1413): the trader's words above the task
      '<div class="tqText">' + clueHtml(d.text || 'TODO_BRIEFING') + '</div>' +
      (I.give.length ? '<div class="tqLabel">' + (st === null ? 'GIVEN ON ACCEPT' : 'GIVEN AT THE START') + '</div>' + itemsBox(I.give) +
        (st === null ? '<div class="tqHint">' + (d.start && d.start.items ? 'Sent to your stash.' : '') + (d.start && d.start.lighter ? (d.start.items ? ' ' : '') + 'The Lighter goes straight into your LIGHTER slot (part of your gear for good).' : '') + '</div>' : '') : '') + // 2026-11-24
      '<div class="tqLabel">REWARDS</div>' + itemsBox(I.rew) + '<div class="tqRew">' + rewardHtml(d, t, true) + '</div>' +
      (!o.table && st === 'active' && gs.some(function (g) { return g.goal.kind === 'handIn' || g.goal.kind === 'fetch'; }) ? '<div class="tqHint">Hand-in items are taken from your stash, then your grid and bag.</div>' : '') +
      (d.choice && st !== 'done' && st !== 'failed' ? '<div class="tqHint tqChoice">A CHOICE FOR GOOD: ' + esc(QuestRules.rivals(defs, d).map(function (x) { return (x.name || x.id) + ' (' + ((HubRules.trader(H, x.trader) || { name: x.trader }).name) + ')'; }).join(', ').toUpperCase()) + ' FAILS FOR GOOD AS SOON AS THIS ONE\'S GOALS ARE ALL MET, AND THE OTHER WAY ROUND.</div>' : '') + // 2026-11-26
      (st === 'failed' ? '<div class="tqHint tqChoice">FAILED: ' + esc(((QuestRules.find(defs, (s.quests[d.id] || {}).failedBy) || {}).name || 'the other choice').toUpperCase()) + ' WAS DONE FIRST.</div>' : '');
  }
  function questList(s, who) { var o = QuestRules.offered(questDefs(), s, who); return { o: o, all: o.available.concat(o.active, o.done, o.failed || [], o.later) }; }
  function traderQuests(s, t) {
    var defs = questDefs(), L = questList(s, t.id), o = L.o;
    QuestRules.refresh(defs, s, HubRules.keyOf);
    if (!L.all.some(function (d) { return d.id === shop.quest; })) shop.quest = L.all.length ? L.all[0].id : null;
    function rowsOf(list, label, cls) {
      if (!list.length) return '';
      return '<div class="tqHead">' + label + ' <small>' + list.length + '</small></div>' + list.map(function (d) {
        var pct = Math.round(QuestRules.progressOf(d, s, HubRules.keyOf) * 100);
        return '<button class="tqRow ' + cls + (d.id === shop.quest ? ' lit' : '') + '" data-quest="' + esc(d.id) + '"><span>' + esc(d.name || d.id) + '</span>' +
          '<small>' + (cls === 'later' ? 'LEVEL ' + (d.level || 1) : cls === 'failed' ? 'FAILED' : cls === 'done' ? 'DONE' : cls === 'active' ? pct + '%' : 'NEW') + '</small></button>';
      }).join('');
    }
    var list = rowsOf(o.available, 'AVAILABLE', 'avail') + rowsOf(o.active, 'ACTIVE', 'active') + rowsOf(o.done, 'FINISHED', 'done') + rowsOf(o.failed || [], 'FAILED', 'failed') + rowsOf(o.later, 'LATER', 'later');
    var d = shop.quest ? QuestRules.find(defs, shop.quest) : null, det = '', btn = '<button id="tqBtn" class="big" disabled>ACCEPT</button>';
    if (d) {
      var st = QuestRules.blocked(defs, s, d);
      det = questInfo(d, s, t, { st: st, defs: defs }); // 2026-11-27 (Laurent): objectives first under the name, clues lit, item grids (questInfo)
      if (st === null) btn = '<button id="tqBtn" class="big lit" data-qdo="accept">ACCEPT</button>';
      else if (st === 'active') { var ok = QuestRules.canComplete(d, s, HubRules.keyOf); btn = '<button id="tqBtn" class="big' + (ok ? ' lit' : '') + '" data-qdo="complete"' + (ok ? '' : ' disabled') + '>' + (shop.qNote || 'COMPLETE') + '</button>'; }
      else if (st === 'done') btn = '<button id="tqBtn" class="big" disabled>FINISHED</button>';
      else if (st === 'failed') btn = '<button id="tqBtn" class="big" disabled>FAILED</button>';
      else btn = '<button id="tqBtn" class="big" disabled>LEVEL ' + (d.level || 1) + '</button>';
    }
    var none = defs.some(function (x) { return x.trader === t.id; }) ? 'Nothing to take on here yet.' : 'No quests from ' + t.name + ' yet.';
    return '<div class="tqWrap"><div class="shopScroll tqList" id="tqList">' + (list || '<div class="hubNote">' + esc(none) + '</div>') + '</div>' +
      '<div class="shopScroll tqDet">' + det + '</div></div>' +
      '<div class="shopFoot"><div class="shopPick on">' + (d ? '&gt; ' + esc((d.name || d.id).toUpperCase()) + '<br><small>' + (QuestRules.blocked(defs, s, d) === 'active' ? Math.round(QuestRules.progressOf(d, s, HubRules.keyOf) * 100) + '% DONE' : String(QuestRules.blocked(defs, s, d) || 'available').toUpperCase()) + '</small>' : '<small>PICK A QUEST</small>') + '</div>' + btn + '</div>';
  }
  // 2026-11-28 (Laurent: "should be able to complete a quest from quest tab"): qid given = COMPLETE pressed in a quest's drop-down on
  // the HUB QUESTS tab (quests below); the same rules, rewards and pop-up, then the QUESTS tab is drawn again (back)
  function questDo(what, qid) {
    var fromTab = !!qid; qid = qid || shop.quest;
    var s = Save.current(), d = s && qid && QuestRules.find(questDefs(), qid); if (!d) return;
    var back = fromTab ? render : renderShop;
    if (fromTab) delete qs.note[qid]; else shop.qNote = '';
    var flags0 = mapSig(s);
    var stashCtx = { make: questMake,
      canPay: function (n, made) { var g = JSON.parse(JSON.stringify(s.stash)); (made || []).forEach(function (it) { InvRules.autoAdd(g, JSON.parse(JSON.stringify(it)), CONFIG.loot.stackLimit); }); return HubRules.canEarn(H, { stash: g }, n); }, // the Bolts reward needs room beside the item rewards
      pay: function (n) { HubRules.earn(H, s, n); },
      hold: function (items, bolts) { var b = HubRules.holdGift(H, s, d.trader, items, bolts); if (b) { held = b; got.push(JSON.parse(JSON.stringify(b))); } }, // stash full: the trader holds it (2026-11-23)
      fits: function (items) { var g = JSON.parse(JSON.stringify(s.stash)); return items.every(function (it) { return InvRules.autoAdd(g, JSON.parse(JSON.stringify(it)), CONFIG.loot.stackLimit); }); },
      add: function (it) { got.push(JSON.parse(JSON.stringify(it))); return InvRules.autoAdd(s.stash, it, CONFIG.loot.stackLimit); } };
    var got = [], held = null; // items given into the stash, for the pop-up; held = the Gift Box the trader keeps when the stash is full
    if (what === 'accept') {
      if (QuestRules.accept(questDefs(), s, d.id, Date.now(), stashCtx)) {
        var lit = !!(d.start && d.start.lighter); // 2026-11-24 (Laurent): the lighter goes straight to the LIGHTER slot, no choice, never the stash
        if (got.length || lit) questPop({ kind: 'accept', quest: d.name || d.id, who: d.trader, items: got, lighter: lit }); // 2026-11-21: a gift on accept shows in the pop-up
        say('Quest taken: ' + (d.name || d.id) + '.' + (d.start && d.start.items ? ' ' + d.start.items.map(function (x) { return keyName(x.item); }).join(', ') + (held ? ' STASH FULL: ' + HubRules.trader(H, d.trader).name.toUpperCase() + ' IS HOLDING THEM IN A GIFT BOX.' : ' sent to your stash.') : ''));
        Save.write();
        if (mapSig(s) !== flags0) { rebuild(); return; } // its doors change on the map: rebuild it
      } else if (d.start) shop.qNote = 'STASH FULL';
      renderShop(); return;
    }
    var lv0 = s.level;
    var firstDone = !Object.keys(s.quests || {}).some(function (k) { return s.quests[k].state === 'done' && QuestRules.find(H.quests.list || [], k); });
    var r = QuestRules.complete(questDefs(), s, d.id, {
      keyOf: HubRules.keyOf, make: questMake, now: Date.now(), fits: stashCtx.fits, add: stashCtx.add, canPay: stashCtx.canPay, pay: stashCtx.pay, hold: stashCtx.hold,
      addXp: function (n) { lv0 = s.level; ProgressRules.addXp(H, s, n); }, unlock: function (id) { HubRules.unlock(H, s, id); }
    });
    // R964 / R1092: the first real quest finished unlocks The Doctor and The Matron (CONFIG.hub.quests.firstUnlock)
    var opened = [];
    // 2026-11-26 (Laurent, R1538): with firstUnlockQuest, they open when that quest is done instead of the first one
    var opensThem = H.quests.firstUnlockQuest ? d.id === H.quests.firstUnlockQuest : firstDone && !!QuestRules.find(H.quests.list || [], d.id);
    if (r.ok && opensThem) (H.quests.firstUnlock || []).forEach(function (id) { if (!HubRules.isOpen(s, id)) { HubRules.unlock(H, s, id); opened.push(HubRules.trader(H, id).name); } });
    if (!r.ok) { var why = r.why === 'stash' ? 'STASH FULL' : 'NOT YET'; if (fromTab) qs.note[qid] = why; else shop.qNote = why; back(); return; }
    if (typeof Onboarding !== 'undefined') Onboarding.finished(d.id); // 2026-11-27: the Prologue handed in ends the onboarding
    say('Quest done: ' + (d.name || d.id) + '.' + (held ? ' STASH FULL: ' + HubRules.trader(H, d.trader).name.toUpperCase() + ' IS HOLDING YOUR REWARD IN A GIFT BOX.' : '') + (opened.length ? ' ' + opened.join(' and ') + ' want to talk.' : '')); Save.write();
    var rw = d.rewards || {}, unl = (rw.unlock || []).map(function (id) { var u = HubRules.trader(H, id); return u ? u.name : id; }).concat(opened);
    questPop({ kind: 'done', quest: d.name || d.id, who: d.trader, items: got, xp: rw.xp || 0, credits: held ? 0 : rw.credits || 0, unlock: unl, levelFrom: lv0, levelTo: s.level, say: rw.complete || '',
      next: CONFIG.hubWalk && CONFIG.hubWalk.range && CONFIG.hubWalk.range.on && d.id === CONFIG.hubWalk.range.quest ? { kind: 'range', who: d.trader } : null }); // 2026-11-28: then the Shooting Range's own pop-up // 2026-11-21: rewards and XP in the pop-up; 2026-11-23 (R1398): the giver's line
    if (mapSig(s) !== flags0) { rebuild(fromTab ? 'quests' : null); return; } // a world flag set or a quest's doors gone: rebuild the map (R958)
    back();
  }
  // 2026-11-26: the page reloads to rebuild the map; the trader, the QUESTS tab and the picked quest come back with it (init)
  var SHOP_KEEP = 'dto.hub.shopKeep';
  function rebuild(view) { // view (2026-11-28): 'quests' comes back on the QUESTS tab
    if (view) { Save.view('hub:' + view); location.reload(); return; }
    try { sessionStorage.setItem(SHOP_KEEP, JSON.stringify({ who: shop.who, left: shop.left, right: shop.right, quest: shop.quest })); } catch (e) {}
    Save.view('hub:traders'); location.reload();
  }
  function shopBack() {
    var k = null; try { k = JSON.parse(sessionStorage.getItem(SHOP_KEEP) || 'null'); sessionStorage.removeItem(SHOP_KEEP); } catch (e) {}
    if (!k) return;
    var s = Save.current(); if (k.who && s && HubRules.isOpen(s, k.who)) shop.who = k.who;
    if (k.left) shop.left = k.left; if (k.right) shop.right = k.right; shop.quest = k.quest || null;
  }
  // ---- The quest pop-up (2026-11-21, Laurent): a gift given on accept (the right tool for the job) and, on completing a quest,
  // every reward and the XP gained, shown in a box over the TRADERS tab until OK / ENTER / ESC. Kept in sessionStorage so it
  // survives the page reload that rebuilds the map (a world flag or a quest's doors changed).
  var POP = 'dto.hub.questPop';
  function questPop(p) { try { sessionStorage.setItem(POP, JSON.stringify(p)); } catch (e) {} showPop(); }
  function popData() { try { return JSON.parse(sessionStorage.getItem(POP) || 'null'); } catch (e) { return null; } }
  function closePop() { try { sessionStorage.removeItem(POP); } catch (e) {} var el = $('questPop'); if (el) el.remove(); }
  function popOk() { var p = popData(); closePop(); if (p && p.next) { questPop(p.next); return true; } return false; } // 2026-11-28: OK shows the next pop-up (true) if there is one
  function showPop() {
    var p = popData(), scr = $('hub'); if (!p || !scr || scr.classList.contains('hidden') || (tab !== 'traders' && tab !== 'quests')) return; // 2026-11-28: QUESTS too (COMPLETE there)
    var old = $('questPop'); if (old) old.remove();
    var t = HubRules.trader(H, p.who) || HubRules.trader(H, 'oldMan'), done = p.kind === 'done';
    if (p.kind === 'range') { rangePop(scr, t); return; }
    var el = document.createElement('div'); el.id = 'questPop'; el.className = 'qPopBack';
    var lines = [];
    // 2026-11-27 (Laurent): no XP line when a quest gives none (the Prologue)
    if (done && p.xp) lines.push('<div class="qPopXp"><span>XP GAINED</span><b>+' + (p.xp || 0) + ' XP</b></div>' +
      (p.levelTo > p.levelFrom ? '<div class="qPopLine lit">LEVEL UP: ' + p.levelFrom + ' &gt; ' + p.levelTo + '</div>' : ''));
    if (done && p.credits) lines.push('<div class="qPopLine">' + crHtml(t, p.credits) + '</div>');
    (p.unlock || []).forEach(function (n) { lines.push('<div class="qPopLine lit">' + esc(String(n).toUpperCase()) + ' WANTS TO TALK</div>'); });
    el.innerHTML = '<div class="box2 qPop" style="border-color:' + t.credit + ';--bc:' + t.credit + '">' +
      '<div class="qPopHead" style="color:' + t.credit + '">' + (done ? 'QUEST COMPLETE' : 'QUEST ACCEPTED') + '</div>' +
      '<div class="qPopName">' + esc(String(p.quest).toUpperCase()) + '</div>' +
      (done && p.say ? '<div class="qPopSay"><span style="color:' + t.credit + '">' + esc(t.name.toUpperCase()) + '</span>' + esc(p.say) + '</div>' : '') + // R1398: the reward's Other line, in the giver's voice
      (p.items && p.items.length ? '<div class="tqLabel">' + (done ? 'REWARDS' : esc(t.name.toUpperCase()) + ' GIVES YOU') + '</div><div class="qPopItems" id="questPopItems"></div><div class="tqHint">Sent to your stash.</div>' : '') +
      (p.lighter ? '<div class="tqLabel">' + esc(t.name.toUpperCase()) + ' GIVES YOU</div><div class="qPopItems" id="questPopLighter"></div><div class="tqHint">Into your LIGHTER slot. Part of your gear for good.</div>' : '') + // 2026-11-24
      (lines.length ? (done && !(p.items && p.items.length) ? '<div class="tqLabel">REWARDS</div>' : '') + lines.join('') : '') +
      '<button id="questPopOk" class="big lit">OK</button></div>';
    scr.appendChild(el);
    var box = $('questPopItems'), c = cellPx();
    (p.items || []).forEach(function (it) {
      var sz = InvRules.size(it), cell = document.createElement('div'); cell.className = 'qPopItem';
      var tileEl = InvUI.itemEl(it, sz.w || 1, sz.h || 1, c); tileEl.style.position = 'relative'; tileEl.style.left = tileEl.style.top = '0';
      cell.appendChild(tileEl);
      var nm = document.createElement('span'); nm.textContent = itemName(it).toUpperCase() + (countOf(it) ? ' x' + countOf(it) : ''); cell.appendChild(nm);
      box.appendChild(cell);
    });
    var lbx = $('questPopLighter'); // 2026-11-24: the lighter, as its inventory slot shows it
    if (lbx) { var lc = document.createElement('div'); lc.className = 'qPopItem'; var lt = InvUI.itemEl({ kind: 'lighter', rarity: 'common', name: 'Lighter', look: typeof LighterRules !== 'undefined' ? LighterRules.look(CONFIG.smoking.colours, Save.current()).id : null }, 2, 1, c);
      lt.style.position = 'relative'; lt.style.left = lt.style.top = '0'; lt.innerHTML = ''; lc.appendChild(lt);
      var ln = document.createElement('span'); ln.textContent = 'LIGHTER'; lc.appendChild(ln); lbx.appendChild(lc); }
    $('questPopOk').onclick = function () { if (window.Sfx && Sfx.menuClick) Sfx.menuClick(); popOk(); };
    if (window.Sfx && Sfx.menuClick) Sfx.menuClick();
  }
  // 2026-11-28 (Laurent: "Make sure a popup clearly states to the player the shooting range is opened"): its own box after the
  // Firearm Specialist's QUEST COMPLETE, in the giver's colour, until OK / ENTER / ESC (words in CONFIG.hubWalk.range.pop)
  function rangePop(scr, t) {
    var P = CONFIG.hubWalk.range.pop, el = document.createElement('div'); el.id = 'questPop'; el.className = 'qPopBack';
    el.innerHTML = '<div class="box2 qPop" style="border-color:' + t.credit + ';--bc:' + t.credit + '">' +
      '<div class="qPopHead" style="color:' + t.credit + '">' + esc(P.head) + '</div>' +
      '<div class="qPopName">' + esc(P.name) + '</div>' +
      P.lines.map(function (l, i) { return '<div class="qPopLine' + (i === 0 ? ' lit' : '') + '">' + esc(l) + '</div>'; }).join('') +
      '<button id="questPopOk" class="big lit">OK</button></div>';
    scr.appendChild(el);
    $('questPopOk').onclick = function () { if (window.Sfx && Sfx.menuClick) Sfx.menuClick(); closePop(); };
    if (window.Sfx && Sfx.menuClick) Sfx.menuClick();
  }
  // What the map on screen was built from: world flags and the active quests that change doors
  // 2026-11-26 (Laurent: "Why is the menu screen resetting when I accept or complete a task?"): only the flags and quest doors of
  // the map loaded on this page count. Before, any flag or any quest's doors reloaded the page, the ship too (whose map has
  // neither), and the reload lost the trader's QUESTS tab, the picked quest and your spot on the ship.
  function mapSig(s) {
    var here = typeof MapPick !== 'undefined' ? MapPick.current() : null;
    var fi = typeof MapLoader !== 'undefined' && MapLoader.flags ? MapLoader.flags() : null;
    var mine = fi ? fi.used.concat(fi.declared.map(function (f) { return f.id; })) : null; // null: not a map file, every flag counts [CLAUDE]
    return Object.keys(s.flags || {}).filter(function (k) { return s.flags[k] && (!mine || mine.indexOf(k) >= 0); }).sort().join() + '|' +
      QuestRules.activeOn(questDefs(), s).filter(function (d) { return d.raid && d.raid.doors && (!here || d.raid.map === here); }).map(function (d) { return d.id; }).sort().join();
  }
  function questMake(key) { return window.QuestRaid ? QuestRaid.make(key) : make(key); }
  function questKey(k) {
    var s = Save.current(); if (!s) return;
    if (k === 'Enter') { var b = $('tqBtn'); if (b && !b.disabled) questDo(b.dataset.qdo); return; }
    var ids = questList(s, shop.who).all.map(function (d) { return d.id; }); if (!ids.length) return;
    var i = ids.indexOf(shop.quest); shop.quest = ids[i < 0 ? 0 : Math.max(0, Math.min(ids.length - 1, i + (k === 'ArrowUp' ? -1 : 1)))]; shop.qNote = '';
    renderShop();
  }
  // A HUB raid ended (game.js hubRaidEnd): kills and the extract count toward active quests
  function questRaid(sv, r) {
    r.keyOf = HubRules.keyOf; QuestRules.raidEnded(questDefs(), sv, r); QuestRules.refresh(questDefs(), sv, HubRules.keyOf);
  }
  // 2026-11-27 (onboarding.js): where the menu is, and a way to put it on a tab and trader (at most twice a second)
  var obAt = 0;
  function obInfo() { return { tab: tab, who: shop.who, left: shop.left, quest: shop.quest }; }
  function obGo(t, trader) {
    var now = Date.now(); if (now - obAt < 500) return; obAt = now;
    if (trader && shop.who !== trader && HubRules.isOpen(Save.current(), trader)) { shop.who = trader; shop.quest = null; shop.qNote = ''; shop.buy = null; shop.sell = null; shop.sure = null; }
    if (tab !== t) goTab(t); else render();
  }

  function stash(s) { return '<div class="hubNote">Opening the stash...</div>'; } // H3: drawn by the inventory screen (stashOn)

  // QUESTS (Laurent 2026-11-20, R1015 after TRADERS; R1016 after Tarkov's task screen): two folder tabs, ACTIVE and FINISHED, over
  // one table (TRADER, TASK, LOCATION, STATUS, PROGRESS), filtered by trader, location and progress [selects, CLAUDE]; the TRADER,
  // TASK, LOCATION and PROGRESS headers also sort (click again to reverse) [CLAUDE]. Rules: rules/quests.js. Quests are taken on
  // each trader's QUESTS tab (2026-11-21); the debug panel's "Sample quests" offers TODO ones to try both tabs.
  var qs = { tab: 'active', trader: 'all', location: 'all', progress: 'all', sort: 'trader', dir: 1, open: {}, note: {} }; // note (2026-11-28): STASH FULL / NOT YET on a COMPLETE button // open (2026-11-27): the rows dropped down
  var SIL = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8.5" r="4.6"/><path d="M3 24c0-6 4-9.5 9-9.5s9 3.5 9 9.5z"/></svg>'; // placeholder silhouette
  // live (2026-11-27, the inventory's QUESTS tab in a raid): { questId: progress 0..1 } counted from this raid (QuestRaid.liveProgress)
  function quests(s, live) {
    if (!live) QuestRules.refresh(questDefs(), s, HubRules.keyOf); // hand-in goals follow what you own (in a raid: the live numbers instead)
    var src = { defs: questDefs(), st: s.quests || {} }; // 2026-11-21: sample quests are real save entries now (trader QUESTS tab)
    var all = QuestRules.rows(src.defs, src.st), order = H.traders.map(function (t) { return t.id; });
    if (live) all.forEach(function (r) { if (r.state === 'active' && live[r.id] !== undefined) r.progress = live[r.id]; });
    var list = QuestRules.view(all, { tab: qs.tab, trader: qs.trader, location: qs.location, progress: qs.progress, sort: qs.sort, dir: qs.dir, traderOrder: order });
    var nAct = all.filter(function (r) { return r.state === 'active'; }).length, nDone = all.length - nAct;
    function sel(key, label, opts) {
      return '<label class="qf">' + label + ' <select data-qf="' + key + '"><option value="all">ALL</option>' +
        opts.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (qs[key] === o[0] ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select></label>';
    }
    var trOpts = H.traders.filter(function (t) { return all.some(function (r) { return r.state === qs.tab && r.trader === t.id; }); }).map(function (t) { return [t.id, t.name.toUpperCase()]; });
    var locOpts = QuestRules.options(all, qs.tab, 'location').map(function (l) { return [l, l.toUpperCase()]; });
    var prOpts = [['none', '0%'], ['low', '1 TO 49%'], ['high', '50 TO 99%'], ['full', '100%']];
    function th(key, label) { return '<th' + (key ? ' data-qsort="' + key + '" class="qs' + (qs.sort === key ? ' on' : '') + '"' : '') + '>' + label + (qs.sort === key ? (qs.dir === 1 ? ' &#9662;' : ' &#9652;') : '') + '</th>'; }
    var body = list.map(function (r) {
      var t = HubRules.trader(H, r.trader) || { name: r.trader, credit: '#888' }, pct = Math.round(r.progress * 100);
      // 2026-11-27 (Laurent: "a drop down menu on each quests to be able to re-read the information and the objectives", R1811): a click on
      // the row opens it under the row (questInfo), again closes it; any number open at once [CLAUDE]
      var on = !!qs.open[r.id], d = on ? QuestRules.find(src.defs, r.id) : null;
      // 2026-11-28 (Laurent): an active quest's drop-down has its COMPLETE button, lit once its goals are met (in the HUB only, not the raid's inventory tab)
      var can = d && !live && r.state === 'active' ? QuestRules.canComplete(d, s, HubRules.keyOf) : false;
      var doBtn = d && !live && r.state === 'active' ? '<div class="qDoRow"><button class="big' + (can ? ' lit' : '') + '" data-qdone="' + esc(r.id) + '"' + (can ? '' : ' disabled') + '>' + (qs.note[r.id] || 'COMPLETE') + '</button></div>' : '';
      var more = d ? '<tr class="qMore"><td colspan="5">' + questInfo(d, s, t, { table: true, st: r.state, defs: src.defs, live: live && live._goals ? live._goals.filter(function (x) { return x.quest === r.id; }) : null }) + doBtn + '</td></tr>' : '';
      return '<tr class="qRow' + (on ? ' on' : '') + '" data-qopen="' + esc(r.id) + '"><td class="qTr"><span class="qArrow">' + (on ? '&#9662;' : '&#9656;') + '</span><span class="qPic" style="border-color:' + t.credit + ';color:' + t.credit + '">' + SIL + '</span><span>' + esc(t.name.toUpperCase()) + '</span></td>' +
        '<td class="qName">' + esc(r.name) + '</td><td class="qLoc">' + esc(r.location) + '</td>' +
        '<td class="qSt ' + r.state + '">' + (r.state === 'done' ? 'FINISHED' : r.state === 'failed' ? 'FAILED' : 'ACTIVE!') + '</td>' +
        '<td class="qPr"><b>' + pct + '%</b><div class="xpBar"><div style="width:' + pct + '%"></div></div></td></tr>' + more;
    }).join('');
    var empty = !all.length ? 'No quests taken yet. Traders offer theirs on their QUESTS tab (TRADERS).' : !list.length ? 'No quest matches these filters.' : '';
    return '<div class="tabbed qWrap"><div class="tabRow"><button data-qtab="active" class="fTab' + (qs.tab === 'active' ? ' lit' : '') + '">ACTIVE <small>' + nAct + '</small></button>' +
      '<button data-qtab="done" class="fTab' + (qs.tab === 'done' ? ' lit' : '') + '">FINISHED <small>' + nDone + '</small></button>' +
      (samplesOn() ? '<small>SAMPLE QUESTS ON (DEBUG)</small>' : '') + '</div>' +
      '<div class="box2 qBox"><div class="qFilters">' + sel('trader', 'TRADER', trOpts) + sel('location', 'LOCATION', locOpts) + sel('progress', 'PROGRESS', prOpts) +
      '<button data-qclear="1"' + (qs.trader === 'all' && qs.location === 'all' && qs.progress === 'all' ? ' disabled' : '') + '>CLEAR</button></div>' +
      '<div class="qScroll"><table class="qTable"><thead><tr>' + th('trader', 'TRADER') + th('name', 'TASK') + th('location', 'LOCATION') + th(null, 'STATUS') + th('progress', 'PROGRESS') + '</tr></thead>' +
      '<tbody>' + body + '</tbody></table>' + (empty ? '<div class="hubNote">' + empty + '</div>' : '') + '</div></div></div>';
  }
  function onQuestFilter(e) {
    var f = e.target.closest && e.target.closest('select[data-qf]'); if (!f) return;
    qs[f.dataset.qf] = f.value; render();
  }

  function upgrades(s) {
    var c = HubRules.canUpgradeStash(H, s);
    return '<div class="box2"><div class="hbar">UPGRADES</div>' +
      '<div class="upRow"><span class="upName">BIGGER STASH</span><span class="upInfo">' + (s.stash.cols * s.stash.rows) + ' slots now, +' + (s.stash.cols * H.stash.rowsPerUpgrade) + ' per upgrade (' + s.upgrades.stash + ' done). Costs ' + crHtml(null, HubRules.stashUpgradePrice(H, s)) + (c.reason === 'bolts' ? ': not enough in the stash' : '') + '.</span>' +
      '<button data-up="stash"' + (c.ok ? ' class="lit"' : ' disabled') + '>UPGRADE</button></div>' +
      addonRows(s) + lighterRow(s) + '</div>';
  }
  // 2026-11-24 (Laurent): the lighter's colour. Gray always; the others once unlocked by a gift to the Prisoner. Locked ones: the swatch
  // dimmed and LOCKED, no hint of what unlocks them (Laurent)
  function lighterRow(s) {
    if (typeof LighterRules === 'undefined') return '';
    var C = CONFIG.smoking.colours, now = LighterRules.look(C, s);
    function hex(n) { return '#' + ('00000' + n.toString(16)).slice(-6); }
    var sw = C.list.map(function (e) {
      var ok = LighterRules.unlocked(C, s, e.id), bg = e.stripe !== undefined && e.tip !== undefined ? 'linear-gradient(' + hex(e.tip) + ' 0 26%,' + hex(e.body) + ' 26% 39%,' + hex(e.stripe) + ' 39% 61%,' + hex(e.body) + ' 61%)' : // 2026-11-29: Heavy AP, a top and a band
        e.stripe !== undefined ? 'linear-gradient(' + hex(e.body) + ' 0 38%,' + hex(e.stripe) + ' 38% 62%,' + hex(e.body) + ' 62%)' :
        e.tip !== undefined ? 'linear-gradient(' + hex(e.tip) + ' 0 26%,' + hex(e.body) + ' 26%)' :
        e.cross !== undefined ? 'linear-gradient(60deg,transparent 44%,' + hex(e.cross) + ' 44% 56%,transparent 56%) center 62%/100% 50% no-repeat,linear-gradient(-60deg,transparent 44%,' + hex(e.cross) + ' 44% 56%,transparent 56%) center 62%/100% 50% no-repeat,' + hex(e.body) : hex(e.body);
      return '<button class="ltSw' + (e.id === now.id ? ' lit' : '') + (ok ? '' : ' locked') + '"' + (ok ? ' data-ltcol="' + e.id + '"' : ' disabled') + ' title="' + (ok ? e.name : 'LOCKED') + '"><i style="background:' + bg + '"></i><small>' + (ok ? e.name : 'LOCKED') + '</small></button>';
    }).join('');
    return '<div class="upRow ltRow"><span class="upName">LIGHTER COLOUR</span><span class="upInfo">' + now.name + '.</span></div><div class="ltSwatches">' + sw + '</div>';
  }
  // 2026-11-22 (Laurent): HUB add-ons to build (CONFIG.hub.addons, the Jukebox first); built ones say so
  function addonRows(s) {
    var A = H.addons || {};
    return Object.keys(A).map(function (id) {
      var a = A[id], built = HubRules.hasAddon(s, id), c = HubRules.canBuildAddon(H, s, id);
      var cost = (a.cost || []).length ? 'Costs ' + a.cost.map(function (k) { return k.count + ' x ' + k.item; }).join(', ') + '.' : 'Free for now.';
      return '<div class="upRow"><span class="upName">' + a.name + '</span><span class="upInfo">' + a.text + ' ' + (built ? 'Built.' : cost) + '</span>' +
        '<button data-addon="' + id + '"' + (c.ok ? ' class="lit"' : ' disabled') + '>' + (built ? 'BUILT' : 'BUILD') + '</button></div>' +
        (built && id === 'jukebox' ? jukeboxRow() : '');
    }).join('');
  }
  // 2026-11-23 (Laurent: "give player a play, pause, and mute button for the jukebox in the Upgrade menu"); F on the jukebox still
  // goes to the next track
  function jukeboxRow() {
    if (typeof Jukebox === 'undefined') return '';
    var j = Jukebox.state(), on = j.track >= 0 && !j.paused;
    var now = j.track < 0 ? 'Off.' : (j.paused ? 'Paused: ' : 'Playing: ') + j.name + '.' + (j.muted ? ' Muted.' : '');
    return '<div class="upRow jbRow"><span class="upName"></span><span class="upInfo">' + now + '</span>' +
      '<label class="jbVol" title="Jukebox volume">VOL <input type="range" data-jbvol="1" min="0" max="100" step="5" value="' + Math.round(j.volume * 100) + '" style="--p:' + Math.round(j.volume * 100) + '%"> <b>' + Math.round(j.volume * 100) + '%</b></label>' +
      '<button data-jb="play"' + (on ? ' disabled' : ' class="lit"') + '>PLAY</button>' +
      '<button data-jb="pause"' + (on ? ' class="lit"' : ' disabled') + '>PAUSE</button>' +
      '<button data-jb="mute"' + (j.muted ? ' class="lit"' : '') + '>' + (j.muted ? 'UNMUTE' : 'MUTE') + '</button></div>';
  }

  function raid(s) {
    // 2026-11-22 (Laurent, raid-map-plan.md): the space map picks the raid; the test maps stay below in a closed TEST MAPS row [CLAUDE]
    return '<div class="box2 hubRaid"><div class="hbar">RAID<small>SELECT A DESTINATION</small></div><div id="hubSpaceMap"></div>' +
      '<div class="hubNote">You go in with your loadout (STASH tab). An empty weapon slot gets the P-9 and its spare ammo, an empty flashlight slot the Scavenger Light. What you carry out stays on you; dying takes what your game mode says.</div>' +
      '<details class="smTest"' + (testOpen ? ' open' : '') + '><summary>TEST MAPS</summary><div id="hubMapSlot"></div>' +
      '<button id="hubStartBtn" type="button">START TEST RAID</button><span class="smTestNote">on the map loaded now</span></details></div>';
  }
  var testOpen = false;
  // START RAID on the space map (R1202): the page fades to dark, then the picked map loads
  function spaceStart(p) {
    var SM = CONFIG.hub.spaceMap, file = SpaceMapRules.fileFor(SM, p.id); if (!file || !handlers || SpaceMapRules.locked(p, Save.current())) return; // locked (R1539)
    if (typeof Loading !== 'undefined') { // 2026-11-22 (Laurent): the loading screen instead of the plain fade
      var L = CONFIG.hub.loading || {}, sh = SpaceMap.snapshot(L.shotQuality), o = Loading.arm({ name: p.name, file: file, shot: sh && sh.url, model: SpaceMap.turntable(p.id, L.model) });
      Loading.show(o);
      setTimeout(function () { putMapRows($('menu')); stashOff(); handlers.raidTo(file); setTimeout(function () { if (typeof SpaceMap !== 'undefined') SpaceMap.reset(); }, 300); }, (L.fadeIn || 0.35) * 1000 + 60);
      return;
    }
    var dim = $('smDim'); if (!dim) { dim = document.createElement('div'); dim.id = 'smDim'; document.body.appendChild(dim); }
    dim.style.transitionDuration = SM.dimTime + 's'; void dim.offsetWidth; dim.classList.add('on');
    setTimeout(function () {
      putMapRows($('menu')); stashOff();
      handlers.raidTo(file);
      setTimeout(function () { if (!document.hidden && dim.isConnected) { dim.classList.remove('on'); } if (typeof SpaceMap !== 'undefined') SpaceMap.reset(); }, 300); // same page: the raid has started under it
    }, SM.dimTime * 1000);
  }

  // the map selector rows (map-pick.js) live on the main menu; the RAID tab borrows them
  function putMapRows(to) {
    if (!to) return;
    var ids = ['mapRow', 'mapFinalRow', 'mapNote'], first = $('mapRow'); if (!first) return;
    if (to.id === 'menu') { var start = $('startBtn'), after = start; ids.forEach(function (id) { var el = $(id); if (el) { after.parentNode.insertBefore(el, after.nextSibling); after = el; } }); return; }
    ids.forEach(function (id) { var el = $(id); if (el) to.appendChild(el); });
  }

  // The QUESTS table's clicks (header sort, ACTIVE / FINISHED, CLEAR); redraw: what to draw again. True when it was one of them.
  // Shared with the inventory's QUESTS tab in a raid (2026-11-27).
  function questClick(e, redraw) {
    var hd = e.target.closest('th[data-qsort]'); // QUESTS: a header click sorts, again reverses
    if (hd) { var k0 = hd.dataset.qsort; qs.dir = qs.sort === k0 ? -qs.dir : 1; qs.sort = k0; redraw(); return true; }
    var qr = e.target.closest('tr[data-qopen]'); // 2026-11-27: a quest row drops down its details, again folds them
    if (qr) { var qid = qr.dataset.qopen; if (qs.open[qid]) delete qs.open[qid]; else qs.open[qid] = true; if (window.Sfx && Sfx.menuClick) Sfx.menuClick(); redraw(); return true; }
    var b = e.target.closest('button'); if (!b || b.disabled) return false;
    var d = b.dataset;
    if (d.qtab) { qs.tab = d.qtab; qs.trader = qs.location = qs.progress = 'all'; redraw(); return true; } // filters reset: the other tab has other values
    if (d.qclear) { qs.trader = qs.location = qs.progress = 'all'; redraw(); return true; }
    return false;
  }
  function questChange(e, redraw) { var f = e.target.closest && e.target.closest('select[data-qf]'); if (!f) return false; qs[f.dataset.qf] = f.value; redraw(); return true; }
  function onHub(e) {
    if (questClick(e, render)) return;
    var b = e.target.closest('button'); if (!b || b.disabled) return;
    var d = b.dataset, s = Save.current(); if (!s) return;
    if (d.step) { step(+d.step); return; }
    if (d.tab) { goTab(d.tab); return; }
    if (d.left) { shop.left = d.left; shop.side = 'buy'; shop.qNote = ''; renderShop(); return; } // STOCK or QUESTS
    if (d.quest) { shop.quest = d.quest; shop.side = 'buy'; shop.qNote = ''; renderShop(); return; }
    if (d.qdo) { questDo(d.qdo); return; }
    if (d.bribe) { bribeDo(d.bribe); return; } // 2026-11-28: the FACTIONS tab's BRIBE buttons
    if (d.mkorder) { orderDo(d.mkorder); return; } // 2026-11-28: the MARKET tab's pre-order buttons
    if (d.qdone) { questDo('complete', d.qdone); return; } // 2026-11-28: COMPLETE on the QUESTS tab
    if (d.right) { shop.right = d.right; shop.sell = null; shop.sure = null; shop.multi = []; renderShop(); return; }
    if (d.shopclose) { shop.opens = shop.opens.filter(function (u) { return String(u) !== d.shopclose; }); shop.sell = null; shop.sure = null; renderShop(); return; } // 2026-11-27: an open storage item shut
    if (d.trader) { shop.who = d.trader; shop.quest = null; shop.qNote = ''; shop.buy = null; shop.sell = null; shop.sure = null; render(); return; }
    if (b.id === 'shopBuyBtn') { shop.side = 'buy'; doBuy(); return; }
    if (b.id === 'shopSellBtn') { shop.side = 'sell'; doSell(); return; }
    if (d.uicol) { if (UiLook.setColour(d.uicol)) render(); return; } // 2026-11-23: the UI colour (inventory, Raid screen, watch)
    if (d.stat) { if (ProgressRules.spend(H, s, d.stat)) { Save.write(); render(); } return; }
    if (d.ltcol) { if (LighterRules.pick(CONFIG.smoking.colours, s, d.ltcol)) { Save.write(); if (window.Smoking && Smoking.setLook) Smoking.setLook(LighterRules.look(CONFIG.smoking.colours, s)); if (window.Sfx && Sfx.menuClick) Sfx.menuClick(); render(); } return; } // 2026-11-24 lighter colour
    if (d.up === 'stash') { if (HubRules.upgradeStash(H, s).ok) { Save.write(); render(); } return; }
    if (d.jb) { if (d.jb === 'play') Jukebox.play(); else if (d.jb === 'pause') Jukebox.pause(); else { Jukebox.mute(); Save.write(); } if (window.Sfx && Sfx.menuClick) Sfx.menuClick(); render(); return; } // 2026-11-23 the jukebox's buttons
    if (d.addon) { if (HubRules.buildAddon(H, s, d.addon).ok) { Save.write(); render(); } return; } // 2026-11-22 HUB add-ons
    if (b.id === 'hubMenuBtn') { toMenu(); return; }
    if (b.id === 'hubShipBtn') { stashOff(); if (typeof Dossier !== 'undefined') Dossier.hide(); handlers.walk(); return; } // 2026-11-22: back to walking the ship
    if (b.id === 'hubStartBtn') { putMapRows($('menu')); stashOff(); handlers.start(); return; }
  }

  // hover and click ticks like the other menu buttons (UI.init only wires the buttons there at load)
  function wire(root) {
    [].forEach.call(root.querySelectorAll('button'), function (b) {
      if (b._ticks) return; b._ticks = true;
      b.addEventListener('mouseenter', function () { if (window.Sfx && Sfx.menuHover) Sfx.menuHover(); });
      b.addEventListener('click', function () { // 2026-11-25: a tab button (HUB tabs, quest and shop sides) plays the tab sound; the lit one, nothing
        if (!window.Sfx) return;
        var d = b.dataset, isTab = d.tab || d.qtab || d.left || d.right;
        if (!isTab) { if (Sfx.menuClick) Sfx.menuClick(); return; }
        if (!b.classList.contains('lit') && !b.classList.contains('on') && Sfx.tabSwitch) Sfx.tabSwitch();
      });
    });
  }

  // ---------- debug panel, HUB group ----------
  function debugPanel() {
    var box = $('dbgHub'); if (!box) return;
    var s = Save.current();
    if (!s) { box.innerHTML = '<div class="dbgHint">No save in use in this tab (Test run). Continue a save from the main menu.</div>'; return; }
    box.innerHTML = '<div class="dbgHint">Slot ' + Save.slot() + ', ' + s.mode + ', level ' + s.level + ', XP ' + s.xp + ', points ' + s.statPoints + '</div>' +
      '<button type="button" data-dbg="xp100">+100 XP</button> <button type="button" data-dbg="xp1000">+1000 XP</button> <button type="button" data-dbg="point">+1 stat point</button><br>' +
      '<label>Level <input id="dbgHubLevel" type="number" min="1" max="99" value="' + s.level + '" style="width:50px"></label> <button type="button" data-dbg="level">Set</button><br>' +
      '<button type="button" data-dbg="credits">+10 Bolts</button> <button type="button" data-dbg="credits100">+100 Bolts</button> <button type="button" data-dbg="unlock">Unlock next trader</button><br>' +
      '<button type="button" data-dbg="restock">Restock now</button> <button type="button" data-dbg="shelvesEmpty">Empty the shelves</button><br>' +
      '<button type="button" data-dbg="qsamples">' + (samplesOn() ? 'Hide' : 'Show') + ' sample quests (TODO quests at the traders)</button> <button type="button" data-dbg="qclear">Forget sample quests</button><br>' +
      '<button type="button" data-dbg="print">Save to console</button> <button type="button" data-dbg="wipe">Wipe this slot</button>';
    box.onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return;
      var k = b.dataset.dbg, sv = Save.current(); if (!sv) return;
      if (k === 'xp100') ProgressRules.addXp(H, sv, 100);
      if (k === 'xp1000') ProgressRules.addXp(H, sv, 1000);
      if (k === 'point') sv.statPoints++;
      if (k === 'level') { var v = Math.max(1, Math.floor(+$('dbgHubLevel').value || 1)); sv.level = v; sv.xp = 0; }
      if (k === 'credits') HubRules.earn(H, sv, 10); if (k === 'credits100') HubRules.earn(H, sv, 100); // Bolts into the stash
      if (k === 'restock') HubRules.restock(H, sv, Infinity, Math.random); // STOCKroom S2
      if (k === 'shelvesEmpty') H.traders.forEach(function (t) { (sv.shelves = sv.shelves || {})[t.id] = []; });
      if (k === 'unlock') { var nx = H.traders.filter(function (t) { return !HubRules.isOpen(sv, t.id); })[0]; if (nx) HubRules.unlock(H, sv, nx.id); }
      if (k === 'print') { console.log(JSON.parse(JSON.stringify(sv))); return; }
      if (k === 'qsamples') { try { sessionStorage.setItem(QS_KEY, samplesOn() ? '0' : '1'); } catch (e2) {} qs.trader = qs.location = qs.progress = 'all'; debugPanel(); if (!$('hub').classList.contains('hidden')) render(); return; }
      if (k === 'qclear') ((H.quests && H.quests.samples) || []).forEach(function (d) { if (sv.quests) delete sv.quests[d.id]; }); // their progress out of the save
      if (k === 'wipe') { if (!confirm('Wipe save slot ' + Save.slot() + '? This cannot be undone.')) return; Save.remove(Save.slot()); toMenu(); debugPanel(); return; }
      Save.write(); debugPanel();
      if (!$('hub').classList.contains('hidden')) render();
    };
  }

  function init(h) {
    handlers = h;
    Save.fresh(); // H4: fresh uids for the save this tab loaded (save.js runs before the loot rules)
    Save.settle(); // R997: a save left mid-raid gets that raid's death now
    var start = $('startBtn');
    if (start) {
      start.textContent = 'TEST RUN'; start.title = 'A raid with no save: the test start kit, nothing is kept (R992)';
      var box = document.createElement('div'); box.id = 'saveSlots';
      start.parentNode.insertBefore(box, start);
      box.addEventListener('click', onSlots);
    }
    $('hub').addEventListener('click', onHub);
    $('hub').addEventListener('change', onQuestFilter); // QUESTS filters
    $('hub').addEventListener('input', function (e) { // 2026-11-23 the jukebox's volume slider: no re-render, so the drag goes on
      var r = e.target; if (!r.dataset || !r.dataset.jbvol || typeof Jukebox === 'undefined') return;
      Jukebox.volume(r.value / 100); r.style.setProperty('--p', r.value + '%');
      var b = r.parentNode.querySelector('b'); if (b) b.textContent = r.value + '%';
    });
    $('hub').addEventListener('change', function (e) { if (e.target.dataset && e.target.dataset.jbvol && Save.current()) Save.write(); }); // saved once the drag ends
    // 2026-11-23 (Laurent): Esc on any HUB menu closes it, whatever is open on it (a trade or quest pop-up, the dossier, the zoomed
    // space map, a stash): back to walking the ship, like the SHIP button. Capture, so it runs before the pop-ups' and the map's own keys
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape' || !shown() || !Save.current() || !handlers.walkable || !handlers.walkable()) return;
      e.preventDefault(); e.stopImmediatePropagation();
      back();
    }, true);
    document.addEventListener('keydown', tradeKey, true); // 2026-11-22: the trade pop-up's keys first (Space accepts, Tab declines)
    document.addEventListener('keydown', shopKey); // H4: arrows and ENTER in the shop
    document.addEventListener('mousemove', dragMove); document.addEventListener('mouseup', dragUp); // 2026-11-22: drag to buy and sell
    // 2026-11-22 walkable HUB: Esc on the HUB menu goes back to walking the ship (when this page has the ship loaded)
    // (2026-11-22 walkable HUB: Esc back to the ship: now the capture handler above, for every menu)
    document.addEventListener('keydown', tabKey, true); // R1019 B / R1024: Q / E step the tabs (capture: before the stash tab's inventory keys)
    ['mousedown', 'click', 'dblclick', 'contextmenu'].forEach(function (t) { var iv = $('inv'); if (iv) iv.addEventListener(t, invGrab, true); }); // the shop's INVENTORY tab: pick and sell; 2026-11-28 plain presses drag as in the inventory
    InvUI.shopDrop = invShopDrop; InvUI.afterRender = invAfter; // 2026-11-28
    var rsT = 0; window.addEventListener('resize', function () { clearTimeout(rsT); rsT = setTimeout(function () { centerTabs(); var h0 = $('hub'); if (tab === 'traders' && h0 && !h0.classList.contains('hidden')) renderShop(); }, 150); }); // the grids fit the new size
    renderSlots();
    debugPanel();
    document.addEventListener('keydown', function (e) { if (e.key === '`' || e.key === '~') setTimeout(debugPanel, 0); });
    // back where this tab was before a reload (a map change from the RAID tab, another slot, a refresh)
    var v = Save.view();
    if (Save.current() && v && v.indexOf('hub:') === 0) { shopBack(); open(v.slice(4) || 'character'); }
  }

  return { obInfo: obInfo, obGo: obGo, questFill: fillQuestItems, questsHtml: quests, questClick: questClick, questChange: questChange, questRaid: questRaid, questDefs: questDefs, init: init, open: open, toMenu: toMenu, render: render, renderShop: function () { if (tab === 'traders') renderShop(); }, debugPanel: debugPanel, step: step, shown: shown, tradePad: tradePad, back: back, tab: function () { return tab; } }; // renderShop: item tags (item-tags.js)
})();
