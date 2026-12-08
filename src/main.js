import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { USDZExporter } from 'three/addons/exporters/USDZExporter.js';
import { CATALOG, CATEGORIES, SWATCHES, createFurniture } from './furniture.js';
import { Room, FLOORS, WALLS } from './room.js';

const $ = (id) => document.getElementById(id);
const hex = (c) => `#${c.toString(16).padStart(6, '0')}`;
const STORAGE_KEY = 'home-furnishing-layout-v1';

// ---------- renderer, scene, camera ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.xr.enabled = true;
$('app').appendChild(renderer.domElement);

const scene = new THREE.Scene();
const BG = new THREE.Color(0xf5f2ed);
scene.background = BG;
const envMap = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environment = envMap;
scene.environmentIntensity = 0.55;

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.01, 60);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.maxPolarAngle = Math.PI / 2 - 0.08;
controls.minDistance = 2;
controls.maxDistance = 16;
controls.enablePan = false;

scene.add(new THREE.HemisphereLight(0xffffff, 0xe6dccb, 0.9));
const sun = new THREE.DirectionalLight(0xfff6ea, 2.0);
sun.position.set(3.5, 7, 4.5);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.02;
sun.shadow.radius = 4;
scene.add(sun, sun.target);

// ---------- room ----------
const room = new Room();
scene.add(room.group);
const items = new THREE.Group();
room.group.add(items);

function fitShadow() {
  const r = Math.max(room.w, room.d) * 0.75 + 1;
  Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 0.5, far: 25 });
  sun.shadow.camera.updateProjectionMatrix();
}

// ---------- camera views (perspective / top) ----------
let topView = false;
const camGoal = { pos: null, target: null };
function homeView() {
  // portrait screens need the camera further back to fit the room
  const aspect = window.innerWidth / window.innerHeight;
  const s = Math.max(room.w, room.d);
  if (aspect < 1) {
    const k = s * 1.15 / Math.max(aspect, 0.45);
    return { pos: new THREE.Vector3(k * 0.62, k * 0.95, k * 1.05), target: new THREE.Vector3(0, 0, 0.35) };
  }
  return { pos: new THREE.Vector3(s * 0.85, s * 0.8, s * 1.1), target: new THREE.Vector3(0, 0.1, 0.45) };
}
function flyTo(v) { camGoal.pos = v.pos; camGoal.target = v.target; }
function toggleTop() {
  topView = !topView;
  $('view-toggle').classList.toggle('active', topView);
  const s = Math.max(room.w, room.d);
  flyTo(topView
    ? { pos: new THREE.Vector3(0, s * 1.9, 0.01), target: new THREE.Vector3(0, 0, 0) }
    : homeView());
}
{
  const v = homeView();
  camera.position.copy(v.pos);
  controls.target.copy(v.target);
}

// ---------- toast ----------
let toastTimer;
function toast(msg, ms = 2600) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  if (ms) toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}

// ---------- catalog thumbnails ----------
function renderThumbnails() {
  const W = 240, H = 192;
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setSize(W, H);
  r.toneMapping = THREE.ACESFilmicToneMapping;
  const s = new THREE.Scene();
  s.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
  s.environmentIntensity = 0.6;
  s.add(new THREE.HemisphereLight(0xffffff, 0xe6dccb, 1.2));
  const l = new THREE.DirectionalLight(0xffffff, 1.6);
  l.position.set(2, 4, 3);
  s.add(l);
  const cam = new THREE.PerspectiveCamera(30, W / H, 0.01, 50);
  const out = {};
  for (const item of CATALOG) {
    const obj = createFurniture(item);
    obj.traverse((o) => { if (o.isLight) o.visible = false; });
    obj.rotation.y = -0.5;
    s.add(obj);
    const box = new THREE.Box3().setFromObject(obj);
    const size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    const dist = Math.max(size.x, size.y, size.z) * 2.2 + 0.3;
    cam.position.set(c.x + dist * 0.55, c.y + dist * 0.45, c.z + dist * 0.8);
    cam.lookAt(c);
    r.render(s, cam);
    out[item.id] = r.domElement.toDataURL('image/png');
    s.remove(obj);
  }
  r.dispose();
  return out;
}

