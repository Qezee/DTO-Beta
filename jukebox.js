// The Jukebox (2026-11-22, Laurent: "Jukebox in HUB as one of the add-on the player can craft"). Built on the HUB's UPGRADES tab
// (CONFIG.hub.addons.jukebox, rules/hub.js buildAddon), it stands in your quarters (CONFIG.hubWalk.jukebox). F on it cycles
// off -> track 1 -> 2 -> 3 -> off. Placeholder look and placeholder tracks until Laurent sends the look and the music: each track
// is rendered once (OfflineAudioContext) from noise drums and a saturated low drone, then loops, heard from the jukebox's spot
// (louder and brighter close by, panned by direction).
//
// Jukebox.model()             a placeholder jukebox group, origin at the floor, front toward +z
// Jukebox.next()              F on it: the next track (or off after the last); returns the track index, -1 = off
// Jukebox.stop()              silence (leaving the HUB, the main menu)
// Jukebox.tick(px, pz)        each HUB frame: loudness, muffle and direction from the player
// Jukebox.state()             { track, name, playing, paused, muted } for checks, the prompt and the UPGRADES row
// Jukebox.play()              (2026-11-23, UPGRADES tab) resume where it was paused, else start track 1
// Jukebox.pause()             stop the music but keep the track and where it was
// Jukebox.mute(on)            silence it while it keeps playing (on omitted: flip)
// Jukebox.volume(v)          (2026-11-23, UPGRADES slider) its loudness share 0 to 1 over CONFIG.hubWalk.jukebox.vol; v omitted: read
//                             volume and mute are kept in the save (save.jukebox { volume, muted }, 2026-11-23 Laurent: "save them");
//                             with no save in use (a Test run) they last until the page reloads. The caller writes the save (hub.js).
var Jukebox = (function () {
  function J() { return CONFIG.hubWalk.jukebox; }
  var track = -1, src = null, gain = null, lp = null, pan = null, buffers = {}, panelMat = null;
  var share = 1, paused = false, muted = false, startedAt = 0, offset = 0, lastX = null, lastZ = null; // 2026-11-23: pause keeps the spot in the loop (offset, s)

  // ---- the placeholder model: a grey metal cabinet, a rounded top, an amber panel and a grille (no wood) ----
  function model() {
    var K = J(), g = new THREE.Group(), w = K.w, d = K.d, h = K.h;
    var body = new THREE.MeshPhongMaterial({ color: 0x4a4c50, specular: 0x333333, shininess: 30 });
    var dark = new THREE.MeshPhongMaterial({ color: 0x1c1d20, specular: 0x111111, shininess: 10 });
    panelMat = new THREE.MeshBasicMaterial({ color: 0x6a4a18, toneMapped: false });
    function box(bw, bh, bd, x, y, z, m) { var b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), m); b.position.set(x, y, z); b.castShadow = true; b.receiveShadow = true; g.add(b); return b; }
    var lowH = h - w / 2;
    box(w, lowH, d, 0, lowH / 2, 0, body);                                  // cabinet
    var top = new THREE.Mesh(new THREE.CylinderGeometry(w / 2, w / 2, d, 20, 1, false, 0, Math.PI), body);
    top.rotation.order = 'ZYX'; top.rotation.x = Math.PI / 2; top.rotation.z = Math.PI / 2; top.position.set(0, lowH, 0); top.castShadow = true; g.add(top); // axis along the depth, the round half up
    box(w * 0.7, lowH * 0.22, 0.02, 0, lowH * 0.78, d / 2 + 0.005, panelMat); // the lit panel
    box(w * 0.74, lowH * 0.36, 0.015, 0, lowH * 0.36, d / 2 + 0.004, dark); // the speaker grille, with bars
    for (var i = 0; i < 7; i++) box(w * 0.7, 0.012, 0.02, 0, lowH * 0.2 + i * lowH * 0.05, d / 2 + 0.012, body);
    box(w * 1.04, 0.06, d * 1.04, 0, 0.03, 0, dark);                          // plinth
    g.userData.top = h;
    return g;
  }

  // ---- the placeholder tracks: one bar of 16 steps x 4 bars (the bass notes change each bar), rendered once ----
  function render(i, done) {
    var T = J().tracks[i], out = Sfx.musicOut(); if (!out || !T) return;
    var sr = out.ctx.sampleRate, step = 60 / T.bpm / 4, len = step * 16 * 4;
    var oc = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(2, Math.ceil(len * sr), sr);
    var nb = oc.createBuffer(1, sr, sr), nd = nb.getChannelData(0); for (var k = 0; k < nd.length; k++) nd[k] = Math.random() * 2 - 1;
    var bus = oc.createGain(); bus.gain.value = 0.8;
    var grit = oc.createWaveShaper(), curve = new Float32Array(1024); // a soft clip over the whole mix
    for (var c = 0; c < 1024; c++) { var x = c / 512 - 1; curve[c] = Math.tanh(x * 2.2); }
    grit.curve = curve; bus.connect(grit); grit.connect(oc.destination);
    function noise(t, dur, type, f, q, v) { // a filtered noise hit
      var s = oc.createBufferSource(); s.buffer = nb; s.playbackRate.value = 0.7 + Math.random() * 0.6;
      var bf = oc.createBiquadFilter(); bf.type = type; bf.frequency.value = f; bf.Q.value = q;
      var gg = oc.createGain(); gg.gain.setValueAtTime(v, t); gg.gain.exponentialRampToValueAtTime(0.001, t + dur);
      s.connect(bf); bf.connect(gg); gg.connect(bus); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
    }
    for (var bar = 0; bar < 4; bar++) {
      var b0 = bar * 16 * step, f0 = T.bass[bar % T.bass.length];
      for (var st = 0; st < 16; st++) {
        var t = b0 + st * step;
        if (T.kick[st] === 'x') { noise(t, 0.22, 'lowpass', 140, 6, 1.4); noise(t, 0.03, 'bandpass', 1800, 1, 0.25); } // a thud and its click
        if (T.snare[st] === 'x') noise(t, 0.16, 'bandpass', 1500, 0.8, 0.7);
        if (T.hat[st] === 'x') noise(t, 0.04, 'highpass', 7000, 0.7, 0.22 + (st % 4 === 0 ? 0.08 : 0));
      }
      // the drone: two detuned saws through a low-pass, swelling with the bar
      [f0, f0 * 1.007].forEach(function (f) {
        var o = oc.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
        var bf = oc.createBiquadFilter(); bf.type = 'lowpass'; bf.frequency.value = 260; bf.Q.value = 3;
        var gg = oc.createGain(), e = b0 + 16 * step; gg.gain.setValueAtTime(0.0001, b0); gg.gain.linearRampToValueAtTime(0.22, b0 + 0.05); gg.gain.linearRampToValueAtTime(0.14, e - 0.03); gg.gain.linearRampToValueAtTime(0.0001, e);
        o.connect(bf); bf.connect(gg); gg.connect(bus); o.start(b0); o.stop(e);
      });
      noise(b0, 16 * step, 'bandpass', 420, 0.6, 0.05); // a little hiss under each bar, like an old record
    }
    oc.startRendering().then(function (buf) { buffers[i] = buf; done(buf); });
  }

  function chain(out) {
    if (gain) return;
    gain = out.ctx.createGain(); gain.gain.value = 0;
    lp = out.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 20000;
    pan = out.ctx.createStereoPanner ? out.ctx.createStereoPanner() : null;
    gain.connect(lp); if (pan) { lp.connect(pan); pan.connect(out.dest); } else lp.connect(out.dest);
  }
  function play(i, from) {
    var out = Sfx.musicOut(); if (!out) return;
    chain(out);
    if (src) { try { src.stop(); } catch (e) {} src = null; }
    var want = i; paused = false;
    function go(buf) {
      if (track !== want || paused) return; // the player moved on while it rendered
      var at = (from || 0) % buf.duration;
      src = out.ctx.createBufferSource(); src.buffer = buf; src.loop = true; src.connect(gain); src.start(0, at);
      startedAt = out.ctx.currentTime - at;
    }
    if (buffers[i]) go(buffers[i]); else render(i, go);
  }
  function stop() {
    track = -1; paused = false; offset = 0;
    if (src) { try { src.stop(); } catch (e) {} src = null; }
    if (panelMat) panelMat.color.setHex(0x6a4a18);
  }
  function next() {
    var n = J().tracks.length;
    if (track + 1 >= n) { stop(); return -1; }
    track++; play(track);
    if (panelMat) panelMat.color.setHex(0xffb43c); // lit while it plays
    return track;
  }
  function again() { // no walk frame yet (the page opened on the HUB screen): the listener's distance to the jukebox stands in
    if (lastX != null) { tick(lastX, lastZ); return; }
    var out = Sfx.musicOut(), K = J(); if (!out) return;
    var l = out.local(K.x, K.z); tick(K.x - Math.hypot(l.x, l.z), K.z); lastX = null;
  }
  function resume() {
    if (src) return track;
    if (track < 0) { next(); again(); return track; }
    play(track, offset);
    if (panelMat) panelMat.color.setHex(0xffb43c);
    again(); return track;
  }
  function pause() {
    if (track < 0 || paused) return;
    var out = Sfx.musicOut();
    if (src) { offset = out ? out.ctx.currentTime - startedAt : 0; try { src.stop(); } catch (e) {} src = null; }
    paused = true;
    if (panelMat) panelMat.color.setHex(0x6a4a18);
    again();
  }
  function prefs() { var s = typeof Save !== 'undefined' && Save.current && Save.current(); if (!s) return null; return s.jukebox || (s.jukebox = { volume: 1, muted: false }); }
  function vol() { var p = prefs(); return p && p.volume != null ? p.volume : share; }
  function isMuted() { var p = prefs(); return p ? !!p.muted : muted; }
  function volume(v) {
    if (v != null && isFinite(v)) { share = Math.max(0, Math.min(1, +v)); var p = prefs(); if (p) p.volume = share; again(); }
    return vol();
  }
  function mute(on) { muted = on == null ? !isMuted() : !!on; var p = prefs(); if (p) p.muted = muted; again(); return muted; }
  function tick(px, pz) {
    lastX = px; lastZ = pz; // the menu's buttons re-apply the level from here (the walk loop is paused under the HUB screen)
    if (!gain) return;
    var out = Sfx.musicOut(), K = J(); if (!out) return;
    var d = Math.hypot(px - K.x, pz - K.z), k = Math.max(0, 1 - d / K.range), v = track >= 0 && !paused && !isMuted() ? K.vol * vol() * Math.pow(k, 1.5) : 0;
    var t = out.ctx.currentTime;
    gain.gain.setTargetAtTime(v, t, 0.08);
    lp.frequency.setTargetAtTime(K.muffle + (20000 - K.muffle) * k * k, t, 0.1);
    if (pan) { var l = out.local(K.x, K.z), dl = Math.hypot(l.x, l.z); pan.pan.setTargetAtTime(dl > 0.5 ? Math.max(-1, Math.min(1, l.x / dl)) * 0.8 : 0, t, 0.08); }
  }
  function state() { var T = J().tracks[track]; return { track: track, name: T ? T.name : '', playing: !!src, paused: paused, muted: isMuted(), volume: vol(), level: gain ? +gain.gain.value.toFixed(3) : 0 }; }

  return { model: model, next: next, stop: stop, tick: tick, state: state, play: resume, pause: pause, mute: mute, volume: volume };
})();
