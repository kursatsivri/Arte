// arte.7 imza işaretini kabartılmış, eğimli kenarlı metal bir nesne olarak çizer.
// Kaynak: kullanıcının gönderdiği React "MetalSignetCta" bileşeninin 3D kısmı; React'siz çevrildi.
// Fark: SVG yerine logonun şeffaf PNG'si kullanılır; dış hatlar tarayıcıda çıkarılır (marching squares).
//
// Kullanım:
//   const mark = await mountMetalMark(box, { src: 'assets/logo/arte7-mark.png', finish: 'polished' });
//   mark.setFinish('black'); mark.dispose();

import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

const REST_TILT = -0.16;
const REST_TURN = -0.55;
const IDLE_SPEED = 0.26; // yaklaşık 24 sn'de bir tur
const DRAG_GAIN = 0.01;
const MAX_TILT = 1.1;

const loadImage = src => new Promise((ok, fail) => {
  const img = new Image();
  img.onload = () => ok(img);
  img.onerror = fail;
  img.src = src;
});

// ---- PNG -> dış hatlar ----------------------------------------------------------------------
// Alfa kanalını eşikler, marching squares ile kapalı halkalar çıkarır, sadeleştirip yumuşatır.
// İç içe sayısı çift olan halka bir şekildir, tek olan ise içinde bulunduğu şeklin deliğidir.
export async function traceShapes(src, maxSide = 1024) {
  const img = await loadImage(src);
  const k = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.round(img.naturalWidth * k), h = Math.round(img.naturalHeight * k);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0, w, h);
  const a = g.getImageData(0, 0, w, h).data;
  const on = (x, y) => (x >= 0 && y >= 0 && x < w && y < h && a[(y * w + x) * 4 + 3] > 127 ? 1 : 0);

  // Noktalar iki katı koordinatta tutulur, böylece kenar ortaları tam sayı olur.
  const key = (X, Y) => (X + 4) * 8192 + (Y + 4);
  const links = new Map();
  const link = (p, q) => {
    (links.get(p) || links.set(p, []).get(p)).push(q);
    (links.get(q) || links.set(q, []).get(q)).push(p);
  };
  for (let y = -1; y < h; y++) {
    for (let x = -1; x < w; x++) {
      const id = on(x, y) * 8 + on(x + 1, y) * 4 + on(x + 1, y + 1) * 2 + on(x, y + 1);
      if (id === 0 || id === 15) continue;
      const T = key(2 * x + 1, 2 * y), R = key(2 * x + 2, 2 * y + 1);
      const B = key(2 * x + 1, 2 * y + 2), L = key(2 * x, 2 * y + 1);
      switch (id) {
        case 1: case 14: link(L, B); break;
        case 2: case 13: link(B, R); break;
        case 3: case 12: link(L, R); break;
        case 4: case 11: link(T, R); break;
        case 6: case 9: link(T, B); break;
        case 7: case 8: link(L, T); break;
        case 5: link(T, R); link(L, B); break;
        case 10: link(L, T); link(B, R); break;
      }
    }
  }

  const loops = [];
  const seen = new Set();
  for (const start of links.keys()) {
    if (seen.has(start)) continue;
    const pts = [];
    let prev = -1, cur = start;
    do {
      seen.add(cur);
      pts.push([Math.floor(cur / 8192) - 4, (cur % 8192) - 4].map(v => v / 2));
      const [n0, n1] = links.get(cur);
      const nxt = n0 !== prev ? n0 : n1;
      prev = cur; cur = nxt;
    } while (cur !== start && !seen.has(cur));
    const smooth = chaikin(chaikin(chaikin(simplify(pts, 1.1))));
    if (smooth.length > 2 && Math.abs(area(smooth)) > 6) loops.push(smooth);
  }

  // İç içe yapı
  const info = loops.map(p => ({ p, area: Math.abs(area(p)), parents: [] }));
  for (const A of info) for (const B of info) if (A !== B && B.area > A.area && inside(A.p[0], B.p)) A.parents.push(B);
  const shapes = new Map();
  for (const L of info) if (L.parents.length % 2 === 0) shapes.set(L, new THREE.Shape(L.p.map(([x, y]) => new THREE.Vector2(x, y))));
  for (const L of info) {
    if (L.parents.length % 2 === 0) continue;
    const owner = L.parents.reduce((m, q) => (q.area < m.area ? q : m));
    shapes.get(owner)?.holes.push(new THREE.Path(L.p.map(([x, y]) => new THREE.Vector2(x, y))));
  }
  return [...shapes.values()];
}

