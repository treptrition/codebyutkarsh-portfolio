// Interactive 3D Desk Room — Blender Cycles dual-viewpoint reprojection + 48-frame push-in film
// + glowing dust/LED atmosphere + dynamic sticky notes + clickable props + live monitor OS iframe.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createLofi } from './lib/lofi.js';
import * as Sound from './lib/sound.js';

const params = new URLSearchParams(location.search);
const SHOT = params.has('shot');
const pickDpr = () => (SHOT ? Math.min(devicePixelRatio, 2) : Math.min(devicePixelRatio, 2, Math.max(0.75, 1440 / innerHeight)));
let DPR = pickDpr();
const MAX_FOV = 69;
const B = (a) => new THREE.Vector3(a[0], a[2], -a[1]); // Blender Z-up -> Three Y-up
const SLUG = ((location.pathname.match(/^\/hi\/([a-z0-9-]{1,40})\/?$/i) || [])[1] || params.get('for') || '').toLowerCase();
const siteP = fetch('./data/site.json').then((r) => r.json()).catch(() => ({ settings: {}, projects: [] }));

if (SHOT) {
  const showErr = (txt) => {
    let p = document.getElementById('shot-err');
    if (!p) { p = document.createElement('pre'); p.id = 'shot-err'; p.style.cssText = 'position:fixed;inset:0;z-index:99;background:#000d;color:#f87171;padding:20px;font:12px monospace;white-space:pre-wrap;overflow:auto'; document.body.append(p); }
    p.textContent += txt + '\n';
  };
  window.onerror = (m, s, l) => showErr(`ERROR: ${m} @ ${s}:${l}`);
  addEventListener('unhandledrejection', (e) => showErr(`REJECTION: ${e.reason && (e.reason.stack || e.reason.message) || e.reason}`));
}

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: SHOT });
renderer.setPixelRatio(DPR);
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping; // Already graded in Blender AgX!
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0c0812);
const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.02, 60);

const bar = document.querySelector('#loadbar i');
const prog = { meta: 0, glb: 0, a: 0 };
const showP = () => { bar.style.width = Math.round(4 + 96 * (prog.meta * 0.1 + prog.glb * 0.4 + prog.a * 0.5)) + '%'; };
const texLoader = new THREE.TextureLoader();
const loadTex = (url) => texLoader.loadAsync(url).then((t) => {
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.generateMipmaps = true; return t;
});
const draco = new DRACOLoader().setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.187.0/examples/jsm/libs/draco/');
const gltfLoader = new GLTFLoader().setDRACOLoader(draco);

