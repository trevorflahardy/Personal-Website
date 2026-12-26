// Builds the town on the coffee table from Polyfork's free models and our own
// Nantucket homes and small cars (homes.py and cars.py, whose homes.glb and
// cars.glb go in the cache folder first).
// The roads, shore and stops come from src/worlds/map.ts.
//
//   npm install --prefix <folder> @gltf-transform/core @gltf-transform/functions @gltf-transform/extensions meshoptimizer three
//   NODE_PATH=<folder>/node_modules node town.mjs <cache folder> <output folder>
//
// Writes town.glb (ground, houses, trees), traffic.glb (cars with wheels that
// turn) and people.glb (walkers with their clips). Models are downloaded once.
// Units are metres, x runs along the table and +z points at the visitor.

import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const load = createRequire(path.join(process.env.NODE_PATH, 'x.js'));
const { Document, NodeIO } = load('@gltf-transform/core');
const { ALL_EXTENSIONS, EXTMeshoptCompression } = load('@gltf-transform/extensions');
const { dedup, flatten, join, mergeDocuments, meshopt, prune, resample, unpartition, weld } = load('@gltf-transform/functions');
const { MeshoptEncoder, MeshoptDecoder } = load('meshoptimizer');
const { ShapeUtils, Vector2 } = load('three');

const { CREEK, DEPTH, LAND, PATH, PLACES, ROAD, SHORE, TRACK, Way, onPlot } = await import('../../src/worlds/map.ts');

const [cache, out] = process.argv.slice(2).map((p) => path.resolve(p));
fs.mkdirSync(cache, { recursive: true });
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'meshopt.encoder': MeshoptEncoder,
  'meshopt.decoder': MeshoptDecoder,
});

async function download(name) {
  const file = path.join(cache, name);
  if (!fs.existsSync(file)) {
    const response = await fetch(`https://polyfork.dev/cdn/${name}`);
    if (!response.ok) throw new Error(`${name}: ${response.status}`);
    fs.writeFileSync(file, Buffer.from(await response.arrayBuffer()));
  }
  return file;
}

const srgb = (hex) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));

async function write(document, name) {
  await document.transform(dedup(), prune(), unpartition());
  await document.transform(meshopt({ encoder: MeshoptEncoder, level: 'high', quantizePosition: 14, quantizeNormal: 8, quantizeColor: 8 }));
  document.createExtension(EXTMeshoptCompression).setRequired(true);
  await io.write(path.join(out, name), document);
  console.log(name, Math.round(fs.statSync(path.join(out, name)).size / 1024), 'KB');
}

// --- Town ------------------------------------------------------------------

const road = new Way(ROAD, true);
const track = new Way(TRACK);
const sandy = new Way(PATH);
const creek = new Way(CREEK);
const shore = new Way(SHORE);

const PARTS = {
  pine: 'tall-pine-tree-ab4108',
  sapling: 'young-pine-0d7695',
  birch: 'birch-tree-181b33',
  maple: 'maple-tree-65fa12',
  oak: 'broadleaf-oak-997c22',
  tree: 'broad-canopy-shade-tree-e7c4a2',
  small: 'ornamental-front-yard-tree-c6781a',
  boulder: 'large-boulder-a29b99',
  rock: 'medium-rock-e08405',
  bush: 'round-bush-cd2ac0',
  log: 'fallen-log-1685fb',
  firewood: 'firewood-stack-8a2899',
  stump: 'tree-stump-ec3f48',
  lookout: 'fire-lookout-tower-75a129',
  cabin: 'log-cabin-4fac3b',
  rail: 'wooden-fence-section-5f04b7',
  deer: 'forest-deer-fe648d',
  signpost: 'trail-signpost-bd29a7',
  bridge: 'log-plank-bridge-a5f74f',
  barn: 'red-barn-d41683',
  silo: 'grain-silo-58ca67',
  hay: 'hay-bale-079e8c',
  cow: 'cow-c61a66',
  church: 'clapboard-church-03a6f5',
  bandstand: 'promenade-bandstand-1a71b5',
  lamp: 'seafront-lamp-post-28bada',
  bench: 'back-to-back-promenade-8c153b',
  grill: 'backyard-barbecue-grill-84d4ef',
  lounger: 'sun-lounger-2b2603',
  picnic: 'heavy-timber-picnic-table-1ac060',
  trampoline: 'backyard-trampoline-2779ec',
  mailbox: 'curbside-mailbox-0e0736',
  slide: 'playground-slide-8b764c',
  swing: 'backyard-swing-set-38637e',
  library: 'little-free-library-post-755dd2',
  lighthouse: 'harbour-lighthouse-b80263',
  lifeguard: 'lifeguard-tower-183c37',
  parasol: 'beach-parasol-fd4530',
  towel: 'beach-towel-adb6c0',
  deckchair: 'striped-deck-chair-70b506',
  marram: 'marram-grass-tuft-8c7a99',
  dunefence: 'dune-fence-run-120153',
  windbreak: 'beach-windbreak-090d8c',
  sandcastle: 'sandcastle-ddc562',
  driftwood: 'driftwood-log-89a68f',
  pots: 'lobster-pot-stack-d870f0',
  flag: 'beach-flag-pole-2bf334',
  'boat-fishing': 'caique-fishing-boat-262c24',
  'boat-row': 'rowing-dinghy-022673',
  'boat-sail': 'sailboat-3ee283',
};
/** Coats of paint for the homes, in place of their grey shingles: 'home_cape:blue'. */
const SHINGLES = ['shingle_a', 'shingle_b', 'shingle_c'];
const COATS = {
  white: ['#f3f1ea', '#e8e6df', '#fbfaf6'],
  blue: ['#a9c8dc', '#9bbdd3', '#b8d3e3'],
  yellow: ['#ecd9a0', '#e3cd90', '#f2e2b3'],
  sage: ['#b3c6ae', '#a6baa1', '#c0d1bb'],
};
/** Paint that lights up after dark, by part. Ours is a material called glow. */
const GLOW = {
  cabin: ['#3f4d55'],
  lookout: ['#3f4d55'],
  church: ['#9fb4b0'],
  lamp: ['#f8f6f0'],
  lighthouse: ['#788c8e'],
};

