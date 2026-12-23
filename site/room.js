// Cozy Dusk Bedroom Viewer — Dual-viewpoint Cycles projection + 48-frame push-in film
// + twinkling fairy lights + dusk dust motes + dynamic sticky notes + live CRT Utkarsh XP iframe
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createLofi } from './lib/lofi.js';
import * as Sound from './lib/sound.js';

const params = new URLSearchParams(location.search);
const SHOT = params.has('shot');
const DPR = Math.min(devicePixelRatio, SHOT ? 2 : Math.max(0.75, 1440 / innerHeight));
const MAX_FOV = 70;
const B = (a) => new THREE.Vector3(a[0], a[2], -a[1]);
const SLUG = ((location.pathname.match(/^\/hi\/([a-z0-9-]{1,40})\/?$/i) || [])[1] || params.get('for') || '').toLowerCase();
const siteP = fetch('./data/site.json').then((r) => r.json()).catch(() => ({ settings: {}, projects: [] }));

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: SHOT });
renderer.setPixelRatio(DPR); renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene(); scene.background = new THREE.Color(0x141118);
const camera = new THREE.PerspectiveCamera(48, innerWidth / innerHeight, 0.02, 50);

const bar = document.querySelector('#loadbar i');
const prog = { m: 0, g: 0, a: 0 };
const showP = () => { bar.style.width = Math.round(4 + 96 * (prog.m * 0.1 + prog.g * 0.4 + prog.a * 0.5)) + '%'; };
const texL = new THREE.TextureLoader();
const loadTex = (u) => texL.loadAsync(u).then((t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; });
const gltfL = new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.187.0/examples/jsm/libs/draco/'));

const [meta, gltf, texA] = await Promise.all([
  fetch('./room/room.json').then((r) => r.json()).then((m) => { prog.m = 1; showP(); return m; }),
  gltfL.loadAsync('./room/room.glb', (e) => { if (e.total) { prog.g = e.loaded / e.total; showP(); } }).then((g) => { prog.g = 1; showP(); return g; }),
  loadTex('./room/projA.jpg').then((t) => { prog.a = 1; showP(); return t; }),
]);

const PN = 0.1, PF = 14;
function projector(c) {
  const cam = new THREE.PerspectiveCamera(c.fov, 1, PN, PF);
  cam.position.copy(B(c.pos)); cam.up.copy(B(c.up)); cam.lookAt(B(c.pos).add(B(c.fwd)));
  cam.updateMatrixWorld(true); cam.updateProjectionMatrix();
  return { cam, vp: new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse) };
}
const projA = projector(meta.camA), projB = projector(meta.camB);