const [meta, gltf, texA] = await Promise.all([
  fetch('./room/room.json').then((r) => r.json()).then((m) => { prog.meta = 1; showP(); return m; }),
  gltfLoader.loadAsync('./room/room.glb', (e) => { if (e.total) { prog.glb = e.loaded / e.total; showP(); } }).then((g) => { prog.glb = 1; showP(); return g; }),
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
    uLip: { value: 0 }, uScrC: { value: new THREE.Vector3() }, uScrH: { value: new THREE.Vector2(1, 1) },
    uB0: { value: 0.004 }, uBs: { value: 1.1 },
  },
  vertexShader: `
    uniform mat4 uVPa, uVPb; varying vec4 vPa, vPb; varying vec3 vW;
    void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vPa = uVPa * w; vPb = uVPb * w; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `
    uniform sampler2D tA, tAoff, tB, tDa, tDb; uniform float uMixB, uHasB, uLamp, uHasOff, uLip, uB0, uBs;
    uniform vec3 uCa, uCb, uScrC; uniform vec2 uScrH; varying vec4 vPa, vPb; varying vec3 vW;
    float lin(float d){ return (2.0 * ${PN.toFixed(2)} * ${PF.toFixed(1)}) / (${(PF + PN).toFixed(2)} - (d * 2.0 - 1.0) * ${(PF - PN).toFixed(2)}); }
    float slack(vec3 n, vec3 c, float dist, float per){ float k = max(abs(dot(n, normalize(c - vW))), 0.05); return clamp(uB0 + dist * per * uBs * sqrt(1.0 - k * k) / k, uB0, 0.02); }
    float seen(sampler2D dm, vec2 uv, float fd, float b){
      vec2 c = clamp(uv, 0.003, 0.997); const float T = 1.0 / 2048.0;
      float far = max(max(texture2D(dm, c).r, texture2D(dm, c + vec2(T, 0.0)).r), max(texture2D(dm, c - vec2(T, 0.0)).r, max(texture2D(dm, c + vec2(0.0, T)).r, texture2D(dm, c - vec2(0.0, T)).r)));
      float near = min(min(texture2D(dm, c + vec2(2.0 * T, 0.0)).r, texture2D(dm, c - vec2(2.0 * T, 0.0)).r), min(texture2D(dm, c + vec2(0.0, 2.0 * T)).r, texture2D(dm, c - vec2(0.0, 2.0 * T)).r));
      return step(fd, lin(far) + b) * step(fd, lin(near) + 0.012 + b * 2.0);
    }
    float inside(vec2 uv, float w){ vec2 e = smoothstep(vec2(0.0), vec2(0.02), uv) * smoothstep(vec2(0.0), vec2(0.02), 1.0 - uv); return e.x * e.y * step(0.0, w); }
    void main(){
      vec2 ua = vPa.xy / vPa.w * 0.5 + 0.5, ub = vPb.xy / vPb.w * 0.5 + 0.5;
      vec3 n = normalize(cross(dFdx(vW), dFdy(vW)));
      float ina = inside(ua, vPa.w), inb = inside(ub, vPb.w) * uHasB;
      float ia = ina * seen(tDa, ua, vPa.w, slack(n, uCa, vPa.w, ${(2 * Math.tan(meta.camA.fov * Math.PI / 360) / 2048).toFixed(6)}));
      float ib = inb * seen(tDb, ub, vPb.w, slack(n, uCb, vPb.w, ${(2 * Math.tan(meta.camB.fov * Math.PI / 360) / 2048).toFixed(6)}));
      vec2 ca2 = clamp(ua, 0.001, 0.999);
      vec3 ca = texture2D(tA, ca2).rgb;
      if (uHasOff > 0.5 && uLamp < 0.999) ca = mix(texture2D(tAoff, ca2).rgb, ca, uLamp);
      vec3 cb = texture2D(tB, clamp(ub, 0.001, 0.999)).rgb;
      float wb = ib * max(uMixB, 1.0 - ia);
      vec3 col = (ia + ib < 0.02) ? ca : mix(ca, cb, wb);
      col = mix(col, ca, ina * (1.0 - smoothstep(0.04, 0.09, distance(cameraPosition, uCa))));
      col = mix(col, cb, inb * uMixB * (1.0 - smoothstep(0.003, 0.02, distance(cameraPosition, uCb))));
      if (uLip > 0.001) {
        vec2 dd = abs(vW.xy - uScrC.xy) - uScrH; float o = max(dd.x, dd.y);
        float k = (1.0 - smoothstep(0.007, 0.022, o)) * (1.0 - smoothstep(0.03, 0.07, abs(vW.z - uScrC.z)));
        col *= 1.0 - uLip * 0.80 * k;
      }
      gl_FragColor = vec4(col, 1.0);
    }`,
  side: THREE.DoubleSide,
});

// Live canvas texture for the main widescreen monitor before zoom completes
const scr = document.createElement('canvas'); scr.width = 1024; scr.height = 576;
const g = scr.getContext('2d');
const scrTex = new THREE.CanvasTexture(scr); scrTex.colorSpace = THREE.SRGBColorSpace;
const topoImg = new Image(); topoImg.src = './room/desktop.jpg';
function drawScreen(t) {
  g.fillStyle = '#2364dc'; g.fillRect(0, 0, scr.width, scr.height);
  if (topoImg.complete && topoImg.naturalWidth) g.drawImage(topoImg, 0, 0, scr.width, scr.height);
  const pulse = 0.80 + 0.20 * Math.sin(t * 2.2);
  // Subtle XP Luna welcome card on the monitor before clicking to boot
  g.fillStyle = 'rgba(0, 0, 0, 0.25)';
  g.fillRect(268, 178, 496, 206);
  g.fillStyle = '#ece9d8';
  g.fillRect(260, 170, 496, 206);
  g.strokeStyle = '#0054e3'; g.lineWidth = 4;
  g.strokeRect(260, 170, 496, 206);
  const grad = g.createLinearGradient(0, 170, 0, 204);
  grad.addColorStop(0, '#3d95ff'); grad.addColorStop(1, '#0054e3');
  g.fillStyle = grad; g.fillRect(260, 170, 496, 34);
  g.fillStyle = '#ffffff'; g.font = 'bold 17px Tahoma, sans-serif'; g.textAlign = 'left';
  g.fillText('Utkarsh XP — codebyutkarsh.in', 274, 193);
  g.fillStyle = '#e04731'; g.fillRect(724, 176, 24, 22);
  g.fillStyle = '#ffffff'; g.font = 'bold 14px Tahoma, sans-serif'; g.textAlign = 'center';
  g.fillText('✕', 736, 192);
  g.fillStyle = '#003399'; g.font = 'bold 34px "Trebuchet MS", sans-serif';
  g.fillText('Utkarsh XP', 508, 256);
  g.fillStyle = `rgba(38, 128, 34, ${pulse})`;
  g.fillRect(368, 290, 280, 46);
  g.strokeStyle = '#1d5e18'; g.lineWidth = 2; g.strokeRect(368, 290, 280, 46);
  g.fillStyle = '#ffffff'; g.font = 'bold 19px Tahoma, sans-serif';
  g.fillText('Click to Boot Desktop »', 508, 320);
  // Mini Luna Blue taskbar strip along bottom
  g.fillStyle = '#245edb'; g.fillRect(0, 540, 1024, 36);
  g.fillStyle = '#3c9b35'; g.fillRect(0, 540, 96, 36);
  g.fillStyle = '#ffffff'; g.font = 'italic bold 20px "Trebuchet MS", sans-serif'; g.textAlign = 'left';
  g.fillText('start', 24, 565);
}

const crtMat = new THREE.ShaderMaterial({
  uniforms: { uTex: { value: scrTex }, uBlank: { value: 0 }, uFlipY: { value: 1 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `
    uniform sampler2D uTex; uniform float uBlank, uFlipY; varying vec2 vUv;
    void main(){
      vec2 uv = vUv; if (uFlipY > 0.5) uv.y = 1.0 - uv.y;
      vec3 col = texture2D(uTex, uv).rgb;
      col *= 0.94 + 0.06 * sin(uv.y * 576.0 * 3.14159);
      gl_FragColor = vec4(col * (1.0 - uBlank), 1.0);
      #include <colorspace_fragment>
    }`,
});

let screenMesh = null;
const pickables = [], roomMeshes = [];
gltf.scene.traverse((o) => {
  if (!o.isMesh) return;
  if (/screen/i.test(o.name) || /screen/i.test(o.parent?.name || '')) { o.material = crtMat; screenMesh = o; }
  else { o.material = roomMat; roomMeshes.push(o); }
  pickables.push(o);
});
scene.add(gltf.scene);
scene.updateMatrixWorld(true);

function depthFrom(cam) {
  const rt = new THREE.WebGLRenderTarget(2048, 2048, { depthTexture: new THREE.DepthTexture(2048, 2048, THREE.UnsignedIntType) });
  rt.depthTexture.minFilter = rt.depthTexture.magFilter = THREE.NearestFilter;
  scene.overrideMaterial = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.setRenderTarget(null);
  scene.overrideMaterial = null;
  return rt.depthTexture;
}
roomMat.uniforms.tDa.value = depthFrom(projA.cam);
roomMat.uniforms.tDb.value = depthFrom(projB.cam);
const screenCenter = B(meta.screen.center), screenH = meta.screen.h;
roomMat.uniforms.uScrC.value.copy(screenCenter);
roomMat.uniforms.uScrH.value.set(meta.screen.w / 2, meta.screen.h / 2);

// Ambient floating dust motes catching purple & amber glow
const dustMat = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 }, uDpr: { value: DPR }, uParty: { value: 0 } },
  vertexShader: `
    attribute float seed; uniform float uTime, uDpr; varying float vA; varying float vS;
    void main(){
      vec3 p = position; vS = seed;
      p.x += sin(uTime * 0.18 + seed) * 0.05; p.y += cos(uTime * 0.13 + seed * 1.4) * 0.04;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      vA = 0.25 + 0.75 * (0.5 + 0.5 * sin(uTime * 0.9 + seed * 7.0));
      gl_PointSize = (1.6 + fract(seed * 3.1) * 2.4) * uDpr * (1.2 / max(0.3, -mv.z));
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: `
    uniform float uParty, uTime; varying float vA; varying float vS;
    void main(){
      float d = length(gl_PointCoord - 0.5);
      float a = smoothstep(0.5, 0.0, d) * vA * 0.42;
      vec3 c = mix(vec3(0.82, 0.48, 1.0), vec3(1.0, 0.72, 0.34), fract(vS * 2.3));
      if (uParty > 0.5) c = 0.5 + 0.5 * cos(6.2832 * (vS * 0.37 + uTime * 0.9 + vec3(0.0, 0.33, 0.67)));
      gl_FragColor = vec4(c * a, a);
    }`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
});
{
  const pos = [], seed = [];
  for (let i = 0; i < 220; i++) {
    const v = B([-1.0 + Math.random() * 2.8, -0.3 + Math.random() * 1.05, 0.65 + Math.random() * 1.35]);
    pos.push(v.x, v.y, v.z); seed.push(Math.random() * 100);
  }
  const dg = new THREE.BufferGeometry();
  dg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  dg.setAttribute('seed', new THREE.Float32BufferAttribute(seed, 1));
  const pts = new THREE.Points(dg, dustMat); pts.renderOrder = 6; scene.add(pts);
}