/** The same scatter on every build. */
let seed = 41;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const smooth = (x, from, to) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
const away = (x, z, [px, pz]) => Math.hypot(x - px, z - pz);

/** Inside the board's edge, in metres. Negative is off the table. */
function inside(x, z) {
  const dx = Math.abs(x) - (LAND.x - LAND.corner);
  const dz = Math.abs(z) - (LAND.z - LAND.corner);
  return LAND.corner - Math.hypot(Math.max(dx, 0), Math.max(dz, 0)) - Math.min(Math.max(dx, dz), 0);
}

/** Backyards, as [x from, x to, z from, z to]. */
const YARDS = [[-1.4, 6.4, -25, -18.6], [2, 11, -10.6, -2.2], [36.6, 46, 21.6, 29]];

// [x, z, height, reach]
const HILLS = [
  [-45, -25, 5.5, 13], [-31, -28, 4.2, 10], [-50, -8, 2.6, 9], [-40, 27, 0.8, 9],
  [22, -14, 0.9, 5], [30, -8.5, 0.8, 4], [47, 10, 1.3, 6], [40, 17, 0.9, 7], [25, 17, 0.8, 6],
];

/** How high the ground is. Roads, stops and homes all stand on the flat. */
function height(x, z) {
  let y = 0;
  for (const [hx, hz, h, r] of HILLS) y += h * smooth(Math.hypot(x - hx, z - hz), r, 0);
  let flat = 1;
  for (const [way, near, far] of [[road, 3.5, 8], [track, 2.2, 6], [sandy, 1.4, 3.5]]) flat *= smooth(Math.abs(way.distance(x, z)), near, far);
  for (const p of Object.values(PLACES)) flat *= smooth(away(x, z, [p.x, p.z]), 6.8, 11);
  for (const [x0, x1, z0, z1] of YARDS) flat *= smooth(Math.max(x0 - x, x - x1, z0 - z, z - z1), 0.5, 3);
  y *= flat;
  y -= smooth(shore.distance(x, z), 1.6, -5) * 1.45;
  y -= smooth(Math.abs(creek.distance(x, z)), 1.75, 0.5) * 1.1;
  return y;
}
const WATER = -0.4;

