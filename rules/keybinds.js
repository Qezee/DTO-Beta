// Key binding rules (2026-11-25, Laurent: accessibility settings), pure logic: no DOM, no Three.js.
// Every keyboard action has two slots (a main key and a second key), each a KeyboardEvent.code or null.
// bindings = { actionId: [code | null, code | null] }. The defaults are the keys the game always used (the digit extras
// come from CONFIG.player.extraKeys, so the config stays the source of truth). Mouse buttons and Esc are not bindable.
//   KeyRules.actions()                 -> the action list { id, name, group, def: [a, b] } (def read from CONFIG)
//   KeyRules.defaults(will)            -> a fresh bindings object; will = true: Will Mode (CONFIG.player.willKeys replace those actions' main keys, the rest stay standard)
//   KeyRules.owners(b, code, id)       -> [{ id, slot }] other actions that use that key (the conflict pop-up lists these)
//   KeyRules.assign(b, id, slot, code, mode) -> mode 'clear' takes the key off every other action first, 'combine' leaves them
//   KeyRules.codes(b, id)              -> the keys that trigger an action (no nulls)
//   KeyRules.norm(code)                -> right Shift / Ctrl / Alt / Cmd count as the left one
//   KeyRules.label(code)               -> what the screen shows ('KeyW' -> 'W', 'Space' -> 'SPACE')
//   KeyRules.sanitize(raw)             -> bindings from saved data (unknown actions dropped, missing ones default)
var KeyRules = (function () {
  var ALIAS = { ShiftRight: 'ShiftLeft', ControlRight: 'ControlLeft', AltRight: 'AltLeft', MetaRight: 'MetaLeft', OSLeft: 'MetaLeft', OSRight: 'MetaLeft' };
  var NAMES = { Space: 'SPACE', ShiftLeft: 'SHIFT', ControlLeft: 'CTRL', AltLeft: 'ALT', MetaLeft: 'CMD', Tab: 'TAB', Enter: 'ENTER', Backspace: 'BACKSPACE',
    ArrowUp: 'UP', ArrowDown: 'DOWN', ArrowLeft: 'LEFT', ArrowRight: 'RIGHT', Minus: '-', Equal: '=', Backquote: '`', Backslash: '\\', BracketLeft: '[',
    BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', CapsLock: 'CAPS', Delete: 'DEL', Insert: 'INS', Home: 'HOME',
    End: 'END', PageUp: 'PG UP', PageDown: 'PG DN', IntlBackslash: '<' };

  function norm(c) { return ALIAS[c] || c; }
  function label(c) {
    if (!c) return '';
    c = norm(c);
    if (NAMES[c]) return NAMES[c];
    var m = /^Key([A-Z])$/.exec(c); if (m) return m[1];
    m = /^Digit([0-9])$/.exec(c); if (m) return m[1];
    m = /^Numpad(.+)$/.exec(c); if (m) return 'NUM ' + m[1].toUpperCase();
    return c.toUpperCase();
  }

  function actions() {
    var C = CONFIG, XK = (C.player && C.player.extraKeys) || {}, QK = (C.inventory && C.inventory.quick && C.inventory.quick.keys) || ['Digit3', 'Digit4', 'Digit5', 'Digit6'];
    function x(n) { return XK[n] && XK[n][0] || null; }
    var L = [
      { id: 'forward', name: 'MOVE FORWARD', group: 'MOVEMENT', def: ['KeyW', null] },
      { id: 'back', name: 'MOVE BACK', group: 'MOVEMENT', def: ['KeyS', null] },
      { id: 'left', name: 'MOVE LEFT', group: 'MOVEMENT', def: ['KeyA', null] },
      { id: 'right', name: 'MOVE RIGHT', group: 'MOVEMENT', def: ['KeyD', null] },
      { id: 'sprint', name: 'SPRINT', group: 'MOVEMENT', def: ['ShiftLeft', null] },
      { id: 'crouch', name: 'CROUCH', group: 'MOVEMENT', def: ['ControlLeft', 'KeyC'] },
      { id: 'jump', name: 'JUMP', group: 'MOVEMENT', def: ['Space', null] },
      { id: 'leanLeft', name: 'LEAN LEFT', group: 'MOVEMENT', def: [C.player.lean.keyLeft, null] },
      { id: 'leanRight', name: 'LEAN RIGHT', group: 'MOVEMENT', def: [C.player.lean.keyRight, null] },
      { id: 'interact', name: 'OPEN / SEARCH / EXTRACT', group: 'ACTIONS', def: ['KeyF', null] },
      { id: 'melee', name: 'MELEE', group: 'ACTIONS', def: ['KeyX', null] },
      { id: 'reload', name: 'RELOAD (HOLD: CHECK AMMO)', group: 'ACTIONS', def: ['KeyR', null] },
      { id: 'fireSelect', name: 'FIRE SELECTOR', group: 'ACTIONS', def: ['KeyB', null] },
      { id: 'lowReady', name: 'LOW READY', group: 'ACTIONS', def: ['KeyL', x('lowReady')] },
      { id: 'throw', name: 'THROW (HOLD TO AIM)', group: 'ACTIONS', def: ['KeyG', null] },
      { id: 'lighter', name: 'LIGHTER', group: 'ACTIONS', def: [C.smoking.key, null] },
      { id: 'lightstick', name: 'LIGHT STICK (TAP DROP, HOLD TOSS)', group: 'ACTIONS', def: [C.lightsticks.key, null] },
      { id: 'weapon1', name: 'WEAPON 1', group: 'ITEMS', def: ['Digit1', null] },
      { id: 'weapon2', name: 'WEAPON 2', group: 'ITEMS', def: ['Digit2', null] },
      { id: 'swapWeapon', name: 'SWAP WEAPON', group: 'ITEMS', def: ['KeyU', null] } // 2026-12-02 (Laurent): primary <-> secondary, like the pad's Y [CLAUDE: U, it was free]
    ];
    QK.forEach(function (k, i) { L.push({ id: 'quick' + (i + 1), name: 'QUICK SLOT ' + (i + 1), group: 'ITEMS', def: [k, null] }); });
    L.push({ id: 'inventory', name: 'INVENTORY', group: 'ITEMS', def: ['Tab', null] });
    L.push({ id: 'discardItem', name: 'DISCARD ITEM (INVENTORY, OVER IT)', group: 'ITEMS', def: ['Delete', null] }); // 2026-11-27 (Laurent)
    L.push({ id: 'useMed', name: 'USE FIRST MED', group: 'ITEMS', def: ['KeyH', x('useMed')] });
    L.push({ id: 'flashlight', name: 'FLASHLIGHT', group: 'ITEMS', def: [C.look.flashlight.key, x('flashlight')] });
    L.push({ id: 'gunLight', name: 'GUN LIGHT / LASER TIP', group: 'ITEMS', def: [C.attachments.gunLight.key, x('gunLight')] });
    L.push({ id: 'watch', name: 'LOOK AT THE WATCH', group: 'ITEMS', def: [C.watch.key, x('watch')] });
    return L;
  }

  function defaults(will) {
    var b = {}, W = will ? (CONFIG.player.willKeys || {}) : {}; // 2026-11-26 (Laurent): Will Mode moves only these keys
    actions().forEach(function (a) { b[a.id] = a.def.slice(); if (W[a.id]) b[a.id][0] = W[a.id]; });
    return b;
  }
  function clone(b) { var o = {}; Object.keys(b).forEach(function (k) { o[k] = b[k].slice(); }); return o; }
  function codes(b, id) { return (b[id] || []).filter(Boolean); }
  function owners(b, code, id) {
    var out = [], c = norm(code);
    Object.keys(b).forEach(function (k) { if (k !== id) b[k].forEach(function (v, s) { if (v && norm(v) === c) out.push({ id: k, slot: s }); }); });
    return out;
  }
  function assign(b, id, slot, code, mode) {
    code = code ? norm(code) : null;
    if (code && mode === 'clear') owners(b, code, id).forEach(function (o) { b[o.id][o.slot] = null; });
    if (code && b[id]) b[id].forEach(function (v, s) { if (s !== slot && v && norm(v) === code) b[id][s] = null; }); // the same key twice on one action is pointless
    if (b[id]) b[id][slot] = code;
    return b;
  }
  function sanitize(raw) {
    var b = defaults(false);
    if (raw && typeof raw === 'object') Object.keys(b).forEach(function (k) {
      var v = raw[k]; if (!Array.isArray(v)) return;
      b[k] = [0, 1].map(function (s) { return typeof v[s] === 'string' && v[s] ? norm(v[s]) : null; });
    });
    return b;
  }
  function same(a, b) { return Object.keys(a).every(function (k) { return JSON.stringify(a[k]) === JSON.stringify(b[k]); }); }

  return { actions: actions, defaults: defaults, owners: owners, assign: assign, codes: codes, norm: norm, label: label, sanitize: sanitize, clone: clone, same: same };
})();
