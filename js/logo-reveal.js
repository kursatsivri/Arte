// arte.7 logo girişi: sinema jeneriği gibi. Karanlığın ortasında ince bir elektrik mavisi ışık çizgisi iki yana
// açılır; logo bu çizginin içinden dikey olarak açılır, bulanık yatay ışık izi sıkışarak toplanır ve netleşir. Logo oturunca imzanın
// sonundaki noktada (arte.7'nin noktası) yatay, anamorfik bir parlama yanar ve söner. Arkada hero'nun mavisinden
// yumuşak ışık bulutları buzlu bir camın ardından süzülür ve imleci uzaktan izler.
// Sonra logo hafif bir yay çizerek hero'daki imzanın yerine uçar, arkasında soluk bir iz bırakır; uçarken
// logonun çevresinden bir ışık penceresi açılır ve hero görünür.
// Tam ekran tek bir 2D canvas; zemin de canvas'ta çizilir. WebGL yok.
//
// Kullanım: mountLogoReveal(overlay, { logo, label, getTarget: () => DOMRect, onLeave, onEnd }) → { leave }

// Safari'de ctx.filter yok: bulanık iz yerine az sayıda soluk kopya çizilir.
const CAN_FILTER = (() => { const c = document.createElement('canvas').getContext('2d'); c.filter = 'blur(1px)'; return c.filter === 'blur(1px)'; })();
const ACCENT = [61, 90, 254], PAPER = [247, 246, 242], INK = [14, 12, 36], PRIMARY = [18, 10, 143];
const clamp01 = x => (x < 0 ? 0 : x > 1 ? 1 : x);
const seg = (t, a, b) => clamp01((t - a) / (b - a));
const easeInOut = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = t => 1 - Math.pow(1 - t, 3);
const easeOutQuint = t => 1 - Math.pow(1 - t, 5);
const END = 2.4;   // saniye: logo tamamlanmış ve parlamış
const AUTO = 2.95; // saniye: geçiş kendiliğinden başlar (logo ekranda ~1,3 sn kalır)
const LEAVE = 1.5; // saniye: geçiş süresi

const tint = (img, w, h, rgb) => {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d');
  x.drawImage(img, 0, 0, w, h);
  x.globalCompositeOperation = 'source-in';
  x.fillStyle = `rgb(${rgb})`; x.fillRect(0, 0, w, h);
  return c;
};