// ---------- state ----------
let selected = null;
let category = 'All';
let arActive = false;
let arItem = CATALOG[0];

function buildDock(thumbs) {
  const cats = $('cats');
  for (const c of CATEGORIES) {
    const b = document.createElement('button');
    b.className = 'chip' + (c === category ? ' active' : '');
    b.textContent = c;
    b.onclick = () => {
      category = c;
      cats.querySelectorAll('.chip').forEach((x) => x.classList.toggle('active', x === b));
      renderCards(thumbs);
    };
    cats.appendChild(b);
  }
  renderCards(thumbs);
}

function renderCards(thumbs) {
  const list = $('items');
  list.innerHTML = '';
  for (const item of CATALOG.filter((i) => category === 'All' || i.category === category)) {
    const b = document.createElement('button');
    b.className = 'card' + (arActive && arItem === item ? ' active' : '');
    b.dataset.id = item.id;
    b.innerHTML = `<img alt="" src="${thumbs[item.id]}"><b>${item.name}</b><small>${item.dims}</small>`;
    b.onclick = () => onCardTap(item);
    list.appendChild(b);
  }
  list.scrollLeft = 0;
}

function onCardTap(item) {
  if (arActive) {
    arItem = item;
    document.querySelectorAll('.card').forEach((c) => c.classList.toggle('active', c.dataset.id === item.id));
    toast(`Tap the floor to place the ${item.name.toLowerCase()}`);
    return;
  }
  const obj = addItem(item, freeSpot(item));
  select(obj);
  toast(`${item.name} added. Drag it to move.`);
  save();
}

// find the most open spot near the middle of the room (rugs don't count)
function freeSpot(item) {
  const size = new THREE.Box3().setFromObject(createFurniture(item)).getSize(new THREE.Vector3());
  const hx = size.x / 2 + 0.15, hz = size.z / 2 + 0.15;
  const boxes = items.children.filter((o) => o.userData.itemId !== 'rug').map((o) => new THREE.Box3().setFromObject(o));
  let best = new THREE.Vector3(), bestScore = Infinity;
  for (let ring = 0; ring < 10; ring++) {
    const n = Math.max(1, ring * 8);
    for (let a = 0; a < n; a++) {
      const ang = (a / n) * Math.PI * 2;
      const p = room.clamp(new THREE.Vector3(Math.cos(ang) * ring * 0.35, 0, Math.sin(ang) * ring * 0.35), Math.max(hx, hz));
      let overlap = 0;
      for (const b of boxes) {
        const ox = Math.min(p.x + hx, b.max.x) - Math.max(p.x - hx, b.min.x);
        const oz = Math.min(p.z + hz, b.max.z) - Math.max(p.z - hz, b.min.z);
        if (ox > 0 && oz > 0) overlap += ox * oz;
      }
      const score = overlap * 100 + p.length() * 0.01;
      if (score < bestScore) { bestScore = score; best = p; }
    }
    if (bestScore < 1) break;
  }
  return best;
}

function addItem(item, pos, rotY = 0, color, parent = items) {
  const obj = createFurniture(item, color ?? item.color);
  obj.position.copy(pos);
  obj.rotation.y = rotY;
  obj.userData.targetRot = rotY;
  obj.userData.pop = 0;
  parent.add(obj);
  return obj;
}

// ---------- selection ----------
const outline = new THREE.LineLoop(
  new THREE.BufferGeometry(),
  new THREE.LineBasicMaterial({ color: 0x1f1d1a, transparent: true, opacity: 0.7 }),
);
const footprint = new THREE.Mesh(
  new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ color: 0x1f1d1a, transparent: true, opacity: 0.06, depthWrite: false }),
);
const marker = new THREE.Group();
marker.add(footprint, outline);
marker.visible = false;
scene.add(marker);

