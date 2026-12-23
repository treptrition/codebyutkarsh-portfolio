// Procedural 3D Meadow World: Sky dome + billow cumulus clouds + rolling green hill
// + 260,000 instanced wind-swayed grass blades + Day / Sunset / Night presets (kayzee-xp architecture)
import * as THREE from 'three';

const NOISE_GLSL = `
float hash21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1,0)), f.x), mix(hash21(i + vec2(0,1)), hash21(i + vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p *= 2.03; a *= 0.5; } return s; }
`;

export const PRESETS = {
  day: {
    label: 'Day',
    skyTop: '#1658cf', skyMid: '#4c98ee', skyBot: '#cfe6f9',
    cloudLit: '#ffffff', cloudSh: '#adc8e8',
    sunCol: 0xfff8e6, sunInt: 2.3, ambCol: 0x9ac4f8, ambInt: 1.05,
    grassLo: '#1f6a16', grassHi: '#78c932', ground: '#2a781c',
    sunDir: new THREE.Vector3(0.45, 0.55, 0.7).normalize(),
  },
  sunset: {
    label: 'Sunset',
    skyTop: '#242e6c', skyMid: '#a84f6e', skyBot: '#f7b272',
    cloudLit: '#ffd8ae', cloudSh: '#6b4d7d',
    sunCol: 0xffb268, sunInt: 2.1, ambCol: 0x8e6b8e, ambInt: 0.9,
    grassLo: '#1c4a12', grassHi: '#8ba42a', ground: '#274f16',
    sunDir: new THREE.Vector3(-0.62, 0.24, 0.74).normalize(),
  },
  night: {
    label: 'Night',
    skyTop: '#060c24', skyMid: '#12224c', skyBot: '#243c70',
    cloudLit: '#4b6599', cloudSh: '#121d38',
    sunCol: 0x9bbdff, sunInt: 1.1, ambCol: 0x263862, ambInt: 0.7,
    grassLo: '#08220d', grassHi: '#1f5428', ground: '#0a2910',
    sunDir: new THREE.Vector3(0.35, 0.65, 0.66).normalize(),
  },
};