const HOUSE = 0.86;
/** Driveways of crushed shell, as [x, z, width, depth]. */
const DRIVES = [[2.8, -17.1, 6.4, 2.6], [35.2, 17, 2.8, 5]];
/** [part, x, z, turn in degrees, scale] */
const PLACED = [
  // Main Street, either side of the gym.
  ['shop_shingle', -8.4, 7.7, 0, 0.98],
  ['shop_corner', -14.6, 7.8, 0, 0.98],
  ['shop_brick', 9.3, 7.8, 0, 0.98],
  ...[-17.4, -11.4, -5.6, 5.6, 11.6].map((x) => ['lamp', x, 14.2, 0, 1.05]),
  ...[-8.4, 8.6].map((x) => ['bench', x, 13.2, 0, 0.9]),
  ['small', 14.6, 12.6, 40, 0.8],
  ['library', 13.4, 11.4, -20, 1],
  // The green behind it.
  ['church', -11.2, -5.4, 0, 0.95],
  ['tree', -5.4, -3.2, 20, 0.62],
  ['small', -4.6, -8.8, 0, 0.9],
  ['small', -15.6, 0.6, 0, 0.85],
  ['oak', -17, -6.4, 0, 0.7],
  ['bench', -7.4, -0.4, 0, 0.9],
  // The lane of homes: white, blue and bare shingle.
  ['home_cape:blue', -16, -20.6, 14, HOUSE],
  ['home_captain:white', -6, -22.4, 0, HOUSE],
  ['home_gambrel', 11.6, -21.4, -4, HOUSE],
  ...[-13.4, -2.6, 7.4].map((x) => ['mailbox', x, -17, 0, 1]),
  ...[[-8.8, -17.6], [-3.4, -17.6]].map(([x, z]) => ['picket', x, z, 0, 0.95]),
  // The captain's pool, in the side yard.
  ['pool', 2.8, -22.6, 0, 0.8],
  ['lounger', 1, -20.3, 180, 1],
  ['lounger', 2.4, -20.3, 180, 1],
  ['parasol', 3.6, -20.2, 0, 1.05],
  ...[0.6, 4.6].map((x) => ['hedge', x, -25.6, 0, 1]),
  // The yellow saltbox, its garden behind it on the green.
  ['home_saltbox:yellow', 14.4, -2.6, 62, HOUSE],
  ['pool', 6.2, -6.6, 62, 0.8],
  ['lounger', 9.6, -8.2, -118, 1],
  ['lounger', 9, -9.5, -118, 1],
  ['trampoline', 3, -1.6, 0, 0.8],
  ['swing', -0.8, -8.4, 20, 0.85],
  ['grill', 8.6, -1.4, 60, 1.1],
  ['hedge', 1.4, -4.8, 62, 1],
  ['hedge', 3.3, -8.4, 62, 1],
  // Two more by the beach, with their gardens towards the visitor.
  ['home_saltbox:blue', 41.4, 17.6, 176, HOUSE],
  ['pool', 41, 25.6, 180, 0.88],
  ['lounger', 38.6, 28.3, 180, 1],
  ['lounger', 40, 28.4, 180, 1],
  ['parasol', 41.2, 28.4, 0, 1.05],
  ['grill', 45.4, 22.6, -60, 1.1],
  ...[23.4, 27.4].map((z) => ['hedge', 36.4, z, 90, 1]),
  ['home_cape:sage', 28.8, 24.4, -96, HOUSE],
  ['picnic', 34, 22.6, 20, 1.1],
  ['trampoline', 33.6, 27, 0, 0.85],
  ...[[-11.2, -24.6], [6.9, -26], [17.4, -16.8]].map(([x, z], i) => ['tree', x, z, i * 80, 0.6]),
  ...[[-11, -17.6], [7, -18.4], [16.6, -9.6], [18.6, 1.4], [18.4, 2.8], [-1, -24.9], [45.4, 26.4], [36.6, 20.6]].map(([x, z]) => ['hydrangea', x, z, x * 40, 1.15]),
  ['small', 16.8, 5.4, 10, 0.85],
  // The common in front, kept low.
  ['bandstand', 12, 25.4, 0, 0.85],
  ...[[-6, 22.4], [4, 22.6], [19, 22.6]].map(([x, z]) => ['bench', x, z, 0, 0.9]),
  ['tree', -14.4, 25.6, 60, 0.62],
  ['oak', -19.6, 21.6, 0, 0.8],
  ['small', -1.6, 26.8, 0, 0.8],
  ['small', 20.6, 27.4, 90, 0.8],
  ...[[-9.6, 21.6], [-8.2, 21.9], [7.4, 21.8], [8.8, 21.6], [16, 22], [-2.2, 21.8]].map(([x, z]) => ['hydrangea', x, z, x * 40, 1.1]),
  // The woods round the garage.
  ['cabin', ...onPlot('garage', -11.6, -5.2), 30 + 20, 0.9],
  ['firewood', ...onPlot('garage', -7.6, -1.6), 40, 1.3],
  ['firewood', ...onPlot('garage', 6.1, -1.4), 110, 1.3],
  ['stump', ...onPlot('garage', 7.6, 1.2), 0, 1],
  ['log', ...onPlot('garage', 9.4, 3.2), 70, 1.1],
  ['lookout', -44.6, -24, 25, 1.05],
  ['deer', ...onPlot('garage', 9.6, -4.4), 200, 0.95],
  ['deer', -47, 1.4, 60, 0.95],
  ['signpost', -23.4, 8.6, 30, 1],
  ['bridge', -25.6, 5.3, 6, 1.5],
  // The farm.
  ['barn', -44, 24.4, 30, 1],
  ['silo', -48.2, 19.6, 0, 1],
  ['cow', -45.6, 16, 100, 1],
  ['cow', -42.4, 14.8, 220, 1],
  ['cow', -39.6, 27.6, 20, 1],
  ...[[-40, 20.4], [-38.6, 23.2], [-41, 22.2]].map(([x, z], i) => ['hay', x, z, i * 50, 1.6]),
  ...[0, 1, 2, 3, 4].map((i) => ['rail', -47.4 + i * 2, 12.9 - i * 0.55, 15, 1]),
  // The beach.
  ['home_beach:white', 26.4, -8.8, -22, HOUSE],
  ['lighthouse', 42.6, -21.4, 0, 1.05],
  ['lifeguard', ...onPlot('court', 7.8, -7), -20, 0.85],
  ['parasol', ...onPlot('court', 1.8, -8.6), 0, 1.15],
  ['towel', ...onPlot('court', 3.4, -8.4), 40, 1.1],
  ['deckchair', ...onPlot('court', 0.4, -8.2), 160, 1.15],
  ['parasol', ...onPlot('court', -5.6, -8.8), 60, 1.15],
  ['towel', ...onPlot('court', -4, -9.4), -70, 1.1],
  ['windbreak', ...onPlot('court', -7.4, -7.6), 20, 1.1],
  ['sandcastle', ...onPlot('court', -1.4, -10), 0, 1.3],
  ['driftwood', ...onPlot('court', 11.4, -3.6), 60, 1.2],
  ['flag', ...onPlot('court', 6.2, 3.6), 0, 0.9],
  ['deckchair', ...onPlot('court', 6.4, 0.6), -80, 1.1],
  ['deckchair', ...onPlot('court', 6.4, -0.8), -100, 1.1],
  ...[-12, -8.2].map((x) => ['dunefence', ...onPlot('court', x - 1, -6.4), -32, 0.9]),
  // The little harbour.
  ['pier', 21.6, -25.6, 28, 1],
  ['shack', 17.6, -20.4, 10, 1],
  ['pots', 19.4, -18.8, 40, 1.2],
  ['boat-fishing', 26.6, -26.8, 60, 0.95],
  ['boat-row', 18.4, -28.6, 20, 1],
  ['boat-row', 35.4, -17.2, 50, 1],
  ['boat-sail', 47.6, -13.6, -35, 19],
  ['boat-sail', 32.4, -25.4, 20, 17],
];