function updateMarker() {
  if (!selected) { marker.visible = false; return; }
  // footprint in the item's local frame, so it rotates with it
  const rot = selected.rotation.y;
  selected.rotation.y = 0;
  selected.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(selected);
  selected.rotation.y = rot;
  const pad = 0.06;
  const sx = box.max.x - box.min.x + pad * 2, sz = box.max.z - box.min.z + pad * 2;
  const cx = (box.min.x + box.max.x) / 2 - selected.position.x, cz = (box.min.z + box.max.z) / 2 - selected.position.z;
  const r = Math.min(0.08, sx / 4, sz / 4);
  const shape = new THREE.Shape();
  const x0 = -sx / 2, z0 = -sz / 2;
  shape.moveTo(x0 + r, z0);
  shape.lineTo(x0 + sx - r, z0); shape.quadraticCurveTo(x0 + sx, z0, x0 + sx, z0 + r);
  shape.lineTo(x0 + sx, z0 + sz - r); shape.quadraticCurveTo(x0 + sx, z0 + sz, x0 + sx - r, z0 + sz);
  shape.lineTo(x0 + r, z0 + sz); shape.quadraticCurveTo(x0, z0 + sz, x0, z0 + sz - r);
  shape.lineTo(x0, z0 + r); shape.quadraticCurveTo(x0, z0, x0 + r, z0);
  const pts = shape.getPoints(6).map((p) => new THREE.Vector3(p.x + cx, 0, p.y + cz));
  outline.geometry.dispose();
  outline.geometry = new THREE.BufferGeometry().setFromPoints(pts);
  footprint.scale.set(sx, 1, sz);
  footprint.position.set(cx, 0, cz);
  marker.visible = true;
}

function select(obj) {
  selected = obj;
  const pill = $('selection');
  pill.classList.toggle('hidden', !obj);
  if (!obj) { marker.visible = false; return; }
  updateMarker();
  const item = CATALOG.find((c) => c.id === obj.userData.itemId);
  $('sel-name').textContent = item.name;
  const dots = $('sel-colors');
  dots.innerHTML = '';
  dots.classList.toggle('hidden', !item.recolor);
  for (const c of SWATCHES) {
    const d = document.createElement('button');
    d.className = 'dot' + (c === obj.userData.color ? ' active' : '');
    d.style.background = hex(c);
    d.title = 'Change color';
    d.onclick = () => recolor(c);
    dots.appendChild(d);
  }
}

function recolor(color) {
  if (!selected) return;
  const item = CATALOG.find((c) => c.id === selected.userData.itemId);
  const fresh = addItem(item, selected.position, selected.userData.targetRot, color, selected.parent);
  fresh.userData.pop = 1;
  selected.parent.remove(selected);
  select(fresh);
  save();
}

function rotateSel(dir) {
  if (!selected) return;
  selected.userData.targetRot += dir * Math.PI / 4;
  save();
}

function duplicateSel() {
  if (!selected) return;
  const item = CATALOG.find((c) => c.id === selected.userData.itemId);
  const p = selected.position.clone().add(new THREE.Vector3(0.35, 0, 0.35));
  if (!arActive) room.clamp(p);
  const copy = addItem(item, p, selected.userData.targetRot, selected.userData.color, selected.parent);
  select(copy);
  save();
}

function deleteSel() {
  if (!selected) return;
  selected.parent.remove(selected);
  select(null);
  save();
}

$('rot-l').onclick = () => rotateSel(1);
$('rot-r').onclick = () => rotateSel(-1);
$('dup').onclick = duplicateSel;
$('del').onclick = deleteSel;

window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  if (e.key === 'Escape') { select(null); closePanels(); }
  if ((e.key === 'Delete' || e.key === 'Backspace') && selected) deleteSel();
  if (e.key === 'r' || e.key === 'R') rotateSel(e.shiftKey ? 1 : -1);
  if ((e.key === 'd' || e.key === 'D') && (e.metaKey || e.ctrlKey)) { e.preventDefault(); duplicateSel(); }
});

// ---------- drag to move ----------
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
let drag = null;
let down = null;

function ray(e) {
  ndc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
}
function hitItem() {
  const hit = raycaster.intersectObjects(items.children, true)[0];
  if (!hit) return null;
  let o = hit.object;
  while (o.parent !== items) o = o.parent;
  return o;
}
function hitFloor() {
  return raycaster.ray.intersectPlane(floorPlane, new THREE.Vector3());
}

