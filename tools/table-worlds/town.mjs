// Builds the town on the coffee table from Polyfork's free models.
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

/** The ring road. The site drives its cars along the same line. */
const RING = { half: 30, z: 2.4, radius: 6 };
const ISLAND = { half: 32.5, radius: 14.5 };

const PARTS = {
  tree: 'broad-canopy-shade-tree-e7c4a2',
  small: 'ornamental-front-yard-tree-c6781a',
  cypress: 'columnar-evergreen-shrub-35a00b',
  shrub: 'trimmed-foundation-shrub-616ce0',
  lamp: 'cobra-head-street-light-3e25b8',
  cottage: 'porch-front-cottage-620c29',
  house: 'two-storey-family-house-c63c4a',
  ranch: 'single-storey-ranch-house-3880ea',
  split: 'split-level-house-40fe1a',
  townhouse: 'townhouse-row-unit-b9544b',
  slide: 'playground-slide-8b764c',
  roundabout: 'playground-roundabout-e4d43b',
  swing: 'backyard-swing-set-38637e',
  teeter: 'teeter-totter-ee9c62',
  trampoline: 'backyard-trampoline-2779ec',
  pool: 'above-ground-pool-95b23e',
  mailbox: 'curbside-mailbox-0e0736',
  sign: 'street-sign-post-c621b4',
  hedge: 'clipped-boundary-hedge-run-c9027b',
  fence: 'picket-fence-run-9310c1',
  birdbath: 'garden-birdbath-9671de',
  hoop: 'driveway-basketball-hoop-40deb7',
  chair: 'folding-lawn-chair-b7ddbe',
  library: 'little-free-library-post-755dd2',
  bin: 'roll-out-wheelie-bin-3b540e',
  grill: 'backyard-barbecue-grill-84d4ef',
};
/** Paint that lights up after dark, by part. */
const GLOW = {
  cottage: ['#2e3338', '#2a4a6b', '#141719'],
  house: ['#2a4a6b', '#141719'],
  ranch: ['#2e3338', '#2a4a6b', '#141719'],
  split: ['#2e3338', '#2a4a6b', '#141719'],
  townhouse: ['#2a4a6b', '#141719'],
  lamp: ['#e8e7e1'],
};