/** Fills an area with plants, clear of roads, water and what is already there. */
function scatter(parts, count, box, { gap = 2, ok = () => true, size = [0.8, 1.1], sand = false } = {}) {
  const [x0, x1, z0, z1] = box;
  for (let made = 0, tries = 0; made < count && tries < count * 40; tries++) {
    const x = x0 + random() * (x1 - x0);
    const z = z0 + random() * (z1 - z0);
    const beach = shore.distance(x, z);
    if (inside(x, z) < 1.6 || Math.abs(creek.distance(x, z)) < 2.4) continue;
    if (sand ? beach < 3 : beach < 9.5) continue;
    if (Math.abs(road.distance(x, z)) < 3.4 || Math.abs(track.distance(x, z)) < 2.6 || Math.abs(sandy.distance(x, z)) < 1.7) continue;
    if (Object.values(PLACES).some((p) => away(x, z, [p.x, p.z]) < 7)) continue;
    if (YARDS.some(([x0, x1, z0, z1]) => x > x0 - 1.5 && x < x1 + 1.5 && z > z0 - 1.5 && z < z1 + 1.5) || DRIVES.some(([dx, dz, w, d]) => Math.abs(x - dx) < w / 2 + 1.2 && Math.abs(z - dz) < d / 2 + 1.2)) continue;
    if (!ok(x, z) || PLACED.some(([part, px, pz]) => away(x, z, [px, pz]) < (/home|barn|cabin|lookout|church|shop|bandstand/.test(part) ? 6.4 : gap))) continue;
    const part = parts[Math.floor(random() * parts.length)];
    PLACED.push([part, x, z, random() * 360, size[0] + random() * (size[1] - size[0])]);
    made++;
  }
}
/** Keeps the view clear between the visitor and a stop. */
const behind = (place, reach) => (x, z) => {
  const { x: px, z: pz, turn } = PLACES[place];
  const forward = (x - px) * Math.sin(turn) + (z - pz) * Math.cos(turn);
  const side = (x - px) * Math.cos(turn) - (z - pz) * Math.sin(turn);
  return forward < -4 || Math.abs(side) > reach;
};
const garageView = behind('garage', 13);
const courtView = behind('court', 14);
scatter(['pine', 'pine', 'pine', 'sapling', 'birch'], 62, [-52, -27, -32, 2], { gap: 2.3, ok: garageView, size: [0.75, 1.15] });
scatter(['maple', 'pine', 'oak'], 9, [-23, -15, -32, -16], { gap: 3.4, size: [0.7, 0.9] });
scatter(['sapling', 'bush', 'rock', 'boulder'], 26, [-51, -27, -31, 10], { gap: 1.5, ok: garageView, size: [0.8, 1.3] });
scatter(['maple', 'birch', 'bush', 'oak'], 9, [-37, -30, 12, 30], { gap: 3 });
scatter(['marram'], 46, [18, 51, -20, 22], { gap: 1.1, sand: true, ok: (x, z) => courtView(x, z) && shore.distance(x, z) < 17, size: [0.9, 1.5] });
scatter(['bush', 'small', 'hydrangea'], 12, [23, 44, 13, 30], { gap: 3, ok: courtView, size: [0.8, 1] });

class Painter {
  positions = [];
  normals = [];
  colors = [];

