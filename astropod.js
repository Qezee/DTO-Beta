// Astropod model (low poly), built from code. Follows agent A1's visual proposal:
// long, low, segmented dome (~2.8 m long, ~1.4 m wide), 7 dorsal plates, 7 leg pairs,
// a pale fleshy head under a shield plate (the weak spot), short mandibles, 2 long antennae,
// 2 tail prongs. Blind: no eyes. Head points toward +z in model space.
var Astropod = (function () {
  var COL = {
    carapace: 0x56636a, carapaceLight: 0x63717a, under: 0x4a3b2a,
    flesh: 0xc9a994, mandible: 0x3b2e22, antenna: 0x55504a
  };
  var M = null;
  function mats() {
    if (M) return M;
    function m(c, rough) { return new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: 0, flatShading: true }); }
    M = {
      carapace: m(COL.carapace, 0.85), carapaceLight: m(COL.carapaceLight, 0.85), under: m(COL.under, 0.9),
      flesh: m(COL.flesh, 0.35), mandible: m(COL.mandible, 0.6), antenna: m(COL.antenna, 0.8)
    };
    return M;
  }

  var UP = new THREE.Vector3(0, 1, 0);
  // A 6-sided limb between two points (in the parent's space)
  function limb(a, b, r, mat) {
    var dir = new THREE.Vector3().subVectors(b, a), len = dir.length();
    var mesh = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.7, r, len, 6), mat);
    mesh.position.copy(a).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(UP, dir.normalize());
    return mesh;
  }

  // A dorsal plate: a bevelled half-cylinder lying along z
  function plate(r, len, mat) {
    var g = new THREE.CylinderGeometry(r, r * 0.96, len, 9, 1, false, Math.PI / 2, Math.PI);
    g.rotateX(Math.PI / 2);
    return new THREE.Mesh(g, mat);
  }

  var PROFILE = [0.42, 0.56, 0.66, 0.70, 0.68, 0.60, 0.50]; // plate radius, tail → head
  var PIVOT_Z = 0.42, BODY_Y = 0.42;

  function make() {
    var mm = mats();
    var root = new THREE.Group(), rear = new THREE.Group(), front = new THREE.Group();
    front.position.set(0, BODY_Y, PIVOT_Z); // front half pivots here to rear up
    root.add(rear); root.add(front);
    var legs = [];

    PROFILE.forEach(function (r, i) {
      var z = -1.2 + i * 0.37;
      var isFront = i >= 4;
      var parent = isFront ? front : rear;
      var oy = isFront ? -BODY_Y : 0, oz = isFront ? -PIVOT_Z : 0;
      var p = plate(r, 0.46, i % 2 ? mm.carapace : mm.carapaceLight);
      p.position.set(0, BODY_Y + oy, z + oz);
      p.scale.y = 0.62;
      p.scale.x = 1.08;
      p.rotation.x = -0.12; // shingled: each plate's front edge rides up over the next
      parent.add(p);
      // Belly
      var belly = new THREE.Mesh(new THREE.BoxGeometry(r * 1.5, 0.16, 0.4), mm.under);
      belly.position.set(0, BODY_Y - 0.06 + oy, z + oz);
      parent.add(belly);
      // Leg pair
      [-1, 1].forEach(function (s) {
        var hip = new THREE.Group();
        hip.position.set(s * r * 0.7, BODY_Y - 0.02 + oy, z + 0.02 + oz);
        var knee = new THREE.Vector3(s * 0.5, 0.26, 0.04);
        var foot = new THREE.Vector3(s * 0.88, -(BODY_Y - 0.02), 0.14);
        hip.add(limb(new THREE.Vector3(0, 0, 0), knee, 0.04, mm.under));
        hip.add(limb(knee, foot, 0.03, mm.under));
        parent.add(hip);
        legs.push({ hip: hip, side: s, index: i });
      });
    });

    // Tail prongs (uropods)
    [-1, 1].forEach(function (s) {
      rear.add(limb(new THREE.Vector3(s * 0.22, BODY_Y - 0.02, -1.35), new THREE.Vector3(s * 0.42, 0.18, -1.75), 0.06, mm.under));
    });

    // Head: shield plate over a pale fleshy face (the weak spot)
    var head = new THREE.Group();
    head.position.set(0, -0.04, 0.86);
    front.add(head);
    var shield = plate(0.44, 0.34, mm.carapace);
    shield.position.set(0, 0.02, 0.04); shield.rotation.x = 0.22; shield.scale.y = 0.6; shield.scale.x = 1.05;
    head.add(shield);
    var face = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 1), mm.flesh);
    face.scale.set(1.05, 0.72, 0.85);
    face.position.set(0, -0.08, 0.2);
    head.add(face);
    // Mandibles
    var mandibles = [-1, 1].map(function (s) {
      var g = new THREE.Group();
      g.position.set(s * 0.12, -0.2, 0.4);
      g.add(limb(new THREE.Vector3(0, 0, 0), new THREE.Vector3(s * 0.08, -0.06, 0.2), 0.035, mm.mandible));
      g.add(limb(new THREE.Vector3(s * 0.08, -0.06, 0.2), new THREE.Vector3(-s * 0.02, -0.08, 0.3), 0.025, mm.mandible));
      head.add(g);
      return g;
    });
    // Antennae: 3 jointed segments each, about 1.2 m
    var antennae = [-1, 1].map(function (s) {
      var base = new THREE.Group();
      base.position.set(s * 0.18, 0.08, 0.26);
      var seg1 = new THREE.Group(); base.add(seg1);
      seg1.add(limb(new THREE.Vector3(0, 0, 0), new THREE.Vector3(s * 0.15, 0.2, 0.35), 0.025, mm.antenna));
      var seg2 = new THREE.Group(); seg2.position.set(s * 0.15, 0.2, 0.35); seg1.add(seg2);
      seg2.add(limb(new THREE.Vector3(0, 0, 0), new THREE.Vector3(s * 0.2, 0.05, 0.4), 0.018, mm.antenna));
      var seg3 = new THREE.Group(); seg3.position.set(s * 0.2, 0.05, 0.4); seg2.add(seg3);
      seg3.add(limb(new THREE.Vector3(0, 0, 0), new THREE.Vector3(s * 0.12, -0.12, 0.32), 0.012, mm.antenna));
      head.add(base);
      return { base: base, seg2: seg2, seg3: seg3, side: s };
    });

    root.userData = { rear: rear, front: front, head: head, legs: legs, antennae: antennae, mandibles: mandibles, face: face, rearAmt: 0 };
    return root;
  }

  // Animate. mode: 'still' | 'skitter' | 'reared'. t = time in seconds.
  function animate(model, t, mode, dt) {
    var u = model.userData;
    var target = mode === 'reared' ? 1 : 0;
    u.rearAmt += (target - u.rearAmt) * Math.min(1, (dt || 0.016) * 6);
    u.front.rotation.x = -0.42 * u.rearAmt;
    u.head.rotation.x = 0.25 * u.rearAmt;
    var moving = mode === 'skitter';
    var speed = moving ? 14 : 0;
    u.legs.forEach(function (l) {
      var ph = t * speed + l.index * 0.75 + (l.side > 0 ? Math.PI : 0);
      l.hip.rotation.y = moving ? Math.sin(ph) * 0.35 * l.side : 0;
      l.hip.rotation.z = moving ? Math.max(0, Math.cos(ph)) * 0.22 * l.side : 0;
      if (u.rearAmt > 0.5 && l.index >= 5) l.hip.rotation.z = (0.5 + 0.3 * Math.sin(t * 9 + l.index)) * l.side; // front legs claw the air
    });
    u.rear.position.y = moving ? Math.abs(Math.sin(t * 14)) * 0.025 : 0;
    u.antennae.forEach(function (a) {
      var tw = mode === 'reared' ? 1.6 : moving ? 0.6 : 0.4;
      a.base.rotation.x = Math.sin(t * 2.3 * tw + a.side) * 0.18 - (mode === 'reared' ? 0.35 : 0);
      a.base.rotation.y = Math.sin(t * 1.7 * tw + a.side * 2) * 0.2;
      a.seg2.rotation.x = Math.sin(t * 3.1 * tw + a.side) * 0.15;
      a.seg3.rotation.x = Math.sin(t * 4.0 * tw) * 0.2;
    });
    u.mandibles.forEach(function (m, i) {
      m.rotation.y = (mode === 'reared' ? Math.sin(t * 12) * 0.25 : Math.sin(t * 2) * 0.05) * (i ? -1 : 1);
    });
  }

  return { make: make, animate: animate, colours: COL };
})();