const canvas = renderer.domElement;
canvas.addEventListener('pointerdown', (e) => {
  if (arActive) return;
  ray(e);
  down = { x: e.clientX, y: e.clientY };
  const obj = hitItem();
  if (obj) {
    select(obj);
    const p = hitFloor();
    drag = { obj, offset: p ? obj.position.clone().sub(p) : new THREE.Vector3(), moved: false };
    controls.enabled = false;
    canvas.setPointerCapture(e.pointerId);
  }
});
canvas.addEventListener('pointermove', (e) => {
  if (arActive) return;
  ray(e);
  if (drag) {
    const p = hitFloor();
    if (!p) return;
    const r = new THREE.Box3().setFromObject(drag.obj).getSize(new THREE.Vector3());
    drag.obj.position.copy(room.clamp(p.add(drag.offset).setY(0), Math.min(r.x, r.z) / 2));
    drag.moved = true;
    marker.position.copy(drag.obj.position);
    canvas.style.cursor = 'grabbing';
  } else {
    canvas.style.cursor = hitItem() ? 'grab' : 'default';
  }
});
canvas.addEventListener('pointerup', (e) => {
  if (arActive) return;
  if (drag) {
    if (drag.moved) save();
    drag = null;
    controls.enabled = true;
    canvas.style.cursor = 'grab';
    return;
  }
  const moved = down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5;
  if (!moved) { ray(e); if (!hitItem()) select(null); closePanels(); }
});

// ---------- room settings panel ----------
function closePanels() {
  $('room-panel').classList.add('hidden');
  $('ar-info').classList.add('hidden');
  $('room-btn').classList.remove('active');
}
document.querySelectorAll('[data-close]').forEach((b) => (b.onclick = closePanels));
$('room-btn').onclick = () => {
  const open = $('room-panel').classList.contains('hidden');
  closePanels();
  $('room-panel').classList.toggle('hidden', !open);
  $('room-btn').classList.toggle('active', open);
};
$('view-toggle').onclick = toggleTop;

function applySize(w, d) {
  room.setSize(w, d);
  fitShadow();
  $('w-out').textContent = `${w.toFixed(1)} m`;
  $('d-out').textContent = `${d.toFixed(1)} m`;
  for (const o of items.children) room.clamp(o.position);
  if (selected) updateMarker();
}
$('room-w').oninput = (e) => { applySize(+e.target.value, room.d); save(); };
$('room-d').oninput = (e) => { applySize(room.w, +e.target.value); save(); };
$('room-w').onchange = $('room-d').onchange = () => { if (!topView) flyTo(homeView()); };

for (const f of FLOORS) {
  const b = document.createElement('button');
  b.className = 'chip';
  b.textContent = f.name;
  b.dataset.id = f.id;
  b.onclick = () => { setFloor(f.id); save(); };
  $('floor-chips').appendChild(b);
}
function setFloor(id) {
  room.setFloor(id);
  document.querySelectorAll('#floor-chips .chip').forEach((c) => c.classList.toggle('active', c.dataset.id === id));
}
for (const c of WALLS) {
  const b = document.createElement('button');
  b.className = 'dot';
  b.style.background = hex(c);
  b.dataset.c = c;
  b.onclick = () => { setWall(c); save(); };
  $('wall-dots').appendChild(b);
}
function setWall(c) {
  room.setWall(c);
  document.querySelectorAll('#wall-dots .dot').forEach((d) => d.classList.toggle('active', +d.dataset.c === c));
}
$('clear-room').onclick = () => {
  items.clear();
  select(null);
  save();
  toast('Room cleared');
};

