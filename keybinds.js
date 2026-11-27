// Key bindings (2026-11-25, Laurent: accessibility settings). Rules in rules/keybinds.js (KeyRules); this file keeps the
// bindings in this browser's localStorage, draws the pause screen's KEY BINDINGS page, asks what to do when a key is already
// taken (CANCEL / CLEAR / COMBINE), and applies WILL MODE (Settings.willMode: the keys in CONFIG.player.willKeys).
// player.js reads the keys through Keybinds.codes(actionId).
var Keybinds = (function () {
  var KEY = 'dto-keybinds', b = null, cap = null, ask = null, layout = null, rowsBuilt = false;
  function $(id) { return document.getElementById(id); }
  function will() { return !!(typeof Settings !== 'undefined' && Settings.get('willMode')); }
  function load() {
    var raw = null; try { raw = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
    b = raw && raw.b ? KeyRules.sanitize(raw.b) : KeyRules.defaults(will());
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify({ b: b })); } catch (e) {} }
  function bind() { if (!b) load(); return b; }

  function codes(id) { return KeyRules.codes(bind(), id); }
  // What the screen shows for a key. The browser's own layout names the letters (an AZERTY keyboard shows A where its Q key is)
  function label(c) {
    if (!c) return '';
    var n = KeyRules.norm(c);
    if (layout && /^(Key[A-Z]|Digit[0-9]|Minus|Equal|Bracket|Semicolon|Quote|Comma|Period|Slash|Backslash)/.test(n)) { var v = layout.get(n); if (v) return v.toUpperCase(); }
    return KeyRules.label(n);
  }
  function name(id) { var c = codes(id)[0]; return c ? label(c) : '?'; } // a prompt's key ("F" to open)
  function actionName(id) { var a = KeyRules.actions().filter(function (x) { return x.id === id; })[0]; return a ? a.name : id; }

  // ---------- the pause screen's list of keys beside the menu ----------
  function pauseText() {
    var el = $('pauseKeys'); if (!el) return;
    function ks(ids, sep) { return ids.map(function (i) { return codes(i).map(label).join('/'); }).filter(Boolean).join(sep); }
    var move = ['forward', 'left', 'back', 'right'].map(function (i) { return codes(i).map(label)[0] || '-'; });
    var wasd = move.every(function (m) { return m.length === 1; }) ? move.join('') : move.join(' ');
    var L = [[wasd, 'MOVE'], [ks(['sprint'], ''), 'SPRINT'], [ks(['crouch'], ' / '), 'CROUCH'], [ks(['jump'], ''), 'JUMP'], [ks(['interact'], ''), 'OPEN / SEARCH'],
      [ks(['melee'], ''), 'MELEE'], [ks(['reload'], ''), 'RELOAD (HOLD: CHECK AMMO)'], [ks(['watch'], ' / '), 'LOOK AT WATCH'], [ks(['inventory'], ''), 'INVENTORY'],
      [ks(['leanLeft', 'leanRight'], ' / '), 'LEAN'], [ks(['useMed'], ' / '), 'USE FIRST MED'], [ks(['flashlight'], ' / '), 'FLASHLIGHT']];
    var txt = L.map(function (r) { var k = r[0] || '-'; return k + ' ' + new Array(Math.max(3, 17 - k.length)).join('.') + ' ' + r[1]; }).join('\n');
    for (var i = el.childNodes.length - 1; i >= 0; i--) if (el.childNodes[i].nodeType === 3) el.removeChild(el.childNodes[i]);
    el.appendChild(document.createTextNode(txt));
  }

  // ---------- the KEY BINDINGS page ----------
  function build() {
    var host = $('keyList'); if (!host) return;
    var html = '', group = '';
    KeyRules.actions().forEach(function (a) {
      if (a.group !== group) { group = a.group; html += '<h3>' + group + '</h3>'; }
      html += '<div class="keyRow"><span class="keyName">' + a.name + '</span>';
      [0, 1].forEach(function (s) {
        var c = bind()[a.id][s];
        html += '<button class="keySlot' + (c ? '' : ' empty') + '" data-id="' + a.id + '" data-slot="' + s + '">' + (c ? label(c) : '-') + '</button>';
      });
      html += '</div>';
    });
    host.innerHTML = html;
    Array.prototype.forEach.call(host.querySelectorAll('.keySlot'), function (btn) {
      btn.onclick = function () { startCapture(btn); };
      btn.addEventListener('mouseenter', function () { if (typeof Sfx !== 'undefined' && Sfx.menuHover) Sfx.menuHover(); });
      btn.addEventListener('click', function () { if (typeof Sfx !== 'undefined' && Sfx.menuClick) Sfx.menuClick(); });
    });
    pauseText();
  }
  function changed() { save(); build(); }

  function startCapture(btn) {
    cancelCapture();
    cap = { btn: btn, id: btn.getAttribute('data-id'), slot: +btn.getAttribute('data-slot') };
    btn.textContent = 'PRESS A KEY'; btn.classList.add('cap');
    var h = $('keyHint'); if (h) h.textContent = actionName(cap.id) + ': PRESS THE NEW KEY.  ESC CANCELS, DEL CLEARS THIS SLOT.';
  }
  function cancelCapture() {
    if (!cap) return; cap = null;
    var h = $('keyHint'); if (h) h.textContent = DEFAULT_HINT;
    build();
  }
  var DEFAULT_HINT = 'CLICK A KEY, THEN PRESS THE NEW ONE. EACH ACTION HAS TWO SLOTS.';

  function tryAssign(id, slot, code) {
    code = KeyRules.norm(code);
    var others = KeyRules.owners(bind(), code, id);
    if (!others.length) { KeyRules.assign(b, id, slot, code, 'set'); cap = null; var h = $('keyHint'); if (h) h.textContent = DEFAULT_HINT; changed(); return; }
    var names = others.map(function (o) { return actionName(o.id); }).filter(function (n, i, a) { return a.indexOf(n) === i; }).join(', ');
    cap = null;
    popup(label(code) + ' IS ALREADY USED FOR: ' + names, 'CLEAR takes it off ' + (others.length > 1 ? 'those actions' : 'that action') +
      ' and gives it to ' + actionName(id) + '. COMBINE makes both happen when you press it.',
      [{ label: 'CANCEL', val: 'cancel' }, { label: 'CLEAR', val: 'clear' }, { label: 'COMBINE', val: 'combine' }], function (v) {
        if (v === 'clear' || v === 'combine') KeyRules.assign(b, id, slot, code, v);
        var h2 = $('keyHint'); if (h2) h2.textContent = DEFAULT_HINT;
        changed();
      });
  }

  // ---------- the pop-up window (a conflict, or Will Mode asking before it replaces your own keys) ----------
  function popup(title, text, buttons, done) {
    var box = $('keyAsk'); if (!box) { done('cancel'); return; }
    box.querySelector('.askTitle').textContent = title;
    box.querySelector('.askText').textContent = text;
    var row = box.querySelector('.askBtns'); row.innerHTML = '';
    buttons.forEach(function (bt) {
      var el = document.createElement('button'); el.textContent = bt.label; el.className = 'big';
      el.onclick = function () { close(bt.val); };
      el.addEventListener('mouseenter', function () { if (typeof Sfx !== 'undefined' && Sfx.menuHover) Sfx.menuHover(); });
      row.appendChild(el);
    });
    function close(v) { box.classList.add('hidden'); ask = null; done(v); }
    ask = { cancel: function () { close(buttons[0].val); } };
    box.classList.remove('hidden');
  }

  // ---------- Will Mode ----------
  var revert = false;
  function willChanged(on) {
    if (revert) return;
    var was = !on;
    if (KeyRules.same(bind(), KeyRules.defaults(was))) { b = KeyRules.defaults(on); changed(); return; }
    popup(on ? 'TURN ON WILL MODE?' : 'TURN OFF WILL MODE?', 'This puts every key back to the ' + (on ? 'Will Mode' : 'standard') + ' layout. The keys you changed yourself are replaced. You can edit them again afterwards.',
      [{ label: 'CANCEL', val: 'cancel' }, { label: 'REPLACE MY KEYS', val: 'ok' }], function (v) {
        if (v === 'ok') { b = KeyRules.defaults(on); changed(); return; }
        revert = true; Settings.set('willMode', was ? 1 : 0); revert = false; Settings.refresh();
      });
  }

  function init() {
    bind();
    if (navigator.keyboard && navigator.keyboard.getLayoutMap) navigator.keyboard.getLayoutMap().then(function (m) { layout = m; build(); }).catch(function () {});
    window.addEventListener('keydown', function (e) { // capture phase: nothing else sees the key while a binding is being set
      if (ask) { e.preventDefault(); e.stopImmediatePropagation(); if (e.code === 'Escape') ask.cancel(); return; }
      if (!cap) return;
      e.preventDefault(); e.stopImmediatePropagation();
      if (e.repeat) return;
      if (e.code === 'Escape') { cancelCapture(); return; }
      if (e.code === 'Delete' || e.code === 'Backspace') { KeyRules.assign(b, cap.id, cap.slot, null, 'set'); cap = null; changed(); return; }
      tryAssign(cap.id, cap.slot, e.code);
    }, true);
    if (typeof Settings !== 'undefined' && Settings.on) Settings.on('willMode', willChanged);
    function wire() {
      build(); rowsBuilt = true;
      var r = $('keysReset'); if (r) r.onclick = function () { b = KeyRules.defaults(will()); changed(); };
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire); else wire();
  }
  // leaving the page or the pause screen drops a half-set binding
  function leave() { cancelCapture(); if (ask) ask.cancel(); }

  init();
  return { codes: codes, name: name, label: label, leave: leave, refresh: build, bindings: function () { return bind(); } };
})();