// Pre-rendered 48-frame push-in / push-out film synced behind live layers
const PATH = { frames: 48, fps: 24, t0: Math.tan(meta.camA.fov * Math.PI / 360), t1: Math.tan(meta.camB.fov * Math.PI / 360) };
const filmMat = new THREE.ShaderMaterial({
  uniforms: { tV: { value: null }, uScale: { value: new THREE.Vector2(1, 1) } },
  vertexShader: `uniform vec2 uScale; varying vec2 vUv; void main(){ vUv = 0.5 + position.xy * uScale * 0.5; gl_Position = vec4(position.xy, 0.9999, 1.0); }`,
  fragmentShader: `uniform sampler2D tV; varying vec2 vUv;
    void main(){ vec3 c = texture2D(tV, clamp(vUv, 0.0, 1.0)).rgb; c = mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); gl_FragColor = vec4(c, 1.0); }`,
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
  const f = films[dir];
  if (!f || f.v.readyState < 3 || f.failed) return null;
  f.mt = 0; f.seen = false;
  try { f.v.currentTime = 0; f.v.playbackRate = rate; } catch (_) { return null; }
  if (f.v.requestVideoFrameCallback) {
    const cb = (_, md) => { f.mt = md.mediaTime; f.seen = true; if (zoom && zoom.film === f) f.v.requestVideoFrameCallback(cb); };
    f.v.requestVideoFrameCallback(cb);
  }
  const p = f.v.play(); if (p && p.catch) p.catch(() => { f.failed = true; });
  return f;
}
function filmFrame(f) {
  if (!f.v.requestVideoFrameCallback) { f.mt = f.v.currentTime; f.seen = f.v.currentTime > 0; }
  return Math.max(0, Math.min(PATH.frames - 1, Math.round(f.mt * PATH.fps)));
}
function showFilm(f) {
  const on = !!f;
  if (film.visible === on) return;
  film.visible = on; if (on) filmMat.uniforms.tV.value = f.tex;
  for (const m of roomMeshes) m.material = on ? depthOnly : roomMat;
}

// Camera framing
const camPos0 = B(meta.camA.pos), camUp = B(meta.camA.up), fwdA = B(meta.camA.fwd).normalize();
const lookTarget = camPos0.clone().addScaledVector(fwdA, camPos0.distanceTo(screenCenter));
function roomFov() {
  const aspect = innerWidth / innerHeight;
  return aspect >= 1 ? THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(MAX_FOV) / 2) / aspect)) : MAX_FOV;
}
function fitFov() { camera.aspect = innerWidth / innerHeight; camera.fov = roomFov(); camera.updateProjectionMatrix(); }
camera.up.copy(camUp); fitFov(); camera.position.copy(camPos0); camera.lookAt(lookTarget);

