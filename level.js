// Despite the Odds — Cycle 1 level layout (grey-box).
// Top-down coordinates in metres: x grows to the east, z grows to the south.
// Every space is a rectangle [x0..x1] × [z0..z1] with a ceiling height h.
// Spaces touch edge to edge; doors sit on the shared edge.
//   axis 'x' = the door is in a wall running north–south (you walk through it along x)
//   axis 'z' = the door is in a wall running east–west (you walk through it along z)
//
//             STORAGE D ── corridor ── JUNCTION ── ROOM B
//             (dead end,                  |          |
//              loot box)              corridor    corridor
//                                         |          |
//  AIRLOCK ── corridor ──────────────── HALL A ─ corridor ─ ROOM C
//  (spawn / exit)
//
// Loop: Hall A → Junction → Room B → Room C → Hall A.
var LEVEL = {
  spaces: [
    { id: 'airlock', kind: 'airlock',  label: 'AIRLOCK',   x0: 0,    x1: 8,    z0: 0,     z1: 6,     h: 3.4 },
    { id: 'c1',      kind: 'corridor', label: 'CORRIDOR',  x0: 8,    x1: 20,   z0: 1.5,   z1: 4.5,   h: 3.0 },
    { id: 'hallA',   kind: 'room',     label: 'HALL A',    x0: 20,   x1: 34,   z0: -4,    z1: 10,    h: 5.0 },
    { id: 'c2',      kind: 'corridor', label: 'CORRIDOR',  x0: 25.5, x1: 28.5, z0: -16,   z1: -4,    h: 3.0 },
    { id: 'j1',      kind: 'junction', label: 'JUNCTION',  x0: 24,   x1: 30,   z0: -22,   z1: -16,   h: 3.6 },
    { id: 'roomB',   kind: 'room',     label: 'ROOM B',    x0: 30,   x1: 44,   z0: -26,   z1: -12,   h: 5.0 },
    { id: 'c3',      kind: 'corridor', label: 'CORRIDOR',  x0: 14,   x1: 24,   z0: -20.5, z1: -17.5, h: 3.0 },
    { id: 'roomD',   kind: 'room',     label: 'STORAGE D', x0: 6,    x1: 14,   z0: -24,   z1: -14,   h: 3.6 },
    { id: 'c4',      kind: 'corridor', label: 'CORRIDOR',  x0: 39.5, x1: 42.5, z0: -12,   z1: 0,     h: 3.0 },
    { id: 'roomC',   kind: 'room',     label: 'ROOM C',    x0: 38,   x1: 50,   z0: 0,     z1: 12,    h: 5.0 },
    { id: 'c5',      kind: 'corridor', label: 'CORRIDOR',  x0: 34,   x1: 38,   z0: 4.5,   z1: 7.5,   h: 3.0 }
  ],

  doors: [
    { id: 'exit', a: 'airlock', b: null,    x: 0,  z: 3,   axis: 'x', exit: true },
    { id: 'd1',   a: 'airlock', b: 'c1',    x: 8,  z: 3,   axis: 'x' },
    { id: 'd2',   a: 'c1',      b: 'hallA', x: 20, z: 3,   axis: 'x' },
    { id: 'd3',   a: 'c2',      b: 'hallA', x: 27, z: -4,  axis: 'z' },
    { id: 'd4',   a: 'j1',      b: 'c2',    x: 27, z: -16, axis: 'z', jammed: true },  // R236: jammed (Claude placement)
    { id: 'd5',   a: 'j1',      b: 'roomB', x: 30, z: -19, axis: 'x' },
    { id: 'd6',   a: 'c3',      b: 'j1',    x: 24, z: -19, axis: 'x' },
    { id: 'd7',   a: 'roomD',   b: 'c3',    x: 14, z: -19, axis: 'x', lock: { type: 'locked', level: 1 } },  // fixed (Laurent 2026-11-11): Room D behind a Level 1 key
    { id: 'd8',   a: 'roomB',   b: 'c4',    x: 41, z: -12, axis: 'z', jammed: true },  // R236: jammed (Claude placement)
    { id: 'd9',   a: 'c4',      b: 'roomC', x: 41, z: 0,   axis: 'z', lock: { type: 'blocked', level: 1 } }, // fixed: a Level 1 key or the Torch
    { id: 'd10',  a: 'hallA',   b: 'c5',    x: 34, z: 6,   axis: 'x' },
    { id: 'd11',  a: 'c5',      b: 'roomC', x: 38, z: 6,   axis: 'x' }
  ],

  // Solid obstacles (centre x/z, size w along x, d along z, height h).
  // low: true marks the low boxes (type 'block', about 0.6 m) the player can jump onto.
  props: [
    // Hall A
    { type: 'crate',  x: 23.2, z: 7.6,  w: 1.2, d: 1.2, h: 1.2 },
    { type: 'crate',  x: 24.5, z: 8.2,  w: 1.2, d: 1.2, h: 1.2 },
    { type: 'crate',  x: 23.8, z: 7.9,  w: 1.0, d: 1.0, h: 2.2 },
    { type: 'pillar', x: 30,   z: 1,    w: 1.0, d: 1.0, h: 5.0 },
    { type: 'pillar', x: 24,   z: -0.5, w: 1.0, d: 1.0, h: 5.0 },
    { type: 'crate',  x: 31.5, z: 8.4,  w: 1.6, d: 1.0, h: 1.0 },
    { type: 'block',  x: 29.9, z: 8.4,  w: 1.0, d: 1.0, h: 0.6, low: true }, // low: can be jumped onto; next to the 1.0 crate
    { type: 'block',  x: 25.8, z: 8.4,  w: 0.9, d: 0.9, h: 0.6, low: true }, // next to the 1.2 crate
    // Room B
    { type: 'crate',  x: 33.5, z: -23,  w: 1.2, d: 1.2, h: 1.2 },
    { type: 'crate',  x: 34.8, z: -23.2,w: 1.2, d: 1.2, h: 2.0 },
    { type: 'pillar', x: 37,   z: -18,  w: 1.0, d: 1.0, h: 5.0 },
    { type: 'console',x: 42.6, z: -24,  w: 1.6, d: 0.8, h: 1.1 },
    { type: 'crate',  x: 36,   z: -14.2,w: 2.0, d: 1.0, h: 1.0 },
    { type: 'block',  x: 33.5, z: -21.5,w: 1.0, d: 0.9, h: 0.6, low: true }, // next to the 1.2 crate
    // Room C
    { type: 'crate',  x: 44.5, z: 4,    w: 1.2, d: 1.2, h: 1.2 },
    { type: 'crate',  x: 45.6, z: 9,    w: 1.2, d: 1.2, h: 2.2 },
    { type: 'pillar', x: 44,   z: 7,    w: 1.0, d: 1.0, h: 5.0 },
    { type: 'crate',  x: 40,   z: 10.6, w: 1.6, d: 1.0, h: 1.0 },
    { type: 'block',  x: 46.0, z: 4.0,  w: 0.9, d: 0.9, h: 0.6, low: true }, // next to the 1.2 crate
    // Storage D (shelves)
    { type: 'shelf',  x: 6.6,  z: -21.5,w: 0.8, d: 4.0, h: 2.4 },
    { type: 'shelf',  x: 6.6,  z: -16,  w: 0.8, d: 2.6, h: 2.4 },
    { type: 'shelf',  x: 10,   z: -23.4,w: 3.0, d: 0.8, h: 2.4 },
    { type: 'block',  x: 9.5,  z: -20.0,w: 1.0, d: 1.0, h: 0.6, low: true },
    // Junction
    { type: 'console',x: 24.6, z: -21.4,w: 0.8, d: 0.8, h: 1.1 }
  ],

  // Loot containers (M4). type: key in CONFIG.loot.containers; sector: which loot table it uses.
  // R33: every container uses the Common Sector table, except Storage D's big loot box (Storage table).
  containers: [
    { id: 'box_hallA', type: 'locker', sector: 'common',  x: 32.6, z: -2.6, w: 1.2, d: 0.8, h: 0.9 },
    { id: 'box_roomB', type: 'crate',  sector: 'common',  x: 43,   z: -16,  w: 0.8, d: 1.2, h: 0.9 },
    { id: 'box_roomC', type: 'crate',  sector: 'common',  x: 48.6, z: 11,   w: 1.2, d: 0.8, h: 0.9 },
    { id: 'box_c2',    type: 'locker', sector: 'common',  x: 28.05, z: -10, w: 0.7, d: 0.9, h: 1.0 }, // corridor Hall A - junction
    { id: 'box_c4',    type: 'locker', sector: 'common',  x: 42.05, z: -6,  w: 0.7, d: 0.9, h: 1.0 }, // corridor Room B - Room C
    { id: 'box_roomD', type: 'bigBox', sector: 'storage', x: 9,    z: -15,  w: 1.6, d: 1.0, h: 1.0, big: true } // the dead end's big loot
  ],

  // Test containers (container types, step 2, 2026-11-12): one of each new type along Hall A's north wall, Free loot, and 6 Pirate Stash spots
  // (only 15 to 20% of them exist each load). Not part of the map: added only with CONFIG.loot.sampleContainers or ?containers in the URL.
  // facing: which way the door or lid faces (n = towards -z). Real placement comes with the cycle 2 map from BluuPrints.
  sampleContainers: [
    { id: 'x_drawer', type: 'drawer',    sector: 'common', x: 21,   z: -3.45, w: 1.0, d: 0.5, h: 1.0, facing: 's' },
    { id: 'x_locker', type: 'lockers',   sector: 'common', x: 22.7, z: -3.55, w: 0.4, d: 0.45, h: 1.8, facing: 's' },
    { id: 'x_trash',  type: 'trash',     sector: 'common', x: 24.9, z: -3.2,  w: 1.0, d: 0.8, h: 0.6, facing: 's' },
    { id: 'x_safe',   type: 'safe',      sector: 'common', x: 29.2, z: -3.5,  w: 0.7, d: 0.7, h: 0.8, facing: 's' },
    { id: 'x_panel',  type: 'panel',     sector: 'common', x: 31,   z: -3.6,  w: 0.9, d: 0.5, h: 1.3, facing: 's' },
    { id: 'x_free',   type: 'floorLoot', sector: 'common', x: 30.2, z: -1.4,  w: 0.3, d: 0.3, h: 0.1 },
    // 2026-11-16: Office Desk, Open Metal Drum (Admin loot table), and a Free loot that always holds Batteries (BluuPrints `loot`)
    { id: 'x_desk',   type: 'desk',      sector: 'admin',  x: 27,   z: 9.4,   w: 1.4, d: 0.7, h: 0.76, facing: 'n' },
    { id: 'x_drum',   type: 'drum',      sector: 'admin',  x: 32.9, z: 9.0,   w: 0.6, d: 0.6, h: 0.9 },
    { id: 'x_free2',  type: 'floorLoot', sector: 'common', x: 28.6, z: -1.4,  w: 0.3, d: 0.3, h: 0.1, loot: 'upgrade:batteries' },
    { id: 'x_stash1', type: 'stash', sector: 'common', x: 33.35, z: 0.5,  w: 0.5, d: 1.0, h: 0.7, facing: 'w' },
    { id: 'x_stash2', type: 'stash', sector: 'common', x: 33.35, z: 2.0,  w: 0.5, d: 1.0, h: 0.7, facing: 'w' },
    { id: 'x_stash3', type: 'stash', sector: 'common', x: 33.35, z: 3.5,  w: 0.5, d: 1.0, h: 0.7, facing: 'w' },
    { id: 'x_stash4', type: 'stash', sector: 'common', x: 20.65, z: -2.5, w: 0.5, d: 1.0, h: 0.7, facing: 'e' },
    { id: 'x_stash5', type: 'stash', sector: 'common', x: 20.65, z: -1.0, w: 0.5, d: 1.0, h: 0.7, facing: 'e' },
    { id: 'x_stash6', type: 'stash', sector: 'common', x: 20.65, z: 0.5,  w: 0.5, d: 1.0, h: 0.7, facing: 'e' }
  ],

  // Hazards (brief v0.52, R233 to R240; placed by Claude for the cycle 1 test ship, R239). Numbers: CONFIG.hazards.
  //   water / glass: an ellipse centred at x, z with half-sizes rx, rz. grating: a rectangle x0..x1, z0..z1 (looks like the floor, R240).
  //   chains: a rectangle of hanging chains. sensor: a beam from (ax, az) to (bx, bz) between two wall boxes.
  //   cable: a live cable hanging from the ceiling to the floor at x, z; puddle: the id of the water it lies in (the whole puddle is live).
  hazards: [
    { id: 'w1', type: 'water',   x: 27.3, z: -7.8, rx: 1.15, rz: 1.6 },          // corridor Hall A - junction; a dry strip along the west wall
    { id: 'w2', type: 'water',   x: 48.0, z: 7.6,  rx: 1.6,  rz: 1.5 },          // Room C, with the live cable k1 in it
    { id: 'g1', type: 'glass',   x: 41.0, z: -21.2, rx: 1.4, rz: 0.9 },          // Room B, near the console
    { id: 'g2', type: 'glass',   x: 3.0,  z: 1.2,  rx: 0.9,  rz: 0.6 },          // airlock corner, to hear it on the way in
    { id: 'gr1', type: 'grating', x0: 35.2, x1: 36.8, z0: 4.5, z1: 7.5 },        // corridor Hall A - Room C, full width
    { id: 'gr2', type: 'grating', x0: 39.5, x1: 42.5, z0: -9.2, z1: -7.6 },      // corridor Room B - Room C, full width
    { id: 'ch1', type: 'chains',  x0: 26.4, x1: 29.2, z0: 3.6, z1: 5.0 },        // Hall A, middle
    { id: 'ch2', type: 'chains',  x0: 20.8, x1: 22.0, z0: -20.5, z1: -17.5 },    // corridor to Storage D, full width
    { id: 's1', type: 'sensor',   ax: 16.0, az: -20.5, bx: 16.0, bz: -17.5 },    // corridor to Storage D, wall to wall
    { id: 'k1', type: 'cable',    x: 48.2, z: 7.4, puddle: 'w2' }               // Room C, lying in w2
  ],

  // Fuseboxes (brief v0.57): one per floor, always in the same place (R247: in the room with the live cable in the
  // puddle, Room C). x, z: the wall face it hangs on; nx, nz: the way it faces (into the room).
  fuseboxes: [
    { id: 'fb1', floor: 1, space: 'roomC', x: 50, z: 3.0, nx: -1, nz: 0 }   // Room C, east wall, south of the puddle w2
  ],

  // Ammo pickups (family + where). Amount per family is in CONFIG.ammo.pickupRounds.
  ammo: [
    { family: 'ballistic', x: 42.5, z: -25 },  // Room B, by the console
    { family: 'ballistic', x: 12.6, z: -22.4 } // Storage D
  ],

  playerStart: { x: 2.2, z: 3, yaw: -Math.PI / 2 } // facing east, toward the inner airlock door
};