// [part, x, z, turn in degrees, scale]
const HOUSE = 0.8;
const PLACES = [
  // The far side of the street.
  ['cottage', -33, -10.5, 0, HOUSE],
  ['house', -24, -10.6, 0, HOUSE],
  ['ranch', -14.2, -10.6, 0, HOUSE],
  ['townhouse', -5.2, -10.6, 0, HOUSE],
  ['townhouse', -2.0, -10.6, 0, HOUSE],
  ['townhouse', 1.2, -10.6, 0, HOUSE],
  ['split', 9.6, -10.6, 0, HOUSE],
  ['cottage', 19, -10.5, 0, HOUSE],
  ['house', 27.4, -10.6, 0, HOUSE],
  ['tree', -28.7, -11.6, 20, 0.62],
  ['tree', -20, -12, 200, 0.6],
  ['small', -7.9, -10.6, 0, 0.9],
  ['small', 3.9, -10.6, 60, 0.9],
  ['tree', 14.7, -11.9, 110, 0.62],
  ['tree', 23.3, -12, 300, 0.6],
  ['tree', 33.5, -10.8, 45, 0.7],
  ...[-30.4, -21, -11, 6.4, 16.4, 24.8].map((x) => ['mailbox', x, -7.3, 0, 1]),
  ...[-35.4, -26.7, -8.6, 13.6, 22.2, 30.2].map((x) => ['cypress', x, -8, 0, 1]),
  ...[-19.4, -17.6, 5.2, 13, 24.6].map((x) => ['shrub', x, -7.7, 0, 1.1]),
  // Round the ends.
  ['tree', 41.5, -4.5, 80, 0.8],
  ['small', 43.6, 1.5, 10, 1],
  ['tree', 41.8, 7, 200, 0.75],
  ['small', 37.2, 11.2, 120, 0.9],
  ['tree', -41.8, -4, 140, 0.8],
  ['small', -43.8, 2, 40, 1],
  ['tree', -41.4, 7.4, 10, 0.72],
  ['small', -37, 11.4, 230, 0.9],
  // The park between the garage and the gym.
  ['slide', -11.6, 1.6, 90, 1],
  ['roundabout', -8.2, 3.2, 0, 0.9],
  ['swing', -9.2, 0.7, 0, 0.95],
  ['teeter', -11.4, 3.9, 10, 0.9],
  ['small', -13, 0.6, 0, 0.85],
  ['small', -6, 0.7, 90, 0.8],
  // The garden between the gym and the court.
  ['trampoline', 11.6, 3, 0, 0.9],
  ['grill', 7.4, 1, 0, 1],
  ['chair', 8.6, 1.5, 200, 1],
  ['chair', 6.6, 2.3, 100, 1],
  ['library', 13.3, 4.3, 0, 1],
  ['small', 9.9, 0.6, 30, 0.85],
  ['small', 13.1, 0.6, 200, 0.8],
  ['shrub', 6.2, 0.4, 0, 1],
  // Past the court, and the lot beside the garage.
  ['pool', 28.2, 2.2, 0, 0.85],
  ['hedge', 25, 2.4, 90, 1],
  ['small', 31.4, 1.2, 0, 0.8],
  ['birdbath', 31.2, 3.6, 0, 1],
  ['small', -32.4, 1.8, 0, 0.8],
  ['fence', -30.6, 2.4, 90, 0.95],
  // The near side, kept low so nothing stands in front of the stops.
  ['small', -9.6, 12.7, 0, 0.8],
  ['small', 9.6, 12.7, 90, 0.8],
  ['small', 28.4, 12.6, 40, 0.85],
  ['small', -29.6, 12.6, 150, 0.85],
  ...[-24, -21, -5.4, 4.8, 22, 24].map((x, i) => ['shrub', x, 12.7 + (i % 2) * 0.5, i * 50, 0.9]),
  ['bin', -12.6, 12.3, 0, 1],
  ['sign', 13, 12.1, 0, 1],
  // Lights hang over the road from both pavements.
  ...[-28, -9.5, 9.5, 28].map((x) => ['lamp', x, -6.5, 0, 0.62]),
  ...[-9.5, 9.5].map((x) => ['lamp', x + 1.6, 11.3, 180, 0.62]),
];

class Painter {
  positions = [];
  normals = [];
  colors = [];