  triangle(a, b, c, color) {
    const u = [0, 1, 2].map((i) => b[i] - a[i]);
    const v = [0, 1, 2].map((i) => c[i] - a[i]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const length = Math.hypot(...n);
    if (length < 1e-7) return;
    for (const p of [a, b, c]) {
      this.positions.push(...p);
      this.normals.push(...n.map((x) => x / length));
      this.colors.push(...color);
    }
  }

  quad(a, b, c, d, color) {
    this.triangle(a, b, c, color);
    this.triangle(a, c, d, color);
  }

  /** A flat patch of ground, from points in order. */
  patch(points, y, hex) {
    const flat = points.map(([x, z]) => new Vector2(x, -z));
    if (ShapeUtils.isClockWise(flat)) flat.reverse();
    const at = (i) => [flat[i].x, y, -flat[i].y];
    for (const [a, b, c] of ShapeUtils.triangulateShape(flat, [])) this.triangle(at(a), at(b), at(c), srgb(hex));
  }

  /** A strip along a way, between two offsets to its right. */
  strip(way, from, to, y, hex, { skirt = 0, step = 0.9, start = 0, end = way.length, only = () => true } = {}) {
    const n = Math.max(1, Math.round((end - start) / step));
    const color = srgb(hex);
    const at = (i, offset, h) => {
      const p = way.at(start + ((end - start) * i) / n, offset);
      return [p.x, h, p.z];
    };
    for (let i = 0; i < n; i++) {
      if (!only(way.at(start + ((end - start) * (i + 0.5)) / n))) continue;
      this.quad(at(i, from, y), at(i, to, y), at(i + 1, to, y), at(i + 1, from, y), color);
      if (!skirt) continue;
      this.quad(at(i, to, y), at(i, to, y - skirt), at(i + 1, to, y - skirt), at(i + 1, to, y), color);
      this.quad(at(i + 1, from, y), at(i + 1, from, y - skirt), at(i, from, y - skirt), at(i, from, y), color);
    }
  }

  add(document, name, material) {
    const buffer = document.getRoot().listBuffers()[0];
    const accessor = (array) => document.createAccessor().setBuffer(buffer).setType('VEC3').setArray(new Float32Array(array));
    const primitive = document
      .createPrimitive()
      .setMaterial(material)
      .setAttribute('POSITION', accessor(this.positions))
      .setAttribute('NORMAL', accessor(this.normals))
      .setAttribute('COLOR_0', accessor(this.colors));
    return document.createMesh(name).addPrimitive(primitive);
  }
}

/** A grid over the board whose outer points are pulled in to its rounded edge. */
function grid(step, jitter) {
  const nx = Math.round((LAND.x * 2) / step);
  const nz = Math.round((LAND.z * 2) / step);
  const points = [];
  for (let j = 0; j <= nz; j++) {
    for (let i = 0; i <= nx; i++) {
      let x = -LAND.x + (2 * LAND.x * i) / nx;
      let z = -LAND.z + (2 * LAND.z * j) / nz;
      if (inside(x, z) > step) {
        x += (random() - 0.5) * jitter;
        z += (random() - 0.5) * jitter;
      } else if (inside(x, z) < 0) {
        const cx = Math.sign(x) * (LAND.x - LAND.corner);
        const cz = Math.sign(z) * (LAND.z - LAND.corner);
        const k = LAND.corner / Math.hypot(x - cx, z - cz);
        x = cx + (x - cx) * k;
        z = cz + (z - cz) * k;
      }
      points.push([x, z]);
    }
  }
  const triangles = [];
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i;
      const [b, c, d] = [a + nx + 1, a + nx + 2, a + 1];
      triangles.push(...((i + j) % 2 ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]]));
    }
  }
  const area = ([a, b, c]) => {
    const [p, q, r] = [points[a], points[b], points[c]];
    return (q[1] - p[1]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[1] - p[1]);
  };
  return { points, triangles: triangles.filter((t) => area(t) > 1e-4) };
}

/** Edges that only one triangle uses. */
function rim(triangles) {
  const edges = new Map();
  for (const t of triangles) {
    for (let k = 0; k < 3; k++) {
      const [a, b] = [t[k], t[(k + 1) % 3]];
      const back = `${b},${a}`;
      if (edges.has(back)) edges.delete(back);
      else edges.set(`${a},${b}`, [a, b]);
    }
  }
  return [...edges.values()];
}

function cover(x, z) {
  const beach = shore.distance(x, z) + Math.sin(x * 0.7 + z * 0.4) * 1.2;
  const court = away(x, z, [PLACES.court.x, PLACES.court.z]);
  const bank = Math.abs(creek.distance(x, z));
  if (beach < 1.4) return '#cdb488';
  // Sand thins out into dune grass, then lawn.
  const dune = Math.max(smooth(beach, 15, 8), smooth(court + Math.sin(x + z) * 0.8, 14, 8));
  if (random() < dune * 1.25 - 0.1) return random() < 0.5 ? '#ecdcb4' : '#e7d5aa';
  if (bank < 1.2) return '#8c7a5a';
  if (random() < dune * 3) return random() < 0.5 ? '#c3c488' : '#adbf78';
  if (away(x, z, onPlot('garage', 0, 3)) < 6.6 + Math.sin(x * 1.3 + z) * 0.9) return random() < 0.5 ? '#b3946a' : '#ab8c62';
  const woods = smooth(x + Math.sin(z * 0.3) * 3, -20, -27) * smooth(z, 13, 7);
  if (random() < woods) return random() < 0.5 ? '#5d8f4b' : '#548545';
  return random() < 0.5 ? '#82b563' : '#7aad5c';
}