// Post-processing: gentle neon bloom + subtle vignette + film grain
const composer = new EffectComposer(renderer);
composer.setPixelRatio(DPR); composer.setSize(innerWidth, innerHeight);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), 0.18, 0.65, 0.85));
composer.addPass(new OutputPass());
const finish = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uRes: { value: new THREE.Vector2(innerWidth, innerHeight) } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uTime; uniform vec2 uRes; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      vec2 q = vUv - 0.5; c *= 1.0 - 0.65 * dot(q, q);
      c += (h(vUv * uRes + fract(uTime) * 91.0) - 0.5) * 0.018;
      gl_FragColor = vec4(c, 1.0);
    }`,
});
composer.addPass(finish);

// Dynamic handwritten sticky notes beneath shelf
// Pre-declare runtime state before any early note draw
let readyToKick = false;
const noteTex = [];
function drawNote(i, text) {
  const n = noteTex[i]; if (!n) return;
  const c = n.canvas, x = c.getContext('2d'); x.clearRect(0, 0, 256, 256);
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  let size = 68, lines = [];
  for (; size >= 28; size -= 4) {
    x.font = `600 ${size}px Caveat, "Segoe Print", cursive`;
    lines = []; let cur = '';
    for (const w of words) { const t = cur ? cur + ' ' + w : w; if (x.measureText(t).width > 214 && cur) { lines.push(cur); cur = w; } else cur = t; }
    if (cur) lines.push(cur);
    if (lines.length * size * 0.94 <= 212 && lines.every((l) => x.measureText(l).width <= 220)) break;
  }
  x.fillStyle = 'rgba(28, 22, 18, 0.92)'; x.textAlign = 'center'; x.textBaseline = 'middle';
  const lh = size * 0.94, y0 = 128 - (lines.length - 1) * lh / 2;
  lines.forEach((l, k) => x.fillText(l, 128, y0 + k * lh));
  n.tex.needsUpdate = true; if (typeof kick === 'function' && readyToKick) kick();
}
for (const n of meta.notes || []) {
  const c = n.corners.map(B);
  const nrm = new THREE.Vector3().subVectors(c[1], c[0]).cross(new THREE.Vector3().subVectors(c[3], c[0])).normalize();
  if (nrm.dot(camPos0.clone().sub(c[0])) < 0) nrm.negate();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(c.flatMap((v) => { const p = v.clone().addScaledVector(nrm, 0.0018); return [p.x, p.y, p.z]; }), 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 1, 0, 0, 0], 2)); geo.setIndex([0, 3, 2, 0, 2, 1]);
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 256;
  const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  mesh.renderOrder = 3; scene.add(mesh);
  noteTex.push({ canvas, tex, text: n.text });
}
const writeNotes = () => noteTex.forEach((n, i) => drawNote(i, n.text));
if (SLUG) {
  const nice = SLUG.replace(/-/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase());
  if (noteTex[0]) { noteTex[0].text = `Hi ${nice}!`; drawNote(0, noteTex[0].text); }
  document.getElementById('hint').textContent = `Hi ${nice} — click the monitor to boot codebyutkarsh OS`;
}

// Toast & Secrets counter
const toastEl = document.getElementById('toast'), eggsEl = document.getElementById('eggs'), tipEl = document.getElementById('tip');
let toastT = 0;
function toast(msg) { toastEl.textContent = msg; toastEl.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('on'), 2600); }
let eggs = new Set();
try { eggs = new Set(JSON.parse(localStorage.getItem('ut.eggs') || '[]')); } catch (_) {}
let caff = Number(localStorage.getItem('ut.caffeine') || 0);
const radio = createLofi({ onChange: ({ playing, track }) => { if (playing) toast(`♫ ${track.title} (from desk speaker)`); } });

// Lamp toggle (lazy-loads projA_off.jpg)
let lampTarget = 1, lampCur = 1, offReq = null;
function loadOff() { return offReq || (offReq = loadTex('./room/projA_off.jpg').then((t) => { roomMat.uniforms.tAoff.value = t; roomMat.uniforms.uHasOff.value = 1; }).catch(() => { offReq = null; })); }
function toggleLamp() {
  Sound.play('switch');
  loadOff().then(() => {
    if (roomMat.uniforms.uHasOff.value) {
      lampTarget = lampTarget > 0.5 ? 0 : 1;
      toast(lampTarget > 0.5 ? 'Warm lamps ON' : 'Focus Mode: lamps OFF, neon ON');
      kick();
    }
  });
}

// Posters lightbox
const POSTERS = [
  { hot: 'poster_che', src: 'poster-che', t: 'Che Guevara — Screenprint', d: '“A wall reminder to question defaults and build boldly.”' },
  { hot: 'poster_bhagat', src: 'poster-bhagat', t: 'Bhagat Singh — Charcoal Study', d: 'Iconic portrait print above the studio desk.' },
  { hot: 'poster_discipline', src: 'poster-discipline', t: 'Discipline Creates Freedom', d: 'Daily engineering mindset: consistency beats hype.' },
  { hot: 'poster_revolution', src: 'poster-revolution', t: 'Revolution in Thought', d: '“A revolution in thought precedes a revolution in action.” — Che Guevara' },
];
const lb = document.getElementById('lb'), lbImg = document.getElementById('lb-img'), lbT = document.getElementById('lb-t'), lbD = document.getElementById('lb-d');
let artIdx = -1;
function openArt(i) {
  artIdx = (i + POSTERS.length) % POSTERS.length;
  const p = POSTERS[artIdx];
  lbImg.src = `./room/art/${p.src}.jpg`; lbImg.alt = p.t; lbT.textContent = p.t; lbD.textContent = p.d;
  lb.classList.add('on');
}
function closeArt() { lb.classList.remove('on'); }
document.getElementById('lb-prev').addEventListener('click', (e) => { e.stopPropagation(); openArt(artIdx - 1); });
document.getElementById('lb-next').addEventListener('click', (e) => { e.stopPropagation(); openArt(artIdx + 1); });
document.getElementById('lb-x').addEventListener('click', (e) => { e.stopPropagation(); closeArt(); });
lb.addEventListener('click', (e) => { if (e.target === lb) closeArt(); });

// Clickable Desk Props
const ACT = {
  computer: { tip: 'Power on codebyutkarsh OS', run: () => enter(false) },
  laptop: { tip: 'Open Terminal on the laptop', run: () => enter(false, { id: 'terminal' }) },
  keyboard: { tip: 'Code Typing Rush', run: () => enter(false, { id: 'typer' }) },
  mouse: { tip: 'Click click — launch Projects', run: () => enter(false, { id: 'projects' }) },
  phone: { tip: 'Contact me / email', run: () => enter(false, { id: 'contact' }) },
  cup: { tip: 'Sketchpad (Art & Sketching)', run: () => enter(false, { id: 'sketch' }) },
  speaker: { tip: () => (radio.playing ? 'Pause desk speaker' : 'Play Lo-Fi Radio from speaker'), run: () => { if (!radio.toggle()) toast('Speaker paused.'); } },
  redbull: { tip: 'Drink Red Bull (3x = Turbo Mode!)', run: () => {
    caff++; try { localStorage.setItem('ut.caffeine', String(caff)); } catch (_) {}
    Sound.play('fizz');
    if (caff >= 3) { dustMat.uniforms.uParty.value = 1; toast(`Red Bull #${caff}! TURBO MODE unlocked.`); }
    else toast(`*fsssh!* Red Bull #${caff} — ${3 - caff} more for Turbo Mode.`);
  }},
  lamp: { tip: 'Toggle Edison lamp (Focus Mode)', run: toggleLamp },
  moon: { tip: 'Toggle Moon lamp (Focus Mode)', run: toggleLamp },
  controller: { tip: 'Launch Games (Snake, 2048, Mines, Breakout)', run: () => enter(false, { id: 'snake' }) },
  astro: { tip: 'Astronaut', run: () => { Sound.play('ding'); toast('Houston, code compiles with zero errors.'); } },
  bust: { tip: 'Desk bust', run: () => toast('“Talk is cheap. Show me the code.”') },
  books: { tip: 'Bookshelf', run: () => enter(false, { id: 'code' }) },
  deskplant: { tip: 'Desk succulent', run: () => toast('Watered daily. Just like my GitHub commits.') },
  shelfplant_l: { tip: 'Trailing vine', run: () => toast('Good lighting makes everything grow — code included.') },
  shelfplant_r: { tip: 'Shelf plant', run: () => toast('Still thriving at 2 AM.') },
  chair: { tip: 'Take a seat', run: () => enter(false) },
  note0: { tip: 'Welcome note — open OS', run: () => enter(false) },
  note1: { tip: 'FitForge · Kotlin', run: () => enter(false, { id: 'projects' }) },
  note2: { tip: 'SIH 2026 Achievement', run: () => enter(false, { id: 'about' }) },
  note3: { tip: 'Resume & Contact', run: () => enter(false, { id: 'resume' }) },
};
POSTERS.forEach((p, i) => { ACT[p.hot] = { tip: p.t, run: () => openArt(i) }; });