const roomMat = new THREE.ShaderMaterial({
  uniforms: {
    tA: { value: texA }, tAoff: { value: texA }, tB: { value: texA },
    uVPa: { value: projA.vp }, uVPb: { value: projB.vp },
    tDa: { value: null }, tDb: { value: null },
    uCa: { value: projA.cam.position.clone() }, uCb: { value: projB.cam.position.clone() },
    uMixB: { value: 0 }, uHasB: { value: 0 }, uLamp: { value: 1 }, uHasOff: { value: 0 },
    uLip: { value: 0 }, uScrC: { value: B(meta.screen.center) }, uScrH: { value: new THREE.Vector2(meta.screen.w / 2, meta.screen.h / 2) },
  },
  vertexShader: `uniform mat4 uVPa, uVPb; varying vec4 vPa, vPb; varying vec3 vW;
    void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; vPa = uVPa * w; vPb = uVPb * w; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `
    uniform sampler2D tA, tAoff, tB, tDa, tDb; uniform float uMixB, uHasB, uLamp, uHasOff, uLip;
    uniform vec3 uCa, uCb, uScrC; uniform vec2 uScrH; varying vec4 vPa, vPb; varying vec3 vW;
    float lin(float d){ return (2.0*0.1*14.0)/(14.1-(d*2.0-1.0)*13.9); }
    float inside(vec2 uv, float w){ vec2 e = smoothstep(vec2(0.0), vec2(0.02), uv)*smoothstep(vec2(0.0), vec2(0.02), 1.0-uv); return e.x*e.y*step(0.0,w); }
    void main(){
      vec2 ua = vPa.xy/vPa.w*0.5+0.5, ub = vPb.xy/vPb.w*0.5+0.5;
      float ia = inside(ua, vPa.w), ib = inside(ub, vPb.w)*uHasB;
      vec3 ca = texture2D(tA, clamp(ua,0.001,0.999)).rgb;
      if (uHasOff > 0.5 && uLamp < 0.999) ca = mix(texture2D(tAoff, clamp(ua,0.001,0.999)).rgb, ca, uLamp);
      vec3 cb = texture2D(tB, clamp(ub,0.001,0.999)).rgb;
      vec3 col = mix(ca, cb, ib * max(uMixB, 1.0 - ia));
      col = mix(col, ca, ia * (1.0 - smoothstep(0.04, 0.09, distance(cameraPosition, uCa))));
      if (uLip > 0.001) {
        vec2 dd = abs(vW.xy - uScrC.xy) - uScrH; float o = max(dd.x, dd.y);
        float k = (1.0 - smoothstep(0.008, 0.024, o)) * (1.0 - smoothstep(0.03, 0.07, abs(vW.z - uScrC.z)));
        col *= 1.0 - uLip * 0.72 * k;
      }
      gl_FragColor = vec4(col, 1.0);
    }`,
  side: THREE.DoubleSide,
});

// CRT Canvas preview before live XP iframe fades in
const scr = document.createElement('canvas'); scr.width = 640; scr.height = 480;
const g = scr.getContext('2d');
const scrTex = new THREE.CanvasTexture(scr); scrTex.colorSpace = THREE.SRGBColorSpace;
const wallImg = new Image(); wallImg.src = './room/desktop.jpg';
function drawScr(t) {
  g.fillStyle = '#245edb'; g.fillRect(0, 0, 640, 480);
  if (wallImg.complete && wallImg.naturalWidth) g.drawImage(wallImg, 0, 0, 640, 480);
  g.fillStyle = '#ece9d8'; g.fillRect(150, 140, 340, 180);
  g.strokeStyle = '#0054e3'; g.lineWidth = 4; g.strokeRect(150, 140, 340, 180);
  g.fillStyle = '#0054e3'; g.fillRect(150, 140, 340, 28);
  g.fillStyle = '#fff'; g.font = 'bold 14px Tahoma, sans-serif'; g.textAlign = 'left'; g.fillText('Utkarsh XP', 162, 159);
  g.fillStyle = '#003399'; g.font = 'bold 28px "Trebuchet MS", sans-serif'; g.textAlign = 'center'; g.fillText('Utkarsh Tiwari', 320, 224);
  const pulse = 0.8 + 0.2 * Math.sin(t * 2.5);
  g.fillStyle = `rgba(60,155,53,${pulse})`; g.fillRect(218, 254, 204, 38);
  g.fillStyle = '#fff'; g.font = 'bold 15px Tahoma, sans-serif'; g.fillText('Click to Enter XP »', 320, 279);
  g.fillStyle = '#245edb'; g.fillRect(0, 450, 640, 30);
  g.fillStyle = '#3c9b35'; g.fillRect(0, 450, 74, 30);
  g.fillStyle = '#fff'; g.font = 'italic bold 16px "Trebuchet MS", sans-serif'; g.textAlign = 'left'; g.fillText('start', 18, 471);
}
const crtMat = new THREE.ShaderMaterial({
  uniforms: { uTex: { value: scrTex }, uBlank: { value: 0 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `uniform sampler2D uTex; uniform float uBlank; varying vec2 vUv;
    void main(){ vec2 uv = vec2(vUv.x, 1.0 - vUv.y); vec3 c = texture2D(uTex, uv).rgb * (0.95 + 0.05 * sin(uv.y * 480.0 * 3.14159)); gl_FragColor = vec4(c*(1.0-uBlank), 1.0); #include <colorspace_fragment> }`,
});

let screenMesh = null;
const pickables = [], roomMeshes = [];
gltf.scene.traverse((o) => {
  if (!o.isMesh) return;
  if (/screen/i.test(o.name)) { o.material = crtMat; screenMesh = o; }
  else { o.material = roomMat; roomMeshes.push(o); }
  pickables.push(o);
});
scene.add(gltf.scene);

// Twinkling Fairy-Light Halos!
const bulbMat = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 }, uDpr: { value: DPR }, uParty: { value: 0 } },
  vertexShader: `attribute float seed; uniform float uTime, uDpr; varying float vA, vS;
    void main(){ vS = seed; vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vA = 0.6 + 0.4 * sin(uTime * 2.1 + seed * 9.0);
      gl_PointSize = 36.0 * uDpr * (1.2 / max(0.3, -mv.z)); gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `uniform float uParty, uTime; varying float vA, vS;
    void main(){ float d = length(gl_PointCoord - 0.5); float a = pow(max(0.0, 1.0 - d*2.0), 2.4) * vA * 0.85;
      vec3 c = vec3(1.0, 0.72, 0.34);
      if (uParty > 0.5) c = 0.5 + 0.5 * cos(6.2832 * (vS * 0.37 + uTime * 1.4 + vec3(0.0, 0.33, 0.67)));
      gl_FragColor = vec4(c * a, a); }`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
});
if (meta.bulbs?.length) {
  const bp = [], bs = [];
  meta.bulbs.forEach((p, i) => { const v = B(p); bp.push(v.x, v.y, v.z); bs.push(i * 1.73); });
  const bg = new THREE.BufferGeometry();
  bg.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3));
  bg.setAttribute('seed', new THREE.Float32BufferAttribute(bs, 1));
  const pts = new THREE.Points(bg, bulbMat); pts.renderOrder = 7; scene.add(pts);
}

// Dusk Sunbeam Dust Motes
const dustMat = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 }, uDpr: { value: DPR } },
  vertexShader: `attribute float seed; uniform float uTime, uDpr; varying float vA;
    void main(){ vec3 p = position; p.x += sin(uTime*0.18+seed)*0.04; p.y += cos(uTime*0.14+seed)*0.03;
      vec4 mv = modelViewMatrix * vec4(p,1.0); vA = 0.25 + 0.75*(0.5+0.5*sin(uTime*0.9+seed*7.0));
      gl_PointSize = (1.6 + fract(seed*3.1)*2.2) * uDpr * (1.2/max(0.3,-mv.z)); gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord-0.5); float a = smoothstep(0.5,0.0,d)*vA*0.36; gl_FragColor = vec4(vec3(1.0,0.82,0.56)*a, a); }`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
});
{
  const dp = [], ds = [];
  for (let i = 0; i < 340; i++) {
    const v = B([-1.1 + Math.random() * 2.1, -0.4 + Math.random() * 1.0, 0.75 + Math.random() * 1.25]);
    dp.push(v.x, v.y, v.z); ds.push(Math.random() * 100);
  }
  const dg = new THREE.BufferGeometry();
  dg.setAttribute('position', new THREE.Float32BufferAttribute(dp, 3));
  dg.setAttribute('seed', new THREE.Float32BufferAttribute(ds, 1));
  scene.add(new THREE.Points(dg, dustMat));
}

// Push-in / push-out pre-rendered video behind live layers
const PATH = { frames: 48, fps: 24, t0: Math.tan(meta.camA.fov * Math.PI / 360), t1: Math.tan(meta.camB.fov * Math.PI / 360) };
const filmMat = new THREE.ShaderMaterial({
  uniforms: { tV: { value: null }, uScale: { value: new THREE.Vector2(1, 1) } },
  vertexShader: `uniform vec2 uScale; varying vec2 vUv; void main(){ vUv = 0.5 + position.xy * uScale * 0.5; gl_Position = vec4(position.xy, 0.9999, 1.0); }`,
  fragmentShader: `uniform sampler2D tV; varying vec2 vUv; void main(){ vec3 c = texture2D(tV, clamp(vUv,0.0,1.0)).rgb; c = mix(c/12.92, pow((c+0.055)/1.055, vec3(2.4)), step(0.04045, c)); gl_FragColor = vec4(c,1.0); }`,
  depthTest: false, depthWrite: false,
});
const film = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), filmMat);
film.frustumCulled = false; film.renderOrder = -10; film.visible = false; scene.add(film);
const depthOnly = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
const films = {};
function loadFilm() {
  if (films.in || params.has('nofilm')) return;
  for (const dir of ['in', 'out']) {
    const v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'auto';
    v.src = `./room/push-${dir}.mp4`; v.load();
    const tex = new THREE.VideoTexture(v); tex.colorSpace = THREE.NoColorSpace; tex.minFilter = tex.magFilter = THREE.LinearFilter;
    films[dir] = { v, tex, mt: 0, seen: false, failed: false };
    v.addEventListener('error', () => { films[dir].failed = true; });
  }
}
function startFilm(dir, rate) {
  const f = films[dir]; if (!f || f.v.readyState < 3 || f.failed) return null;
  f.mt = 0; f.seen = false; try { f.v.currentTime = 0; f.v.playbackRate = rate; } catch (_) { return null; }
  if (f.v.requestVideoFrameCallback) {
    const cb = (_, md) => { f.mt = md.mediaTime; f.seen = true; if (zoom?.film === f) f.v.requestVideoFrameCallback(cb); };
    f.v.requestVideoFrameCallback(cb);
  }
  f.v.play().catch(() => { f.failed = true; });
  return f;
}
const filmFrame = (f) => { if (!f.v.requestVideoFrameCallback) { f.mt = f.v.currentTime; f.seen = f.v.currentTime > 0; } return Math.max(0, Math.min(PATH.frames - 1, Math.round(f.mt * PATH.fps))); };
function showFilm(f) {
  const on = !!f; if (film.visible === on) return;
  film.visible = on; if (on) filmMat.uniforms.tV.value = f.tex;
  roomMeshes.forEach((m) => { m.material = on ? depthOnly : roomMat; });
}

// Camera
const screenCenter = B(meta.screen.center);
const camPos0 = B(meta.camA.pos), camUp = B(meta.camA.up), fwdA = B(meta.camA.fwd).normalize();
const lookTarget = camPos0.clone().addScaledVector(fwdA, camPos0.distanceTo(screenCenter));
const roomFov = () => { const a = innerWidth / innerHeight; return a >= 1 ? THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(MAX_FOV) / 2) / a)) : MAX_FOV; };
const fitFov = () => { camera.aspect = innerWidth / innerHeight; camera.fov = roomFov(); camera.updateProjectionMatrix(); };
camera.up.copy(camUp); fitFov(); camera.position.copy(camPos0); camera.lookAt(lookTarget);

const composer = new EffectComposer(renderer);
composer.setPixelRatio(DPR); composer.setSize(innerWidth, innerHeight);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), 0.16, 0.55, 0.88));
composer.addPass(new OutputPass());

// Dynamic Sticky Notes (supports /hi/<company>!)
const noteTex = [];
function drawNote(i, text) {
  const n = noteTex[i]; if (!n) return;
  const c = n.canvas, x = c.getContext('2d'); x.clearRect(0, 0, 256, 256);
  let sz = 64, lines = []; const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  for (; sz >= 28; sz -= 4) {
    x.font = `600 ${sz}px Caveat, "Segoe Print", cursive`;
    lines = []; let cur = '';
    for (const w of words) { const t = cur ? cur + ' ' + w : w; if (x.measureText(t).width > 212 && cur) { lines.push(cur); cur = w; } else cur = t; }
    if (cur) lines.push(cur);
    if (lines.length * sz * 0.94 <= 210) break;
  }
  x.fillStyle = 'rgba(32,24,18,0.92)'; x.textAlign = 'center'; x.textBaseline = 'middle';
  const lh = sz * 0.94, y0 = 128 - (lines.length - 1) * lh / 2;
  lines.forEach((l, k) => x.fillText(l, 128, y0 + k * lh));
  n.tex.needsUpdate = true;
}
for (const n of meta.notes || []) {
  const c = n.corners.map(B);
  const nrm = new THREE.Vector3().subVectors(c[1], c[0]).cross(new THREE.Vector3().subVectors(c[3], c[0])).normalize();
  if (nrm.dot(camPos0.clone().sub(c[0])) < 0) nrm.negate();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(c.flatMap((v) => { const p = v.clone().addScaledVector(nrm, 0.002); return [p.x, p.y, p.z]; }), 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 1, 0, 0, 0], 2)); geo.setIndex([0, 3, 2, 0, 2, 1]);
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 256;
  const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  mesh.renderOrder = 3; scene.add(mesh);
  noteTex.push({ canvas, tex, text: n.text });
}
if (SLUG) {
  const nice = SLUG.replace(/-/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase());
  if (noteTex[0]) noteTex[0].text = `Hi ${nice}!`;
  document.getElementById('hint').textContent = `Hi ${nice} — click the CRT monitor to enter Utkarsh XP`;
}
document.fonts.ready.then(() => noteTex.forEach((n, i) => drawNote(i, n.text)));

// Interactive Props & Lightbox
const toastEl = document.getElementById('toast'), tipEl = document.getElementById('tip'), eggsEl = document.getElementById('eggs');
let toastT = 0;
const toast = (m) => { toastEl.textContent = m; toastEl.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('on'), 2600); };
let eggs = new Set(); try { eggs = new Set(JSON.parse(localStorage.getItem('ux.eggs') || '[]')); } catch (_) {}
const radio = createLofi({ onChange: ({ playing, track }) => { if (playing) toast(`♫ ${track.title} (boombox)`); } });

let lampTarget = 1, lampCur = 1, offReq = null;
const loadOff = () => offReq || (offReq = loadTex('./room/projA_off.jpg').then((t) => { roomMat.uniforms.tAoff.value = t; roomMat.uniforms.uHasOff.value = 1; }).catch(() => { offReq = null; }));
function toggleLamp() { Sound.play('switch'); loadOff().then(() => { lampTarget = lampTarget > 0.5 ? 0 : 1; toast(lampTarget > 0.5 ? 'Desk lamp ON' : 'Lamp OFF — twilight mood'); }); }

const ARTS = [
  { hot: 'art_mountains', src: 'art-mountains', t: 'Solan Dusk — JUIT Hills', d: 'Evening silhouette above Waknaghat, Himachal Pradesh.' },
  { hot: 'art_camera', src: 'art-camera', t: 'Frame the Light — @pixel_boon', d: 'Event photography, cinematography & color grading.' },
  { hot: 'art_startsmall', src: 'art-startsmall', t: 'Start Small · Stay Curious', d: 'Build, ship, repeat.' },
  { hot: 'art_sky', src: 'art-sky', t: 'Go Look At The Sky', d: 'Take a breath away from the screen.' },
];
const lb = document.getElementById('lb'), lbImg = document.getElementById('lb-img'), lbT = document.getElementById('lb-t'), lbD = document.getElementById('lb-d');
let lbI = 0;
const showArt = (i) => { lbI = (i + ARTS.length) % ARTS.length; const p = ARTS[lbI]; lbImg.src = `./room/art/${p.src}.jpg`; lbT.textContent = p.t; lbD.textContent = p.d; lb.classList.add('on'); };
document.getElementById('lb-x').onclick = () => lb.classList.remove('on');
document.getElementById('lb-prev').onclick = () => showArt(lbI - 1);
document.getElementById('lb-next').onclick = () => showArt(lbI + 1);

const PROPS = {
  computer: { tip: 'Click to enter Utkarsh XP', run: () => enter(false) },
  pc: { tip: 'Beige PC tower — humming quietly', run: () => toast('Pentium nostalgia + modern Three.js!') },
  lamp: { tip: 'Toggle desk lamp', run: toggleLamp },
  boombox: { tip: 'Play / Pause lo-fi boombox', run: () => radio.toggle() },
  teddy: { tip: 'Debugging buddy', run: () => toast('Rubber-duck debugger reporting for duty!') },
  mug: { tip: 'Hot chai / coffee', run: () => toast('Fuel for late-night builds.') },
  camera: { tip: 'My Pictures (@pixel_boon)', run: () => enter(false, { id: 'media' }) },
  books: { tip: 'Resume & projects', run: () => enter(false, { id: 'resume' }) },
  fairy: { tip: 'Party fairy lights!', run: () => { bulbMat.uniforms.uParty.value = 1; toast('Fairy lights rainbow mode!'); setTimeout(() => { bulbMat.uniforms.uParty.value = 0; }, 7000); } },
  notebook: { tip: 'Open Notepad', run: () => enter(false, { id: 'notepad' }) },
  plants: { tip: 'Potted pothos', run: () => toast('Fresh air for the dusk bedroom.') },
  note0: { tip: 'Open About Me', run: () => enter(false, { id: 'about' }) },
  note1: { tip: 'Enter Utkarsh XP', run: () => enter(false) },
  note2: { tip: 'View Projects', run: () => enter(false, { id: 'projects' }) },
};
ARTS.forEach((a, i) => { PROPS[a.hot] = { tip: `Inspect: ${a.t}`, run: () => showArt(i) }; });

const boxes = Object.entries(meta.hot || {}).map(([k, [lo, hi]]) => {
  const b = new THREE.Box3().expandByPoint(B(lo)).expandByPoint(B(hi));
  const sz = b.getSize(new THREE.Vector3());
  return { k, box: b, vol: sz.x * sz.y * sz.z };
}).sort((a, b) => a.vol - b.vol);

const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
function pick(cx, cy) {
  ptr.set((cx / innerWidth) * 2 - 1, -(cy / innerHeight) * 2 + 1);
  ray.setFromCamera(ptr, camera);
  const hits = ray.intersectObjects(pickables, false);
  if (!hits.length) return null;
  if (hits[0].object === screenMesh) return 'computer';
  const p = hits[0].point;
  return boxes.find((b) => b.box.containsPoint(p))?.k || null;
}
const markEgg = (k) => { if (k === 'computer' || !PROPS[k]) return; eggs.add(k); try { localStorage.setItem('ux.eggs', JSON.stringify([...eggs])); } catch (_) {} eggsEl.textContent = `Secrets found: ${eggs.size} / ${Object.keys(PROPS).length - 1}`; eggsEl.classList.add('on'); };

renderer.domElement.addEventListener('pointermove', (e) => {
  if (zoomed || zoom) { tipEl.classList.remove('on'); return; }
  const k = pick(e.clientX, e.clientY);
  if (k && PROPS[k]) { renderer.domElement.style.cursor = 'pointer'; tipEl.textContent = PROPS[k].tip; tipEl.style.left = (e.clientX + 14) + 'px'; tipEl.style.top = (e.clientY + 14) + 'px'; tipEl.classList.add('on'); }
  else { renderer.domElement.style.cursor = ''; tipEl.classList.remove('on'); }
});
renderer.domElement.addEventListener('click', (e) => {
  if (zoomed || zoom) return;
  const k = pick(e.clientX, e.clientY);
  if (k && PROPS[k]) { markEgg(k); PROPS[k].run(); }
});

// Fast-lane Recruiter Modal
const lane = document.getElementById('lane'), laneBody = document.getElementById('lane-body');
async function openLane() {
  lane.classList.add('on');
  const d = await siteP, st = d.settings || {}, prj = (d.projects || []).slice(0, 3);
  laneBody.innerHTML = `
    <div class="top"><img class="pic" src="./assets/images/profile.jpg" alt="Utkarsh" onerror="this.style.display='none'"><div><h1>${st.displayName || 'Utkarsh Tiwari'}</h1><div class="role">${st.role || ''}</div></div></div>
    <p class="about">${st.about || ''}</p>
    <div class="row"><button class="go primary" id="fl-res" type="button">View Resume</button><button class="go" id="fl-desk" type="button">Enter Utkarsh XP</button><a class="go" href="https://github.com/treptrition" target="_blank" rel="noopener">GitHub ↗</a><a class="go" href="https://linkedin.com/in/utkarsht2026" target="_blank" rel="noopener">LinkedIn ↗</a></div>
    <h2>Top Projects</h2>
    <div class="cards">${prj.map((p) => `<button class="card" type="button" data-p="${p.id}"><strong>${p.title}</strong><span style="font-size:11px;color:#374151">${p.description}</span></button>`).join('')}</div>
  `;
  laneBody.querySelector('#fl-res').onclick = () => { lane.classList.remove('on'); enter(true, { id: 'resume' }); };
  laneBody.querySelector('#fl-desk').onclick = () => { lane.classList.remove('on'); enter(true); };
  laneBody.querySelectorAll('[data-p]').forEach((b) => { b.onclick = () => { lane.classList.remove('on'); enter(true, { id: 'browser', args: { projectId: b.dataset.p } }); }; });
}
document.getElementById('fast').onclick = () => openLane();
document.getElementById('lane-x').onclick = () => lane.classList.remove('on');
lane.onclick = (e) => { if (e.target === lane) lane.classList.remove('on'); };

// CRT Iframe Handoff
const crtEl = document.getElementById('crt');
let zoom = null, zoomed = false, iframe = null;
const parkPose = () => {
  const bpos = B(meta.camB.pos), h = meta.screen.h, w = meta.screen.w;
  const dist = Math.max(h / (2 * Math.tan(roomFov() * Math.PI / 360)), w / (2 * Math.tan(roomFov() * Math.PI / 360) * camera.aspect)) * 1.03;
  return { pos: screenCenter.clone().add(new THREE.Vector3(0, 0, dist)), look: screenCenter.clone(), fov: roomFov(), bpos };
};
function placeCrt() {
  const p = parkPose();
  const c = new THREE.PerspectiveCamera(p.fov, innerWidth / innerHeight, 0.02, 50);
  c.position.copy(p.pos); c.lookAt(p.look); c.updateMatrixWorld(); c.updateProjectionMatrix();
  const hw = meta.screen.w / 2, hh = meta.screen.h / 2;
  const pts = [[-hw, hh], [hw, hh], [hw, -hh], [-hw, -hh]].map(([x, y]) => new THREE.Vector3(x, y, 0).add(screenCenter).project(c));
  const xs = pts.map((v) => (v.x * 0.5 + 0.5) * innerWidth), ys = pts.map((v) => (-v.y * 0.5 + 0.5) * innerHeight);
  crtEl.style.left = Math.round(Math.min(...xs)) + 'px'; crtEl.style.top = Math.round(Math.min(...ys)) + 'px';
  crtEl.style.width = Math.round(Math.max(...xs) - Math.min(...xs)) + 'px'; crtEl.style.height = Math.round(Math.max(...ys) - Math.min(...ys)) + 'px';
}
function enter(fast, target) {
  if (zoom || zoomed) return;
  loadFilm(); placeCrt();
  if (!iframe) {
    iframe = document.createElement('iframe'); iframe.title = 'Utkarsh XP'; iframe.allow = 'autoplay; encrypted-media; clipboard-write';
    const u = new URL('./desktop.html', location.href); u.searchParams.set('room', '1');
    if (target?.id) u.searchParams.set('open', target.id);
    iframe.src = u.href; crtEl.innerHTML = ''; crtEl.append(iframe);
  } else if (target?.id) { try { iframe.contentWindow.postMessage({ ux: 'open', id: target.id, args: target.args }, location.origin); } catch (_) {} }
  const p = parkPose(); const f = startFilm('in', fast ? 2.4 : 1);
  zoom = { t0: performance.now(), dur: fast ? 700 : 1850, from: camera.position.clone(), fromLook: lookTarget.clone(), to: p.pos, toLook: p.look, dir: 'in', film: f };
}
function leave() {
  if (!zoomed) return; zoomed = false; document.body.classList.remove('zoomed');
  crtEl.classList.remove('on'); crtMat.uniforms.uBlank.value = 0; roomMat.uniforms.uLip.value = 0;
  const f = startFilm('out', 1.4);
  zoom = { t0: performance.now(), dur: 900, from: camera.position.clone(), fromLook: screenCenter.clone(), to: camPos0.clone(), toLook: lookTarget.clone(), dir: 'out', film: f };
}
document.getElementById('skip').onclick = () => enter(true);
document.getElementById('back').onclick = leave;
addEventListener('message', (e) => {
  if (e.origin !== location.origin || !e.data) return;
  if (e.data.ux === 'leave') leave();
  if (e.data.ux === 'app') radio.stop();
});

loadTex('./room/projB.jpg').then((t) => { roomMat.uniforms.tB.value = t; roomMat.uniforms.uHasB.value = 1; }).catch(() => {});
setTimeout(loadOff, 2200); setTimeout(loadFilm, 1000);
setTimeout(() => { if (!zoom && !zoomed) document.getElementById('hint').classList.add('on'); }, 1600);

const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const t0 = performance.now(); let first = true, last = t0;
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - last) / 1000); last = now; const t = (now - t0) / 1000;
  drawScr(t); scrTex.needsUpdate = true;
  bulbMat.uniforms.uTime.value = t; dustMat.uniforms.uTime.value = t;
  lampCur += (lampTarget - lampCur) * Math.min(1, dt * 8); roomMat.uniforms.uLamp.value = lampCur;
  if (zoom) {
    let k = Math.min(1, (now - zoom.t0) / zoom.dur), e = ease(k);
    if (zoom.film) {
      const f = zoom.film, fi = filmFrame(f);
      if (f.failed || (!f.seen && now - zoom.t0 > 900)) { zoom.film = null; zoom.t0 = now; }
      else {
        const p = ease((zoom.dir === 'in' ? fi : PATH.frames - 1 - fi) / (PATH.frames - 1));
        e = zoom.dir === 'in' ? p : 1 - p;
        k = f.seen && (f.v.ended || fi >= PATH.frames - 1) ? 1 : 0;
        if (f.seen) { showFilm(f); const tf = PATH.t0 + (PATH.t1 - PATH.t0) * p; const th = Math.tan(camera.fov * Math.PI / 360); filmMat.uniforms.uScale.value.set(th * camera.aspect / tf, th / tf); }
      }
    }
    camera.position.lerpVectors(zoom.from, zoom.to, e);
    camera.lookAt(zoom.fromLook.clone().lerp(zoom.toLook, e));
    roomMat.uniforms.uMixB.value = zoom.dir === 'in' ? e : 1 - e;
    if (k >= 1) {
      const dir = zoom.dir; if (zoom.film) { try { zoom.film.v.pause(); } catch (_) {} showFilm(null); }
      zoom = null;
      if (dir === 'in') { zoomed = true; document.body.classList.add('zoomed'); placeCrt(); crtEl.classList.add('on'); crtMat.uniforms.uBlank.value = 1; roomMat.uniforms.uLip.value = 1; }
    }
  }
  composer.render();
  if (first) { first = false; document.getElementById('poster').classList.add('gone'); document.getElementById('loadbar').classList.add('gone'); }
}
addEventListener('resize', () => { fitFov(); renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); if (zoomed) placeCrt(); });
requestAnimationFrame(loop);
