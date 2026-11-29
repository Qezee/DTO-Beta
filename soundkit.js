// Sound kit (sound pass 1, 2026-11-13, R276 to R281): synthesis recipes and mix helpers.
// Every recipe works on any AudioContext (live, or Offline so the sound board can measure peaks), schedules
// everything at time t (no setTimeout) and plays into the node it is given. Numbers: CONFIG.audio.
var SoundKit = (function () {
  'use strict';

  // Two seconds of white noise per context, made once and looped
  function noiseBuf(ctx) {
    if (!ctx.__dtoNoise) {
      var len = ctx.sampleRate * 2, b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      ctx.__dtoNoise = b;
    }
    return ctx.__dtoNoise;
  }
  // Four seconds of brown noise whose ends meet (no click at the loop point): the bed's rumble and air
  function brownBuf(ctx) {
    if (!ctx.__dtoBrown) {
      var len = ctx.sampleRate * 4, b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0), x = 0, i;
      for (i = 0; i < len; i++) { x = (x + (Math.random() * 2 - 1) * 0.02) * 0.998; d[i] = x; }
      var a = d[0], z = d[len - 1], peak = 0;
      for (i = 0; i < len; i++) { d[i] -= a + (z - a) * i / (len - 1); peak = Math.max(peak, Math.abs(d[i])); }
      for (i = 0; i < len; i++) d[i] /= peak || 1;
      ctx.__dtoBrown = b;
    }
    return ctx.__dtoBrown;
  }

  function rnd(a) { return 1 + (Math.random() * 2 - 1) * a; }
  function dbToGain(db) { return Math.pow(10, db / 20); }

  // Exponential attack / decay on a gain param (exponential ramps can't reach 0, so 0.0001)
  function env(param, t, peak, attack, decay) {
    attack = Math.max(attack || 0, 0.0005);
    param.value = 0; // R309 fix: silent before t too (a start between two samples let one sample of raw noise through: a click)
    param.setValueAtTime(0.0001, t);
    param.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + attack);
    param.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    return t + attack + decay;
  }

  // Filtered noise burst. o: vol, attack, decay, type, f, f2 (slide to), q, pan
  function nz(ctx, out, t, o) {
    if (o.vol <= 0.0002) return;
    var s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf(ctx); s.loop = true;
    f.type = o.type || 'bandpass'; f.frequency.setValueAtTime(o.f, t); if (o.q) f.Q.value = o.q;
    var end = env(g.gain, t, o.vol, o.attack || 0.001, o.decay);
    if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, end);
    s.connect(f); f.connect(g); g.connect(o.pan != null ? panned(ctx, out, o.pan) : out);
    s.start(t, Math.random() * 1.5); s.stop(end + 0.05);
  }

  // Oscillator blip. o: type, f, f2 (slide to), vol, attack, decay, pan
  function osc(ctx, out, t, o) {
    if (o.vol <= 0.0002) return;
    var s = ctx.createOscillator(), g = ctx.createGain();
    s.type = o.type || 'sine'; s.frequency.setValueAtTime(o.f, t);
    var end = env(g.gain, t, o.vol, o.attack || 0.001, o.decay);
    if (o.f2) s.frequency.exponentialRampToValueAtTime(o.f2, end);
    s.connect(g); g.connect(o.pan != null ? panned(ctx, out, o.pan) : out);
    s.start(t); s.stop(end + 0.05);
  }

  function panned(ctx, out, pan) {
    if (!ctx.createStereoPanner) return out;
    var p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); p.connect(out); return p;
  }

  // Soft clipper: adds punch to a low thump without hard distortion
  function shaper(ctx, drive) {
    var w = ctx.createWaveShaper(), n = 1024, c = new Float32Array(n), k = Math.max(drive, 0.01);
    for (var i = 0; i < n; i++) { var x = i / (n - 1) * 2 - 1; c[i] = Math.tanh(k * x) / Math.tanh(k); }
    w.curve = c; return w;
  }

  // Convolution reverb from decaying, darkened noise. bright 0..1: share of high end kept
  function reverb(ctx, secs, bright) {
    var key = secs.toFixed(2) + '_' + bright.toFixed(2);
    ctx.__dtoRv = ctx.__dtoRv || {};
    if (!ctx.__dtoRv[key]) {
      var len = Math.floor(ctx.sampleRate * secs), b = ctx.createBuffer(2, len, ctx.sampleRate);
      for (var c = 0; c < 2; c++) {
        var d = b.getChannelData(c), lp = 0;
        for (var i = 0; i < len; i++) { lp += ((Math.random() * 2 - 1) - lp) * bright; d[i] = lp * Math.pow(1 - i / len, 3); }
      }
      ctx.__dtoRv[key] = b;
    }
    var cv = ctx.createConvolver(); cv.buffer = ctx.__dtoRv[key]; return cv;
  }
  // 2026-11-29 (Laurent: "the sound breaks after a couple of shots fired in a row"): one reverb per (output, length,
  // brightness), shared by every sound that sends into it. Each shot used to build its own convolver, alive for its whole
  // tail, so a burst piled up a dozen and the audio thread fell behind (crackles, then dropouts). The reverb is linear and
  // the impulse was already shared, so the sum through one convolver sounds the same. Returns the input to send into.
  function sharedReverb(ctx, secs, bright, out) {
    var key = secs.toFixed(2) + '_' + bright.toFixed(2);
    ctx.__dtoRvIn = ctx.__dtoRvIn || new WeakMap();
    var m = ctx.__dtoRvIn.get(out); if (!m) { m = {}; ctx.__dtoRvIn.set(out, m); }
    if (!m[key]) { var inG = ctx.createGain(), cv = reverb(ctx, secs, bright); inG.connect(cv); cv.connect(out); m[key] = inG; }
    return m[key];
  }

  // ---------- Astropod alert click [R277: dry insect clicks, Terminid reference] ----------
  // v: 0..1 loudness from distance; p: a CONFIG.audio.click variant
  function click(ctx, out, t, v, p) {
    var vol = v * p.vol, i, n, k, tt;
    if (p.style === 'mandible') {
      // Pairs of woody clacks: two mandibles snapping, a few times
      for (i = 0; i < p.count; i++) {
        var base = t + i * p.pairGap * rnd(0.15), f = p.freq * rnd(0.08), a = vol * (1 - i * 0.18);
        [0, p.gap * rnd(0.2)].forEach(function (off, j) {
          nz(ctx, out, base + off, { type: 'bandpass', f: f * (j ? 1.12 : 1), q: p.q, vol: a, attack: 0.0008, decay: p.tick });
          osc(ctx, out, base + off, { type: 'triangle', f: f * 0.45, f2: f * 0.3, vol: a * 0.35, decay: 0.012 });
        });
      }
      return;
    }
    if (p.style === 'rattle2') { rattle2(ctx, out, t, vol, p); return; }
    // 'rattle': a fast clatter that swells and fades; 'chitter': longer, faster, with a pitch sweep up and back
    n = Math.max(2, Math.round(p.count * rnd(0.15))); tt = t;
    for (i = 0; i < n; i++) {
      k = i / (n - 1);
      var shape = Math.sin(Math.PI * Math.min(1, k * 1.15 + 0.08));
      var fq = p.freq * rnd(0.12) * (p.style === 'chitter' ? 1 + (p.sweep || 0) * Math.sin(Math.PI * k) : 1);
      nz(ctx, out, tt, { type: 'bandpass', f: fq, q: p.q, vol: vol * (0.35 + 0.65 * shape), attack: 0.0005, decay: p.tick });
      osc(ctx, out, tt, { type: 'square', f: fq * 0.5, vol: vol * 0.12 * shape, decay: 0.004 });
      tt += p.gap * rnd(p.jitter || 0);
    }
  }

  // R283 polish loops: each click rings at two chitin resonances over a low body; optional slow lead-in clicks, a
  // second lower plate a hair behind, a short room tail. The burst speeds up (accel) and dies away
  function rattle2(ctx, out, t, vol, p) {
    var dest = out;
    if (p.room > 0) {
      dest = ctx.createGain(); dest.connect(out);
      var sd = ctx.createGain(); sd.gain.value = p.room; dest.connect(sd); sd.connect(sharedReverb(ctx, 0.35, 0.5, out));
    }
    function tick(tt, a, f1, f2) {
      nz(ctx, dest, tt, { type: 'bandpass', f: f1, q: p.q, vol: a, attack: 0.0004, decay: p.tick });
      nz(ctx, dest, tt, { type: 'bandpass', f: f2, q: p.q * 1.4, vol: a * 0.55, attack: 0.0004, decay: p.tick * 0.7 });
      osc(ctx, dest, tt, { type: 'triangle', f: p.bodyF * rnd(0.06), f2: p.bodyF * 0.7, vol: a * p.body, decay: 0.018 });
    }
    var tt = t, i;
    for (i = 0; i < p.lead; i++) { tick(tt, vol * 0.8, p.f1 * 0.92 * rnd(0.05), p.f2 * 0.92); tt += p.leadGap * rnd(0.12); }
    for (var L = 0; L < Math.max(1, p.layers); L++) {
      var lt = tt + L * 0.006, lv = vol * (L ? 0.55 : 1), det = L ? 0.86 : 1, gap = p.gap, n = Math.max(2, Math.round(p.count * rnd(0.12)));
      for (i = 0; i < n; i++) {
        var k = i / (n - 1), shape = Math.pow(1 - k, 0.8) * (0.6 + 0.4 * Math.sin(Math.PI * Math.min(1, k * 2)));
        tick(lt, lv * Math.max(0.15, shape), p.f1 * det * rnd(0.07), p.f2 * det * rnd(0.07));
        lt += gap * rnd(p.jitter); gap *= 1 - p.accel / n;
      }
    }
  }

  // ---------- Astropod legs [R284 menacing; R290 not hollow, lower as they get bigger]: one group of feet ----------
  // A dry knock (wide band, very short) with a short low body, a crisp chitin edge, an optional dull thud and claw.
  // size: the Astropod's size (1 = standard); pitch x size^-pitchExp, loudness x size^volExp, quicker feet when small
  // R295 (decapod, 10 legs): with p.fill set, the group is one tap per leg spread over the step (window s, the time
  // until the next group), so the walk sounds continuous; legs alternate sides, each pair a touch different in pitch
  function skitter(ctx, out, t, v, p, size, window) {
    var sz = size || 1, pm = Math.pow(sz, -(p.pitchExp || 0)), vm = Math.pow(sz, p.volExp || 0), gm = Math.pow(sz, 0.5);
    var n = Math.max(1, Math.round(p.cluster)), tt = t;
    var gap = p.fill ? (window || 0.35) * p.fill / n : 0;
    for (var i = 0; i < n; i++) {
      if (p.fill) {
        var leg = i % 5, side = i % 2, lt = t + i * gap + gap * (Math.random() - 0.5) * p.jitter;
        tap(lt, v * p.vol * vm * rnd(0.2) * (side ? p.sideVol : 1), pm * (1 + (leg - 2) * 0.035));
        continue;
      }
      var vol = v * p.vol * vm * rnd(0.18) * (i === 0 ? 1 : 0.75);
      tap(tt, vol, pm);
      tt += p.clusterGap * gm * rnd(0.3);
    }
    function tap(at, vol, pm) {
      var bank = tapBank(ctx, p);
      if (bank) { // R296: one buffer + one gain per tap, pitched by playback rate
        var src = ctx.createBufferSource(), g = ctx.createGain();
        src.buffer = bank[Math.floor(Math.random() * bank.length)]; src.playbackRate.value = pm * rnd(0.1);
        g.gain.value = vol; src.connect(g); g.connect(out); src.start(at);
        return;
      }
      tapLayers(ctx, out, at, vol, pm, p, sz);
    }
  }

  // One leg tap, every layer (the recipe the samples are made from)
  function tapLayers(ctx, out, at, vol, pm, p, sz) {
    nz(ctx, out, at, { type: 'bandpass', f: p.f * pm * rnd(0.12), q: p.q, vol: vol, attack: 0.0008, decay: p.tick });
    osc(ctx, out, at, { type: 'sine', f: p.bodyF * pm * rnd(0.1), f2: p.bodyF * pm * 0.8, vol: vol * p.bodyVol, attack: 0.001, decay: p.bodyDecay });
    if (p.crisp > 0) nz(ctx, out, at, { type: 'highpass', f: 2200 * Math.min(1.6, pm), vol: vol * p.crisp, attack: 0.0003, decay: 0.004 });
    if (p.thud > 0) nz(ctx, out, at, { type: 'lowpass', f: 260 * pm, vol: vol * p.thud, attack: 0.002, decay: 0.05 * Math.min(1.5, sz) });
    if (p.claw > 0) nz(ctx, out, at + 0.006, { type: 'bandpass', f: 1100 * pm * rnd(0.2), q: 1.5, vol: vol * p.claw, attack: 0.004, decay: 0.03 });
  }

  // R296: leg-tap samples. The full tap recipe is rendered once per variant (p.takes different takes, size 1) in the
  // background; until they are ready (a few ms) taps use the full recipe. Live contexts only (not when measuring).
  function tapBank(ctx, p) {
    if (!p.takes || typeof OfflineAudioContext === 'undefined' || ctx instanceof OfflineAudioContext) return null;
    ctx.__dtoTaps = ctx.__dtoTaps || {};
    var key = JSON.stringify(p), e = ctx.__dtoTaps[key];
    if (e) return e.ready ? e.bufs : null;
    e = ctx.__dtoTaps[key] = { ready: false, bufs: [] };
    var jobs = [];
    for (var i = 0; i < p.takes; i++) {
      var oc = new OfflineAudioContext(1, Math.ceil(ctx.sampleRate * 0.14), ctx.sampleRate);
      tapLayers(oc, oc.destination, 0.002, 1, 1, p, 1);
      jobs.push(oc.startRendering());
    }
    Promise.all(jobs).then(function (bufs) { e.bufs = bufs; e.ready = true; });
    return null;
  }
  // Make the samples now (call once audio starts) so the first steps already use them
  function warmTaps(ctx, p) { tapBank(ctx, p); }

  // ---------- Astropod attack hiss [R297, R298: "instead of a chirp, let's change it for a hiss"] ----------
  // Band-passed noise that swells fast and fades, with an optional rasp (fast flutter) and a few dry clicks at the
  // start. size: lower for bigger Astropods (x size^-pitchExp), like the legs. p: a CONFIG.audio.hiss variant
  function hiss(ctx, out, t, v, p, size) {
    var pm = Math.pow(size || 1, -(p.pitchExp || 0)), vol = v * p.vol * rnd(0.08), dur = p.dur * rnd(0.1);
    var dest = out;
    if (p.rasp > 0) {
      var fl = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
      fl.gain.value = 1 - p.rasp / 2; lfo.frequency.value = p.raspHz * rnd(0.1); lg.gain.value = p.rasp / 2;
      lfo.connect(lg); lg.connect(fl.gain); fl.connect(out); lfo.start(t); lfo.stop(t + p.attack + dur + 0.1); dest = fl;
    }
    nz(ctx, dest, t, { type: 'bandpass', f: p.f * pm * rnd(0.06), f2: p.f * pm * p.slide, q: p.q, vol: vol, attack: p.attack, decay: dur });
    nz(ctx, dest, t, { type: 'highpass', f: p.f * pm * 1.6, vol: vol * p.air, attack: p.attack * 1.3, decay: dur * 0.8 });
    nz(ctx, dest, t, { type: 'bandpass', f: p.f * pm * 0.45, q: 1.5, vol: vol * p.throat, attack: p.attack, decay: dur * 0.9 });
    for (var c = 0; c < (p.clicks || 0); c++) {
      nz(ctx, out, t + c * 0.022 * rnd(0.2), { type: 'bandpass', f: 2700 * pm * rnd(0.08), q: 8, vol: vol * 0.9, attack: 0.0004, decay: 0.005 });
    }
  }

  // ---------- Gunshot [R278 punchy and clean; R285 Tarkov / CoD / Battlefield] ----------
  // Layers: mechanism, crack, punch, body, boom, tail; slapback echoes and a room; a compressor on top.
  // w: CONFIG.audio.gun.weapons[id]; p: a CONFIG.audio.gun variant (the style)
  function gunshot(ctx, out, t, w, p) {
    var vol = w.vol * p.vol * rnd(0.04), comp = ctx.createDynamicsCompressor(), sum = ctx.createGain();
    comp.threshold.value = p.comp; comp.knee.value = 6; comp.ratio.value = 4; comp.attack.value = 0.002; comp.release.value = 0.12;
    var mk = ctx.createGain(); mk.gain.value = p.makeup || 1.4; // make-up gain after the compressor
    sum.connect(comp); comp.connect(mk); mk.connect(out);
    if (p.room > 0) { var send = ctx.createGain(); send.gain.value = p.room; sum.connect(send); send.connect(sharedReverb(ctx, p.roomSecs, p.roomBright, out)); }
    if (p.slap > 0) {
      [1, 1.7].forEach(function (m, i) {
        var dl = ctx.createDelay(1), lp = ctx.createBiquadFilter(), g = ctx.createGain();
        dl.delayTime.value = p.slapMs * m; lp.type = 'lowpass'; lp.frequency.value = 2500 - i * 900; g.gain.value = p.slap * (i ? 0.55 : 1);
        sum.connect(dl); dl.connect(lp); lp.connect(g); g.connect(out);
      });
    }
    var sh = shaper(ctx, p.drive); sh.connect(sum);
    // mechanism: the action cycling (CoD leans on this); a second clack as it returns
    nz(ctx, sum, t, { type: 'bandpass', f: w.mechF, q: 3, vol: vol * p.mech, attack: 0.0004, decay: 0.02 });
    if (w.cycle) nz(ctx, sum, t + w.cycle, { type: 'bandpass', f: w.mechF * 1.2, q: 4, vol: vol * p.mech * 0.6, attack: 0.0004, decay: 0.018 });
    // crack: very short and bright, driven hard
    nz(ctx, sh, t, { type: 'highpass', f: 3000, vol: vol * p.crack, attack: 0.0003, decay: 0.009 });
    // punch: the mid "hit" that makes it feel strong
    nz(ctx, sh, t, { type: 'bandpass', f: w.punchF, q: 0.9, vol: vol * p.punch, attack: 0.0006, decay: 0.06 * (w.body / 0.11) });
    // body: bright to dark sweep
    nz(ctx, sum, t, { type: 'lowpass', f: w.crack, f2: w.crackEnd, q: 0.7, vol: vol * 0.7, attack: 0.0008, decay: w.body });
    // boom: low sine thump, soft-clipped
    osc(ctx, sh, t, { type: 'sine', f: w.thumpF, f2: w.thumpF * 0.5, vol: vol * p.boom * 0.8, attack: 0.001, decay: 0.18 * p.boomLen });
    // tail: the far rumble after the shot (Battlefield leans on this)
    nz(ctx, sum, t + 0.015, { type: 'lowpass', f: 600, f2: 200, vol: vol * p.tailVol, attack: 0.03, decay: p.tail });
    if (w.pump) {
      [0, 0.09].forEach(function (off, j) {
        nz(ctx, out, t + w.pump + off, { type: 'bandpass', f: j ? 2600 : 1700, q: 4, vol: 0.3, attack: 0.0008, decay: 0.03 });
        osc(ctx, out, t + w.pump + off, { type: 'triangle', f: j ? 380 : 260, vol: 0.1, decay: 0.05 });
      });
    }
  }

  // ---------- Real-life ballistic gunshots [R300: "loop 5 times ... more akin to real-life gunshots"] ----------
  // Each loop builds on the one before (p.loop = 1..5):
  //  1. the blast is a real pressure pulse (a sharp rise under 1 ms, an N-shaped wave) plus a fast-decaying burst
  //     and a low "chest" thump, written sample by sample instead of shaped noise
  //  2. a metal ship around it: dense early reflections (7 to 41 ms), hull ringing at a few low modes, a dark tail
  //  3. the gun's mechanics: slide or bolt cycling, the pump (casings on the floor removed: R301)
  //  4. what each gun is: the Carbine's supersonic crack, the Whisper's suppressed "pfft", the shotgun's long low boom
  //  5. never twice the same: several takes of the blast and a little saturation, like a real recording
  // w: CONFIG.audio.realGun.weapons[id]; p: a CONFIG.audio.realGun loop
  function blastBuffer(ctx, w, take, loopN) {
    ctx.__dtoBlast = ctx.__dtoBlast || {};
    var key = JSON.stringify(w) + '|' + take + '|' + Math.min(loopN, 4);
    if (ctx.__dtoBlast[key]) return ctx.__dtoBlast[key];
    var sr = ctx.sampleRate, len = Math.ceil(sr * 0.3), b = ctx.createBuffer(1, len, sr), d = b.getChannelData(0);
    var j = take ? function (x) { return x * (1 + (Math.random() * 2 - 1) * 0.12); } : function (x) { return x; };
    var nt = j(w.noiseTau), lt = j(w.lowTau), lowF = j(w.lowF);
    var aLp = 1 - Math.exp(-2 * Math.PI * w.blastLp / sr), aPf = 1 - Math.exp(-2 * Math.PI * 900 / sr);
    var rise = 0.00012, pos = j(w.posDur), neg = j(w.negDur), lp = 0, pf = 0, hpIn = 0, hpOut = 0, hpA = Math.exp(-2 * Math.PI * 50 / sr), peak = 0;
    var supp = w.suppressed ? 0.22 : 1;
    for (var i = 0; i < len; i++) {
      var t = i / sr, x = 0;
      // N-wave pressure pulse
      if (t < rise) x = t / rise;
      else if (t < pos) x = 1 - 1.4 * (t - rise) / (pos - rise);
      else if (t < pos + neg) x = -0.4 * Math.cos(Math.PI / 2 * (t - pos) / neg);
      x *= w.pulse * supp;
      // the burst of hot gas: noise falling away fast, darkened
      var n = (Math.random() * 2 - 1) * Math.exp(-t / nt);
      lp += (n - lp) * aLp; x += lp * w.burst * supp * 2;
      // low thump
      x += w.lowAmt * supp * Math.sin(2 * Math.PI * lowF * t) * Math.exp(-t / lt) * Math.min(1, t / 0.0015);
      if (loopN >= 4) {
        // supersonic crack: a second, much shorter and sharper N-wave right at the start
        if (w.crack && t < 0.0004) x += w.crack * (t < 0.00005 ? t / 0.00005 : t < 0.0003 ? 1 - 2 * (t - 0.00005) / 0.00025 : -1 + (t - 0.0003) / 0.0001);
        // suppressor: the gas leaving the can, a soft dark "pfft"
        if (w.suppressed) { var m = (Math.random() * 2 - 1) * Math.exp(-t / 0.03) * Math.min(1, t / 0.004); pf += (m - pf) * aPf; x += pf * 1.6; }
        // the shotgun's longer, lower push
        if (w.boom) x += w.boom * Math.sin(2 * Math.PI * lowF * 0.6 * t) * Math.exp(-t / (lt * 2)) * Math.min(1, t / 0.004);
      }
      hpOut = hpA * (hpOut + x - hpIn); hpIn = x; d[i] = hpOut; // remove the DC the pulse leaves
      if (Math.abs(hpOut) > peak) peak = Math.abs(hpOut);
    }
    for (i = 0; i < len; i++) d[i] /= peak || 1;
    ctx.__dtoBlast[key] = b; return b;
  }

  // 2026-11-29 (the sound breaking in bursts): the room is built once per output and shape, and each shot sends into it
  // at its own refl / ring / tail levels (it was 6 delays, 6 panners and 5 filters per shot, alive for the whole tail).
  // Same sum, except the small random spread of the echo times (5%) and ring modes (3%) is now picked once per room
  function realRoom(ctx, src, dest, p) {
    var key = p.refLp + '|' + (p.modes || []).join(',');
    ctx.__dtoRoom = ctx.__dtoRoom || new WeakMap();
    var m = ctx.__dtoRoom.get(dest); if (!m) { m = {}; ctx.__dtoRoom.set(dest, m); }
    var R = m[key];
    if (!R) {
      R = m[key] = { refl: ctx.createGain(), ring: ctx.createGain() };
      var hp = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter();
      hp.type = 'highpass'; hp.frequency.value = 150; lp.type = 'lowpass'; lp.frequency.value = p.refLp;
      R.refl.connect(hp); hp.connect(lp);
      [0.007, 0.011, 0.017, 0.023, 0.031, 0.041].forEach(function (ms, i) {
        var dl = ctx.createDelay(0.1), g = ctx.createGain();
        dl.delayTime.value = ms * rnd(0.05); g.gain.value = Math.pow(0.78, i);
        lp.connect(dl); dl.connect(g); g.connect(panned(ctx, dest, i % 2 ? 0.5 : -0.5));
      });
      (p.modes || []).forEach(function (f) {
        var bp = ctx.createBiquadFilter();
        bp.type = 'bandpass'; bp.frequency.value = f * rnd(0.03); bp.Q.value = 30;
        R.ring.connect(bp); bp.connect(dest);
      });
    }
    var sr = ctx.createGain(); sr.gain.value = p.refl; src.connect(sr); sr.connect(R.refl);
    if (p.modes && p.modes.length) { var sg = ctx.createGain(); sg.gain.value = p.ring; src.connect(sg); sg.connect(R.ring); }
    var tg = ctx.createGain(); tg.gain.value = p.tail;
    src.connect(tg); tg.connect(sharedReverb(ctx, p.tailSecs, p.tailBright, dest));
  }

  function metalClick(ctx, out, t, f, vol) {
    nz(ctx, out, t, { type: 'bandpass', f: f, q: 6, vol: vol, attack: 0.0004, decay: 0.008 });
    osc(ctx, out, t, { type: 'triangle', f: f * 0.62, vol: vol * 0.3, decay: 0.04 });
  }

  function realMechanics(ctx, out, t, w, p) {
    var m = p.mech;
    if (w.cycle) { metalClick(ctx, out, t + w.cycle, 3800 * rnd(0.05), m); metalClick(ctx, out, t + w.cycle + w.cycle2, 3000 * rnd(0.05), m * 1.2); }
    if (w.pump) {
      nz(ctx, out, t + w.pump, { type: 'bandpass', f: 1400, q: 3, vol: m * 1.4, attack: 0.004, decay: 0.05 });
      metalClick(ctx, out, t + w.pump + 0.04, 1900, m * 1.6);
      nz(ctx, out, t + w.pump + 0.13, { type: 'bandpass', f: 1700, q: 3, vol: m * 1.2, attack: 0.004, decay: 0.04 });
      metalClick(ctx, out, t + w.pump + 0.16, 2400, m * 1.8);
    }
  }

  function realShot(ctx, out, t, w, p) {
    var L = p.loop, vol = w.vol * p.vol * rnd(0.03), take = L >= 5 ? 1 + Math.floor(Math.random() * 4) : 0;
    var src = ctx.createBufferSource(), g = ctx.createGain(), bus = ctx.createGain(), dest = out;
    src.buffer = blastBuffer(ctx, w, take, L); g.gain.value = vol; src.connect(g);
    // Loop 5's "recording": a soft clip on the blast only (no limiter: Chrome's compressor delays and blunts the first
    // millisecond, which is what makes a shot sound real)
    if (L >= 5) { var sh = shaper(ctx, p.drive); g.connect(sh); sh.connect(bus); } else g.connect(bus);
    bus.connect(dest);
    if (L >= 2) realRoom(ctx, g, dest, p);
    if (L >= 3) realMechanics(ctx, dest, t, w, p);
    src.start(t);
  }

  // ---------- Recorded gunshot, shaped per gun (2026-11-16, Laurent: "use a sound with more intensity, like this
  // one, as a base sound, then modify it to fit our various needs") ----------
  // One recording (GUN_SAMPLE_DATA.base, src/gun-sample-data.js) decoded once; AudioBuffers work in any context, so
  // the game, the sound board and offline renders share it. ready(): the buffer, or null while it is decoding.
  // R383: a second recording (GUN_SAMPLE_DATA.ricochet) for the whiz and the impact ping; any key loads the same way
  var samples = {}, sampleP = {}, gunSample = null;
  function loadSample(ctx, name) {
    if (sampleP[name] || typeof GUN_SAMPLE_DATA === 'undefined' || !GUN_SAMPLE_DATA[name] || !ctx) return sampleP[name] || Promise.resolve(null);
    var bin = atob(GUN_SAMPLE_DATA[name]), u = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    sampleP[name] = new Promise(function (ok, no) { ctx.decodeAudioData(u.buffer, ok, no); }).then(function (b) {
      // the decoder pads the start (and the ricochet has a second of silence): begin 1 ms before the first sample over 5% of the peak
      var d = b.getChannelData(0), pk = 0, j;
      for (j = 0; j < d.length; j++) pk = Math.max(pk, Math.abs(d[j]));
      for (j = 0; j < d.length && Math.abs(d[j]) < pk * 0.05; j++);
      samples[name] = { b: b, start: Math.max(0, j / b.sampleRate - 0.001), peak: pk };
      if (name === 'base') gunSample = samples[name];
      return samples[name];
    }, function () { sampleP[name] = null; return null; });
    return sampleP[name];
  }
  function loadGunSample(ctx) { // every recording in GUN_SAMPLE_DATA (R384: the impacts too); resolves with the gunshot base
    if (typeof GUN_SAMPLE_DATA === 'undefined') return Promise.resolve(null);
    return Promise.all(Object.keys(GUN_SAMPLE_DATA).map(function (k) { return loadSample(ctx, k); })).then(function () { return samples.base || null; }); // R391: waits for all (guns have their own now)
  }
  // A shaped one-shot from a loaded recording. o: { vol, rate, rateVar, volVar, skip (s into the recording after its
  // start), len, fade (s of output), fadeIn, hp, lp (Hz), drive }. Returns false while the recording is decoding.
  // 2026-11-27 (Laurent): one recorded heartbeat (CONFIG.audio.heartbeat; takes bdy_heartbeat_N), never the same take twice in a row.
  // which: 'lowHealth' | 'death'; k: times its vol. False while the takes decode (the caller plays its synth thump then)
  var heartLast = null;
  function heartbeat(ctx, out, t, which, k) {
    var H = typeof CONFIG !== 'undefined' && CONFIG.audio.heartbeat; if (!H || !H.on || typeof GUN_SAMPLE_DATA === 'undefined') return false;
    var pre = H.takes + '_', ts = Object.keys(GUN_SAMPLE_DATA).filter(function (n) { return n.indexOf(pre) === 0 && samples[n]; });
    if (!ts.length) { Object.keys(GUN_SAMPLE_DATA).forEach(function (n) { if (n.indexOf(pre) === 0) loadSample(ctx, n); }); return false; }
    var pool = ts.length > 1 ? ts.filter(function (n) { return n !== heartLast; }) : ts, n = pool[Math.floor(Math.random() * pool.length)], P = H[which] || {};
    heartLast = n;
    return !!playSample(ctx, out, t, n, { vol: (P.vol || 0.5) * (k == null ? 1 : k), rate: 1, from: 0, len: samples[n].b.duration, fade: 0.08, lp: P.lp || undefined });
  }
  function playSample(ctx, out, t, name, o) {
    var s = samples[name]; if (!s) return false;
    var rate = o.rate * rnd(o.rateVar || 0), vol = o.vol * rnd(o.volVar || 0);
    var src = ctx.createBufferSource(), hp = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = s.b; src.playbackRate.value = rate;
    hp.type = 'highpass'; hp.frequency.value = o.hp || 20; lp.type = 'lowpass'; lp.frequency.value = o.lp || 20000;
    src.connect(hp); hp.connect(lp);
    var head = lp; if (o.drive) { var sh = shaper(ctx, o.drive); lp.connect(sh); head = sh; }
    head.connect(g); g.connect(out);
    g.gain.value = 0; // 2026-11-18: fadeIn (s) for a cut from the middle of a take (the elevator), else it starts at full
    if (o.fadeIn) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + o.fadeIn); } else g.gain.setValueAtTime(vol, t);
    g.gain.setValueAtTime(vol, t + Math.max(0.003, o.len - o.fade, o.fadeIn || 0)); g.gain.linearRampToValueAtTime(0.0001, t + o.len);
    var off = o.from != null ? o.from : s.start + (o.skip || 0); // 2026-11-16: from = s into the file itself (a cut of a longer take)
    src.start(t, off, o.len * rate + 0.02);
    // a handle (truthy, as before): stop(at, fade) fades it out early (a held drag let go)
    return { src: src, g: g, end: t + o.len, stop: function (at, fd) {
      if (at >= this.end) return; fd = fd || 0.1; var gg = g.gain;
      gg.cancelScheduledValues(at); gg.setValueAtTime(Math.max(0.0001, vol), at); gg.linearRampToValueAtTime(0.0001, at + fd);
      try { src.stop(at + fd + 0.02); } catch (e) {} this.end = at; } };
  }
  function copyO(a, b) { var o = {}, k; for (k in a) o[k] = a[k]; if (b) for (k in b) o[k] = b[k]; return o; }
  // A weighted pick among opts, never last (unless it is the only one)
  function pickW(opts, W, last) {
    if (opts.length > 1) opts = opts.filter(function (k) { return k !== last; });
    var tot = 0; opts.forEach(function (k) { tot += W[k] || 0; });
    var x = Math.random() * tot; for (var i = 0; i < opts.length; i++) { x -= W[opts[i]] || 0; if (x < 0) return opts[i]; }
    return opts[opts.length - 1];
  }
  // 2026-11-16 smoking recordings (CONFIG.audio.sampleSmoke). Cough: one take or two chained, never the same pick twice in a
  // row. Returns the hack times (s after t) for the view kicks, or null while decoding
  function coughSample(ctx, out, t, P) {
    var ids = Object.keys(P.takes).filter(function (k) { return samples[P.takes[k].s]; });
    if (!ids.length) return null;
    var opts = ids.slice(), fits = ids.filter(function (a) { return ids.some(function (b) { return b !== a && P.takes[a].len + P.takes[b].len + P.chain.gap[0] <= P.maxLen; }); });
    if (fits.length) opts.push('chain');
    var pick = pickW(opts, P.weights, coughSample.last), hits = [];
    coughSample.last = pick;
    function one(k, at, volK) {
      var o = copyO(P.takes[k]); o.vol *= volK;
      playSample(ctx, out, at, o.s, o);
      o.hits.forEach(function (h) { hits.push(at - t + h); }); // the take's own hack times (its few % of pitch drift ignored)
      return o.len;
    }
    var at = t + P.lead;
    if (pick === 'chain') {
      var a = fits[Math.floor(Math.random() * fits.length)];
      var bs = ids.filter(function (b) { return b !== a && P.takes[a].len + P.takes[b].len + P.chain.gap[0] <= P.maxLen; }), b = bs[Math.floor(Math.random() * bs.length)];
      var room = P.maxLen - P.takes[a].len - P.takes[b].len, gap = Math.min(room, P.chain.gap[0] + Math.random() * (P.chain.gap[1] - P.chain.gap[0]));
      var la = one(a, at, 1); one(b, at + la + gap, P.chain.vol);
      hits.pick = a + '+' + b;
    } else { one(pick, at, 1); hits.pick = pick; }
    return hits;
  }
  // A drag: the breath in plus the burning cigarette (A, B or both mixed, never the same pick twice). short: the light-up's draw.
  // Returns { stop(at), pick } (stop fades both out when Fire is let go), or null while decoding
  // 2026-11-16 (Laurent: "more variety"): a pitch for this play of key, a fresh offset in +/-o.rateVar at least
  // o.pitchStep x rateVar away from that key's last one (rerolled a few times, like the guns), so two in a row never match
  var lastPitch = {};
  function freshRate(key, o) {
    var v = o.rateVar || 0, step = (o.pitchStep || 0) * v, last = lastPitch[key], off = 0;
    for (var i = 0; i < 8; i++) { off = (Math.random() * 2 - 1) * v; if (last == null || Math.abs(off - last) >= step) break; }
    lastPitch[key] = off; return copyO(o, { rate: o.rate * (1 + off), rateVar: 0 });
  }
  function dragSample(ctx, out, t, P, short) {
    var ids = Object.keys(P.burn).filter(function (k) { return samples[P.burn[k].s]; });
    if (!ids.length || !samples[P.breath.s]) return null;
    var pick = pickW(ids.concat(ids.length > 1 ? ['mix'] : []), P.weights, dragSample.last), hs = [];
    dragSample.last = pick;
    function cut(o, key) { o = freshRate(key, o); return short ? copyO(o, { len: Math.min(o.len, P.light.len), fade: Math.min(o.fade, P.light.fade) }) : o; }
    hs.push(playSample(ctx, out, t, P.breath.s, cut(P.breath, 'breathIn')));
    function one(k, at, volK) { var o = cut(P.burn[k], 'burn' + k); o.vol *= volK; hs.push(playSample(ctx, out, at, o.s, o)); }
    if (pick === 'mix') ids.forEach(function (k, i) { one(k, t + (i ? Math.random() * P.mix.offset : 0), P.mix.vol); });
    else one(pick, t, 1);
    return { pick: pick, stop: function (at) { hs.forEach(function (h) { if (h) h.stop(at, P.release); }); } };
  }
  // 2026-11-16 lighter: a spark, take A, B or both (never the same choice twice); returns the pick or null while decoding
  function lighterSpark(ctx, out, t, P) {
    var ids = Object.keys(P.takes).filter(function (k) { return samples[P.takes[k].s]; });
    if (!ids.length) return null;
    var pick = pickW(ids.concat(ids.length > 1 ? ['mix'] : []), P.weights, lighterSpark.last);
    lighterSpark.last = pick;
    function one(k, at, volK) { var o = copyO(P.takes[k]); o.vol *= volK; playSample(ctx, out, at, o.s, o); }
    if (pick === 'mix') ids.forEach(function (k, i) { one(k, t + (i ? Math.random() * P.mix.offset : 0), P.mix.vol); });
    else one(pick, t, 1);
    return pick;
  }
  // A stretch of a recording made into a seamless loop: the last xfade s are faded into the start (built once per name)
  var loops = {};
  function loopBuffer(ctx, name, from, to, xf) {
    var key = name + ':' + from + ':' + to + ':' + xf; if (loops[key]) return loops[key];
    var s = samples[name]; if (!s) return null;
    var b = s.b, sr = b.sampleRate, a = Math.floor(from * sr), e = Math.min(b.length, Math.floor(to * sr)), x = Math.floor(xf * sr), n = e - a - x;
    var L = ctx.createBuffer(b.numberOfChannels, n, sr);
    for (var c = 0; c < b.numberOfChannels; c++) {
      var src = b.getChannelData(c), d = L.getChannelData(c);
      for (var i = 0; i < n; i++) d[i] = src[a + x + i]; // the body, after the crossfade zone
      for (var j = 0; j < x; j++) { var k = j / x; d[n - x + j] = src[a + x + n - x + j] * Math.cos(k * Math.PI / 2) + src[a + j] * Math.sin(k * Math.PI / 2); } // tail into head (equal power)
    }
    // the loop's end now flows into src[a + x], which is where the buffer starts
    return (loops[key] = L);
  }
  // The lighter flame: the loop through the softening chain. Returns { gain, stop(at) } (gain at 0: the caller fades it), or null
  function flameLoop(ctx, out, t, P) {
    var L = loopBuffer(ctx, P.s, P.from, P.to, P.xfade); if (!L) return null;
    var src = ctx.createBufferSource(), hp = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter(), cp = ctx.createDynamicsCompressor(), g = ctx.createGain();
    src.buffer = L; src.loop = true; src.playbackRate.value = P.rate * rnd(P.rateVar || 0);
    hp.type = 'highpass'; hp.frequency.value = P.hp; lp.type = 'lowpass'; lp.frequency.value = P.lp;
    cp.threshold.value = P.comp.threshold; cp.ratio.value = P.comp.ratio; cp.attack.value = P.comp.attack; cp.release.value = P.comp.release; cp.knee.value = 6;
    src.connect(hp); hp.connect(lp); lp.connect(cp); cp.connect(g); g.connect(out); g.gain.value = 0;
    src.start(t, Math.random() * L.duration); // a fresh place in the loop each time
    return { gain: g.gain, stop: function (at) { try { src.stop(at); } catch (e) {} } };
  }
  // The breath out, cut to len s (the exhale's length); false while decoding
  function exhaleSample(ctx, out, t, P, len) {
    if (!samples[P.s]) return false;
    var L = Math.max(P.minLen, Math.min(P.len, len || P.len));
    return !!playSample(ctx, out, t, P.s, copyO(freshRate('exhale', P), { len: L, fade: Math.min(P.fade, L * 0.5) }));
  }
  // R389: glass breaking. Picks A, B or both mixed by G.weights, never the same choice twice in a row; small: an item
  function glassBreak(ctx, out, t, G, small) {
    var ids = Object.keys(G.takes).filter(function (k) { return samples[G.takes[k].s]; });
    if (!ids.length) return false;
    var opts = ids.concat(ids.length > 1 ? ['mix'] : []).filter(function (k) { return k !== glassBreak.last || ids.length === 1; });
    var tot = 0; opts.forEach(function (k) { tot += G.weights[k] || 0; });
    var x = Math.random() * tot, pick = opts[opts.length - 1];
    for (var i = 0; i < opts.length; i++) { x -= G.weights[opts[i]] || 0; if (x < 0) { pick = opts[i]; break; } }
    glassBreak.last = pick;
    function one(k, at, volK) {
      var o = {}, f; for (f in G.takes[k]) o[f] = G.takes[k][f];
      o.vol *= volK; if (small) { o.vol *= G.item.vol; o.rate *= G.item.rate; o.len = Math.min(o.len, G.item.len); o.fade = Math.min(o.fade, o.len * 0.5); }
      playSample(ctx, out, at, o.s, o);
    }
    if (pick === 'mix') { var first = Math.random() < 0.5 ? ids[0] : ids[1]; ids.forEach(function (k) { one(k, k === first ? t : t + Math.random() * G.mix.offset, G.mix.vol); }); }
    else one(pick, t, 1);
    return pick;
  }

  // w: CONFIG.audio.sampleGun.weapons[id]; p: a sampleGun variant; S: CONFIG.audio.sampleGun (room, the synth pulse)
  // rate: speed and pitch together (below 1 = bigger and lower, and the tail stretches); len / fade: where the
  // recording is cut (s of output); hp / lp: Hz; low: dB shelf at lowF; mid: dB bell at midF; drive: saturation
  function sampleShot(ctx, out, t, w, p, S, synthW) {
    var s = samples[w.s || 'base']; if (!s) return false; // R391: a gun may name its own recording
    // R390: every shot of the same gun lands on a different pitch: a fresh offset in +/-pitchVar, at least
    // pitchStep x pitchVar away from that gun's last shot (rerolled a few times), so shots in a row never match
    ctx.__gunPitch = ctx.__gunPitch || new Map();
    var last = ctx.__gunPitch.get(w), off = 0, step = (p.pitchStep || 0) * p.pitchVar;
    for (var tries = 0; tries < 8; tries++) { off = (Math.random() * 2 - 1) * p.pitchVar; if (last == null || Math.abs(off - last) >= step) break; }
    ctx.__gunPitch.set(w, off);
    var rate = w.rate * (1 + off), vol = w.vol * p.vol * rnd(p.volVar), len = w.len;
    var src = ctx.createBufferSource(); src.buffer = s.b; src.playbackRate.value = rate;
    var hp = ctx.createBiquadFilter(), low = ctx.createBiquadFilter(), mid = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
    hp.type = 'highpass'; hp.frequency.value = w.hp; hp.Q.value = 0.7;
    low.type = 'lowshelf'; low.frequency.value = w.lowF; low.gain.value = w.low;
    mid.type = 'peaking'; mid.frequency.value = w.midF; mid.Q.value = 0.9; mid.gain.value = w.mid;
    lp.type = 'lowpass'; lp.frequency.value = w.lp; lp.Q.value = 0.7;
    src.connect(hp); hp.connect(low); low.connect(mid); mid.connect(lp);
    var head = lp; if (w.drive) { var sh = shaper(ctx, w.drive); lp.connect(sh); head = sh; }
    head.connect(g); g.connect(out);
    // R393: skip (s into the recording) cuts a slow start; a 1 ms ramp in so the cut doesn't click
    g.gain.value = 0; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + (w.skip ? 0.001 : 0.00002));
    g.gain.setValueAtTime(vol, t + Math.max(0.005, len - w.fade)); g.gain.linearRampToValueAtTime(0.0001, t + len);
    src.start(t, s.start + (w.skip || 0), len * rate + 0.02);
    if (S.choke != null) { // a new shot from the same gun pulls the last one's tail down to choke (full auto stays under 0 dBFS)
      ctx.__gunChoke = ctx.__gunChoke || new Map();
      var prev = ctx.__gunChoke.get(w);
      if (prev && prev.end > t) { var tc = Math.max(ctx.currentTime, t - 0.006); prev.g.gain.cancelScheduledValues(tc); prev.g.gain.setValueAtTime(prev.vol, tc); prev.g.gain.linearRampToValueAtTime(prev.vol * S.choke, t + 0.002); prev.g.gain.linearRampToValueAtTime(0.0001, prev.end); }
      ctx.__gunChoke.set(w, { g: g, vol: vol, end: t + len });
    }
    if (p.room && S.room) { // the metal ship around the shot (realGun loop 2's room, scaled per gun)
      var R = {}, k; for (k in S.room) R[k] = S.room[k];
      R.refl *= p.room * w.room; R.ring *= p.room * w.room; R.tail *= p.room * w.room;
      if (R.refl > 0.001) realRoom(ctx, g, out, R);
    }
    if (p.pulse && synthW) { // the synth's pressure pulse under the attack, for a harder first millisecond
      var ps = ctx.createBufferSource(), pg = ctx.createGain();
      ps.buffer = blastBuffer(ctx, synthW, 0, 4); pg.gain.value = vol * p.pulse * (w.pulse == null ? 1 : w.pulse);
      ps.connect(pg); pg.connect(out); ps.start(t);
    }
    return true;
  }

  // Lower a gain node by duckDb for a moment (priority 1 cues) [R279]
  function duck(ctx, gainNode, m) {
    var now = ctx.currentTime, g = gainNode.gain;
    g.cancelScheduledValues(now); g.setValueAtTime(g.value, now);
    g.setTargetAtTime(dbToGain(m.duckDb), now, m.duckAttack / 3);
    g.setTargetAtTime(1, now + m.duckAttack + m.duckRelease, 0.15);
  }

  // Loudness from distance, the same curve the game uses for drips and cable crackle: (1 - d/range)^1.5
  function falloff(d, range) { return d >= range ? 0 : Math.pow(1 - d / range, 1.5); }

  // A place in the world for a sound: direction from an HRTF panner, loudness from falloff(), and an optional
  // closed-door muffle [R280]. Returns the node to play into.
  function place(ctx, out, x, z, range, behindDoor, m) {
    var d = Math.sqrt(x * x + z * z), g = ctx.createGain();
    g.gain.value = falloff(d, range) * (behindDoor ? dbToGain(m.doorMuffleDb) : 1);
    var node = g, pn = ctx.createPanner();
    pn.panningModel = 'HRTF'; pn.distanceModel = 'linear'; pn.rolloffFactor = 0; // loudness is ours, direction is the panner's
    if (pn.positionX) { pn.positionX.value = x; pn.positionY.value = 0; pn.positionZ.value = z; } else pn.setPosition(x, 0, z);
    g.connect(pn);
    if (behindDoor) { var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = m.doorMuffleHz; pn.connect(lp); lp.connect(out); }
    else pn.connect(out);
    return node;
  }

  return {
    noiseBuf: noiseBuf, brownBuf: brownBuf, rnd: rnd, dbToGain: dbToGain, env: env, nz: nz, osc: osc,
    panned: panned, shaper: shaper, reverb: reverb, sharedReverb: sharedReverb,
    click: click, skitter: skitter, warmTaps: warmTaps, hiss: hiss, gunshot: gunshot, realShot: realShot, blastBuffer: blastBuffer, loadGunSample: loadGunSample, loadSample: loadSample, playSample: playSample, heartbeat: heartbeat, glassBreak: glassBreak, coughSample: coughSample, dragSample: dragSample, exhaleSample: exhaleSample, lighterSpark: lighterSpark, flameLoop: flameLoop, loopBuffer: loopBuffer, sampleReady: function (n) { return samples[n] || null; }, sampleShot: sampleShot, gunSampleReady: function () { return gunSample; }, duck: duck, falloff: falloff, place: place
  };
})();
