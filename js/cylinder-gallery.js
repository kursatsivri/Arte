// Dönen silindir galeri: kavisli şeritler sarmal hâlinde dizilir ve yavaşça döner.
// Kaynak: kullanıcının gönderdiği React "Gallery" bileşeni; React'siz çevrildi.
// Farklar: yukarı aşağı sallanma yok (kullanıcı isteği); görseller dış CDN yerine kendi işlerimiz.
// İşlerimiz dikey (9:16) olduğu için her şerit, yan yana altı işten oluşan bir film şeridi gibi çizilir.

import * as THREE from 'three';

const ARC = Math.PI * 0.4;  // her şeridin kapladığı açı
const RADIUS = 5;
const HEIGHT = 1.8;
const PANELS = 16;
const PER_STRIP = 6;
const STRIPS = 5;

const loadImage = src => new Promise(ok => {
  const img = new Image();
  img.onload = () => ok(img);
  img.onerror = () => ok(null);
  img.src = src;
});

// Görseli hücreyi dolduracak şekilde ortadan kırpar.
function drawCover(g, img, x, y, w, h, r) {
  const k = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const sw = w / k, sh = h / k;
  g.save();
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.clip();
  g.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, x, y, w, h);
  g.restore();
}

export function mountCylinderGallery(host, { images, speed = 1 } = {}) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
  host.append(canvas);

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  camera.position.z = 18;
  const gallery = new THREE.Group();
  scene.add(gallery);

  const geometry = new THREE.CylinderGeometry(RADIUS, RADIUS, HEIGHT, 64, 1, true, 0, ARC);

  // Şerit dokuları: 2048 px genişlik, şeridin en/boy oranında.
  const texW = 2048, texH = Math.round(texW / ((RADIUS * ARC) / HEIGHT));
  const strips = Array.from({ length: STRIPS }, () => {
    const c = document.createElement('canvas');
    c.width = texW; c.height = texH;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return { c, t };
  });

  const materials = Array.from({ length: PANELS }, (_, i) => new THREE.MeshBasicMaterial({
    map: strips[i % STRIPS].t, opacity: 0.85, side: THREE.DoubleSide, toneMapped: false, transparent: true,
  }));
  materials.forEach((material, i) => {
    const panel = new THREE.Mesh(geometry, material);
    panel.position.y = (i - 8) * 2.4;
    panel.rotation.y = (i / PANELS) * Math.PI * 4;
    gallery.add(panel);
  });

  let disposed = false, frame = 0, elapsed = 0, previous = 0;
  let hostVisible = true, docVisible = !document.hidden;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const render = (time = performance.now()) => {
    if (previous) elapsed += Math.min((time - previous) / 1000, 0.05) * speed;
    previous = time;
    gallery.rotation.y = elapsed * 0.18;
    renderer.render(scene, camera);
  };
  const tick = time => {
    if (disposed || !hostVisible || !docVisible) { frame = 0; previous = 0; return; }
    render(time);
    frame = requestAnimationFrame(tick);
  };
  const start = () => {
    if (reduced) { render(0); return; }
    if (!frame && hostVisible && docVisible) frame = requestAnimationFrame(tick);
  };
  const stop = () => { if (frame) cancelAnimationFrame(frame); frame = 0; previous = 0; };

  // Her şeride sırayla altı iş: 0,6,12,3,9'dan başlayınca 15 işin her biri iki kez görünür.
  Promise.all(images.map(loadImage)).then(list => {
    if (disposed) return;
    const pics = list.filter(Boolean);
    if (!pics.length) return;
    const gap = 16, cell = (texW - gap * (PER_STRIP - 1)) / PER_STRIP;
    strips.forEach(({ c, t }, s) => {
      const g = c.getContext('2d');
      for (let k = 0; k < PER_STRIP; k++) drawCover(g, pics[(s * PER_STRIP + k) % pics.length], k * (cell + gap), 0, cell, texH, 16);
      t.needsUpdate = true;
    });
    render();
  });

  const resize = () => {
    const b = host.getBoundingClientRect();
    const width = Math.max(1, Math.round(b.width)), height = Math.max(1, Math.round(b.height));
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    render();
  };
  const ro = new ResizeObserver(resize);
  const io = new IntersectionObserver(([e]) => { hostVisible = e?.isIntersecting ?? true; hostVisible ? start() : stop(); });
  const onVisibility = () => { docVisible = !document.hidden; docVisible ? start() : stop(); };
  ro.observe(host);
  io.observe(host);
  document.addEventListener('visibilitychange', onVisibility);
  resize();
  start();

  return () => {
    disposed = true;
    stop();
    ro.disconnect(); io.disconnect();
    document.removeEventListener('visibilitychange', onVisibility);
    gallery.clear();
    geometry.dispose();
    materials.forEach(m => m.dispose());
    strips.forEach(({ t }) => t.dispose());
    renderer.dispose();
    canvas.remove();
  };
}