// ---------- save / load (localStorage) ----------
function save() {
  const data = {
    w: room.w, d: room.d, floor: room.floorId, wall: room.wallColor,
    items: items.children.map((o) => ({
      id: o.userData.itemId, x: +o.position.x.toFixed(3), z: +o.position.z.toFixed(3),
      r: +o.userData.targetRot.toFixed(4), c: o.userData.color,
    })),
  };
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch { /* private mode */ }
}
function load() {
  let data = null;
  try { data = JSON.parse(localStorage.getItem(STORAGE_KEY)); } catch { /* ignore */ }
  data ||= {
    w: 5, d: 4, floor: 'oak', wall: WALLS[0],
    items: [
      { id: 'rug', x: -0.3, z: -0.2, r: 0 },
      { id: 'sofa', x: -0.3, z: -1.45, r: 0 },
      { id: 'coffee', x: -0.3, z: -0.2, r: 0 },
      { id: 'armchair', x: 1.35, z: 0.1, r: -Math.PI / 2 },
      { id: 'lamp', x: 1.3, z: -1.55, r: 0 },
      { id: 'plant', x: -2.05, z: -1.55, r: 0 },
      { id: 'shelf', x: -2.27, z: 0.4, r: Math.PI / 2 },
    ],
  };
  $('room-w').value = data.w;
  $('room-d').value = data.d;
  applySize(data.w, data.d);
  setFloor(data.floor);
  setWall(data.wall);
  for (const it of data.items) {
    const item = CATALOG.find((c) => c.id === it.id);
    if (!item) continue;
    const o = addItem(item, new THREE.Vector3(it.x, 0, it.z), it.r, it.c ?? item.color);
    o.userData.pop = 1;
  }
}

// ---------- AR ----------
const arItems = new THREE.Group();
scene.add(arItems);
const reticle = new THREE.Group();
{
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.1, 0.12, 48).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95 }));
  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.015, 24).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xffffff }));
  reticle.add(ring, dot);
}
reticle.matrixAutoUpdate = false;
reticle.visible = false;
scene.add(reticle);

const shadowCatcher = new THREE.Mesh(new THREE.PlaneGeometry(30, 30).rotateX(-Math.PI / 2),
  new THREE.ShadowMaterial({ opacity: 0.22 }));
shadowCatcher.receiveShadow = true;
shadowCatcher.visible = false;
scene.add(shadowCatcher);

let hitSource = null;
let xrSession = null;
let webxrAR = false;
// inside an embedded/sandboxed frame the camera and AR viewers are blocked
const embedded = window.self !== window.top;
const quickLook = !embedded && document.createElement('a').relList?.supports?.('ar');

const controller = renderer.xr.getController(0);
controller.addEventListener('select', () => {
  if (!reticle.visible) return;
  const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  reticle.matrix.decompose(p, q, s);
  const cam = renderer.xr.getCamera().position;
  const rot = Math.atan2(cam.x - p.x, cam.z - p.z);
  const obj = addItem(arItem, p, rot, arItem.color, arItems);
  select(obj);
  if (!shadowCatcher.visible) { shadowCatcher.position.y = p.y + 0.002; shadowCatcher.visible = true; }
  sun.target.position.copy(p);
  sun.position.copy(p).add(new THREE.Vector3(2, 5, 2));
  toast(`${arItem.name} placed`);
});
scene.add(controller);

// taps on the on-screen controls must not also place furniture
for (const el of document.querySelectorAll('#ui .bar, #dock, #selection, .panel')) {
  el.addEventListener('beforexrselect', (e) => e.preventDefault());
}

async function startWebXR() {
  try {
    xrSession = await navigator.xr.requestSession('immersive-ar', {
      requiredFeatures: ['hit-test'],
      optionalFeatures: ['dom-overlay', 'local-floor'],
      domOverlay: { root: $('ui') },
    });
  } catch (err) {
    toast('Could not start AR on this device');
    console.error(err);
    return;
  }
  renderer.xr.setReferenceSpaceType('local');
  await renderer.xr.setSession(xrSession);
  const viewer = await xrSession.requestReferenceSpace('viewer');
  hitSource = await xrSession.requestHitTestSource({ space: viewer });
  xrSession.addEventListener('end', endAR);

  arActive = true;
  document.body.classList.add('ar');
  arItem = selected ? CATALOG.find((c) => c.id === selected.userData.itemId) : arItem;
  select(null);
  closePanels();
  room.group.visible = false;
  scene.background = null;
  document.querySelectorAll('.card').forEach((c) => c.classList.toggle('active', c.dataset.id === arItem.id));
  toast('Move your phone slowly to find the floor', 0);
}

function endAR() {
  arActive = false;
  document.body.classList.remove('ar');
  hitSource = null;
  xrSession = null;
  reticle.visible = false;
  shadowCatcher.visible = false;
  arItems.clear();
  select(null);
  room.group.visible = true;
  scene.background = BG;
  sun.position.set(3.5, 7, 4.5);
  sun.target.position.set(0, 0, 0);
  document.querySelectorAll('.card').forEach((c) => c.classList.remove('active'));
  $('toast').classList.remove('show');
}
$('ar-exit').onclick = () => xrSession?.end();