const hotBoxes = [];
for (const [k, b] of Object.entries(meta.hot || {})) {
  if (!ACT[k]) continue;
  const box = new THREE.Box3(new THREE.Vector3(b[0][0], b[0][2], -b[1][1]), new THREE.Vector3(b[1][0], b[1][2], -b[0][1])).expandByScalar(0.015);
  const sz = box.getSize(new THREE.Vector3());
  hotBoxes.push({ k, box, vol: sz.x * sz.y * sz.z });
}
hotBoxes.sort((a, b) => a.vol - b.vol);
const eggKeys = [...new Set(Object.keys(ACT).filter((k) => k !== 'computer'))];
function showEggs() {
  const n = eggKeys.filter((k) => eggs.has(k)).length;
  if (n > 0) { eggsEl.textContent = `Desk secrets found: ${n} / ${eggKeys.length}`; eggsEl.classList.add('on'); }
}
function markEgg(k) {
  if (k === 'computer' || eggs.has(k)) return;
  eggs.add(k); try { localStorage.setItem('ut.eggs', JSON.stringify([...eggs])); } catch (_) {}
  showEggs();
}

const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
function pick(cx, cy) {
  ray.setFromCamera(new THREE.Vector2(cx / innerWidth * 2 - 1, -(cy / innerHeight * 2 - 1)), camera);
  const hit = ray.intersectObjects(pickables, false)[0];
  if (!hit) return null;
  if (hit.object === screenMesh) return 'computer';
  const h = hotBoxes.find((b) => b.box.containsPoint(hit.point));
  return h ? h.k : null;
}

