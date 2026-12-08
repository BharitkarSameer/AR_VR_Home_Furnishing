import * as THREE from 'three';

// Simple procedural furniture so the prototype needs no downloaded 3D models.
// All sizes are real-world meters; each model sits on the floor at y = 0,
// centered on x/z. Swap these for GLB models later (see README).

const box = (w, h, d, mat, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y + h / 2, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
};

const cyl = (rTop, rBottom, h, mat, x = 0, y = 0, z = 0, seg = 24) => {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, seg), mat);
  m.position.set(x, y + h / 2, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
};

const fabric = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.9 });
const wood = (color = 0x8b5a2b) => new THREE.MeshStandardMaterial({ color, roughness: 0.6 });
const metal = (color = 0x333333) => new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.8 });

function legs(group, w, d, h, inset, mat, r = 0.025) {
  const x = w / 2 - inset, z = d / 2 - inset;
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    group.add(cyl(r, r, h, mat, sx * x, 0, sz * z, 12));
  }
}

function sofa(color) {
  const g = new THREE.Group();
  const f = fabric(color), l = wood(0x3b2a1e);
  const W = 2.1, D = 0.9;
  legs(g, W, D, 0.1, 0.08, l, 0.03);
  g.add(box(W, 0.3, D, f, 0, 0.1, 0));                 // base
  g.add(box(W, 0.45, 0.2, f, 0, 0.4, -D / 2 + 0.1));    // back
  g.add(box(0.18, 0.25, D, f, -W / 2 + 0.09, 0.4, 0));  // arms
  g.add(box(0.18, 0.25, D, f, W / 2 - 0.09, 0.4, 0));
  const cushion = fabric(new THREE.Color(color).offsetHSL(0, 0, 0.06));
  for (const x of [-0.44, 0.44]) g.add(box(0.85, 0.12, 0.62, cushion, x, 0.4, 0.08));
  return g;
}

function armchair(color) {
  const g = new THREE.Group();
  const f = fabric(color), l = wood(0x3b2a1e);
  const W = 0.85, D = 0.85;
  legs(g, W, D, 0.12, 0.08, l, 0.025);
  g.add(box(W, 0.3, D, f, 0, 0.12, 0));
  g.add(box(W, 0.5, 0.18, f, 0, 0.42, -D / 2 + 0.09));
  g.add(box(0.15, 0.22, D, f, -W / 2 + 0.075, 0.42, 0));
  g.add(box(0.15, 0.22, D, f, W / 2 - 0.075, 0.42, 0));
  return g;
}

function diningTable(color) {
  const g = new THREE.Group();
  const w = wood(color);
  const W = 1.6, D = 0.9, H = 0.75;
  g.add(box(W, 0.04, D, w, 0, H - 0.04, 0));
  legs(g, W, D, H - 0.04, 0.08, w, 0.035);
  return g;
}

function chair(color) {
  const g = new THREE.Group();
  const w = wood(color);
  const W = 0.45, D = 0.5;
  legs(g, W, D, 0.45, 0.04, w, 0.018);
  g.add(box(W, 0.04, D, w, 0, 0.45, 0));
  g.add(cyl(0.018, 0.018, 0.45, w, -W / 2 + 0.04, 0.45, -D / 2 + 0.04, 12));
  g.add(cyl(0.018, 0.018, 0.45, w, W / 2 - 0.04, 0.45, -D / 2 + 0.04, 12));
  g.add(box(W, 0.18, 0.03, w, 0, 0.7, -D / 2 + 0.04));
  return g;
}

function coffeeTable(color) {
  const g = new THREE.Group();
  const w = wood(color);
  g.add(box(1.1, 0.05, 0.6, w, 0, 0.38, 0));
  g.add(box(1.0, 0.02, 0.5, w, 0, 0.1, 0));
  legs(g, 1.1, 0.6, 0.38, 0.05, metal(), 0.015);
  return g;
}

function bookshelf(color) {
  const g = new THREE.Group();
  const w = wood(color);
  const W = 0.9, D = 0.32, H = 1.8, t = 0.025;
  g.add(box(t, H, D, w, -W / 2 + t / 2, 0, 0));
  g.add(box(t, H, D, w, W / 2 - t / 2, 0, 0));
  g.add(box(W, H, 0.01, w, 0, 0, -D / 2 + 0.005));
  for (let i = 0; i <= 5; i++) g.add(box(W - 2 * t, t, D, w, 0, i * (H - t) / 5, 0));
  // a few books for scale
  const bookColors = [0x7a2e2e, 0x2e4a7a, 0xd9c27a, 0x2f6b4f, 0x5b3d6e];
  for (let s = 0; s < 4; s++) {
    let x = -W / 2 + t + 0.03;
    for (let b = 0; b < 6 + s; b++) {
      const bw = 0.03 + ((b * 7 + s * 3) % 5) * 0.005, bh = 0.2 + ((b * 5 + s) % 4) * 0.025;
      if (x + bw > W / 2 - t - 0.02) break;
      g.add(box(bw, bh, 0.2, fabric(bookColors[(b + s) % bookColors.length]), x + bw / 2, s * (H - t) / 5 + t, 0.02));
      x += bw + 0.004;
    }
  }
  return g;
}

