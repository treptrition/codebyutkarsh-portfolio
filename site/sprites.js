// Single-source-of-truth 3D + 2D Voxel Sprite Library (original art, kayzee-xp architecture)
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const LAYER_SHADOW = 2;

// Tiny declarative voxel volume builder: grids extruded across Z layers
class Vox {
  constructor() { this.map = new Map(); }
  set(x, y, z, col) { this.map.set(`${x},${y},${z}`, { x, y, z, col }); }
  box(x0, y0, z0, x1, y1, z1, col) {
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) this.set(x, y, z, col);
    return this;
  }
  grid(rows, palette, z0 = 0, z1 = 1) {
    const H = rows.length, W = rows[0].length;
    const ox = -Math.floor(W / 2), oy = Math.floor(H / 2);
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
      const ch = rows[r][c];
      if (ch === '.' || ch === ' ') continue;
      const col = palette[ch];
      if (!col) continue;
      for (let z = z0; z <= z1; z++) this.set(ox + c, oy - r, z, col);
    }
    return this;
  }
  visible() {
    const out = [];
    for (const v of this.map.values()) {
      const { x, y, z } = v;
      if (
        this.map.has(`${x + 1},${y},${z}`) && this.map.has(`${x - 1},${y},${z}`) &&
        this.map.has(`${x},${y + 1},${z}`) && this.map.has(`${x},${y - 1},${z}`) &&
        this.map.has(`${x},${y},${z + 1}`) && this.map.has(`${x},${y},${z - 1}`)
      ) continue;
      out.push(v);
    }
    return out;
  }
}

const make = (rows, pal, z0 = -1, z1 = 1, extra = null) => {
  const v = new Vox().grid(rows, pal, z0, z1);
  if (extra) extra(v);
  return v;
};