let hover = null, pendingMove = null;
function setHover(k, x, y) {
  if (k !== hover) {
    hover = k; document.body.style.cursor = k ? 'pointer' : 'default';
    const label = k ? (typeof ACT[k].tip === 'function' ? ACT[k].tip() : ACT[k].tip) : '';
    tipEl.textContent = label; tipEl.classList.toggle('on', !!k);
  }
  if (k) { tipEl.style.left = Math.min(innerWidth - 220, x + 16) + 'px'; tipEl.style.top = (y + 18) + 'px'; }
}

// Fast lane modal
const lane = document.getElementById('lane'); let laneBuilt = false;
async function openLane() {
  lane.classList.add('on'); setHover(null);
  if (laneBuilt) return; laneBuilt = true;
  const data = await siteP, st = data.settings || {}, body = document.getElementById('lane-body');
  body.textContent = '';
  body.innerHTML = `
    <div class="top">
      <img class="pic" src="./assets/images/profile.jpg" alt="Utkarsh Tiwari" onerror="this.style.display='none'">
      <div><h1>${st.displayName || 'Utkarsh Tiwari'}</h1><p class="role">${st.role || ''}</p></div>
    </div>
    <p class="about">${st.about || ''}</p>
    <div class="row">
      <button class="go primary" id="fl-res" type="button">View Resume</button>
      <button class="go" id="fl-cnt" type="button">Contact Me</button>
      <a class="go" href="${st.linkedin || 'https://linkedin.com/in/utkarsht2026'}" target="_blank" rel="noopener">LinkedIn ↗</a>
      <a class="go" href="https://github.com/${st.githubUser || 'treptrition'}" target="_blank" rel="noopener">GitHub ↗</a>
    </div>
    <h2>Top Projects</h2>
    <div class="cards" id="fl-cards"></div>
  `;
  body.querySelector('#fl-res').addEventListener('click', () => { closeLane(); enter(true, { id: 'resume' }); });
  body.querySelector('#fl-cnt').addEventListener('click', () => { closeLane(); enter(true, { id: 'contact' }); });
  const cards = body.querySelector('#fl-cards');
  for (const p of (data.projects || []).slice(0, 3)) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'card';
    b.innerHTML = `<span class="cat">${p.badge || p.year}</span><strong>${p.title}</strong><span class="desc">${p.description}</span><span class="open">Open in OS ›</span>`;
    b.addEventListener('click', () => { closeLane(); enter(true, { id: 'projects' }); });
    cards.append(b);
  }
}
function closeLane() { lane.classList.remove('on'); }
document.getElementById('fast').addEventListener('click', (e) => { e.stopPropagation(); if (zoomed) leave(); openLane(); });
document.getElementById('lane-x').addEventListener('click', (e) => { e.stopPropagation(); closeLane(); });
lane.addEventListener('click', (e) => { if (e.target === lane) closeLane(); });

// Push-in transition & live monitor iframe projection
const crt = document.getElementById('crt'), hint = document.getElementById('hint');
const UP = new THREE.Vector3(0, 1, 0), D2R = Math.PI / 180;
let zoom = null, zoomed = false, iframe = null, siteReady = false, queued = null, revealAt = 0;

