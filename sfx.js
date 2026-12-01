// Placeholder sounds, synthesised with Web Audio (no files needed).
var Sfx = (function () {
  var ctx = null, master = null, noiseBuf = null, muted = false;
  var bedBus = null, bed = null; // sound pass 1: the ambient bed (ambience.js), under its own gain so mute covers it
  var duckG = null, humG = null, lis = { x: 0, z: 0, yaw: 0 }, lampNodes = {}, low = null;
  var gargV = null, rainV = null; // 2026-11-27: the Gargantuan Larva's breath and rumble voice (Sfx.gargantuan), the rain's hiss (Sfx.rain)

  // Where a world sound is, seen from the player: x right, z behind (Web Audio's listener faces -z)
  function local(x, z) {
    var dx = x - lis.x, dz = z - lis.z, c = Math.cos(lis.yaw), s = Math.sin(lis.yaw);
    return { x: dx * c - dz * s, z: dx * s + dz * c };
  }
  function setPos(pn, x, z) { if (pn.positionX) { pn.positionX.value = x; pn.positionY.value = 0; pn.positionZ.value = z; } else pn.setPosition(x, 0, z); }
  // A panner set to the sound's direction only [R280]; loudness stays the game's own (v from its range)
  function panner(x, z) {
    var pn = ctx.createPanner(); pn.panningModel = 'HRTF'; pn.distanceModel = 'linear'; pn.rolloffFactor = 0;
    var l = local(x, z), d = Math.sqrt(l.x * l.x + l.z * l.z);
    if (d > 0.4) setPos(pn, l.x / d, l.z / d); else setPos(pn, 0, -1);
    return pn;
  }
  // R280: is a closed door between the player and this point? Set by the game (Sfx.setOcclusion)
  var blockedFn = null, cur = null, curAt = null; // curAt (2026-11-28): where from() placed the next sound (a body voice's distance cues)
  // 2026-11-27 (Laurent): a death scream (CONFIG.audio.deathScreams), one of his six recordings at random, never the last one again.
  // who: 'player' (not placed) or 'pirate' (place it first with from(p, range)); rate: the Pirate's own pitch. false while decoding.
  var lastScream = null;
  // 2026-11-27 (Laurent): a hurt groan (CONFIG.audio.hurtGroans). kind: 'player' (not placed), 'pirate' or 'pirateHelmet' (muffled);
  // place a Pirate's with from(p, range). rate: the Pirate's own pitch. Returns the groan's length in s, 0 while decoding.
  var lastGroan = null;
  function hurtGroan(kind, rate) {
    var G = CONFIG.audio.hurtGroans; if (!G || !G.on || !ctx || muted || typeof SoundKit === 'undefined') return 0;
    var ready = G.files.filter(function (f) { return SoundKit.sampleReady(f); });
    if (ready.length < G.files.length && SoundKit.loadSample) G.files.forEach(function (f) { if (!SoundKit.sampleReady(f)) SoundKit.loadSample(ctx, f); });
    if (!ready.length) return 0;
    var pool = ready.length > 1 ? ready.filter(function (f) { return f !== lastGroan; }) : ready, f = pool[Math.floor(Math.random() * pool.length)];
    var S = kind === 'player' ? G.player : G.pirate, H = kind === 'pirateHelmet' ? S.helmet || {} : {}, r0 = (S.rate || 1) * (rate || 1), len = SoundKit.sampleReady(f).b.duration / r0;
    lastGroan = f;
    var out = cur || master, bk = 1; // 2026-11-28 (R1944): a Pirate's groan gets the body's distance cues too
    if (kind !== 'player' && S.body && curAt) { var bo = bodyOut(curAt, S.body, len); out = bo.out; bk = bo.k; }
    return SoundKit.playSample(ctx, out, ctx.currentTime + 0.003, f, { vol: S.vol * (H.vol || 1) * bk, rate: r0, from: 0, len: len, fade: 0.05, hp: S.hp, lp: H.lp || S.lp, drive: 0 }) ? len : 0;
  }
  function deathScream(who, rate) {
    var D = CONFIG.audio.deathScreams; if (!D || !D.on || !ctx || muted || typeof SoundKit === 'undefined') return false;
    var ready = D.files.filter(function (f) { return SoundKit.sampleReady(f); });
    if (ready.length < D.files.length && SoundKit.loadSample) D.files.forEach(function (f) { if (!SoundKit.sampleReady(f)) SoundKit.loadSample(ctx, f); });
    if (!ready.length) return false;
    var pool = ready.length > 1 ? ready.filter(function (f) { return f !== lastScream; }) : ready, f = pool[Math.floor(Math.random() * pool.length)];
    var S = who === 'pirate' ? D.pirate : D.player, r0 = (S.rate || 1) * (rate || 1), len = SoundKit.sampleReady(f).b.duration;
    lastScream = f;
    var out = cur || master, vol = S.vol;
    if (who === 'pirate' && S.body && curAt) { var bo = bodyOut(curAt, S.body, len / r0); out = bo.out; vol *= bo.k; }
    return !!SoundKit.playSample(ctx, out, ctx.currentTime + 0.003, f, { vol: vol, rate: r0, from: 0, len: len / r0, fade: 0.05, hp: S.hp, lp: S.lp, drive: S.drive || 0 });
  }
  // 2026-11-28 (Laurent: "The pirate's death sound should physically play from the dying pirate's body, not directly into the
  // player's ears"): a voice from a body in the world gets the cues of distance on top of its direction (the panner, from()):
  // loudness falls as ref / distance (about 6 dB a doubling), the air dulls it (lp from lpNear to lpFar Hz over the range) and
  // a short room tail (a made impulse, room s long) takes a larger share the farther it is (wetNear to wetFar). B = CONFIG
  // .audio.deathScreams.pirate.body. Returns { out, k }: the node to play into and the extra gain. The nodes go after len + room s.
  var roomIr = null;
  function roomImpulse(sec) {
    if (roomIr && roomIr.duration === sec) return roomIr;
    var n = Math.max(1, Math.round(ctx.sampleRate * sec)), b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (var c = 0; c < 2; c++) { var d = b.getChannelData(c); for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3); }
    roomIr = b; return b;
  }
  function bodyOut(at, B, len) {
    var dest = cur || master, dx = at.x - lis.x, dz = at.z - lis.z, d = Math.sqrt(dx * dx + dz * dz), R = B.range || 34;
    var t = Math.min(1, Math.max(0, (d - B.ref) / Math.max(0.1, R - B.ref)));
    var inG = ctx.createGain(), air = ctx.createBiquadFilter(), dry = ctx.createGain(), wet = ctx.createGain(), cv = ctx.createConvolver();
    air.type = 'lowpass'; air.frequency.value = B.lpNear * Math.pow(B.lpFar / B.lpNear, t);
    var w = B.wetNear + (B.wetFar - B.wetNear) * t;
    dry.gain.value = 1 - w * 0.5; wet.gain.value = w; cv.buffer = roomImpulse(B.room);
    inG.connect(air); air.connect(dry); dry.connect(dest); air.connect(wet); wet.connect(cv); cv.connect(dest);
    setTimeout(function () { [inG, air, dry, wet, cv].forEach(function (x) { try { x.disconnect(); } catch (e) {} }); }, (len + B.room + 0.5) * 1000);
    return { out: inG, k: Math.min(1, B.ref / Math.max(B.ref, d)) };
  }
  function blocked(at) { try { return !!(blockedFn && at && blockedFn(at.x, at.z, at.spaces)); } catch (e) { return false; } }
  // Where a world sound goes: direction from the panner, muffled (low-pass and quieter) through a closed door [R280].
  // range: if given, loudness also falls off with distance like the game's other sounds ((1 - d/range)^1.5)
  // F5 (R625): a sound on another floor is placed by the game (Sfx.setPlacer: FloorSound.place): through an opening (the shaft, an
  // open elevator) along its path, or through the floor, half range, dull; { x, z, k, muffled } or null on your own floor
  var placerFn = null;
  function placed(at, range) { try { return placerFn ? placerFn(at, range || null) : null; } catch (e) { return null; } }
  // mo (2026-11-23): { doorMuffleHz, doorMuffleDb } in place of CONFIG.audio.mix's for this sound (a Pirate's steps carry through doors)
  // 2026-11-30 (CONFIG.audio.lagGuard): heard is false after worldOut() when the place is out of earshot; then from() skips the sound
  var heard = true;
  function minK() { var L = CONFIG.audio.lagGuard; return L && L.on && L.minLevel ? L.minLevel : 0.001; }
  function worldOut(at, range, mo) {
    heard = true;
    if (!ctx || !at || at.x == null) return master;
    var M = CONFIG.audio.mix, head = master, k = 1, pl = placed(at, range);
    if (pl) {
      if (!(pl.k > minK())) { heard = false; return null; } // not heard from here (or all but silent): nothing is built
      if (pl.muffled) { var fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = CONFIG.floorLinks.sound.floorMuffleHz; fl.connect(master); head = fl; }
      var g0 = ctx.createGain(); g0.gain.value = pl.k;
      var pn0 = panner(pl.x, pl.z); pn0.connect(head); g0.connect(pn0); return g0;
    }
    if (range) { var dx = at.x - lis.x, dz = at.z - lis.z, dd = Math.sqrt(dx * dx + dz * dz); k = mo && mo.falloffPow ? (dd >= range ? 0 : Math.pow(1 - dd / range, mo.falloffPow)) : SoundKit.falloff(dd, range); } // mo.falloffPow (2026-11-28): a gentler fade (Pirate steps)
    if (!(k > minK())) { heard = false; return null; } // 2026-11-30: out of earshot (or all but silent), nothing is built
    if (blocked(at)) {
      var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = (mo && mo.doorMuffleHz) || M.doorMuffleHz; lp.connect(master); head = lp;
      k *= SoundKit.dbToGain(mo && mo.doorMuffleDb != null ? mo.doorMuffleDb : M.doorMuffleDb);
    }
    var pn = panner(at.x, at.z); pn.connect(head);
    if (k === 1) return pn;
    var g = ctx.createGain(); g.gain.value = k; g.connect(pn); return g;
  }
  var silentOut = null; // a place out of earshot for the callers that play into dirOut() themselves
  function dirOut(at) { var o = worldOut(at); heard = true; if (o) return o; if (!silentOut) { silentOut = ctx.createGain(); silentOut.gain.value = 0; silentOut.connect(master); } return silentOut; }
  // 2026-11-30 (CONFIG.audio.lagGuard): is the audio clock keeping up with real time? Measured from listen() (every frame)
  var lagT = null, lagging = false;
  function lagCheck() {
    var L = CONFIG.audio.lagGuard; if (!ctx || !L || !L.on) { lagging = false; return; }
    var now = performance.now() / 1000;
    if (ctx.state !== 'running' || !lagT) { lagT = { w: now, a: ctx.currentTime }; return; }
    var dw = now - lagT.w; if (dw < L.every) return;
    var r = (ctx.currentTime - lagT.a) / dw; lagT = { w: now, a: ctx.currentTime };
    if (dw > L.every * 4) return; // a hidden tab or a long hitch: no frames to judge by
    lagging = lagging ? r < L.recover : r < L.behind;
  }
  // setTimeout that keeps the sound where it started (a door's grind, an alarm's second beep)
  function later(fn, ms) {
    var o = cur, v = o && o.__voice; if (v) v.n++; // keeps its voice plugged in until it has played (voices below)
    setTimeout(function () {
      var prev = cur, pc = collect; cur = o; collect = v ? [] : pc;
      try { fn(); } finally { cur = prev; if (v) { var list = collect; collect = pc; voiceWatch(v, list); v.n--; voiceCheck(v); } }
    }, ms);
  }
  // 2026-11-30 (Laurent: "the sound goes silent on The RIG - The Circle after a couple of shots in a row"): every sound call plays into
  // its own voice (a gain into where it was going), unplugged once every source it started has ended plus tailMs (CONFIG.audio
  // .lagGuard.tailMs, for filter rings and room tails). Finished sounds stayed wired into the mix until the browser's garbage
  // collector freed them, and kept costing audio time: in a Circle fight they piled up into the thousands until the audio engine
  // could no longer keep real time and went silent. Sources are counted as the call makes them (ctx.createBufferSource /
  // createOscillator, wrapped in ensure()); a voice whose source never ends (a loop never stopped) stays plugged in, as before.
  var collect = null, vStat = { made: 0, unplugged: 0, sources: 0, ended: 0 };
  var worldVoices = 0, worldNext = false; // placed voices playing now (CONFIG.audio.lagGuard.maxWorld)
  function voiceStart() { vStat.made++; var out = cur || master, bus = ctx.createGain(), v = { bus: bus, n: 0, done: false, world: worldNext }; if (v.world) worldVoices++; bus.__voice = v; bus.connect(out); cur = bus; return v; }
  function voiceWatch(v, list) {
    (list || []).forEach(function (s) { v.n++; vStat.sources++; var once = false; s.addEventListener('ended', function () { if (once) return; once = true; v.n--; vStat.ended++; voiceCheck(v); }); });
  }
  function voiceCheck(v) {
    if (v.n > 0 || v.done) return;
    var L = CONFIG.audio.lagGuard, ms = L && L.tailMs != null ? L.tailMs : 1500;
    setTimeout(function () { if (v.n > 0 || v.done) return; v.done = true; vStat.unplugged++; if (v.world) worldVoices--; try { v.bus.disconnect(); } catch (e) {} }, ms);
  }

  // 2026-11-21 (R1109, CONFIG.helmets.muffle): the EVA Helmet muffles everything you hear, about 60% quieter and dull
  var earLp = null, earG = null, muffled = false, underwater = false;
  function setMuffle(on, now) {
    muffled = !!on;
    if (!ctx || !earLp) return;
    var M = CONFIG.helmets.muffle, U = CONFIG.whipfins && CONFIG.whipfins.under, t = ctx.currentTime, r = now ? 0.001 : M.ramp;
    var lp = 20000, g = 1;
    if (muffled) { lp = M.lowpass; g = M.gain; }
    if (underwater && U) { lp = Math.min(lp, U.lowpass); g = Math.min(g, U.gain); } // 2026-11-27 (R1696): your ears under the water
    earLp.frequency.cancelScheduledValues(t); earG.gain.cancelScheduledValues(t);
    earLp.frequency.setTargetAtTime(lp, t, r / 3); earLp.Q.value = M.q;
    earG.gain.setTargetAtTime(g, t, r / 3);
  }
  function setUnderwater(on) { on = !!on; if (on === underwater) return; underwater = on; setMuffle(muffled); }
  // 2026-11-21: the helmet clank's take and its tuning (CONFIG.audio.foley.helmet). Returns { take, p (the variant, pitched), vol, rate, lp }
  var lastHelmetTake = null, lastFleshTake = null;
  function helmetTake(take, self) {
    var F = CONFIG.audio.foley, H = F.helmet || {}, takes = H.takes || ['A'], S = self ? H.self || {} : {};
    if (!take) { var pool = takes.filter(function (k) { return k !== lastHelmetTake; }); take = (pool.length ? pool : takes)[Math.floor(Math.random() * (pool.length || takes.length))]; }
    lastHelmetTake = take;
    var base = F.armourHit.variants[take] || F.armourHit.variants[F.armourHit.pick], k = (1 + (Math.random() * 2 - 1) * (H.pitch || 0)) * (S.pitch || 1), p = {};
    for (var q in base) p[q] = base[q];
    p.plateF *= k; p.crackF *= k; p.knockF *= k; p.knock *= S.thump || 1;
    return { take: take, p: p, vol: S.vol || 1, rate: k, lp: S.sampleLp || 0 };
  }
  function helmetSample(sm, c, v) { var o = {}, q; for (q in sm) o[q] = sm[q]; o.vol = sm.vol * v * c.vol * c.p.sample; o.rate = sm.rate * c.p.sampleRate * c.rate; o.len = sm.len / (c.p.sampleRate * c.rate); if (c.lp) o.lp = Math.min(o.lp || 20000, c.lp); return o; }
  function ensure() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        ['createBufferSource', 'createOscillator'].forEach(function (m) { // voices (later()): count the sources a sound call makes
          var f = ctx[m]; ctx[m] = function () { var n = f.apply(ctx, arguments); if (collect) collect.push(n); return n; };
        });
        // 2026-11-21 (R1109): every sound goes through the ear: a low-pass and a gain the EVA Helmet closes (setMuffle)
        earLp = ctx.createBiquadFilter(); earLp.type = 'lowpass'; earLp.frequency.value = 20000; earLp.Q.value = 0.7;
        earG = ctx.createGain(); earG.gain.value = 1; earLp.connect(earG); earG.connect(ctx.destination);
        master = ctx.createGain(); master.gain.value = 0.55; master.connect(earLp);
        bedBus = ctx.createGain(); bedBus.connect(earLp); bedBus.gain.value = muted ? 0 : CONFIG.audio.master;
        if (muffled) setMuffle(true, true);
        // 2026-11-26 (Laurent): the pause screen's AMBIENT HUM (Settings 'ambient') scales the bed, after the duck
        humG = ctx.createGain(); humG.connect(bedBus); humG.gain.value = typeof Settings !== 'undefined' && Settings.get('ambient') != null ? Settings.get('ambient') : 1;
        duckG = ctx.createGain(); duckG.connect(humG); // priority 1 cues duck the bed [R279]
        noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        var d = noiseBuf.getChannelData(0);
        for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      } catch (e) { ctx = null; }
    }
    if (ctx && typeof SoundKit !== 'undefined' && SoundKit.loadGunSample) SoundKit.loadGunSample(ctx); // 2026-11-16: decode the recorded gunshot once
    if (ctx && ctx.state === 'suspended') ctx.resume();
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ctx || muted || vol <= 0.01) return;
    var o = ctx.createOscillator(), g = ctx.createGain(), n = ctx.currentTime;
    o.type = type; o.frequency.setValueAtTime(freq, n);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, n + dur);
    g.gain.setValueAtTime(vol, n); g.gain.exponentialRampToValueAtTime(0.001, n + dur);
    o.connect(g); g.connect(cur || master); o.start(n); o.stop(n + dur + 0.02);
  }

  function noise(dur, vol, filterType, freq, attack) {
    if (!ctx || muted || vol <= 0.01) return;
    var s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), n = ctx.currentTime;
    s.buffer = noiseBuf; f.type = filterType; f.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, n);
    g.gain.exponentialRampToValueAtTime(vol, n + (attack || 0.01));
    g.gain.exponentialRampToValueAtTime(0.001, n + dur);
    s.connect(f); f.connect(g); g.connect(cur || master); s.start(n); s.stop(n + dur + 0.02);
  }

  // 2026-11-30 Moondocks blackouts: down = a deep groan winding down over the warning (brown rumble sinking, a gritty band of noise
  // sliding down) and a heavy clunk at the cut; up = a clunk, then the same sliding up and fading over the stutter back on
  function blackoutSound(up) {
    var B = CONFIG.blackouts;
    if (!ctx || muted || !B || typeof SoundKit === 'undefined') return;
    var n = ctx.currentTime, len = up ? B.back + 0.6 : B.warn, vol = up ? B.sound.backVol : B.sound.groanVol, out = ctx.createGain();
    out.gain.value = 1; out.connect(master);
    function band(buf, type, f0, f1, q, v, grit) {
      var s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = buf; s.loop = true; f.type = type; f.Q.value = q;
      f.frequency.setValueAtTime(f0, n); f.frequency.exponentialRampToValueAtTime(f1, n + len);
      g.gain.setValueAtTime(0.0001, n);
      if (up) { g.gain.exponentialRampToValueAtTime(v, n + 0.25); g.gain.exponentialRampToValueAtTime(0.0001, n + len); }
      else { g.gain.exponentialRampToValueAtTime(v, n + len * 0.4); g.gain.setValueAtTime(v, n + len * 0.85); g.gain.exponentialRampToValueAtTime(0.0001, n + len + 0.4); }
      s.connect(f); if (grit) f.connect(SoundKit.shaper(ctx, grit)).connect(g); else f.connect(g);
      g.connect(out); s.start(n, Math.random() * 1.5); s.stop(n + len + 0.5);
    }
    band(SoundKit.brownBuf(ctx), 'lowpass', up ? 70 : 260, up ? 240 : 45, 0.8, vol * 1.4, 0);           // the rumble
    band(SoundKit.noiseBuf(ctx), 'bandpass', up ? 140 : 520, up ? 600 : 90, 7, vol * 0.5, 4);          // the groan: a narrow gritty band sliding
    var prev = cur; cur = out;
    if (up) noise(0.35, vol * 1.6, 'lowpass', 300, 0.002);
    else later(function () { noise(0.5, vol * 2, 'lowpass', 260, 0.002); noise(0.08, vol * 0.6, 'bandpass', 1500, 0.002); }, len * 1000);
    cur = prev;
  }

  // Band-passed noise whose centre frequency slides from f0 to f1 (a whoosh): rises over `attack` s, then fades
  function sweep(dur, vol, f0, f1, q, attack) {
    if (!ctx || muted || vol <= 0.01) return;
    var s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), n = ctx.currentTime;
    s.buffer = noiseBuf; f.type = 'bandpass'; f.Q.value = q;
    f.frequency.setValueAtTime(f0, n); f.frequency.exponentialRampToValueAtTime(f1, n + dur);
    g.gain.setValueAtTime(0.0001, n);
    g.gain.exponentialRampToValueAtTime(vol, n + attack);
    g.gain.exponentialRampToValueAtTime(0.001, n + dur);
    s.connect(f); f.connect(g); g.connect(cur || master); s.start(n); s.stop(n + dur + 0.02);
  }
  // R81: melee swing whooshes (placeholders). [duration s, volume, start Hz, end Hz, filter Q, rise s]
  var WHOOSH = {
    shiv: [0.13, 0.22, 2600, 1300, 1.6, 0.03],         // short and high
    heavy: [0.32, 0.28, 1000, 380, 1.2, 0.09],         // Axe and Hammer: longer and lower
    heavyCharged: [0.42, 0.55, 850, 260, 1.0, 0.07],   // Hammer charged blow: louder
    bare: [0.18, 0.22, 1600, 700, 1.4, 0.04]           // bare melee (F with a gun)
  };

  // Sound pass 2: play a Foley recipe (src/foley.js) with the picked variant, where from() placed it
  // R310: a cue may pick per family or kind (F.picks: reload by weapon family, dig by burrow / emerge)
  // Feedback Round 01 #3: a gun's real blast, with the picked Bulkhead take (CONFIG.audio.realGun.blastTakes) laid over it
  var blastCache = {};
  function blastOf(id) {
    var R = CONFIG.audio.realGun, T = R.blastTakes, w = R.weapons[id];
    if (!T || !T.pick || T.apply.indexOf(id) < 0 || !T.variants[T.pick]) return w;
    var key = id + '|' + T.pick;
    if (!blastCache[key]) { var o = {}, k; for (k in w) o[k] = w[k]; for (k in T.variants[T.pick]) if (k !== 'name') o[k] = T.variants[T.pick][k]; blastCache[key] = o; }
    return blastCache[key];
  }
  var dragH = null, flameH = null; // the held drag (SoundKit.dragSample handle); the lighter flame loop (SoundKit.flameLoop)
  // One of a recording's takes (P.takes, P.takeVol), never the same one twice in a row; false while it decodes
  var colaLast = {}, hushHits = false; // hushHits: Sfx.hushHits (2026-11-27, fists)
  function colaTake(P, key, level) {
    var ready = [], i; for (i = 0; i < P.takes.length; i++) if (SoundKit.sampleReady(P.takes[i])) ready.push(i);
    if (!ready.length) return false;
    var opts = ready.length > 1 ? ready.filter(function (k) { return k !== colaLast[key]; }) : ready, k = opts[Math.floor(Math.random() * opts.length)];
    colaLast[key] = k;
    var o = { s: P.takes[k], vol: P.vol * (level == null ? 1 : level) * (P.takeVol ? P.takeVol[k] : 1), rate: 1, rateVar: P.rateVar, volVar: P.volVar, len: P.len, fade: P.fade, hp: P.hp, lp: P.lp, from: 0 };
    return !!SoundKit.playSample(ctx, cur || master, ctx.currentTime + 0.003, o.s, o);
  }
  function smokeP() { var P = CONFIG.audio.sampleSmoke; return P && P.on && ctx ? P : null; }
  function splashes(kind, v) { // 2026-11-17: Leech splash bursts (Foley.splashes, CONFIG.audio.sampleSplash[kind]), placed where from() put them
    var S = CONFIG.audio.sampleSplash;
    if (!ctx || muted || v <= 0.02 || !S || !S.on || !S[kind] || typeof Foley === 'undefined') return;
    Foley.splashes(ctx, cur || master, ctx.currentTime + 0.003, v, S[kind]);
  }
  // 2026-11-27 (Laurent: "Yes, a quiet blub", for the Whipfin's surface bubbles): two or three blubs a burst, staggered; each a narrow band of
  // noise sweeping up (a bubble's resonance as it breaks) over a soft low knock of water; noise only, no clean tone (R309). Placed with from().
  // Numbers CONFIG.whipfins.bubbles.sound [CLAUDE; Laurent tunes by ear]
  function whipBubbles(v) {
    var B = CONFIG.whipfins && CONFIG.whipfins.bubbles && CONFIG.whipfins.bubbles.sound;
    if (!ctx || muted || !B || !B.on || v <= 0.02) return;
    var n = B.blubs[0] + Math.floor(Math.random() * (B.blubs[1] - B.blubs[0] + 1)), at = 0;
    for (var i = 0; i < n; i++) {
      (function (w) {
        later(function () {
          var f0 = B.f0[0] + Math.random() * (B.f0[1] - B.f0[0]);
          sweep(B.dur, B.vol * w, f0, f0 * B.up, B.q, 0.006);
          noise(B.dur * 0.6, B.vol * B.knock * w, 'lowpass', B.knockF, 0.003);
        }, at);
      })(v * (0.6 + 0.4 * Math.random()));
      at += B.gap[0] + Math.random() * (B.gap[1] - B.gap[0]);
    }
  }
  function elevRec(cue, v, part, dur) { // 2026-11-18: Laurent's freight elevator recording under the picked take (Foley.elevRec)
    if (!ctx || muted || typeof Foley === 'undefined' || !Foley.elevRec) return;
    var F = CONFIG.audio.foley[cue]; Foley.elevRec(ctx, cur || master, ctx.currentTime + 0.003, v, F.variants[F.pick], part, dur);
  }
  function bodyRec(P, v, part, x) { // 2026-11-18: Laurent's straining, boot stomp and creak recordings (Foley.bodyRec); P: a take or a CONFIG.audio.sampleBody entry
    if (!ctx || muted || typeof Foley === 'undefined' || !Foley.bodyRec || !P) return;
    Foley.bodyRec(ctx, cur || master, ctx.currentTime + 0.003, v, P, part, x);
  }
  function pickOf(cue) { var F = CONFIG.audio.foley[cue]; return F.variants[F.pick]; }
  // ---- 2026-11-25 menu polish and item sounds (CONFIG.audio.foley.menuFeel, CONFIG.audio.itemSounds) ----
  function wob(k) { return 1 + (Math.random() * 2 - 1) * (k || 0); }
  // The picked variant of a menu cue, its pitch (f, f2, thumpF) and loudness varied a little each play
  function varied(cue) {
    var M = CONFIG.audio.foley.menuFeel || {}, P = pickOf(cue), o = {}, q, pv = wob(M.pitch);
    for (q in P) o[q] = P[q];
    ['f', 'f2', 'thumpF'].forEach(function (n) { if (o[n]) o[n] *= pv; });
    o.vol *= wob(M.vol); return o;
  }
  function folP(cue, P, v, extra) {
    if (!ctx || muted || typeof Foley === 'undefined') return;
    Foley[cue](ctx, cur || master, ctx.currentTime + 0.003, v, P, extra);
  }
  // Laurent's recordings (src/ui-item-sample-data.js, tools/embed-ui-item-sounds.sh): keys ui_<name>_<n> and itm_<key>-<event>_<n>.
  // recTakes(name): the takes of one name; recPlay: one of them (never the same twice in a row), true when one played
  var recIdx = null, recLast = {};
  function recTakes(name) {
    if (!recIdx) {
      recIdx = {};
      if (typeof GUN_SAMPLE_DATA !== 'undefined') Object.keys(GUN_SAMPLE_DATA).forEach(function (k) {
        var m = /^((?:ui|itm|box|stp|use|nby|imp)_.+)_(\d+)$/.exec(k); if (m) (recIdx[m[1]] = recIdx[m[1]] || []).push(k);
      });
    }
    return recIdx[name] || [];
  }
  function recPlay(name, vol, R) {
    if (!ctx || typeof SoundKit === 'undefined') return false;
    var ts = recTakes(name).filter(function (k) { return SoundKit.sampleReady(k); });
    if (!ts.length) return false;
    if (muted) return true;
    var opts = ts.length > 1 ? ts.filter(function (k) { return k !== recLast[name]; }) : ts, k = opts[Math.floor(Math.random() * opts.length)];
    recLast[name] = k;
    var s = SoundKit.sampleReady(k);
    return !!SoundKit.playSample(ctx, cur || master, ctx.currentTime + 0.003, k, { vol: vol, rate: (R && R.rate) || 1, rateVar: (R && R.pitch) || 0, volVar: (R && R.volVar) || 0, len: Math.max(0.05, s.b.duration - s.start), fade: 0.02, hp: R && R.hp, lp: R && R.lp }); // hp / lp: a muffle (2026-11-25, next-door drops)
  }
  // 2026-11-25 container sounds (CONFIG.audio.containerSounds, rules/item-sound.js ContainerSoundRules). ev: 'open' | 'close' |
  // 'rummage'; b: the container (or its type). A recording for the type, then its group (assets/audio/containers/), then (close)
  // the generic ui/box-close; else the group's synth. Containers sounds off: the old single cues (CONFIG.audio.foley)
  var BOX_CUE = { open: 'boxOpen', close: 'boxClose', rummage: 'rummage' };
  function boxSound(ev, b) {
    var S = CONFIG.audio.containerSounds;
    if (!S || !S.on || typeof ContainerSoundRules === 'undefined') { if (ev !== 'close' || !uiRec('box-close')) fol(BOX_CUE[ev], 1); return; }
    if (!ctx) return;
    var E = S.events[ev], gk = ContainerSoundRules.group(S, b), G = S.groups[gk], ks = ContainerSoundRules.keys(S, b), lv = E.rec * ((G && G.rec) || 1);
    for (var i = 0; i < ks.length; i++) { if (recPlay('box_' + ks[i] + '-' + ev, lv, S)) return; if (ev !== 'rummage' && recPlay('box_' + ks[i], lv, S)) return; } // an all-event file never repeats as a rummage
    if (ev === 'close' && uiRec('box-close')) return;
    if (!G || !G[ev]) { fol(BOX_CUE[ev], 1); return; }
    var P = {}, q; for (q in G[ev]) P[q] = G[ev][q];
    P.vol *= E.vol * wob(S.volVar);
    ['ringF', 'creakF', 'rattleF', 'boltF'].forEach(function (n) { if (P[n]) P[n] *= wob(S.pitch); });
    if (ev === 'rummage' && P.band) P.band = [P.band[0] * wob(S.pitch), P.band[1] * wob(S.pitch)];
    folP(BOX_CUE[ev], P, 1);
  }
  // 2026-11-25 (Laurent): footstep recordings (assets/audio/steps/<cue>-<n>.mp3, tools/cut-step-sounds.sh). cue: a Foley step cue
  // (step, stepGrating, stepWater, stepWade, pirateStep); v: the step's loudness as the synth gets it. True when a take played
  function stepRec(cue, v) {
    var S = CONFIG.audio.sampleSteps;
    if (!S || !S.on || !S.cues[cue] || v <= 0.02) return false;
    return recPlay('stp_' + cue, v * S.cues[cue], S);
  }
  // 2026-11-26 (Laurent): bug crawl recordings (CONFIG.audio.sampleCrawl). cue: bugSmall, bugBig, mothWing, centStep; rate: its pitch
  // (an Astropod's size). True when a take played; false while they decode (the synth plays then)
  function crawlRec(cue, v, rate) {
    var S = CONFIG.audio.sampleCrawl;
    if (!S || !S.on || !S.cues[cue] || v <= 0.02) return false;
    return recPlay('stp_' + cue, v * S.cues[cue], { pitch: S.pitch, volVar: S.volVar, rate: rate });
  }
  function useRec(k, v) { var U = CONFIG.audio.sampleUse; return !!(U && U.on && U.kinds[k] && v > 0.02 && recPlay('use_' + k, v * U.kinds[k], U)); }
  function uiRec(name) { var M = CONFIG.audio.foley.menuFeel || {}; return recPlay('ui_' + name, M.rec == null ? 0.6 : M.rec, { pitch: M.pitch, volVar: M.vol }); }
  // While the inventory settles a drop (InvUI), the generic handle sounds (swap, pickup) wait here: the item's own move
  // sound plays instead, or they are played after all when the item did not move (Sfx.hush / Sfx.replay)
  var hushed = null, lastHover = 0, lastItem = 0;
  function waits(name) { if (!hushed) return false; hushed.push(name); return true; }
  function fol(cue, v, extra, extra2) {
    if (!ctx || muted || v <= 0.02 || typeof Foley === 'undefined') return;
    var F = CONFIG.audio.foley[cue], key = extra && extra.family ? extra.family : extra, id = (F.picks && F.picks[key]) || F.pick;
    Foley[cue](ctx, cur || master, ctx.currentTime + 0.003, v, F.variants[id], extra, extra2);
  }
  // Sound pass 3: Torch and Furnace flame loops, kept up while shots keep coming (every 0.1 s), faded hold s after the last
  var flames = {}, oldShot = false;
  function flameOn(id, recipe, F, make) { // recipe: the Foley loop (default flame; 'torchCut' for a lock being cut). F / make (2026-11-21): other settings and a node maker (the Welder's recording); false while it decodes
    if (!ctx || muted || typeof Foley === 'undefined') return;
    F = F || CONFIG.audio.foley[id]; var P = F.variants[F.pick], now = ctx.currentTime, e = flames[id];
    if (!e || now > e.until + 0.25) { if (e) e.node.stop(now); var node = make ? make(P) : Foley[recipe || 'flame'](ctx, cur || master, P); if (!node) return false; e = flames[id] = { node: node, until: 0 }; }
    var g = e.node.gain.gain;
    g.cancelScheduledValues(now); g.setValueAtTime(Math.max(g.value, 0.0001), now);
    g.linearRampToValueAtTime(P.vol, now + 0.04); g.setValueAtTime(P.vol, now + F.hold); g.linearRampToValueAtTime(0.0001, now + F.hold + 0.1);
    e.until = now + F.hold;
    clearTimeout(e.kill);
    e.kill = setTimeout(function () { if (flames[id] === e) { e.node.stop(); delete flames[id]; } }, (F.hold + 0.6) * 1000);
    return true;
  }
  // 2026-11-21 (Laurent): the Plasma Welder's loop from his welding recording (CONFIG.audio.sampleWelder), kept up like the Torch's flame
  function welderMake(P) { var h = SoundKit.flameLoop(ctx, cur || master, ctx.currentTime, P); return h && { gain: { gain: h.gain }, stop: function (at) { h.stop(at == null ? ctx.currentTime : at); } }; }
  function welderOn() { var F = CONFIG.audio.sampleWelder; return !!(F && F.on && typeof SoundKit !== 'undefined' && flameOn('welder', null, F, welderMake)); }
  // 2026-11-21: a one-shot from a recording (o: a playSample take with s); true when played (or muted), false while it decodes
  // 2026-11-29 (Laurent): a sound row with `alt` (a list of overrides, each usually its own s) plays one of its takes at random: the row
  // itself or one of the alts, never the same one twice in a row (key: which sound). Ricochets, whizzes, hits on a Pirate's flesh
  var lastAlt = {};
  function altTake(row, key) {
    var A = row && row.alt; if (!A || !A.length) return row;
    var n = A.length + 1, i = 0, tries = 0;
    do { i = Math.floor(Math.random() * n); } while (i === lastAlt[key] && ++tries < 8);
    lastAlt[key] = i; if (i === 0) return row;
    var o = {}, k; for (k in row) o[k] = row[k]; for (k in A[i - 1]) o[k] = A[i - 1][k]; return o;
  }
  function rec(o) {
    if (!o || !ctx || typeof SoundKit === 'undefined') return false;
    if (muted) return true;
    return !!SoundKit.playSample(ctx, cur || master, ctx.currentTime + 0.003, o.s, o);
  }
  var hum = null, humKill = 0;
  function humOff() { clearTimeout(humKill); if (hum) hum.stop(ctx.currentTime); hum = null; }
  // 2026-11-26 (Laurent): fire patches burn with his blazing fire recording (CONFIG.audio.sampleFire); voices: [{ x, z, src, g, pn, lp }]
  var fireVoices = [];
  function fireVoiceStop(v, at) { try { v.src.stop(at); } catch (e) {} setTimeout(function () { try { v.lp.disconnect(); } catch (x) {} }, Math.max(0, at - ctx.currentTime) * 1000 + 400); }
  function fireVoicesOff() { if (ctx) fireVoices.forEach(function (v) { fireVoiceStop(v, ctx.currentTime); }); fireVoices = []; }
  function flamesOff() { humOff(); fireVoicesOff(); Object.keys(flames).forEach(function (id) { clearTimeout(flames[id].kill); flames[id].node.stop(); }); flames = {}; }
  function hitKind(kind) { return kind === 'melee' || kind === 'smash' || kind === 'thrown' ? 'melee' : kind === 'stream' || kind === 'burn' || kind === 'burnWall' ? 'fire' : 'gun'; }

  var api = {
    ensure: ensure,
    // ---- Sound pass 2 (2026-11-13): hazards, containers, inventory, regular doors, glass (CONFIG.audio.foley) ----
    // Steps on a hazard replace the plain footstep; v 0..1.2 (crouched is softer)
    step: function (v) { if (!stepRec('step', v)) fol('step', v); }, // 2026-11-25: Laurent's tile footsteps (CONFIG.audio.sampleSteps), else the synth // 2026-11-13: the regular footstep, a muffled boot thud on metal
    // 2026-11-23 (Laurent): a Pirate's heavy step ringing on the hull; a dropped object (a random one each time); a boot or gun knocking a prop.
    // Place with from(); the nearby Pirate's reload: the mag out, then in gap s later (its weapon's family)
    pirateStep: function (v) { if (!stepRec('pirateStep', v)) fol('pirateStep', v); }, // 2026-11-25: his heavy walking footsteps
    clatter: function (v) { var N = CONFIG.audio.sampleNearby; v = v == null ? 1 : v; if (N && N.on && v > 0.02 && recPlay('nby_clatter', v * N.vol, N)) return; fol('clatter', v); }, // 2026-11-25: Laurent's metal drops, muffled (CONFIG.audio.sampleNearby), else the synth
    bump: function (v) { var N = CONFIG.audio.sampleNearby, B = N && N.bump; v = v == null ? 1 : v; if (N && N.on && B && v > 0.02 && recPlay('nby_clatter', v * B.vol, { pitch: N.pitch, volVar: N.volVar, hp: N.hp, lp: B.lp })) return; fol('bump', v); }, // 2026-11-25 (Laurent, R1487): the same drops, quieter and duller
    reloadAway: function (family, gap) {
      if (!ctx || muted || typeof Foley === 'undefined') return;
      var F = CONFIG.audio.foley.reload, P = F.variants[(F.picks && F.picks[family]) || F.pick], o = cur || master, t = ctx.currentTime + 0.003;
      Foley.reload(ctx, o, t, 1, P, { family: family, phase: 'start' }); Foley.reload(ctx, o, t + (gap || 0.75), 1, P, { family: family, phase: 'end' });
    },
    // F5 floor links (2026-11-18): CONFIG.audio.foley elevDoor ... fallHurt, three takes each (Laurent picks on the sound board)
    elevDoor: function (v, dir, dur) { fol('elevDoor', v, dir, dur); elevRec('elevDoor', v, dir, dur); }, // the car doors: dir 'open' | 'close', dur: s the panels move; + Laurent's recording
    elevRide: function (dur) { fol('elevRide', 1, dur); elevRec('elevRide', 1, 'ride', dur); },             // the ride with the doors shut; + the recording
    elevDing: function (v) { if (ctx && !muted && typeof Foley !== 'undefined') Foley.elevDing(ctx, cur || master, ctx.currentTime + 0.003, v == null ? 1 : v); }, // just before the car doors open
    elevButton: function () { fol('elevButton', 1); },                 // a call or floor button that works: the relay clack
    elevArrive: function () { fol('elevArrive', 1); },                 // the car stops on the other floor
    shaftClang: function (v) { v = v == null ? 1 : v; fol('shaftClang', v); bodyRec(pickOf('shaftClang'), v, 'land'); }, // a landing or pull-up in the shaft (R622); + a boot stomp and the creak
    pullUp: function () { fol('pullUp', 1); bodyRec(pickOf('pullUp'), 1, 'pullUp'); },  // the ledge grab, hands to standing; + Laurent's straining and boots on the wall
    fallImpact: function (v, heavy) { fol('fallImpact', v); bodyRec(pickOf('fallImpact'), v, 'land', { heavy: !!heavy }); }, // a fall past CONFIG.fall.safe; v grows with the drop
    dropLand: function (v) { bodyRec(CONFIG.audio.sampleBody && CONFIG.audio.sampleBody.drop, v, 'land'); },   // a landing from 1 m to the fall height: stomp and creak
    pullTop: function () { bodyRec(CONFIG.audio.sampleBody && CONFIG.audio.sampleBody.pullTop, 1, 'land'); }, // your boot on top at the end of a pull-up
    fallHurt: function (v) { fol('fallHurt', v == null ? 1 : v); },    // the fall costs bars
    bagStep: function (mat, v) { var S = CONFIG.storageNoise; if (S && v > 0.02) recPlay(mat === 'metal' ? 'stp_bagMetal' : mat === 'bolts' ? 'stp_bagBolts' : 'stp_bagCloth', v, S); }, // 2026-11-26 (Laurent): the worn Storage item rustling (cloth), creaking (metal) or rattling (bolts: the Craftsman) with a step, his two recordings (CONFIG.storageNoise)
    hazardStep: function (type, v, kind) { var c = { water: 'stepWater', glass: 'stepGlass', grating: 'stepGrating', flood: 'stepWade' }[type]; if (type === 'flood') splashes(kind === 'sprintStep' || kind === 'land' ? 'sprint' : 'wade', v); if (c && !stepRec(c, v)) fol(c, v); }, // 2026-11-25: grating, puddle and wading steps from Laurent's recordings (CONFIG.audio.sampleSteps); 2026-11-17: + splash recordings in shallow water (a burst sprinting or landing); kind: 'walkStep' | 'sprintStep' | 'crouchStep' | 'land'. // flood: a stride through shallow water (R574, CONFIG.audio.foley.stepWade)
    swim: function (kind, v) { // 2026-11-27 (Depot): a breaststroke, a crawl stroke or falling into deep water: Laurent's splash recordings (CONFIG.audio.sampleSplash swim / crawl / splashIn) over a soft wading take
      splashes(kind === 'swimCrawl' ? 'crawl' : kind === 'splashIn' ? 'splashIn' : 'swim', v);
      var w = v * (kind === 'splashIn' ? 0.9 : 0.5); if (!stepRec('stepWade', w)) fol('stepWade', w);
    },
    rattle: function (v) { fol('chains', v == null ? 1 : v); },
    alarm: function (v) { fol('alarm', v); },
    zap: function (v) { fol('crackle', v); },          // live cable crackle, and the shock when touching it
    sensorBreak: function () { fol('sensorBreak', 1); },
    sizzle: function () { fol('sizzle', 1); },
    doorGrind: function (v, dur) { fol('grind', v, dur); },
    doorSlide: function (v) { var D = CONFIG.doors; fol('doorOpen', v, D.openTime * (1 - D.unlockFraction)); },
    doorShut: function (v) { fol('doorOpen', v, CONFIG.doors.closeTime, { shut: true }); }, // 2026-12-01 (Laurent): the slide as a door starts closing; doorClose at the end
    boxOpen: function (b) { boxSound('open', b); },   // 2026-11-25: b = the container (its type picks the sound, CONFIG.audio.containerSounds)
    rummage: function (b) { boxSound('rummage', b); },
    unzip: function () { if (!uiRec('inv-open')) fol('unzip', 1); }, // 2026-11-25: a recording in assets/audio/ui/ wins
    shatter: function (kind) { // R389: the two glass recordings, alternated or mixed; kind 'item' = a small fragile item
      var G = CONFIG.audio.sampleGlass;
      if (G && G.on && ctx && !muted && SoundKit.glassBreak(ctx, cur || master, ctx.currentTime + 0.003, G, kind === 'item')) return;
      fol('shatter', 1);
    },
    // ---- Sound pass 3 (2026-11-13): reloads, melee, hits, Plasma and Fuel guns, pickups, menu, death, burrowing ----
    reloadStart: function (family) { fol('reload', 1, { family: family, phase: 'start' }); },
    reloadEnd: function (family) { fol('reload', 1, { family: family, phase: 'end' }); },
    reloadShell: function () { fol('reload', 1, { family: 'ballistic', phase: 'shell' }); },
    bolt: function (phase) { // 2026-11-21 (R1117): the rifle's bolt worked after a shot. phase 'open' | 'close': Laurent's recording (CONFIG.audio.sampleBolt); the synth plays the whole cycle on 'open' while it decodes
      var B = CONFIG.audio.sampleBolt; if (B && B.on && rec(B[phase || 'open'])) return;
      if (phase !== 'close') fol('reload', 1, { family: 'ballistic', phase: 'bolt' });
    },
    reloadCue: function (o) { return rec(o); }, // 2026-11-21: a recorded reload cue (CONFIG.audio.sampleReload); false while it decodes
    dryFire: function (id, family) { // 2026-11-21 (Laurent): his empty-gun click, pitched per gun (CONFIG.audio.sampleDry); the synth click while it decodes
      var D = CONFIG.audio.sampleDry;
      if (D && D.on) {
        var tk = D.takes[D.pick], r = (id && D.guns[id]) || (family && D.family[family]) || 1, o = {}, k;
        for (k in tk) o[k] = tk[k];
        o.vol = D.vol; o.rate = r; o.rateVar = D.rateVar; o.volVar = D.volVar; o.hp = D.hp; o.lp = D.lp;
        if (rec(o)) return;
      }
      fol('dryFire', 1);
    },
    whoosh: function (kind) { fol('whoosh', 1, kind || 'bare'); },
    swing: function () { fol('whoosh', 1, 'bare'); },
    clang: function (mat) { fol('impact', 1, mat || 'metal'); }, // melee on an obstacle, or a thrown metal item landing (no mat)
    smash: function () { fol('smash', 1); },
    // R371 Weapon Overhaul: a bullet landing (mat: metal | wall | door | deck | crate | pod | pirate), a ricochet whine,
    // a round passing your head, the fire selector. Place them with Sfx.from(at, range).
    bulletHit: function (mat, v, head) { // R383: louder recipe, plus the ricochet recording's first hit on hard surfaces
      var X = CONFIG.audio.sampleFx, H = X && X.hitPing; v = v == null ? 1 : v; mat = mat || 'metal';
      // R384: the material's own recording (head: a head hit on an Astropod or Pirate)
      var SH = CONFIG.audio.sampleHits, sm = SH && SH.on && altTake(SH.mats[mat], 'hit:' + mat);
      if (sm && ctx && !muted && v > 0.02) {
        var so = {}, sk; for (sk in sm) so[sk] = sm[sk]; so.vol = sm.vol * v;
        if (head) { so.rate *= SH.head.rate; so.vol *= SH.head.vol; }
        if (SoundKit.playSample(ctx, cur || master, ctx.currentTime + 0.003, sm.s, so)) return;
      }
      fol('bulletHit', v * (X ? X.hitBoost : 1), mat);
      if (H && H.on && ctx && !muted && H.mats.indexOf(mat) >= 0) {
        var o = {}, k; for (k in H) o[k] = H[k]; o.vol = H.vol * v * (H.matVol[mat] || 1);
        SoundKit.playSample(ctx, cur || master, ctx.currentTime + 0.003, 'ricochet', o);
      }
    },
    ricochet: function (v) { // 2026-11-29: the synth zing or a recording (CONFIG.audio.sampleFx.ricochet), taken in turn at random
      v = v == null ? 1 : v; var RR = CONFIG.audio.sampleFx && CONFIG.audio.sampleFx.ricochet, r = RR && RR.on && altTake(RR, 'ricochet');
      if (r && r.s && ctx && !muted && v > 0.02) { var o = {}, k; for (k in r) o[k] = r[k]; o.vol = r.vol * v; if (SoundKit.playSample(ctx, cur || master, ctx.currentTime + 0.003, r.s, o)) return; }
      fol('ricochet', v);
    },
    whiz: function (v) { // R383: the ricochet recording; the synth whiz until it has decoded, or with sampleFx.whiz.on false
      v = v == null ? 1 : v; var W = CONFIG.audio.sampleFx && CONFIG.audio.sampleFx.whiz; W = W && W.on && altTake(W, 'whiz'); // 2026-11-29: alt takes
      if (W && ctx && !muted && v > 0.02) { var o = {}, k; for (k in W) o[k] = W[k]; o.vol = W.vol * v; if (SoundKit.playSample(ctx, cur || master, ctx.currentTime + 0.003, W.s || 'ricochet', o)) return; }
      fol('whiz', v);
    },
    selector: function () { fol('selector', 1); },
    hitBody: function (kind) { if (hushHits) return; fol('hit', 1, hitKind(kind), false); },
    hitHead: function (kind) { if (hushHits) return; fol('hit', 1, hitKind(kind), true); },
    // 2026-11-27 (Laurent): the fists' recordings (CONFIG.audio.samplePunch): 'flesh', 'metal' or 'whiff'. Returns false if not played
    punch: function (kind, v) { var P = CONFIG.audio.samplePunch; return !!(ctx && !muted && P && P.on && P[kind] && colaTake(P[kind], 'punch.' + kind, v)); },
    // While on, the creature and armour hit sounds are skipped (a fist hit plays its own punch instead)
    hushHits: function (on) { hushHits = !!on; },
    bite: function (v, band) { fol('bite', v == null ? 1 : v, band); }, // band: 'small' | 'medium' | 'big' (PodSize.soundBand)
    // R309: the Coil Rifle hum runs from the press until the shot (or a dropped charge); the Hammer's strain is a one-shot
    chargeStart: function (kind) {
      if (kind === 'hammer') { fol('charge', 1); return; }
      humOff();
      if (!ctx || muted || typeof Foley === 'undefined') return;
      var F = CONFIG.audio.foley.coilHum, P = Object.assign({}, F.variants[F.pick], { time: CONFIG.weapons.coil.chargeTime });
      hum = Foley.coilHum(ctx, master, P);
      clearTimeout(humKill); humKill = setTimeout(humOff, 8000); // safety: never hum on forever
    },
    chargeStop: function () { humOff(); },
    pickup: function () { if (waits('pickup')) return; fol('pickup', 1); },
    // 2026-11-26 (Laurent): the quest nod (CONFIG.audio.sampleQuestNod), the picked take of his edited success sound. kind: 'step' |
    // 'goal' | 'quest'. Silent while it decodes (a nod that late would only confuse)
    questNod: function (kind) {
      var P = CONFIG.audio.sampleQuestNod; if (!P || !P.on || !ctx) return;
      var t = P.takes[P.pick] || P.takes.A, K = P.kinds[kind] || P.kinds.goal, rate = K.rate || 1;
      rec({ s: t.s, vol: K.vol, rate: rate, rateVar: P.rateVar, volVar: P.volVar, len: Math.min(t.len / rate, K.len || 9), fade: P.fade, hp: P.hp, lp: P.lp, from: 0 });
    },
    // 2026-11-25 menu polish: hover ticks spaced by menuFeel.hoverGap, every menu cue varied a little, a recording in
    // assets/audio/ui/ in place of the synth when there is one
    menuHover: function () {
      var M = CONFIG.audio.foley.menuFeel || {}, now = Date.now();
      if (now - lastHover < (M.hoverGap || 0) * 1000) return; lastHover = now;
      if (!uiRec('hover')) folP('menuHover', varied('menuHover'), 1);
    },
    menuClick: function () { ensure(); if (!uiRec('click')) folP('menuClick', varied('menuClick'), 1); },
    tabSwitch: function () { ensure(); lastHover = Date.now(); if (!uiRec('tab')) folP('tabSwitch', varied('tabSwitch'), 1); }, // changing tabs (no hover tick right on top of it)
    invClose: function () { if (!uiRec('inv-close')) fol('invClose', 1); },   // your own inventory closes
    boxClose: function (b) { boxSound('close', b); },  // the inventory closes with a container open
    // An item's own sound (CONFIG.audio.itemSounds, rules/item-sound.js). ev: 'pickup' | 'move' | 'dossier'. A recording for the
    // item's id, then its group, then its category; else the group's synth placeholder
    item: function (ev, it) {
      var S = CONFIG.audio.itemSounds; if (!S || !S.on || !it || typeof ItemSoundRules === 'undefined') return;
      if (hushed) return; // a drop being settled: its move sound comes after
      var now = Date.now(); if (now - lastItem < (S.gap || 0) * 1000) return; lastItem = now;
      ensure(); if (!ctx) return;
      var E = S.events[ev] || S.events.move, ks = ItemSoundRules.keys(S, it), G = S.groups[ItemSoundRules.group(S, it)], lv = E.rec * ((G && G.rec) || 1);
      // per key, most specific first: <key>-<event>, then (Dossier) <key>-pickup, then <key> (every event; 2026-11-25 Laurent's takes)
      for (var i = 0; i < ks.length; i++) {
        var nm = 'itm_' + ks[i], own = recTakes(nm + '-' + ev).length > 0;
        if (recPlay(nm + '-' + ev, lv, S)) return;
        if (!own && E.fallback && recPlay(nm + '-' + E.fallback, lv, S)) return;
        if (recPlay(nm, lv, S)) return;
      }
      if (!G) return;
      var P = {}, q;
      for (q in G) P[q] = G[q];
      P.vol *= E.vol * wob(S.volVar); P.f *= wob(S.pitch);
      folP('item', P, 1, { event: ev });
    },
    hush: function () { hushed = []; },                                     // InvUI: hold swap / pickup during a drop
    unhush: function () { var h = hushed || []; hushed = null; return h; }, // ... and hand back what waited
    replay: function (list) { (list || []).forEach(function (n) { if (api[n]) api[n](); }); },
    mapZoom: function (zoom, rise) { ensure(); fol('mapZoom', 1, { zoom: zoom, rise: rise }); }, // 2026-11-22 the space map zooming in
    uiClack: function () { ensure(); var R = CONFIG.audio.foley.uiClack.rec; if (R && recPlay('ui_dead-clack', R, {})) return; fol('uiClack', 1); }, // 2026-11-27: Laurent's chutter click           // R730 (2026-11-18): a death screen warning pop-up
    playerDie: function () { // 2026-11-27 (Laurent): a random death scream; the old body drop and heartbeat under it (CONFIG.audio.deathScreams.player.foley)
      flamesOff(); var D = CONFIG.audio.deathScreams, ok = deathScream('player');
      if (!ok || !D || D.player.foley !== false) fol('playerDie', 1);
    },
    deathScream: function (who, rate) { return deathScream(who, rate); },
    hurtGroan: function (kind, rate) { return hurtGroan(kind, rate); }, // 2026-11-27: you (not placed) or a Pirate: Sfx.from(p, range).hurtGroan('pirate' | 'pirateHelmet', p.voiceRate) // a Pirate's: Sfx.from(p, range).deathScream('pirate', p.voiceRate)
    podDie: function (v) { fol('podDie', v == null ? 1 : v); },
    burrow: function (v) { fol('dig', v, 'burrow'); },
    emerge: function (v) { fol('dig', v, 'emerge'); },
    flameState: function () { return Object.keys(flames); },
    // R309: gritty versions of the remaining placeholders (no square / sine boops)
    doorUnlock: function (v) { fol('doorUnlock', v == null ? 1 : v); },
    doorClose: function (v) { fol('doorClose', v == null ? 1 : v); },
    clunk: function () { fol('clunk', 1); },
    swap: function () { if (waits('swap')) return; fol('swap', 1); },
    // 2026-11-16 Smoking (R422 to R432); place a Pirate's with from() (exhale)
    // 2026-11-16: the spark recordings (CONFIG.audio.sampleLighter); the catch is the flame loop starting (lighterFlame)
    // 2026-11-17 Grenades (R446 to R454); place blasts and the rest with from()
    pinPull: function () { fol('pinPull', 1); },
    blast: function (type, v) { fol('blast', v == null ? 1 : v, type); },
    nailRain: function (v) { fol('nailRain', v == null ? 1 : v); },
    noiseFlurry: function (v) { fol('noiseFlurry', v == null ? 1 : v); },
    lighterStrike: function (catches) {
      var P = CONFIG.audio.sampleLighter;
      if (P && P.on && ctx && !muted && SoundKit.lighterSpark(ctx, cur || master, ctx.currentTime + 0.003, P.spark)) return;
      fol('lighterStrike', 1, !!catches);
    },
    // Every frame: on = the lighter flame is burning. The loop fades in (with the catch swell) and out
    lighterFlame: function (on) {
      var P = CONFIG.audio.sampleLighter, F = P && P.flame;
      if (!ctx || !F) return;
      on = on && P.on && !muted;
      var now = ctx.currentTime;
      if (on && !flameH) {
        flameH = SoundKit.flameLoop(ctx, master, now, F); if (!flameH) return;
        var g = flameH.gain; g.setValueAtTime(0, now); g.linearRampToValueAtTime(F.vol * F.catchBoost, now + F.fadeIn);
        g.setTargetAtTime(F.vol, now + F.fadeIn, F.catchTime / 3);
      } else if (!on && flameH) {
        var h = flameH; flameH = null; h.gain.cancelScheduledValues(now); h.gain.setValueAtTime(h.gain.value, now);
        h.gain.linearRampToValueAtTime(0.0001, now + F.fadeOut); h.stop(now + F.fadeOut + 0.05);
      }
    },
    lighterOff: function () { fol('lighterOff', 1); },
    // 2026-11-16: the recordings (CONFIG.audio.sampleSmoke); the synth Foley while they decode. cigDrag is held until
    // cigDragStop() (Fire let go, a cough, the cigarette put away); cough returns the hack times (s) for the view kicks, or null
    cigLight: function () {
      var P = smokeP(); if (P && !muted && SoundKit.dragSample(ctx, cur || master, ctx.currentTime + 0.003, P.drag, true)) return;
      fol('cigLight', 1);
    },
    cigDrag: function () {
      var P = smokeP(); if (dragH) dragH.stop(ctx.currentTime); dragH = null;
      if (P && !muted && (dragH = SoundKit.dragSample(ctx, cur || master, ctx.currentTime + 0.003, P.drag, false))) return;
      fol('cigDrag', 1);
    },
    cigDragStop: function () { if (dragH && ctx) dragH.stop(ctx.currentTime); dragH = null; },
    exhale: function (len, v) {
      v = v == null ? 1 : v; var P = smokeP();
      if (P && !muted && v > 0.02) { var o = {}, k; for (k in P.exhale) o[k] = P.exhale[k]; o.vol *= v; if (SoundKit.exhaleSample(ctx, cur || master, ctx.currentTime + 0.003, o, len ? CONFIG.smoking.exhaleBase + CONFIG.smoking.exhalePerS * len : null)) return; }
      fol('exhale', v, len || 0.6);
    },
    cough: function (v) {
      v = v == null ? 1 : v; var P = smokeP();
      if (P && !muted && v > 0.02) {
        var C = {}, k; for (k in P.cough) C[k] = P.cough[k];
        if (v < 1) { C.takes = {}; for (k in P.cough.takes) { C.takes[k] = Object.assign({}, P.cough.takes[k]); C.takes[k].vol *= v; } }
        var h = SoundKit.coughSample(ctx, cur || master, ctx.currentTime + 0.003, C); if (h) return h;
      }
      fol('cough', v); return null;
    },
    cigFlick: function () { fol('cigFlick', 1); },
    // 2026-11-25 Smoke Sensitive mode (candy bars, synth Foley; Laurent picks on the sound board). The cough stays the smoking cough.
    // A Pirate's: place with from(at, range)
    candyOpen: function () { fol('candyOpen', 1, null, CONFIG.smoking.candy.tearAt); }, // the crinkle, the tear at tearAt s
    candyBite: function (v) { if (!useRec('candyBite', v == null ? 1 : v)) fol('candyBite', v == null ? 1 : v); }, // 2026-11-25: Laurent's candy bar recording (CONFIG.audio.sampleUse)
    candyMunch: function (v) { if (!useRec('candyMunch', v == null ? 1 : v)) fol('candyMunch', v == null ? 1 : v); }, // 2026-11-25: Laurent's candy bar recording (CONFIG.audio.sampleUse)
    candySwallow: function (v) { if (!useRec('candySwallow', v == null ? 1 : v)) fol('candySwallow', v == null ? 1 : v); }, // 2026-11-25: Laurent's candy bar recording (CONFIG.audio.sampleUse)
    candyMoan: function (v) { useRec('candyMoan', v == null ? 1 : v); }, // 2026-11-25 (Laurent): the moan of content, once a bar is finished (no synth)
    candyToss: function () { fol('candyToss', 1); },
    // 2026-11-21 Epsis Cola; place the landing with from(at, range)
    canOpen: function () { fol('canOpen', 1); },
    // variation B: the cap turning. Laurent's jar recording (CONFIG.audio.sampleCola.twist) covers the turn and the pop; returns true when it
    // played (the pop then stays quiet), false when the synth turn played instead
    canTwist: function () {
      var S = CONFIG.audio.sampleCola, P = S && S.on && S.twist;
      if (P && ctx && !muted) { var h = colaTake(P, 'twist'); if (h) return true; }
      fol('canTwist', 1); return false;
    },
    gulp: function () { // Laurent's gulp recording (CONFIG.audio.sampleCola.gulp), a different take each time; the synth swallow while it decodes
      var S = CONFIG.audio.sampleCola, P = S && S.on && S.gulp;
      if (P && ctx && !muted && colaTake(P, 'gulp')) return;
      fol('gulp', 1);
    },
    canToss: function () { fol('canToss', 1); },
    // 2026-11-21 (Laurent): the burp after tossing a can, Laurent's recording (CONFIG.audio.sampleCola.burp), at the player (never placed at the can)
    burp: function () { var S = CONFIG.audio.sampleCola, P = S && S.on && S.burp; if (P && ctx && !muted) colaTake(P, 'burp'); },
    canClatter: function (v) { // Laurent's soda-can-falling recording (CONFIG.audio.sampleCola.land), placed like the synth landing; the klinks while it decodes
      v = v == null ? 1 : v; var S = CONFIG.audio.sampleCola, P = S && S.on && S.land;
      if (P && ctx && !muted && v > 0.02 && colaTake(P, 'land', v)) return;
      fol('canClatter', v);
    },
    reveal: function () { fol('reveal', 1); },
    // 2026-11-25 (Laurent): a med kit's velcro or an injector's plunger and pop (CONFIG.audio.sampleUse); it: the med used (no item:
    // a Ration or Batteries, the synth tear as before)
    medStart: function (it) {
      var U = CONFIG.audio.sampleUse, k = it && it.kind === 'med' && U && U.on ? ((U.kitKinds || ['overTime']).indexOf(it.med) >= 0 ? 'medkit' : 'injector') : null;
      if (k && U.kinds[k] && recPlay('use_' + k, U.kinds[k], U)) return;
      fol('medStart', 1);
    },
    medDone: function () { fol('medDone', 1); },
    chew: function () { fol('chew', 1); }, // 2026-11-23: a bite of a Ration
    deny: function () { fol('deny', 1); },
    extract: function () { fol('extract', 1); },
    exitAlarm: function (v) { fol('exitAlarm', v == null ? 1 : v); }, // D4: the airlock alarm
    podLand: function (v) { fol('podLand', v); },
    podCrunch: function (v) { fol('podCrunch', v); },
    // Manglers M4 (2026-11-22): place with from(pod, range) first (CONFIG.audio.mangler ranges); stepping takes the Mangler's size
    mBuzz: function (v) { fol('mBuzz', v == null ? 1 : v); }, mScreech: function (v) { fol('mScreech', v == null ? 1 : v); },
    mStep: function (v, size) { fol('mStep', v == null ? 1 : v, size || 1); }, mDoorHit: function (v) { fol('mDoorHit', v == null ? 1 : v); },
    mBlast: function (v) { fol('mBlast', v == null ? 1 : v); },
    // M4 (2026-11-22): one cut of a recording placed at `at` within range m (o: playSample settings); false while it decodes
    sampleAt: function (name, at, range, o) { api.from(at, range); o.s = name; return rec(o); }, // 2026-11-17: an Astropod eating a smaller one (place with from())
    // Centipede C4 (2026-11-17, R491, R492): place each with from(at, range); ranges in CONFIG.centipedes.game.sound
    centSkitter: function (v) { if (!crawlRec('centStep', v == null ? 1 : v)) fol('centSkitter', v == null ? 1 : v); }, // 2026-11-26: his recording first
    centChitter: function (v) { fol('centChitter', v == null ? 1 : v); },
    centBite: function (v) { fol('centBite', v == null ? 1 : v); },
    centDie: function (v) { fol('centDie', v == null ? 1 : v); },
    // Leech L4 (2026-11-17): place each with from(at, range); ranges in CONFIG.leeches.game.sound
    leechSwim: function (v) { fol('leechSwim', v == null ? 1 : v); },
    // Roach R4 (2026-11-17): place each with from(at, range); ranges in CONFIG.roaches.game.sound
    roachRun: function (v) { if (!crawlRec('roachRun', v == null ? 1 : v)) fol('roachRun', v == null ? 1 : v); }, // 2026-11-26: his recording first
    roachBurst: function (v) { fol('roachBurst', v == null ? 1 : v); },
    roachChirp: function (v) { // 2026-11-25 (Laurent): the cricket chirp (place with from()); recording only, silent while it decodes
      var S = CONFIG.audio.sampleRoachChirp; v = v == null ? 1 : v;
      if (!ctx || muted || !S || !S.on || typeof SoundKit === 'undefined') return;
      var smp = SoundKit.sampleReady(S.file);
      if (!smp) { if (SoundKit.loadSample) SoundKit.loadSample(ctx, S.file); return; }
      // 2026-11-26 fix: playSample needs len (a missing one made its fade times NaN, "non-finite value"); the whole cut from its start
      var len = S.len || Math.max(0.05, smp.b.duration - 0.02);
      SoundKit.playSample(ctx, cur || master, ctx.currentTime + 0.003, S.file, { vol: S.vol * v, rate: S.rate, rateVar: S.rateVar, volVar: S.volVar, len: len, fade: S.fade, from: 0 });
    },
    // 2026-11-22 sitting (R1292): Laurent's couch shuffle when you sit or stand, the office chair squeak when you sit on a
    // swivel seat and its creak while you turn on one (CONFIG.audio.sampleSeat); your own sounds, so not placed
    seatSit: function (v) { var P = CONFIG.audio.sampleSeat; if (ctx && !muted && P && P.on) colaTake(P.sit, 'seatSit', v); },
    seatSqueak: function (v) { var P = CONFIG.audio.sampleSeat; if (ctx && !muted && P && P.on) colaTake(P.squeak, 'seatSqueak', v); },
    seatTurn: function (v) { var P = CONFIG.audio.sampleSeat; if (ctx && !muted && P && P.on) colaTake(P.turn, 'seatTurn', v); },
    larvaCrunch: function (v) { // Larvae V4 (2026-11-22): a Larva crushed underfoot (place with from()); Laurent's recording (R1226), else the synth
      var S = CONFIG.audio.sampleLarva; v = v == null ? 1 : v;
      if (ctx && !muted && S && S.on && typeof SoundKit !== 'undefined' && SoundKit.sampleReady(S.file)) {
        var o = { vol: S.vol * v, rate: S.rate, rateVar: S.rateVar, volVar: S.volVar, len: S.len, fade: S.fade, fadeIn: S.fadeIn, from: S.from };
        if (SoundKit.playSample(ctx, cur || master, ctx.currentTime + 0.003, S.file, o)) return;
      }
      fol('larvaCrunch', v);
    },
    leechGrab: function (v) { v = v == null ? 1 : v; splashes('grab', v); fol('leechGrab', v); }, // + a burst of Laurent's splash recordings (CONFIG.audio.sampleSplash)
    leechBite: function (v) { v = v == null ? 1 : v; splashes('bite', v); fol('leechBite', v); }, // + a little thrashing splash (2026-11-17)
    leechDie: function (v) { v = v == null ? 1 : v; splashes('die', v); fol('leechDie', v); },
    // 2026-11-27 Whipfins (R1703): gritty placeholders from the Leech and splash sets until Laurent picks by ear. Place with from().
    // peek: a small slop at the surface; spot: the swim burst; grab: the grab splash and its thrash; drag: a thrash; die: the death splash
    whipfin: function (kind, v) {
      v = v == null ? 1 : v;
      if (kind === 'peek') { splashes('bite', v * 0.5); return; }
      if (kind === 'spot') { fol('leechSwim', v); return; }
      if (kind === 'grab') { splashes('grab', v); fol('leechGrab', v); return; }
      if (kind === 'drag') { splashes('bite', v); fol('leechBite', v * 0.7); return; }
      if (kind === 'die') { splashes('die', v); fol('leechDie', v); }
      if (kind === 'bubble') whipBubbles(v); // 2026-11-27 (Laurent: "a quiet blub"): its surface bubbles
    },
    // 2026-11-30 Moondocks Stalkers (B4): gritty placeholders from the Mangler and Centipede sets until Laurent picks by ear. Place with from().
    // howl: the hunt howl (the Mangler's screech); hurtHowl: the high hurt howl (screech + chitter); chitter; step: a skitter; dig: the
    // Centipede's dig and a grind; emerge: the dig and a crack; bite; die
    stalker: function (kind, v) {
      v = v == null ? 1 : v;
      if (kind === 'howl') { fol('mScreech', v); fol('mBuzz', v * 0.6); return; }
      if (kind === 'hurtHowl') { fol('mScreech', v); fol('centChitter', v); return; }
      if (kind === 'chitter') { fol('centChitter', v); return; }
      if (kind === 'step') { if (!crawlRec('centStep', v * 0.8)) fol('centSkitter', v * 0.8); return; }
      if (kind === 'dig') { fol('centDig', v); fol('grind', v * 0.5); return; }
      if (kind === 'emerge') { fol('centDig', v); fol('crack', v * 0.6); return; }
      if (kind === 'bite') { fol('centBite', v); return; }
      if (kind === 'die') { fol('centDie', v); fol('mScreech', v * 0.5); }
    },
    // Egg Clusters E4 (2026-11-19): place each with from(at, range); ranges in CONFIG.eggClusters.game.sound. No splash (R839)
    eggBurst: function (v) { fol('eggBurst', v == null ? 1 : v); },
    eggCrawl: function (v) { var H = CONFIG.audio.sampleCrawl && CONFIG.audio.sampleCrawl.hatchling, w = v == null ? 1 : v; if (!(H && crawlRec('centStep', w * H.vol, H.rate))) fol('eggCrawl', w); }, // 2026-11-26: the Centipede take pitched up and quieter
    eggGrab: function (v) { fol('eggGrab', v == null ? 1 : v); },
    eggBite: function (v) { fol('eggBite', v == null ? 1 : v); },
    eggDie: function (v) { fol('eggDie', v == null ? 1 : v); },
    eggBurn: function (v) { fol('eggBurn', v == null ? 1 : v); },
    eggTick: function (v) { fol('eggTick', v == null ? 1 : v); },
    // R524: a bullet on its plates, more hollow than an Astropod: the Astropod hit recording lower and quieter, plus the
    // hollow-shell recipe. head: the weak spot, the plain Astropod hit (Sfx.bulletHit('pod', v, true))
    centHit: function (v, head) {
      v = v == null ? 1 : v;
      if (head) return api.bulletHit('pod', v, true);
      if (!ctx || muted || v <= 0.02) return;
      var F = CONFIG.audio.foley.centHit, P = F.variants[F.pick], SH = CONFIG.audio.sampleHits, sm = SH && SH.on && SH.mats.pod;
      if (sm && P.sample) { var o = {}, k; for (k in sm) o[k] = sm[k]; o.vol = sm.vol * v * P.sample; o.rate = sm.rate * P.sampleRate; o.len = sm.len / P.sampleRate; SoundKit.playSample(ctx, cur || master, ctx.currentTime + 0.003, sm.s, o); }
      fol('centHit', v);
    },
    // 2026-11-18 (Rogue playtest): a round stopped by a Pirate's worn plate: the metal impact recording (P.sample loud, P.sampleRate
    // pitch) under the armourHit recipe; plateBreak: the round that uses the plate up. Picks in CONFIG.audio.foley
    armourHit: function (v) {
      v = v == null ? 1 : v; if (hushHits) return;
      if (!ctx || muted || v <= 0.02) return;
      var F = CONFIG.audio.foley.armourHit, P = F.variants[F.pick], SH = CONFIG.audio.sampleHits, sm = SH && SH.on && SH.mats.metal;
      if (sm && P.sample) { var o = {}, k; for (k in sm) o[k] = sm[k]; o.vol = sm.vol * v * P.sample; o.rate = sm.rate * P.sampleRate; o.len = sm.len / P.sampleRate; SoundKit.playSample(ctx, cur || master, ctx.currentTime + 0.003, sm.s, o); }
      fol('armourHit', v);
    },
    // 2026-11-21 (Laurent): a round on a Pirate's helmet: the armour hit with its own variant (CONFIG.audio.foley.armourHit.picks.helmet), a ringing clank
    // 2026-11-21 (Laurent): a round into a Pirate's bare head: the Pirate hit recording at head pitch, under a random take of
    // CONFIG.audio.foley.fleshHead (not the last one again), a small pitch change. take: force a take, for the sound board. Returns the take
    fleshHead: function (v, take) {
      v = v == null ? 1 : v; if (hushHits) return;
      if (!ctx || muted || v <= 0.02) return;
      var F = CONFIG.audio.foley.fleshHead, takes = F.takes || [F.pick];
      if (!take) { var pool = takes.filter(function (k) { return k !== lastFleshTake; }); take = (pool.length ? pool : takes)[Math.floor(Math.random() * (pool.length || takes.length))]; }
      lastFleshTake = take;
      var k = 1 + (Math.random() * 2 - 1) * (F.pitch || 0), base = F.variants[take] || F.variants[F.pick], p = {}, q, t = ctx.currentTime + 0.003;
      for (q in base) p[q] = base[q]; p.tone = (p.tone || 1) * k;
      var SH = CONFIG.audio.sampleHits, sm = SH && SH.on && SH.mats.pirate;
      if (sm && F.recording) { var o = {}; for (q in sm) o[q] = sm[q]; o.vol = sm.vol * v * F.recording * SH.head.vol; o.rate = sm.rate * SH.head.rate * k; SoundKit.playSample(ctx, cur || master, t, sm.s, o); }
      if (typeof Foley !== 'undefined') Foley.fleshHead(ctx, cur || master, t, v, p);
      return take;
    },
    // 2026-11-21: each hit a random take of CONFIG.audio.foley.helmet.takes (not the last one again), a small pitch change; self: your own
    // helmet hit, heard from inside it (CONFIG.audio.foley.helmet.self). take: force a take ('A', 'B', 'C'), for the sound board
    helmetHit: function (v, self, take) {
      v = v == null ? 1 : v; if (hushHits && !self) return;
      if (!ctx || muted || v <= 0.02) return;
      var c = helmetTake(take, self), sm = CONFIG.audio.sampleHits && CONFIG.audio.sampleHits.on && CONFIG.audio.sampleHits.mats.metal, t = ctx.currentTime + 0.003;
      if (sm && c.p.sample) SoundKit.playSample(ctx, cur || master, t, sm.s, helmetSample(sm, c, v));
      if (typeof Foley !== 'undefined') Foley.armourHit(ctx, cur || master, t, v * c.vol, c.p);
      return c.take;
    },
    plateBreak: function (v) { if (hushHits) return; fol('plateBreak', v == null ? 1 : v); },
    // 2026-11-18 (Laurent): the thrown Shiv striking metal or a Pirate's plate: his knife-throw recording (CONFIG.audio.sampleShiv);
    // the metal impact Foley while it decodes
    shivMetal: function (v) {
      v = v == null ? 1 : v; var S = CONFIG.audio.sampleShiv, P = S && S.variants[S.pick];
      if (P && S.on && ctx && !muted && v > 0.02) { var o = {}, k; for (k in P) o[k] = P[k]; o.vol = P.vol * v; if (SoundKit.playSample(ctx, cur || master, ctx.currentTime + 0.003, P.s, o)) return; }
      fol('impact', v, 'metal');
    },
    // 2026-11-18 (Laurent): the thrown Shiv striking a crate: the stab of his stab-and-pull recording (CONFIG.audio.sampleShiv.crate)
    shivCrate: function (v) {
      v = v == null ? 1 : v; var S = CONFIG.audio.sampleShiv, C = S && S.crate, P = C && C.variants[C.pick];
      if (P && S.on && ctx && !muted && v > 0.02) { var o = {}, k; for (k in P) o[k] = P[k]; o.vol = P.vol * v; if (SoundKit.playSample(ctx, cur || master, ctx.currentTime + 0.003, P.s, o)) return; }
      fol('impact', v, 'crate');
    },
    // 2026-11-18 (Laurent): pulling a stuck Shiv out (CONFIG.audio.sampleShiv.pull); the pickup sound while it decodes
    shivPull: function (v) {
      v = v == null ? 1 : v; var S = CONFIG.audio.sampleShiv, C = S && S.pull, P = C && C.variants[C.pick];
      if (P && S.on && ctx && !muted && v > 0.02) { var o = {}, k; for (k in P) o[k] = P[k]; o.vol = P.vol * v; if (SoundKit.playSample(ctx, cur || master, ctx.currentTime + 0.003, P.s, o)) return; }
      fol('pickup', v);
    },
    // 2026-11-20 (Laurent): a Pirate's voiceline when it spots you (CONFIG.pirates.voice; rules/pirate-voice.js). file: the recording
    // (GUN_SAMPLE_DATA key); S: its style (vol, rate, hp, lp, drive); rate: the Pirate's own pitch. Place with from(p, S.range).
    // Silent while the recording decodes (no synth stand-in for a voice).
    // clip (2026-11-23, R1355): { from, len } s of the file (a mutter phrase), else the whole file
    pirateVoice: function (file, S, rate, clip) {
      if (!ctx || muted || !S || !SoundKit.sampleReady(file)) { if (ctx && !muted && SoundKit.loadSample) SoundKit.loadSample(ctx, file); return false; }
      var r0 = (S.rate || 1) * (rate || 1), len = clip ? clip.len : SoundKit.sampleReady(file).b.duration;
      return !!SoundKit.playSample(ctx, cur || master, ctx.currentTime + 0.003, file,
        { vol: S.vol, rate: r0, from: clip ? clip.from : 0, len: len / r0, fadeIn: clip ? 0.03 : 0, fade: clip ? 0.12 : 0.04, hp: S.hp, lp: S.lp, drive: S.drive || 0 });
    },
    // 2026-11-24 (Laurent): a Pirate's walkie-talkie (CONFIG.pirates.radio; the noise part is Foley.radio). kind: 'blip' | 'key' | 'call'.
    // A call lays a phrase of the mutter recording, squeezed into the radio's band and driven, over the held squelch (just the
    // squelch while the recording decodes). K: CONFIG.pirates.radio.callout. Place with from(p, range).
    radio: function (kind, K) {
      if (!ctx || muted) return;
      var F = CONFIG.audio.foley.radio, P = F.variants[F.pick], len = 0, out = cur || master, t = ctx.currentTime + 0.003;
      // 2026-11-24 (Laurent): his walkie recording (CONFIG.pirates.radio.blips.file) is every squelch: the Rogue blip, the key-up, and
      // a call opens and shuts with it around the garbled talk. The synth (Foley.radio) plays only while the recording decodes.
      var B = CONFIG.pirates.radio.blips, rec = B.file && SoundKit.sampleReady(B.file);
      if (B.file && !rec && SoundKit.loadSample) SoundKit.loadSample(ctx, B.file);
      function blip(at) { SoundKit.playSample(ctx, out, at, B.file, { vol: B.vol, rate: 0.97 + Math.random() * 0.06, from: 0, len: B.len, fade: 0.03, hp: B.hp || undefined, lp: B.lp || undefined }); }
      if (rec && kind !== 'call') { blip(t); return; }
      var talkAt = rec ? t + (K.recGap || 0.2) : t + 0.06;
      if (kind === 'call') {
        len = K.voiceLen[0] + Math.random() * (K.voiceLen[1] - K.voiceLen[0]);
        var files = (K.voiceFiles || []).filter(function (f) { return SoundKit.sampleReady(f); });
        if (!files.length) { (K.voiceFiles || []).forEach(function (f) { if (SoundKit.loadSample) SoundKit.loadSample(ctx, f); }); len = 0; }
        else {
          var f = files[Math.floor(Math.random() * files.length)], NM = CONFIG.pirates.nearby && CONFIG.pirates.nearby.mutter;
          var cl = typeof PirateNearby !== 'undefined' ? PirateNearby.clip(NM && NM.clips && NM.clips[f], len, Math.random) : null;
          if (cl) len = cl.len;
          SoundKit.playSample(ctx, out, talkAt, f,
            { vol: P.vol * P.voiceVol, rate: 0.95 + Math.random() * 0.15, from: cl ? cl.from : 0, len: len, fadeIn: 0.02, fade: 0.06, hp: P.band[0], lp: P.band[1], drive: P.drive });
        }
        if (rec) { blip(t); if (len > 0 && K.endBlip !== false) blip(talkAt + len + 0.05); return; }
      }
      fol('radio', 1, { kind: kind, len: len });
    },
    // Moth M4 (R538, R540): one wing beat; beat = its beats a second (times the upstroke). Place with from(at, range)
    mothFlap: function (v, beat) { if (!crawlRec('mothWing', v == null ? 1 : v)) fol('mothFlap', v == null ? 1 : v, beat); }, // 2026-11-26: his recording first
    centDig: function (phase, dur, v) { fol('centDig', v == null ? 1 : v, { family: phase, dur: dur }); }, // R525: 'burrow' | 'emerge'
    old_whoosh: function (kind) { var w = WHOOSH[kind] || WHOOSH.bare; sweep(w[0], w[1], w[2], w[3], w[4], w[5]); },
    setMuffle: setMuffle, muffled: function () { return muffled; }, // 2026-11-21: EVA Helmet
    setUnderwater: setUnderwater, underwater: function () { return underwater; }, // 2026-11-27 (R1696): eyes under the water
    setHum: function (v) { if (humG) humG.gain.setTargetAtTime(v, ctx.currentTime, 0.05); }, // 2026-11-26: AMBIENT HUM (Settings.on('ambient'))
    setMuted: function (m) { muted = m; if (bedBus) bedBus.gain.value = m ? 0 : CONFIG.audio.master; },
    // 2026-11-22: the Jukebox (jukebox.js) plays through the bed's bus (the master volume and mute cover it); local(): where a point is from the player
    musicOut: function () { ensure(); return ctx ? { ctx: ctx, dest: bedBus, local: local } : null; },
    // Ambient bed [R276, R282: Dread]: started each run, follows the floor's power (Fusebox) [R276]
    startBed: function (powerOn) {
      if (!ctx || typeof Ambience === 'undefined') return;
      if (bed) bed.stop();
      var A = CONFIG.audio.ambience, mp = typeof MapPick !== 'undefined' && MapPick.current ? MapPick.current() : null; // 2026-11-23: each map its own bed (perMap)
      bed = Ambience.create(ctx, duckG, A.variants[(A.perMap && A.perMap[mp]) || A.pick] || A.variants[A.pick], A, { powerOn: powerOn });
      bed.start();
      var S = CONFIG.audio.skitter; SoundKit.warmTaps(ctx, S.variants[S.pick]); // R296: leg-tap samples
      var NM = CONFIG.pirates.nearby && CONFIG.pirates.nearby.mutter; if (NM && SoundKit.loadSample) NM.files.forEach(function (f) { SoundKit.loadSample(ctx, f); });
      var RB = CONFIG.pirates.radio && CONFIG.pirates.radio.blips; if (RB && RB.file && SoundKit.loadSample) SoundKit.loadSample(ctx, RB.file); // 2026-11-24: the walkie blip ready before the first one // 2026-11-23: mutters ready before the first one
      var R = CONFIG.audio.realGun; Object.keys(R.weapons).forEach(function (id) { SoundKit.blastBuffer(ctx, blastOf(id), 0, R.variants[R.pick].loop); }); // R302: make the blasts now, not on the first shot
      var L = CONFIG.audio.lowHealth;
      if (low) low.stop();
      low = Ambience.lowHealth(ctx, master, L.variants[L.pick], L);
    },
    // 2026-11-22 walkable HUB W4: the HUB's calm bed (CONFIG.audio.hubBed), no heartbeat, no Dread
    startHubBed: function () {
      if (!ctx || typeof Ambience === 'undefined') return;
      if (bed) bed.stop(); if (low) { low.stop(); low = null; }
      var A = CONFIG.audio.ambience, Hb = CONFIG.audio.hubBed || { pick: 'H1', level: 0.4 };
      bed = Ambience.create(ctx, duckG, A.variants[Hb.pick] || A.variants.H1, Object.assign({}, A, { level: Hb.level }), { powerOn: true });
      bed.start();
    },
    // Stops the bed, the heartbeat and every lamp (death, menu)
    stopBed: function () {
      flamesOff();
      if (bed) bed.stop(); bed = null;
      if (low) low.stop(); low = null;
      Object.keys(lampNodes).forEach(function (id) { lampNodes[id].node.stop(); }); lampNodes = {};
    },
    // Each frame while playing: where the player is and faces (for direction)
    listen: function (x, z, yaw) { lis.x = x; lis.z = z; lis.yaw = yaw; lagCheck(); },
    // R288 / R293: muffled heartbeat below CONFIG.audio.lowHealth.below HP
    health: function (hp) { if (low && !muted) low.set(hp); else if (low) low.set(99); },
    // R287 / R292: the nearest lit lamps hum where they hang (low hum), silent with the power off.
    // list: Look.lamps() with x, y, z, on, level; power: the floor's power
    lamps: function (list, power) {
      if (!ctx || typeof Ambience === 'undefined') return;
      var C = CONFIG.audio.lamp, range = C.range, near = [];
      if (power && !muted) list.forEach(function (l) {
        if (!l.on || l.x == null) return;
        var dx = l.x - lis.x, dz = l.z - lis.z, d = Math.sqrt(dx * dx + dz * dz);
        if (d < range) near.push({ l: l, d: d });
      });
      near.sort(function (a, b) { return a.d - b.d; }); near = near.slice(0, C.maxLamps || 4);
      var keep = {};
      near.forEach(function (n) {
        var id = n.l.id, e = lampNodes[id];
        if (!e) {
          var g = ctx.createGain(), pn = ctx.createPanner();
          pn.panningModel = 'HRTF'; pn.distanceModel = 'linear'; pn.rolloffFactor = 0;
          var lpf = ctx.createBiquadFilter(); lpf.type = 'lowpass'; lpf.frequency.value = 20000;
          g.gain.value = 0.0001; g.connect(pn); pn.connect(lpf); lpf.connect(master);
          e = lampNodes[id] = { g: g, pn: pn, lp: lpf, node: Ambience.lamp(ctx, g, C.variants[C.pick], {}) };
        }
        var l = local(n.l.x, n.l.z), d = Math.sqrt(l.x * l.x + l.z * l.z);
        if (d > 0.4) setPos(e.pn, l.x / d, l.z / d);
        var shut = blocked({ x: n.l.x, z: n.l.z, spaces: [n.l.space] }), M = CONFIG.audio.mix; // R280: muffled through a closed door
        e.lp.frequency.setTargetAtTime(shut ? M.doorMuffleHz : 20000, ctx.currentTime, 0.05);
        // loudness: the game's fall-off curve times the lamp's light level (a crackling lamp's hum stutters with it)
        e.g.gain.setTargetAtTime(Math.max(0.0001, SoundKit.falloff(n.d, range) * (n.l.level != null ? n.l.level : 1) * (shut ? SoundKit.dbToGain(M.doorMuffleDb) : 1)), ctx.currentTime, 0.03);
        keep[id] = true;
      });
      // 2026-11-18: a lamp that drops out fades (CONFIG.audio.lamp.fadeOut), then stops; it was cut in 50 ms
      Object.keys(lampNodes).forEach(function (id) {
        if (keep[id]) return;
        var e = lampNodes[id], fo = C.fadeOut || 0.05; delete lampNodes[id];
        e.g.gain.cancelScheduledValues(ctx.currentTime); e.g.gain.setTargetAtTime(0.0001, ctx.currentTime, fo / 3);
        setTimeout(function () { e.node.stop(); setTimeout(function () { try { e.lp.disconnect(); } catch (x) {} }, 400); }, fo * 1000 + 50);
      });
    },
    // 2026-11-26 (Laurent): every frame, the fire patches (Weapons.fireZones(): x, z, r, life); [] when paused or off the map.
    // The nearest groups of patches each play the fire loop where they burn (CONFIG.audio.sampleFire)
    fires: function (list) {
      var P = CONFIG.audio.sampleFire;
      if (!ctx || !P || typeof SoundKit === 'undefined') return;
      var now = ctx.currentTime, groups = [], L = null;
      if (P.on && !muted && list && list.length) {
        L = SoundKit.loopBuffer(ctx, P.s, P.from, P.to, P.xfade);
        if (!L && SoundKit.loadSample) SoundKit.loadSample(ctx, P.s); // still decoding: silent this frame
      }
      if (L) {
        var near = [];
        list.forEach(function (f) {
          var dx = f.x - lis.x, dz = f.z - lis.z, d = Math.max(0, Math.sqrt(dx * dx + dz * dz) - (f.r || 0));
          if (d < P.range) near.push({ f: f, d: d });
        });
        near.sort(function (a, b) { return a.d - b.d; });
        near.forEach(function (n) {
          for (var i = 0; i < groups.length; i++) {
            var c = groups[i], dx = n.f.x - c.x, dz = n.f.z - c.z;
            if (dx * dx + dz * dz < P.cluster * P.cluster) { c.n++; c.life = Math.max(c.life, n.f.life != null ? n.f.life : 1); return; }
          }
          if (groups.length < P.maxVoices) groups.push({ x: n.f.x, z: n.f.z, d: n.d, n: 1, life: n.f.life != null ? n.f.life : 1, spaces: n.f.spaces });
        });
      }
      // each group takes the nearest free voice already playing close to it, else a new one starts
      var free = fireVoices.slice(), M = CONFIG.audio.mix, next = [];
      groups.forEach(function (c) {
        var best = -1, bd = Math.pow(P.cluster * 1.5, 2);
        free.forEach(function (v, i) { if (!v) return; var dx = v.x - c.x, dz = v.z - c.z, dd = dx * dx + dz * dz; if (dd < bd) { bd = dd; best = i; } });
        var v = best >= 0 ? free[best] : null;
        if (v) free[best] = null;
        else {
          v = { src: ctx.createBufferSource(), hp: ctx.createBiquadFilter(), lpf: ctx.createBiquadFilter(), g: ctx.createGain(), pn: ctx.createPanner(), lp: ctx.createBiquadFilter() };
          v.src.buffer = L; v.src.loop = true; v.src.playbackRate.value = 1 + (Math.random() * 2 - 1) * (P.rateVar || 0);
          v.hp.type = 'highpass'; v.hp.frequency.value = P.hp; v.lpf.type = 'lowpass'; v.lpf.frequency.value = P.lp;
          v.pn.panningModel = 'HRTF'; v.pn.distanceModel = 'linear'; v.pn.rolloffFactor = 0;
          v.lp.type = 'lowpass'; v.lp.frequency.value = 20000; v.g.gain.value = 0.0001;
          v.src.connect(v.hp); v.hp.connect(v.lpf); v.lpf.connect(v.g); v.g.connect(v.pn); v.pn.connect(v.lp); v.lp.connect(master);
          v.src.start(now, Math.random() * L.duration); // a fresh place in the loop for each fire
        }
        v.x = c.x; v.z = c.z;
        var l = local(c.x, c.z), d = Math.sqrt(l.x * l.x + l.z * l.z);
        if (d > 0.4) setPos(v.pn, l.x / d, l.z / d); else setPos(v.pn, 0, -1);
        var shut = blocked({ x: c.x, z: c.z, spaces: c.spaces }); // R280: muffled through a closed door
        v.lp.frequency.setTargetAtTime(shut ? M.doorMuffleHz : 20000, now, 0.05);
        var size = Math.min(P.sizeMax, 1 + P.sizePer * (c.n - 1)), lifeK = Math.min(1, c.life / (P.lifeFade || 1));
        var target = P.vol * SoundKit.falloff(c.d, P.range) * size * lifeK * (shut ? SoundKit.dbToGain(M.doorMuffleDb) : 1);
        v.g.gain.setTargetAtTime(Math.max(0.0001, target), now, (v.started ? 0.05 : P.fadeIn / 3)); v.started = true;
        next.push(v);
      });
      free.forEach(function (v) { // no fire there any more: fade out, then stop
        if (!v) return;
        v.g.gain.cancelScheduledValues(now); v.g.gain.setTargetAtTime(0.0001, now, P.fadeOut / 3); fireVoiceStop(v, now + P.fadeOut + 0.1);
      });
      fireVoices = next;
    },
    // 2026-11-27 (R1710): the Gargantuan Larva's deep slow breath and low rumble, heard on its floor. Every frame:
    // st = { x, z, d (m to the nearest part of the body), rate (how fast the swell moves, per s: + in, - out) } or null (off, paused, another floor).
    // All noise (brown rumble, a band of noise for the breath through a grit saturator), no tones (R309); numbers CONFIG.gargantuan.sound
    // 2026-11-30 Moondocks blackouts (R2042): the power-down groan over the warning, and the power coming back. Station-wide, not placed.
    // All noise through the grit saturator, no tones (R309). Placeholders, by ear later; volumes CONFIG.blackouts.sound.
    powerDown: function () { blackoutSound(false); },
    powerUp: function () { blackoutSound(true); },
    gargantuan: function (st) {
      var S = CONFIG.gargantuan && CONFIG.gargantuan.sound;
      if (!ctx || !S || typeof SoundKit === 'undefined') return;
      var now = ctx.currentTime, on = !!st && !muted && st.d < S.range;
      if (!on) { if (gargV) { var v0 = gargV; gargV = null; v0.g.gain.setTargetAtTime(0.0001, now, 0.4); setTimeout(function () { try { v0.rs.stop(); v0.bs.stop(); v0.out.disconnect(); } catch (e) {} }, 2500); } return; }
      if (!gargV) {
        var v = gargV = { g: ctx.createGain(), pn: ctx.createPanner(), out: ctx.createGain() };
        v.pn.panningModel = 'HRTF'; v.pn.distanceModel = 'linear'; v.pn.rolloffFactor = 0;
        v.g.gain.value = 0.0001; v.g.connect(v.pn); v.pn.connect(v.out); v.out.connect(master);
        // rumble: looped brown noise, low-passed, a slow wobble on its level
        v.rs = ctx.createBufferSource(); v.rs.buffer = SoundKit.brownBuf(ctx); v.rs.loop = true;
        var rl = ctx.createBiquadFilter(); rl.type = 'lowpass'; rl.frequency.value = S.rumble.lp; rl.Q.value = 0.7;
        v.rg = ctx.createGain(); v.rg.gain.value = S.rumble.vol;
        var lfo = ctx.createBufferSource(); // the wobble: very slow brown noise as a control signal (no oscillator, so no tone)
        lfo.buffer = SoundKit.brownBuf(ctx); lfo.loop = true; lfo.playbackRate.value = S.rumble.wobbleHz;
        var lg = ctx.createGain(); lg.gain.value = S.rumble.vol * S.rumble.wobble; lfo.connect(lg); lg.connect(v.rg.gain);
        v.rs.connect(rl); rl.connect(v.rg); v.rg.connect(v.g);
        // breath: white noise in a low band, pushed through the grit saturator, its level set every frame from the swell
        v.bs = ctx.createBufferSource(); v.bs.buffer = SoundKit.noiseBuf(ctx); v.bs.loop = true;
        var bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = S.breath.bp; bp.Q.value = S.breath.q;
        var lp2 = ctx.createBiquadFilter(); lp2.type = 'lowpass'; lp2.frequency.value = S.breath.bp * 2.2;
        v.bg = ctx.createGain(); v.bg.gain.value = 0.0001; v.bf = bp;
        v.bs.connect(bp); bp.connect(SoundKit.shaper(ctx, S.breath.grit)).connect(lp2); lp2.connect(v.bg); v.bg.connect(v.g);
        v.rs.start(now, Math.random() * 2); v.bs.start(now, Math.random() * 2); lfo.start(now, Math.random() * 2); v.lfo = lfo;
      }
      var V = gargV, l = local(st.x, st.z), dl = Math.sqrt(l.x * l.x + l.z * l.z);
      if (dl > 0.4) setPos(V.pn, l.x / dl, l.z / dl); else setPos(V.pn, 0, -1);
      V.g.gain.setTargetAtTime(Math.max(0.0001, S.vol * SoundKit.falloff(st.d, S.range)), now, 0.2);
      // the breath sounds while the swell moves: louder drawing in (rising), softer and lower letting out (falling)
      var rate = st.rate || 0, inhale = rate > 0, mv = Math.min(1, Math.abs(rate) * 2.2); // rate: swell per s (about +-0.45 at the steepest)
      V.bg.gain.setTargetAtTime(Math.max(0.0001, S.breath.vol * mv * (inhale ? 1 : 0.7)), now, 0.15);
      V.bf.frequency.setTargetAtTime(S.breath.bp * (inhale ? 1.15 : 0.8), now, 0.3);
    },
    // 2026-11-27 (R1787): the rain's hiss on Depot's Larva deck. level 0..1 every frame (0: off; fades over CONFIG.rain.sound.fade s)
    rain: function (level) {
      var S = CONFIG.rain && CONFIG.rain.sound;
      if (!ctx || !S || typeof SoundKit === 'undefined') return;
      var now = ctx.currentTime, want = muted ? 0 : Math.max(0, Math.min(1, level || 0));
      if (!rainV && want <= 0) return;
      if (!rainV) {
        var v = rainV = { g: ctx.createGain() }; v.g.gain.value = 0.0001; v.g.connect(master);
        var sat = SoundKit.shaper(ctx, S.grit); sat.connect(v.g);
        v.a = ctx.createBufferSource(); v.a.buffer = SoundKit.noiseBuf(ctx); v.a.loop = true;
        var hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = S.hiss.hp;
        var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = S.hiss.lp;
        v.a.connect(hp); hp.connect(lp); lp.connect(sat);
        v.b = ctx.createBufferSource(); v.b.buffer = SoundKit.noiseBuf(ctx); v.b.loop = true;
        var bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = S.patter.bp; bp.Q.value = S.patter.q;
        var pg = ctx.createGain(); pg.gain.value = S.patter.vol;
        v.f = ctx.createBufferSource(); v.f.buffer = SoundKit.noiseBuf(ctx); v.f.loop = true; v.f.playbackRate.value = S.patter.flutterRate / 100; // flutter: slowed noise moving the patter's level
        var fg = ctx.createGain(); fg.gain.value = S.patter.vol * S.patter.flutter; v.f.connect(fg); fg.connect(pg.gain);
        v.b.connect(bp); bp.connect(pg); pg.connect(sat);
        v.a.start(now, Math.random() * 2); v.b.start(now, Math.random() * 2); v.f.start(now, Math.random() * 2);
      }
      rainV.g.gain.setTargetAtTime(Math.max(0.0001, S.vol * want), now, S.fade / 3);
      if (want <= 0) { var v0 = rainV; rainV = null; setTimeout(function () { try { v0.a.stop(); v0.b.stop(); v0.f.stop(); v0.g.disconnect(); } catch (e) {} }, S.fade * 1000 + 600); }
    },
    fireState: function () { return fireVoices.map(function (v) { return { x: +v.x.toFixed(2), z: +v.z.toFixed(2), gain: +v.g.gain.value.toFixed(3) }; }); },
    soundState: function () { return { lamps: Object.keys(lampNodes), low: !!low, listener: lis }; },
    bedMood: function (m, fade) { if (bed && bed.setMood) bed.setMood(m, fade); },
    bedPower: function (on) { if (bed) bed.setPower(on); },
    bedState: function () { var A = CONFIG.audio.ambience, mp = typeof MapPick !== 'undefined' && MapPick.current ? MapPick.current() : null; return bed ? { playing: true, power: bed.powerAt(ctx.currentTime), pick: (A.perMap && A.perMap[mp]) || A.pick, map: mp, ctx: ctx.state, hum: humG ? +humG.gain.value.toFixed(3) : null } : { playing: false }; }, // hum: AMBIENT HUM (2026-11-26)
    old_doorUnlock: function (v) { tone(90, 0.14, 'square', 0.25 * v, 50); noise(0.08, 0.3 * v, 'lowpass', 400); },
    old_doorSlide: function (v) { noise(0.6, 0.35 * v, 'bandpass', 700, 0.08); tone(160, 0.5, 'sawtooth', 0.04 * v, 120); },
    old_doorClose: function (v) { noise(0.12, 0.4 * v, 'lowpass', 300); tone(60, 0.18, 'square', 0.25 * v, 40); },
    old_step: function (v) { noise(0.05, 0.12 * v, 'highpass', 1800); },
    land: function (v) { noise(0.1, 0.25 * v, 'lowpass', 500); },
    beep: function () { tone(880, 0.08, 'square', 0.12); },
    old_extract: function () { tone(220, 0.9, 'sine', 0.3, 880); },
    old_deny: function () { tone(140, 0.15, 'square', 0.15); },
    // Milestone 2
    pistol: function () { noise(0.16, 0.9, 'lowpass', 2600, 0.002); tone(150, 0.12, 'square', 0.35, 60); noise(0.5, 0.12, 'bandpass', 900, 0.05); },
    old_dryFire: function () { tone(1800, 0.03, 'square', 0.12); },
    old_reloadStart: function () { noise(0.07, 0.3, 'highpass', 2500); tone(500, 0.05, 'square', 0.1); },
    old_reloadEnd: function () { noise(0.06, 0.35, 'highpass', 1800); tone(320, 0.07, 'square', 0.18); },
    old_swing: function () { noise(0.18, 0.25, 'bandpass', 1200, 0.04); },
    thunk: function () { if (waits('thunk')) return; noise(0.08, 0.4, 'lowpass', 400); }, // thrown item lands (not metal), unchanged; 2026-11-25: also the floor drop from the inventory (held during a drop, see hush)
    old_thunk: function () { noise(0.08, 0.4, 'lowpass', 400); },
    old_clangThrown: function () { noise(0.06, 0.35, 'bandpass', 2400); tone(1250, 0.22, 'triangle', 0.12, 1180); tone(1870, 0.16, 'triangle', 0.06, 1800); }, // thrown metal lands (placeholder)
    old_shatter: function () { noise(0.25, 0.4, 'highpass', 3500, 0.002); tone(2600, 0.05, 'square', 0.05, 3400); }, // a fragile item breaks (placeholder)
    burn: function () { noise(0.12, 0.18, 'bandpass', 900, 0.01); }, // the player stands in fire (placeholder)
    // 2026-11-23 Fuel Can spills (R1361) [CLAUDE placeholders, gritty, no clean tones]: the hit can glugs its gas out onto the deck;
    // the puddle catching is a low whump and a roar. Place both with from(at, range)
    fuelSpill: function (v) { v = v == null ? 1 : v; noise(0.12, 0.45 * v, 'bandpass', 2200, 0.002); sweep(0.45, 0.35 * v, 260, 700, 4, 0.05); noise(0.9, 0.22 * v, 'lowpass', 520, 0.15); noise(0.7, 0.08 * v, 'highpass', 3800, 0.2); },
    // 2026-11-25 (Laurent, R1488): a thrown Feral Tomato splats [CLAUDE placeholder, no clean tones]: a soft low thud, a wet slap
    // falling in pitch, a short squelch tail. Place it with from(at, range)
    splat: function (v) { v = v == null ? 1 : v; var R = CONFIG.audio.sampleSplat; if (R && R.on && recPlay('imp_splat', v * R.vol, R)) return; noise(0.07, 0.55 * v, 'lowpass', 320, 0.002); sweep(0.2, 0.45 * v, 2000, 420, 2.5, 0.004); noise(0.28, 0.16 * v, 'bandpass', 850, 0.03); noise(0.12, 0.1 * v, 'highpass', 3000, 0.01); },
    fuelIgnite: function (v) { v = v == null ? 1 : v; noise(0.5, 0.7 * v, 'lowpass', 180, 0.02); sweep(0.6, 0.5 * v, 150, 900, 1.2, 0.05); noise(1.6, 0.35 * v, 'bandpass', 700, 0.25); },
    // R83: a melee blade or head meeting an obstacle (placeholder). 'crate': a dull thud; 'wall', 'door', 'metal': a clang
    // (a short noise hit plus a few inharmonic ringing partials; a door rings a little lower)
    old_clang: function (mat) {
      if (mat === 'crate') { noise(0.12, 0.55, 'lowpass', 450, 0.003); tone(95, 0.12, 'triangle', 0.3, 60); return; }
      var k = mat === 'door' ? 0.8 : 1;
      noise(0.05, 0.5, 'highpass', 2200, 0.002);
      tone(520 * k, 0.35, 'triangle', 0.16); tone(1370 * k, 0.25, 'sine', 0.1); tone(2210 * k, 0.16, 'sine', 0.06);
      tone(140 * k, 0.1, 'square', 0.12, 90);
    },
    old_hitBody: function () { noise(0.1, 0.45, 'lowpass', 900); tone(220, 0.06, 'triangle', 0.15, 120); },
    old_hitHead: function () { noise(0.14, 0.55, 'lowpass', 1400); tone(900, 0.08, 'square', 0.12, 400); },
    old_podDie: function (v) { tone(380, 0.5, 'sawtooth', 0.18 * v, 70); noise(0.4, 0.3 * v, 'lowpass', 600, 0.02); },
    old_bite: function (v) { noise(0.12, 0.5 * v, 'lowpass', 700); tone(110, 0.1, 'square', 0.2 * v, 60); },
    hurt: function () { tone(120, 0.18, 'sawtooth', 0.22, 70); },
    old_pickup: function () { tone(660, 0.07, 'square', 0.12); later(function () { tone(990, 0.09, 'square', 0.12); }, 70); },
    // Milestone 3
    // R289: Rattle loop 2, from where the Astropod is (at: {x, z}); ducks the bed a little [R279]
    click: function (v, at) {
      if (!ctx || muted || v <= 0.02) return;
      var C = CONFIG.audio.click;
      SoundKit.click(ctx, dirOut(at), ctx.currentTime + 0.005, v, C.variants[C.pick]);
      if (duckG) SoundKit.duck(ctx, duckG, CONFIG.audio.mix);
    },
    // R297 / R298: an Astropod attack hiss, with each bite but at most once per CONFIG.audio.hiss.minGap s per Astropod
    hiss: function (v, pod) {
      if (!ctx || muted || v <= 0.02) return;
      var C = CONFIG.audio.hiss, now = ctx.currentTime;
      if (pod) { if (pod.hissAt != null && now - pod.hissAt < C.minGap) return; pod.hissAt = now; }
      SoundKit.hiss(ctx, dirOut(pod), now + 0.005, v, C.variants[C.pick], pod && pod.size);
    },
    // R295: Heavy step, one tap per leg (10) spread over the step, pitched by the Astropod's size [R290], from its direction
    skitter: function (v, pod) {
      if (!ctx || muted || v <= 0.02) return;
      var C = CONFIG.audio.skitter, R = CONFIG.audio.sampleCrawl, sz = (pod && pod.size) || 1;
      if (R && R.on) { // 2026-11-26 (Laurent): his bug crawl recordings, small for a Tiny Astropod, big for the rest, from its direction
        var o = cur; cur = dirOut(pod);
        try { if (crawlRec(sz < R.smallBelow ? 'bugSmall' : 'bugBig', v, Math.pow(sz, -R.rateBySize))) return; } finally { cur = o; }
      }
      SoundKit.skitter(ctx, dirOut(pod), ctx.currentTime + 0.005, v, C.variants[C.pick], pod && pod.size, pod && pod.stepEvery);
    },
    old_burrow: function (v) { noise(0.9, 0.3 * v, 'lowpass', 500, 0.2); },
    old_emerge: function (v) { noise(0.9, 0.3 * v, 'bandpass', 700, 0.3); },
    // R60: an Astropod landing after a ceiling drop (a heavy thud, then a short skittery scrape)
    old_podLand: function (v) {
      if (v <= 0.02) return;
      noise(0.2, 0.9 * v, 'lowpass', 320, 0.003); tone(75, 0.28, 'sine', 0.7 * v, 38); tone(52, 0.2, 'square', 0.18 * v, 30);
      [70, 120, 165, 215].forEach(function (ms, i) { later(function () { noise(0.05, (0.3 - i * 0.05) * v, 'highpass', 2600 + i * 200); }, ms); });
      later(function () { noise(0.22, 0.2 * v, 'bandpass', 1500, 0.03); }, 80);
    },
    old_playerDie: function () { tone(200, 1.4, 'sawtooth', 0.3, 40); },
    // Weapon test: one placeholder sound per weapon
    // Hammer smash on the floor: the old Bulkhead placeholder (the new Bulkhead shot has a pump in it)
    old_smash: function () { noise(0.35, 1.0, 'lowpass', 1200, 0.002); tone(80, 0.3, 'square', 0.45, 35); noise(0.9, 0.18, 'bandpass', 500, 0.08); },
    torchCut: function () { flameOn('torchCut', 'torchCut'); }, // 2026-11-16: call every frame of a lock cut (with Sfx.shot('torch')); place with from()
    shot: function (id) {
      // R291: Tarkov style for the guns that have a layered recipe; the others keep their placeholders
      // R302: real-life loop 2 for the ballistic guns (P-9, Whisper, Carbine, Bulkhead)
      var R = CONFIG.audio.realGun;
      if (id === 'welder' && welderOn()) return; // 2026-11-21: the Welder's recorded loop (the Torch's flame while it decodes)
      var SG1 = CONFIG.audio.sampleGun; // 2026-11-21: a gun with its own recording and no realGun row (the Blaster, the Pulse Cannon); its old sound while it decodes
      if (!R.weapons[id] && SG1 && SG1.on && SG1.weapons[id] && ctx && typeof SoundKit !== 'undefined' && (muted || SoundKit.sampleShot(ctx, cur || master, ctx.currentTime + 0.003, SG1.weapons[id], SG1.variants[SG1.pick], SG1, null))) { humOff(); return; }
      var Wd = CONFIG.weapons[id]; if (!R.weapons[id] && Wd && Wd.sound) id = Wd.sound; else if (!R.weapons[id] && CONFIG.weaponAnim && CONFIG.weaponAnim[id]) id = CONFIG.weaponAnim[id]; // 2026-11-21: sound: a weapon's own pick // 2026-11-13: a weapon that copies another sounds like it (the Pirate Cutting Torch)
      var G0 = CONFIG.audio.gun, gs = G0.inGameFor && G0.inGameFor[id]; // R333: these guns use a layered gunshot style instead
      if (gs && G0.weapons[id] && ctx && typeof SoundKit !== 'undefined') { if (!muted) SoundKit.gunshot(ctx, cur || master, ctx.currentTime + 0.003, G0.weapons[id], G0.variants[gs]); return; } // cur: placed with Sfx.from() (a Pirate's shot), else straight to the master
      if (R.weapons[id] && ctx && typeof SoundKit !== 'undefined') {
        var SG = CONFIG.audio.sampleGun; // 2026-11-16: the recorded gunshot, shaped per gun (synth blast until it has decoded)
        var played = !muted && SG && SG.on && SG.weapons[id] && SoundKit.sampleShot(ctx, cur || master, ctx.currentTime + 0.003, SG.weapons[id], SG.variants[SG.pick], SG, blastOf(id));
        if (!muted && !played) SoundKit.realShot(ctx, cur || master, ctx.currentTime + 0.003, blastOf(id), R.variants[R.pick]);
        var CK = CONFIG.audio.foley.crack, ck = CK && CK.guns[id]; if (ck) fol('crack', ck); // R371: the supersonic crack on top
        return;
      }
      // Sound pass 3: Plasma and Fuel guns (oldShot: the board's "Before" buttons skip to the placeholders)
      if (oldShot) { oldShot = false; }
      else if (id === 'torch' || id === 'furnace') { flameOn(id); return; }
      else if (id === 'arc' || id === 'pulse' || id === 'flare') { fol(id, 1); return; }
      else if (id === 'coil' || id === 'coilCharged') { humOff(); fol('coil', 1, id === 'coilCharged'); return; }
      var G = CONFIG.audio.gun;
      if (G.weapons[id] && ctx && typeof SoundKit !== 'undefined') { if (!muted) SoundKit.gunshot(ctx, cur || master, ctx.currentTime + 0.003, G.weapons[id], G.variants[G.pick]); return; }
      switch (id) {
        case 'p9': noise(0.16, 0.9, 'lowpass', 2600, 0.002); tone(150, 0.12, 'square', 0.35, 60); noise(0.5, 0.12, 'bandpass', 900, 0.05); break;
        case 'whisper': noise(0.06, 0.22, 'bandpass', 1300, 0.002); tone(300, 0.04, 'triangle', 0.06, 180); break; // 2026-11-11: quieter (was 0.4 / 0.12)
        case 'bulkhead': noise(0.35, 1.0, 'lowpass', 1200, 0.002); tone(80, 0.3, 'square', 0.45, 35); noise(0.9, 0.18, 'bandpass', 500, 0.08);
          later(function () { noise(0.06, 0.3, 'highpass', 1500); tone(260, 0.05, 'square', 0.12); }, 380); break; // pump
        case 'carbine': noise(0.1, 0.8, 'lowpass', 3200, 0.002); tone(190, 0.08, 'square', 0.3, 80); break;
        case 'torch': noise(0.12, 0.16, 'bandpass', 2200, 0.02); break;
        case 'furnace': noise(0.14, 0.32, 'lowpass', 700, 0.02); tone(55, 0.12, 'sawtooth', 0.08); break;
        case 'flare': tone(220, 0.12, 'sine', 0.3, 90); noise(0.5, 0.15, 'highpass', 2500, 0.05); break;
        case 'arc': tone(1400, 0.06, 'sawtooth', 0.22, 300); noise(0.12, 0.3, 'highpass', 3000, 0.002); break;
        case 'pulse': tone(900, 0.05, 'square', 0.16, 500); noise(0.05, 0.15, 'highpass', 2600); break;
        case 'coil': tone(700, 0.1, 'sine', 0.22, 250); noise(0.08, 0.2, 'bandpass', 1800, 0.002); break;
        case 'coilCharged': tone(120, 0.5, 'sawtooth', 0.45, 40); noise(0.4, 0.8, 'lowpass', 2400, 0.002); tone(1800, 0.3, 'sine', 0.2, 200); break;
        default: noise(0.16, 0.9, 'lowpass', 2600, 0.002);
      }
    },
    old_swap: function () { noise(0.05, 0.25, 'highpass', 2000); tone(400, 0.04, 'square', 0.08); },
    old_chargeStart: function () { tone(200, 1.0, 'sine', 0.12, 900); },
    // Milestone 4
    old_reveal: function () { tone(520, 0.05, 'triangle', 0.1); noise(0.04, 0.12, 'highpass', 2600); },
    old_rummage: function () { noise(0.25, 0.18, 'bandpass', 900, 0.03); },
    old_medStart: function () { noise(0.12, 0.2, 'highpass', 3000); tone(700, 0.06, 'sine', 0.08); },
    old_medDone: function () { tone(520, 0.12, 'sine', 0.16, 780); },
    // Hazards (brief v0.52, placeholders). Steps on a hazard replace the plain footstep; v 0..1 (crouched is softer)
    old_hazardStep: function (type, v) {
      if (type === 'water') { noise(0.16, 0.32 * v, 'bandpass', 1100, 0.01); noise(0.22, 0.14 * v, 'lowpass', 500, 0.03); tone(380, 0.08, 'sine', 0.05 * v, 220); }
      else if (type === 'glass') { noise(0.09, 0.35 * v, 'highpass', 4200, 0.002); tone(3100, 0.04, 'square', 0.04 * v, 4200); later(function () { noise(0.05, 0.2 * v, 'highpass', 5000, 0.002); }, 40); }
      else if (type === 'grating') { noise(0.05, 0.35 * v, 'bandpass', 1800, 0.002); tone(310, 0.18, 'triangle', 0.12 * v, 280); tone(870, 0.12, 'triangle', 0.06 * v); }
    },
    // R236: a jammed door grinding along its track for dur s (placeholder): a rough low scrape with metal squeals
    old_doorGrind: function (v, dur) {
      if (v <= 0.02) return;
      noise(dur, 0.45 * v, 'bandpass', 420, 0.05); tone(70, dur, 'sawtooth', 0.1 * v, 55);
      for (var i = 0; i < 4; i++) (function (k) { later(function () { tone(900 + Math.random() * 700, 0.14, 'sawtooth', 0.05 * v, 700 + Math.random() * 600); noise(0.08, 0.3 * v, 'lowpass', 900, 0.005); }, k * dur * 250 + Math.random() * 120); })(i);
    },
    old_sizzle: function () { noise(0.45, 0.28, 'highpass', 3800, 0.01); noise(0.3, 0.12, 'bandpass', 1500, 0.05); }, // water puts out fire (placeholder)
    drip: function (v) { if (v <= 0.02) return; var f = 1300 + Math.random() * 500; tone(f, 0.09, 'sine', 0.16 * v, f * 1.9); noise(0.03, 0.06 * v, 'bandpass', 3200, 0.002); }, // a water drop hitting a puddle (placeholder)
    old_rattle: function (v) { [0, 60, 130, 210].forEach(function (ms, i) { later(function () { noise(0.05, (0.3 - i * 0.05) * v, 'bandpass', 2600 + i * 300, 0.002); tone(1500 + i * 230, 0.06, 'triangle', 0.05 * v); }, ms); }); },
    old_alarm: function (v) { if (v <= 0.02) return; tone(880, 0.22, 'square', 0.12 * v, 660); later(function () { tone(880, 0.22, 'square', 0.12 * v, 660); }, 300); },
    old_zap: function (v) { if (v <= 0.02) return; noise(0.04 + Math.random() * 0.05, 0.25 * v, 'highpass', 3000 + Math.random() * 2000, 0.002); tone(120, 0.05, 'sawtooth', 0.06 * v); },
    // Fusebox (brief v0.57, R248: "a clunk sound when interacted with successfully"); placeholder synth
    old_clunk: function () { noise(0.09, 0.6, 'lowpass', 500, 0.002); tone(75, 0.22, 'square', 0.3, 45); later(function () { noise(0.05, 0.25, 'bandpass', 1400, 0.002); }, 70); },
    old_sensorBreak: function () { noise(0.15, 0.4, 'highpass', 2500, 0.002); tone(600, 0.2, 'square', 0.1, 90); }
  };
  // Every sound call ends by clearing the place set with from(), so the next sound is not placed by mistake
  Object.keys(api).forEach(function (k) {
    var f = api[k];
    if (/^(listen|lamps|health|rain|fires|gargantuan|lighterFlame|chargeStop|setMuted|setMuffle|setUnderwater|setHum|stopBed|ready)$/.test(k)) { // every frame or settings: no voice
      api[k] = function () { try { if (skipNext) return; return f.apply(api, arguments); } finally { cur = null; curAt = null; skipNext = false; } };
      return;
    }
    api[k] = function () { // skipNext: from() placed it out of earshot, or the audio is behind; a call inside another joins its voice (2026-11-30)
      var v = null, pc = collect;
      try {
        if (skipNext) return;
        if (ctx && !muted && collect === null) { v = voiceStart(); collect = []; }
        return f.apply(api, arguments);
      } finally {
        if (v) { var list = collect; collect = pc; voiceWatch(v, list); voiceCheck(v); }
        cur = null; curAt = null; skipNext = false; worldNext = false;
      }
    };
  });
  // R280: place the next sound in the world. at: {x, z, spaces?}; range: fall-off distance in m (omit when the
  // volume passed to the sound already includes distance). Use: Sfx.from(pos, 20).thunk()
  // The sound pass 1 placeholders these replaced, for the sound board: Sfx.old('alarm', 1)
  api.old_shot = function (id) { oldShot = true; api.shot(id); };
  api.old = function (name) { var f = api['old_' + name]; if (f) f.apply(api, [].slice.call(arguments, 1)); };
  api.ready = function () { ensure(); return !!ctx; }; // start the audio (needs a click first); tool pages call this
  // 2026-11-21 (the Silencer): the next sound at v of its volume (on top of a place set with from()). Use: Sfx.quiet(0.00001).shot('whisper')
  api.quiet = function (v) { if (!ctx || muted) return api; var g = ctx.createGain(); g.gain.value = v; g.connect(cur || master); cur = g; return api; };
  var skipNext = false;
  api.from = function (at, range, mo) {
    var L = CONFIG.audio.lagGuard, full = !!(L && L.on && L.maxWorld && worldVoices >= L.maxWorld); // the voice cap: no new world sound until one ends
    cur = ctx && !muted && !full ? worldOut(at, range, mo) : null; skipNext = !!(ctx && !muted && (full || !heard || lagging)); heard = true; worldNext = !skipNext; curAt = at && at.x != null ? at : null; return api; };
  api.lagging = function () { return lagging; }; // debug / tests
  api.voiceStats = function () { vStat.world = worldVoices; return vStat; }; // debug / tests (2026-11-30)
  // 2026-11-22 (Laurent: the Larva crunch "coming from the player's feet from his perspective"): the next sound comes from under
  // you, down and a little ahead, toward one foot (side -1 left, 1 right, 0 middle). p: { down, ahead, side } (CONFIG.larvae.game.underfoot).
  // A placed sound this close (under 0.4 m) was put in front of your face at ear height. Use: Sfx.underfoot(1, p).larvaCrunch(1)
  api.underfoot = function (side, p) {
    if (!ctx || muted) { cur = null; return api; }
    p = p || { down: 0.9, ahead: 0.35, side: 0.25 };
    var pn = ctx.createPanner(); pn.panningModel = 'HRTF'; pn.distanceModel = 'linear'; pn.rolloffFactor = 0;
    var x = (side || 0) * p.side, y = -p.down, z = -p.ahead, l = Math.sqrt(x * x + y * y + z * z) || 1; // listener frame: -z ahead, -y down
    if (pn.positionX) { pn.positionX.value = x / l; pn.positionY.value = y / l; pn.positionZ.value = z / l; } else pn.setPosition(x / l, y / l, z / l);
    pn.connect(master); cur = pn; return api;
  };
  // fn(x, z, spaces) -> true when a closed door is between the player and that point
  api.setOcclusion = function (fn) { blockedFn = fn; };
  // F5: fn(at, range) -> { x, z, k, muffled } for a sound on another floor, null on yours (game.js: FloorSound.place)
  api.setPlacer = function (fn) { placerFn = fn; };
  api.placedAt = function (at, range) { return placed(at, range); }; // debug / tests
  api.blockedAt = function (x, z) { return blocked({ x: x, z: z }); }; // debug / tests
  return api;
})();
