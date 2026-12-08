import * as THREE from 'three';

// Procedural floor textures so no image files are needed.
function canvasTexture(draw, size = 512) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

function planks(base, vary) {
  return canvasTexture((g, s) => {
    const rows = 8, h = s / rows;
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let r = 0; r < rows; r++) {
      let x = -rnd() * s * 0.5;
      while (x < s) {
        const w = s * (0.45 + rnd() * 0.5);
        const c = new THREE.Color(base).offsetHSL(0, 0, (rnd() - 0.5) * vary);
        g.fillStyle = `#${c.getHexString()}`;
        g.fillRect(x, r * h, w, h);
        g.strokeStyle = 'rgba(0,0,0,0.04)';
        for (let i = 0; i < 6; i++) {
          g.beginPath();
          const y = r * h + rnd() * h;
          g.moveTo(x, y);
          g.bezierCurveTo(x + w * 0.3, y + 2, x + w * 0.6, y - 2, x + w, y + 1);
          g.stroke();
        }
        g.fillStyle = 'rgba(0,0,0,0.12)';
        g.fillRect(x, r * h, 1.5, h);
        x += w;
      }
      g.fillStyle = 'rgba(0,0,0,0.10)';
      g.fillRect(0, r * h, s, 1.5);
    }
  });
}

function concrete() {
  return canvasTexture((g, s) => {
    g.fillStyle = '#cfcac2';
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 9000; i++) {
      const v = Math.random();
      g.fillStyle = `rgba(${v > 0.5 ? 255 : 0},${v > 0.5 ? 255 : 0},${v > 0.5 ? 255 : 0},0.035)`;
      g.fillRect(Math.random() * s, Math.random() * s, 2, 2);
    }
  });
}

function tiles() {
  return canvasTexture((g, s) => {
    g.fillStyle = '#d8d4cd';
    g.fillRect(0, 0, s, s);
    const n = 4, t = s / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      g.fillStyle = (i + j) % 2 ? '#ece9e3' : '#e6e2db';
      g.fillRect(i * t + 2, j * t + 2, t - 4, t - 4);
    }
  });
}

export const FLOORS = [
  { id: 'oak', name: 'Oak', make: () => planks('#c9a77c', 0.08), repeat: 1.4 },
  { id: 'walnut', name: 'Walnut', make: () => planks('#7a5639', 0.08), repeat: 1.4 },
  { id: 'concrete', name: 'Concrete', make: concrete, repeat: 2 },
  { id: 'tile', name: 'Tile', make: tiles, repeat: 1.2 },
];

export const WALLS = [0xf4f1ec, 0xe8e2d6, 0xd9dccf, 0xd6dde3, 0xe6d6cc, 0x4a4b4d];

export class Room {
  constructor() {
    this.group = new THREE.Group();
    this.walls = [];
    this.textures = {};
    this.floorMat = new THREE.MeshStandardMaterial({ roughness: 0.75 });
    this.wallMat = new THREE.MeshStandardMaterial({ roughness: 0.95 });
    this.trimMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 });
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.floorMat);
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.receiveShadow = true;
    this.group.add(this.floor);
    this.h = 2.6;
    this.w = 5;
    this.d = 4;
  }

  setFloor(id) {
    const f = FLOORS.find((x) => x.id === id) || FLOORS[0];
    this.floorId = f.id;
    if (!this.textures[f.id]) this.textures[f.id] = f.make();
    this.floorMat.map = this.textures[f.id];
    this.floorMat.needsUpdate = true;
    this.updateRepeat();
  }

  setWall(color) {
    this.wallColor = color;
    this.wallMat.color.setHex(color);
  }

  updateRepeat() {
    const f = FLOORS.find((x) => x.id === this.floorId);
    if (this.floorMat.map && f) this.floorMat.map.repeat.set(this.w / f.repeat, this.d / f.repeat);
  }

  setSize(w, d) {
    this.w = w;
    this.d = d;
    this.floor.scale.set(w, d, 1);
    this.updateRepeat();
    for (const m of this.walls) { this.group.remove(m.wall); }
    this.walls = [];
    const t = 0.1, h = this.h;
    // each wall knows its outward normal so it can hide when the camera is behind it
    const defs = [
      { w: w + 2 * t, pos: [0, h / 2, -d / 2 - t / 2], rotY: 0, n: [0, 0, -1] },
      { w: w + 2 * t, pos: [0, h / 2, d / 2 + t / 2], rotY: 0, n: [0, 0, 1] },
      { w: d, pos: [-w / 2 - t / 2, h / 2, 0], rotY: Math.PI / 2, n: [-1, 0, 0] },
      { w: d, pos: [w / 2 + t / 2, h / 2, 0], rotY: Math.PI / 2, n: [1, 0, 0] },
    ];
    for (const def of defs) {
      const wall = new THREE.Group();
      const slab = new THREE.Mesh(new THREE.BoxGeometry(def.w, h, t), this.wallMat);
      slab.receiveShadow = true;
      const trim = new THREE.Mesh(new THREE.BoxGeometry(def.w, 0.08, t + 0.03), this.trimMat);
      trim.position.y = -h / 2 + 0.04;
      wall.add(slab, trim);
      wall.position.set(...def.pos);
      wall.rotation.y = def.rotY;
      this.group.add(wall);
      this.walls.push({ wall, normal: new THREE.Vector3(...def.n), center: new THREE.Vector3(...def.pos) });
    }
  }

  // dollhouse cutaway: hide walls between the camera and the room
  updateCutaway(camera) {
    for (const { wall, normal, center } of this.walls) {
      const toCam = camera.position.clone().sub(center);
      wall.visible = toCam.dot(normal) < 0.2;
    }
  }

  clamp(p, margin = 0.15) {
    p.x = THREE.MathUtils.clamp(p.x, -this.w / 2 + margin, this.w / 2 - margin);
    p.z = THREE.MathUtils.clamp(p.z, -this.d / 2 + margin, this.d / 2 - margin);
    return p;
  }
}
