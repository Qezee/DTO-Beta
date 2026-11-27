// ItemTags (2026-11-21, Laurent; R1037 to R1040): the store and the dots for item tags (rules: rules/item-tags.js, numbers:
// CONFIG.inventory.tags). Tags live in the current save (`save.tags`, written at once) or, in a test run with no save, in this
// browser (localStorage dto.itemTags). InvUI.itemEl adds the dots, so they show in every grid drawn with it (inventory, stash,
// containers, the TRADERS tab); loose loot is 3D and never gets them.
//   ItemTags.colours(), ItemTags.list(it), ItemTags.toggle(it, id), ItemTags.dots(it) -> element or null
var ItemTags = (function () {
  var local = null;
  function C() { return CONFIG.inventory.tags; }
  function store() {
    var sv = typeof Save !== 'undefined' && Save.current && Save.current();
    if (sv) return sv.tags || (sv.tags = {});
    if (!local) { try { local = JSON.parse(localStorage.getItem('dto.itemTags') || '{}') || {}; } catch (e) { local = {}; } }
    return local;
  }
  function colours() { return TagRules.colours(C(), CONFIG.ui.palettes); }
  function list(it) { return TagRules.list(store(), it, C()); }
  function toggle(it, id) {
    var s = store(), l = TagRules.toggle(s, it, id, C());
    var sv = typeof Save !== 'undefined' && Save.current && Save.current();
    if (sv) { if (Save.write) Save.write(); } else { try { localStorage.setItem('dto.itemTags', JSON.stringify(s)); } catch (e) {} }
    refresh();
    return l;
  }
  // Every grid on screen drawn again, so the dots change everywhere at once
  function refresh() {
    try { if (typeof InvUI !== 'undefined' && InvUI.isOpen && InvUI.isOpen()) InvUI.render(); } catch (e) { console.warn('ItemTags refresh inv', e); }
    try { if (typeof Hub !== 'undefined' && Hub.shown && Hub.shown() && Hub.renderShop) Hub.renderShop(); } catch (e) { console.warn('ItemTags refresh hub', e); }
  }
  function dots(it) {
    var l = list(it); if (!l.length) return null;
    var hex = {}; colours().forEach(function (c) { hex[c.id] = c; });
    var d = document.createElement('span'); d.className = 'tagDots';
    d.style.setProperty('--td', C().dotPx + 'px');
    l.forEach(function (id) { var i = document.createElement('i'); i.style.background = hex[id].hex; i.title = hex[id].name; d.appendChild(i); });
    return d;
  }
  return { colours: colours, list: list, toggle: toggle, dots: dots, refresh: refresh };
})();