function ground() {
  const paint = new Painter();
  const { points, triangles } = grid(1, 0.5);
  const heights = points.map(([x, z]) => height(x, z));
  const at = (i) => [points[i][0], heights[i], points[i][1]];
  for (const [a, b, c] of triangles) {
    const x = (points[a][0] + points[b][0] + points[c][0]) / 3;
    const z = (points[a][1] + points[b][1] + points[c][1]) / 3;
    paint.triangle(at(a), at(b), at(c), srgb(cover(x, z)));
  }
  // Turf, then soil, then stone down to the tabletop.
  for (const [a, b] of rim(triangles)) {
    const [p, q] = [at(a), at(b)];
    const shade = 0.93 + random() * 0.1;
    let last = 0;
    for (const [drop, hex] of [[0.4, cover(p[0], p[2])], [1.0, '#8f6f49'], [Infinity, '#77603f']]) {
      const y = (v, d) => Math.max(-DEPTH, v[1] - d);
      const color = srgb(hex).map((c) => c * shade);
      paint.quad([p[0], y(p, last), p[2]], [p[0], y(p, drop), p[2]], [q[0], y(q, drop), q[2]], [q[0], y(q, last), q[2]], color);
      last = drop;
    }
  }

  // The road: cobbles on Main Street, tarmac everywhere else.
  const main = ({ x, z }) => z > 15.6 && Math.abs(x) < 17;
  const lane = (p) => !main(p);
  paint.strip(road, -2.1, 2.1, 0.05, '#5d6367', { only: lane });
  paint.strip(road, -2.1, 2.1, 0.05, '#8f8a82', { only: main });
  for (let d = 0; d < road.length; d += 0.75) {
    // Rows of darker stones.
    if (!main(road.at(d))) continue;
    for (let k = 0; k < 7; k++) {
      if (random() < 0.45) paint.strip(road, -2 + k * 0.58, -1.55 + k * 0.58, 0.058, random() < 0.5 ? '#7f7a73' : '#a09a90', { start: d, end: d + 0.5, step: 1 });
    }
  }
  for (let d = 1; d < road.length; d += 2.6) {
    if (lane(road.at(d)) && lane(road.at(d + 1.3))) paint.strip(road, -0.07, 0.07, 0.062, '#ecd9a0', { start: d, end: d + 1.3 });
  }
  for (const side of [-1, 1]) {
    // Brick pavements with a granite kerb.
    const wide = side < 0 ? -6.3 : 4.3;
    const edges = (a, b) => (a < b ? [a, b] : [b, a]);
    paint.strip(road, ...edges(side * 2.35, wide), 0.12, '#b58a74', { only: main, skirt: 0.12 });
    paint.strip(road, ...edges(side * 2.1, side * 2.35), 0.14, '#c9c4b8', { only: main, skirt: 0.14 });
    paint.strip(road, ...edges(side * 2.1, side * 2.45), 0.045, '#b9ae8c', { only: lane });
  }
  // Bricks, laid in loose rows.
  for (let d = 0; d < road.length; d += 0.62) {
    if (!main(road.at(d)) || !main(road.at(d + 0.62))) continue;
    for (const from of [-6.2, 2.45]) {
      for (let k = 0; k < (from < 0 ? 9 : 4); k++) {
        if (random() > 0.5) continue;
        paint.strip(road, from + k * 0.42, from + k * 0.42 + 0.38, 0.127, ['#a87a64', '#bf9781', '#c4a28c', '#9f715d'][Math.floor(random() * 4)], { start: d, end: d + 0.57, step: 1 });
      }
    }
  }
  for (const x of [-4.2, 4.2]) {
    for (let k = 0; k < 6; k++) {
      const line = 17.35 - 1.9 + k * 0.68;
      paint.patch([[x - 0.9, line], [x + 0.9, line], [x + 0.9, line + 0.36], [x - 0.9, line + 0.36]], 0.066, '#f2f1ee');
    }
  }
  // The track, with grass up its middle, and the sandy path.
  paint.strip(track, -1.35, 1.35, 0.045, '#b3946a', { start: 1.6 });
  paint.strip(track, -0.95, -0.5, 0.055, '#9c7d55', { start: 1.8 });
  paint.strip(track, 0.5, 0.95, 0.055, '#9c7d55', { start: 1.8 });
  paint.strip(sandy, -0.8, 0.8, 0.04, '#f1e4c2', { start: 2 });
  // Rows in the farm's field.
  for (let i = 0; i < 9; i++) {
    const x = -38.6 + i * 0.95;
    if (x > -31) break;
    paint.patch([[x, 15.6], [x + 0.55, 15.6], [x + 0.55, 19.2 + (i % 3) * 0.3], [x, 19.2 + (i % 3) * 0.3]], 0.05, i % 2 ? '#d8bf5e' : '#c9ab4c');
  }
  // Paths to the front doors.
  const walk = (x, z0, z1, w = 0.5) => paint.patch([[x - w, z0], [x + w, z0], [x + w, z1], [x - w, z1]], 0.04, '#d8cdb4');
  walk(-6, -18.6, -16.2);
  walk(-14.6, -17.2, -14.4);
  walk(9.8, -18.2, -15.6);
  walk(-11.2, -0.6, 3.4, 0.7);
  for (const [x, z, w, d] of DRIVES) paint.patch([[x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2]], 0.045, '#efe9da');
  return paint;
}