function parkPose() {
  const pos = B(meta.camB.pos), d = pos.distanceTo(screenCenter), sw = meta.screen.w;
  const small = Math.min(innerWidth, innerHeight) < 620;
  const th = Math.max((screenH / (small ? 0.94 : 0.88)) / 2 / d, (sw / (small ? 0.985 : 0.94)) / 2 / (d * camera.aspect));
  return { pos, look: screenCenter.clone(), fov: 2 * Math.atan(th) / D2R };
}
function setFov(f) { camera.fov = f; camera.updateProjectionMatrix(); }
function placeCrt() {
  const hw = meta.screen.w / 2, hh = meta.screen.h / 2, c = [];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) c.push(new THREE.Vector3(screenCenter.x + sx * hw, screenCenter.y + sy * hh, screenCenter.z).project(camera));
  const xs = c.map((v) => (v.x + 1) / 2 * innerWidth), ys = c.map((v) => (1 - v.y) / 2 * innerHeight);
  const l = Math.round(Math.min(...xs)), t = Math.round(Math.min(...ys));
  const w = Math.round(Math.max(...xs) - l), h = Math.round(Math.max(...ys) - t);
  Object.assign(crt.style, { left: l + 'px', top: t + 'px', width: w + 'px', height: h + 'px' });
  if (iframe && w < 620) {
    const k = w / 1024;
    Object.assign(iframe.style, { width: '1024px', height: Math.round(h / k) + 'px', transform: `scale(${k})`, transformOrigin: '0 0' });
  } else if (iframe) {
    Object.assign(iframe.style, { width: '100%', height: '100%', transform: 'none' });
  }
}
function osUrl(target) {
  const u = new URL('./desktop.html', location.href);
  u.searchParams.set('room', '1');
  if (target) u.searchParams.set('open', target.id);
  return u.pathname + u.search;
}
function tellOs(target) { try { iframe.contentWindow.postMessage({ ut: 'open', id: target.id, args: target.args || null }, location.origin); } catch (_) {} }
function ensureIframe(target) {
  if (iframe) { if (target) { if (siteReady) tellOs(target); else queued = target; } return; }
  iframe = document.createElement('iframe');
  iframe.src = osUrl(target); iframe.title = 'codebyutkarsh OS'; iframe.allow = 'autoplay; encrypted-media; clipboard-write';
  crt.prepend(iframe);
  setTimeout(() => { if (!siteReady) { siteReady = true; reveal(); } }, 6000);
}
function reveal() {
  if (!zoomed || !siteReady || crt.classList.contains('on')) return;
  if (queued) { tellOs(queued); queued = null; }
  crt.classList.add('on'); try { iframe.focus(); } catch (_) {}
  revealAt = performance.now(); kick();
}
addEventListener('message', (e) => {
  if (e.origin !== location.origin || !e.data) return;
  if (e.data.ut === 'ready') { siteReady = true; reveal(); }
  else if (e.data.ut === 'leave') leave();
  else if (e.data.ut === 'music-on') radio.stop();
});

function enter(fast, target) {
  if (zoom) return;
  if (zoomed) { ensureIframe(target); return; }
  closeLane(); closeArt(); setHover(null); hint.classList.remove('on'); radio.duck(0.35); Sound.play('open');
  const p = parkPose();
  const sp = camera.position.clone(), sq = camera.quaternion.clone(), su = camera.up.clone(), sf = camera.fov;
  camera.up.copy(UP); setFov(p.fov); camera.position.copy(p.pos); camera.lookAt(p.look); camera.updateMatrixWorld(); placeCrt();
  camera.up.copy(su); setFov(sf); camera.position.copy(sp); camera.quaternion.copy(sq); camera.updateMatrixWorld();
  ensureIframe(target);
  const f = startFilm('in', fast ? 2.4 : 1);
  zoom = { t0: performance.now(), dur: fast ? 750 : 1900, from: f ? camPos0.clone() : camera.position.clone(), fromLook: lookTarget.clone(), to: p.pos, toLook: p.look, upFrom: camUp.clone(), upTo: UP, fovFrom: roomFov(), fovTo: p.fov, dir: 'in', film: f };
  kick();
}
function leave() {
  if (zoom || !zoomed) return;
  zoomed = false; document.body.classList.remove('zoomed'); crt.classList.remove('on'); crtMat.uniforms.uBlank.value = 0; radio.duck(1);
  const f = startFilm('out', 1.3);
  zoom = { t0: performance.now(), dur: 1450, from: camera.position.clone(), fromLook: screenCenter.clone(), to: camPos0.clone(), toLook: lookTarget.clone(), upFrom: UP, upTo: camUp.clone(), fovFrom: camera.fov, fovTo: roomFov(), dir: 'out', film: f };
  kick();
}

addEventListener('pointermove', (e) => {
  mouse.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight * 2 - 1));
  pendingMove = (zoom || zoomed || e.target !== renderer.domElement) ? null : [e.clientX, e.clientY];
  if (!pendingMove && hover) setHover(null);
  kick();
});
addEventListener('click', (e) => {
  if (zoomed || zoom || e.target !== renderer.domElement) return;
  const k = pick(e.clientX, e.clientY);
  if (k && ACT[k]) { markEgg(k); ACT[k].run(); }
});
document.getElementById('skip').addEventListener('click', (e) => { e.stopPropagation(); enter(true); });
document.getElementById('back').addEventListener('click', (e) => { e.stopPropagation(); leave(); });
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { if (lb.classList.contains('on')) closeArt(); else if (lane.classList.contains('on')) closeLane(); else if (zoomed) leave(); }
});
addEventListener('resize', () => {
  const d = pickDpr(); if (d !== DPR) { DPR = d; renderer.setPixelRatio(d); composer.setPixelRatio(d); dustMat.uniforms.uDpr.value = d; }
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); fitFov();
  if (zoomed) { const p = parkPose(); camera.up.copy(UP); setFov(p.fov); camera.position.copy(p.pos); camera.lookAt(p.look); camera.updateMatrixWorld(); placeCrt(); }
  kick();
});