export function mountLogoReveal(host, { logo, label = 'Logo', getTarget, onLeave, onEnd } = {}) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canvas = document.createElement('canvas');
  canvas.className = 'reveal-canvas';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', label);
  host.append(canvas);
  const ctx = canvas.getContext('2d');

  let W = 0, H = 0, dpr = 1, img = null, box = null, paper = null, blue = null, glowCv = null, dot = null, lights = [], lightCv = null, frostPat = null;
  let t0 = 0, raf = 0, leaveAt = 0, ended = false, mouse = null, look = { x: 0, y: 0 };

  const layout = () => {
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = host.clientWidth; H = host.clientHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    const w = Math.min(W * (W < 720 ? 0.66 : 0.38), 460), h = w * (img.naturalHeight / img.naturalWidth);
    box = { x: (W - w) / 2, y: (H - h) / 2 - H * 0.03, w, h };
    const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    paper = tint(img, pw, ph, PAPER);
    blue = tint(img, pw, ph, ACCENT);
    // Işık: mavi kopya geniş bir payla bulanıklaştırılır; kenarda kesilmez.
    const pad = Math.round(w * 0.5);
    glowCv = document.createElement('canvas');
    glowCv.width = Math.round((w + pad * 2) / 2); glowCv.height = Math.round((h + pad * 2) / 2);
    const gc = glowCv.getContext('2d');
    // Bulanıklık gölgeyle: ctx.filter Safari'de yok, shadowBlur her tarayıcıda var. Logo ekran dışına çizilir,
    // yalnızca gölgesi kutuya düşer.
    const off = glowCv.width + 64;
    gc.shadowColor = `rgb(${ACCENT})`; gc.shadowBlur = Math.max(4, w * 0.02); gc.shadowOffsetX = off;
    gc.drawImage(blue, pad / 2 - off, pad / 2, w / 2, h / 2);
    glowCv.pad = pad;
    // Nokta: logonun en sağdaki dolu piksellerinin ağırlık merkezi.
    const sw = Math.round(w), sh = Math.round(h), sc = document.createElement('canvas');
    sc.width = sw; sc.height = sh;
    const sx = sc.getContext('2d', { willReadFrequently: true });
    sx.drawImage(img, 0, 0, sw, sh);
    const d = sx.getImageData(0, 0, sw, sh).data;
    let maxX = 0;
    for (let y = 0; y < sh; y++) for (let x = sw - 1; x > maxX; x--) if (d[(y * sw + x) * 4 + 3] > 120) { maxX = x; break; }
    let n = 0, ax = 0, ay = 0;
    for (let y = 0; y < sh; y++) for (let x = Math.max(0, Math.floor(maxX - sw * 0.05)); x <= maxX; x++) if (d[(y * sw + x) * 4 + 3] > 120) { n++; ax += x; ay += y; }
    dot = n ? { x: ax / n / sw, y: ay / n / sh } : { x: 1, y: 0.9 };
    // Buzlu cam: ışıklar yarım çözünürlükte ayrı bir yüzeye çizilir ve camın ardından yumuşakça büyütülür.
    lightCv = document.createElement('canvas');
    lightCv.width = Math.max(1, Math.round(W / 2)); lightCv.height = Math.max(1, Math.round(H / 2));
    // Parazit: film greni dokusu.
    const nc = document.createElement('canvas'); nc.width = nc.height = 128;
    const nx = nc.getContext('2d'), nd = nx.createImageData(128, 128);
    for (let i = 0; i < nd.data.length; i += 4) { const v = Math.random() * 255; nd.data[i] = nd.data[i + 1] = nd.data[i + 2] = v; nd.data[i + 3] = 255; }
    nx.putImageData(nd, 0, 0);
    frostPat = ctx.createPattern(nc, 'repeat');
    // Ortam ışığı: hero'nun koyu mavisi ve elektrik mavisinden üç yumuşak ışık bulutu. Yavaşça süzülürler,
    // imleci uzaktan izlerler; geçişte açılan hero mavisine doğal olarak bağlanırlar.
    const R = Math.max(W, H);
    lights = [
      { rgb: PRIMARY, a: 0.6, r: R * 0.5, ox: 0.28, oy: 0.3, sx: 0.07, sy: 0.05, f: 0.11, p: 0 },
      { rgb: PRIMARY, a: 0.5, r: R * 0.46, ox: 0.74, oy: 0.72, sx: 0.06, sy: 0.06, f: 0.09, p: 2.1 },
      { rgb: ACCENT, a: 0.2, r: R * 0.28, ox: 0.6, oy: 0.36, sx: 0.08, sy: 0.05, f: 0.14, p: 4.2 },
    ];
  };

  // Hedef her karede yeniden okunur: sayfa o sırada yerleşse bile logo tam yerine iner.
  // Hero'daki img object-fit: contain: logo kutunun içine oranı korunarak, ortalanarak sığar. Aynısını hesapla.
  const live = () => {
    const r = getTarget?.();
    if (!r || !r.width) return null;
    const a = img.naturalWidth / img.naturalHeight, w = Math.min(r.width, r.height * a), h = w / a;
    return { x: r.left + (r.width - w) / 2, y: r.top + (r.height - h) / 2, w, h };
  };

  // t: girişin saniyesi; lv: geçişin ilerlemesi (0–1).
  const draw = (t, dt, lv) => {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, W, H);

    // Logonun o anki kutusu: geçişte hafif bir yay çizerek hedefe uçar, varınca tam yerine oturur.
    const tgt = lv > 0 ? live() : null;
    let B = box, rot = 0, fly = 0;
    if (tgt) {
      const e = easeInOut(seg(lv, 0, 0.82));
      const s = e; // taşma yok: logo yerine tam oturur, zıplamaz
      fly = e;
      const a = { x: box.x + box.w / 2, y: box.y + box.h / 2 }, b = { x: tgt.x + tgt.w / 2, y: tgt.y + tgt.h / 2 };
      const c = { x: (a.x + b.x) / 2, y: Math.min(a.y, b.y) - H * 0.1 }; // yayın tepe noktası
      const u = 1 - e;
      const px = u * u * a.x + 2 * u * e * c.x + e * e * b.x, py = u * u * a.y + 2 * u * e * c.y + e * e * b.y;
      const w = box.w + (tgt.w - box.w) * s, h = box.h + (tgt.h - box.h) * s;
      B = { x: px - w / 2, y: py - h / 2, w, h };
      rot = Math.sin(Math.PI * e) * -0.08;
    } else if (lv > 0) {
      B = box;
    }
    const cx = B.x + B.w / 2, cy = B.y + B.h / 2;

    // Zemin: mürekkep. Geçişte logonun çevresinden yumuşak kenarlı bir pencere açılır.
    // Sonda zemin ayrıca bütünüyle erir: katman kalktığında hiçbir renk sıçraması olmaz.
    ctx.globalAlpha = 1 - easeInOut(seg(lv, 0.6, 0.97));
    ctx.fillStyle = `rgb(${INK})`;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
    if (lv > 0) {
      // Pencerenin iç (tam saydam) yarıçapı sonda en uzak köşeyi de geçer.
      const far = Math.max(Math.hypot(cx, cy), Math.hypot(W - cx, cy), Math.hypot(cx, H - cy), Math.hypot(W - cx, H - cy));
      const o = easeInOut(seg(lv, 0.05, 0.9)), R = far * 2.2 * o;
      if (R > 1) {
        ctx.globalCompositeOperation = 'destination-out';
        const g = ctx.createRadialGradient(cx, cy, R * 0.5, cx, cy, R);
        g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        ctx.globalCompositeOperation = 'source-over';
      }
    }

    // Ortam ışığı buzlu camın arkasında: ışık yumuşak süzülür, cam ince bir gren ve imleçle kayan hafif bir
    // yansıma taşır. Logo camın önünde kalır.
    const la = easeInOut(seg(t, 0.8, 2.2)) * (1 - seg(lv, 0, 0.7));
    if (la > 0) {
      const mx = mouse ? (mouse.x / W - 0.5) : 0, my = mouse ? (mouse.y / H - 0.5) : 0;
      look.x += (mx - look.x) * Math.min(1, dt * 1.5); look.y += (my - look.y) * Math.min(1, dt * 1.5);
      const lc = lightCv.getContext('2d'), lw = lightCv.width, lh = lightCv.height;
      lc.clearRect(0, 0, lw, lh);
      for (const l of lights) {
        const x = lw * (l.ox + l.sx * Math.sin(t * l.f * 6.28 + l.p) + look.x * 0.22);
        const y = lh * (l.oy + l.sy * Math.cos(t * l.f * 5.1 + l.p) + look.y * 0.1);
        const g = lc.createRadialGradient(x, y, 0, x, y, l.r / 2);
        g.addColorStop(0, `rgba(${l.rgb},${l.a})`); g.addColorStop(1, `rgba(${l.rgb},0)`);
        lc.fillStyle = g; lc.fillRect(0, 0, lw, lh);
      }
      ctx.globalAlpha = la;
      ctx.drawImage(lightCv, 0, 0, W, H);
      // Cam yansıması: geniş, yumuşak, çapraz bir parlaklık; imleçle yavaşça kayar.
      // Açı ve genişlik ekranın uzun kenarına göre: telefonda da dar, keskin bir şeride dönüşmez.
      const L = Math.max(W, H), sx = W * (0.4 + look.x * 0.4) + L * 0.04 * Math.sin(t * 0.5), sy = H * 0.5;
      const sg = ctx.createLinearGradient(sx - L * 0.5, sy - L * 0.3, sx + L * 0.5, sy + L * 0.3);
      sg.addColorStop(0, 'rgba(247,246,242,0)'); sg.addColorStop(0.3, 'rgba(247,246,242,0.04)'); sg.addColorStop(0.5, 'rgba(247,246,242,0.11)'); sg.addColorStop(0.7, 'rgba(247,246,242,0.04)'); sg.addColorStop(1, 'rgba(247,246,242,0)');
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = sg; ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }

    // Işık çizgisi: ortadan iki yana açılır, sonra söner ve logoya karışır.
    const lo = easeOutQuint(seg(t, 0.1, 0.9)), lf = 1 - seg(t, 0.9, 1.5);
    if (lo > 0 && lf > 0) {
      const len = W * 0.5 * lo, y = box.y + box.h / 2;
      const g = ctx.createLinearGradient(W / 2 - len, 0, W / 2 + len, 0);
      g.addColorStop(0, `rgba(${ACCENT},0)`); g.addColorStop(0.5, `rgba(${PAPER},1)`); g.addColorStop(1, `rgba(${ACCENT},0)`);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = lf;
      ctx.fillStyle = g; ctx.fillRect(W / 2 - len, y - 0.75, len * 2, 1.5);
      const g2 = ctx.createLinearGradient(W / 2 - len, 0, W / 2 + len, 0);
      g2.addColorStop(0, `rgba(${ACCENT},0)`); g2.addColorStop(0.5, `rgba(${ACCENT},0.5)`); g2.addColorStop(1, `rgba(${ACCENT},0)`);
      ctx.filter = 'blur(6px)';
      if (CAN_FILTER) { ctx.fillStyle = g2; ctx.fillRect(W / 2 - len, y - 4, len * 2, 8); } // filtresiz keskin bir bant olurdu
      ctx.filter = 'none';
      ctx.globalCompositeOperation = 'source-over';
    }

    // Logo: çizginin içinden dikey olarak açılır (eski bir ekranın yanması gibi); yatay, bulanık bir ışık izi
    // sıkışarak toplanır ve logo netleşir.
    const born = seg(t, 0.6, 1.55), open = easeOutQuint(seg(t, 0.62, 1.45));
    const spread = (1 - easeOutQuint(born)) * box.w * 0.7, haze = (1 - easeOut(born)) * 10;
    const glow = (seg(t, 1.2, 1.7) * (0.24 + 0.04 * Math.sin(t * 1.6)) + Math.exp(-Math.pow((t - 1.75) / 0.4, 2)) * 0.22) * (1 - seg(lv, 0, 0.6));
    ctx.save();
    ctx.translate(cx, cy); ctx.rotate(rot);
    const k = B.w / box.w;
    if (glow > 0.01) {
      const p = glowCv.pad * k;
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = glow;
      ctx.drawImage(glowCv, -B.w / 2 - p, -B.h / 2 - p, B.w + p * 2, B.h + p * 2);
    }
    if (born > 0) {
      ctx.save();
      ctx.scale(1, 0.015 + 0.985 * open);
      if (spread > 0.5) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.filter = `blur(${haze.toFixed(1)}px)`;
        const N = CAN_FILTER ? 9 : 5;
        for (let i = 0; i < N; i++) {
          const f = (i / (N - 1)) * 2 - 1; // −1…1
          ctx.globalAlpha = (0.3 * (1 - Math.abs(f)) + 0.06) * Math.min(1, born * 4) * (CAN_FILTER ? 1 : 0.5);
          ctx.drawImage(blue, -B.w / 2 + f * spread, -B.h / 2, B.w, B.h);
        }
        ctx.filter = 'none';
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = easeOut(seg(t, 0.85, 1.55));
      ctx.drawImage(paper, -B.w / 2, -B.h / 2, B.w, B.h);
      ctx.restore();
      // Uçarken arkasında soluk mavi bir iz kalır.
      const trail = tgt ? Math.sin(Math.PI * fly) : 0;
      if (trail > 0.02) {
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 1; i <= 5; i++) {
          ctx.globalAlpha = 0.16 * trail * (1 - i / 6);
          ctx.drawImage(blue, -B.w / 2 + i * 12 * trail, -B.h / 2 + i * 7 * trail, B.w, B.h);
        }
      }
      ctx.globalCompositeOperation = 'source-over';
      if (!tgt && lv) { ctx.globalAlpha = lv; ctx.globalCompositeOperation = 'destination-out'; ctx.drawImage(paper, -B.w / 2, -B.h / 2, B.w, B.h); } // hedef yoksa yerinde söner
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.restore();

    // Anamorfik parlama: imzanın noktasında yatay bir ışık yanar ve söner.
    const fl = Math.exp(-Math.pow((t - 1.75) / 0.32, 2)) * (1 - seg(lv, 0, 0.3));
    if (fl > 0.01 && dot) {
      const fx = box.x + dot.x * box.w, fy = box.y + dot.y * box.h;
      ctx.globalCompositeOperation = 'lighter';
      const len = W * 0.42 * (0.6 + 0.4 * fl);
      const g = ctx.createLinearGradient(fx - len, 0, fx + len, 0);
      g.addColorStop(0, `rgba(${ACCENT},0)`); g.addColorStop(0.5, `rgba(${PAPER},${fl})`); g.addColorStop(1, `rgba(${ACCENT},0)`);
      ctx.fillStyle = g; ctx.fillRect(fx - len, fy - 1, len * 2, 2);
      const rg = ctx.createRadialGradient(fx, fy, 0, fx, fy, box.w * 0.18);
      rg.addColorStop(0, `rgba(${PAPER},${0.8 * fl})`); rg.addColorStop(0.3, `rgba(${ACCENT},${0.35 * fl})`); rg.addColorStop(1, `rgba(${ACCENT},0)`);
      ctx.fillStyle = rg; ctx.fillRect(fx - box.w * 0.2, fy - box.w * 0.2, box.w * 0.4, box.w * 0.4);
      ctx.globalCompositeOperation = 'source-over';
    }

    // Parazit: tüm ekranda hareketli bir film greni; her karede yeri değişir, geçişte söner.
    const ga = 0.14 * seg(t, 0, 0.4) * (1 - seg(lv, 0, 0.8));
    if (ga > 0) {
      ctx.save();
      ctx.translate(-Math.random() * 128, -Math.random() * 128);
      ctx.globalCompositeOperation = 'overlay';
      ctx.globalAlpha = ga;
      ctx.fillStyle = frostPat; ctx.fillRect(0, 0, W + 128, H + 128);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  };

  // Geçiş: kendiliğinden ya da kullanıcı kaydırınca, tıklayınca, dokununca ya da bir tuşa basınca başlar.
  let last = 0;
  const leave = () => {
    if (leaveAt || !img || ended) return;
    if ((performance.now() - t0) / 1000 < END) t0 = performance.now() - END * 1000; // erken geçişte logo hemen tamamlanır
    leaveAt = performance.now();
    onLeave?.();
    start();
  };
  const tick = now => {
    raf = 0;
    const t = (now - t0) / 1000, dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!leaveAt && t >= AUTO) leave();
    const lv = leaveAt ? clamp01((now - leaveAt) / 1000 / LEAVE) : 0;
    draw(t, dt, lv);
    if (lv >= 1) { ended = true; onEnd?.(); return; }
    raf = requestAnimationFrame(tick);
  };
  const start = () => { if (raf || ended) return; last = performance.now(); raf = requestAnimationFrame(tick); };

  new ResizeObserver(() => { if (!img || ended || leaveAt || !host.clientWidth) return; layout(); }).observe(host);
  host.addEventListener('pointermove', e => { mouse = { x: e.clientX, y: e.clientY }; });
  for (const ev of ['wheel', 'touchstart', 'keydown', 'pointerdown']) addEventListener(ev, leave, { passive: true });

  const el = new Image();
  el.onload = () => {
    img = el;
    layout();
    if (reduced) { ended = true; onLeave?.(); onEnd?.(); return; }
    t0 = performance.now();
    start();
  };
  el.onerror = () => { ended = true; onLeave?.(); onEnd?.(); };
  el.src = logo;
  return { leave };
}