  triangle(a, b, c, color) {
    const u = [0, 1, 2].map((i) => b[i] - a[i]);
    const v = [0, 1, 2].map((i) => c[i] - a[i]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const length = Math.hypot(...n) || 1;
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

  rect(x0, x1, z0, z1, y, hex) {
    this.patch([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y, hex);
  }

  /** A band that runs round the ring, with walls down both sides. */
  band(inner, outer, y, hex, skirt = 0) {
    const a = track(RING.half, inner, RING.z);
    const b = track(RING.half, outer, RING.z);
    const color = srgb(hex);
    const lift = ([x, z], h) => [x, h, z];
    for (let i = 0; i < a.length; i++) {
      const j = (i + 1) % a.length;
      this.quad(lift(a[i], y), lift(b[i], y), lift(b[j], y), lift(a[j], y), color);
      if (!skirt) continue;
      this.quad(lift(b[i], y), lift(b[i], y - skirt), lift(b[j], y - skirt), lift(b[j], y), color);
      this.quad(lift(a[j], y), lift(a[j], y - skirt), lift(a[i], y - skirt), lift(a[i], y), color);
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

/** Points round a rounded strip, anticlockwise from above. */
function track(half, radius, z, wobble = 0) {
  const points = [];
  const turn = 20;
  const straight = Math.round(half);
  const push = (x, dz, n) => {
    const w = wobble ? 1 + wobble * (Math.sin(n * 1.7) * 0.6 + Math.sin(n * 0.61 + 2) * 0.4) : 1;
    points.push([x * (1 + (w - 1) * 0.4), z + dz * w]);
  };
  let n = 0;
  for (let i = 0; i < straight; i++) push(-half + (2 * half * i) / straight, radius, n++);
  for (let i = 0; i < turn; i++) push(half + Math.sin((i / turn) * Math.PI) * radius, Math.cos((i / turn) * Math.PI) * radius, n++);
  for (let i = 0; i < straight; i++) push(half - (2 * half * i) / straight, -radius, n++);
  for (let i = 0; i < turn; i++) push(-half - Math.sin((i / turn) * Math.PI) * radius, -Math.cos((i / turn) * Math.PI) * radius, n++);
  return points;
}

function ground() {
  const paint = new Painter();
  const top = track(ISLAND.half, ISLAND.radius, 0, 0.018);
  paint.patch(top, 0, '#6fa45c');
  // Turf, then soil, then stone down to the tabletop.
  const layers = [
    [0, 1, '#6fa45c'],
    [-0.35, 1.004, '#9c7a4f'],
    [-1.05, 0.985, '#7d6242'],
    [-1.7, 0.955, null],
  ];
  for (let l = 0; l < layers.length - 1; l++) {
    const [y0, s0, hex] = layers[l];
    const [y1, s1] = layers[l + 1];
    for (let i = 0; i < top.length; i++) {
      const j = (i + 1) % top.length;
      const at = ([x, z], s, y) => [x * (1 + (s - 1) * 0.4), y, z * s];
      const shade = srgb(hex).map((c) => c * (0.9 + 0.1 * Math.sin(i * 2.3)));
      paint.quad(at(top[i], s0, y0), at(top[i], s1, y1), at(top[j], s1, y1), at(top[j], s0, y0), shade);
    }
  }
  // Mown patches break up the lawn.
  for (const [x, z, rx, rz] of [[-39, 2, 3, 6], [39.6, 1, 3.4, 6], [-22, 13, 5, 0.7], [18, 13, 6, 0.7], [-28.6, -8.6, 3, 0.8], [23, -8.4, 3, 0.9]]) {
    paint.patch(Array.from({ length: 14 }, (_, i) => {
      const a = (i / 14) * Math.PI * 2;
      const r = 1 + Math.sin(i * 2.1) * 0.09;
      return [x + Math.cos(a) * rx * r, z + Math.sin(a) * rz * r];
    }), 0.015, '#9cc46e');
  }
  const { radius: r } = RING;
  paint.band(r - 3.4, r - 2.1, 0.1, '#d8d3c6', 0.1);
  paint.band(r + 2.1, r + 3.4, 0.1, '#d8d3c6', 0.1);
  paint.band(r - 2.3, r - 2.1, 0.13, '#a9b4b9', 0.13);
  paint.band(r + 2.1, r + 2.3, 0.13, '#a9b4b9', 0.13);
  paint.band(r - 2.1, r + 2.1, 0.03, '#4a5157');
  // Lane dashes, then a crossing in front of each stop.
  for (const z of [RING.z + r, RING.z - r]) {
    for (let x = -29; x < 30; x += 2.6) paint.rect(x, x + 1.3, z - 0.07, z + 0.07, 0.04, '#e8c65a');
    for (const x of [-9.5, 9.5]) {
      paint.rect(x - 1.2, x + 1.2, z - 0.1, z + 0.1, 0.042, '#4a5157');
      for (let k = 0; k < 6; k++) paint.rect(x - 1, x + 1, z - 1.9 + k * 0.68, z - 1.55 + k * 0.68, 0.045, '#f2f1ee');
    }
  }
  // Paths and drives.
  for (const x of [-20.5, -17.5]) paint.rect(x - 1.1, x + 1.1, 4.7, RING.z + r - 2.1, 0.115, '#b9b4a8');
  paint.rect(-0.9, 0.9, 4.7, RING.z + r - 2.1, 0.115, '#b9b4a8');
  for (const x of [-33, -24, -14.2, -5.2, -2, 1.2, 9.6, 19, 27.4]) paint.rect(x - 0.45, x + 0.45, -8, RING.z - r - 2.1, 0.112, '#c9c2b2');
  // Bark under the playground, and the lot beside the garage.
  paint.rect(-13.6, -5.4, 0.2, 4.7, 0.02, '#c39a62');
  paint.rect(-30.2, -24.2, 0, 4.8, 0.02, '#8d9296');
  for (const x of [-29.9, -27.2, -24.5]) paint.rect(x - 0.05, x + 0.05, 0.3, 4.5, 0.03, '#f2f1ee');
  return paint;
}

async function town() {
  const document = new Document();
  document.createBuffer();
  const scene = document.createScene();
  const paint = document.createMaterial('paint').setRoughnessFactor(0.85).setMetallicFactor(0);
  const glow = document.createMaterial('glow').setRoughnessFactor(0.35).setMetallicFactor(0);
  scene.addChild(document.createNode('ground').setMesh(ground().add(document, 'ground', paint)));

  for (const [key, id] of Object.entries(PARTS)) {
    const source = await io.read(await download(`${id}.glb`));
    for (const node of source.getRoot().listNodes()) node.setName('');
    await source.transform(flatten(), join({ keepNamed: false }));
    const lit = (GLOW[key] ?? []).map(srgb);
    const painters = { plain: new Painter(), glow: new Painter() };
    for (const node of source.getRoot().listNodes()) {
      const m = node.getWorldMatrix();
      for (const p of node.getMesh()?.listPrimitives() ?? []) {
        const position = p.getAttribute('POSITION');
        const color = p.getAttribute('COLOR_0');
        const index = p.getIndices();
        const count = index ? index.getCount() : position.getCount();
        for (let i = 0; i < count; i += 3) {
          const ids = [0, 1, 2].map((k) => (index ? index.getScalar(i + k) : i + k));
          const [a, b, c] = ids.map((k) => {
            const [x, y, z] = position.getElement(k, []);
            return [0, 1, 2].map((r) => m[r] * x + m[4 + r] * y + m[8 + r] * z + m[12 + r]);
          });
          const tint = color.getElement(ids[0], []).slice(0, 3);
          const shines = lit.some((l) => l.every((v, k) => Math.abs(v - tint[k]) < 0.004));
          painters[shines ? 'glow' : 'plain'].triangle(a, b, c, tint);
        }
      }
    }
    const mesh = painters.plain.add(document, key, paint);
    const shiny = painters.glow.positions.length ? painters.glow.add(document, `${key}-glow`, glow) : null;
    for (const [part, x, z, turn, scale] of PLACES) {
      if (part !== key) continue;
      const half = (turn * Math.PI) / 360;
      for (const each of [mesh, shiny]) {
        if (!each) continue;
        scene.addChild(
          document
            .createNode()
            .setMesh(each)
            .setTranslation([x, 0, z])
            .setRotation([0, Math.sin(half), 0, Math.cos(half)])
            .setScale([scale, scale, scale]),
        );
      }
    }
  }
  await document.transform(weld());
  await write(document, 'town.glb');
}

// --- Cars ------------------------------------------------------------------

const CARS = {
  suv: 'family-crossover-suv-42027f',
  minivan: 'family-minivan-924de0',
  pickup: 'suburban-pickup-truck-d15ea2',
  bus: 'yellow-school-bus-0fd3b6',
  hatchback: 'hatchback-80s-e95554',
  muscle: 'muscle-car-60s-524d46',
  wedge: 'wedge-coupe-80s-9f8b5e',
};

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
await write(await gather(CARS), 'traffic.glb');
await write(await gather(PEOPLE, animate), 'people.glb');