// Stream close-up, lamp-off variant, and push-in videos
loadTex('./room/projB.jpg').then((t) => { roomMat.uniforms.tB.value = t; roomMat.uniforms.uHasB.value = 1; kick(); }).catch(() => {});
setTimeout(loadOff, 2500);
setTimeout(loadFilm, 1000);
window.__utRoom = { get ready() { return true; }, get zoomed() { return zoomed; }, get dpr() { return DPR; } };

const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const t0 = performance.now();
let last = t0, firstFrame = true, lipCur = 0;
const look = new THREE.Vector3(), par = new THREE.Vector3();
setTimeout(() => { if (!zoom && !zoomed) hint.classList.add('on'); }, 1800);

let running = false;
function kick() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); } }
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const t = (now - t0) / 1000;
  drawScreen(t); scrTex.needsUpdate = true;
  dustMat.uniforms.uTime.value = t; finish.uniforms.uTime.value = t;
  if (pendingMove) { setHover(pick(pendingMove[0], pendingMove[1]), pendingMove[0], pendingMove[1]); pendingMove = null; }
  lampCur += (lampTarget - lampCur) * Math.min(1, dt * 10); if (Math.abs(lampTarget - lampCur) < 0.002) lampCur = lampTarget;
  roomMat.uniforms.uLamp.value = lampCur;
  if (zoom) {
    let k = Math.min(1, (now - zoom.t0) / zoom.dur), e = ease(k);
    if (zoom.film) {
      const f = zoom.film, fi = filmFrame(f);
      if (f.failed || (!f.seen && now - zoom.t0 > 900)) { zoom.film = null; zoom.t0 = now; k = 0; e = 0; try { f.v.pause(); } catch (_) {} }
      else {
        const p = ease((zoom.dir === 'in' ? fi : PATH.frames - 1 - fi) / (PATH.frames - 1));
        e = zoom.dir === 'in' ? p : 1 - p;
        k = f.seen && (f.v.ended || fi >= PATH.frames - 1) ? 1 : 0;
        if (f.seen) {
          showFilm(f);
          const tf = PATH.t0 + (PATH.t1 - PATH.t0) * p;
          const th = THREE.MathUtils.lerp(Math.tan(zoom.fovFrom * D2R / 2), Math.tan(zoom.fovTo * D2R / 2), e);
          filmMat.uniforms.uScale.value.set(th * camera.aspect / tf, th / tf);
        }
      }
    }
    camera.position.lerpVectors(zoom.from, zoom.to, e);
    camera.up.lerpVectors(zoom.upFrom, zoom.upTo, e).normalize();
    setFov(2 * Math.atan(THREE.MathUtils.lerp(Math.tan(zoom.fovFrom * D2R / 2), Math.tan(zoom.fovTo * D2R / 2), e)) / D2R);
    look.lerpVectors(zoom.fromLook, zoom.toLook, e); camera.lookAt(look);
    const m = THREE.MathUtils.smoothstep(e, 0.2, 0.85);
    roomMat.uniforms.uMixB.value = zoom.dir === 'in' ? m : 1 - m;
    if (k >= 1) {
      const dir = zoom.dir, zoom_to = zoom.to, zoom_fov = zoom.fovTo;
      if (zoom.film) { try { zoom.film.v.pause(); } catch (_) {} }
      zoom = null; showFilm(null); roomMat.uniforms.uMixB.value = dir === 'in' ? 1 : 0;
      if (dir === 'in') {
        zoomed = true; document.body.classList.add('zoomed');
        camera.up.copy(UP); setFov(zoom_fov); camera.position.copy(zoom_to); camera.lookAt(screenCenter); camera.updateMatrixWorld(); placeCrt();
        reveal();
      } else { camera.up.copy(camUp); setFov(roomFov()); }
    }
  } else if (!zoomed) {
    par.set(Math.sin(t * 0.2) * 0.008 + mouse.x * 0.024, Math.sin(t * 0.16 + 1.1) * 0.006 + mouse.y * 0.014, 0);
    camera.position.copy(camPos0).add(par); camera.lookAt(lookTarget);
  }
  const live = zoomed && !zoom && crt.classList.contains('on');
  crtMat.uniforms.uBlank.value = live && now - revealAt > 480 ? 1 : 0;
  lipCur += ((live ? 1 : 0) - lipCur) * Math.min(1, dt * 8);
  if (live && now - revealAt > 480) lipCur = 1;
  roomMat.uniforms.uLip.value = lipCur;
  composer.render();
  if (firstFrame) {
    firstFrame = false;
    document.getElementById('poster').classList.add('gone');
    document.getElementById('loadbar').classList.add('gone');
    window.__ready = true;
  }
  if (live && now - revealAt > 650) { running = false; return; }
  requestAnimationFrame(frame);
}
readyToKick = true;
kick(); writeNotes(); showEggs();
if (document.fonts && document.fonts.load) document.fonts.load('600 60px Caveat').then(writeNotes).catch(() => {});