/** The sea and the creek: faceted water, with a clear edge at the table's side. */
function water() {
  const paint = new Painter();
  const { points, triangles } = grid(1.6, 0.8);
  const deep = (x, z) => Math.max(0, -shore.distance(x, z));
  const wet = triangles.filter((t) =>
    t.some((i) => shore.distance(...points[i]) < 1.5 || Math.abs(creek.distance(...points[i])) < 1.9),
  );
  const at = (i) => [points[i][0], WATER + Math.sin(points[i][0] * 1.9 + points[i][1] * 2.7) * 0.045 * smooth(deep(...points[i]), 1, 5), points[i][1]];
  const shallow = srgb('#8fd3cb');
  const far = srgb('#2f86a3');
  const stream = ['#6db7bd', '#7cc3c6', '#62abb5'].map(srgb);
  const tint = (x, z) => {
    if (shore.distance(x, z) > 3) return stream[Math.floor(random() * 3)];
    const t = smooth(deep(x, z), 0, 13) * (0.92 + random() * 0.08);
    return shallow.map((c, k) => c + (far[k] - c) * t);
  };
  for (const t of wet) {
    const [a, b, c] = t.map(at);
    const x = (a[0] + b[0] + c[0]) / 3;
    const z = (a[2] + b[2] + c[2]) / 3;
    paint.triangle(a, b, c, tint(x, z));
  }
  for (const [a, b] of rim(wet)) {
    const [p, q] = [at(a), at(b)];
    if (inside(p[0], p[2]) > 0.05 || inside(q[0], q[2]) > 0.05) continue;
    const color = tint(p[0], p[2]).map((c) => c * 0.8);
    const out = ([x, y, z]) => [x * 1.0015, y, z * 1.0015];
    const floor = (v) => [v[0], Math.min(v[1], height(v[0], v[2]) - 0.05), v[2]];
    paint.quad(out(p), out(floor(p)), out(floor(q)), out(q), color);
  }
  // Foam where the waves run out.
  // Each wave is a thin crescent, widest in its middle.
  const foam = srgb('#f4fbf8');
  for (const [offset, wide, gap] of [[-0.4, 0.32, 3.1], [-2.4, 0.16, 5.6], [-4.8, 0.12, 7.4]]) {
    for (let d = 1.5 + random() * 2; d < shore.length - 4; d += gap * (0.8 + random() * 0.5)) {
      const long = gap * (0.55 + random() * 0.25);
      const shift = (random() - 0.5) * (offset < -1 ? 1.3 : 0.25);
      if (inside(shore.at(d).x, shore.at(d).z) < 1.5 || inside(shore.at(d + long).x, shore.at(d + long).z) < 1.5) continue;
      const at = (i, side) => {
        const t = i / 6;
        const p = shore.at(d + long * t, offset + shift + Math.sin(t * Math.PI) * 0.45 + side * wide * Math.sin(t * Math.PI) * 0.5);
        return [p.x, WATER + 0.09, p.z];
      };
      for (let i = 0; i < 6; i++) paint.quad(at(i, -1), at(i, 1), at(i + 1, 1), at(i + 1, -1), foam);
    }
  }
  return paint;
}

/** Splits a model into its plain paint and the paint that lights up at night. */
function bake(source, root, lit, coat) {
  const painters = { plain: new Painter(), glow: new Painter(), pool: new Painter() };
  const visit = (node) => {
    const m = node.getWorldMatrix();
    for (const p of node.getMesh()?.listPrimitives() ?? []) {
      const position = p.getAttribute('POSITION');
      const color = p.getAttribute('COLOR_0');
      const material = p.getMaterial();
      const index = p.getIndices();
      const count = index ? index.getCount() : position.getCount();
      for (let i = 0; i < count; i += 3) {
        const ids = [0, 1, 2].map((k) => (index ? index.getScalar(i + k) : i + k));
        const [a, b, c] = ids.map((k) => {
          const [x, y, z] = position.getElement(k, []);
          return [0, 1, 2].map((r) => m[r] * x + m[4 + r] * y + m[8 + r] * z + m[12 + r]);
        });
        const tint = color ? color.getElement(ids[0], []).slice(0, 3) : material.getBaseColorFactor().slice(0, 3);
        const name = material?.getName();
        const shines = name === 'glow' || lit.some((l) => l.every((v, k) => Math.abs(v - tint[k]) < 0.004));
        const layer = coat && SHINGLES.indexOf(name);
        painters[name === 'pool' ? 'pool' : shines ? 'glow' : 'plain'].triangle(a, b, c, layer >= 0 ? srgb(coat[layer]) : tint);
      }
    }
    node.listChildren().forEach(visit);
  };
  root.listChildren().forEach(visit);
  return painters;
}

async function town() {
  const document = new Document();
  document.createBuffer();
  const scene = document.createScene();
  const paint = document.createMaterial('paint').setRoughnessFactor(0.85).setMetallicFactor(0);
  const glow = document.createMaterial('glow').setRoughnessFactor(0.35).setMetallicFactor(0);
  const pool = document.createMaterial('pool').setRoughnessFactor(0.12).setMetallicFactor(0);
  const sea = document.createMaterial('sea').setRoughnessFactor(0.22).setMetallicFactor(0);
  scene.addChild(document.createNode('ground').setMesh(ground().add(document, 'ground', paint)));
  scene.addChild(document.createNode('sea').setMesh(water().add(document, 'sea', sea)));

  const place = (key, painters) => {
    const mesh = painters.plain.add(document, key, paint);
    const meshes = [mesh];
    if (painters.glow.positions.length) meshes.push(painters.glow.add(document, `${key}-glow`, glow));
    if (painters.pool.positions.length) meshes.push(painters.pool.add(document, `${key}-pool`, pool));
    for (const [part, x, z, turn, scale] of PLACED) {
      if (part !== key) continue;
      const half = (turn * Math.PI) / 360;
      const afloat = part.startsWith('boat') || part === 'lighthouse';
      const y = afloat ? WATER - (part === 'lighthouse' ? 0.7 : 0.18) : part === 'pier' ? 0 : height(x, z) - 0.02;
      for (const each of meshes) {
        scene.addChild(
          document
            .createNode(part)
            .setMesh(each)
            .setTranslation([x, y, z])
            .setRotation([0, Math.sin(half), 0, Math.cos(half)])
            .setScale([scale, scale, scale]),
        );
      }
    }
  };
  for (const [key, id] of Object.entries(PARTS)) {
    const source = await io.read(await download(`${id}.glb`));
    place(key, bake(source, source.getRoot().listScenes()[0], (GLOW[key] ?? []).map(srgb)));
  }
  const homes = await io.read(path.join(cache, 'homes.glb'));
  for (const key of new Set(PLACED.map(([part]) => part))) {
    if (PARTS[key]) continue;
    const [name, coat] = key.split(':');
    const node = homes.getRoot().listNodes().find((n) => n.getName() === name);
    place(key, bake(homes, node, [], COATS[coat]));
  }
  await document.transform(weld());
  await write(document, 'town.glb');
}