function area(p) {
  let s = 0;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) s += (p[j][0] - p[i][0]) * (p[j][1] + p[i][1]);
  return s / 2;
}
function inside([x, y], p) {
  let r = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, yi] = p[i], [xj, yj] = p[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) r = !r;
  }
  return r;
}
// Douglas-Peucker: merdiven basamaklarını düz çizgilere indirir.
function simplify(p, eps) {
  if (p.length < 4) return p;
  const keep = new Uint8Array(p.length);
  keep[0] = keep[p.length - 1] = 1;
  const stack = [[0, p.length - 1]];
  while (stack.length) {
    const [s, e] = stack.pop();
    const [ax, ay] = p[s], [bx, by] = p[e];
    const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1;
    let best = -1, idx = -1;
    for (let i = s + 1; i < e; i++) {
      const d = Math.abs(dy * p[i][0] - dx * p[i][1] + bx * ay - by * ax) / len;
      if (d > best) { best = d; idx = i; }
    }
    if (best > eps) { keep[idx] = 1; stack.push([s, idx], [idx, e]); }
  }
  return p.filter((_, i) => keep[i]);
}
// Chaikin: köşeleri yumuşatır, metal kenarlar basamaklı görünmesin.
function chaikin(p) {
  const out = [];
  for (let i = 0; i < p.length; i++) {
    const [ax, ay] = p[i], [bx, by] = p[(i + 1) % p.length];
    out.push([0.75 * ax + 0.25 * bx, 0.75 * ay + 0.25 * by], [0.25 * ax + 0.75 * bx, 0.25 * ay + 0.75 * by]);
  }
  return out;
}