const SPRITES = {
  about: make([
    '...BBBB...',
    '..BBBBBB..',
    '..BCCCCB..',
    '..BBBBBB..',
    '....BB....',
    '..WWWWWW..',
    '.WWBBBBWW.',
    '.WWBBBBWW.',
    '.WWWWWWWW.',
    '..DDDDDD..',
  ], { B: '#2563eb', C: '#dbeafe', W: '#60a5fa', D: '#1d4ed8' }, -1, 1),

  resume: make([
    '.WWWWWW...',
    '.WWWWWWW..',
    '.WBBBBWWW.',
    '.WWWWWWWW.',
    '.WGGGGWWW.',
    '.WGGGGWWW.',
    '.WWWWWWWW.',
    '.WGGGGWWW.',
    '.WWWWWWWW.',
    '.SSSSSSSS.',
  ], { W: '#f8fafc', B: '#2563eb', G: '#64748b', S: '#cbd5e1' }, -1, 1),

  projects: make([
    '.YYYY.....',
    'YYYYYY....',
    'YYYYYYYYYY',
    'YGGGGGGGGY',
    'YGGGGGGGGY',
    'YGGGGGGGGY',
    'YGGGGGGGGY',
    'YGGGGGGGGY',
    'YYYYYYYYYY',
    'DDDDDDDDDD',
  ], { Y: '#facc15', G: '#fde047', D: '#ca8a04' }, -1, 1),

  browser: make([
    '..BBBBBB..',
    '.BGGGBBBB.',
    'BBGGGGGBBB',
    'BBGGGBBGBB',
    'BBGGBBBGGB',
    'BBBGBBBBBB',
    'BBBBBGGGBB',
    '.BBBGGGGB.',
    '..BBBBBB..',
    '...YYYY...',
  ], { B: '#2563eb', G: '#22c55e', Y: '#facc15' }, -1, 1),

  media: make([
    '.SSSSSSSS.',
    'SCCCCCCCCS',
    'SCCYYYYCCS',
    'SCBBBBBBCS',
    'SGGGGGGGGS',
    'SGGDDDDGGS',
    'SDDDDDDDDS',
    'SSSSSSSSSS',
  ], { S: '#e2e8f0', C: '#38bdf8', Y: '#facc15', B: '#0284c7', G: '#22c55e', D: '#15803d' }, -1, 1),

  contact: make([
    'WWWWWWWWWW',
    'WBBBBBBBBW',
    'WWBWWWWBWW',
    'WWWBWWBWWW',
    'WWWWBBWWWW',
    'WWWBBBBWWW',
    'WWBWWWWBWW',
    'WWWWWWWWWW',
  ], { W: '#f8fafc', B: '#2563eb' }, -1, 1),

  music: make([
    '....PPPPPP',
    '....P....P',
    '....PPPPPP',
    '....P....P',
    '....P....P',
    '..PPP..PPP',
    '.PPPP.PPPP',
    '..PPP..PPP',
  ], { P: '#a855f7' }, -1, 1),

  notepad: make([
    '.CCCCCCCC.',
    '.SSSSSSSS.',
    '.WWWWWWWW.',
    '.WBBBBBWW.',
    '.WWWWWWWW.',
    '.WGGGGWWW.',
    '.WWWWWWWW.',
    '.WGGGGWWW.',
    '.WWWWWWWW.',
  ], { C: '#38bdf8', S: '#cbd5e1', W: '#f8fafc', B: '#0284c7', G: '#64748b' }, -1, 1),

  paint: make([
    '..PPPPPP..',
    '.PRRWWGGP.',
    'PRRWWWWGGP',
    'PYYWWWWWWP',
    'PYYWWBBWWP',
    '.PWWWWWWP.',
    '..PP..PP..',
  ], { P: '#fde68a', R: '#ef4444', G: '#22c55e', Y: '#facc15', B: '#2563eb', W: '#f8fafc' }, -1, 1),

  recycle: make([
    '..GGGGGG..',
    '.DDDDDDDD.',
    '..CCCCCC..',
    '..CWCWWC..',
    '..CWCWWC..',
    '..CWCWWC..',
    '..CWCWWC..',
    '..CCCCCC..',
    '...DDDD...',
  ], { G: '#4ade80', D: '#166534', C: '#cbd5e1', W: '#f8fafc' }, -1, 1),

  guestbook: make([
    'AAWWWWWW..',
    'AAWBBBBWW.',
    'AAWWWWWWW.',
    'AAWGGGGWW.',
    'AAWWWWWWW.',
    'AAWGGGGWW.',
    'AAWWWWWWW.',
    'AAAAAAAAA.',
  ], { A: '#d97706', W: '#fef3c7', B: '#b45309', G: '#78350f' }, -1, 1),

  mines: make([
    '....DD....',
    '..DDDDDD..',
    '.DWWDDDDD.',
    'DDDDDDDDDD',
    'DDDDRRDDDD',
    'DDDDDDDDDD',
    '.DDDDDDDD.',
    '..DDDDDD..',
    '....DD....',
  ], { D: '#1e293b', W: '#f8fafc', R: '#ef4444' }, -1, 1),

  solitaire: make([
    'WWWWWWWW..',
    'WRRWWWWW..',
    'WRRRRWWW..',
    'WWWRRWWW..',
    'WWWWWWWW..',
    'WGGGGGWW..',
    'WWWWWWWW..',
    'SSSSSSSS..',
  ], { W: '#f8fafc', R: '#dc2626', G: '#16a34a', S: '#94a3b8' }, -1, 1),

  pinball: make([
    '.BBBBBBBB.',
    'BRRWWWWYYB',
    'BWWGGGGWWB',
    'BWWWWWWWWB',
    'BWWSSSSWWB',
    'BWWSSSWWWB',
    'BPPWWWWPPB',
    '.BBBBBBBB.',
  ], { B: '#1d4ed8', R: '#ef4444', Y: '#facc15', G: '#22c55e', S: '#e2e8f0', P: '#a855f7', W: '#0f172a' }, -1, 1),

  snake: make([
    '.GGGGGG...',
    'GGWGGGGG..',
    'GGGGGGGG..',
    '......GG..',
    '.GGGGGGG..',
    '.GG.......',
    '.GG..RR...',
    '.GGGGGG...',
  ], { G: '#22c55e', W: '#ffffff', R: '#ef4444' }, -1, 1),

  inbox: make([
    'DDDDDDDDDD',
    'DSSSSSSSSS',
    'DSWWWWWWSD',
    'DSWBBBBWSD',
    'DSWWWWWWSD',
    'DDDDDDDDDD',
    '.SSSSSSSS.',
  ], { D: '#0284c7', S: '#38bdf8', W: '#f8fafc', B: '#0369a1' }, -1, 1),

  reversi: make([
    '.GGGGGGGG.',
    'GWWGGGGDDG',
    'GWWGGGGDDG',
    'GGGGGGGGGG',
    'GDDGGGGWWG',
    'GDDGGGGWWG',
    'GGGGGGGGGG',
    '.GGGGGGGG.',
  ], { G: '#16a34a', W: '#f8fafc', D: '#0f172a' }, -1, 1),

  typer: make([
    'SSSSSSSSSS',
    'SWWSWWSWWS',
    'SSSSSSSSSS',
    'SWWSWWSWWS',
    'SSSSSSSSSS',
    'SSWWWWWWSS',
    'SSSSSSSSSS',
  ], { S: '#334155', W: '#38bdf8' }, -1, 1),

  games: make([
    '..BBBBBB..',
    '.BBBBBBBB.',
    'BWWBBBRRYB',
    'BWWBBBBGGB',
    'BBBBBBBBBB',
    'BB..BB..BB',
  ], { B: '#4f46e5', W: '#f8fafc', R: '#ef4444', Y: '#facc15', G: '#22c55e' }, -1, 1),

  folder: make([
    '.YYYY.....',
    'YYYYYY....',
    'YYYYYYYYYY',
    'YGGGGGGGGY',
    'YGGGGGGGGY',
    'YGGGGGGGGY',
    'YYYYYYYYYY',
  ], { Y: '#facc15', G: '#fef08a' }, -1, 1),
};