// --- Cars ------------------------------------------------------------------

const CARS = {
  suv: 'family-crossover-suv-42027f',
  pickup: 'suburban-pickup-truck-d15ea2',
  bus: 'yellow-school-bus-0fd3b6',
  hatchback: 'hatchback-80s-e95554',
  muscle: 'muscle-car-60s-524d46',
};

/** Adds our own cars, each part in one mesh, with the paint left on its own. */
async function ours(document) {
  const source = await io.read(path.join(cache, 'cars.glb'));
  const scene = document.getRoot().getDefaultScene();
  const trim = document.createMaterial('trim').setRoughnessFactor(0.4).setMetallicFactor(0);
  const copy = (node, paint) => {
    const twin = document.createNode(node.getName()).setTranslation(node.getTranslation()).setRotation(node.getRotation());
    const painters = { trim: new Painter(), paint: new Painter() };
    for (const p of node.getMesh()?.listPrimitives() ?? []) {
      const position = p.getAttribute('POSITION');
      const index = p.getIndices();
      const own = p.getMaterial().getName() === `${paint.getName()}`;
      const at = (i) => position.getElement(index.getScalar(i), []);
      const color = own ? [1, 1, 1] : p.getMaterial().getBaseColorFactor().slice(0, 3);
      if (own) paint.setBaseColorFactor(p.getMaterial().getBaseColorFactor());
      for (let i = 0; i < index.getCount(); i += 3) painters[own ? 'paint' : 'trim'].triangle(at(i), at(i + 1), at(i + 2), color);
    }
    if (painters.trim.positions.length) twin.addChild(document.createNode('trim').setMesh(painters.trim.add(document, 'trim', trim)));
    if (painters.paint.positions.length) twin.addChild(document.createNode('paint').setMesh(painters.paint.add(document, 'paint', paint)));
    node.listChildren().forEach((child) => twin.addChild(copy(child, paint)));
    return twin;
  };
  for (const car of source.getRoot().listScenes()[0].listChildren()) {
    const paint = document.createMaterial(`${car.getName()}_paint`).setRoughnessFactor(0.3).setMetallicFactor(0);
    scene.addChild(copy(car, paint));
  }
  await document.transform(weld());
  return document;
}

/** Puts several models in one file, each under a node of its own. */
async function gather(models, prepare) {
  const document = new Document();
  document.createBuffer();
  const scene = document.createScene();
  for (const [key, id] of Object.entries(models)) {
    const source = await io.read(await download(`${id}.glb`));
    await prepare?.(source, key);
    const map = mergeDocuments(document, source);
    const from = map.get(source.getRoot().listScenes()[0]);
    const holder = document.createNode(key);
    for (const child of from.listChildren()) holder.addChild(child);
    from.dispose();
    scene.addChild(holder);
  }
  document.getRoot().setDefaultScene(scene);
  await document.transform(weld());
  return document;
}

// --- People ----------------------------------------------------------------

const PEOPLE = {
  resident: 'suburban-resident-a9db9c',
  child: 'neighborhood-child-8cc5ac',
  parent: 'parent-chaperone-79e535',
  student: 'schoolkid-da94c1',
  mechanic: 'fuel-technician-df4ce0',
};
const CLIPS = {
  resident: ['walk', 'arms-folded'],
  child: ['walk', 'dance'],
  parent: ['walk', 'talking'],
  student: ['walk', 'talking'],
  mechanic: ['talking'],
};
/** Hip height the clips were made at. */
const CLIP_HIPS = 0.95;

async function animate(document, key) {
  const buffer = document.getRoot().listBuffers()[0];
  const bones = new Map(document.getRoot().listSkins()[0].listJoints().map((joint) => [joint.getName(), joint]));
  const hips = bones.get('Hips');
  const [rx, ry, rz] = hips.getTranslation();
  for (const clip of CLIPS[key]) {
    const raw = JSON.parse(fs.readFileSync(await download(`anim-${clip}.json`), 'utf8'));
    const animation = document.createAnimation(`${key}-${clip}`);
    const times = document.createAccessor().setBuffer(buffer).setType('SCALAR').setArray(new Float32Array(raw.times));
    const add = (target, property, type, values) => {
      const output = document.createAccessor().setBuffer(buffer).setType(type).setArray(new Float32Array(values));
      const sampler = document.createAnimationSampler().setInput(times).setOutput(output).setInterpolation('LINEAR');
      animation.addSampler(sampler);
      animation.addChannel(document.createAnimationChannel().setTargetNode(target).setTargetPath(property).setSampler(sampler));
    };
    for (const [bone, values] of Object.entries(raw.tracks)) {
      if (bones.has(bone) && values.length) add(bones.get(bone), 'rotation', 'VEC4', values);
    }
    const lift = [];
    for (let i = 0; i < raw.hips.length; i += 3) lift.push(rx, ry + raw.hips[i + 1] * (ry / CLIP_HIPS), rz);
    add(hips, 'translation', 'VEC3', lift);
  }
  await document.transform(resample());
}

await town();
await write(await ours(await gather(CARS)), 'traffic.glb');
await write(await gather(PEOPLE, animate), 'people.glb');
