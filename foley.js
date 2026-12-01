// Foley (sound pass 2, 2026-11-13): hazards (not the drip), container open and rummage, inventory unzip,
// regular door opening, glass shattering. Synthesised with Web Audio like soundkit.js: every recipe works on a live
// or Offline context, schedules at time t (no setTimeout) and plays into `out`.
// Signature: Foley[cue](ctx, out, t, v, p, extra). v 0..1 (distance, crouch); p: a CONFIG.audio.foley[cue] variant;
// extra: the length in s for the door and the jammed grind.
var Foley = (function () {
  'use strict';
  var K = SoundKit, rnd = K.rnd, nz = K.nz, osc = K.osc;
  function r(a, b) { return a + Math.random() * (b - a); }

  // A sustained layer: rises over `attack`, holds, then fades over `release`
  function held(ctx, out, t, node, vol, attack, hold, release) {
    var g = ctx.createGain(); g.gain.value = 0; // silent before t (R309 click fix)
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(vol, 0.0002), t + Math.max(attack, 0.002));
    g.gain.setValueAtTime(Math.max(vol, 0.0002), t + attack + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + hold + release);
    node.connect(g); g.connect(out);
    return t + attack + hold + release;
  }
  function noiseSrc(ctx, t, end) { var s = ctx.createBufferSource(); s.buffer = K.noiseBuf(ctx); s.loop = true; s.start(t, Math.random() * 1.5); s.stop(end + 0.05); return s; }
  function filt(ctx, type, f, q) { var b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; if (q) b.Q.value = q; return b; }
  // A struck metal object (R309: no pure tones). A short noise burst excites a few narrow resonant filters at
  // inharmonic ratios (a free plate / bar), so it rings like rough metal instead of a clean beep. Each resonator's
  // Q comes from its ring time; the burst is scaled so the ring peaks near vol.
  function ring(ctx, out, t, f, vol, decay, ratios) {
    if (vol <= 0.0002) return;
    var te = 0.003;
    (ratios || [1, 2.76, 5.4, 8.93]).forEach(function (m, i) {
      var fi = Math.min(f * m * rnd(0.015), ctx.sampleRate * 0.45), d = decay / (1 + i * 0.5);
      var q = Math.max(4, Math.min(400, Math.PI * fi * d * 0.5)), bw = fi / q, comp = Math.min(30, 0.7 / Math.sqrt(2 * bw * te));
      var s = ctx.createBufferSource(), g = ctx.createGain(), b = filt(ctx, 'bandpass', fi, q), o = ctx.createGain();
      s.buffer = K.noiseBuf(ctx); s.start(t, Math.random() * 1.5); s.stop(t + te * 3 + 0.01);
      g.gain.value = 0; g.gain.setValueAtTime(1, t); g.gain.exponentialRampToValueAtTime(0.001, t + te * 3);
      o.gain.value = comp * vol / (1 + i * 0.9);
      s.connect(g); g.connect(b); b.connect(o); o.connect(out);
    });
  }
  // Tiny noise grains (crunch, zipper teeth, sparks); wide bands so they click instead of pinging (R309)
  function grain(ctx, out, t, f, vol, decay, q) { nz(ctx, out, t, { type: 'bandpass', f: f, q: Math.min(q || 2, 2.2), vol: vol, attack: 0.0004, decay: decay }); }

  // ---------------- Hazards ----------------
  // Water step: a wet slap, a body of water moving, and a few droplets (rising chirps)
  function stepWater(ctx, out, t, v, p) {
    var vol = v * p.vol * rnd(0.08);
    // 2026-11-13 (Laurent): variant C starts from a water drop (plip: narrow noise band rising fast, a watery click, a small
    // second plip) and mixes the Splash underneath at p.splash. R309: no sine, all filtered noise.
    if (p.plip) {
      var f0 = p.plipF * rnd(0.12);
      nz(ctx, out, t, { type: 'bandpass', f: f0, f2: f0 * 2.1, q: 9, vol: vol * 1.6, attack: 0.002, decay: 0.06 });
      nz(ctx, out, t, { type: 'bandpass', f: f0 * 1.9, f2: f0 * 3.2, q: 5, vol: vol * 0.5, attack: 0.001, decay: 0.03 });
      nz(ctx, out, t, { type: 'lowpass', f: 700, vol: vol * 0.5, attack: 0.002, decay: 0.07 });
      var f1 = f0 * r(1.15, 1.4);
      nz(ctx, out, t + r(0.07, 0.12), { type: 'bandpass', f: f1, f2: f1 * 1.9, q: 8, vol: vol * 0.7, attack: 0.002, decay: 0.04 });
      var q = {}; Object.keys(p).forEach(function (k) { q[k] = p[k]; }); q.plip = 0; q.vol = p.vol * p.splash;
      return stepWater(ctx, out, t + 0.012, v, q);
    }
    nz(ctx, out, t, { type: 'bandpass', f: p.slapF * rnd(0.1), f2: p.slapF * 0.45, q: 1.2, vol: vol, attack: p.attack, decay: p.dur * 0.6 });
    nz(ctx, out, t + 0.01, { type: 'lowpass', f: p.bodyF, vol: vol * p.body, attack: p.attack * 2, decay: p.dur });
    // 2026-11-13 refinement passes (Laurent: "loop 3 times"): 1 wash = water running back off the boot, 2 toe = a second,
    // softer slap as the toe lands, 3 tail = a few late drips falling back into the puddle. Each is off when its param is 0/absent.
    if (p.wash) sw(ctx, out, t + 0.02, p.slapF * 1.1, p.slapF * 0.35, vol * p.wash, p.dur * 1.8, 'bandpass', 0.9);
    if (p.toe) {
      nz(ctx, out, t + p.toeGap, { type: 'bandpass', f: p.slapF * 0.8 * rnd(0.1), f2: p.slapF * 0.35, q: 1.2, vol: vol * p.toe, attack: p.attack, decay: p.dur * 0.45 });
      nz(ctx, out, t + p.toeGap, { type: 'lowpass', f: p.bodyF * 0.8, vol: vol * p.toe * p.body, attack: p.attack * 2, decay: p.dur * 0.7 });
    }
    for (var k = 0; k < (p.tail || 0); k++) {
      var tf = r(700, 1500);
      nz(ctx, out, t + p.dur + r(0.04, 0.22), { type: 'bandpass', f: tf, f2: tf * r(1.4, 2), q: 5, vol: vol * p.drop * r(0.4, 0.9), attack: 0.002, decay: r(0.02, 0.045) });
    }
    for (var i = 0; i < p.drops; i++) {
      var at = t + r(0.02, p.dur * 0.9), f = r(500, 1100);
      nz(ctx, out, at, { type: 'bandpass', f: f, f2: f * r(1.6, 2.4), q: 4, vol: vol * p.drop * r(0.6, 1.4), attack: 0.002, decay: r(0.02, 0.05) }); // R309: wet plips, not sine chirps
    }
  }
  // Shallow water (2026-11-17, R574): one stride through knee-deep murky water. All filtered noise (R309), no tones:
  // the foot plunging in (a deep pocket of noise sliding up), the leg pushing the water ahead (a slow low swell), the leg
  // pulling out (a band sliding down: water running off it), a few droplets falling back, and murky gurgles (small rising
  // pockets low in the band). p.dull puts the whole stride behind a low-pass (thick, muddy water). Variants: CONFIG.audio.foley.stepWade.
  function stepWade(ctx, out, t, v, p) {
    var vol = v * p.vol * rnd(0.08), o = out;
    if (p.dull) { o = filt(ctx, 'lowpass', p.dull); o.connect(out); }
    if (p.plunge) { var pf = p.plungeF * rnd(0.12); nz(ctx, o, t, { type: 'bandpass', f: pf, f2: pf * 2.4, q: 2.5, vol: vol * p.plunge, attack: 0.004, decay: 0.09 }); }
    if (p.surge) held(ctx, o, t + 0.01, (function () { var b = filt(ctx, 'lowpass', p.surgeF * rnd(0.1), 0.9); noiseSrc(ctx, t, t + p.surgeDur + 0.1).connect(b); return b; })(), vol * p.surge, p.surgeDur * 0.4, 0.02, p.surgeDur * 0.6);
    if (p.pull) sw(ctx, o, t + p.pullGap * rnd(0.1), p.pullF[0] * rnd(0.1), p.pullF[1], vol * p.pull, p.pullDur, 'bandpass', 1.1);
    for (var i = 0; i < (p.drops || 0); i++) {
      var df = r(p.dropF[0], p.dropF[1]);
      nz(ctx, o, t + p.pullGap + r(0.05, p.pullDur + 0.15), { type: 'bandpass', f: df, f2: df * r(1.5, 2.1), q: 5, vol: vol * p.drop * r(0.4, 1), attack: 0.002, decay: r(0.02, 0.05) });
    }
    for (var j = 0; j < (p.gurgle || 0); j++) {
      var gf = r(p.gurgleF[0], p.gurgleF[1]);
      nz(ctx, o, t + r(0.04, p.surgeDur), { type: 'bandpass', f: gf, f2: gf * r(1.6, 2.4), q: 7, vol: vol * p.gurgleVol * r(0.5, 1), attack: 0.003, decay: r(0.03, 0.06) });
    }
  }
  // Glass step: many tiny high grains (crunch) over a short spread, a low crush, and a couple of tinkles
  function stepGlass(ctx, out, t, v, p) {
    var vol = v * p.vol * rnd(0.08);
    // 2026-11-13 (Laurent: like the chains): a series of glass clinks, shards nudged against one another. Each clink is a tiny
    // click plus a short inharmonic glassy ring; a few are lower and ring longer; a very faint grit under it keeps it physical.
    if (p.clinks) {
      var n = Math.round(p.clinks * rnd(0.3));
      for (var i = 0; i < n; i++) {
        var a2 = t + Math.pow(Math.random(), 1.2) * p.spread, f = r(p.f[0], p.f[1]), k = r(0.3, 1);
        grain(ctx, out, a2, f * 1.5, vol * k * 0.4, 0.004, 3);
        ring(ctx, out, a2, f, vol * k * p.ring, r(p.decay[0], p.decay[1]), [1, 1.47, 2.09, 3.3]);
        if (Math.random() < p.lowOdds) ring(ctx, out, a2, f * 0.6, vol * k * p.ring * 0.6, r(p.decay[1], p.decay[1] * 1.8), [1, 1.6, 2.4]);
      }
      if (p.grit) nz(ctx, out, t, { type: 'bandpass', f: 4500, q: 0.8, vol: vol * p.grit, attack: 0.01, decay: p.spread * 0.7 });
      return;
    }
    nz(ctx, out, t, { type: 'lowpass', f: p.crushF, vol: vol * p.crush, attack: 0.002, decay: p.spread * 0.8 });
    for (var i = 0; i < p.grains; i++) {
      var k = Math.pow(Math.random(), 1.6); // more grains at the start of the step
      grain(ctx, out, t + k * p.spread, r(2600, 7500), vol * r(0.3, 1), r(0.002, 0.007), 6);
    }
    for (var j = 0; j < p.tinkles; j++) {
      var f = r(3800, 6800);
      ring(ctx, out, t + r(0.01, p.spread), f, vol * p.tinkle, r(0.05, 0.12), [1, 1.53, 2.31]);
    }
    if (p.scrape) nz(ctx, out, t + 0.01, { type: 'highpass', f: 3500, vol: vol * p.scrape, attack: 0.02, decay: p.spread * 1.3 });
  }
  // Loose grating: a metal plate hit (thud + inharmonic ring) and smaller rebounds as it settles
  function stepGrating(ctx, out, t, v, p) {
    if (p.slosh) return stepWater(ctx, out, t, v, p); // 2026-11-13 (Laurent): the old Slosh water step is the loose-grating step
    var vol = v * p.vol * rnd(0.08), f = p.f * rnd(0.05);
    nz(ctx, out, t, { type: 'lowpass', f: 1400, vol: vol * 0.9, attack: 0.001, decay: 0.05 });
    thud(ctx, out, t, p.f * 0.5, vol * 0.5, 0.09);
    ring(ctx, out, t, f, vol * p.ring, p.decay);
    p.rebounds.forEach(function (ms, i) {
      var a = t + ms / 1000 * rnd(0.15), k = 0.55 / (i + 1);
      nz(ctx, out, a, { type: 'bandpass', f: 1800, q: 1.5, vol: vol * k, attack: 0.0008, decay: 0.03 });
      ring(ctx, out, a, f * rnd(0.04), vol * p.ring * k, p.decay * 0.5);
    });
  }
  // Hanging chains: links knocking together, each a short high clink, spread over the rattle.
  // 2026-11-13 (Laurent: more metallic): each link is a hard iron clink (click + inharmonic ring), some are heavier
  // low-mid clanks that ring longer, and a rough link-on-link drag scrapes under the rattle (p.clank, p.drag)
  function chains(ctx, out, t, v, p) {
    var vol = v * p.vol * rnd(0.08), n = Math.round(p.links * rnd(0.25));
    for (var i = 0; i < n; i++) {
      var a = t + Math.pow(Math.random(), 1.3) * p.spread, f = r(p.f[0], p.f[1]), k = r(0.35, 1);
      grain(ctx, out, a, f * 1.8, vol * k * 0.6, 0.006, 3);
      ring(ctx, out, a, f, vol * k * p.ring, r(0.04, 0.1), [1, 2.32, 4.1]);
      if (p.clank && Math.random() < p.clankOdds) { // a heavier link: lower and longer, more partials
        var cf = f * r(0.4, 0.55);
        ring(ctx, out, a, cf, vol * k * p.clank, r(0.12, 0.28), [1, 2.76, 5.4, 8.93]);
        clack(ctx, out, a, cf * 1.6, vol * k * p.clank * 0.5, 0);
      }
    }
    if (p.drag) { // links dragging over each other: a gritty band of noise that stutters
      var d = noiseSrc(ctx, t, t + p.spread + 0.1), db = filt(ctx, 'bandpass', p.dragF, 1.6), dg = ctx.createGain();
      dg.gain.setValueAtTime(0.4, t);
      for (var x = t; x < t + p.spread + 0.1; x += 1 / (p.dragHz * r(0.6, 1.4))) dg.gain.setValueAtTime(r(0.2, 1), x);
      d.connect(db); db.connect(dg); held(ctx, out, t, dg, vol * p.drag, 0.03, p.spread * 0.7, 0.12);
    }
    if (p.clunk) { nz(ctx, out, t, { type: 'lowpass', f: 600, vol: vol * p.clunk, attack: 0.002, decay: 0.08 }); thud(ctx, out, t, 140, vol * p.clunk * 0.5, 0.1); }
  }
  // Motion sensor alarm (one ping a second while it sounds): a two-tone klaxon or fast electronic beeps
  function alarm(ctx, out, t, v, p) {
    var vol = v * p.vol, lp = filt(ctx, 'lowpass', p.lpF, 0.7); lp.connect(out);
    p.tones.forEach(function (f, i) {
      var a = t + i * p.len, s = ctx.createOscillator(); s.type = p.wave; s.frequency.setValueAtTime(f, a);
      if (p.bend) s.frequency.linearRampToValueAtTime(f * p.bend, a + p.len * 0.9);
      s.start(a); s.stop(a + p.len + 0.05);
      held(ctx, lp, a, s, vol, 0.008, p.len * 0.75, p.len * 0.2);
    });
  }
  // Sensor shot out: an electric pop, a low thump, glass bits of its lens, sparks, and the circuit dying
  function sensorBreak(ctx, out, t, v, p) {
    var vol = v * p.vol;
    nz(ctx, out, t, { type: 'highpass', f: 1800, vol: vol, attack: 0.0006, decay: 0.04 });
    thud(ctx, out, t, 90, vol * 0.7, 0.12);
    for (var i = 0; i < p.bits; i++) { var f = r(3500, 7000); ring(ctx, out, t + r(0.01, 0.25), f, vol * 0.18 * r(0.4, 1), r(0.04, 0.1), [1, 1.5]); }
    for (var j = 0; j < p.sparks; j++) grain(ctx, out, t + r(0, p.fizz), r(2500, 6000), vol * r(0.15, 0.5), r(0.002, 0.006), 3);
    if (p.buzz) {
      var s = ctx.createOscillator(); s.type = 'sawtooth'; s.frequency.setValueAtTime(p.buzzF, t); s.frequency.exponentialRampToValueAtTime(p.buzzF * 0.35, t + p.fizz);
      s.start(t); s.stop(t + p.fizz + 0.1);
      var bp = filt(ctx, 'bandpass', 900, 1.2); bp.connect(out); held(ctx, bp, t, s, vol * p.buzz, 0.004, p.fizz * 0.5, p.fizz * 0.5);
    }
  }
  // Live cable crackle (and the shock when you touch it): a burst of arc snaps over a short mains buzz
  function crackle(ctx, out, t, v, p) {
    var vol = v * p.vol * rnd(0.15), n = Math.round(r(p.snaps[0], p.snaps[1]));
    for (var i = 0; i < n; i++) {
      var a = t + Math.pow(Math.random(), 1.4) * p.spread, k = r(0.3, 1);
      nz(ctx, out, a, { type: 'highpass', f: r(1800, 4500), vol: vol * k, attack: 0.0003, decay: r(0.003, 0.012) });
    }
    var b = ctx.createOscillator(); b.type = 'sawtooth'; b.frequency.value = p.buzzF * rnd(0.03); b.start(t); b.stop(t + p.spread + 0.1);
    var bp = filt(ctx, 'bandpass', p.buzzBand, 2); bp.connect(out); held(ctx, bp, t, b, vol * p.buzz, 0.003, p.spread * 0.6, 0.03);
  }
  // Water puts out fire: a fast steam hiss that fades, with bubbling pops
  function sizzle(ctx, out, t, v, p) {
    var vol = v * p.vol;
    nz(ctx, out, t, { type: 'highpass', f: 3200, f2: 5200, vol: vol, attack: 0.02, decay: p.dur });
    nz(ctx, out, t, { type: 'bandpass', f: 1400, q: 1, vol: vol * 0.35, attack: 0.04, decay: p.dur * 0.6 });
    nz(ctx, out, t, { type: 'lowpass', f: 300, vol: vol * 0.5, attack: 0.003, decay: 0.08 });
    for (var i = 0; i < p.pops; i++) grain(ctx, out, t + r(0.02, p.dur * 0.8), r(1200, 4000), vol * r(0.3, 0.9), r(0.003, 0.01), 4);
  }
  // Jammed door grinding along its track for `dur` s: a stick-slip scrape (the scrape stutters), a low rumble,
  // and metal squeals; ends with a clank
  function grind(ctx, out, t, v, p, dur) {
    dur = dur || 1.3;
    var vol = v * p.vol, end = t + dur;
    var s = noiseSrc(ctx, t, end), bp = filt(ctx, 'bandpass', p.scrapeF, p.q), stut = ctx.createGain();
    // stick-slip: the scrape's loudness jumps between grip and slip at an uneven rate
    stut.gain.setValueAtTime(0.3, t);
    for (var x = t; x < end; x += 1 / (p.stutterHz * r(0.6, 1.4))) stut.gain.setValueAtTime(Math.random() < 0.5 ? r(0.15, 0.4) : r(0.7, 1), x);
    s.connect(bp); bp.connect(stut);
    bp.frequency.setValueAtTime(p.scrapeF, t); bp.frequency.linearRampToValueAtTime(p.scrapeF * p.sweep, end);
    held(ctx, out, t, stut, vol, 0.06, dur - 0.16, 0.1);
    if (p.hiss) { nz(ctx, out, t, { type: 'highpass', f: 2800, f2: 1800, vol: vol * p.hiss, attack: 0.01, decay: 0.35 }); nz(ctx, out, end - 0.1, { type: 'highpass', f: 3000, f2: 1800, vol: vol * p.hiss * 0.7, attack: 0.01, decay: 0.3 }); }
    var rum = ctx.createOscillator(); rum.type = 'sawtooth'; rum.frequency.value = p.rumbleF; rum.start(t); rum.stop(end + 0.1);
    var lp = filt(ctx, 'lowpass', 220); rum.connect(lp); held(ctx, out, t, lp, vol * p.rumble, 0.05, dur - 0.15, 0.1);
    for (var i = 0; i < p.squeals; i++) {
      var a = t + r(0.05, dur - 0.3), len = r(0.12, 0.3), f = r(p.squealF[0], p.squealF[1]), sq = ctx.createOscillator();
      sq.type = 'sawtooth'; sq.frequency.setValueAtTime(f, a); sq.frequency.linearRampToValueAtTime(f * r(0.85, 1.15), a + len);
      var vib = ctx.createOscillator(), vg = ctx.createGain(); vib.frequency.value = r(18, 30); vg.gain.value = f * 0.02; vib.connect(vg); vg.connect(sq.frequency);
      sq.start(a); sq.stop(a + len + 0.05); vib.start(a); vib.stop(a + len + 0.05);
      var sb = filt(ctx, 'bandpass', f * 2, 3); sq.connect(sb); held(ctx, out, a, sb, vol * p.squeal, 0.03, len * 0.6, len * 0.4);
    }
    nz(ctx, out, end - 0.04, { type: 'lowpass', f: 400, vol: vol * 1.2, attack: 0.002, decay: 0.12 });
    ring(ctx, out, end - 0.04, 190, vol * 0.4, 0.35);
  }

  // ---------------- Containers and inventory ----------------
  // Container opening: a latch (two quick clicks), a hinge or slide, and a soft stop
  // 2026-11-25 container sounds (CONFIG.audio.containerSounds): optional knobs, none in the old variants. latch (1 if left out),
  // bolts + boltF (heavy bolts drawn first), rattle + rattleF (thin metal shaking as it swings), seal (a rubber seal letting go),
  // zip (a zipper pulled in place of the latch)
  function boxBolts(ctx, out, t, vol, p) { // n heavy bolts sliding home or back, one after another
    for (var i = 0; i < p.bolts; i++) { var a = t + i * 0.09 * rnd(0.2); sw(ctx, out, a, (p.boltF || 900) * 1.3, (p.boltF || 900) * 0.8, vol * 0.35, 0.07, 'bandpass', 1.6); clack(ctx, out, a + 0.07, p.boltF || 900, vol * 0.8, 0.6); }
    return t + p.bolts * 0.09 + 0.05;
  }
  function boxRattle(ctx, out, t, vol, p, len) { // sheet metal wobbling: a few rough rings close together, fading
    var n = 3 + Math.round(len * 10);
    for (var i = 0; i < n; i++) ring(ctx, out, t + i * len / n * rnd(0.2), (p.rattleF || 1300) * rnd(0.08), vol * p.rattle * (1 - i / n), 0.06, [1, 2.31, 3.87]);
  }
  function boxZip(ctx, out, t, vol, p, shut) {
    var z = { vol: 1, dur: 0.22, rate: 140, f: 3400, q: 2, rasp: 0.28, flap: 0.2, snap: 0.3 };
    if (shut) invClose(ctx, out, t, vol * p.zip, z); else unzip(ctx, out, t, vol * p.zip, z);
    return t + z.dur;
  }
  function boxOpen(ctx, out, t, v, p) {
    var vol = v * p.vol, lt = p.latch == null ? 1 : p.latch;
    if (p.bolts) t = boxBolts(ctx, out, t, vol, p);
    if (p.zip) t = boxZip(ctx, out, t, vol, p, false) - p.latchGap;
    if (lt) { grain(ctx, out, t, 3200, vol * lt, 0.006, 3); grain(ctx, out, t + p.latchGap, 2400, vol * 0.8 * lt, 0.008, 3); }
    nz(ctx, out, t, { type: 'lowpass', f: 900, vol: vol * p.thunk, attack: 0.001, decay: 0.05 });
    if (p.seal) { nz(ctx, out, t + p.latchGap, { type: 'bandpass', f: 500, f2: 1400, q: 1.2, vol: vol * p.seal, attack: 0.004, decay: 0.09 }); thud(ctx, out, t + p.latchGap, 200, vol * p.seal * 0.5, 0.05); }
    if (p.ring) ring(ctx, out, t + p.latchGap, p.ringF, vol * p.ring, 0.25);
    var a = t + p.latchGap + 0.03, end = a + p.move;
    if (p.rattle) boxRattle(ctx, out, a, vol, p, p.move);
    if (p.creak) { // hinge creak: a sawtooth whose pitch wobbles, through a narrow band
      var c = ctx.createOscillator(); c.type = 'sawtooth'; c.frequency.setValueAtTime(p.creakF, a);
      c.frequency.linearRampToValueAtTime(p.creakF * 1.35, a + p.move * 0.5); c.frequency.linearRampToValueAtTime(p.creakF * 0.9, end);
      var cb = filt(ctx, 'bandpass', p.creakF * 4, 4); c.connect(cb); c.start(a); c.stop(end + 0.05);
      held(ctx, out, a, cb, vol * p.creak, 0.04, p.move * 0.6, p.move * 0.35);
    }
    if (p.slide) nz(ctx, out, a, { type: 'bandpass', f: 1100, f2: 700, q: 1.4, vol: vol * p.slide, attack: p.move * 0.3, decay: p.move * 0.7 });
    nz(ctx, out, end, { type: 'lowpass', f: 500, vol: vol * 0.5, attack: 0.002, decay: 0.07 });
  }
  // Rummaging (repeats while the container is being searched): rustles of stuff and the odd small knock or clink
  function rummage(ctx, out, t, v, p) {
    var vol = v * p.vol * rnd(0.12), n = Math.round(r(p.rustles[0], p.rustles[1]));
    for (var i = 0; i < n; i++) {
      var a = t + r(0, p.spread), f = r(p.band[0], p.band[1]);
      nz(ctx, out, a, { type: 'bandpass', f: f, f2: f * r(0.7, 1.3), q: 1.3, vol: vol * r(0.4, 1), attack: r(0.01, 0.03), decay: r(0.05, 0.13) });
    }
    if (Math.random() < p.knock) { var k = t + r(0.05, p.spread); nz(ctx, out, k, { type: 'lowpass', f: 700, vol: vol * 0.9, attack: 0.001, decay: 0.04 }); thud(ctx, out, k, r(150, 260), vol * 0.4, 0.05); }
    if (Math.random() < p.clink) ring(ctx, out, t + r(0.05, p.spread), r((p.clinkF || [1800])[0], (p.clinkF || [0, 3200])[1]), vol * 0.35, 0.08, [1, 2.4]);
  }
  // Backpack unzip: a train of zipper-teeth clicks that speeds up then slows, the band rising as the pull goes,
  // ending in a fabric flap
  function unzip(ctx, out, t, v, p) {
    var vol = v * p.vol, x = 0, n = 0;
    while (x < p.dur && n < 400) {
      var k = x / p.dur, rate = p.rate * (0.55 + Math.sin(Math.PI * k) * 0.9); // teeth per second
      grain(ctx, out, t + x, p.f * (0.8 + k * 0.5) * rnd(0.12), vol * r(0.45, 1) * (0.6 + Math.sin(Math.PI * k) * 0.4), r(0.002, 0.004), p.q);
      x += 1 / rate; n++;
    }
    nz(ctx, out, t, { type: 'bandpass', f: p.f * 0.7, f2: p.f * 1.2, q: 1.5, vol: vol * p.rasp, attack: p.dur * 0.3, decay: p.dur * 0.7 });
    nz(ctx, out, t + p.dur, { type: 'lowpass', f: 700, vol: vol * p.flap, attack: 0.01, decay: 0.09 });
  }

  // ---------------- Doors and glass ----------------
  // Regular door opening over `dur` s (the panels' slide): a pressure release, the motor, the track, and the stop
  // o.shut (2026-12-01, Laurent): the same slide as the door starts to close; no end stop or end hiss (doorClose plays the panels meeting)
  function doorOpen(ctx, out, t, v, p, dur, o) {
    dur = dur || 0.65; var shut = !!(o && o.shut);
    var vol = v * p.vol, end = t + dur;
    if (p.hiss) { // 2026-11-13 (Laurent: more hiss on doors): a long pressure release at the start, a second one as it stops
      nz(ctx, out, t, { type: 'highpass', f: 2600, f2: 1600, vol: vol * p.hiss, attack: 0.008, decay: p.hissLen });
      nz(ctx, out, t, { type: 'bandpass', f: 4200, f2: 2600, q: 0.7, vol: vol * p.hiss * 0.6, attack: 0.02, decay: p.hissLen * 1.4 });
      if (p.hissEnd && !shut) nz(ctx, out, end - 0.06, { type: 'highpass', f: 3000, f2: 1800, vol: vol * p.hiss * p.hissEnd, attack: 0.01, decay: p.hissLen * 0.8 });
    }
    var m = ctx.createOscillator(); m.type = 'sawtooth'; m.frequency.setValueAtTime(p.motorF, t);
    m.frequency.linearRampToValueAtTime(p.motorF * p.motorRise, t + dur * 0.4); m.frequency.linearRampToValueAtTime(p.motorF * 0.8, end);
    var ml = filt(ctx, 'lowpass', p.motorLp, 1); m.connect(ml); m.start(t); m.stop(end + 0.1);
    if (p.gearHz) { // gear teeth: the motor's loudness ticks
      var gt = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
      gt.gain.value = 0.6; lfo.type = 'square'; lfo.frequency.value = p.gearHz; lg.gain.value = 0.4; lfo.connect(lg); lg.connect(gt.gain);
      lfo.start(t); lfo.stop(end + 0.1); ml.connect(gt); held(ctx, out, t, gt, vol * p.motor, 0.06, dur - 0.12, 0.08);
    } else held(ctx, out, t, ml, vol * p.motor, 0.06, dur - 0.12, 0.08);
    var tr = noiseSrc(ctx, t, end), tl = filt(ctx, 'bandpass', p.trackF, 0.9); tr.connect(tl);
    held(ctx, out, t, tl, vol * p.track, 0.08, dur - 0.14, 0.06);
    if (shut) return;
    nz(ctx, out, end - 0.02, { type: 'lowpass', f: 260, vol: vol * p.stop, attack: 0.002, decay: 0.14 });
    thud(ctx, out, end - 0.02, 70, vol * p.stop * 0.7, 0.14);
    if (p.stopRing) ring(ctx, out, end - 0.02, 240, vol * p.stopRing, 0.4);
  }
  // A fragile item shatters: a sharp crack, a dull body hit, then a scatter of shards (high inharmonic tinkles that
  // thin out over time) and grit
  function shatter(ctx, out, t, v, p) {
    var vol = v * p.vol * rnd(0.06);
    nz(ctx, out, t, { type: 'highpass', f: 1500, vol: vol, attack: 0.0004, decay: 0.035 });
    nz(ctx, out, t, { type: 'bandpass', f: 4200, q: 0.8, vol: vol * 0.6, attack: 0.0004, decay: 0.09 });
    nz(ctx, out, t, { type: 'lowpass', f: 420, vol: vol * p.body, attack: 0.001, decay: 0.05 });
    for (var i = 0; i < p.shards; i++) {
      var k = Math.pow(Math.random(), 2.2), a = t + 0.005 + k * p.dur, f = r(p.f[0], p.f[1]);
      ring(ctx, out, a, f, vol * p.tinkle * (1 - k * 0.8) * r(0.4, 1), r(0.03, 0.14), [1, 1.47, 2.09]);
    }
    for (var j = 0; j < p.grit; j++) { var g = Math.pow(Math.random(), 1.8); grain(ctx, out, t + g * p.dur * 0.7, r(4000, 9000), vol * 0.35 * (1 - g * 0.7), r(0.002, 0.005), 4); }
  }

  // ================= Sound pass 3 (2026-11-13): reloads, melee, hits, Plasma and Fuel guns, pickups, menu, death, burrow =================
  function sw(ctx, out, t, f0, f1, vol, dur, type, q) { // a band of noise sliding f0 -> f1 that swells and fades (whoosh, scrape)
    var s = noiseSrc(ctx, t, t + dur), b = filt(ctx, type || 'bandpass', f0, q || 1.2), g = ctx.createGain(); g.gain.value = 0;
    b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(vol, 0.0002), t + dur * 0.45); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(b); b.connect(g); g.connect(out);
  }
  function thud(ctx, out, t, f, vol, decay) { // a low body hit: filtered noise only, no sliding tone (that was the "boop", R309)
    nz(ctx, out, t, { type: 'lowpass', f: f * 4, vol: vol, attack: 0.001, decay: decay * 0.6 });
    nz(ctx, out, t, { type: 'lowpass', f: f * 1.6, q: 2.5, vol: vol * 1.3, attack: 0.002, decay: decay });
  }
  // A hard clack: two parts meeting (a sharp click, a short knock of the body, a tight rough resonance)
  function clack(ctx, out, t, f, vol, weight) {
    nz(ctx, out, t, { type: 'highpass', f: f * 1.5, vol: vol, attack: 0.0003, decay: 0.006 });
    nz(ctx, out, t, { type: 'bandpass', f: f, q: 3, vol: vol * 0.8, attack: 0.0004, decay: 0.025 });
    ring(ctx, out, t, f * 0.7, vol * 0.25, 0.04, [1, 2.4, 3.9]);
    if (weight) nz(ctx, out, t, { type: 'lowpass', f: 380, vol: vol * weight, attack: 0.001, decay: 0.04 });
  }

  // Reload (R309: pieces clacking and sliding together, no tones). x = { family: 'ballistic' | 'fuel' | 'plasma',
  // phase: 'start' | 'end' | 'shell' }. p.tone scales the pitch of the parts, p.weight their low end
  function reload(ctx, out, t, v, p, x) {
    var vol = v * p.vol * rnd(0.06), k = p.tone, w = p.weight, fam = (x && x.family) || 'ballistic', ph = (x && x.phase) || 'start';
    function slide(at, f0, f1, len, lv) { sw(ctx, out, at, f0 * k, f1 * k, vol * lv, len, 'bandpass', 0.9); }
    if (ph === 'bolt') { // 2026-11-21 (R1117): bolt handle knocked up, bolt dragged back (a case pings out), run forward, locked down
      clack(ctx, out, t, 1900 * k, vol * 0.7, 0); slide(t + 0.15, 1600, 900, 0.17, 0.5); clack(ctx, out, t + 0.31, 1200 * k, vol * 0.6, w * 0.5);
      clack(ctx, out, t + 0.36, 3400 * k, vol * 0.25, 0);
      slide(t + 0.38, 900, 1700, 0.17, 0.5); clack(ctx, out, t + 0.55, 1500 * k, vol, w); clack(ctx, out, t + 0.66, 2100 * k, vol * 0.8, w * 0.4);
      return;
    }
    if (ph === 'shell') { // a shell pushed into the tube: plastic rub, then it clicks past the latch
      slide(t, 1300, 900, 0.07, 0.35); clack(ctx, out, t + 0.06, 1700 * k, vol, w * 0.7); return;
    }
    if (fam === 'ballistic') {
      if (ph === 'start') { // button pressed, mag drops free
        clack(ctx, out, t, 2200 * k, vol * 0.8, 0); slide(t + 0.02, 1500, 800, 0.12, 0.45);
        if (p.drop) clack(ctx, out, t + 0.34, 900 * k, vol * p.drop, w);
      } else { // mag slid in and seated, then the slide or bolt racked
        slide(t, 900, 1500, 0.08, 0.4); clack(ctx, out, t + 0.08, 1500 * k, vol, w);
        var r0 = t + 0.08 + p.rackAfter;
        clack(ctx, out, r0, 2000 * k, vol * 0.8, 0); slide(r0, 2000, 1200, 0.07, 0.4);
        clack(ctx, out, r0 + 0.08, 1600 * k, vol, w * 0.8);
      }
    } else if (fam === 'fuel') {
      if (ph === 'start') { // latch thrown, canister pulled, a little gas escapes
        clack(ctx, out, t, 1200 * k, vol, w * 1.2); slide(t + 0.05, 900, 500, 0.15, 0.4);
        nz(ctx, out, t + 0.04, { type: 'highpass', f: 2800 * k, vol: vol * 0.25, attack: 0.01, decay: 0.22 });
      } else { // canister seated, threads ratchet, latch snaps shut, pressure hiss
        slide(t, 600, 1000, 0.1, 0.4); clack(ctx, out, t + 0.1, 900 * k, vol, w * 1.3);
        for (var i = 0; i < 4; i++) clack(ctx, out, t + 0.18 + i * 0.05 * rnd(0.15), 2400 * k, vol * 0.35, 0);
        clack(ctx, out, t + 0.42, 1400 * k, vol * 0.9, w);
        nz(ctx, out, t + 0.45, { type: 'bandpass', f: 2600 * k, q: 0.8, vol: vol * 0.22, attack: 0.03, decay: 0.2 });
      }
    } else { // plasma cell: a heavier block that slots in, with a dry electric crackle on contact
      if (ph === 'start') {
        clack(ctx, out, t, 1800 * k, vol * 0.9, w * 0.6); slide(t + 0.03, 1400, 700, 0.13, 0.45);
        for (var j = 0; j < 6; j++) grain(ctx, out, t + r(0, 0.05), r(3000, 6000), vol * 0.2, 0.003, 2);
      } else {
        slide(t, 800, 1400, 0.09, 0.4); clack(ctx, out, t + 0.09, 1300 * k, vol, w);
        for (var n = 0; n < 8; n++) grain(ctx, out, t + 0.09 + r(0, 0.08), r(3000, 6500), vol * 0.25, 0.003, 2);
        clack(ctx, out, t + 0.24, 2100 * k, vol * 0.7, 0); // the cell's catch
      }
    }
  }
  // Empty trigger: a dry click
  function dryFire(ctx, out, t, v, p) {
    var vol = v * p.vol * rnd(0.08);
    grain(ctx, out, t, p.f, vol, 0.005, 3); ring(ctx, out, t, p.f * 0.6, vol * 0.25, 0.05, [1, 2.2]);
    if (p.weight) thud(ctx, out, t, 220, vol * p.weight, 0.03);
  }
  // Melee swing. x = 'shiv' | 'heavy' | 'heavyCharged' | 'bare' (lengths and pitch from p.kinds)
  function whoosh(ctx, out, t, v, p, x) {
    var kd = p.kinds[x] || p.kinds.bare, vol = v * p.vol * kd.vol * rnd(0.08), f = kd.f * p.tone * rnd(0.06), d = kd.dur * rnd(0.08);
    sw(ctx, out, t, f, f * 0.45, vol, d, 'bandpass', 1.4);
    sw(ctx, out, t, f * 2.2, f * 1.1, vol * p.air, d * 0.8, 'bandpass', 2);
    if (p.body) sw(ctx, out, t, f * 0.35, f * 0.2, vol * p.body, d, 'lowpass', 0.7);
  }
  // A melee blade or head (or a thrown metal item) hitting something. x = 'crate' | 'wall' | 'door' | 'metal'
  function impact(ctx, out, t, v, p, x) {
    var vol = v * p.vol * rnd(0.08);
    if (x === 'crate') { thud(ctx, out, t, 110 * p.tone, vol * 1.1, 0.12); nz(ctx, out, t, { type: 'bandpass', f: 900, q: 1, vol: vol * 0.5, attack: 0.001, decay: 0.06 }); grain(ctx, out, t + 0.04, 1500, vol * 0.3, 0.01, 3); return; }
    var k = (x === 'door' ? 0.8 : 1) * p.tone;
    nz(ctx, out, t, { type: 'highpass', f: 2000, vol: vol, attack: 0.0006, decay: 0.03 });
    thud(ctx, out, t, 150 * k, vol * p.weight, 0.08);
    ring(ctx, out, t, 480 * k * rnd(0.03), vol * p.ring, p.decay * (x === 'door' ? 1.3 : 1));
  }
  // Hammer slam on the floor: a big low thud, the deck ringing, grit
  function smash(ctx, out, t, v, p) {
    var vol = v * p.vol;
    nz(ctx, out, t, { type: 'lowpass', f: 900, vol: vol, attack: 0.001, decay: 0.12 });
    thud(ctx, out, t, p.f, vol, 0.35);
    ring(ctx, out, t, p.ringF, vol * p.ring, 0.6);
    for (var i = 0; i < p.grit; i++) grain(ctx, out, t + r(0.02, 0.3), r(1500, 5000), vol * 0.15 * r(0.3, 1), r(0.003, 0.01), 3);
  }
  // A hit on an Astropod. x = 'gun' | 'melee' | 'fire'; head = true for the head (sharper, with a high confirm tick)
  function hit(ctx, out, t, v, p, x, head) {
    var vol = v * p.vol * rnd(0.08), k = head ? 1.35 : 1;
    if (x === 'fire') { nz(ctx, out, t, { type: 'highpass', f: 2500, vol: vol * 0.5, attack: 0.005, decay: 0.12 }); thud(ctx, out, t, 140, vol * 0.4, 0.06); }
    else {
      if (x === 'melee') thud(ctx, out, t, 95 * p.tone, vol * 1.2, 0.12); else nz(ctx, out, t, { type: 'highpass', f: 2200, vol: vol * 0.8, attack: 0.0005, decay: 0.02 });
      for (var i = 0; i < p.crunch; i++) grain(ctx, out, t + r(0, 0.03), r(1800, 4200) * k, vol * r(0.4, 0.9), r(0.002, 0.006), 4); // chitin cracking
      sw(ctx, out, t + 0.005, 900 * p.tone * k, 300 * p.tone, vol * p.wet, 0.12, 'bandpass', 1.5); // wet
      thud(ctx, out, t, 170 * p.tone * k, vol * 0.5, 0.06);
    }
    if (head) { nz(ctx, out, t + 0.008, { type: 'bandpass', f: p.tickF * 3, q: 1.5, vol: vol * p.tick * 1.6, attack: 0.0004, decay: 0.012 }); for (var h = 0; h < 5; h++) grain(ctx, out, t + 0.008 + r(0, 0.02), r(3500, 7000), vol * p.tick, 0.003, 2); } // R309: a sharp crack, not a tone
  }
  // An Astropod bites you: mandibles snap, a crunch, a low thump
  function bite(ctx, out, t, v, p) {
    var vol = v * p.vol * rnd(0.08);
    grain(ctx, out, t, 2600, vol, 0.006, 3); grain(ctx, out, t + p.gap, 2200, vol * 0.9, 0.006, 3);
    for (var i = 0; i < 5; i++) grain(ctx, out, t + p.gap + r(0, 0.04), r(1500, 3500), vol * 0.5, 0.005, 4);
    thud(ctx, out, t + p.gap, p.thumpF, vol * p.thump, 0.14);
    // Feedback Round 01 #5: a frantic mandible chatter (dry clacks, uneven, getting a little quieter) ...
    if (p.chitter) {
      var n = Math.round(p.chitterTime * p.chitterHz), c0 = t + p.gap + 0.02;
      for (var k = 0; k < n; k++) {
        var at = c0 + k / p.chitterHz * r(0.75, 1.25), fade = 1 - 0.5 * k / n;
        grain(ctx, out, at, r(p.chitterF[0], p.chitterF[1]), vol * p.chitterVol * fade * r(0.6, 1), r(0.003, 0.007), 2.2);
        if (Math.random() < 0.35) grain(ctx, out, at + 0.004, r(900, 1600), vol * p.chitterVol * 0.5 * fade, 0.01, 1.5); // the jaw's body
      }
    }
    // ... and gnashing snaps: hard double clacks with a chitin crunch, like mandibles grinding at you
    for (var sn = 0; sn < (p.snaps || 0); sn++) {
      var ts = t + p.gap + 0.05 + sn * p.snapGap * r(0.8, 1.2), sv = vol * p.snapVol * (1 - 0.15 * sn);
      grain(ctx, out, ts, r(2200, 3000), sv, 0.006, 2.5); grain(ctx, out, ts + r(0.008, 0.016), r(1700, 2500), sv * 0.8, 0.006, 2.5);
      for (var cr = 0; cr < (p.crunch || 0); cr++) grain(ctx, out, ts + r(0, 0.03), r(1200, 4000), sv * 0.4, 0.005, 2);
      thud(ctx, out, ts, p.thumpF * 1.3, sv * 0.3, 0.05);
    }
  }
  // Plasma guns. Arc Pistol: an electric snap with a crackle tail
  function arc(ctx, out, t, v, p) {
    var vol = v * p.vol * rnd(0.05);
    nz(ctx, out, t, { type: 'highpass', f: 1800, vol: vol, attack: 0.0005, decay: 0.05 });
    var bz = ctx.createOscillator(); bz.type = 'sawtooth'; bz.frequency.value = 100 * rnd(0.05); bz.start(t); bz.stop(t + 0.2); var bb = filt(ctx, 'bandpass', p.f, 1.5); bz.connect(bb); held(ctx, out, t, bb, vol * 0.3, 0.002, 0.04, 0.08); // a mains-like buzz under the snap
    thud(ctx, out, t, 90, vol * 0.6, 0.1);
    for (var i = 0; i < p.tail; i++) grain(ctx, out, t + 0.02 + Math.pow(Math.random(), 1.5) * 0.25, r(2000, 6000), vol * 0.35 * r(0.3, 1), r(0.002, 0.006), 3);
  }
  // Plasma Repeater (10 a second): a short zap and pop; kept under 0.1 s so the auto fire doesn't smear
  function pulse(ctx, out, t, v, p) {
    if (p.style === 'bolt') return pulseBolt(ctx, out, t, v, p); // R816 D (2026-11-19): the longer shot options C, D, E
    var vol = v * p.vol * rnd(0.05), f = p.f * rnd(0.04);
    nz(ctx, out, t, { type: 'bandpass', f: f * 2, f2: f, q: 2, vol: vol * 0.7, attack: 0.0006, decay: 0.06 }); // R309: a noisy zap, not a pew
    nz(ctx, out, t, { type: 'bandpass', f: 2400, q: 1, vol: vol * 0.6, attack: 0.0005, decay: 0.03 });
    thud(ctx, out, t, p.thumpF, vol * p.thump, 0.06);
  }
  // Plasma Repeater, longer shots (R816 D, 2026-11-19: Laurent asked for new options because the 60 ms zap was buried under
  // its own landing sounds). Noise only, through a drive stage (R309: no tones). Layers: a hard crack (crackF), the bolt
  // leaving: a band of driven noise falling bodyF0 -> bodyF1 over bodyLen s, a low thump (thumpF, thump), sparks; options:
  // clack (the cyborg arm's mechanism cycling, clackF), hiss (a vent hiss after the shot, hissLen s), room (the metal room's
  // tail, roomLen s). Each shot varies a little in pitch (pitchVar) and loudness. Numbers [CLAUDE]; Laurent picks by ear.
  function pulseBolt(ctx, out, t, v, p) {
    var vol = v * p.vol * rnd(0.06), k = rnd(p.pitchVar || 0.05);
    var drive = ctx.createGain(), sh = K.shaper(ctx, p.drive || 2), post = ctx.createGain();
    drive.gain.value = 1; post.gain.value = p.post || 0.65; drive.connect(sh); sh.connect(post); post.connect(out); // post: the level after the drive (it pins the peak near full scale)
    if (p.room) { var rg = ctx.createGain(); rg.gain.value = p.room; post.connect(rg); rg.connect(K.sharedReverb(ctx, p.roomLen || 0.5, 0.35, out)); } // 2026-11-29: one shared reverb (soundkit.js sharedReverb)
    nz(ctx, drive, t, { type: 'highpass', f: p.crackF * k, vol: vol, attack: 0.0004, decay: 0.014 });
    nz(ctx, drive, t, { type: 'bandpass', f: p.bodyF0 * k, f2: p.bodyF1 * k, q: 1.6, vol: vol * 1.2, attack: 0.0012, decay: p.bodyLen });
    nz(ctx, drive, t, { type: 'bandpass', f: p.bodyF0 * 1.9 * k, f2: p.bodyF1 * 2.3 * k, q: 3, vol: vol * 0.45, attack: 0.002, decay: p.bodyLen * 0.7 });
    thud(ctx, drive, t, p.thumpF * k, vol * p.thump, 0.09);
    for (var i = 0; i < (p.sparks || 0); i++) grain(ctx, drive, t + 0.006 + Math.pow(Math.random(), 1.5) * p.bodyLen * 1.4, r(2500, 7000), vol * 0.28 * r(0.3, 1), 0.004, 2);
    if (p.clack) clack(ctx, out, t + 0.003, p.clackF * k, vol * p.clack, 0.35);
    if (p.hiss) sw(ctx, out, t + 0.025, 6500, 2600, vol * p.hiss, p.hissLen || 0.15, 'highpass', 0.7);
  }
  // Coil Rifle (R309): a blast; the charged shot is the full blast, the uncharged one is smaller (p.small: loudness,
  // shorter and with less low end). Layers: crack, a driven noise body, a low thump, an electric tail that sweeps down,
  // and the metal room around it
  function coil(ctx, out, t, v, p, charged) {
    var c = charged ? 1 : p.small, len = charged ? 1 : 0.5, vol = v * p.vol * c * rnd(0.04);
    var drive = ctx.createGain(), sh = K.shaper(ctx, p.drive), post = ctx.createGain();
    drive.gain.value = 1; post.gain.value = 1; drive.connect(sh); sh.connect(post); post.connect(out);
    var rg = ctx.createGain(); rg.gain.value = p.room; post.connect(rg); rg.connect(K.sharedReverb(ctx, 1.3 * len + 0.3, 0.35, out)); // 2026-11-29: one shared reverb (soundkit.js sharedReverb)
    nz(ctx, drive, t, { type: 'highpass', f: 1800, vol: vol, attack: 0.0004, decay: 0.03 + 0.03 * len });
    nz(ctx, drive, t, { type: 'lowpass', f: p.bodyF, f2: 180, vol: vol * 1.1, attack: 0.001, decay: 0.25 * len + 0.08 });
    nz(ctx, drive, t, { type: 'lowpass', f: p.thumpF, q: 2.5, vol: vol * p.thump * (charged ? 1 : 0.5), attack: 0.002, decay: 0.3 * len + 0.1 });
    sw(ctx, drive, t + 0.01, p.tailF, 350, vol * p.tail, 0.5 * len + 0.15, 'bandpass', 1.2);
    for (var i = 0; i < Math.round(p.sparks * len); i++) grain(ctx, drive, t + 0.02 + Math.pow(Math.random(), 1.4) * 0.5 * len, r(2000, 6000), vol * 0.3 * r(0.3, 1), 0.004, 2);
  }
  // Coil Rifle charge hum (R309): starts when the trigger is pressed, rises in pitch, brightness and loudness over
  // the charge time, then holds until the shot. Returns { stop(at) }. Two detuned buzzy waves through an opening filter,
  // with a noisy electric layer and a little saturation
  function coilHum(ctx, out, p) {
    var t = ctx.currentTime, d = p.time, end = t + 30;
    var g = ctx.createGain(), lp = filt(ctx, 'lowpass', 180, 1.5), sh = K.shaper(ctx, 2);
    g.gain.value = 0; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(p.vol * 0.3, t + d * 0.3); g.gain.exponentialRampToValueAtTime(p.vol, t + d);
    lp.frequency.setValueAtTime(180, t); lp.frequency.exponentialRampToValueAtTime(p.humLp, t + d);
    lp.connect(sh); sh.connect(g); g.connect(out);
    var srcs = [];
    [1, 2.01, 0.5].forEach(function (m, i) {
      var o = ctx.createOscillator(), og = ctx.createGain(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(p.humF * m, t); o.frequency.exponentialRampToValueAtTime(p.humF * m * p.rise, t + d);
      og.gain.value = [0.5, 0.25, 0.4][i]; o.connect(og); og.connect(lp); o.start(t); o.stop(end); srcs.push(o);
    });
    var n = ctx.createBufferSource(); n.buffer = K.noiseBuf(ctx); n.loop = true;
    var nb = filt(ctx, 'bandpass', 800, 1.5), ng = ctx.createGain(); ng.gain.value = p.buzz;
    nb.frequency.setValueAtTime(800, t); nb.frequency.exponentialRampToValueAtTime(2600, t + d);
    n.connect(nb); nb.connect(ng); ng.connect(g); n.start(t); n.stop(end); srcs.push(n);
    return { stop: function (at) {
      at = Math.max(at || ctx.currentTime, ctx.currentTime);
      g.gain.cancelScheduledValues(at); g.gain.setValueAtTime(Math.max(g.gain.value, 0.0001), at); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.05);
      srcs.forEach(function (s) { try { s.stop(at + 0.08); } catch (e) {} });
    } };
  }
  // The Hammer's held charge: a rising low strain (noise only)
  function charge(ctx, out, t, v, p) { sw(ctx, out, t, 180, 420, v * p.vol, p.time, 'lowpass', 0.8); }
  // Flare Pistol: a hollow pop, then the flare's ignition fizz
  function flare(ctx, out, t, v, p) {
    var vol = v * p.vol * rnd(0.05);
    thud(ctx, out, t, p.popF, vol, 0.12); nz(ctx, out, t, { type: 'bandpass', f: 900, q: 1, vol: vol * 0.7, attack: 0.0008, decay: 0.06 });
    nz(ctx, out, t + 0.05, { type: 'highpass', f: 2800, vol: vol * p.fizz, attack: 0.04, decay: p.fizzLen });
    for (var i = 0; i < 14; i++) grain(ctx, out, t + 0.05 + r(0, p.fizzLen), r(2500, 6000), vol * p.fizz * r(0.3, 1), 0.004, 3);
  }
  // Torch / Furnace: a looping flame while the trigger is held. Returns { gain, stop(at) }; the caller holds the gain up.
  function crackleBuf(ctx) {
    if (!ctx.__dtoCrk) {
      var len = ctx.sampleRate * 2, b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
      for (var i = 0; i < 260; i++) { var at = Math.floor(Math.random() * (len - 400)), a = Math.random(); for (var j = 0; j < 300; j++) d[at + j] += (Math.random() * 2 - 1) * a * Math.exp(-j / 40); }
      ctx.__dtoCrk = b;
    }
    return ctx.__dtoCrk;
  }
  function flame(ctx, out, p) {
    var t = ctx.currentTime, gain = ctx.createGain(); gain.gain.value = 0.0001; gain.connect(out);
    var srcs = [];
    function layer(buf, type, f, q, vol) { var s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; var b = filt(ctx, type, f, q), g = ctx.createGain(); g.gain.value = vol; s.connect(b); b.connect(g); g.connect(gain); s.start(t, Math.random()); srcs.push(s); }
    layer(K.noiseBuf(ctx), 'bandpass', p.jetF, p.jetQ, p.jet);   // the jet hiss
    layer(K.brownBuf(ctx), 'lowpass', p.roarF, 0.7, p.roar);     // the roar
    layer(crackleBuf(ctx), 'bandpass', 2200, 0.8, p.crackle);    // crackles
    return { gain: gain, stop: function (at) { srcs.forEach(function (s) { try { s.stop(at); } catch (e) {} }); } };
  }
  // 2026-11-16: the Torch biting into a door lock: a sizzle that wavers, molten spatter crackles and a low rough burn.
  // A loop like flame(): returns { gain, stop(at) }; the caller holds the gain up while the cut goes on.
  function torchCut(ctx, out, p) {
    var t = ctx.currentTime, gain = ctx.createGain(); gain.gain.value = 0.0001; gain.connect(out);
    var srcs = [];
    function layer(buf, type, f, q, vol) { var s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; var b = filt(ctx, type, f, q), g = ctx.createGain(); g.gain.value = vol; s.connect(b); b.connect(g); g.connect(gain); s.start(t, Math.random()); srcs.push(s); return g; }
    var hiss = layer(K.noiseBuf(ctx), 'highpass', p.hissF, 0.7, p.hiss);   // the sizzle
    layer(crackleBuf(ctx), 'bandpass', p.spitF, 0.9, p.spit);              // spatter
    layer(K.brownBuf(ctx), 'bandpass', p.grindF, 1.2, p.grind);            // the low burn
    if (p.stutter) { // the sizzle wavers: a slow wobble on its level (sub-audio, no tone)
      var lfo = ctx.createOscillator(), d = ctx.createGain(); lfo.frequency.value = p.stutterHz * rnd(0.2); d.gain.value = p.hiss * p.stutter * 0.5;
      lfo.connect(d); d.connect(hiss.gain); lfo.start(t); srcs.push(lfo);
    }
    return { gain: gain, stop: function (at) { srcs.forEach(function (s) { try { s.stop(at); } catch (e) {} }); } };
  }
  // Picking something up
  function pickup(ctx, out, t, v, p) {
    var vol = v * p.vol * rnd(0.06);
    if (p.blip) { clack(ctx, out, t + 0.02, 2000, vol * p.blip, 0.4); clack(ctx, out, t + 0.11, 1500, vol * p.blip * 0.8, 0.5); } // R309: a second clack, no blip
    if (p.grab) { sw(ctx, out, t, 1800, 900, vol * p.grab, 0.12); grain(ctx, out, t + 0.07, 1600, vol * p.grab, 0.012, 2); thud(ctx, out, t + 0.07, 200, vol * p.grab * 0.6, 0.05); }
  }
  // Menu buttons: hover tick and click
  function menuHover(ctx, out, t, v, p) { var vol = v * p.vol; nz(ctx, out, t, { type: 'bandpass', f: p.f, q: 1.5, vol: vol, attack: 0.0005, decay: 0.012 }); grain(ctx, out, t, p.f * 2, vol * 0.4, 0.003, 2); }
  function menuClick(ctx, out, t, v, p) {
    var vol = v * p.vol;
    grain(ctx, out, t, p.f, vol, 0.006, 2); thud(ctx, out, t, p.thumpF, vol * p.thump, 0.08);
    if (p.blip) clack(ctx, out, t + 0.05, p.f * 0.6, vol * p.blip, 0.5); // R309: a heavier second clack instead of a blip
  }
  // 2026-11-22 (Laurent): the space map zooming in on a station (spacemap.js). A select clack, a servo whir (a narrow noise band
  // sliding up) with stepper ticks speeding up, an air rush, a lock-on clunk as the camera stops, then a crackle and hiss as the
  // hologram rises. No tones (R309). o: { zoom: s the camera flies, rise: s the hologram rises }.
  function mapZoom(ctx, out, t, v, p, o) {
    var vol = v * p.vol, Z = (o && o.zoom) || 1.2, R = (o && o.rise) || 0.9, i;
    clack(ctx, out, t, p.clackF, vol * 0.7, 0.5);
    sw(ctx, out, t + 0.02, p.whirF0, p.whirF1, vol * p.whir, Z, 'bandpass', p.whirQ);
    sw(ctx, out, t + 0.05, 220, 900, vol * p.air, Z * 0.95, 'lowpass', 0.8);
    for (i = 0; i < p.ticks; i++) { var k = i / p.ticks, at = t + 0.06 + Z * 0.85 * (1 - Math.pow(1 - k, 1.7)); grain(ctx, out, at, p.tickF * (0.8 + k * 0.6), vol * p.tick * (0.5 + k * 0.5), 0.005, 2); }
    var stop = t + Z * 0.97;
    thud(ctx, out, stop, p.lockF, vol * p.lock, 0.12); clack(ctx, out, stop + 0.01, p.clackF * 0.75, vol * p.lock * 0.6, 0.6);
    var up = t + Z * 0.45 + 0.05;
    nz(ctx, out, up, { type: 'highpass', f: 2500, f2: 6000, vol: vol * p.hiss, attack: R * 0.4, decay: R * 0.8 });
    for (i = 0; i < p.crackle; i++) grain(ctx, out, up + r(0, R), r(2500, 6500), vol * r(0.15, 0.5) * p.hiss, 0.004, 2);
  }
  // The player dies: you drop (body and gear), the heart gives a last beat or two, a low tone sinks away
  function playerDie(ctx, out, t, v, p) {
    var vol = v * p.vol;
    thud(ctx, out, t, 70, vol, 0.3); nz(ctx, out, t, { type: 'bandpass', f: 700, q: 0.8, vol: vol * 0.5, attack: 0.002, decay: 0.15 });
    for (var i = 0; i < p.gear; i++) ring(ctx, out, t + r(0.03, 0.25), r(700, 1800), vol * 0.18, 0.12, [1, 2.4]);
    p.beats.forEach(function (s) { if (K.heartbeat && K.heartbeat(ctx, out, t + s, 'death', v)) return; var lp = filt(ctx, 'lowpass', 150); lp.connect(out); thud(ctx, lp, t + s, 55, vol * 0.9, 0.16); }); // 2026-11-27: the recorded heartbeat (CONFIG.audio.heartbeat.death); the thump while it decodes
    var dr = ctx.createBufferSource(); dr.buffer = K.brownBuf(ctx); dr.loop = true; dr.start(t); dr.stop(t + p.droneLen + 0.3); // R309: a dark falling rumble, not a tone
    var dl = filt(ctx, 'lowpass', p.droneF * 3, 3); dl.frequency.setValueAtTime(p.droneF * 3, t); dl.frequency.exponentialRampToValueAtTime(p.droneF * 0.6, t + p.droneLen); dr.connect(dl);
    held(ctx, out, t, dl, vol * p.drone * 3, 0.3, p.droneLen * 0.5, p.droneLen * 0.5);
    if (p.wash) nz(ctx, out, t + 0.1, { type: 'lowpass', f: 500, f2: 120, vol: vol * p.wash, attack: 0.4, decay: p.droneLen });
  }
  // An Astropod dies: the shell cracks, a wet burst, legs scrabble and slow down, a last rattle
  function podDie(ctx, out, t, v, p) {
    var vol = v * p.vol * rnd(0.06);
    for (var i = 0; i < 8; i++) grain(ctx, out, t + r(0, 0.04), r(1500, 4000), vol * r(0.4, 1), 0.006, 4);
    sw(ctx, out, t + 0.01, 800, 250, vol * p.wet, 0.25, 'bandpass', 1.2); thud(ctx, out, t, p.thumpF, vol * 0.8, 0.2);
    var x = 0.12;
    for (var j = 0; j < p.legs; j++) { grain(ctx, out, t + x, r(1800, 3200), vol * 0.45 * (1 - j / p.legs), 0.008, 5); x += 0.05 * Math.pow(1.25, j); }
    if (p.exhale) sw(ctx, out, t + 0.2, 1400, 400, vol * p.exhale, 0.7, 'bandpass', 2);
  }
  // Burrowing into the floor (x = 'burrow', fades away) or coming out of it (x = 'emerge', builds up)
  function dig(ctx, out, t, v, p, x) {
    var vol = v * p.vol, d = p.dur, up = x === 'emerge';
    for (var tt = 0; tt < d; tt += 1 / (p.rate * r(0.7, 1.3))) {
      var k = up ? tt / d : 1 - tt / d;
      nz(ctx, out, t + tt, { type: 'bandpass', f: r(p.f * 0.7, p.f * 1.4), q: 2, vol: vol * (0.25 + k * 0.75) * r(0.5, 1), attack: 0.003, decay: r(0.02, 0.05) });
    }
    var rum = noiseSrc(ctx, t, t + d), lp = filt(ctx, 'lowpass', 200); rum.connect(lp);
    var g = ctx.createGain(); g.gain.value = 0; g.gain.setValueAtTime(0.0001, t);
    if (up) { g.gain.exponentialRampToValueAtTime(vol * p.rumble, t + d * 0.9); g.gain.exponentialRampToValueAtTime(0.0001, t + d); }
    else { g.gain.exponentialRampToValueAtTime(vol * p.rumble, t + 0.08); g.gain.exponentialRampToValueAtTime(0.0001, t + d); }
    lp.connect(g); g.connect(out);
    sw(ctx, out, t, up ? 400 : 900, up ? 900 : 400, vol * p.scrape, d, 'bandpass', 3); // metal panel scraping
    // R309: no clank at the end of emerging
  }

  // ---------- R309: gritty versions of the old placeholders still in use (they had square / sine boops) ----------
  function doorUnlock(ctx, out, t, v, p) { var vol = v * p.vol; if (p.hiss) nz(ctx, out, t + 0.1, { type: 'highpass', f: 2800, f2: 1800, vol: vol * p.hiss, attack: 0.01, decay: p.hissLen }); clack(ctx, out, t, 900, vol, 1); sw(ctx, out, t + 0.01, 1200, 600, vol * 0.4, 0.09, 'bandpass', 1); clack(ctx, out, t + 0.1, 700, vol * 0.8, 1.2); ring(ctx, out, t + 0.1, 320, vol * 0.2, 0.15); }
  function doorClose(ctx, out, t, v, p) { var vol = v * p.vol; if (p.hiss) { nz(ctx, out, t - 0.0, { type: 'highpass', f: 2800, f2: 1800, vol: vol * p.hiss * 0.6, attack: 0.01, decay: p.hissLen * 0.5 }); nz(ctx, out, t + 0.02, { type: 'highpass', f: 3000, f2: 1600, vol: vol * p.hiss, attack: 0.01, decay: p.hissLen }); } thud(ctx, out, t, 70, vol, 0.16); clack(ctx, out, t, 600, vol * 0.8, 1.2); ring(ctx, out, t, 220, vol * 0.25, 0.3); for (var i = 0; i < 6; i++) grain(ctx, out, t + r(0, 0.05), r(1500, 4000), vol * 0.2, 0.004, 2); }
  function clunk(ctx, out, t, v, p) { var vol = v * p.vol; clack(ctx, out, t, 800, vol, 1.5); thud(ctx, out, t, 60, vol, 0.2); ring(ctx, out, t, 180, vol * 0.3, 0.4); clack(ctx, out, t + 0.07, 2000, vol * 0.4, 0); }
  function swap(ctx, out, t, v, p) { var vol = v * p.vol; sw(ctx, out, t, 1600, 800, vol * 0.6, 0.12); clack(ctx, out, t + 0.08, 1800, vol, 0.4); }
  function reveal(ctx, out, t, v, p) { var vol = v * p.vol; sw(ctx, out, t, 1200, 700, vol * 0.6, 0.1); clack(ctx, out, t + 0.07, 1500, vol * 0.6, 0.3); }
  function medStart(ctx, out, t, v, p) { var vol = v * p.vol; for (var i = 0; i < 16; i++) grain(ctx, out, t + Math.pow(Math.random(), 0.8) * 0.22, r(1500, 4500), vol * r(0.4, 1), r(0.003, 0.008), 2); sw(ctx, out, t, 2500, 1500, vol * 0.4, 0.22); }
  function medDone(ctx, out, t, v, p) { var vol = v * p.vol; clack(ctx, out, t, 2500, vol, 0.3); nz(ctx, out, t + 0.01, { type: 'highpass', f: 3000, vol: vol * 0.6, attack: 0.005, decay: 0.18 }); }
  // 2026-11-23: one bite of a Ration: dry crumbs cracking (short noise grains, low-mid), a soft jaw thud, a muffled crunch band
  function chew(ctx, out, t, v, p) {
    var vol = v * p.vol * rnd(0.15);
    for (var i = 0; i < 10; i++) grain(ctx, out, t + Math.pow(Math.random(), 1.4) * 0.12, r(700, 2600), vol * r(0.3, 0.9), r(0.004, 0.012), 2);
    thud(ctx, out, t, r(90, 120), vol * 0.5, 0.06);
    nz(ctx, out, t + 0.01, { type: 'bandpass', f: r(900, 1400), q: 1.1, vol: vol * 0.45, attack: 0.004, decay: 0.09 });
  }
  function deny(ctx, out, t, v, p) { var vol = v * p.vol; clack(ctx, out, t, 500, vol, 0.8); clack(ctx, out, t + 0.07, 420, vol * 0.8, 0.8); }
  function extract(ctx, out, t, v, p) { var vol = v * p.vol; clack(ctx, out, t, 700, vol, 1.5); thud(ctx, out, t, 55, vol, 0.3); nz(ctx, out, t + 0.1, { type: 'bandpass', f: 1800, f2: 600, q: 0.7, vol: vol * 0.6, attack: 0.1, decay: 0.8 }); ring(ctx, out, t + 0.9, 200, vol * 0.3, 0.5); thud(ctx, out, t + 0.9, 60, vol * 0.8, 0.2); }
  // D4 (R360): the airlock alarm. Rough klaxon blasts made of noise bands (no pure tone, R309): a low band that swells
  // and slides, a harsher band above it, a body thud and a clack on each blast. Placeholder until Laurent picks it by ear.
  function exitAlarm(ctx, out, t, v, p) {
    var vol = v * p.vol;
    for (var i = 0; i < p.pulses; i++) {
      var a = t + i * (p.len + p.gap);
      sw(ctx, out, a, p.f0, p.f1, vol, p.len, 'bandpass', 5);
      sw(ctx, out, a, p.f0 * 2.3, p.f1 * 2.3, vol * 0.5, p.len, 'bandpass', 4);
      nz(ctx, out, a, { type: 'lowpass', f: 400, vol: vol * 0.5, attack: 0.02, decay: p.len });
      thud(ctx, out, a, 70, vol * 0.8, 0.14); clack(ctx, out, a, 900, vol * 0.5, 0.5);
    }
  }
  // Regular footstep (2026-11-13, Laurent: a more pronounced thud, still muffled, boots on metal): a low heavy thud,
  // a dull knock of the sole on the deck plate, a faint muffled metal ring, then the toe settling softly after.
  function step(ctx, out, t, v, p) {
    var vol = v * p.vol * rnd(0.1), k = rnd(0.06);
    thud(ctx, out, t, p.thudF * k, vol, p.thud);
    nz(ctx, out, t, { type: 'lowpass', f: p.knockF * k, q: 1.2, vol: vol * p.knock, attack: 0.001, decay: 0.05 });
    ring(ctx, out, t, p.ringF * rnd(0.06), vol * p.ring, p.ringDecay, [1, 2.4, 3.9]);
    nz(ctx, out, t + p.toeGap, { type: 'lowpass', f: p.knockF * 0.8 * k, vol: vol * p.toe, attack: 0.002, decay: 0.045 });
  }
  // 2026-11-17: a big Astropod eating a smaller one: chitin cracking, a wet tear, then chewing crunches. All noise (R309).
  // p: { vol, cracks (how many shell cracks), crackF [lo, hi], thumpF, thump, wet (wet squelch amount), wetF, tear (tearing
  //      sweep amount), chew (crunches after the bite), chewTime (s they spread over) }
  function podCrunch(ctx, out, t, v, p) {
    var vol = v * p.vol * rnd(0.08);
    for (var i = 0; i < p.cracks; i++) {
      var at = t + Math.pow(Math.random(), 1.6) * 0.06, cv = vol * r(0.5, 1);
      grain(ctx, out, at, r(p.crackF[0], p.crackF[1]), cv, r(0.004, 0.009), 2.2);
      if (Math.random() < 0.5) grain(ctx, out, at + 0.003, r(700, 1400), cv * 0.5, 0.012, 1.5); // the shell's body
    }
    thud(ctx, out, t, p.thumpF * rnd(0.08), vol * p.thump, 0.1);
    if (p.wet) {
      nz(ctx, out, t + 0.02, { type: 'lowpass', f: p.wetF * rnd(0.1), q: 3, vol: vol * p.wet, attack: 0.006, decay: 0.09 });
      grain(ctx, out, t + r(0.04, 0.08), r(500, 900), vol * p.wet * 0.6, 0.03, 3);
    }
    if (p.tear) sw(ctx, out, t + 0.03, 1400 * rnd(0.1), 450, vol * p.tear, 0.22, 'bandpass', 1.4);
    for (var c = 0; c < (p.chew || 0); c++) {
      var ct = t + 0.08 + (c + r(0, 0.6)) * p.chewTime / p.chew, k = 1 - 0.4 * c / p.chew;
      grain(ctx, out, ct, r(1200, 3200), vol * 0.45 * k, 0.006, 2);
      grain(ctx, out, ct + 0.005, r(1800, 3800), vol * 0.3 * k, 0.004, 2);
      if (p.wet) grain(ctx, out, ct + 0.01, r(400, 800), vol * p.wet * 0.3 * k, 0.025, 2.5);
    }
  }
  function podLand(ctx, out, t, v, p) {
    var vol = v * p.vol; thud(ctx, out, t, 60, vol, 0.28); clack(ctx, out, t, 1300, vol * 0.5, 1);
    [0.07, 0.12, 0.165, 0.215].forEach(function (o, i) { grain(ctx, out, t + o, 2600 + i * 200, vol * (0.3 - i * 0.05), 0.01, 2); });
    sw(ctx, out, t + 0.08, 1600, 1200, vol * 0.2, 0.22);
  }

  // ================= Centipede C4 (2026-11-17, R491, R492): skitter, chitter as it falls, bite, death =================
  // All noise grains, clacks and thuds (R309). Numbers [CLAUDE]; Laurent picks each by ear on the sound board.
  // A slight skitter (much quieter than an Astropod, R491): one ripple of small leg taps running down the body.
  // p: { vol, legs (taps per ripple), dur (s), f [lo, hi], tick (s), q, body (low knock amount), bodyF, scrape, scrapeF }
  function centSkitter(ctx, out, t, v, p) {
    var vol = v * p.vol * rnd(0.08);
    for (var i = 0; i < p.legs; i++) {
      var at = t + (i + r(-0.35, 0.35)) * p.dur / p.legs, k = r(0.4, 1);
      grain(ctx, out, Math.max(t, at), r(p.f[0], p.f[1]), vol * k, p.tick * r(0.8, 1.2), p.q);
      if (p.body && i % 3 === 0) nz(ctx, out, Math.max(t, at), { type: 'lowpass', f: p.bodyF * rnd(0.1), vol: vol * p.body * k, attack: 0.001, decay: 0.025 });
    }
    if (p.scrape) sw(ctx, out, t, p.scrapeF * rnd(0.1), p.scrapeF * 0.75, vol * p.scrape, p.dur, 'bandpass', 1.6);
  }
  // A chitter as it falls (R492): a fast train of mandible clicks over the fall, a lower second jaw under it, a rasp.
  // p: { vol, dur, hz, accel (rate rises by this fraction), f [lo, hi], tick, jaw (lower clicks amount), jawF [lo, hi],
  //      rasp (sweep amount), raspF [from, to], bursts (0 = steady; n = n bursts with gaps) }
  function centChitter(ctx, out, t, v, p) {
    var vol = v * p.vol * rnd(0.06), n = Math.round(p.dur * p.hz);
    for (var i = 0; i < n; i++) {
      var x = i / n, at = t + p.dur * (x - 0.5 * p.accel * x * (x - 1)) * r(0.97, 1.03); // rate rises through the fall
      if (p.bursts && ((x * p.bursts) % 1) > 0.62) continue; // stutters: gaps between bursts
      var env = Math.sin(Math.PI * Math.min(1, 0.15 + x * 0.9)) * 0.7 + 0.3;
      grain(ctx, out, at, r(p.f[0], p.f[1]), vol * env * r(0.55, 1), p.tick * r(0.8, 1.3), 2.2);
      if (p.jaw && Math.random() < 0.45) grain(ctx, out, at + 0.004, r(p.jawF[0], p.jawF[1]), vol * p.jaw * env * r(0.5, 1), p.tick * 2.5, 1.5);
    }
    if (p.rasp) sw(ctx, out, t + 0.05, p.raspF[0] * rnd(0.1), p.raspF[1], vol * p.rasp, p.dur * 0.9, 'bandpass', 1.3);
  }
  // A bite (each strike while it holds you): the fangs snap shut, the shell cracks, a wet puncture, a thump, crunches.
  // p: { vol, snap (clack amount), snapF, cracks, crackF [lo, hi], wet, wetF, thump, thumpF, crunch (count), crunchTime }
  function centBite(ctx, out, t, v, p) {
    var vol = v * p.vol * rnd(0.08);
    if (p.snap) { clack(ctx, out, t, p.snapF * rnd(0.08), vol * p.snap, 0.6); clack(ctx, out, t + r(0.008, 0.016), p.snapF * 1.3 * rnd(0.08), vol * p.snap * 0.6, 0.3); }
    for (var i = 0; i < p.cracks; i++) grain(ctx, out, t + 0.01 + Math.pow(Math.random(), 1.5) * 0.05, r(p.crackF[0], p.crackF[1]), vol * r(0.4, 0.9), r(0.004, 0.009), 2.2);
    thud(ctx, out, t + 0.005, p.thumpF * rnd(0.08), vol * p.thump, 0.09);
    if (p.wet) {
      nz(ctx, out, t + 0.02, { type: 'lowpass', f: p.wetF * rnd(0.1), q: 3, vol: vol * p.wet, attack: 0.005, decay: 0.08 });
      grain(ctx, out, t + r(0.04, 0.07), r(450, 850), vol * p.wet * 0.5, 0.03, 3);
    }
    for (var c = 0; c < (p.crunch || 0); c++) {
      var ct = t + 0.05 + (c + r(0, 0.6)) * p.crunchTime / p.crunch;
      grain(ctx, out, ct, r(1300, 3400), vol * 0.4 * (1 - 0.5 * c / p.crunch), 0.006, 2);
    }
  }
  // A bullet on its plates (R524, Laurent: "even more hollow since the centipede's armour is tougher"): the Astropod hit
  // recording (Sfx.centHit plays it, lower) plus this: a hard tap on the plate and a hollow cavity ring under it, the
  // shell's empty inside resonating (narrow noise resonators, no tones, R309), and a few loose-plate rattles.
  // p: { vol, tap (hard tap amount), tapF, cavF (cavity Hz), cav (amount), cavDecay (s), ratios, knock, knockF, rattle }
  function centHit(ctx, out, t, v, p) {
    var vol = v * p.vol * rnd(0.08), f = p.cavF * rnd(0.06);
    if (p.tap) clack(ctx, out, t, p.tapF * rnd(0.08), vol * p.tap, 0.2);
    ring(ctx, out, t + 0.002, f, vol * p.cav, p.cavDecay, p.ratios);
    nz(ctx, out, t, { type: 'bandpass', f: f * 0.9, q: 4, vol: vol * p.cav * 0.6, attack: 0.002, decay: p.cavDecay * 0.7 }); // the air in it
    thud(ctx, out, t, p.knockF * rnd(0.08), vol * p.knock, 0.07);
    for (var i = 0; i < (p.rattle || 0); i++) grain(ctx, out, t + r(0.02, 0.09), r(1800, 3600), vol * 0.25 * r(0.5, 1), 0.005, 2);
  }
  // 2026-11-18 (Rogue playtest, Laurent: "basically invincible"): a round stopped by a Pirate's worn plate. Sfx.armourHit lays
  // the metal impact recording under it (p.sample, p.sampleRate). A hard crack on the face, the plate ringing (noise
  // resonators, no tones, R309), the dull knock of the body behind it, and a spray of spark grit.
  // p: { vol, crack, crackF, plateF, ring, ringDecay, ratios, knock, knockF, sparks }
  function armourHit(ctx, out, t, v, p) {
    var vol = v * p.vol * rnd(0.08), f = p.plateF * rnd(0.06);
    clack(ctx, out, t, p.crackF * rnd(0.08), vol * p.crack, 0.15);
    ring(ctx, out, t + 0.001, f, vol * p.ring, p.ringDecay, p.ratios);
    thud(ctx, out, t + 0.004, p.knockF * rnd(0.08), vol * p.knock, 0.08);
    for (var i = 0; i < (p.sparks || 0); i++) grain(ctx, out, t + r(0.003, 0.06), r(4500, 9000), vol * 0.3 * r(0.4, 1), r(0.002, 0.004), 2);
  }
  // 2026-11-18: the round that uses up a Pirate's plate (its layer gone): the plate splits (cracks spread over a few
  // hundredths of a second), drops its weight (a dull clunk) and loose pieces rattle off over p.rattleTime s.
  // p: { vol, split, splitF, cracks, sag, sagF, rattle, rattleTime, rattleF }
  // 2026-11-21 (Laurent: "make bare-headed pirates play a flesh headshot sound"): a round into a bare head (ski mask, no helmet). Noise and
  // clacks only (R309): the skull cracking (a sharp clack and crunch grains), the wet splat of the wound (a band of noise and a low thud), a
  // squelch sliding down, droplets spattering after. p: { vol, tone, crack, crackF, crunch, crunchVol, splat, splatF, splatDecay, thud, thudF,
  // squelch, spray, sprayTime }. Played over the Pirate hit recording (Sfx.fleshHead). Numbers [CLAUDE], three takes to pick by ear
  function fleshHead(ctx, out, t, v, p) {
    var vol = v * p.vol * rnd(0.08), k = p.tone || 1, i;
    if (p.crack) clack(ctx, out, t, p.crackF * k * rnd(0.1), vol * p.crack, 0.4);
    for (i = 0; i < (p.crunch || 0); i++) grain(ctx, out, t + r(0.002, 0.03), r(1200, 3200) * k, vol * 0.35 * (p.crunchVol || 1) * r(0.5, 1), r(0.004, 0.009), 2);
    nz(ctx, out, t + 0.002, { type: 'bandpass', f: p.splatF * k, q: 1.2, vol: vol * p.splat, attack: 0.001, decay: p.splatDecay });
    thud(ctx, out, t + 0.003, p.thudF * k, vol * p.thud, 0.09);
    if (p.squelch) sw(ctx, out, t + 0.012, p.splatF * 1.4 * k, p.splatF * 0.5 * k, vol * p.squelch, 0.12, 'bandpass', 1.5);
    for (i = 0; i < (p.spray || 0); i++) grain(ctx, out, t + 0.025 + Math.pow(Math.random(), 1.4) * (p.sprayTime || 0.2), r(2500, 6500), vol * 0.16 * r(0.4, 1), r(0.003, 0.008), 2);
  }
  function plateBreak(ctx, out, t, v, p) {
    var vol = v * p.vol * rnd(0.06), i;
    clack(ctx, out, t + 0.012, p.splitF * rnd(0.08), vol * p.split, 0.5);
    for (i = 0; i < p.cracks; i++) clack(ctx, out, t + 0.015 + r(0, 0.06), p.splitF * r(0.6, 1.4), vol * 0.4 * r(0.5, 1), 0.2);
    thud(ctx, out, t + 0.03, p.sagF * rnd(0.08), vol * p.sag, 0.12);
    for (i = 0; i < p.rattle; i++) { var x = Math.pow(Math.random(), 1.6); clack(ctx, out, t + 0.06 + x * p.rattleTime, r(p.rattleF[0], p.rattleF[1]), vol * 0.3 * (1 - 0.6 * x) * r(0.5, 1), 0.05); }
  }
  // Burrowing into the ceiling and coming out of it (R525, Laurent: "their own, that mixes in their moving sound"):
  // its skitter (the picked centSkitter, ripple after ripple) over the ceiling giving way: a low rumble of the plating,
  // grit trickling, plates cracking. extra: { family: 'burrow' | 'emerge', dur: s (how long the game's move lasts) }.
  // Emerging, the rumble and cracks are up front and the legs build; burrowing, the legs fade and it ends on a thump.
  // p: { vol, dur (default s), rumble, rumbleF, scrape, scrapeF, debris (grit grains/s; not `grit`: that is the saturator), cracks, crackF, skit (skitter level), skitEvery, endThump }
  function centDig(ctx, out, t, v, p, extra) {
    var vol = v * p.vol * rnd(0.06), dur = Math.max(0.6, (extra && extra.dur) || p.dur), em = !extra || extra.family !== 'burrow';
    var rs = noiseSrc(ctx, t, t + dur + 0.6), rf = filt(ctx, 'lowpass', p.rumbleF, 1.4); rs.connect(rf);
    held(ctx, out, t, rf, vol * p.rumble, em ? 0.15 : dur * 0.5, em ? dur * 0.3 : dur * 0.3, em ? dur * 0.55 : 0.25);
    if (p.scrape) sw(ctx, out, t + (em ? 0 : dur * 0.3), p.scrapeF * rnd(0.1), p.scrapeF * 0.6, vol * p.scrape, dur * 0.7, 'bandpass', 1.5);
    var ng = Math.round(p.debris * dur), i;
    for (i = 0; i < ng; i++) { var x = Math.random(), k = em ? 1 - 0.7 * x : 0.3 + 0.7 * x; grain(ctx, out, t + x * dur, r(2500, 6000), vol * 0.2 * k * r(0.4, 1), 0.003, 2); }
    for (i = 0; i < p.cracks; i++) { var y = em ? Math.pow(Math.random(), 2) : 1 - Math.pow(Math.random(), 2); clack(ctx, out, t + y * dur, r(p.crackF[0], p.crackF[1]), vol * 0.45 * r(0.5, 1), 0.3); }
    var S = typeof CONFIG !== 'undefined' && CONFIG.audio.foley.centSkitter, SP = S && S.variants[S.pick];
    if (SP && p.skit) for (var s = 0; s < dur; s += p.skitEvery * r(0.9, 1.1)) {
      var z = s / dur, lv = em ? 0.5 + 0.5 * z : 1 - 0.7 * z; // legs build coming out, fade going in
      centSkitter(ctx, out, t + s, v * p.skit * lv, SP);
    }
    if (!em && p.endThump) thud(ctx, out, t + dur, 85 * rnd(0.1), vol * p.endThump, 0.15);
  }
  // ================= Moth M4 (2026-11-17, R538, R540): the wing flap, the only sound a Moth makes =================
  // One wing beat: the downstroke pushes a soft puff of air (a noise band sliding down), the dry wing membranes crinkle
  // (tiny high grains, like paper), a faint low buffet of air; the upstroke a softer puff half a beat later. All noise
  // (R309). Moths.update plays one per beat, on the downstroke of the drawn wings. Numbers [CLAUDE]; Laurent picks by ear.
  // p: { vol, puff, puffF [from, to], puffDur (s), q, crinkle (grains), crinkleF [lo, hi], crinkleVol, buffet, buffetF,
  //      up (upstroke amount), upGap (fraction of the beat), beat (Hz, for the upstroke timing), dust (faint hiss tail) }
  function mothFlap(ctx, out, t, v, p, beat) {
    var vol = v * p.vol * rnd(0.1), f0 = p.puffF[0] * rnd(0.12), f1 = p.puffF[1] * rnd(0.12);
    sw(ctx, out, t, f0, f1, vol * p.puff, p.puffDur * rnd(0.1), 'bandpass', p.q);
    for (var i = 0; i < p.crinkle; i++) grain(ctx, out, t + Math.pow(Math.random(), 1.3) * p.puffDur * 0.8, r(p.crinkleF[0], p.crinkleF[1]), vol * p.crinkleVol * r(0.4, 1), r(0.002, 0.004), 2);
    if (p.buffet) thud(ctx, out, t + 0.004, p.buffetF * rnd(0.1), vol * p.buffet, 0.05);
    if (p.dust) nz(ctx, out, t + p.puffDur * 0.3, { type: 'highpass', f: 4500, vol: vol * p.dust, attack: 0.01, decay: p.puffDur * 1.4 });
    if (p.up) { var tu = t + p.upGap / (beat || p.beat); sw(ctx, out, tu, f1 * 1.2, f0 * 0.9, vol * p.puff * p.up, p.puffDur * 0.8, 'bandpass', p.q); if (p.crinkle) grain(ctx, out, tu + 0.01, r(p.crinkleF[0], p.crinkleF[1]), vol * p.crinkleVol * p.up, 0.003, 2); }
  }
  // Death: legs twitching and slowing, body segments hitting the floor head to tail, a dying rattle, a wet crack, air out.
  // p: { vol, thumps, thumpGap (s), thumpF, legs, legTime (s), legF [lo, hi], rattle (clicks), rattleF [lo, hi], wet, wetF, exhale }
  function centDie(ctx, out, t, v, p) {
    var vol = v * p.vol * rnd(0.06), i;
    for (i = 0; i < p.thumps; i++) thud(ctx, out, t + i * p.thumpGap * r(0.8, 1.2), p.thumpF * rnd(0.1), vol * (i ? 0.55 : 1) * r(0.8, 1), 0.12);
    clack(ctx, out, t, 1200 * rnd(0.1), vol * 0.4, 1);
    for (i = 0; i < p.legs; i++) { // twitching legs, slowing down (gaps grow) and fading
      var x = i / p.legs;
      grain(ctx, out, t + 0.04 + p.legTime * Math.pow(x, 1.8) * r(0.9, 1.1), r(p.legF[0], p.legF[1]), vol * 0.45 * (1 - 0.8 * x) * r(0.5, 1), 0.006, 2);
    }
    for (i = 0; i < (p.rattle || 0); i++) {
      var y = i / p.rattle;
      grain(ctx, out, t + 0.06 + 0.7 * y * r(0.95, 1.05), r(p.rattleF[0], p.rattleF[1]), vol * 0.5 * (1 - y), 0.004, 2.2);
    }
    if (p.wet) nz(ctx, out, t + 0.03, { type: 'lowpass', f: p.wetF * rnd(0.1), q: 2.5, vol: vol * p.wet, attack: 0.006, decay: 0.14 });
    if (p.exhale) sw(ctx, out, t + 0.12, 1800 * rnd(0.1), 600, vol * p.exhale, 0.9, 'bandpass', 0.8);
  }

  // ================= Leech L4 (2026-11-17): swimming, the grab, the bite while coiled, death =================
  // All noise: swirls, bubbles (narrow noise bands), clacks, grains (R309). Numbers [CLAUDE]; Laurent picks each by ear.
  // Swimming under the murk: one stroke of its body through the water, heard close by (the tell that one is near).
  // Hunting plays it faster and louder (CONFIG.leeches.game.sound). p.dull: everything through a low-pass (it is under water).
  // p: { vol, dull, dur, swirl, swirlF, slosh, sloshF [from, to], bubbles, bubbleF [lo, hi], bubble, paddle (leg strokes), paddleF [lo, hi] }
  function leechSwim(ctx, out, t, v, p) {
    var vol = v * p.vol * rnd(0.1), o = out, i;
    if (p.dull) { o = filt(ctx, 'lowpass', p.dull * rnd(0.08)); o.connect(out); }
    if (p.swirl) { var b = filt(ctx, 'lowpass', p.swirlF * rnd(0.12), 1.2); noiseSrc(ctx, t, t + p.dur + 0.1).connect(b); held(ctx, o, t, b, vol * p.swirl, p.dur * 0.35, 0.02, p.dur * 0.6); }
    if (p.slosh) sw(ctx, o, t + p.dur * 0.1, p.sloshF[0] * rnd(0.12), p.sloshF[1], vol * p.slosh, p.dur, 'bandpass', 1.4);
    for (i = 0; i < (p.bubbles || 0); i++) {
      var bf = r(p.bubbleF[0], p.bubbleF[1]);
      nz(ctx, o, t + r(0.02, p.dur), { type: 'bandpass', f: bf, f2: bf * r(1.4, 2.0), q: 7, vol: vol * p.bubble * r(0.4, 1), attack: 0.002, decay: r(0.02, 0.045) });
    }
    for (i = 0; i < (p.paddle || 0); i++) grain(ctx, o, t + (i + r(-0.3, 0.3)) * p.dur / p.paddle + 0.01, r(p.paddleF[0], p.paddleF[1]), vol * 0.5 * r(0.4, 1), 0.008, 1.6);
  }
  // The grab: it bursts up out of the water onto a leg, the scythes clamp shut, its body slaps round the shin and squeezes.
  // p: { vol, plunge, plungeF, surge, surgeF, surgeDur, drops, dropF [lo, hi], snap, snapF, slap, slapF, squeeze, squeezeF [from, to], squeezeDur }
  function leechGrab(ctx, out, t, v, p) {
    var vol = v * p.vol * rnd(0.08), i;
    if (p.plunge) { var pf = p.plungeF * rnd(0.1); nz(ctx, out, t, { type: 'bandpass', f: pf, f2: pf * 2.6, q: 2.2, vol: vol * p.plunge, attack: 0.003, decay: 0.08 }); }
    if (p.surge) { var b = filt(ctx, 'lowpass', p.surgeF * rnd(0.1), 0.9); noiseSrc(ctx, t, t + p.surgeDur + 0.1).connect(b); held(ctx, out, t + 0.005, b, vol * p.surge, p.surgeDur * 0.25, 0.01, p.surgeDur * 0.7); }
    for (i = 0; i < (p.drops || 0); i++) { var df = r(p.dropF[0], p.dropF[1]); nz(ctx, out, t + r(0.08, 0.45), { type: 'bandpass', f: df, f2: df * r(1.5, 2.1), q: 5, vol: vol * 0.25 * r(0.4, 1), attack: 0.002, decay: r(0.02, 0.05) }); }
    if (p.snap) { clack(ctx, out, t + 0.04, p.snapF * rnd(0.08), vol * p.snap, 0.4); clack(ctx, out, t + r(0.05, 0.06), p.snapF * 1.35 * rnd(0.08), vol * p.snap * 0.6, 0.2); }
    if (p.slap) { nz(ctx, out, t + 0.07, { type: 'lowpass', f: p.slapF * rnd(0.1), q: 2.5, vol: vol * p.slap, attack: 0.002, decay: 0.07 }); thud(ctx, out, t + 0.07, 110 * rnd(0.1), vol * p.slap * 0.5, 0.08); }
    if (p.squeeze) sw(ctx, out, t + 0.14, p.squeezeF[0] * rnd(0.1), p.squeezeF[1], vol * p.squeeze, p.squeezeDur, 'bandpass', 2.2);
  }
  // A bite while coiled round your leg: one every CONFIG.leeches.game.sound.biteEvery s, the 5 HP/s it does as sound.
  // A wet squelch, chewing crunches, a sucking pull, and the coil's plates creaking as it squeezes (a stick-slip train).
  // p: { vol, wet, wetF, chew, chewTime, chewF [lo, hi], suck, suckF [from, to], suckDur, creak (grains), creakTime, creakF [lo, hi], thump }
  function leechBite(ctx, out, t, v, p) {
    var vol = v * p.vol * rnd(0.08), i;
    if (p.wet) { nz(ctx, out, t, { type: 'lowpass', f: p.wetF * rnd(0.1), q: 3, vol: vol * p.wet, attack: 0.005, decay: 0.08 }); grain(ctx, out, t + r(0.03, 0.06), r(450, 850), vol * p.wet * 0.5, 0.03, 3); }
    for (i = 0; i < (p.chew || 0); i++) { var ct = t + 0.02 + (i + r(0, 0.6)) * p.chewTime / p.chew; grain(ctx, out, ct, r(p.chewF[0], p.chewF[1]), vol * 0.45 * (1 - 0.4 * i / p.chew), 0.006, 2); }
    if (p.suck) sw(ctx, out, t + 0.05, p.suckF[0] * rnd(0.1), p.suckF[1], vol * p.suck, p.suckDur, 'bandpass', 2);
    for (i = 0; i < (p.creak || 0); i++) { var x = i / p.creak; grain(ctx, out, t + 0.04 + x * p.creakTime * r(0.95, 1.05), r(p.creakF[0], p.creakF[1]) * (1 - 0.2 * x), vol * 0.35 * Math.sin(Math.PI * (0.1 + 0.8 * x)), 0.004, 2.2); }
    if (p.thump) thud(ctx, out, t, 95 * rnd(0.1), vol * p.thump, 0.07);
  }
  // Death: it thrashes in the water (splashes weakening), a shell crack, legs twitching, then it sinks (bubbles going deeper).
  // p: { vol, thrash (splashes), thrashTime, splashF, crack, crackF, legs, legTime, legF [lo, hi], wet, wetF, bubbles, bubbleTime, bubbleF [lo, hi], dull }
  function leechDie(ctx, out, t, v, p) {
    var vol = v * p.vol * rnd(0.06), i;
    for (i = 0; i < (p.thrash || 0); i++) {
      var x = i / p.thrash, at = t + p.thrashTime * Math.pow(x, 1.3) * r(0.9, 1.1), k = 1 - 0.7 * x, sf = p.splashF * rnd(0.15);
      nz(ctx, out, at, { type: 'bandpass', f: sf, f2: sf * 2.2, q: 2, vol: vol * k, attack: 0.003, decay: 0.07 });
      sw(ctx, out, at + 0.01, sf * 2.4, sf * 0.9, vol * 0.5 * k, 0.18, 'bandpass', 1.2);
    }
    if (p.crack) { clack(ctx, out, t, p.crackF * rnd(0.08), vol * p.crack, 0.6); grain(ctx, out, t + 0.006, r(1800, 3600), vol * p.crack * 0.5, 0.008, 2); }
    for (i = 0; i < (p.legs || 0); i++) { var y = i / p.legs; grain(ctx, out, t + 0.05 + p.legTime * Math.pow(y, 1.8) * r(0.9, 1.1), r(p.legF[0], p.legF[1]), vol * 0.35 * (1 - 0.8 * y) * r(0.5, 1), 0.006, 2); }
    if (p.wet) nz(ctx, out, t + 0.03, { type: 'lowpass', f: p.wetF * rnd(0.1), q: 2.5, vol: vol * p.wet, attack: 0.006, decay: 0.14 });
    var o = out; if (p.dull) { o = filt(ctx, 'lowpass', p.dull); o.connect(out); }
    for (i = 0; i < (p.bubbles || 0); i++) {
      var z = Math.pow(Math.random(), 0.8), bf = r(p.bubbleF[0], p.bubbleF[1]) * (1 - 0.45 * z); // deeper as it sinks
      nz(ctx, o, t + 0.25 + z * p.bubbleTime, { type: 'bandpass', f: bf, f2: bf * r(1.4, 1.9), q: 7, vol: vol * 0.3 * (1 - 0.6 * z) * r(0.4, 1), attack: 0.002, decay: r(0.025, 0.05) });
    }
  }

  // ================= Roach R4 (2026-11-17): the scuttle while it bolts, the burst when it dies =================
  // All noise: ticks, clacks, grains, scrapes (R309). Numbers [CLAUDE]; Laurent picks each by ear on the sound board.
  // The scuttle: one stretch of running (CONFIG.roaches.game.sound.runEvery s): its legs land three at a time (tripods),
  // each landing a little cluster of hard chitin ticks on the deck; optional claw scrapes, a shell rattle, a low body knock.
  // p: { vol, dur, steps, tapF [lo, hi], tap, spread (s within a tripod), scrape, scrapeF, rattle (grains), rattleF [lo, hi], knock, knockF }
  function roachRun(ctx, out, t, v, p) {
    var vol = v * p.vol * rnd(0.1), i, k;
    for (k = 0; k < p.steps; k++) {
      var ts = t + (k + r(-0.15, 0.15)) * p.dur / p.steps;
      for (i = 0; i < 3; i++) grain(ctx, out, ts + r(0, p.spread), r(p.tapF[0], p.tapF[1]), vol * p.tap * r(0.5, 1), r(0.003, 0.006), 2.2);
      if (p.knock) thud(ctx, out, ts, p.knockF * rnd(0.12), vol * p.knock * r(0.6, 1), 0.03);
    }
    if (p.scrape) for (k = 0; k < 2; k++) sw(ctx, out, t + k * p.dur * 0.45, p.scrapeF * rnd(0.12), p.scrapeF * 0.7, vol * p.scrape, p.dur * 0.4, 'bandpass', 1.8);
    for (i = 0; i < (p.rattle || 0); i++) grain(ctx, out, t + r(0, p.dur), r(p.rattleF[0], p.rattleF[1]), vol * 0.3 * r(0.4, 1), 0.002, 2.2);
  }
  // The burst (Laurent: "explode in a blast of green particles"): the shell cracks open, a wet pop and splatter, a spray
  // of droplets, then the chunks pattering down on the deck around it and a few drips.
  // p: { vol, crack, crackF, pop, popF, splat, splatF, squelch, squelchF [from, to], spray (grains), sprayF [lo, hi],
  //      patter (chunks landing), patterTime, patterF [lo, hi], drips, dripF [lo, hi] }
  function roachBurst(ctx, out, t, v, p) {
    var vol = v * p.vol * rnd(0.06), i;
    if (p.crack) { clack(ctx, out, t, p.crackF * rnd(0.08), vol * p.crack, 0.5); nz(ctx, out, t, { type: 'highpass', f: 2500, vol: vol * p.crack * 0.5, attack: 0.0005, decay: 0.02 }); }
    if (p.pop) { nz(ctx, out, t + 0.004, { type: 'lowpass', f: p.popF * rnd(0.1), q: 1.5, vol: vol * p.pop, attack: 0.002, decay: 0.05 }); thud(ctx, out, t + 0.004, 120 * rnd(0.1), vol * p.pop * 0.6, 0.06); }
    if (p.splat) nz(ctx, out, t + 0.01, { type: 'bandpass', f: p.splatF * rnd(0.12), q: 1.2, vol: vol * p.splat, attack: 0.003, decay: 0.16 });
    if (p.squelch) sw(ctx, out, t + 0.02, p.squelchF[0] * rnd(0.1), p.squelchF[1], vol * p.squelch, 0.28, 'bandpass', 2.4);
    for (i = 0; i < (p.spray || 0); i++) grain(ctx, out, t + 0.01 + Math.pow(Math.random(), 1.5) * 0.18, r(p.sprayF[0], p.sprayF[1]), vol * 0.35 * r(0.3, 1), r(0.004, 0.01), 1.8);
    for (i = 0; i < (p.patter || 0); i++) {
      var x = Math.random(), at = t + 0.18 + Math.pow(x, 1.4) * p.patterTime;
      grain(ctx, out, at, r(p.patterF[0], p.patterF[1]), vol * 0.4 * (1 - 0.7 * x) * r(0.4, 1), r(0.01, 0.025), 1.5);
    }
    for (i = 0; i < (p.drips || 0); i++) { var df = r(p.dripF[0], p.dripF[1]); nz(ctx, out, t + 0.4 + r(0, 0.9), { type: 'bandpass', f: df, f2: df * 1.6, q: 6, vol: vol * 0.18 * r(0.4, 1), attack: 0.002, decay: 0.03 }); }
  }

  // ================= Larvae V4 (2026-11-22): the crunch of an Astropod Larva crushed underfoot (R1210) =================
  // A 3 to 5 cm silverfish under a boot on a metal deck: the shell snaps, brittle bits crackle, maybe a tiny wet squish, maybe
  // the sole grinding it. All noise, clacks and grains (R309: no tones). Numbers [CLAUDE]; Laurent picks by ear on the sound board.
  // p: { vol, snap, snapF, crackle (grains), crackleTime, crackleF [lo, hi], squish, squishF, grind, grindF [from, to], grindDur, sole, soleF }
  function larvaCrunch(ctx, out, t, v, p) {
    var vol = v * p.vol * rnd(0.08), i;
    if (p.sole) nz(ctx, out, t, { type: 'lowpass', f: p.soleF * rnd(0.1), q: 1, vol: vol * p.sole, attack: 0.002, decay: 0.03 }); // the boot meets the deck
    if (p.snap) { clack(ctx, out, t + 0.004, p.snapF * rnd(0.1), vol * p.snap, 0); nz(ctx, out, t + 0.004, { type: 'highpass', f: 4500, vol: vol * p.snap * 0.5, attack: 0.0003, decay: 0.008 }); }
    for (i = 0; i < (p.crackle || 0); i++) {
      var x = Math.random(), at = t + 0.006 + Math.pow(x, 1.6) * p.crackleTime;
      grain(ctx, out, at, r(p.crackleF[0], p.crackleF[1]), vol * 0.45 * (1 - 0.6 * x) * r(0.4, 1), r(0.002, 0.006), 2);
    }
    if (p.squish) nz(ctx, out, t + 0.012, { type: 'bandpass', f: p.squishF * rnd(0.12), q: 1.6, vol: vol * p.squish, attack: 0.003, decay: 0.05 });
    if (p.grind) sw(ctx, out, t + 0.02, p.grindF[0] * rnd(0.1), p.grindF[1] * rnd(0.1), vol * p.grind, p.grindDur, 'bandpass', 2);
  }

  // ================= Egg Clusters E4 (2026-11-19): burst, crawl, grab, clinging bite, death, burnt eggs, the tick near a cluster =================
  // Built from the Centipede and Leech sounds, without the water and splashes (R839). All noise, clacks, grains (R309).
  // Numbers [CLAUDE]; Laurent picks each by ear on the sound board. Ranges and timing in CONFIG.eggClusters.game.sound.
  // The burst: the egg cases tear open (short wet rips sliding down), eggs pop one after another, goo squelches, the
  // case cracks, then the tiny Centipedes scrabble out over the hatch time (CONFIG.eggClusters.rules.hatchTime).
  // p: { vol, crack, crackF, tears, tearF [from, to], tearDur, pops, popF [lo, hi], popTime, goo, gooF, squelch,
  //      squelchF [from, to], legs (scrabble grains), legTime, legF [lo, hi] }
  function eggBurst(ctx, out, t, v, p) {
    var vol = v * p.vol * rnd(0.06), i;
    if (p.crack) clack(ctx, out, t, p.crackF * rnd(0.08), vol * p.crack, 0.3);
    for (i = 0; i < (p.tears || 0); i++) { var ta = t + 0.004 + i * p.tearDur * 0.55 * r(0.7, 1.2); sw(ctx, out, ta, p.tearF[0] * rnd(0.12), p.tearF[1] * rnd(0.12), vol * 0.6 * (1 - 0.35 * i / p.tears), p.tearDur * r(0.8, 1.2), 'bandpass', 1.8); }
    for (i = 0; i < (p.pops || 0); i++) {
      var pa = t + 0.01 + Math.pow(Math.random(), 1.3) * p.popTime, pf = r(p.popF[0], p.popF[1]), k = r(0.5, 1);
      nz(ctx, out, pa, { type: 'lowpass', f: pf, q: 2.5, vol: vol * 0.55 * k, attack: 0.001, decay: r(0.02, 0.04) });
      grain(ctx, out, pa + 0.002, pf * r(2.5, 4), vol * 0.3 * k, 0.004, 2);
    }
    if (p.goo) { nz(ctx, out, t + 0.02, { type: 'lowpass', f: p.gooF * rnd(0.1), q: 3, vol: vol * p.goo, attack: 0.006, decay: 0.12 }); thud(ctx, out, t + 0.01, 110 * rnd(0.1), vol * p.goo * 0.4, 0.06); }
    if (p.squelch) sw(ctx, out, t + 0.05, p.squelchF[0] * rnd(0.1), p.squelchF[1], vol * p.squelch, 0.3, 'bandpass', 2.4);
    for (i = 0; i < (p.legs || 0); i++) { var la = t + 0.08 + (i / p.legs) * p.legTime * r(0.85, 1.15); grain(ctx, out, la, r(p.legF[0], p.legF[1]), vol * 0.3 * r(0.4, 1), 0.003, 2); }
  }
  // The crawl: one ripple of tiny leg ticks (the Centipede skitter recipe, its p format: smaller, higher, quieter)
  function eggCrawl(ctx, out, t, v, p) { centSkitter(ctx, out, t, v, p); }
  // The grab: it scrambles up a leg (a quick run of tiny leg ticks), the mandibles snap shut, its body slaps on and
  // tightens (the Leech's clamp, no water). p: { vol, scrab (grains), scrabTime, scrabF [lo, hi], snap, snapF,
  // slap, slapF, squeeze, squeezeF [from, to], squeezeDur, chitter (clicks), chitterF [lo, hi] }
  function eggGrab(ctx, out, t, v, p) {
    var vol = v * p.vol * rnd(0.08), i, end = t + p.scrabTime;
    for (i = 0; i < (p.scrab || 0); i++) grain(ctx, out, t + (i + r(-0.3, 0.3)) * p.scrabTime / p.scrab, r(p.scrabF[0], p.scrabF[1]), vol * 0.4 * r(0.5, 1) * (0.5 + 0.5 * i / p.scrab), 0.003, 2);
    if (p.snap) { clack(ctx, out, end, p.snapF * rnd(0.08), vol * p.snap, 0.2); clack(ctx, out, end + r(0.006, 0.012), p.snapF * 1.3 * rnd(0.08), vol * p.snap * 0.55, 0.1); }
    if (p.slap) nz(ctx, out, end + 0.005, { type: 'lowpass', f: p.slapF * rnd(0.1), q: 2, vol: vol * p.slap, attack: 0.002, decay: 0.05 });
    if (p.squeeze) sw(ctx, out, end + 0.03, p.squeezeF[0] * rnd(0.1), p.squeezeF[1], vol * p.squeeze, p.squeezeDur, 'bandpass', 2.2);
    for (i = 0; i < (p.chitter || 0); i++) grain(ctx, out, end + 0.04 + i * 0.022 * r(0.8, 1.2), r(p.chitterF[0], p.chitterF[1]), vol * 0.35 * (1 - 0.5 * i / p.chitter), 0.004, 2.2);
  }
  // The bite while clinging: one every game.sound.biteEvery s per hatchling (the Leech bite recipe, its p format, no water)
  function eggBite(ctx, out, t, v, p) { leechBite(ctx, out, t, v, p); }
  // The death (the Centipede death recipe, its p format: one small body, a short leg twitch)
  function eggDie(ctx, out, t, v, p) { centDie(ctx, out, t, v, p); }
  // Burnt eggs: the flame catches (a soft rush), a frying hiss, eggs popping in the heat, a crackle of the case
  // charring that thins out over dur s. p: { vol, dur, rush, rushF, hiss, hissF, pops, popF [lo, hi], crackles (per s), crackF [lo, hi], steam }
  function eggBurn(ctx, out, t, v, p) {
    var vol = v * p.vol * rnd(0.06), dur = p.dur, i;
    if (p.rush) sw(ctx, out, t, p.rushF * 0.6 * rnd(0.1), p.rushF * rnd(0.1), vol * p.rush, 0.35, 'bandpass', 0.8);
    if (p.hiss) { var hb = filt(ctx, 'highpass', p.hissF * rnd(0.08), 0.7); noiseSrc(ctx, t, t + dur + 0.5).connect(hb); held(ctx, out, t + 0.05, hb, vol * p.hiss, 0.15, dur * 0.4, dur * 0.6); }
    for (i = 0; i < (p.pops || 0); i++) {
      var x = Math.pow(Math.random(), 1.4), pa = t + 0.1 + x * dur * 0.8, pf = r(p.popF[0], p.popF[1]);
      nz(ctx, out, pa, { type: 'lowpass', f: pf, q: 2, vol: vol * 0.5 * (1 - 0.5 * x) * r(0.5, 1), attack: 0.001, decay: 0.025 });
      clack(ctx, out, pa, pf * 3, vol * 0.2 * (1 - 0.5 * x), 0);
    }
    var nc = Math.round((p.crackles || 0) * dur);
    for (i = 0; i < nc; i++) { var y = Math.random(); grain(ctx, out, t + 0.05 + y * dur, r(p.crackF[0], p.crackF[1]), vol * 0.3 * (1 - 0.7 * y) * r(0.3, 1), r(0.002, 0.005), 2); }
    if (p.steam) nz(ctx, out, t + 0.15, { type: 'bandpass', f: 3200 * rnd(0.1), q: 0.8, vol: vol * p.steam, attack: 0.1, decay: dur * 0.5 });
  }
  // The faint tick near a whole cluster (plan: so you can find them by ear): one or two tiny wet clicks, a membrane
  // stretching. p: { vol, ticks, gap (s), tickF [lo, hi], wet, wetF, stretch, stretchF [from, to] }
  function eggTick(ctx, out, t, v, p) {
    var vol = v * p.vol * rnd(0.12), i;
    for (i = 0; i < (p.ticks || 0); i++) { var ta = t + i * p.gap * r(0.8, 1.2); grain(ctx, out, ta, r(p.tickF[0], p.tickF[1]), vol * r(0.6, 1), 0.004, 2.2); if (p.wet) nz(ctx, out, ta + 0.003, { type: 'lowpass', f: p.wetF * rnd(0.1), q: 3, vol: vol * p.wet * r(0.6, 1), attack: 0.002, decay: 0.03 }); }
    if (p.stretch) sw(ctx, out, t + 0.02, p.stretchF[0] * rnd(0.1), p.stretchF[1], vol * p.stretch, 0.25, 'bandpass', 2.2);
  }

  // ================= Weapon Overhaul (R371, 2026-11-16): bullet crack, hits by material, ricochet, whiz, fire selector =================
  // The supersonic crack layered on a Ballistic shot: a very short, hard snap, a bright crackle and one slap off the
  // ship's walls. All filtered noise (R309). p: { vol, f (snap Hz), snap (s), body, bodyF, slap (s), echo, grit }
  function crack(ctx, out, t, v, p) {
    var vol = v * p.vol * rnd(0.06);
    nz(ctx, out, t, { type: 'highpass', f: p.f * rnd(0.08), vol: vol, attack: 0.0002, decay: p.snap });
    nz(ctx, out, t, { type: 'bandpass', f: p.bodyF, q: 0.9, vol: vol * p.body, attack: 0.0003, decay: p.snap * 3 });
    for (var i = 0; i < p.crackle; i++) grain(ctx, out, t + r(0, 0.012), r(3500, 8000), vol * r(0.2, 0.5), 0.002, 3);
    if (p.echo) nz(ctx, out, t + p.slap * rnd(0.15), { type: 'bandpass', f: p.bodyF * 0.8, q: 1.2, vol: vol * p.echo, attack: 0.001, decay: 0.03 });
  }
  // A bullet landing. mat: 'metal' | 'wall' | 'door' (hard: a ping and a spray of grit), 'crate' (a dull thud and
  // splinters), 'pod' (an Astropod: chitin cracks, wet), 'pirate' (a muffled body hit), 'deck' (the floor plate)
  function bulletHit(ctx, out, t, v, p, mat) {
    var vol = v * p.vol * rnd(0.08);
    if (mat === 'crate') {
      thud(ctx, out, t, p.thudF, vol * p.thud, 0.09);
      nz(ctx, out, t, { type: 'bandpass', f: 900, q: 1, vol: vol * 0.7, attack: 0.0005, decay: 0.04 });
      for (var i = 0; i < p.splinters; i++) grain(ctx, out, t + r(0.005, 0.06), r(1200, 3500), vol * r(0.2, 0.5), 0.006, 2);
      return;
    }
    if (mat === 'pod') {
      for (var j = 0; j < p.crunch; j++) grain(ctx, out, t + r(0, 0.02), r(1500, 4000), vol * r(0.4, 0.9), 0.005, 4);
      sw(ctx, out, t + 0.004, 900, 260, vol * p.wet, 0.12, 'bandpass', 1.3);
      thud(ctx, out, t, p.thudF * 1.2, vol * 0.6, 0.07);
      return;
    }
    if (mat === 'pirate') {
      thud(ctx, out, t, p.thudF * 1.4, vol * p.thud, 0.08);
      nz(ctx, out, t, { type: 'lowpass', f: 700, vol: vol * 0.6, attack: 0.001, decay: 0.05 });
      sw(ctx, out, t + 0.005, 700, 300, vol * p.wet * 0.5, 0.09, 'bandpass', 1.2);
      return;
    }
    var k = mat === 'door' ? 0.8 : mat === 'deck' ? 0.65 : mat === 'wall' ? 0.9 : 1;
    clack(ctx, out, t, p.pingF * k * rnd(0.08), vol, 0.3);
    ring(ctx, out, t, p.ringF * k * rnd(0.05), vol * p.ring, p.ringDecay, [1, 2.31, 3.87, 5.6]);
    for (var g = 0; g < p.grit; g++) grain(ctx, out, t + Math.pow(Math.random(), 1.5) * 0.08, r(3000, 9000), vol * r(0.15, 0.4), 0.003, 3);
  }
  // A round glancing off metal: a narrow band of noise sliding down (a whine made of noise, not a tone, R309)
  function ricochet(ctx, out, t, v, p) {
    var vol = v * p.vol * rnd(0.1), f0 = p.f0 * rnd(0.2), d = p.dur * rnd(0.25);
    clack(ctx, out, t, 2600, vol * 0.5, 0);
    sw(ctx, out, t + 0.005, f0, f0 * p.drop, vol, d, 'bandpass', p.q);
    if (p.second) sw(ctx, out, t + 0.012, f0 * 1.5, f0 * 1.5 * p.drop, vol * p.second, d * 0.8, 'bandpass', p.q);
  }
  // A round flying past your head: a fast swelling hiss that falls in pitch, with a snap if it is supersonic
  function whiz(ctx, out, t, v, p) {
    var vol = v * p.vol * rnd(0.1);
    if (p.snap) nz(ctx, out, t, { type: 'highpass', f: 4000, vol: vol * p.snap, attack: 0.0002, decay: 0.004 });
    sw(ctx, out, t, p.f0 * rnd(0.1), p.f1, vol, p.dur, 'bandpass', p.q);
    nz(ctx, out, t + p.dur * 0.3, { type: 'highpass', f: 5000, vol: vol * p.air, attack: 0.01, decay: p.dur * 0.6 });
  }
  // The fire selector (Military Carbine): a stiff lever snapping over, two clacks
  function selector(ctx, out, t, v, p) {
    var vol = v * p.vol;
    clack(ctx, out, t, p.f, vol, 0.2); clack(ctx, out, t + p.gap, p.f * 0.75, vol * 0.8, 0.4);
  }


  // ---- 2026-11-17 Grenades (R446 to R454). No tones (R309): noise bursts, clacks, rough metal rings ----
  // The pin pulled: a gritty scrape of the pin through its hole, then the ring's small clink
  function pinPull(ctx, out, t, v, p) {
    var vol = v * p.vol;
    for (var i = 0; i < p.scrape; i++) grain(ctx, out, t + (i / p.scrape) * p.scrapeLen + r(0, 0.003), r(p.scrapeF * 0.7, p.scrapeF * 1.3), vol * r(0.3, 0.7), r(0.002, 0.005), 2);
    clack(ctx, out, t + p.scrapeLen, p.clickF, vol * 0.7, 0);
    ring(ctx, out, t + p.scrapeLen + 0.01, p.ringF, vol * p.ring, 0.09, [1, 2.71, 4.3]);
  }
  // The blast: a hard crack, a chest-deep boom that rolls off, and debris rattling down
  function blast(ctx, out, t, v, p) {
    var vol = v * p.vol;
    nz(ctx, out, t, { type: 'highpass', f: p.crackF, vol: vol * p.crack, attack: 0.0004, decay: 0.03 });
    nz(ctx, out, t, { type: 'bandpass', f: p.bodyF, q: 0.7, vol: vol, attack: 0.002, decay: p.bodyLen });
    nz(ctx, out, t, { type: 'lowpass', f: p.boomF, vol: vol * p.boom, attack: 0.004, decay: p.boomLen });
    nz(ctx, out, t + 0.04, { type: 'lowpass', f: p.boomF * 0.6, vol: vol * p.boom * 0.6, attack: 0.05, decay: p.boomLen * 1.6 });
    if (p.whoosh) nz(ctx, out, t + 0.01, { type: 'bandpass', f: 900, f2: 300, q: 0.6, vol: vol * p.whoosh, attack: 0.03, decay: 0.6 });
    for (var i = 0; i < p.debris; i++) grain(ctx, out, t + 0.08 + Math.pow(Math.random(), 1.6) * p.debrisLen, r(1500, 5200), vol * r(0.05, 0.18), r(0.004, 0.012), 2);
  }
  // Nails hitting the walls of the room (Laurent): many small hard metal hits, thick at first, thinning out over p.len s
  function nailRain(ctx, out, t, v, p) {
    var vol = v * p.vol;
    for (var i = 0; i < p.hits; i++) {
      var at = t + Math.pow(Math.random(), p.spread) * p.len, k = r(0.25, 1);
      clack(ctx, out, at, r(p.clickF * 0.7, p.clickF * 1.4), vol * k * 0.5, 0);
      if (Math.random() < p.ringShare) ring(ctx, out, at, r(p.ringF * 0.7, p.ringF * 1.5), vol * k * 0.25, r(0.04, 0.12), [1, 2.76, 5.4]);
    }
  }
  // The Noise Grenade (Laurent: "a flurry of different noises, like metal clings, gunshots, over a 2s duration")
  function noiseFlurry(ctx, out, t, v, p) {
    var vol = v * p.vol, n = p.hits, len = p.len;
    for (var i = 0; i < n; i++) {
      var at = t + (i / n) * len + r(0, len / n * 0.8), pick = Math.random();
      if (pick < p.shots) { // a gunshot-like crack and thump
        nz(ctx, out, at, { type: 'highpass', f: r(1800, 3200), vol: vol * r(0.7, 1), attack: 0.0004, decay: r(0.02, 0.05) });
        nz(ctx, out, at, { type: 'lowpass', f: r(300, 500), vol: vol * r(0.6, 0.9), attack: 0.002, decay: r(0.12, 0.25) });
      } else if (pick < p.shots + p.clings) ring(ctx, out, at, r(700, 2600), vol * r(0.3, 0.6), r(0.15, 0.4), [1, 2.76, 5.4, 8.93]); // a metal cling
      else clack(ctx, out, at, r(900, 2200), vol * r(0.5, 0.9), 0.4); // a hard clatter
    }
  }
  // ---- 2026-11-16 Smoking (R422 to R432): the red lighter, the cigarette, the cough. No tones (R309): noise, grains, clacks ----
  // Flint wheel: a fast rasp of grains (the wheel scraping the flint), a click, spark crackle; catch = the gas takes with a soft whump
  function lighterStrike(ctx, out, t, v, p, catches) {
    var vol = v * p.vol;
    for (var i = 0; i < p.rasp; i++) grain(ctx, out, t + (i / p.rasp) * p.raspLen + r(0, 0.004), r(p.raspF * 0.7, p.raspF * 1.3), vol * r(0.35, 0.8), r(0.002, 0.006), 2);
    clack(ctx, out, t + p.raspLen, p.clickF, vol * 0.6, 0);
    for (var j = 0; j < p.sparks; j++) nz(ctx, out, t + p.raspLen + r(0, 0.06), { type: 'highpass', f: r(4000, 7000), vol: vol * r(0.2, 0.5), attack: 0.0003, decay: r(0.002, 0.006) });
    if (catches) {
      var tc = t + p.raspLen + 0.02;
      nz(ctx, out, tc, { type: 'bandpass', f: p.whumpF, f2: p.whumpF * 0.6, q: 0.8, vol: vol * p.whump, attack: 0.025, decay: 0.22 });
      nz(ctx, out, tc, { type: 'lowpass', f: 260, vol: vol * p.whump * 0.6, attack: 0.01, decay: 0.12 });
      nz(ctx, out, tc + 0.05, { type: 'highpass', f: 2600, vol: vol * p.hiss, attack: 0.08, decay: p.hissLen });
    }
  }
  // Thumb off the gas lever: a light plastic snap and the flame dying
  function lighterOff(ctx, out, t, v, p) {
    var vol = v * p.vol;
    clack(ctx, out, t, p.clickF, vol, 0.2);
    nz(ctx, out, t, { type: 'bandpass', f: 900, f2: 400, q: 0.9, vol: vol * 0.4, attack: 0.004, decay: 0.09 });
  }
  // The paper takes: a short draw of breath through it and the tobacco crackling alight
  function cigLight(ctx, out, t, v, p) {
    var vol = v * p.vol;
    nz(ctx, out, t, { type: 'bandpass', f: p.breathF, q: 0.9, vol: vol * p.breath, attack: 0.12, decay: 0.35 });
    for (var i = 0; i < p.crackles; i++) grain(ctx, out, t + Math.pow(Math.random(), 0.7) * 0.5, r(2200, 5200), vol * r(0.2, 0.7), r(0.002, 0.007), 3);
  }
  // A drag: air pulled through the cigarette (a soft airy swell) with the tobacco crackling at the tip
  function cigDrag(ctx, out, t, v, p) {
    var vol = v * p.vol, src = noiseSrc(ctx, t, t + p.len), bp = filt(ctx, 'bandpass', p.breathF, 0.8);
    src.connect(bp); held(ctx, out, t, bp, vol * p.breath, 0.25, p.len - 0.45, 0.2);
    for (var i = 0; i < p.crackles; i++) grain(ctx, out, t + 0.1 + Math.random() * (p.len - 0.2), r(2500, 6000), vol * r(0.15, 0.5), r(0.002, 0.006), 3);
  }
  // Exhale: a long breath out, falling in pitch; len = the drag's length (s), a longer drag, a longer breath
  function exhale(ctx, out, t, v, p, len) {
    var vol = v * p.vol, d = p.base + p.perS * (len || 0.6);
    nz(ctx, out, t, { type: 'bandpass', f: p.breathF, f2: p.breathF * 0.55, q: 0.7, vol: vol, attack: 0.06, decay: d });
    nz(ctx, out, t, { type: 'lowpass', f: 500, vol: vol * p.chest, attack: 0.05, decay: d * 0.7 });
  }
  // Cough (R427): a gasp, then hacks at CONFIG.smoking.coughShake.kicks (they match the screen shake): each a hard burst from the
  // throat, a chest thump and a rasp of grit
  function cough(ctx, out, t, v, p) {
    var vol = v * p.vol, kicks = (typeof CONFIG !== 'undefined' && CONFIG.smoking) ? CONFIG.smoking.coughShake.kicks : [0.35, 0.75, 1.15];
    nz(ctx, out, t, { type: 'bandpass', f: 1800, q: 0.9, vol: vol * 0.35, attack: 0.04, decay: 0.15 }); // the catch of breath
    kicks.forEach(function (k, i) {
      var a = t + k, s = i === 0 ? 1 : r(0.7, 0.95);
      nz(ctx, out, a, { type: 'bandpass', f: p.hackF * r(0.85, 1.15), f2: p.hackF * 0.6, q: 1.1, vol: vol * s, attack: 0.004, decay: p.hackLen });
      thud(ctx, out, a, p.chestF, vol * s * p.chest, 0.14);
      for (var j = 0; j < p.rasp; j++) grain(ctx, out, a + r(0, p.hackLen), r(600, 1600), vol * s * r(0.2, 0.5), r(0.004, 0.012), 1.5);
    });
    var last = t + kicks[kicks.length - 1] + 0.25;
    nz(ctx, out, last, { type: 'bandpass', f: 900, f2: 500, q: 0.7, vol: vol * 0.3, attack: 0.05, decay: 0.5 }); // a rough breath after
  }
  // The butt flicked away: a finger snap on paper and a small tumble
  function cigFlick(ctx, out, t, v, p) {
    var vol = v * p.vol;
    nz(ctx, out, t, { type: 'bandpass', f: 2600, q: 1.5, vol: vol, attack: 0.0004, decay: 0.012 });
    sw(ctx, out, t + 0.01, 1800, 900, vol * 0.25, 0.15);
    grain(ctx, out, t + 0.35, 3000, vol * 0.4, 0.004, 3);
  }

  // ================= 2026-11-25 Smoke Sensitive mode: the candy bar (R309: noise grains, thuds, no tones) =================
  // The wrapper: plastic crinkles while the fingers find the end, then the tear (a ripping band of noise sliding up) at tearAt s
  function candyOpen(ctx, out, t, v, p, x, tearAt) {
    var vol = v * p.vol * rnd(0.08), ta = t + (tearAt != null ? tearAt : p.tearAt);
    for (var i = 0; i < p.crinkles; i++) grain(ctx, out, t + Math.pow(Math.random(), 0.8) * p.len, r(p.crinkleF[0], p.crinkleF[1]), vol * r(0.15, 0.6), r(0.002, 0.006), 3);
    nz(ctx, out, ta, { type: 'bandpass', f: p.tearF * 0.6, f2: p.tearF * 1.4, q: 1.3, vol: vol * 0.9, attack: 0.01, decay: p.tearLen });
    for (var j = 0; j < 10; j++) grain(ctx, out, ta + Math.random() * p.tearLen, r(2500, 7000), vol * r(0.2, 0.6), r(0.001, 0.004), 3); // the plastic giving way
    for (var k = 0; k < 6; k++) grain(ctx, out, ta + p.tearLen + Math.random() * 0.25, r(3000, 7500), vol * r(0.1, 0.3), r(0.002, 0.005), 3); // a last crinkle
  }
  // A bite: the teeth snapping a piece off (a short sharp crack), a crunch of grains, a jaw thud
  function candyBite(ctx, out, t, v, p) {
    var vol = v * p.vol * rnd(0.12);
    nz(ctx, out, t, { type: 'bandpass', f: p.snapF * rnd(0.12), q: 1.6, vol: vol, attack: 0.0006, decay: 0.03 });
    for (var i = 0; i < p.crunch; i++) grain(ctx, out, t + Math.pow(Math.random(), 1.5) * 0.1, r(p.crunchF[0], p.crunchF[1]), vol * r(0.3, 0.8), r(0.003, 0.01), 2);
    thud(ctx, out, t + 0.01, p.jawF * rnd(0.1), vol * 0.5, 0.06);
  }
  // A chew: the jaw closing (a soft thud), grains between the teeth, a little wet click
  function candyMunch(ctx, out, t, v, p) {
    var vol = v * p.vol * rnd(0.15);
    thud(ctx, out, t, p.jawF * rnd(0.12), vol * 0.6, 0.05);
    for (var i = 0; i < p.grains; i++) grain(ctx, out, t + Math.random() * 0.09, r(p.grainF[0], p.grainF[1]), vol * r(0.25, 0.7), r(0.003, 0.009), 2);
    if (p.wet > 0) nz(ctx, out, t + 0.03, { type: 'bandpass', f: p.wetF * rnd(0.2), q: 3, vol: vol * p.wet, attack: 0.003, decay: 0.05 });
  }
  // The swallow: the throat closing (a low knock) and a thick wet click
  function candySwallow(ctx, out, t, v, p) {
    var vol = v * p.vol * rnd(0.1);
    thud(ctx, out, t, p.throatF * rnd(0.1), vol, 0.1);
    nz(ctx, out, t + 0.035, { type: 'bandpass', f: p.wetF * rnd(0.15), f2: p.wetF * 1.4, q: 3, vol: vol * p.wet, attack: 0.002, decay: 0.06 });
    nz(ctx, out, t + 0.08, { type: 'lowpass', f: 600, vol: vol * 0.3, attack: 0.01, decay: 0.12 });
  }
  // The empty wrapper crumpled in the fist, then a small whoosh as it is thrown
  function candyToss(ctx, out, t, v, p) {
    var vol = v * p.vol;
    for (var i = 0; i < p.crinkles; i++) grain(ctx, out, t + Math.random() * p.len, r(2500, 7500), vol * r(0.4, 1), r(0.002, 0.006), 3);
    sw(ctx, out, t + p.len, 1500, 800, vol * 0.4, 0.15);
  }

  // ================= 2026-11-21 Epsis Cola: the tab, swallows, the toss, the can landing (R309: noise and resonators only) =================
  // The tab: a sharp aluminium crack (the score giving), the gas rushing out (a falling hiss) and fizz popping in the can
  function canOpen(ctx, out, t, v, p) {
    var vol = v * p.vol * rnd(0.06);
    clack(ctx, out, t, p.crackF * rnd(0.08), vol, 0.15);
    ring(ctx, out, t + 0.002, p.crackF * 1.6, vol * 0.18, 0.03, [1, 2.3, 4.1]);
    nz(ctx, out, t + 0.004, { type: 'bandpass', f: p.hissF, f2: p.hissF * 0.55, q: 0.8, vol: vol * 0.75, attack: 0.003, decay: p.hissLen });
    nz(ctx, out, t + 0.004, { type: 'highpass', f: 7000, vol: vol * 0.3, attack: 0.002, decay: p.hissLen * 0.5 });
    for (var i = 0; i < p.fizz; i++) grain(ctx, out, t + 0.05 + Math.pow(Math.random(), 0.8) * (p.hissLen + 0.4), r(3500, 8000), vol * r(0.05, 0.22), r(0.001, 0.004), 2);
  }
  // 2026-11-21 (variation B, the twist cap): the cap turning on the can, then (canOpen's seal variants) it releasing. A ratchet of polymer
  // clacks on the knurls over p.len s, getting a little faster, with grit rubbing between them and a creak of polymer on aluminium
  function canTwist(ctx, out, t, v, p) {
    var vol = v * p.vol * rnd(0.05), n = p.clicks, at = t, gap = p.len / n * 1.35;
    nz(ctx, out, t, { type: 'bandpass', f: p.gritF, f2: p.gritF * 0.7, q: 1.4, vol: vol * 0.32, attack: 0.04, decay: p.len });           // the grit of polymer rubbing the rim
    nz(ctx, out, t + 0.02, { type: 'bandpass', f: p.creakF * rnd(0.1), f2: p.creakF * 0.8, q: 5, vol: vol * 0.16, attack: 0.06, decay: p.len * 0.8 }); // a creak
    for (var i = 0; i < n; i++) {
      var k = 0.6 + 0.4 * Math.sin(Math.PI * (i + 0.5) / n); // loudest in the middle of the turn
      clack(ctx, out, at, p.clickF * rnd(0.12), vol * k * 0.85, 0.12);
      thud(ctx, out, at, 420 * rnd(0.1), vol * k * 0.22, 0.03);
      at += gap * (1 - 0.35 * i / n) * r(0.85, 1.15);
    }
  }
  // A swallow: the throat closing (a soft low knock), a wet click of liquid and a little fizz
  function gulp(ctx, out, t, v, p) {
    var vol = v * p.vol * rnd(0.1);
    thud(ctx, out, t, p.throatF * rnd(0.1), vol, 0.09);
    nz(ctx, out, t + 0.03, { type: 'bandpass', f: p.wetF * rnd(0.15), f2: p.wetF * 1.5, q: 3, vol: vol * p.wet, attack: 0.002, decay: 0.05 });
    nz(ctx, out, t + 0.07, { type: 'bandpass', f: p.wetF * 0.7, q: 1.2, vol: vol * 0.3, attack: 0.01, decay: 0.12 });
    for (var i = 0; i < p.fizz; i++) grain(ctx, out, t + r(0, 0.3), r(4000, 8000), vol * r(0.03, 0.1), r(0.001, 0.003), 2);
  }
  // The can leaving the hand: a short whoosh
  function canToss(ctx, out, t, v, p) { sw(ctx, out, t, 1400, 700, v * p.vol, 0.18); }
  // The empty can landing: thin aluminium bounces (each quieter and closer together), then a short roll
  function canClatter(ctx, out, t, v, p) {
    var vol = v * p.vol, at = t, gap = 0.16;
    for (var i = 0; i < p.bounces; i++) {
      var k = Math.pow(p.k || 0.55, i), f = p.ringF * rnd(0.12);
      nz(ctx, out, at, { type: 'highpass', f: 2500, vol: vol * k * 0.6, attack: 0.0003, decay: 0.008 });
      ring(ctx, out, at, f, vol * k * 0.5, 0.12, [1, 1.47, 2.83, 4.6]);
      at += gap * r(0.7, 1.1); gap *= 0.62;
    }
    var rl = p.roll; if (rl > 0) {
      var s = noiseSrc(ctx, at, at + rl), b = filt(ctx, 'bandpass', p.ringF * 0.9, 6), m = ctx.createGain();
      m.gain.setValueAtTime(1, at); for (var x = at; x < at + rl; x += 0.035) m.gain.linearRampToValueAtTime(0.3 + 0.7 * Math.random(), x);
      s.connect(b); b.connect(m); held(ctx, out, at, m, vol * 0.25, 0.02, rl * 0.6, rl * 0.4);
    }
  }

  // ================= 2026-11-23 (Laurent): a Pirate in the room next to yours =================
  // All struck-metal resonators, noise knocks and scrapes (R309: no clean tones); every call rolls its own object, so no two match.
  // Pirate footstep: the heavy boot (step) plus the hull plate ringing under it and a short echo off the metal walls.
  // p: the step numbers (thudF ... toeGap) + hullF / hull / hullDecay (the deck plate), echo (level) / echoGap (s)
  function pirateStep(ctx, out, t, v, p) {
    step(ctx, out, t, v, p);
    var vol = v * p.vol * rnd(0.1), hf = p.hullF * rnd(0.08);
    ring(ctx, out, t, hf, vol * p.hull, p.hullDecay, [1, 1.58, 2.33, 3.7]);
    thud(ctx, out, t + p.echoGap * rnd(0.15), p.thudF * 0.9, vol * p.echo, p.thud * 1.3);
    ring(ctx, out, t + p.echoGap * 1.9 * rnd(0.15), hf * 1.1, vol * p.hull * p.echo * 0.6, p.hullDecay * 0.8, [1, 1.58, 2.33]);
  }
  // Something dropped: one of p.kinds at random (or x.kind): 'can', 'tool', 'pipe', 'plate', 'parts', 'case', 'polymer'.
  // Size, pitch, bounces and roll are rolled each time. p: { vol, kinds }
  var CLATTER = {
    can:     { f: [1300, 2400], ratios: [1, 1.47, 2.83, 4.6], decay: [0.08, 0.14], bounces: [2, 4], k: 0.6, gap: 0.15, knock: 0.15, roll: [0, 0.5], rollQ: 6, click: 0.25 },
    tool:    { f: [650, 1300],  ratios: [1, 2.76, 5.4, 8.93], decay: [0.2, 0.4],  bounces: [2, 3], k: 0.45, gap: 0.12, knock: 0.4, roll: [0, 0], click: 0.25 },
    pipe:    { f: [380, 800],   ratios: [1, 2.76, 5.4],       decay: [0.4, 0.8],  bounces: [2, 4], k: 0.55, gap: 0.2, knock: 0.35, roll: [0.4, 1.0], rollQ: 9, click: 0.3 },
    plate:   { f: [140, 320],   ratios: [1, 1.58, 2.33, 3.7, 4.9], decay: [0.35, 0.7], bounces: [1, 2], k: 0.4, gap: 0.09, knock: 0.9, roll: [0, 0], click: 0.2, wobble: true },
    parts:   { f: [1800, 3600], ratios: [1, 2.4, 3.9],        decay: [0.02, 0.05], bounces: [7, 14], k: 0.88, gap: 0.035, knock: 0.1, roll: [0, 0], click: 0.25, scatter: true },
    case:    { f: [300, 600],   ratios: [1, 2.1, 3.4],        decay: [0.06, 0.12], bounces: [1, 2], k: 0.35, gap: 0.1, knock: 1.0, roll: [0, 0], click: 0.3, rattle: true },
    polymer: { f: [500, 1000],  ratios: [1, 2.2],             decay: [0.02, 0.04], bounces: [2, 4], k: 0.55, gap: 0.13, knock: 0.7, roll: [0, 0.3], rollQ: 3, click: 0.25 }
  };
  function clatter(ctx, out, t, v, p, x) {
    var kinds = p.kinds || Object.keys(CLATTER), kind = (x && x.kind) || kinds[Math.floor(Math.random() * kinds.length)], c = CLATTER[kind] || CLATTER.can;
    var vol = v * p.vol * r(0.75, 1.1), f = r(c.f[0], c.f[1]), dec = r(c.decay[0], c.decay[1]), n = Math.round(r(c.bounces[0], c.bounces[1] + 0.99) - 0.49);
    var at = t, gap = c.gap * r(0.8, 1.3), k = 1;
    for (var i = 0; i < n; i++) {
      var fi = f * rnd(c.scatter ? 0.35 : 0.04);
      nz(ctx, out, at, { type: 'highpass', f: Math.min(fi * 1.6, 9000), vol: vol * k * c.click, attack: 0.0003, decay: 0.006 });
      if (c.knock) thud(ctx, out, at, i ? 140 : 110, vol * k * c.knock * 0.6, 0.05);
      ring(ctx, out, at, fi, vol * k * 0.45, dec * (c.scatter ? r(0.5, 1.5) : 1), c.ratios);
      if (c.wobble && i === 0) sw(ctx, out, at + 0.01, f * 1.4, f * 0.8, vol * 0.25, dec * 1.2, 'bandpass', 4);
      if (c.rattle && i === 0) for (var j = 0; j < 6; j++) grain(ctx, out, at + 0.02 + r(0, 0.12), r(1500, 3800), vol * 0.25 * r(0.4, 1), 0.006, 2);
      at += gap * r(0.7, 1.15) * (c.scatter ? r(0.3, 1.8) : 1); gap *= c.scatter ? 0.97 : 0.62; k *= c.k * r(0.85, 1.1);
    }
    var rl = r(c.roll[0], c.roll[1]); if (rl > 0.08) {
      var s = noiseSrc(ctx, at, at + rl), b = filt(ctx, 'bandpass', f * 0.9, c.rollQ || 6), m = ctx.createGain();
      m.gain.setValueAtTime(1, at); for (var y = at; y < at + rl; y += 0.035) m.gain.linearRampToValueAtTime(0.3 + 0.7 * Math.random(), y);
      s.connect(b); b.connect(m); held(ctx, out, at, m, vol * 0.2, 0.02, rl * 0.6, rl * 0.4);
    }
    return kind;
  }
  // A boot or a gun knocking into furniture: one of p.kinds at random (or x.kind): 'kick' (boot into a metal cabinet: a dull boom,
  // the panel ringing, what is inside rattling), 'gun' (the barrel or stock knocking a shelf edge: a hard clack, a higher ring),
  // 'shoulder' (bumping a locker: a soft boom and the door shaking in its frame), 'scuff' (debris kicked along the deck: a scrape,
  // then it skids into something). p: { vol, kinds }
  function bump(ctx, out, t, v, p, x) {
    var kinds = p.kinds || ['kick', 'gun', 'shoulder', 'scuff'], kind = (x && x.kind) || kinds[Math.floor(Math.random() * kinds.length)];
    var vol = v * p.vol * r(0.75, 1.1), f;
    if (kind === 'kick') {
      f = r(110, 220); thud(ctx, out, t, r(70, 100), vol, 0.12); ring(ctx, out, t, f, vol * 0.5, r(0.25, 0.5), [1, 1.58, 2.33, 3.7]);
      for (var i = 0; i < 5; i++) grain(ctx, out, t + 0.03 + r(0, 0.15), r(1200, 3500), vol * 0.2 * r(0.4, 1), 0.006, 2);
    } else if (kind === 'gun') {
      f = r(700, 1500); clack(ctx, out, t, f, vol * 0.3, 0.4); ring(ctx, out, t, f * 0.6, vol * 0.3, r(0.15, 0.3), [1, 2.76, 5.4]);
      if (Math.random() < 0.5) clack(ctx, out, t + r(0.08, 0.18), f * 1.2, vol * 0.15, 0);  // the sling buckle following
    } else if (kind === 'shoulder') {
      f = r(90, 160); thud(ctx, out, t, r(55, 80), vol * 0.9, 0.18); ring(ctx, out, t, f, vol * 0.35, r(0.3, 0.6), [1, 1.58, 2.33]);
      var at = t + 0.04; for (var j = 0; j < 4; j++) { clack(ctx, out, at, r(500, 900), vol * 0.25 * (1 - j * 0.2), 0.2); at += r(0.04, 0.07); } // the door rattling in its frame
    } else {
      sw(ctx, out, t, r(1800, 2600), r(900, 1400), vol * 0.35, r(0.18, 0.32), 'bandpass', 1.4);
      clatter(ctx, out, t + r(0.2, 0.35), v * 0.8, { vol: p.vol, kinds: ['can', 'polymer', 'parts'] });
    }
    return kind;
  }

  // 2026-11-24 (Laurent): a walkie-talkie (CONFIG.audio.foley.radio, CONFIG.pirates.radio). x: { kind, len }: 'blip' (the squelch
  // opens, crackles and shuts), 'key' (its own Pirate keying up: a click and the squelch), 'call' (the squelch held open len s under
  // the garbled talk Sfx.radio lays on top, then shut). Band-limited noise and crackle grains (R309: no clean tones).
  function radio(ctx, out, t, v, p, x) {
    var kind = (x && x.kind) || 'blip', len = (x && x.len) || 0, vol = v * p.vol * r(0.85, 1.1), i;
    if (kind === 'key') clack(ctx, out, t, r(1800, 2600), vol * 0.35, 0.2); // the push-to-talk button
    var t0 = kind === 'key' ? t + 0.03 : t;
    // the squelch opening: a bright hiss burst in the radio's band
    nz(ctx, out, t0, { type: 'bandpass', f: p.openF * rnd(0.08), q: p.openQ, vol: vol * 0.9, attack: 0.002, decay: p.open });
    var body = kind === 'call' ? len : kind === 'key' ? 0.12 : r(0.12, 0.3);
    // the carrier hiss held under it, wandering
    var s = noiseSrc(ctx, t0, t0 + body + 0.05), b = filt(ctx, 'bandpass', (p.band[0] + p.band[1]) / 2, 0.9), m = ctx.createGain();
    m.gain.setValueAtTime(1, t0); for (var y = t0; y < t0 + body; y += 0.04) m.gain.linearRampToValueAtTime(0.4 + 0.6 * Math.random(), y);
    s.connect(b); b.connect(m); held(ctx, out, t0, m, vol * (kind === 'call' ? 0.12 : 0.22), 0.01, Math.max(0.01, body - 0.02), 0.03);
    var n = Math.round(p.crackle * (kind === 'call' ? 1 + len : 1));
    for (i = 0; i < n; i++) grain(ctx, out, t0 + r(0, body + 0.05), r(p.crackleF[0], p.crackleF[1]), vol * r(0.2, 0.6), r(0.003, 0.009), 2);
    // the squelch shutting: a short falling hiss tail
    var tc = t0 + body + 0.04;
    sw(ctx, out, tc, p.closeF * rnd(0.08), p.closeF * 0.45, vol * 0.7, p.close, 'bandpass', 1.6);
    nz(ctx, out, tc, { type: 'highpass', f: 2500, vol: vol * 0.25, attack: 0.0005, decay: 0.01 });
    return tc + p.close;
  }
  // ================= F5 (2026-11-18, floor-links-build-plan.md): the elevator, the shaft, the ledge grab, falls =================
  // All filtered noise and struck-metal resonators (R309): no clean tones. Three variants each in CONFIG.audio.foley; Laurent picks by ear.
  // A sustained noise band of `dur` s whose loudness wanders (sway: changes per second, depth 0..1), for rumbles and tracks
  function band(ctx, out, t, dur, type, f, q, vol, sway, depth, attack, release) {
    var end = t + dur, s = noiseSrc(ctx, t, end), b = filt(ctx, type, f, q), m = ctx.createGain();
    m.gain.setValueAtTime(1, t);
    if (sway && depth) for (var x = t; x < end; x += 1 / (sway * r(0.6, 1.4))) m.gain.linearRampToValueAtTime(1 - depth * Math.random(), x);
    s.connect(b); b.connect(m);
    held(ctx, out, t, m, vol, attack || 0.05, Math.max(0.01, dur - (attack || 0.05) - (release || 0.1)), release || 0.1);
    return b;
  }
  // The car doors (x: 'open' | 'close', dur: s the panels move). Open: a latch, the panels running on their track, a stop.
  // Close: the same run, then the panels meeting (a heavy thud and a ring).
  function elevDoor(ctx, out, t, v, p, x, dur) {
    dur = dur || 1; var vol = v * p.vol * rnd(0.06), end = t + dur, closing = x === 'close';
    // 2026-11-18 (Laurent, R642 C): opening and closing not on the same pitch: every band and resonance x openPitch / closePitch
    var k = (closing ? p.closePitch : p.openPitch) || 1; k *= rnd(0.03);
    p = { vol: p.vol, latch: p.latch, latchF: p.latchF * k, hiss: p.hiss, hissLen: p.hissLen, trackF: p.trackF * k, track: p.track, trackSway: p.trackSway,
      rumble: p.rumble, rumbleF: p.rumbleF * k, motor: p.motor, motorF: p.motorF * k, rattle: p.rattle, rattleF: [p.rattleF[0] * k, p.rattleF[1] * k],
      meet: p.meet, meetF: p.meetF * k, ring: p.ring, ringF: p.ringF * k, ringDecay: p.ringDecay, stop: p.stop };
    if (p.latch) clack(ctx, out, t, p.latchF, vol * p.latch, 1);
    if (p.hiss) nz(ctx, out, t + 0.02, { type: 'highpass', f: 2600, f2: 1500, vol: vol * p.hiss, attack: 0.01, decay: p.hissLen });
    band(ctx, out, t + 0.03, dur - 0.03, 'bandpass', p.trackF, 0.9, vol * p.track, p.trackSway, 0.5, 0.08, 0.06);
    if (p.rumble) band(ctx, out, t + 0.03, dur - 0.03, 'lowpass', p.rumbleF, 1, vol * p.rumble, 6, 0.4, 0.1, 0.08);
    if (p.motor) {
      var m = ctx.createOscillator(); m.type = 'sawtooth'; m.frequency.setValueAtTime(p.motorF, t); m.frequency.linearRampToValueAtTime(p.motorF * 1.2, t + dur * 0.5); m.frequency.linearRampToValueAtTime(p.motorF * 0.85, end);
      var ml = filt(ctx, 'lowpass', p.motorF * 3, 1); m.connect(ml); m.start(t); m.stop(end + 0.1); held(ctx, out, t + 0.04, ml, vol * p.motor, 0.08, dur - 0.2, 0.1);
    }
    var n = Math.round((p.rattle || 0) * dur);
    for (var i = 0; i < n; i++) { var a = t + r(0.05, dur - 0.05), f = r(p.rattleF[0], p.rattleF[1]); grain(ctx, out, a, f, vol * r(0.3, 1) * 0.5, r(0.004, 0.012), 2); if (Math.random() < 0.3) ring(ctx, out, a, f * 0.35, vol * 0.08, 0.06); }
    if (closing) {
      thud(ctx, out, end - 0.01, p.meetF, vol * p.meet, 0.22);
      clack(ctx, out, end - 0.01, 700, vol * p.meet * 0.6, 1.4);
      ring(ctx, out, end - 0.01, p.ringF, vol * p.ring, p.ringDecay);
      for (var j = 0; j < 5; j++) grain(ctx, out, end + r(0, 0.06), r(1500, 4000), vol * 0.2, 0.004, 2);
    } else {
      nz(ctx, out, end - 0.02, { type: 'lowpass', f: 300, vol: vol * p.stop, attack: 0.002, decay: 0.12 });
      ring(ctx, out, end - 0.02, p.ringF * 1.2, vol * p.ring * 0.5, p.ringDecay * 0.6);
    }
  }
  // The ride (dur: s, with the doors shut): a start clunk, the car running in its shaft (rumble, cable joints ticking past, the cage
  // swaying, metal groaning), slowing at the end. The arrival is its own cue (elevArrive).
  function elevRide(ctx, out, t, v, p, dur) {
    dur = dur || 4; var vol = v * p.vol * rnd(0.05), end = t + dur;
    clack(ctx, out, t, p.startF, vol * p.start, 2); thud(ctx, out, t, 55, vol * p.start, 0.3); ring(ctx, out, t, p.startRing, vol * p.start * 0.3, 0.5);
    var rb = band(ctx, out, t + 0.1, dur - 0.1, 'lowpass', p.rumbleF, 1.2, vol * p.rumble, p.sway, p.swayDepth, 0.5, 0.7);
    rb.frequency.setValueAtTime(p.rumbleF * 0.7, t + 0.1); rb.frequency.linearRampToValueAtTime(p.rumbleF, t + 0.9); rb.frequency.setValueAtTime(p.rumbleF, end - 0.8); rb.frequency.linearRampToValueAtTime(p.rumbleF * 0.6, end);
    if (p.scrape) band(ctx, out, t + 0.2, dur - 0.3, 'bandpass', p.scrapeF, 1.4, vol * p.scrape, 9, 0.7, 0.4, 0.5);
    if (p.motor) {
      var m = ctx.createOscillator(); m.type = 'sawtooth'; m.frequency.setValueAtTime(p.motorF * 0.6, t); m.frequency.linearRampToValueAtTime(p.motorF, t + 0.8); m.frequency.setValueAtTime(p.motorF, end - 0.8); m.frequency.linearRampToValueAtTime(p.motorF * 0.5, end);
      var ml = filt(ctx, 'lowpass', p.motorF * 2.5, 1); m.connect(ml); m.start(t); m.stop(end + 0.1); held(ctx, out, t + 0.05, ml, vol * p.motor, 0.5, dur - 1.2, 0.6);
    }
    for (var x = t + 0.6; p.ticks > 0 && x < end - 0.5; x += 1 / (p.ticks * r(0.85, 1.15))) { // cable joints, strongest at full speed (none when ticks is 0)
      var k = Math.min(1, (x - t) / 1, (end - x) / 1); clack(ctx, out, x, p.tickF * rnd(0.1), vol * p.tick * k, 0.4);
    }
    for (var i = 0; i < p.creaks; i++) { // metal groaning: a narrow band sliding a little
      var a = t + r(0.4, dur - 0.6), len = r(0.25, 0.6), f = r(p.creakF[0], p.creakF[1]);
      nz(ctx, out, a, { type: 'bandpass', f: f, f2: f * r(0.75, 1.25), q: 14, vol: vol * p.creak, attack: len * 0.4, decay: len * 0.6 });
    }
    for (var j = 0; j < Math.round(p.shudders * dur); j++) { var b = t + r(0.5, dur - 0.4); thud(ctx, out, b, 60, vol * p.shudder * r(0.5, 1), 0.15); for (var g = 0; g < 3; g++) grain(ctx, out, b + r(0, 0.05), r(1200, 3500), vol * p.shudder * 0.3, 0.005, 2); }
  }
  // A call button or floor button: the press and a relay clacking shut behind the panel (p.clacks of them), a little chatter
  function elevButton(ctx, out, t, v, p) {
    var vol = v * p.vol * rnd(0.08);
    if (p.press) sw(ctx, out, t, 2400, 1400, vol * p.press, 0.05, 'bandpass', 1.5);
    for (var i = 0; i < p.clacks; i++) { var a = t + p.delay + i * p.gap * rnd(0.15); clack(ctx, out, a, p.f * rnd(0.05), vol * (i ? 0.75 : 1), p.weight); ring(ctx, out, a, p.ringF, vol * p.ring, 0.08); }
    for (var j = 0; j < (p.chatter || 0); j++) grain(ctx, out, t + p.delay + r(0.005, 0.05), r(2500, 6000), vol * 0.3, 0.003, 2);
  }
  // The car stops on the other floor: the brake dragging it down, a heavy clunk as it lands on the stop, rattles settling
  function elevArrive(ctx, out, t, v, p) {
    var vol = v * p.vol * rnd(0.05), b = t + p.brakeLen;
    if (p.brake) sw(ctx, out, t, p.brakeF, p.brakeF * 0.45, vol * p.brake, p.brakeLen, 'bandpass', 1.6);
    thud(ctx, out, b, p.thudF, vol * p.thud, 0.3); clack(ctx, out, b, 650, vol * 0.7, 2);
    ring(ctx, out, b, p.ringF, vol * p.ring, p.ringDecay, [1, 2.31, 3.76, 5.9]);
    p.settle.forEach(function (ms, i) { var a = b + ms / 1000 * rnd(0.15), k = 0.6 / (i + 1); thud(ctx, out, a, 70, vol * k * 0.6, 0.1); grain(ctx, out, a, r(1400, 3200), vol * k * 0.5, 0.006, 2); });
    if (p.hiss) nz(ctx, out, b + 0.05, { type: 'highpass', f: 2400, f2: 1500, vol: vol * p.hiss, attack: 0.02, decay: 0.5 });
  }
  // A landing or pull-up in the shaft (R622: heard 12 m on both floors, like metal grating): a grating hit, its rebounds, and the
  // shaft answering with a few duller echoes (each later, quieter and more muffled)
  function shaftClang(ctx, out, t, v, p) {
    var vol = v * p.vol * rnd(0.06), f = p.f * rnd(0.05);
    function hit(o, at, k) {
      nz(ctx, o, at, { type: 'lowpass', f: 1400, vol: vol * k * 0.9, attack: 0.001, decay: 0.05 });
      thud(ctx, o, at, p.boomF, vol * k * p.boom, 0.18);
      ring(ctx, o, at, f, vol * k * p.ring, p.decay, p.ratios);
      p.rebounds.forEach(function (ms, i) { var a = at + ms / 1000 * rnd(0.15), q = 0.55 / (i + 1); nz(ctx, o, a, { type: 'bandpass', f: 1800, q: 1.5, vol: vol * k * q, attack: 0.0008, decay: 0.03 }); ring(ctx, o, a, f * rnd(0.04), vol * k * p.ring * q, p.decay * 0.5, p.ratios); });
    }
    hit(out, t, 1);
    for (var i = 1; i <= p.echoes; i++) { var lp = filt(ctx, 'lowpass', p.echoLp / i); lp.connect(out); hit(lp, t + p.echoGap * i * rnd(0.08), Math.pow(p.echoFall, i)); }
  }
  // The ledge grab (0.8 s): both hands slap onto the edge, the body hauls up (kit and clothes rubbing, boots scuffing the wall), the
  // knee and boot come down on top
  function pullUp(ctx, out, t, v, p) {
    var vol = v * p.vol * rnd(0.06), len = p.len;
    for (var h = 0; h < 2; h++) { var a = t + h * p.gripGap * rnd(0.2); nz(ctx, out, a, { type: 'bandpass', f: p.gripF * rnd(0.1), q: 1.2, vol: vol * p.grip, attack: 0.0006, decay: 0.03 }); ring(ctx, out, a, p.gripRing, vol * p.grip * 0.2, 0.12); }
    sw(ctx, out, t + 0.08, p.rustleF[0], p.rustleF[1], vol * p.rustle, len * 0.7, 'bandpass', 0.9);
    for (var i = 0; i < p.scuffs; i++) { var s = t + r(0.12, len * 0.75), sf = r(p.scuffF[0], p.scuffF[1]); sw(ctx, out, s, sf, sf * 0.6, vol * p.scuff * r(0.5, 1), r(0.06, 0.14), 'bandpass', 1.6); }
    for (var j = 0; j < p.gear; j++) grain(ctx, out, t + r(0.1, len * 0.9), r(1500, 4500), vol * p.gearVol * r(0.4, 1), r(0.004, 0.01), 2);
    if (p.strain) nz(ctx, out, t + len * 0.3, { type: 'bandpass', f: p.strainF, f2: p.strainF * 0.8, q: 2, vol: vol * p.strain, attack: len * 0.25, decay: len * 0.35 }); // a hard breath out, unvoiced
    thud(ctx, out, t + len, 120, vol * p.top, 0.12); nz(ctx, out, t + len, { type: 'bandpass', f: 700, q: 1.5, vol: vol * p.top * 0.6, attack: 0.001, decay: 0.04 });
  }
  // A fall that hurts (v grows with the drop): the boots and body slamming the deck, the deck booming, kit crashing down
  function fallImpact(ctx, out, t, v, p) {
    var vol = v * p.vol * rnd(0.05);
    thud(ctx, out, t, p.thudF, vol * p.thud, 0.3); nz(ctx, out, t, { type: 'bandpass', f: 600, q: 1, vol: vol * 0.7, attack: 0.001, decay: 0.05 });
    if (p.second) { thud(ctx, out, t + p.secondGap, p.thudF * 1.3, vol * p.second, 0.2); nz(ctx, out, t + p.secondGap, { type: 'bandpass', f: 900, q: 1.2, vol: vol * p.second * 0.5, attack: 0.001, decay: 0.04 }); }
    if (p.boom) ring(ctx, out, t, p.boomF, vol * p.boom, p.boomDecay, [1, 1.83, 2.9, 4.4]);
    for (var i = 0; i < p.gear; i++) { var a = t + Math.pow(Math.random(), 1.5) * 0.35, f = r(1200, 4800); grain(ctx, out, a, f, vol * p.gearVol * r(0.4, 1), r(0.004, 0.012), 2); if (Math.random() < 0.25) ring(ctx, out, a, f * 0.3, vol * p.gearVol * 0.3, 0.08); }
    if (p.scrape) sw(ctx, out, t + 0.04, 1400, 500, vol * p.scrape, 0.3, 'bandpass', 1.2);
  }
  // The fall hurts you (played with the impact when you lose bars): a body hit from inside (dull crunch), the wind knocked out of you
  // (an unvoiced breath burst), armour and kit clattering
  function fallHurt(ctx, out, t, v, p) {
    var vol = v * p.vol * rnd(0.06);
    if (p.thump) thud(ctx, out, t, 90, vol * p.thump, 0.25);
    for (var i = 0; i < p.crunch; i++) grain(ctx, out, t + Math.pow(Math.random(), 1.3) * p.crunchLen, r(p.crunchF[0], p.crunchF[1]), vol * r(0.4, 1) * p.crunchVol, r(0.003, 0.008), 2);
    if (p.breath) {
      nz(ctx, out, t + p.breathAt, { type: 'bandpass', f: p.breathF, f2: p.breathF * 0.6, q: 1.6, vol: vol * p.breath, attack: 0.015, decay: p.breathLen });
      nz(ctx, out, t + p.breathAt, { type: 'highpass', f: 2500, vol: vol * p.breath * 0.3, attack: 0.01, decay: p.breathLen * 0.6 });
    }
    for (var j = 0; j < p.rattle; j++) { var a = t + r(0.02, 0.3), f = r(900, 2600); clack(ctx, out, a, f, vol * p.rattleVol * r(0.4, 1), 0.3); }
  }

  // ---- Manglers M4 (2026-11-22, mangler-build-plan.md; CONFIG.audio.foley mBuzz, mScreech, mStep, mDoorHit, mBlast) ----
  // No clean tones (R309): the buzz and the screech's rasp are trains of tiny noise clicks (a wing or a throat flapping), coloured by
  // resonant noise bands; the rest is noise, thuds, clacks and struck-metal rings. Three variants each; Laurent picks by ear.
  // A click train: dur s of clicks at `rate` per second (rate2: where it slides to), each click off the beat by up to `jit` of a
  // period, its loudness wobbling by `amp`; `wob` (0..1) swings the rate slowly at `wobHz` (a wing beat that never holds still)
  function clickTrain(ctx, dur, rate, rate2, jit, amp, wob, wobHz) {
    var sr = ctx.sampleRate, n = Math.max(1, Math.floor(dur * sr)), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0);
    var t = Math.random() * 0.004, ph = Math.random() * 6.28, k, i, len = Math.max(4, Math.floor(sr * 0.0012));
    while (t < dur) {
      var u = t / dur, f = (rate + ((rate2 || rate) - rate) * u) * (1 + wob * Math.sin(ph + t * wobHz * 6.283)), at = Math.floor((t + (Math.random() * 2 - 1) * jit / f) * sr);
      var g = 1 - amp * Math.random();
      for (k = 0; k < len; k++) { i = at + k; if (i >= 0 && i < n) d[i] += (Math.random() * 2 - 1) * g * Math.exp(-k / (len * 0.3)); }
      t += 1 / Math.max(20, f);
    }
    return b;
  }
  // Play a buffer through resonant bands [[f, q, gain], ...] with a fade in and out; f slides by `slide` (x at the end)
  function bands(ctx, out, t, buf, list, vol, attack, release, slide) {
    var src = ctx.createBufferSource(), g = ctx.createGain(), dur = buf.duration;
    src.buffer = buf; src.connect(g);
    g.gain.value = 0; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.setValueAtTime(vol, t + Math.max(attack, dur - release)); g.gain.linearRampToValueAtTime(0.0001, t + dur);
    list.forEach(function (b) {
      var bf = filt(ctx, 'bandpass', b[0] * rnd(0.04), b[1]), bg = ctx.createGain(); bg.gain.value = b[2];
      if (slide && slide !== 1) bf.frequency.exponentialRampToValueAtTime(b[0] * slide, t + dur);
      g.connect(bf); bf.connect(bg); bg.connect(out);
    });
    src.start(t); src.stop(t + dur + 0.02);
  }
  // The buzz (R1235): one stretch of p.len s; the game plays one every p.every s while the Mangler lives, each placed where it is
  function mBuzz(ctx, out, t, v, p) {
    var vol = v * p.vol;
    for (var L = 0; L < (p.layers || 1); L++) {
      var rt = p.rate * (1 + (L - ((p.layers || 1) - 1) / 2) * (p.detune || 0)) * rnd(0.03);
      bands(ctx, out, t, clickTrain(ctx, p.len, rt, rt * rnd(0.04), p.jit, p.amp, p.wob, p.wobHz), p.bands, vol / Math.sqrt(p.layers || 1), p.len * 0.3, p.len * 0.35, 1);
    }
    if (p.air) nz(ctx, out, t, { type: 'bandpass', f: p.airF, q: 0.8, vol: vol * p.air, attack: p.len * 0.3, decay: p.len * 0.7 });
  }
  // The screech on noticing you or a Pirate (R1237): a rasp whose rate climbs, through bands that sweep up and fall back
  function mScreech(ctx, out, t, v, p) {
    var vol = v * p.vol, n = p.stutter || 1, seg = p.len / n;
    for (var i = 0; i < n; i++) {
      var a = t + i * seg * (n > 1 ? rnd(0.12) : 1), up = 1 + (p.climb || 0) * i / Math.max(1, n - 1);
      bands(ctx, out, a, clickTrain(ctx, seg * (n > 1 ? 0.8 : 1), p.rate * up, p.rate2 * up, p.jit, p.amp, p.wob, p.wobHz), p.bands.map(function (b) { return [b[0] * up, b[1], b[2]]; }), vol, Math.min(0.04, seg * 0.2), seg * 0.4, p.slide);
      nz(ctx, out, a, { type: 'bandpass', f: p.hissF * up, f2: p.hissF * up * p.slide, q: 2.5, vol: vol * p.hiss, attack: 0.02, decay: seg * 0.8 });
    }
    if (p.gurgle) for (var j = 0; j < p.gurgle; j++) grain(ctx, out, t + r(0, p.len), r(250, 700), vol * 0.5 * r(0.5, 1), r(0.02, 0.05), 3);
    if (p.throat) thud(ctx, out, t, p.throatF, vol * p.throat, p.len * 0.6);
  }
  // Its footfalls (pitter-patter, tripping over itself): one footfall = p.taps[0..1] taps at uneven gaps; size 0.3..1.2 sets the pitch
  function mStep(ctx, out, t, v, p, size) {
    var vol = v * p.vol, k = 1 / Math.max(0.5, Math.min(1.4, size || 1)), n = Math.round(r(p.taps[0], p.taps[1])), a = t;
    for (var i = 0; i < n; i++) {
      var w = r(0.5, 1);
      if (p.flesh) nz(ctx, out, a, { type: 'lowpass', f: p.fleshF * k, vol: vol * p.flesh * w, attack: 0.001, decay: r(0.025, 0.05) });
      if (p.click) clack(ctx, out, a + 0.004, p.clickF * k * rnd(0.15), vol * p.click * w, 0.2);
      if (p.slap) nz(ctx, out, a, { type: 'bandpass', f: p.slapF * k, q: 1.2, vol: vol * p.slap * w, attack: 0.0008, decay: r(0.015, 0.03) });
      if (p.drag && Math.random() < 0.3) sw(ctx, out, a + 0.01, 1800 * k, 900 * k, vol * p.drag, r(0.05, 0.12), 'bandpass', 1);
      a += r(p.gap[0], p.gap[1]);
    }
  }
  // A Mangler hitting a closed door (R1238): a body slam on the panel, the door ringing, and a rake or a second hit
  function mDoorHit(ctx, out, t, v, p) {
    var vol = v * p.vol;
    for (var i = 0; i < (p.hits || 1); i++) {
      var a = t + i * p.hitGap * rnd(0.2), k = i ? 0.75 : 1;
      thud(ctx, out, a, p.thudF, vol * p.thud * k, 0.22);
      clack(ctx, out, a, p.clackF, vol * p.clack * k, 1.2);
      ring(ctx, out, a, p.ringF * rnd(0.03), vol * p.ring * k, p.ringLen, [1, 1.47, 2.09, 2.83, 3.71]);
      for (var g = 0; g < 5; g++) grain(ctx, out, a + r(0, 0.04), r(1500, 4500), vol * 0.25 * k, 0.004, 2);
    }
    if (p.rake) sw(ctx, out, t + p.rakeAt, p.rakeF, p.rakeF * 0.45, vol * p.rake, p.rakeLen, 'bandpass', 2.5);
  }
  // The death blast after the 0.3 s swell (R1233): a wet burst, a pop and a spray of bits landing
  function mBlast(ctx, out, t, v, p) {
    var vol = v * p.vol;
    if (p.crack) nz(ctx, out, t, { type: 'highpass', f: 1800, vol: vol * p.crack, attack: 0.0005, decay: 0.05 });
    thud(ctx, out, t, p.boomF, vol * p.boom, p.boomLen);
    nz(ctx, out, t, { type: 'lowpass', f: p.burstF, f2: p.burstF * 0.3, vol: vol * p.burst, attack: 0.002, decay: p.burstLen });
    if (p.hiss) nz(ctx, out, t + 0.02, { type: 'highpass', f: 3000, f2: 1500, vol: vol * p.hiss, attack: 0.01, decay: p.hissLen });
    for (var i = 0; i < p.splats; i++) { var a = t + p.splatFrom + Math.pow(Math.random(), 1.4) * p.splatOver; nz(ctx, out, a, { type: 'bandpass', f: r(500, 1600), q: 1.3, vol: vol * p.splat * r(0.3, 1), attack: 0.001, decay: r(0.02, 0.06) }); if (p.debris && Math.random() < 0.4) clack(ctx, out, a, r(1400, 3200), vol * p.debris * r(0.3, 1), 0.4); }
    if (p.rumble) nz(ctx, out, t + 0.05, { type: 'lowpass', f: 160, vol: vol * p.rumble, attack: 0.05, decay: p.rumbleLen });
  }

  // ================= 2026-11-25 menu sound polish and item sounds (Laurent). No tones (R309): noise, clacks, resonators =================
  // Changing tabs: a detent. A light clack, a short slide (or a few ratchet ticks), and a lower clack as it settles.
  function tabSwitch(ctx, out, t, v, p) {
    var vol = v * p.vol, b = t + p.gap;
    clack(ctx, out, t, p.f * rnd(0.04), vol * 0.7, 0);
    if (p.slide) sw(ctx, out, t + 0.004, p.f * 0.9, p.f * 0.5, vol * p.slideVol, p.slide, 'bandpass', 1.6);
    for (var i = 0; i < (p.ticks || 0); i++) grain(ctx, out, t + (i + 1) * p.gap / (p.ticks + 1), p.f * (1 - i * 0.08), vol * 0.45, 0.004, 2);
    clack(ctx, out, b, p.f2 * rnd(0.04), vol, p.thump * 0.5);
    if (p.thump) thud(ctx, out, b, p.thumpF, vol * p.thump, 0.05);
  }
  // Closing your own inventory: the zip pulled shut (slow start, speeding up, the band falling), the pull tab knocking
  // the end stop, the bag settling
  function invClose(ctx, out, t, v, p) {
    var vol = v * p.vol, x = 0, n = 0;
    while (x < p.dur && n < 400) {
      var k = x / p.dur, rate = p.rate * (0.5 + k * 1.1);
      grain(ctx, out, t + x, p.f * (1.25 - k * 0.45) * rnd(0.12), vol * r(0.45, 1) * (0.55 + k * 0.45), r(0.002, 0.004), p.q);
      x += 1 / rate; n++;
    }
    nz(ctx, out, t, { type: 'bandpass', f: p.f * 1.1, f2: p.f * 0.6, q: 1.5, vol: vol * p.rasp, attack: p.dur * 0.6, decay: p.dur * 0.4 });
    clack(ctx, out, t + p.dur, p.f * 0.55, vol * p.snap, 0.3);
    nz(ctx, out, t + p.dur + 0.01, { type: 'lowpass', f: 650, vol: vol * p.flap, attack: 0.01, decay: 0.08 });
  }
  // Closing a container: the lid or door swinging (a creak or a slide), landing (a dull thunk), then the latch catching
  function boxClose(ctx, out, t, v, p) {
    var vol = v * p.vol, end = t + p.move;
    if (p.creak) {
      var c = ctx.createOscillator(); c.type = 'sawtooth'; c.frequency.setValueAtTime(p.creakF * 1.2, t); c.frequency.linearRampToValueAtTime(p.creakF * 0.85, end);
      var cb = filt(ctx, 'bandpass', p.creakF * 4, 4); c.connect(cb); c.start(t); c.stop(end + 0.05);
      held(ctx, out, t, cb, vol * p.creak, 0.03, p.move * 0.6, p.move * 0.3);
    }
    if (p.slide) nz(ctx, out, t, { type: 'bandpass', f: 800, f2: 1200, q: 1.4, vol: vol * p.slide, attack: p.move * 0.5, decay: p.move * 0.5 });
    if (p.seal) nz(ctx, out, end - 0.03, { type: 'bandpass', f: 1300, f2: 500, q: 1.2, vol: vol * p.seal, attack: 0.02, decay: 0.06 }); // the seal sucking shut
    nz(ctx, out, end, { type: 'lowpass', f: 700, vol: vol * p.thunk, attack: 0.001, decay: 0.07 });
    thud(ctx, out, end, 150, vol * p.thunk * 0.7, 0.08);
    if (p.rattle) boxRattle(ctx, out, end, vol, p, 0.18);
    if (p.latch) { grain(ctx, out, end + p.latchGap, 2800, vol * p.latch, 0.006, 3); grain(ctx, out, end + p.latchGap + 0.022, 2100, vol * p.latch * 0.7, 0.008, 3); }
    if (p.bolts) boxBolts(ctx, out, end + p.latchGap + 0.08, vol, p);
    if (p.zip) boxZip(ctx, out, end + 0.04, vol, p, true);
  }
  // One item contact by material (the placeholder item sounds). f: where it sits, w: the low knock (0..1)
  function contact(ctx, out, t, mat, f, vol, w) {
    if (mat === 'metal') { clack(ctx, out, t, f, vol, w * 0.8); ring(ctx, out, t, f * 0.8, vol * 0.22, 0.12 + w * 0.08, [1, 2.76, 5.4]); }
    else if (mat === 'can') { clack(ctx, out, t, f, vol * 0.8, w * 0.4); ring(ctx, out, t, f * 1.1, vol * 0.3, 0.07, [1, 2.9, 5.1]); }
    else if (mat === 'glass') { grain(ctx, out, t, f * 1.6, vol * 0.8, 0.004, 2); ring(ctx, out, t, f, vol * 0.4, 0.2, [1, 2.32, 4.25]); if (w) thud(ctx, out, t, 240, vol * w * 0.6, 0.04); }
    else if (mat === 'plastic') { clack(ctx, out, t, f, vol * 0.85, w * 0.7); }
    else if (mat === 'card') { grain(ctx, out, t, f, vol * 0.7, 0.003, 2); grain(ctx, out, t + 0.012, f * 0.8, vol * 0.4, 0.003, 2); }
    else if (mat === 'cloth') { nz(ctx, out, t, { type: 'bandpass', f: f, q: 0.8, vol: vol * 0.9, attack: 0.003, decay: 0.07 }); if (w) thud(ctx, out, t, 120, vol * w * 0.8, 0.06); }
    else if (mat === 'paper') { nz(ctx, out, t, { type: 'highpass', f: 2400, vol: vol * 0.45, attack: 0.001, decay: 0.03 }); nz(ctx, out, t, { type: 'bandpass', f: f, q: 1, vol: vol * 0.8, attack: 0.002, decay: 0.05 }); if (w) thud(ctx, out, t, 170, vol * w * 0.8, 0.05); }
    else if (mat === 'wet') { sw(ctx, out, t, f * 1.4, f * 0.6, vol * 0.9, 0.09, 'bandpass', 1.4); thud(ctx, out, t, 140, vol * (0.3 + w * 0.5), 0.06); for (var i = 0; i < 3; i++) grain(ctx, out, t + r(0.01, 0.06), r(500, 1100), vol * 0.3, 0.01, 2); }
    else if (mat === 'chitin') { for (var j = 0; j < 4; j++) grain(ctx, out, t + j * r(0.004, 0.01), f * r(0.8, 1.6), vol * r(0.5, 1), 0.006, 3); if (w) thud(ctx, out, t, 200, vol * w * 0.6, 0.04); }
    else clack(ctx, out, t, f, vol, w);
  }
  // A placeholder item sound. p: a CONFIG.audio.itemSounds.groups entry; x: { event: 'pickup' | 'move' | 'dossier' }.
  // pickup: the hand closing on it (a short swish) and it lifting off (a light contact). move: it set down (the full contact,
  // the low knock, loose bits settling). dossier: a quick turn in the hand (soft rustle, a light touch).
  function item(ctx, out, t, v, p, x) {
    var vol = v * p.vol, ev = (x && x.event) || 'move', f = p.f * rnd(0.04), w = p.weight || 0, i;
    if (ev === 'pickup') {
      sw(ctx, out, t, 2000, 900, vol * 0.35, 0.09, 'bandpass', 1.1);
      contact(ctx, out, t + 0.035, p.mat, f * 1.1, vol * 0.6, w * 0.4);
      for (i = 0; i < (p.bits || 0); i++) grain(ctx, out, t + 0.04 + r(0, 0.06), f * r(1.2, 2.2), vol * 0.3 * r(0.4, 1), 0.006, 3);
    } else if (ev === 'dossier') {
      sw(ctx, out, t, 1400, 2200, vol * 0.3, 0.12, 'bandpass', 1);
      contact(ctx, out, t + 0.05, p.mat, f * 1.15, vol * 0.45, w * 0.2);
    } else {
      contact(ctx, out, t, p.mat, f, vol, w);
      for (i = 0; i < (p.bits || 0); i++) { var a = t + 0.02 + Math.pow(Math.random(), 1.5) * 0.09; grain(ctx, out, a, f * r(1.1, 2.4), vol * 0.4 * r(0.4, 1), 0.006, 3); }
      if (w > 0.5) contact(ctx, out, t + 0.05, p.mat, f * 0.9, vol * 0.25, 0); // a heavy piece settles with a second, smaller contact
    }
  }

  // R309: every recipe plays through a soft saturator (tanh drive) for a grittier, dirtier sound: full scale stays full
  // scale, quieter parts are lifted and the peaks squashed and roughened. Amount: CONFIG.audio.grit (a variant's own
  // `grit` wins; 0 = off). The recipes' vol numbers are set with it on.
  function gritOut(ctx, out, amt) {
    if (!amt) return out;
    var sh = K.shaper(ctx, amt); sh.oversample = '2x'; sh.connect(out);
    return sh;
  }
  function gritty(fn) {
    return function (ctx, out, t, v, p) {
      var a = [].slice.call(arguments), amt = p && p.grit != null ? p.grit : (typeof CONFIG !== 'undefined' && CONFIG.audio.grit) || 0;
      if (a.length === 3) { var q = a[2]; amt = q && q.grit != null ? q.grit : (CONFIG.audio.grit || 0); a[1] = gritOut(ctx, a[1], amt); return fn.apply(null, a); } // flame / coilHum (ctx, out, p)
      a[1] = gritOut(ctx, out, amt);
      return fn.apply(null, a);
    };
  }
  var api = {
    reload: reload, dryFire: dryFire, whoosh: whoosh, impact: impact, smash: smash, hit: hit, bite: bite,
    arc: arc, pulse: pulse, coil: coil, coilHum: coilHum, charge: charge, flare: flare, flame: flame, torchCut: torchCut, pickup: pickup,
    menuHover: menuHover, menuClick: menuClick, tabSwitch: tabSwitch, invClose: invClose, boxClose: boxClose, item: item, mapZoom: mapZoom, playerDie: playerDie, podDie: podDie, dig: dig,
    stepWater: stepWater, stepWade: stepWade, stepGlass: stepGlass, stepGrating: stepGrating, chains: chains, alarm: alarm,
    sensorBreak: sensorBreak, crackle: crackle, sizzle: sizzle, grind: grind,
    boxOpen: boxOpen, rummage: rummage, unzip: unzip, doorOpen: doorOpen, shatter: shatter,
    doorUnlock: doorUnlock, doorClose: doorClose, clunk: clunk, swap: swap, reveal: reveal, medStart: medStart, medDone: medDone, chew: chew, deny: deny, extract: extract, exitAlarm: exitAlarm, podLand: podLand, podCrunch: podCrunch, centSkitter: centSkitter, centChitter: centChitter, centBite: centBite, centDie: centDie, centHit: centHit, armourHit: armourHit, fleshHead: fleshHead, plateBreak: plateBreak, centDig: centDig, mothFlap: mothFlap, step: step,
    leechSwim: leechSwim, leechGrab: leechGrab, leechBite: leechBite, leechDie: leechDie, // Leech L4 (2026-11-17)
    roachRun: roachRun, roachBurst: roachBurst, // Roach R4 (2026-11-17)
    larvaCrunch: larvaCrunch, // Larvae V4 (2026-11-22)
    pirateStep: pirateStep, clatter: clatter, bump: bump, // 2026-11-23: a Pirate in the room next to yours
    radio: radio, // 2026-11-24: walkie-talkies
    mBuzz: mBuzz, mScreech: mScreech, mStep: mStep, mDoorHit: mDoorHit, mBlast: mBlast, // Manglers M4 (2026-11-22)
    eggBurst: eggBurst, eggCrawl: eggCrawl, eggGrab: eggGrab, eggBite: eggBite, eggDie: eggDie, eggBurn: eggBurn, eggTick: eggTick, // Egg Clusters E4 (2026-11-19)
    crack: crack, bulletHit: bulletHit, ricochet: ricochet, whiz: whiz, selector: selector,
    elevDoor: elevDoor, elevRide: elevRide, elevButton: elevButton, uiClack: elevButton, elevArrive: elevArrive, shaftClang: shaftClang, pullUp: pullUp, fallImpact: fallImpact, fallHurt: fallHurt, // F5 floor links (2026-11-18)
    lighterStrike: lighterStrike, lighterOff: lighterOff, cigLight: cigLight, cigDrag: cigDrag, exhale: exhale, cough: cough, cigFlick: cigFlick, candyOpen: candyOpen, candyBite: candyBite, candyMunch: candyMunch, candySwallow: candySwallow, candyToss: candyToss, canOpen: canOpen, canTwist: canTwist, gulp: gulp, canToss: canToss, canClatter: canClatter, pinPull: pinPull, blast: blast, nailRain: nailRain, noiseFlurry: noiseFlurry // R371; smoking 2026-11-16
  };
  Object.keys(api).forEach(function (k) { api[k] = gritty(api[k]); });
  api.gritOut = gritOut;
  // 2026-11-18 (Laurent, F5): his freight elevator recording under the car doors and the ride (CONFIG.audio.sampleElevator), and his
  // elevator ding. Not through the saturator (the recordings are real). p: the picked elevDoor / elevRide variant: rec (level, 0 = off),
  // recHp, recLp (Hz), openPitch / closePitch (the doors' playback rate). part: 'open' | 'close' (dur: s the panels move) | 'ride' (dur: s).
  // Close: the slam lands as the panels meet (t + dur). Ride: the motor starting, crossfaded into its last stretch so it cuts out
  // rideEnd.cutBefore s before the arrival, for any ride length. Returns how many pieces played (0 while decoding).
  api.elevRec = function (ctx, out, t, v, p, part, dur) {
    var E = typeof CONFIG !== 'undefined' && CONFIG.audio.sampleElevator, n = 0;
    if (!E || !E.on || !p.rec || v <= 0.02) return 0;
    var g = v * p.rec, f = { hp: p.recHp, lp: p.recLp };
    function play(at, q, o) { for (var kk in f) if (f[kk]) o[kk] = f[kk]; if (K.playSample(ctx, out, at, q.s, o)) n++; }
    if (part === 'open' || part === 'close') {
      var q = E[part], rate = ((part === 'close' ? p.closePitch : p.openPitch) || 1) * rnd(0.03), from = q.from || 0, delay = 0;
      if (part === 'close') { dur = dur || 1; from = q.hitAt - dur * rate; if (from < 0) { delay = -from / rate; from = 0; } }
      play(t + delay, q, { vol: g, rate: rate, from: from, len: q.len, fadeIn: q.fadeIn, fade: q.fade });
    } else if (part === 'ride') {
      dur = dur || 4; var a = E.rideStart, b = E.rideEnd, xf = b.fadeIn, endAt = t + dur - b.len, bFrom = b.cutAt - (b.len - b.cutBefore);
      if (endAt > t + 0.3) play(t, a, { vol: g, rate: 1, from: a.from, len: endAt - t + xf, fadeIn: a.fadeIn, fade: xf });
      var skip = Math.max(0, t - endAt);
      play(t + Math.max(0, endAt - t), b, { vol: g, rate: 1, from: bFrom + skip, len: b.len - skip, fadeIn: skip ? 0.05 : xf, fade: b.fade });
    }
    return n;
  };
  // 2026-11-18 (Laurent, F5): his straining, boot stomp and creak recordings (CONFIG.audio.sampleBody), outside the saturator.
  // part 'pullUp': an effort (a different one each time) and the boots kicking the wall (p.kicks of them, quieter and brighter).
  // part 'land': a boot stomp (a different hit each time; the deep boom too when x.heavy) and the deck creaking under the weight.
  // p: the picked pullUp / shaftClang / fallImpact variant: rec (level, 0 = off), effort, kicks, kickAt, kickGain, stomp, recBoom (x.heavy), creak, creakLen [lo, hi].
  // Returns how many pieces played (0 while decoding).
  var bodyLast = {};
  function pickSlot(key, list) { var n = list.length, i = Math.floor(Math.random() * n); if (n > 1 && i === bodyLast[key]) i = (i + 1 + Math.floor(Math.random() * (n - 1))) % n; bodyLast[key] = i; return list[i]; }
  api.bodyRec = function (ctx, out, t, v, p, part, x) {
    var B = typeof CONFIG !== 'undefined' && CONFIG.audio.sampleBody, n = 0;
    if (!B || !B.on || !p.rec || v <= 0.02) return 0;
    var g = v * p.rec;
    function stomp(at, k, hp, heavy) {
      var S = B.stomps, h = heavy ? S.boom : pickSlot('stomp', S.hits);
      if (K.playSample(ctx, out, at, S.s, { vol: g * k * h.g, rate: r(S.rate[0], S.rate[1]), from: h.i * S.slot, len: heavy ? S.boomLen : S.len, fade: S.fade, hp: hp || S.hp })) n++;
    }
    if (part === 'pullUp') {
      var T = B.strain, s = pickSlot('strain', T.takes);
      if (p.effort && K.playSample(ctx, out, t + T.at, T.s, { vol: g * p.effort * s.g, rate: r(T.rate[0], T.rate[1]), from: s.i * T.slot, len: s.len, fadeIn: 0.02, fade: T.fade, hp: T.hp })) n++;
      for (var i = 0; i < (p.kicks || 0); i++) stomp(t + r(p.kickAt[0], p.kickAt[1]) + i * 0.12, p.kickGain * r(0.7, 1), B.stomps.kickHp);
    } else if (part === 'land') {
      if (p.stomp) stomp(t, p.stomp, null, false);
      if (p.stomp && x && x.heavy && p.recBoom) stomp(t, p.recBoom, null, true);
      var C = B.creak, cl = r(p.creakLen[0], p.creakLen[1]) * (x && x.creakMul || 1), from = r(C.from[0], Math.max(C.from[0], C.from[1] - cl));
      if (p.creak && K.playSample(ctx, out, t + C.delay, C.s, { vol: g * p.creak, rate: r(C.rate[0], C.rate[1]), from: from, len: cl, fadeIn: C.fadeIn, fade: Math.min(C.fade, cl * 0.6), hp: C.hp })) n++;
    }
    return n;
  };
  // The ding just before the car doors open (game.js: Elevator hook 'ding'). v 0..1
  api.elevDing = function (ctx, out, t, v) {
    var E = typeof CONFIG !== 'undefined' && CONFIG.audio.sampleElevator, D = E && E.ding;
    if (!D || !E.on || v <= 0.02) return false;
    return !!K.playSample(ctx, out, t, D.s, { vol: v * D.vol, rate: D.rate || 1, len: D.len, fade: D.fade, hp: D.hp, lp: D.lp });
  };
  // 2026-11-17 (Laurent: "add a ton of splashes to the noises of the leech when it attacks and dies"): a burst of his splash
  // recordings (GUN_SAMPLE_DATA.splashA/B/C), each a random one of them, re-pitched, started a little way in, and quieter as
  // the burst goes on. Not through the saturator (the recordings are real). p: a CONFIG.audio.sampleSplash entry:
  // { count, spread (s), bunch (>1: bunched at the start), vol, fall (the last is this much quieter), rate [lo, hi],
  //   skip [lo, hi] (s into the file), len [lo, hi] (s), fade, hp, lp, drive }. Returns how many played (0 while decoding).
  api.splashes = function (ctx, out, t, v, p) {
    var S = typeof CONFIG !== 'undefined' && CONFIG.audio.sampleSplash, files = (S && S.files) || ['splashA', 'splashB', 'splashC'], n = 0, last = -1;
    for (var i = 0; i < p.count; i++) {
      var x = p.count > 1 ? i / (p.count - 1) : 0, f;
      do { f = Math.floor(Math.random() * files.length) % files.length; } while (files.length > 1 && f === last); last = f;
      var o = { vol: v * p.vol * (1 - p.fall * x) * r(0.75, 1), rate: r(p.rate[0], p.rate[1]), volVar: 0, rateVar: 0, skip: r(p.skip[0], p.skip[1]),
        len: r(p.len[0], p.len[1]), fade: p.fade, hp: p.hp, lp: p.lp, drive: p.drive };
      if (K.playSample(ctx, out, t + (i ? p.spread * Math.pow(x, p.bunch) * r(0.85, 1.15) : 0), files[f], o)) n++;
    }
    return n;
  };
  return api;
})();