const cache2D = new Map();
export function sprite2D(key, px = 24) {
  const ck = `${key}:${px}`;
  if (cache2D.has(ck)) return cache2D.get(ck);
  const vox = SPRITES[key] || SPRITES.folder;
  let minX = 99, maxX = -99, minY = 99, maxY = -99;
  const front = new Map();
  for (const v of vox.map.values()) {
    minX = Math.min(minX, v.x); maxX = Math.max(maxX, v.x);
    minY = Math.min(minY, v.y); maxY = Math.max(maxY, v.y);
    const k = `${v.x},${v.y}`;
    if (!front.has(k) || v.z > front.get(k).z) front.set(k, v);
  }
  const w = maxX - minX + 1, h = maxY - minY + 1;
  const cv = document.createElement('canvas');
  cv.width = cv.height = px;
  const g = cv.getContext('2d');
  const cell = Math.floor((px * 0.88) / Math.max(w, h));
  const ox = Math.round((px - w * cell) / 2);
  const oy = Math.round((px - h * cell) / 2);
  g.shadowColor = 'rgba(0,0,0,0.32)';
  g.shadowBlur = Math.max(1, px * 0.06);
  g.shadowOffsetY = Math.max(1, px * 0.04);
  for (const v of front.values()) {
    const dx = ox + (v.x - minX) * cell;
    const dy = oy + (maxY - v.y) * cell;
    g.fillStyle = v.col;
    g.fillRect(dx, dy, cell, cell);
    g.shadowColor = 'transparent';
    g.fillStyle = 'rgba(255,255,255,0.22)';
    g.fillRect(dx, dy, cell, Math.max(1, Math.round(cell * 0.22)));
    g.fillStyle = 'rgba(0,0,0,0.14)';
    g.fillRect(dx, dy + cell - Math.max(1, Math.round(cell * 0.18)), cell, Math.max(1, Math.round(cell * 0.18)));
  }
  const url = cv.toDataURL();
  cache2D.set(ck, url);
  return url;
}

export function iconImg(key, px = 20) {
  const im = new Image();
  im.src = sprite2D(key, Math.max(32, px * 2));
  im.width = im.height = px;
  im.alt = '';
  return im;
}

let sharedGeo = null;
let sharedShGeo = null;
export function buildSprite3D(key, size = 5.4) {
  if (!sharedGeo) {
    sharedGeo = new RoundedBoxGeometry(1, 1, 1, 2, 0.14);
    sharedShGeo = new THREE.BoxGeometry(1, 1, 1);
  }
  const vox = SPRITES[key] || SPRITES.folder;
  const cells = vox.visible();
  const mat = new THREE.MeshPhysicalMaterial({ roughness: 0.36, metalness: 0.04, clearcoat: 0.45, clearcoatRoughness: 0.25 });
  const mesh = new THREE.InstancedMesh(sharedGeo, mat, cells.length);
  const shMesh = new THREE.InstancedMesh(sharedShGeo, new THREE.MeshBasicMaterial(), cells.length);
  shMesh.castShadow = true;
  shMesh.layers.set(LAYER_SHADOW);
  const m = new THREE.Matrix4(), c = new THREE.Color();
  cells.forEach((v, i) => {
    m.makeTranslation(v.x * size, v.y * size, v.z * size).scale(new THREE.Vector3(size * 0.98, size * 0.98, size * 0.98));
    mesh.setMatrixAt(i, m);
    shMesh.setMatrixAt(i, m);
    mesh.setColorAt(i, c.set(v.col));
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.instanceColor.needsUpdate = true;
  shMesh.instanceMatrix.needsUpdate = true;
  const group = new THREE.Group();
  group.add(mesh, shMesh);
  group.userData = { key, mesh, shMesh };
  return group;
}