function floorLamp(color) {
  const g = new THREE.Group();
  const m = metal();
  g.add(cyl(0.15, 0.17, 0.03, m, 0, 0, 0));
  g.add(cyl(0.012, 0.012, 1.45, m, 0, 0.03, 0, 12));
  const shade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.22, 0.28, 32, 1, true),
    new THREE.MeshStandardMaterial({ color, roughness: 0.9, side: THREE.DoubleSide, emissive: color, emissiveIntensity: 0.25 }),
  );
  shade.position.y = 1.5;
  shade.castShadow = true;
  g.add(shade);
  const light = new THREE.PointLight(0xffe2b8, 0.5, 3, 2);
  light.position.y = 1.45;
  g.add(light);
  return g;
}

function bed(color) {
  const g = new THREE.Group();
  const w = wood(0x6b4a2f), f = fabric(color);
  const W = 1.6, D = 2.1;
  g.add(box(W, 0.3, D, w, 0, 0.05, 0));
  legs(g, W, D, 0.05, 0.08, w, 0.03);
  g.add(box(W - 0.04, 0.22, D - 0.04, fabric(0xf2efe9), 0, 0.35, 0)); // mattress
  g.add(box(W, 0.04, D * 0.62, f, 0, 0.57, D * 0.19));               // duvet
  g.add(box(W, 0.8, 0.06, w, 0, 0.05, -D / 2 + 0.03));               // headboard
  for (const x of [-0.38, 0.38]) g.add(box(0.6, 0.12, 0.35, fabric(0xffffff), x, 0.57, -D / 2 + 0.3));
  return g;
}

function rug(color) {
  const g = new THREE.Group();
  const m = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.01, 1.4), fabric(color));
  m.position.y = 0.005;
  m.receiveShadow = true;
  g.add(m);
  return g;
}

function plant() {
  const g = new THREE.Group();
  g.add(cyl(0.16, 0.12, 0.32, new THREE.MeshStandardMaterial({ color: 0xd8d0c4, roughness: 0.7 }), 0, 0, 0));
  const leaf = new THREE.MeshStandardMaterial({ color: 0x3f7a3a, roughness: 0.8 });
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, r = 0.06 + (i % 3) * 0.05;
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.12 + (i % 4) * 0.02, 12, 10), leaf);
    s.position.set(Math.cos(a) * r, 0.5 + (i / 9) * 0.5, Math.sin(a) * r);
    s.castShadow = true;
    g.add(s);
  }
  return g;
}

export const CATEGORIES = ['All', 'Living', 'Dining', 'Bedroom', 'Decor'];

export const CATALOG = [
  { id: 'sofa', category: 'Living', name: 'Sofa', dims: '210 × 90 cm', build: sofa, color: 0xcbbba4, recolor: true },
  { id: 'armchair', category: 'Living', name: 'Armchair', dims: '85 × 85 cm', build: armchair, color: 0x7d8a7a, recolor: true },
  { id: 'coffee', category: 'Living', name: 'Coffee table', dims: '110 × 60 cm', build: coffeeTable, color: 0xb07a52, recolor: true },
  { id: 'dining', category: 'Dining', name: 'Dining table', dims: '160 × 90 cm', build: diningTable, color: 0x8b5a2b, recolor: true },
  { id: 'chair', category: 'Dining', name: 'Dining chair', dims: '45 × 50 cm', build: chair, color: 0x8b5a2b, recolor: true },
  { id: 'bed', category: 'Bedroom', name: 'Double bed', dims: '160 × 210 cm', build: bed, color: 0x9c8a74, recolor: true },
  { id: 'shelf', category: 'Living', name: 'Bookshelf', dims: '90 × 32 × 180 cm', build: bookshelf, color: 0xc8a97e, recolor: true },
  { id: 'lamp', category: 'Decor', name: 'Floor lamp', dims: '150 cm tall', build: floorLamp, color: 0xf3e6cf, recolor: true },
  { id: 'rug', category: 'Decor', name: 'Rug', dims: '200 × 140 cm', build: rug, color: 0xe9e4dc, recolor: true },
  { id: 'plant', category: 'Decor', name: 'Plant', dims: '~100 cm tall', build: plant, color: 0x3f7a3a, recolor: false },
];

export const SWATCHES = [0xe9e4dc, 0xcbbba4, 0x9c8a74, 0x7d8a7a, 0x5d6d7e, 0x3c4048, 0xb07a52, 0x8b5a2b, 0x6e3b35, 0x1f1f1f];

export function createFurniture(item, color = item.color) {
  const group = item.build(color);
  group.userData = { itemId: item.id, name: item.name, color };
  return group;
}