export function createWorld(scene, renderer, { isMobile = false, tod = 'day' } = {}) {
  const uniforms = {
    uTime: { value: 0 },
    uTop: { value: new THREE.Color(PRESETS.day.skyTop) },
    uMid: { value: new THREE.Color(PRESETS.day.skyMid) },
    uBot: { value: new THREE.Color(PRESETS.day.skyBot) },
    uCloudLit: { value: new THREE.Color(PRESETS.day.cloudLit) },
    uCloudSh: { value: new THREE.Color(PRESETS.day.cloudSh) },
    uGrassLo: { value: new THREE.Color(PRESETS.day.grassLo) },
    uGrassHi: { value: new THREE.Color(PRESETS.day.grassHi) },
    uGround: { value: new THREE.Color(PRESETS.day.ground) },
    uSunDir: { value: PRESETS.day.sunDir.clone() },
    uNight: { value: 0 },
  };

  // Lights
  const sun = new THREE.DirectionalLight(0xfff8e6, 2.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -900; sun.shadow.camera.right = 900;
  sun.shadow.camera.top = 600; sun.shadow.camera.bottom = -600;
  sun.shadow.camera.near = 100; sun.shadow.camera.far = 3600;
  sun.position.set(420, 520, 900);
  scene.add(sun);
  const amb = new THREE.HemisphereLight(0x9ac4f8, 0x2a781c, 1.0);
  scene.add(amb);

  // Sky dome with drifting procedural cumulus clouds + stars at night
  const skyGeo = new THREE.SphereGeometry(6200, 32, 24);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms,
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      ${NOISE_GLSL}
      uniform vec3 uTop, uMid, uBot, uCloudLit, uCloudSh, uSunDir; uniform float uTime, uNight;
      varying vec3 vDir;
      void main(){
        float h = clamp(vDir.y * 1.15 + 0.08, 0.0, 1.0);
        vec3 col = mix(uBot, uMid, smoothstep(0.0, 0.42, h));
        col = mix(col, uTop, smoothstep(0.32, 0.95, h));
        // Sun glow
        float sd = max(dot(normalize(vDir), normalize(uSunDir)), 0.0);
        col += vec3(1.0, 0.92, 0.72) * pow(sd, 16.0) * (0.45 * (1.0 - uNight));
        col += vec3(0.95, 0.96, 1.0) * pow(sd, 220.0) * 0.85 * (1.0 - uNight);
        // Drifting cumulus clouds
        if (vDir.y > 0.01) {
          vec2 cuv = vDir.xz / (vDir.y + 0.16) * 0.65 + vec2(uTime * 0.008, uTime * 0.003);
          float c = fbm(cuv * 1.7) * 0.72 + fbm(cuv * 4.1 + 3.7) * 0.28;
          float cm = smoothstep(0.47, 0.74, c) * smoothstep(0.01, 0.16, vDir.y);
          float sh = fbm(cuv * 1.7 - uSunDir.xz * 0.16);
          vec3 ccol = mix(uCloudSh, uCloudLit, smoothstep(0.28, 0.76, 1.0 - sh + 0.22));
          col = mix(col, ccol, cm * 0.92);
        }
        // Subtle night stars
        if (uNight > 0.05 && vDir.y > 0.05) {
          vec2 suv = floor(vDir.xz / (vDir.y + 0.1) * 90.0);
          float st = step(0.992, hash21(suv));
          col += vec3(0.9, 0.94, 1.0) * st * uNight * smoothstep(0.05, 0.35, vDir.y);
        }
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  scene.add(new THREE.Mesh(skyGeo, skyMat));

  // Rolling hill function (shared with grass blade placement!)
  const hillY = (x, z) => {
    const f1 = Math.sin(x * 0.0014 - 0.5) * 140 + Math.cos(z * 0.0018 + 0.3) * 90;
    const f2 = Math.sin((x + 600) * 0.0008) * 110;
    return -320 + f1 + f2 - Math.abs(x) * 0.06;
  };

  // Smooth rolling hill terrain
  const tGeo = new THREE.PlaneGeometry(5200, 3400, 96, 64);
  tGeo.rotateX(-Math.PI / 2);
  const tp = tGeo.attributes.position;
  for (let i = 0; i < tp.count; i++) {
    const x = tp.getX(i), z = tp.getZ(i) - 650;
    tp.setZ(i, z);
    tp.setY(i, hillY(x, z));
  }
  tGeo.computeVertexNormals();
  const tMat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `
      ${NOISE_GLSL}
      uniform vec3 uGrassLo, uGrassHi, uGround; varying vec3 vW;
      void main(){
        float n = fbm(vW.xz * 0.0035);
        vec3 col = mix(uGrassLo, uGrassHi, smoothstep(0.25, 0.78, n));
        col *= 0.85 + 0.15 * smoothstep(-500.0, -80.0, vW.y);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  scene.add(new THREE.Mesh(tGeo, tMat));

  // 260,000 Instanced Wind-Swayed Grass Blades (proportional cap on narrow phones)
  const COUNT = isMobile ? 65000 : 260000;
  const bGeo = new THREE.InstancedBufferGeometry();
  const bPos = new Float32Array([
    -2.2, 0, 0,  2.2, 0, 0,  -1.6, 18, 0,
     1.6, 18, 0, -0.9, 36, 0,  0.9, 36, 0,
     0.0, 52, 0,
  ]);
  bGeo.setAttribute('position', new THREE.BufferAttribute(bPos, 3));
  bGeo.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 4, 5, 6]);
  bGeo.instanceCount = COUNT;

  const offs = new Float32Array(COUNT * 3);
  const meta = new Float32Array(COUNT * 2); // yaw, scale
  let seed = 1337;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  for (let i = 0; i < COUNT; i++) {
    const x = (rnd() - 0.5) * 3200;
    const z = -1500 + rnd() * 2100;
    offs[i * 3] = x;
    offs[i * 3 + 1] = hillY(x, z) - 2;
    offs[i * 3 + 2] = z;
    meta[i * 2] = rnd() * Math.PI * 2;
    meta[i * 2 + 1] = 0.65 + rnd() * 1.15;
  }
  bGeo.setAttribute('aOff', new THREE.InstancedBufferAttribute(offs, 3));
  bGeo.setAttribute('aMeta', new THREE.InstancedBufferAttribute(meta, 2));

  const gMat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.DoubleSide,
    vertexShader: `
      attribute vec3 aOff; attribute vec2 aMeta;
      uniform float uTime;
      varying float vH; varying vec2 vXZ;
      void main(){
        float h = clamp(position.y / 52.0, 0.0, 1.0); vH = h;
        float c = cos(aMeta.x), s = sin(aMeta.x);
        vec3 p = position * vec3(1.0, aMeta.y, 1.0);
        p = vec3(p.x * c - p.z * s, p.y, p.x * s + p.z * c);
        float sway = sin(uTime * 1.7 + aOff.x * 0.012 + aOff.z * 0.01) * 10.0 + sin(uTime * 2.9 + aOff.x * 0.024) * 4.0;
        p.x += sway * h * h;
        vec3 w = p + aOff; vXZ = w.xz;
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
      }`,
    fragmentShader: `
      ${NOISE_GLSL}
      uniform vec3 uGrassLo, uGrassHi; varying float vH; varying vec2 vXZ;
      void main(){
        float n = fbm(vXZ * 0.0035);
        vec3 base = mix(uGrassLo * 0.72, uGrassHi * 1.18, vH * 0.72 + n * 0.42);
        gl_FragColor = vec4(base, 1.0);
      }`,
  });
  const grass = new THREE.Mesh(bGeo, gMat);
  grass.frustumCulled = false;
  scene.add(grass);

  function setTod(mode) {
    const p = PRESETS[mode] || PRESETS.day;
    uniforms.uTop.value.set(p.skyTop);
    uniforms.uMid.value.set(p.skyMid);
    uniforms.uBot.value.set(p.skyBot);
    uniforms.uCloudLit.value.set(p.cloudLit);
    uniforms.uCloudSh.value.set(p.cloudSh);
    uniforms.uGrassLo.value.set(p.grassLo);
    uniforms.uGrassHi.value.set(p.grassHi);
    uniforms.uGround.value.set(p.ground);
    uniforms.uSunDir.value.copy(p.sunDir);
    uniforms.uNight.value = mode === 'night' ? 1 : (mode === 'sunset' ? 0.25 : 0);
    sun.color.setHex(p.sunCol); sun.intensity = p.sunInt;
    amb.color.setHex(p.ambCol); amb.intensity = p.ambInt;
    try { localStorage.setItem('ux.tod', mode); } catch (_) {}
  }
  setTod(tod);

  return {
    sun,
    setTod,
    update(t) { uniforms.uTime.value = t; },
  };
}