// iPhone / iPad: export to USDZ and open Apple's AR Quick Look
async function openQuickLook() {
  const exportScene = new THREE.Scene();
  const src = selected ? [selected] : items.children;
  if (!src.length) { toast('Add some furniture first'); return; }
  toast(selected ? 'Preparing AR view…' : 'Preparing your layout for AR…', 0);
  const center = selected ? selected.position.clone() : new THREE.Box3().setFromObject(items).getCenter(new THREE.Vector3());
  for (const o of src) {
    const c = o.clone(true);
    c.position.sub(new THREE.Vector3(center.x, 0, center.z));
    c.traverse((x) => { if (x.isLight) x.visible = false; });
    exportScene.add(c);
  }
  const data = await new USDZExporter().parseAsync(exportScene, { quickLookCompatible: true });
  const url = URL.createObjectURL(new Blob([data], { type: 'model/vnd.usdz+zip' }));
  const a = document.createElement('a');
  a.rel = 'ar';
  a.href = url;
  a.download = 'furniture.usdz';
  a.appendChild(document.createElement('img'));
  a.click();
  $('toast').classList.remove('show');
}

$('ar-btn').onclick = () => {
  if (webxrAR) startWebXR();
  else if (quickLook) openQuickLook();
  else {
    const open = $('ar-info').classList.contains('hidden');
    closePanels();
    $('ar-info').classList.toggle('hidden', !open);
  }
};

// ---------- loop ----------
const timer = new THREE.Timer();
renderer.setAnimationLoop((t, frame) => {
  timer.update(t);
  const dt = Math.min(timer.getDelta(), 0.05);
  if (frame && hitSource) {
    const hits = frame.getHitTestResults(hitSource);
    reticle.visible = hits.length > 0;
    if (hits.length) {
      reticle.matrix.fromArray(hits[0].getPose(renderer.xr.getReferenceSpace()).transform.matrix);
      if (!arItems.children.length) toast('Tap to place', 0);
    }
  }
  if (!arActive) {
    if (camGoal.pos) {
      const k = 1 - Math.pow(0.001, dt);
      camera.position.lerp(camGoal.pos, k);
      controls.target.lerp(camGoal.target, k);
      if (camera.position.distanceTo(camGoal.pos) < 0.01) camGoal.pos = null;
    }
    controls.update();
    room.updateCutaway(camera);
  }
  // smooth rotation and a gentle "pop" when items appear
  let markerDirty = false;
  for (const group of [items, arItems]) {
    for (const o of group.children) {
      const d = o.userData.targetRot - o.rotation.y;
      if (Math.abs(d) > 0.0005) { o.rotation.y += d * (1 - Math.pow(0.0001, dt)); if (o === selected) markerDirty = true; }
      if (o.userData.pop < 1) {
        o.userData.pop = Math.min(1, o.userData.pop + dt * 4);
        const e = 1 - Math.pow(1 - o.userData.pop, 3);
        o.scale.setScalar(0.92 + 0.08 * e);
      }
    }
  }
  if (selected) {
    marker.position.copy(selected.position);
    marker.rotation.y = selected.rotation.y;
    if (markerDirty) marker.rotation.y = selected.rotation.y;
  }
  renderer.render(scene, camera);
});

function measureDock() {
  document.documentElement.style.setProperty('--dock-h', `${$('dock').offsetHeight}px`);
}
window.addEventListener('resize', () => {
  measureDock();
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---------- boot ----------
buildDock(renderThumbnails());
measureDock();
load();
fitShadow();
if (embedded) $('ar-info').querySelector('p').textContent = 'AR needs the camera, which this preview link cannot use. Run the app from your laptop (npm run dev:phone) and open it on your phone to place furniture in your real room.';
else navigator.xr?.isSessionSupported('immersive-ar').then((ok) => { webxrAR = ok; }).catch(() => {});
setTimeout(() => toast('Tap an item below to add it. Drag furniture to move it.', 4000), 600);
