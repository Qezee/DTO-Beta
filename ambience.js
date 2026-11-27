// Ambient bed (sound pass 1, 2026-11-13): Dead Space as the reference, deep and unsettling, no music [R276, R281].
// Two buses: "power" layers (machine hum, vent air, lamp crackle, pump) stop when the Fusebox is off; "hull"
// layers (rumble, groans, distant bangs, swells) stay at CONFIG.audio.ambience.powerOffHull of their level.
// Works live (it schedules its own events) or in an OfflineAudioContext (call schedule(0, seconds) once).
var Ambience = (function () {
  'use strict';
  var K = SoundKit;

  // p: a CONFIG.audio.ambience variant; shared: CONFIG.audio.ambience
  function create(ctx, out, p, shared, opts) {
    opts = opts || {};
    // 2026-11-23 (R1354): a map's take names a base variant (p.base) and changes only some of its numbers
    if (p.base && shared.variants && shared.variants[p.base]) p = Object.assign({}, shared.variants[p.base], p);
    var live = [], timer = null, scheduledTo = 0, powerLog = [{ t: 0, on: opts.powerOn !== false }];
    var bed = ctx.createGain(); bed.gain.value = shared.level; bed.connect(out);
    var powerBus = ctx.createGain(), hullBus = ctx.createGain(), swellBus = ctx.createGain();
    powerBus.connect(bed); hullBus.connect(bed); swellBus.connect(bed);
    var swellOff = shared.powerOffSwell != null ? shared.powerOffSwell : shared.powerOffHull;
    if (!powerLog[0].on) { powerBus.gain.value = 0.0001; hullBus.gain.value = shared.powerOffHull; swellBus.gain.value = swellOff; }
    var swellVerb = K.reverb(ctx, 3.2, 0.06), swellIn = ctx.createGain();
    swellIn.gain.value = p.verb * 2; swellIn.connect(swellVerb); swellVerb.connect(swellBus);
    var verb = K.reverb(ctx, 3.2, 0.06), verbIn = ctx.createGain();
    verbIn.gain.value = p.verb * 2; verbIn.connect(verb); verb.connect(hullBus);

    function loop(buf, filterType, f, q) {
      var s = ctx.createBufferSource(), fl = ctx.createBiquadFilter();
      s.buffer = buf; s.loop = true; fl.type = filterType; fl.frequency.value = f; if (q) fl.Q.value = q;
      s.connect(fl); s.start(0, Math.random() * 1.5); live.push(s); return fl;
    }
    function lfo(rate, depth, param) {
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = rate; g.gain.value = depth; o.connect(g); g.connect(param); o.start(); live.push(o);
    }
    function tone(type, f, vol, dest) {
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.value = f; g.gain.value = vol; o.connect(g); g.connect(dest); o.start(); live.push(o); return o;
    }

    // Hull rumble: low brown noise plus two low sines a fifth apart, slightly out of tune (beats slowly)
    var rum = loop(K.brownBuf(ctx), 'lowpass', 120), rumG = ctx.createGain();
    rumG.gain.value = p.rumble; rum.connect(rumG); rumG.connect(hullBus);
    lfo(0.05, 45, rum.frequency);
    tone('sine', p.rumbleF, p.rumble * 0.22, hullBus); tone('sine', p.rumbleF * 1.5 * 1.008, p.rumble * 0.12, hullBus);

    // Machine hum (power): mains-like buzz with a wobble; winds down in pitch when the power goes
    var humLp = ctx.createBiquadFilter(), humG = ctx.createGain();
    humLp.type = 'lowpass'; humLp.frequency.value = 320; humG.gain.value = p.hum; humLp.connect(humG); humG.connect(powerBus);
    var hums = [tone('sawtooth', p.humF, 1, humLp), tone('sine', p.humF * 2, 0.5, humLp), tone('sine', p.humF * 3, 0.2, humLp)];
    var humBase = [p.humF, p.humF * 2, p.humF * 3];
    lfo(0.3, p.hum * 0.25, humG.gain);
    if (!powerLog[0].on) hums.forEach(function (o, i) { o.frequency.value = humBase[i] * 0.35; });

    // Vent air (power): band-passed noise that slowly breathes
    var vent = loop(K.noiseBuf(ctx), 'bandpass', p.ventF, 0.7), ventG = ctx.createGain();
    ventG.gain.value = p.vent; vent.connect(ventG); ventG.connect(powerBus);
    lfo(0.09, p.vent * 0.45, ventG.gain); lfo(0.031, p.ventF * 0.2, vent.frequency);

    // ---- 2026-11-23 (R1354, Laurent: "each map had its own ambience sounds made by its unique systems"): map layers, all 0 = off ----
    // Generator (power): two low saws a hair apart through a low-pass, chugging at genThrob a second (an engine firing)
    if (p.gen > 0) {
      var genLp = ctx.createBiquadFilter(), genG = ctx.createGain(); genLp.type = 'lowpass'; genLp.frequency.value = 240; genG.gain.value = p.gen * 0.6;
      genLp.connect(genG); genG.connect(powerBus);
      tone('sawtooth', p.genF, 1, genLp); tone('sawtooth', p.genF * 2.013, 0.5, genLp);
      var gnz = loop(K.brownBuf(ctx), 'lowpass', 160), gnG = ctx.createGain(); gnG.gain.value = p.gen * 1.5; gnz.connect(gnG); gnG.connect(genG);
      lfo(p.genThrob || 1.5, p.gen * 0.45, genG.gain);
    }
    // Air handlers (power): a second, brighter vent band with fan blades fluttering at airFlutter a second
    if (p.air > 0) {
      var air = loop(K.noiseBuf(ctx), 'bandpass', p.airF || 700, 0.9), airG = ctx.createGain();
      airG.gain.value = p.air; air.connect(airG); airG.connect(powerBus);
      lfo(p.airFlutter || 8, p.air * 0.3, airG.gain); lfo(0.05, (p.airF || 700) * 0.1, air.frequency);
    }
    // Ring rotation (hull): the rumble swells once every rotPeriod s, with a low swish of air passing the hull at the swell
    if (p.rot > 0 && p.rotPeriod > 0) {
      lfo(1 / p.rotPeriod, p.rumble * p.rot, rumG.gain);
      var sw = loop(K.noiseBuf(ctx), 'bandpass', p.rotF || 260, 1.4), swG = ctx.createGain();
      swG.gain.value = p.rot * 0.06; sw.connect(swG); swG.connect(hullBus); lfo(1 / p.rotPeriod, p.rot * 0.06, swG.gain);
    }

    function powerAt(t) { var on = powerLog[0].on; powerLog.forEach(function (e) { if (e.t <= t) on = e.on; }); return on; }
    function pan() { return (Math.random() * 2 - 1) * 0.9; }
    function dryAndVerb(dry) { var g = ctx.createGain(); g.gain.value = dry; g.connect(hullBus); return g; }

    // One-off events, each on its own random clock
    var next = { creak: 0, bang: 0, crackle: 0, pump: 0, swell: 0, drill: 0, comp: 0, beep: 0 };
    var every = { creak: p.creakEvery, bang: p.bangEvery, crackle: p.crackleEvery, pump: p.pumpEvery, swell: p.swellEvery, drill: p.drillEvery, comp: p.compEvery, beep: p.beepEvery };
    var gain = { creak: p.creak, bang: p.bang, crackle: p.crackle, pump: p.pump, swell: p.swell, drill: p.drill, comp: p.comp, beep: p.beep };
    function jitter(k) { return k === 'pump' ? K.rnd(0.06) : k === 'comp' ? 0.8 + Math.random() * 0.4 : 0.5 + Math.random(); }

    // A noise band whose loudness chatters at rate a second (a drill bit, a compressor's whine): fades in over a, holds, fades over r
    function chatter(t, f, q, vol, rate, depth, a, hold, r, dest, f2) {
      var src = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), am = ctx.createGain(), g = ctx.createGain(), o = ctx.createOscillator(), od = ctx.createGain(), end = t + a + hold + r;
      src.buffer = K.noiseBuf(ctx); src.loop = true; bp.type = 'bandpass'; bp.Q.value = q;
      bp.frequency.setValueAtTime(f2 || f, t); bp.frequency.linearRampToValueAtTime(f, t + a);
      am.gain.value = 1 - depth; o.frequency.value = rate; od.gain.value = depth; o.connect(od); od.connect(am.gain);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.setValueAtTime(vol, t + a + hold); g.gain.linearRampToValueAtTime(0.0001, end);
      src.connect(bp); bp.connect(am); am.connect(g); g.connect(dest);
      src.start(t, Math.random() * 1.5); src.stop(end + 0.05); o.start(t); o.stop(end + 0.05);
    }
    var play = {
      // R1354 The RIG: a drill biting rock somewhere below (power): spins up, grinds with a chattering bite, winds down; mostly reverb
      drill: function (t) {
        if (!powerAt(t)) return;
        var pn = pan(), wet = K.panned(ctx, verbIn, pn), dry = K.panned(ctx, powerBus, pn), dur = 2.5 + Math.random() * 3, f = p.drillF * (0.85 + Math.random() * 0.3);
        [[wet, 1], [dry, 0.35]].forEach(function (d) { chatter(t, f, 3, gain.drill * d[1], 14 + Math.random() * 14, 0.6, 0.6, dur, 0.9, d[0], f * 0.5); });
        K.nz(ctx, dry, t + 0.6 + dur * Math.random(), { type: 'lowpass', f: 200, vol: gain.drill * 0.8, attack: 0.004, decay: 0.3 }); // the bit catching
      },
      // R1354 Asclepius: a cold-storage compressor cycling (power): a clunk, a low motor and a thin whine for compLen s, a clunk and shudder off
      comp: function (t) {
        if (!powerAt(t)) return;
        var len = p.compLen || 12, pn = -0.4 + Math.random() * 0.8, d = K.panned(ctx, powerBus, pn), lp = ctx.createBiquadFilter(), g = ctx.createGain(), o = ctx.createOscillator(), o2 = ctx.createOscillator();
        lp.type = 'lowpass'; lp.frequency.value = 300; o.type = 'sawtooth'; o2.type = 'sawtooth'; o.frequency.value = p.compF; o2.frequency.value = p.compF * 1.5 * 1.01;
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain.comp, t + 1.2); g.gain.setValueAtTime(gain.comp, t + 1.2 + len); g.gain.linearRampToValueAtTime(0.0001, t + 2.2 + len);
        o.connect(lp); o2.connect(lp); lp.connect(g); g.connect(d); o.start(t); o2.start(t); o.stop(t + len + 2.3); o2.stop(t + len + 2.3);
        chatter(t, p.compWhine || 2400, 9, gain.comp * 0.25, 50, 0.3, 1.5, len, 1.5, d);
        K.nz(ctx, d, t, { type: 'lowpass', f: 380, vol: gain.comp * 2, attack: 0.002, decay: 0.12 });
        K.nz(ctx, d, t + len + 1.6, { type: 'lowpass', f: 320, vol: gain.comp * 2.4, attack: 0.002, decay: 0.2 });
        K.nz(ctx, d, t + len + 1.75, { type: 'lowpass', f: 260, vol: gain.comp * 1.2, attack: 0.01, decay: 0.35 });
      },
      // R1354 Asclepius: a monitor beeping in a room far off (power): 1 to 3 short beeps, rough (noise in the band) and mostly reverb
      beep: function (t) {
        if (!powerAt(t)) return;
        var pn = pan(), wet = K.panned(ctx, verbIn, pn), dry = K.panned(ctx, powerBus, pn), n = 1 + Math.floor(Math.random() * 3), f = p.beepF * (Math.random() < 0.3 ? 0.84 : 1), gap = 0.22 + Math.random() * 0.25;
        for (var i = 0; i < n; i++) {
          [[wet, 1], [dry, 0.25]].forEach(function (d) {
            var o = ctx.createOscillator(), bp = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter(), g = ctx.createGain(), tt = t + i * gap;
            o.type = 'square'; o.frequency.value = f; bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = 3; lp.type = 'lowpass'; lp.frequency.value = 2200;
            g.gain.setValueAtTime(0.0001, tt); g.gain.linearRampToValueAtTime(gain.beep * d[1], tt + 0.01); g.gain.setValueAtTime(gain.beep * d[1], tt + 0.09); g.gain.linearRampToValueAtTime(0.0001, tt + 0.12);
            o.connect(bp); bp.connect(lp); lp.connect(g); g.connect(d[0]); o.start(tt); o.stop(tt + 0.15);
            K.nz(ctx, d[0], tt, { type: 'bandpass', f: f, q: 2, vol: gain.beep * d[1] * 0.5, attack: 0.005, decay: 0.1 });
          });
        }
      },
      // A metal groan: a low sawtooth through a narrow band, pitch wandering, slow in and out
      creak: function (t) {
        var dur = 1.2 + Math.random() * 1.8, f = 55 + Math.random() * 95, o = ctx.createOscillator(), bp = ctx.createBiquadFilter(), g = ctx.createGain();
        o.type = 'sawtooth'; bp.type = 'bandpass'; bp.Q.value = 9; bp.frequency.value = f * (3 + Math.random() * 3);
        var curve = new Float32Array(8); for (var i = 0; i < 8; i++) curve[i] = f * K.rnd(0.09);
        o.frequency.setValueCurveAtTime(curve, t, dur);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain.creak, t + dur * 0.35);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        var sp = K.panned(ctx, verbIn, pan()); var dry = dryAndVerb(0.5);
        o.connect(bp); bp.connect(g); g.connect(sp); g.connect(dry); o.start(t); o.stop(t + dur + 0.05);
      },
      // Something heavy hits metal far away: mostly reverb
      bang: function (t) {
        var pn = pan(), dry = K.panned(ctx, dryAndVerb(0.25), pn), wet = K.panned(ctx, verbIn, pn);
        [dry, wet].forEach(function (d) {
          K.nz(ctx, d, t, { type: 'lowpass', f: 260, vol: gain.bang, attack: 0.003, decay: 0.6 });
          K.osc(ctx, d, t, { type: 'sine', f: 58, f2: 36, vol: gain.bang * 0.8, decay: 0.7 });
        });
        if (Math.random() < 0.4) K.nz(ctx, wet, t + 0.25 + Math.random() * 0.2, { type: 'lowpass', f: 300, vol: gain.bang * 0.5, attack: 0.003, decay: 0.4 });
      },
      // A failing lamp somewhere (power): a few sparks and a short buzz
      crackle: function (t) {
        if (!powerAt(t)) return;
        var pn = pan(), n = 3 + Math.floor(Math.random() * 5), tt = t;
        for (var i = 0; i < n; i++) {
          K.nz(ctx, powerBus, tt, { type: 'highpass', f: 3000 + Math.random() * 2500, vol: gain.crackle, attack: 0.0005, decay: 0.01 + Math.random() * 0.03, pan: pn });
          tt += 0.02 + Math.random() * 0.07;
        }
        K.osc(ctx, powerBus, t, { type: 'sawtooth', f: 120, vol: gain.crackle * 0.3, attack: 0.01, decay: 0.15, pan: pn });
      },
      // A pump or piston cycling somewhere below (power)
      pump: function (t) {
        if (!powerAt(t)) return;
        K.osc(ctx, powerBus, t, { type: 'sine', f: 50, f2: 38, vol: gain.pump, attack: 0.004, decay: 0.4, pan: -0.3 });
        K.nz(ctx, powerBus, t, { type: 'lowpass', f: 220, vol: gain.pump * 0.6, attack: 0.002, decay: 0.25, pan: -0.3 });
        K.nz(ctx, powerBus, t + 1.0, { type: 'highpass', f: 3000, vol: gain.pump * 0.12, attack: 0.1, decay: 0.4, pan: -0.3 });
      },
      // Variant C: two low tones a semitone apart fading in and out slowly (dissonant, not a melody)
      swell: function (t) {
        var f = 65 + Math.random() * 45, lp = ctx.createBiquadFilter(), g = ctx.createGain();
        lp.type = 'lowpass'; lp.frequency.value = 500;
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain.swell, t + 5);
        g.gain.setValueAtTime(gain.swell, t + 7); g.gain.linearRampToValueAtTime(0.0001, t + 12);
        var dry = ctx.createGain(); dry.gain.value = 0.5; dry.connect(swellBus);
        lp.connect(g); g.connect(swellIn); g.connect(dry);
        [f, f * 1.059].forEach(function (fr) { var o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = fr; o.connect(lp); o.start(t); o.stop(t + 12.1); });
      }
    };

    // Schedule every event that falls between from and to (s, context time)
    function schedule(from, to) {
      Object.keys(next).forEach(function (k) {
        if (!(every[k] > 0) || !(gain[k] > 0)) return;
        if (!next[k]) next[k] = from + every[k] * Math.random();
        while (next[k] < to) { if (next[k] >= from) play[k](next[k]); next[k] += every[k] * jitter(k); }
      });
      scheduledTo = to;
    }

    // Fusebox [R276]: off = machine layers wind down and stop, hull layers drop; on = spin back up
    function setPower(on, at) {
      at = at == null ? ctx.currentTime : at;
      powerLog.push({ t: at, on: on });
      var tc = shared.powerFade / 3;
      powerBus.gain.setTargetAtTime(on ? 1 : 0.0001, at, tc);
      hullBus.gain.setTargetAtTime(on ? 1 : shared.powerOffHull, at, tc);
      swellBus.gain.setTargetAtTime(on ? 1 : swellOff, at, tc);
      hums.forEach(function (o, i) { o.frequency.setTargetAtTime(humBase[i] * (on ? 1 : 0.35), at, tc * 1.2); });
    }

    function start() {
      if (timer) return;
      schedule(ctx.currentTime, ctx.currentTime + 1);
      timer = setInterval(function () { schedule(scheduledTo, ctx.currentTime + 1); }, 250);
    }
    function stop() {
      if (timer) { clearInterval(timer); timer = null; }
      var now = ctx.currentTime;
      bed.gain.setTargetAtTime(0.0001, now, 0.1);
      live.forEach(function (s) { try { s.stop(now + 0.6); } catch (e) {} });
      setTimeout(function () { bed.disconnect(); }, 800);
    }

    // D6: the director's mood: the whole bed swells or thins by m (1 = the normal level), eased over fade s
    function setMood(m, fade) { bed.gain.setTargetAtTime(shared.level * m, ctx.currentTime, (fade || 3) / 3); }

    return { setMood: setMood, start: start, stop: stop, schedule: schedule, setPower: setPower, powerAt: powerAt,
      setLevel: function (v) { bed.gain.setTargetAtTime(v, ctx.currentTime, 0.1); }, output: bed };
  }

  // ---------- A lamp humming where it hangs [R287] ----------
  // Plays into `out` (put a SoundKit.place() node there for direction and distance). Silent with the power off.
  // p: a CONFIG.audio.lamp variant; opts.faulty: the lamp crackles, so its buzz stutters
  function lamp(ctx, out, p, opts) {
    opts = opts || {};
    var g = ctx.createGain(), live = [], timer = null, on = opts.powerOn !== false;
    g.gain.value = on ? 1 : 0.0001; g.connect(out);
    var humG = ctx.createGain(); humG.gain.value = p.hum; humG.connect(g);
    [[p.humF, 1, 'sine'], [p.humF * 2, 0.35, 'sine'], [p.humF, 0.25, 'sawtooth']].forEach(function (h) {
      var o = ctx.createOscillator(), og = ctx.createGain(); o.type = h[2]; o.frequency.value = h[0] * K.rnd(0.01); og.gain.value = h[1];
      o.connect(og); og.connect(humG); o.start(); live.push(o);
    });
    // buzz: band-passed sawtooth harmonics of the hum, wavering
    var bz = ctx.createOscillator(), bf = ctx.createBiquadFilter(), bg = ctx.createGain();
    bz.type = 'sawtooth'; bz.frequency.value = p.humF; bf.type = 'bandpass'; bf.frequency.value = p.buzzF; bf.Q.value = 2; bg.gain.value = p.buzz;
    bz.connect(bf); bf.connect(bg); bg.connect(g); bz.start(); live.push(bz);
    var lo = ctx.createOscillator(), lg = ctx.createGain(); lo.frequency.value = 0.7 + Math.random() * 0.6; lg.gain.value = p.buzz * 0.4;
    lo.connect(lg); lg.connect(bg.gain); lo.start(); live.push(lo);
    if (opts.faulty) {
      timer = setInterval(function () {
        if (!on || Math.random() > p.flicker) return;
        var t = ctx.currentTime + 0.02, d = 0.05 + Math.random() * 0.2;
        bg.gain.setValueAtTime(p.buzz, t); bg.gain.linearRampToValueAtTime(p.buzz * 4, t + 0.01);
        bg.gain.setValueAtTime(p.buzz * 0.1, t + d); bg.gain.linearRampToValueAtTime(p.buzz, t + d + 0.08);
      }, 300);
    }
    return {
      setPower: function (v) { on = v; g.gain.setTargetAtTime(v ? 1 : 0.0001, ctx.currentTime, v ? 0.15 : 0.04); },
      stop: function () { if (timer) clearInterval(timer); g.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.05); live.forEach(function (o) { try { o.stop(ctx.currentTime + 0.3); } catch (e) {} }); }
    };
  }

  // ---------- Low health: heartbeat [R288; R293: no breathing; 2026-11-27: Laurent's recording, CONFIG.audio.heartbeat] ----------
  // set(hp) each frame; below shared.below it fades in, faster and louder towards 0. p: a CONFIG.audio.lowHealth variant
  function lowHealth(ctx, out, p, shared) {
    var g = ctx.createGain(), muffle = ctx.createBiquadFilter(), timer = null, level = 0, nextBeat = 0, sched = 0;
    g.gain.value = 0.0001; muffle.type = 'lowpass'; muffle.frequency.value = p.muffleHz;
    muffle.connect(g); g.connect(out);
    function beat(t, k) {
      if (K.heartbeat && K.heartbeat(ctx, g, t, 'lowHealth')) return; // 2026-11-27 (Laurent): his heartbeat recording, straight into the fade (not the 140 Hz muffle)
      // lub-dub: two low thumps, the second softer, through the muffle (while the recording decodes)
      [0, 0.26 - k * 0.06].forEach(function (off, i) {
        K.osc(ctx, muffle, t + off, { type: 'sine', f: i ? 52 : 60, f2: 35, vol: p.beat * (i ? 0.6 : 1), attack: 0.008, decay: 0.16 });
        K.nz(ctx, muffle, t + off, { type: 'lowpass', f: 120, vol: p.beat * 0.4 * (i ? 0.6 : 1), attack: 0.005, decay: 0.1 });
      });
    }
    function schedule(from, to) {
      if (level <= 0.001) { nextBeat = 0; return; }
      var k = level, bpm = p.bpm + (p.bpmAt0 - p.bpm) * k;
      if (!nextBeat) nextBeat = from + 0.05;
      while (nextBeat < to) { beat(nextBeat, k); nextBeat += 60 / bpm; }
      sched = to;
    }
    timer = setInterval(function () { schedule(Math.max(sched, ctx.currentTime), ctx.currentTime + 0.6); }, 200);
    return {
      // hp: current health. Silent at or above `below`; full at 0
      set: function (hp) {
        var k = hp >= shared.below || hp <= 0 ? 0 : 1 - hp / shared.below;
        k = k > 0 ? 0.35 + 0.65 * k : 0;
        if (Math.abs(k - level) > 0.01) { level = k; g.gain.setTargetAtTime(Math.max(k, 0.0001), ctx.currentTime, 0.4); }
      },
      schedule: schedule,
      stop: function () { clearInterval(timer); g.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.1); setTimeout(function () { g.disconnect(); }, 600); }
    };
  }

  return { create: create, lamp: lamp, lowHealth: lowHealth };
})();