// ---- Sahne -----------------------------------------------------------------------------------
export async function mountMetalMark(box, { src, finish = 'polished', color = '#120A8F', depth = 0.07, reduce = false } = {}) {
  const shapes = await traceShapes(src);
  if (!shapes.length) throw new Error('logoda şekil bulunamadı');

  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.NeutralToneMapping;
  const canvas = renderer.domElement;
  canvas.style.cssText = 'width:100%;height:100%;display:block;touch-action:pan-y;cursor:grab';
  box.append(canvas);

  const disposables = [];
  const keep = item => (disposables.push(item), item);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  camera.position.set(0, 0, 6.3);

  const env = keep(makeStudio(renderer));
  scene.environment = env.texture;

  const lights = new THREE.Group();
  scene.add(lights);
  const addLight = (c, intensity, x, y, z) => { const l = new THREE.DirectionalLight(c, intensity); l.position.set(x, y, z); lights.add(l); };
  addLight(0xfffaf5, 2.4, -3.5, 4.5, 3);
  addLight(0xe6efff, 1.65, 4, 1.2, -1.8);
  addLight(0xffffff, 0.62, -1, -3, 2);
  addLight(0xffffff, 0.9, -3, 2, -3);

  let seed = 9821;
  const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) | 0; return (seed >>> 0) / 4294967296; };
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const toTexture = (c, srgb = false) => {
    const t = keep(new THREE.CanvasTexture(c));
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = anisotropy;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const streakMap = (size, fn) => {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(size, size);
    for (let y = 0; y < size; y++) {
      const row = rnd() - 0.5;
      let streak = row;
      for (let x = 0; x < size; x++) {
        streak = 0.987 * streak + 0.013 * (rnd() - 0.5);
        const v = Math.max(0, Math.min(255, fn(row, streak, rnd() - 0.5)));
        const i = (y * size + x) * 4;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return toTexture(c);
  };
  const beadMaps = size => {
    const k = size / 1024;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    const img = ctx.createImageData(size, size);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = 128 + (rnd() - 0.5) * 42;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    const dots = Math.round(23500 * k * k);
    for (let i = 0; i < dots; i++) {
      const x = rnd() * size, y = rnd() * size;
      const r = Math.max(0.5, (0.55 + Math.pow(rnd(), 1.7) * 2.15) * k);
      const v = Math.floor(30 + rnd() * 195);
      ctx.fillStyle = `rgba(${v},${v},${v},${0.28 + rnd() * 0.54})`;
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * (0.68 + rnd() * 0.55), rnd() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    const albedo = document.createElement('canvas');
    albedo.width = albedo.height = size;
    const actx = albedo.getContext('2d');
    const out = actx.createImageData(size, size);
    const hgt = ctx.getImageData(0, 0, size, size).data;
    for (let i = 0; i < out.data.length; i += 4) {
      const v = Math.max(153, Math.min(255, 219 + (hgt[i] - 128) * 0.65));
      out.data[i] = out.data[i + 1] = out.data[i + 2] = v;
      out.data[i + 3] = 255;
    }
    actx.putImageData(out, 0, 0);
    return { height: toTexture(c), albedo: toTexture(albedo, true) };
  };
  const physical = p => keep(new THREE.MeshPhysicalMaterial(p));

  const bead = beadMaps(512);
  const micro = streakMap(256, (r, s, n) => 128 + 2 * r + 2 * s + 14 * n);
  const rough = streakMap(256, (r, s, n) => 235 + 3 * r + 3 * s + 11 * n);
  const tint = new THREE.Color(color);
  const finishes = {
    black: [
      physical({ color: 0x303236, map: bead.albedo, metalness: 0.38, roughness: 0.57, bumpMap: bead.height, bumpScale: 0.009, envMapIntensity: 1.05, specularIntensity: 0.78 }),
      physical({ color: 0x45484d, map: bead.albedo, metalness: 0.45, roughness: 0.48, bumpMap: bead.height, bumpScale: 0.008, envMapIntensity: 1.12, specularIntensity: 0.85 }),
    ],
    anodized: [
      physical({ color: tint, metalness: 1, roughness: 0.3, roughnessMap: rough, bumpMap: micro, bumpScale: 0.0003, envMapIntensity: 1.15 }),
      physical({ color: tint.clone().lerp(new THREE.Color(0xffffff), 0.12), metalness: 1, roughness: 0.26, roughnessMap: rough, bumpMap: micro, bumpScale: 0.0003, envMapIntensity: 1.2 }),
    ],
    polished: [
      physical({ color: 0xf2f3f4, metalness: 1, roughness: 0.115, roughnessMap: rough, bumpMap: micro, bumpScale: 0.0002, envMapIntensity: 1.06 }),
      physical({ color: 0xe9ebed, metalness: 1, roughness: 0.14, roughnessMap: rough, bumpMap: micro, bumpScale: 0.00022, envMapIntensity: 1.08 }),
    ],
  };

  const bounds = new THREE.Box2();
  for (const shape of shapes) for (const p of shape.getPoints()) bounds.expandByPoint(p);
  const size = Math.max(bounds.max.x - bounds.min.x, bounds.max.y - bounds.min.y) || 1;
  const cx = (bounds.min.x + bounds.max.x) / 2, cy = (bounds.min.y + bounds.max.y) / 2;
  const thickness = size * depth;
  // İmzanın ince çizgileri var: orijinaldeki 0.0045'lik pah onları kendi içine katlardı.
  const bevel = size * 0.0018;
  const unit = 2.9 / size;

  const model = new THREE.Group();
  scene.add(model);
  const meshes = [];
  for (const shape of shapes) {
    const geo = keep(toCreasedNormals(new THREE.ExtrudeGeometry(shape, {
      depth: thickness, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelSegments: 6, steps: 1,
    }), Math.PI / 5));
    geo.translate(-cx, -cy, -thickness / 2);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / size, uv.getY(i) / size);
    uv.needsUpdate = true;
    geo.scale(unit, unit, unit);
    geo.rotateX(Math.PI); // görselde y aşağı doğru
    const mesh = new THREE.Mesh(geo, finishes[finish]);
    meshes.push(mesh);
    model.add(mesh);
  }

  // ---- Hareket ----
  const idleSpeed = reduce ? 0 : IDLE_SPEED;
  let tilt = REST_TILT, turn = REST_TURN, targetTilt = tilt, targetTurn = turn, speed = idleSpeed;
  let dragging = false, dragSpeed = 0, lastX = 0, lastY = 0, lastMoveAt = 0;
  model.rotation.set(tilt, turn, 0);
  let onScreen = true, running = false, last = 0;

  const settled = () => !dragging && speed === 0 && Math.abs(targetTilt - tilt) < 1e-4 && Math.abs(targetTurn - turn) < 1e-4 && Math.abs(REST_TILT - targetTilt) < 1e-4;
  const frame = now => {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (!dragging) {
      speed += (idleSpeed - speed) * (1 - Math.exp(-dt * 1.8));
      if (Math.abs(speed - idleSpeed) < 1e-4) speed = idleSpeed;
      targetTurn += speed * dt;
      targetTilt += (REST_TILT - targetTilt) * (1 - Math.exp(-dt * 2.4));
    }
    const follow = 1 - Math.exp(-dt * 11);
    tilt += (targetTilt - tilt) * follow;
    turn += (targetTurn - turn) * follow;
    model.rotation.set(tilt, turn, 0);
    renderer.render(scene, camera);
    if (settled()) stop();
  };
  function run() {
    if (running || !onScreen || document.hidden) return;
    running = true;
    last = performance.now();
    renderer.setAnimationLoop(frame);
  }
  function stop() {
    if (!running) return;
    running = false;
    renderer.setAnimationLoop(null);
  }
  const renderOnce = () => renderer.render(scene, camera);

  const resize = () => {
    const w = box.clientWidth, h = box.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderOnce();
  };
  const sizeObserver = new ResizeObserver(resize);
  sizeObserver.observe(box);
  resize();

  const seenObs = new IntersectionObserver(entries => { onScreen = entries.some(e => e.isIntersecting); onScreen ? run() : stop(); });
  seenObs.observe(box);
  const onVisibility = () => (document.hidden ? stop() : run());
  document.addEventListener('visibilitychange', onVisibility);

  const onDown = e => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    dragging = true; dragSpeed = 0;
    lastX = e.clientX; lastY = e.clientY; lastMoveAt = performance.now();
    canvas.style.cursor = 'grabbing';
    try { canvas.setPointerCapture(e.pointerId); } catch { /* yakalamasız da çalışır */ }
    run();
  };
  const onMove = e => {
    if (!dragging) return;
    const now = performance.now();
    const dx = (e.clientX - lastX) * DRAG_GAIN, dy = (e.clientY - lastY) * DRAG_GAIN;
    targetTurn += dx;
    targetTilt = Math.max(-MAX_TILT, Math.min(MAX_TILT, targetTilt + dy));
    const dtMove = Math.max((now - lastMoveAt) / 1000, 1 / 240);
    dragSpeed = dragSpeed * 0.6 + (dx / dtMove) * 0.4;
    lastX = e.clientX; lastY = e.clientY; lastMoveAt = now;
  };
  const onUp = () => {
    if (!dragging) return;
    dragging = false;
    canvas.style.cursor = 'grab';
    const idleFor = (performance.now() - lastMoveAt) / 1000;
    speed = reduce ? 0 : Math.max(-6, Math.min(6, idleFor > 0.12 ? 0 : dragSpeed));
    run();
  };
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  canvas.addEventListener('lostpointercapture', onUp);

  const setFinish = f => {
    lights.visible = f !== 'polished';
    for (const m of meshes) m.material = finishes[f];
    renderOnce();
  };
  setFinish(finish);
  run();

  return {
    setFinish,
    dispose() {
      stop();
      sizeObserver.disconnect(); seenObs.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      for (const d of disposables) d.dispose();
      renderer.dispose(); renderer.forceContextLoss();
      canvas.remove();
    },
  };
}

// Parlak metal yalnızca çevresini yansıtır: küçük bir fotoğraf stüdyosu (yumuşak ışık kutuları) bir kez çizilir.
function makeStudio(renderer) {
  const width = 1024;
  const target = new THREE.WebGLRenderTarget(width, width / 2, {
    type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
    depthBuffer: false, stencilBuffer: false, generateMipmaps: false,
  });
  target.texture.mapping = THREE.EquirectangularReflectionMapping;
  target.texture.colorSpace = THREE.LinearSRGBColorSpace;
  const shader = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 vUv;
const float PI=3.141592653589793;
float softbox(vec3 d,vec3 n,vec2 halfSize,float roll,float feather){
  n=normalize(n);float facing=dot(d,n);if(facing<=0.)return 0.;
  vec3 u=normalize(cross(vec3(0.,1.,0.),n));vec3 v=cross(n,u);
  vec2 p=vec2(dot(d,u),dot(d,v))/facing;
  float c=cos(roll),s=sin(roll);p=mat2(c,-s,s,c)*p;
  vec2 q=abs(p)-(halfSize-vec2(feather));
  float dist=length(max(q,0.))+min(max(q.x,q.y),0.)-feather;
  float edge=1.-smoothstep(-feather*.6,feather*.8,dist);
  float falloff=1.-.25*dot(p/halfSize,p/halfSize);
  return edge*clamp(falloff,.55,1.);
}
void main(){
  float phi=(vUv.x-.5)*2.*PI;float lat=(vUv.y-.5)*PI;
  vec3 d=vec3(cos(phi)*cos(lat),sin(lat),sin(phi)*cos(lat));
  vec3 l=vec3(.055,.059,.066)+vec3(.10,.105,.112)*smoothstep(-.9,.8,d.y);
  l+=vec3(3.15,3.18,3.2)*softbox(d,vec3(-.65,.42,.84),vec2(.47,.64),-.22,.075);
  l+=vec3(2.9,2.94,3.0)*softbox(d,vec3(.72,.22,.67),vec2(.16,.62),.33,.034);
  l+=vec3(1.5,1.52,1.55)*softbox(d,vec3(.14,.98,.12),vec2(.82,.36),.18,.12);
  l+=vec3(.85,.88,.91)*softbox(d,vec3(-.96,-.22,-.18),vec2(.38,.50),.21,.14);
  l+=vec3(2.6,2.62,2.66)*softbox(d,vec3(.45,.29,-.9),vec2(.43,.61),-.24,.06);
  l+=vec3(1.6,1.63,1.65)*softbox(d,vec3(-.54,.16,-.85),vec2(.14,.65),.48,.04);
  l+=vec3(.37,.39,.42)*softbox(d,vec3(.2,-.86,.46),vec2(.82,.40),-.1,.19);
  gl_FragColor=vec4(l,1.);
}`,
  });
  const room = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), shader);
  quad.frustumCulled = false;
  room.add(quad);
  const previous = renderer.getRenderTarget();
  renderer.setRenderTarget(target);
  renderer.render(room, new THREE.Camera());
  renderer.setRenderTarget(previous);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envMap = pmrem.fromEquirectangular(target.texture);
  pmrem.dispose(); quad.geometry.dispose(); shader.dispose(); target.dispose();
  return envMap;
}
