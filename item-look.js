// ItemLook (Round 49 step 2, 2026-11-11): what an inventory item looks like in the game (R193).
//   ItemLook.spec(it)          -> the ItemModels spec for a grid item, { weapon: id } for a weapon, or null (grey "??? item")
//   ItemLook.floor(it)         -> THREE.Group resting on the floor (origin at the bottom centre) with a faint rarity glow under it,
//                                 or null when the item has no model yet (loot.js then keeps the rarity box)
//   ItemLook.picture(it, w, h) -> data URL of the model seen from above at a slant, for a w x h cell slot in the grid (cached), or null
// Picks per item type: CONFIG.itemModels.pick (R210 to R213). Weapons use their in-game option (CONFIG.weaponModels.views).
// Keys are still grey "??? items" in the loot (step 5 makes them real); a key's level follows its rarity (R208).
var ItemLook = (function () {
  var IM = function () { return CONFIG.itemModels; };
  var KEY_LEVEL = { uncommon: 1, rare: 2, epic: 3 };

  function spec(it) {
    if (!it || IM().inGame === false) return null;
    if (it.kind === 'lighter') return { lighter: it.look || CONFIG.smoking.colours.base, cat: 'lighter' }; // 2026-11-24: its colour id (CONFIG.smoking.colours) // 2026-11-24 (Laurent): the fixed LIGHTER gear slot, the in-game lighter model
    if (it.kind === 'med') return { kind: 'med', rarity: it.rarity, med: it.med };
    if (it.kind === 'ammo') return it.variant ? { kind: 'ammo', fam: it.family, variant: it.variant } : { kind: 'ammo', fam: it.family }; // R401: special kinds
    if (it.kind === 'weapon') { // 2026-11-17: with its attachments on it (it.attach)
      if (!CONFIG.weaponModels.views[it.weapon]) return null;
      var ws = { weapon: it.weapon }, ak = it.attach && Object.keys(it.attach).filter(function (k) { return it.attach[k] && CONFIG.attachments.slots.indexOf(k) >= 0; }).sort(); // slots only (not lightCharge, 2026-11-21)
      if (ak && ak.length && window.AttachModels) { ws.attach = {}; ak.forEach(function (k) { ws.attach[k] = it.attach[k]; }); }
      return ws;
    }
    if (it.kind === 'loot' && it.cat === 'attachment' && window.AttachModels && CONFIG.attachments.items[it.item]) return { attach: it.item }; // 2026-11-17
    if (it.kind === 'loot') { // Round 54: named loot items once they have a model and a pick (CONFIG.itemModels.pick[cat][id])
      var ls = { kind: 'loot', cat: it.cat, item: it.item, rarity: it.rarity };
      if (it.cat === 'helmet' && it.mask && it.mask.item) ls.mask = it.mask.item; // 2026-11-26: a helmet with its mask on it, one model
      if (CONFIG.smoking.kinds && CONFIG.smoking.kinds[it.item] && typeof SmokeMode !== 'undefined' && SmokeMode.on()) ls.candy = true; // 2026-11-25: Smoke Sensitive mode, the candy bar model
      if (it.item === 'bolts' && typeof BoltMoney !== 'undefined' && IM().boltMoney && IM().boltMoney.looks[(IM().pick.upgrade || {}).bolts]) { ls.pile = BoltMoney.pile(it.count); ls.look = IM().pick.upgrade.bolts; } // 2026-11-26: the stack drawn as a pile (look: pictures cached per look)
      return ItemModels.has(ls) && (IM().pick[it.cat] || {})[it.item] ? ls : null;
    }
    if (it.kind === 'storage') { // 2026-11-16: Storage items, once modelled and picked (CONFIG.itemModels.pick.storage[id])
      var ss = { kind: 'loot', cat: 'storage', item: it.item, rarity: it.rarity };
      return ItemModels.has(ss) && (IM().pick.storage || {})[it.item] ? ss : null;
    }
    if (it.kind === 'key' || it.cat === 'key') {
      // 2026-11-22 keycards: a key of a map with a design is that map's card in its colour (KeycardRules.look)
      var kl = it.unique && typeof KeycardRules !== 'undefined' && CONFIG.keycards ? KeycardRules.look(CONFIG.keycards, it, CONFIG.loot.containers.stash.needsKey) : null;
      if (kl && kl.set) return { kind: 'key', unique: it.unique, card: kl.set, hex: kl.hex };
      return it.unique ? { kind: 'key', unique: it.unique } : { kind: 'key', level: it.level || KEY_LEVEL[it.rarity] || 1 };
    }
    return null;
  }
  function specKey(s) { return JSON.stringify(s); }

  // The model, laid down: items are built resting on the floor already; weapons are built in hand (guns along -z with
  // the grip down, melee upright), so they are turned onto their side and set on the floor.
  function model(s) {
    var g;
    if (s.weapon) {
      var v = CONFIG.weaponModels.views[s.weapon], M = window[v.model];
      if (!M) return null;
      var inner = M.make(v.option);
      if (s.attach) AttachModels.mountOn(inner, s.weapon, s.attach); // 2026-11-17: its attachments
      inner.rotation.set(0, 0, Math.PI / 2);           // on its side (melee: the handle along x, the flat of the head down)
      g = new THREE.Group(); g.add(inner);
      g.updateMatrixWorld(true);
      var box = new THREE.Box3().setFromObject(inner), c = box.getCenter(new THREE.Vector3());
      inner.position.set(-c.x, -box.min.y, -c.z);
    } else if (s.lighter) { // 2026-11-24: the smoking.js lighter standing up, its face to the camera like the Epsis cans (laid flat, its face
      // caught the full sky and key light and came out white); the picture is turned to lie in the slot (CONFIG.itemModels.picture.turn.lighter)
      if (!window.Smoking || !Smoking.makeLighter) return null;
      var lt = Smoking.makeLighter(typeof LighterRules !== 'undefined' ? LighterRules.entry(CONFIG.smoking.colours, s.lighter) : null);
      g = new THREE.Group(); g.add(lt); g.updateMatrixWorld(true);
      var lb = new THREE.Box3().setFromObject(lt), lc = lb.getCenter(new THREE.Vector3());
      lt.position.set(-lc.x, -lb.min.y, -lc.z);
    } else if (s.attach) { g = AttachModels.item(s.attach); if (!g) return null; } // 2026-11-17: an attachment on its own
    else g = ItemModels.make(s);
    // Long side along x, so the floor glow and the grid picture both read it lengthwise
    var bb = new THREE.Box3().setFromObject(g), sz = bb.getSize(new THREE.Vector3());
    var gun = s.weapon && (CONFIG.weapons[s.weapon] || {}).fireMode !== 'melee'; // guns are built along z: the barrel always goes along x (the stubby Flare Pistol is nearly as deep as it is long)
    // 2026-11-16 (Laurent): armour never turns, so every armour reads collar-up (some are wider than deep, some deeper than wide)
    var upright = false; g.traverse(function (m) { if (m.userData && m.userData.book) upright = true; }); // 2026-11-21: a book keeps its cover upright (title away)
    if (gun ? true : s.cat !== 'armour' && s.cat !== 'helmet' && !upright && sz.z > sz.x * 1.05) { var outer = new THREE.Group(); g.rotation.y = Math.PI / 2; outer.add(g); g = outer; }
    g.traverse(function (m) { if (m.isMesh) { m.castShadow = m.name !== 'label'; m.receiveShadow = true; } });
    return g;
  }

  // 2026-11-26 load time: loose loot of one look shares one built model. A run start on Asclepius laid out about 10,000 item
  // geometries (720 for the cola cans alone), each a copy of the same shape, built and sent to the graphics card one by one.
  // floor() and hung() now copy a model built once per look (three.js clone: the copies share geometry and materials; nothing
  // changes either on a loose item: the floor glow disc stays per item). A look whose model carries anything a copy would lose
  // (own fields, userData that is not plain data) is built fresh every time, as before. model() itself still builds fresh
  // (the Dossier, the held view and the grid pictures dispose theirs). CONFIG.itemModels.shareLoose false = always fresh.
  var shared = new Map(), sharedStats = { built: 0, hits: 0, fresh: 0 }; // copies made by ModelCopy (models/model-copy.js)
  function looseModel(s) {
    if (IM().shareLoose === false || typeof ModelCopy === 'undefined') return model(s);
    var k = specKey(s), t = shared.get(k);
    if (t === undefined) { var g = model(s); sharedStats.built++; shared.set(k, g && ModelCopy.ok(g) ? g : null); if (!shared.get(k)) return g; t = g; }
    else if (t === null) { sharedStats.fresh++; return model(s); }
    else sharedStats.hits++;
    return ModelCopy.clone(t);
  }

  // ---- On the floor ----
  var glowTex = null;
  function glowTexture() {
    if (glowTex) return glowTex;
    var cv = document.createElement('canvas'); cv.width = cv.height = 64;
    var g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return (glowTex = new THREE.CanvasTexture(cv));
  }
  // R1524 (Laurent): a stack lying loose (floor, rack) shows as one bolt; the pile is for the grid and the Dossier
  function loose(s) { return s && s.pile > 1 && CONFIG.itemModels.boltPile.floorSingle !== false ? Object.assign({}, s, { pile: 1 }) : s; }
  function floor(it) {
    var s = loose(spec(it)); if (!s) return null;
    var g = looseModel(s); if (!g) return null;
    var G = IM().glow, box = new THREE.Box3().setFromObject(g), sz = box.getSize(new THREE.Vector3());
    var hidden = s.weapon && (IM().noGlow || []).indexOf(s.weapon) >= 0; // some weapons lie on the floor unlit, hard to find
    if (G && G.opacity > 0 && !hidden) { // R193: a faint glow in the rarity colour on the floor under the item
      var r = Math.max(sz.x, sz.z) * 0.5 + G.margin;
      var mat = new THREE.MeshBasicMaterial({ map: glowTexture(), color: new THREE.Color(CONFIG.loot.rarityColour[it.rarity] || '#9a9a9a'),
        transparent: true, opacity: G.opacity, blending: THREE.AdditiveBlending, depthWrite: false });
      var disc = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), mat);
      disc.rotation.x = -Math.PI / 2; disc.position.y = 0.004; disc.name = 'glow'; disc.renderOrder = -1;
      g.add(disc);
    }
    g.userData.itemSpec = s;
    return g;
  }

  // ---- On a weapon rack (2026-11-17): the floor model stood up (grip down, the side that lay on the floor facing out, +z), the back against z 0,
  // centred on x, its bottom at y 0; scaled down to fit maxW x maxH (m) when bigger. No floor glow. null = no model
  function hung(it, maxW, maxH) {
    var s = loose(spec(it)); if (!s) return null;
    var g = looseModel(s); if (!g) return null;
    var outer = new THREE.Group(); g.rotation.x = -Math.PI / 2; outer.add(g); // grip down outer.updateMatrixWorld(true);
    var bb = new THREE.Box3().setFromObject(g), sz = bb.getSize(new THREE.Vector3());
    var k = Math.min(1, maxW ? maxW / sz.x : 1, maxH ? maxH / sz.y : 1);
    g.scale.setScalar(k); g.position.set(-(bb.min.x + bb.max.x) / 2 * k, -bb.min.y * k, -bb.min.z * k);
    outer.userData.itemSpec = s;
    return outer;
  }

  // ---- Grid pictures: one small offscreen renderer, pictures cached per item look and slot shape ----
  var R = null, scene, cam, cache = {};
  function setup() {
    var cv = document.createElement('canvas');
    R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: true });
    R.setClearColor(0x000000, 0);
    scene = new THREE.Scene();
    var P = IM().picture;
    scene.add(new THREE.HemisphereLight(0xcfd6d8, 0x3a3530, P.hemi));
    var key = new THREE.DirectionalLight(0xffeedd, P.key); key.position.set(0.6, 1.4, 1.0); scene.add(key);
    var rim = new THREE.DirectionalLight(0xa8c8d0, P.rim); rim.position.set(-1, 0.6, -0.8); scene.add(rim);
    cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 20);
  }
  // A copy of a rendered picture cut to its drawn pixels (alpha above a few steps); the whole thing when nothing is drawn
  function trim(src) {
    var c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
    var x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(src, 0, 0);
    var d = x.getImageData(0, 0, c.width, c.height).data, l = c.width, r = -1, t = c.height, b = -1;
    for (var y = 0; y < c.height; y++) for (var i = 0; i < c.width; i++) if (d[(y * c.width + i) * 4 + 3] > 8) {
      if (i < l) l = i; if (i > r) r = i; if (y < t) t = y; if (y > b) b = y;
    }
    if (r < 0) return c;
    var o = document.createElement('canvas'); o.width = r - l + 1; o.height = b - t + 1;
    o.getContext('2d').drawImage(c, l, t, o.width, o.height, 0, 0, o.width, o.height);
    return o;
  }
  function picture(it, w, h) {
    var s = spec(it); if (!s) return null;
    var tall = h > w, k = specKey(s) + (tall ? '|tall' : '') + '|' + w + 'x' + h;
    if (cache[k] !== undefined) return cache[k];
    try {
      if (!R) setup();
      var P = IM().picture, g = model(s);
      if (!g) return (cache[k] = null);
      g.traverse(function (m) { if (m.name === 'glow') m.visible = false; });
      var holder = new THREE.Group(); holder.add(g);
      scene.add(holder);
      // Seen from the front and above (P.pitch): fit the model's projected box into the slot with a margin
      var pitch = P.pitch, dir = new THREE.Vector3(0, Math.sin(pitch), Math.cos(pitch));
      holder.updateMatrixWorld(true);
      var box = new THREE.Box3().setFromObject(holder), c = box.getCenter(new THREE.Vector3());
      cam.position.copy(c).addScaledVector(dir, 5); cam.lookAt(c); cam.updateMatrixWorld(true);
      var inv = cam.matrixWorldInverse, minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9, p = new THREE.Vector3();
      for (var i = 0; i < 8; i++) {
        p.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyMatrix4(inv);
        minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
      }
      // 2026-11-18 (Laurent): render the model alone (its own shape, long side up to 2 x the slot's pixels), cut it to its drawn pixels,
      // then turn and fit it into the slot centred on what is actually drawn (the box corners left some models off centre)
      var bw = Math.max(1e-4, maxX - minX), bh = Math.max(1e-4, maxY - minY), cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
      cam.left = cx - bw * 0.52; cam.right = cx + bw * 0.52; cam.bottom = cy - bh * 0.52; cam.top = cy + bh * 0.52; cam.updateProjectionMatrix();
      var px = P.pxPerCell, longPx = Math.round(Math.max(w, h) * px * 2);
      R.setSize(Math.max(8, Math.round(bw >= bh ? longPx : longPx * bw / bh)), Math.max(8, Math.round(bw >= bh ? longPx * bh / bw : longPx)), false);
      R.render(scene, cam);
      var src = trim(R.domElement);
      // 2026-11-13 (Laurent): weapons came out upside down. Flip the lengthwise picture on its Y axis (top to bottom) for guns and melee.
      if (s.weapon) {
        var fc = document.createElement("canvas"), f2 = fc.getContext("2d"); fc.width = src.width; fc.height = src.height;
        f2.translate(0, fc.height); f2.scale(1, -1); f2.drawImage(src, 0, 0); src = fc;
      }
      var PT = P.turn || {}, turn = tall ? -Math.PI / 2 : (s.item && PT[s.item] != null ? PT[s.item] : PT[s.cat] || 0) * Math.PI / 180; // 2026-11-21: an item id wins over its category (the Epsis Colas stand up) // a tall slot: the wide picture turned a quarter; else the per-category turn (CONFIG.itemModels.picture.turn, square slots)
      // 2026-11-18 (Laurent): a long item in one cell lies on the diagonal (CONFIG.itemModels.picture.diagonal)
      var D = P.diagonal || {}, long = Math.max(src.width, src.height) / Math.max(1, Math.min(src.width, src.height));
      var diag = D.on !== false && w * h <= (D.maxCells || 1) && w === h && long >= (D.minLong || 2);
      if (diag) turn = (src.width >= src.height ? -1 : 1) * (D.angle || 45) * Math.PI / 180; // bottom left to top right
      var cv = document.createElement("canvas"), c2 = cv.getContext("2d"); cv.width = Math.round(w * px); cv.height = Math.round(h * px);
      if (turn) { // turn it on its own canvas, then cut again: a tapered item on the diagonal does not fill its turned box
        var co = Math.abs(Math.cos(turn)), si = Math.abs(Math.sin(turn)), tc = document.createElement('canvas'), t2 = tc.getContext('2d');
        tc.width = Math.ceil(src.width * co + src.height * si) + 2; tc.height = Math.ceil(src.width * si + src.height * co) + 2;
        t2.translate(tc.width / 2, tc.height / 2); t2.rotate(turn); t2.drawImage(src, -src.width / 2, -src.height / 2);
        src = trim(tc);
      }
      var fill = 1 / P.margin, sc = Math.min(cv.width * fill / src.width, cv.height * fill / src.height);
      c2.imageSmoothingQuality = 'high';
      c2.drawImage(src, (cv.width - src.width * sc) / 2, (cv.height - src.height * sc) / 2, src.width * sc, src.height * sc);
      var url = cv.toDataURL("image/png");
      scene.remove(holder);
      holder.traverse(function (m) { if (m.isMesh) m.geometry.dispose(); });
      return (cache[k] = url);
    } catch (e) { console.warn('ItemLook.picture', e); return (cache[k] = null); }
  }

  return { sharedInfo: function () { return { looks: shared.size, built: sharedStats.built, hits: sharedStats.hits, fresh: sharedStats.fresh }; }, spec: spec, floor: floor, hung: hung, picture: picture, model: model, cacheSize: function () { return Object.keys(cache).length; } };
})();
