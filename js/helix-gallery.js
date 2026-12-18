// Sarmal galeri: kavisli kartlardan bir sarmal. Kendiliğinden döner, sayfa kaydırıldıkça hızlanıp ilerler.
// Kaynak: kullanıcının gönderdiği React "HelixScrollGallery" bileşeni (Cycloto); React'siz çevrildi.
// Eklenenler (kullanıcı isteği): kendiliğinden dönüş + durdur düğmesi, daha geniş sarmal,
// sarmalın tam ortasında duran (önden geçen kartların arkasında, arkadakilerin önünde kalan) bir orta katman,
// imlece göre hafif eğilen sahne. Yalnızca CSS 3D; WebGL gerekmez.
//
// Kullanım: mountHelixGallery(section, { images: [{ src, alt }], center: element })

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function mountHelixGallery(host, {
  images,
  center = null,        // sarmalın ortasına konacak katman (başlık)
  scrollLength = 400,   // vh
  spins = 1.5,          // kaydırma boyunca tur
  autoSpeed = 9,        // kendiliğinden dönüş, derece/sn (40 sn'de bir tur)
  direction = 'left',
  travel = 'spiral',
  cardsPerTurn = 7,
  radius = 42,          // ekranın yüzdesi
  maxCard = 0.26,       // kart yüksekliği en fazla ekran yüksekliğinin bu kadarı
  cardGap = 0.25,
  cardRatio = 1.15,
  rise = 0.45,
  tilt = 0,
  corners = 12,
  mirrorDim = 0.35,
  perspective = 1600,
  smoothing = 0.12,
  pointerTilt = 5,      // imlece göre sahnenin eğilmesi, derece
  curved = true,
  cardLean = true,
} = {}) {
  const items = images.filter(p => p && p.src);
  host.style.height = `${Math.max(100, scrollLength)}vh`;
  host.classList.add('helix');

  const el = (cls, tag = 'div') => { const e = document.createElement(tag); e.className = cls; return e; };
  const stage = el('helix-stage');
  // 3D sahne kendi kutusunda düzleşir; kenar karartmaları ve düğmeler onun önünde kalır.
  const scene = el('helix-3d');
  scene.style.perspective = `${perspective}px`;
  // Dünya: sarmal ve orta katman aynı 3D bağlamda, böylece derinliğe göre sıralanırlar.
  const world = el('helix-world');
  const spin = el('helix-spin');
  world.append(spin);
  if (center) { center.classList.add('helix-center'); world.append(center); }
  scene.append(world);
  scene.setAttribute('aria-hidden', center ? 'false' : 'true');
  spin.setAttribute('aria-hidden', 'true');

  const list = el('sr-only', 'ul');
  for (const p of items) {
    const li = document.createElement('li');
    const img = new Image();
    img.src = p.src; img.alt = p.alt || ''; img.loading = 'lazy';
    li.append(img);
    list.append(li);
  }
  const pause = el('helix-pause', 'button');
  pause.type = 'button';
  const rest = [...host.children];
  stage.append(scene, el('helix-fade helix-fade-top'), el('helix-fade helix-fade-bottom'), list, pause, ...rest);
  host.append(stage);

  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let playing = !reduce.matches;
  const setPause = () => {
    pause.setAttribute('aria-label', playing ? 'Galeriyi durdur' : 'Galeriyi oynat');
    pause.dataset.state = playing ? 'playing' : 'paused';
    host.classList.toggle('helix-paused', !playing);
    pause.hidden = reduce.matches;
  };
  setPause();
  pause.addEventListener('click', () => { playing = !playing; setPause(); wake(); });

  let geo = null, size = { w: 0, h: 0 };

  const build = () => {
    const { w, h } = size;
    if (!w || !h || !items.length) return;
    const perTurn = Math.max(3, Math.round(cardsPerTurn));
    const gap = clamp(cardGap, 0, 0.8);
    const stepRad = (Math.PI * 2) / perTurn;
    const stepDeg = 360 / perTurn;
    const base = Math.min(w, h * 1.3);
    const maxR = (h * maxCard) / (stepRad * (1 - gap) * cardRatio);
    // Kamera sarmalın dışında kalsın
    const R = Math.max(60, Math.min(base * (radius / 100), maxR, perspective * 0.62));
    const cardW = R * stepRad * (1 - gap);
    const cardH = cardW * cardRatio;
    const pitch = Math.max(4, cardH * rise);
    const skewDeg = cardLean ? (Math.atan(pitch / (R * stepRad)) * 180) / Math.PI : 0;
    const dirSign = direction === 'right' ? 1 : -1;
    const screw = travel !== 'spin';
    const totalRot = spins * 360 * dirSign;
    const travelCards = screw ? Math.ceil(Math.abs(totalRot / stepDeg)) : 0;
    const diag = Math.hypot(w, h) / 2 + cardH * 1.5;
    const startIdx = -Math.ceil(diag / pitch) - (screw && totalRot > 0 ? travelCards : 0);
    const endIdx = Math.ceil(diag / pitch) + (screw && totalRot < 0 ? travelCards : 0);
    const count = Math.min(160, endIdx - startIdx + 1);
    const slices = curved ? 6 : 1;
    const sliceRad = cardW / R / slices;
    // Her dilim çemberin bir kirişi; birleşim çizgisi görünmesin diye komşusuyla 2 px üst üste biner.
    const sliceTrue = curved ? 2 * R * Math.sin(sliceRad / 2) : cardW;
    const ov = curved ? 2 : 0;
    const sliceW = sliceTrue + ov * 2;
    const imgW = sliceTrue * slices;
    const cr = corners;
    const dim = clamp(mirrorDim, 0, 1);

    const frag = document.createDocumentFragment();
    for (let n = 0; n < count; n++) {
      const i = startIdx + n;
      const angle = i * stepDeg;
      const y = i * pitch;
      const item = items[((i % items.length) + items.length) % items.length];
      for (let k = 0; k < slices; k++) {
        const off = ((k + 0.5 - slices / 2) * sliceRad * 180) / Math.PI;
        const first = k === 0, last = k === slices - 1;
        const ty = y + (cardLean ? (off / stepDeg) * pitch : 0);
        const face = () => {
          const img = new Image();
          img.src = item.src; img.alt = ''; img.draggable = false; img.decoding = 'async';
          img.style.cssText = `left:${ov - k * sliceTrue}px;width:${imgW}px;height:${cardH}px`;
          return img;
        };
        const slice = el('helix-slice');
        slice.style.cssText = `left:${-sliceW / 2}px;top:${-cardH / 2}px;width:${sliceW}px;height:${cardH}px;` +
          `transform:translateY(${ty}px) rotateY(${angle + off}deg) translateZ(${R}px) skewY(${skewDeg}deg)`;
        const front = el('helix-face');
        front.style.borderRadius = `${first ? cr : 0}px ${last ? cr : 0}px ${last ? cr : 0}px ${first ? cr : 0}px`;
        front.append(face());
        // Arka yüz: aynı görsel arkadan bakılınca aynalı ve biraz daha koyu
        const back = el('helix-face helix-back');
        back.style.borderRadius = `${last ? cr : 0}px ${first ? cr : 0}px ${first ? cr : 0}px ${last ? cr : 0}px`;
        const mirror = el('helix-mirror');
        mirror.append(face());
        if (dim > 0) { const shade = el('helix-shade'); shade.style.opacity = dim; mirror.append(shade); }
        back.append(mirror);
        // Dalga: her dilim aynı hareketi biraz gecikmeyle yapar, kartlar kumaş gibi dalgalanır.
        const wave = el('helix-wave');
        // Faz sarmal boyunca açıya göre ilerler; komşu dilimler neredeyse aynı fazda, kırışık oluşmaz.
        wave.style.animationDelay = `${(-((angle + off) / 360) * 7.2).toFixed(3)}s`;
        wave.append(front, back);
        slice.append(wave);
        frag.append(slice);
      }
    }
    spin.replaceChildren(frag);
    geo = { totalRot, screw, stepDeg, pitch };
    cur = -1;
    target = read();
    wake();
  };

  // ---- Hareket: kaydırma + kendiliğinden dönüş + imleç eğimi ----
  let raf = 0, inView = true, cur = -1, target = 0.5, auto = 0, last = 0;
  const lean = { x: 0, y: 0, tx: 0, ty: 0 };
  const read = () => {
    const r = host.getBoundingClientRect();
    const dist = r.height - innerHeight;
    return dist > 0 ? clamp(-r.top / dist, 0, 1) : 0.5;
  };
  const apply = p => {
    if (!geo) return;
    const rot = (p - 0.5) * geo.totalRot;
    const ty = geo.screw ? (rot / geo.stepDeg) * geo.pitch : 0;
    // Kendiliğinden dönüş yerinde döner, sarmalı yukarı kaydırmaz; böylece kartlar hiç bitmez.
    spin.style.transform = `rotateZ(${tilt}deg) translateY(${ty}px) rotateY(${rot + auto}deg)`;
    world.style.transform = `rotateX(${lean.y}deg) rotateY(${lean.x}deg)`;
    host.style.setProperty('--progress', p.toFixed(4));
  };
  const frame = time => {
    raf = 0;
    const dt = last ? Math.min(0.05, (time - last) / 1000) : 0;
    last = time;
    const still = reduce.matches;
    const k = still ? 1 : clamp(smoothing, 0.02, 1);
    cur = cur < 0 ? target : cur + (target - cur) * (1 - Math.pow(1 - k, 1.5));
    if (Math.abs(target - cur) < 0.00005) cur = target;
    const moving = playing && !still;
    if (moving) auto += autoSpeed * dt * (direction === 'right' ? 1 : -1);
    const f = still ? 1 : 1 - Math.exp(-dt * 4);
    lean.x += (lean.tx - lean.x) * f;
    lean.y += (lean.ty - lean.y) * f;
    apply(cur);
    const leaning = Math.abs(lean.tx - lean.x) + Math.abs(lean.ty - lean.y) > 0.01;
    if (inView && (moving || cur !== target || leaning)) raf = requestAnimationFrame(frame);
    else last = 0;
  };
  function wake() { if (!raf && inView) raf = requestAnimationFrame(frame); }
  const onScroll = () => { if (!inView) return; target = read(); wake(); };
  const onPointer = e => {
    if (reduce.matches || e.pointerType !== 'mouse') return;
    lean.tx = ((e.clientX / innerWidth) - 0.5) * 2 * pointerTilt;
    lean.ty = -((e.clientY / innerHeight) - 0.5) * 2 * pointerTilt;
    wake();
  };
  const onLeave = () => { lean.tx = lean.ty = 0; wake(); };

  const io = new IntersectionObserver(([e]) => { inView = e.isIntersecting; if (inView) onScroll(); });
  io.observe(host);
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  stage.addEventListener('pointermove', onPointer);
  stage.addEventListener('pointerleave', onLeave);
  reduce.addEventListener('change', () => { playing = !reduce.matches; setPause(); wake(); });

  const ro = new ResizeObserver(() => {
    const r = stage.getBoundingClientRect();
    const w = Math.round(r.width), h = Math.round(r.height);
    if (w > 0 && h > 0 && (Math.abs(size.w - w) > 1 || Math.abs(size.h - h) > 1)) { size = { w, h }; build(); }
  });
  ro.observe(stage);

  return () => {
    removeEventListener('scroll', onScroll);
    removeEventListener('resize', onScroll);
    io.disconnect(); ro.disconnect();
    if (raf) cancelAnimationFrame(raf);
  };
}
