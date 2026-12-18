// Buzlu dosya (Frosted Folder Lookbook). Kaynak: kullanıcının gönderdiği React bileşeni (kedhareswer, 21st.dev); React'siz çevrildi.
// Masada yarı saydam plastik bir dosya. İmlece doğru döner, plastiğin üstünden parlaklık geçer, üzerine gelince içindeki
// baskılar kalkar. Açınca kıskaç çıkar, kapak sırtı üstünde döner ve iner, baskılar masaya kayar; kapatınca her şey geri döner.
// Uyarlama: arte.7 paleti (koyu mavi masa, elektrik mavisi plastik, kırık beyaz kâğıt), Inter, 4 px grid, kapakta logo,
// bölüm ekrana girince dosya aşağıdan yükselir ve üstünden bir ışık geçer.
//
// Kullanım: mountFolderLookbook(section, { title, subtitle, line, footer, logo, sheets: [{ image, alt, code, title, detail }] })

const ASPECT = 0.75, SPINE = 0.07, HINT_H = 28, PRINT_RATIO = 1.36;
const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
// Dosyada kalan boş sayfalar: merkez kayması, boyut (dosyanın oranı) ve açı.
const PAPER = [
  { dx: 0.05, dy: -0.04, w: 0.9, h: 0.955, r: -1.6 },
  { dx: 0.062, dy: 0.004, w: 0.94, h: 0.93, r: 1.1 },
  { dx: 0.055, dy: 0.036, w: 0.86, h: 0.96, r: -0.5 },
];
const STACK = [{ dx: -0.02, r: -2.2 }, { dx: 0.025, r: 1.4 }, { dx: -0.01, r: -0.8 }, { dx: 0.015, r: 0.6 }];
const SPREAD_R = [-3, 1.6, -1.4, 2.8];

const h = (tag, cls, attrs = {}) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
};

// ---- geometri: DOM'suz yerleşim ve hareket ----
function layoutFor(W, H, n) {
  const compact = W < 700;
  const g = compact ? 16 : W < 1100 ? 40 : 56;
  const vp = compact ? 20 : 28;
  const top = compact ? 72 : 88;                         // başlık çubuğunun altı
  const cy = top + (H - top - vp - HINT_H) / 2;
  const areaH = (cy - top) * 2 - vp;
  const fh = Math.max(120, Math.round(compact ? Math.min(areaH / 1.14, (W - g * 2) / 1.1 / ASPECT) : Math.min(areaH / 1.3, H * 0.62, (W / 2 - g) / 1.23 / ASPECT)));
  const fw = Math.round(fh * ASPECT);
  const closed = { x: W / 2 - fw / 2, y: cy - fh / 2 };
  const cols = compact ? 2 : Math.max(1, n);
  const rows = Math.ceil(Math.max(1, n) / cols);
  const gap = Math.max(12, Math.round(fw * 0.06));
  const turn = Math.sin(((compact ? 1.5 : 3) * Math.PI) / 180) * (PRINT_RATIO / 2);
  const pw = Math.floor(Math.min((W - g * 2 - gap * (cols - 1)) / (cols + turn * 2), fw * 0.66, compact ? (fh * 1.1 - gap * (rows - 1)) / rows / PRINT_RATIO : fw));
  const ph = Math.round(pw * PRINT_RATIO);
  const cards = [];
  for (let i = 0; i < n; i++) {
    const c = i % cols, r = Math.floor(i / cols), inRow = Math.min(cols, n - r * cols);
    cards.push({ x: W / 2 + (c - (inRow - 1) / 2) * (pw + gap), y: cy + (r - (rows - 1) / 2) * (ph + gap), r: compact ? SPREAD_R[i % 4] * 0.5 : SPREAD_R[i % 4] });
  }
  const bcW = fw * (compact ? 0.24 : 0.27);
  const jaw = { x: closed.x + fw - (bcW * 8) / 120, y: closed.y + fh * 0.415 };
  const hintTop = H - vp - HINT_H;
  const rest = compact
    ? { x: W / 2 + fw * 0.3, y: closed.y + fh + (hintTop - closed.y - fh) * 0.52, r: -16 }
    : { x: jaw.x + fw * 0.43 + bcW * 0.92, y: closed.y + fh * 0.97, r: 18 };
  const via = compact ? { x: jaw.x + bcW * 0.55, y: jaw.y + (rest.y - jaw.y) * 0.35 } : { x: jaw.x + (rest.x - jaw.x) * 0.85, y: jaw.y };
  return { W, H, compact, vp, cy, fw, fh, closed, pw, ph, cards, n, bcW, jaw, rest, via };
}

const restState = (n, open) => { const v = open ? 1 : 0; return { cover: v, vc: 0, clip: v, vk: 0, prints: Array(n).fill(v), vp: Array(n).fill(0) }; };

// Yayları ms kadar ilerletir. Sıra saatten değil koşullardan gelir:
// açarken kıskaç çıkar, kapak döner ve iner, baskılar yığının üstünden başlayarak çıkar; kapatırken tersi.
function step(S, open, ms) {
  const n = S.prints.length;
  let left = Math.min(ms, 100) / 1000;
  while (left > 1e-6) {
    const dt = Math.min(left, 0.008);
    left -= dt;
    const clipTo = open || S.cover > 0.02 ? 1 : 0;
    S.vk += ((clipTo - S.clip) * 110 - S.vk * 19) * dt;
    S.clip += S.vk * dt;
    let home = true;
    for (let i = 0; i < n; i++) if (S.prints[i] > 0.06) home = false;
    const coverTo = open ? (S.clip > 0.4 || S.cover > 0.001 ? 1.07 : -0.07) : home ? -0.07 : 1.07;
    S.vc += ((coverTo - S.cover) * 22 - S.vc * 5.4) * dt;
    S.cover += S.vc * dt;
    if (S.cover > 1) { S.cover = 1; S.vc = S.vc > 0.3 ? -S.vc * 0.3 : 0; }
    else if (S.cover < 0) { S.cover = 0; S.vc = S.vc < -0.3 ? -S.vc * 0.24 : 0; }
    for (let i = 0; i < n; i++) {
      const p = S.prints[i];
      const to = open
        ? ((S.cover > 0.56 && (i === n - 1 || S.prints[i + 1] > 0.2)) || p > 0.02 ? 1 : 0)
        : (i === 0 || S.prints[i - 1] < 0.8 || p < 0.98 ? 0 : 1);
      S.vp[i] += ((to - p) * 90 - S.vp[i] * 15.5) * dt;
      S.prints[i] = p + S.vp[i] * dt;
    }
  }
  const goal = open ? 1 : 0;
  let still = Math.abs(S.clip - goal) < 0.002 && Math.abs(S.vk) < 0.02 && S.cover === goal && S.vc === 0;
  for (let i = 0; i < n; i++) if (Math.abs(S.prints[i] - goal) > 0.002 || Math.abs(S.vp[i]) > 0.02) still = false;
  if (still) { S.clip = goal; S.vk = 0; for (let i = 0; i < n; i++) { S.prints[i] = goal; S.vp[i] = 0; } }
  return still;
}

function pose(L, S, lift) {
  const angle = clamp01(S.cover) * 180;
  const cos = Math.cos((angle * Math.PI) / 180);
  const leftEdge = L.compact ? 0 : Math.min(0, SPINE * L.fw + (1 - SPINE) * L.fw * cos);
  const bx = L.W / 2 - (leftEdge + L.fw) / 2, by = L.closed.y;
  const prints = [];
  for (let i = 0; i < L.n; i++) {
    const k = STACK[i % 4], p = S.prints[i], pc = clamp01(p);
    const hx = bx + L.fw * (0.535 + k.dx);
    const hy = by + L.fh * (0.04 + i * 0.012) + L.ph / 2 - lift * (1 - clamp01(S.cover * 6)) * (0.06 + 0.012 * i) * L.fh;
    const c = L.cards[i];
    const swing = Math.max(-5, Math.min(5, S.vp[i] * 1.5)) * (c.x < hx ? 1 : -1);
    prints.push({ x: hx + (c.x - hx) * p, y: hy + (c.y - hy) * p, r: k.r + (c.r - k.r) * p + swing * Math.sin(pc * Math.PI), p });
  }
  const u = Math.max(0, Math.min(1.02, S.clip));
  const jx = (1 - u) * (1 - u) * L.jaw.x + 2 * (1 - u) * u * L.via.x + u * u * L.rest.x;
  const jy = (1 - u) * (1 - u) * L.jaw.y + 2 * (1 - u) * u * L.via.y + u * u * L.rest.y;
  return { bx, by, angle, front: angle < 90, flash: Math.sin((angle * Math.PI) / 180) * 0.2, clip: { x: jx, y: jy, r: L.rest.r * u }, prints };
}

const NOISE = "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .55 0'/></filter><rect width='160' height='160' filter='url(%23n)'/></svg>\")";

export function mountFolderLookbook(root, {
  title = 'Seçili İşler', subtitle = '', line = '', footer = '', logo, sheets = [],
  openLabel = 'Dosyayı aç', closeLabel = 'Dosyayı kapat',
} = {}) {
  const list = sheets.slice(0, 4), n = list.length;
  const uid = 'ffl' + Math.random().toString(36).slice(2, 7);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  root.classList.add('ffl-root');
  root.style.setProperty('--ffl-noise', NOISE);

  // ---- işaretleme ----
  root.append(h('div', 'ffl-glow', { 'aria-hidden': 'true' }));
  const rig = h('div', 'ffl-rig');
  const shell = h('div', 'ffl-shell');
  shell.append(h('div', 'ffl-back', { 'aria-hidden': 'true' }));
  const tab = h('div', 'ffl-tab', { 'aria-hidden': 'true' });
  shell.append(tab);
  PAPER.forEach((k, i) => {
    const p = h('div', 'ffl-paper' + (i === PAPER.length - 1 ? ' ffl-ruled' : ''), { 'aria-hidden': 'true' });
    Object.assign(p.style, {
      left: ((0.5 + k.dx - k.w / 2) * 100).toFixed(2) + '%', top: ((0.5 + k.dy - k.h / 2) * 100).toFixed(2) + '%',
      width: (k.w * 100).toFixed(2) + '%', height: (k.h * 100).toFixed(2) + '%', transform: `rotate(${k.r}deg)`,
    });
    shell.append(p);
  });
  const sheetEls = list.map(sh => {
    const el = h('div', 'ffl-sheet', { role: 'group', 'aria-label': (sh.code ? sh.code + ': ' : '') + sh.title, 'aria-hidden': 'true' });
    const inner = h('div', 'ffl-in');
    const photo = h('div', 'ffl-photo');
    photo.append(h('img', '', { src: sh.image, alt: sh.alt || sh.title, decoding: 'async', loading: 'lazy', draggable: 'false' }));
    const cap = h('div', 'ffl-cap');
    const nm = h('span', 'ffl-name'); nm.textContent = sh.title;
    const cd = h('span', 'ffl-code'); cd.textContent = sh.code || '';
    cap.append(nm, cd);
    if (sh.detail) { const d = h('span', 'ffl-det'); d.textContent = sh.detail; cap.append(d); }
    inner.append(photo, cap);
    el.append(inner);
    el.addEventListener('click', e => { if (state.open) e.stopPropagation(); });
    shell.append(el);
    return el;
  });
  const cover = h('div', 'ffl-cover');
  cover.style.left = SPINE * 100 + '%';
  cover.style.transformOrigin = '0 50%';
  cover.append(h('div', 'ffl-sheen', { 'aria-hidden': 'true' }));
  const face = h('div', 'ffl-face');
  const head = h('div', 'ffl-head');
  const t = h('h2', 'ffl-title'); t.textContent = title;
  head.append(t);
  for (const txt of [subtitle, line]) if (txt) { const p = h('p'); p.textContent = txt; head.append(p); }
  const fo = h('div', 'ffl-foot');
  const fp = h('p'); fp.textContent = footer;
  fo.append(fp);
  if (logo) fo.append(h('img', 'ffl-mark', { src: logo, alt: '' }));
  face.append(head, fo);
  // Ataş: kapağın üstüne takılı küçük metal tel
  face.insertAdjacentHTML('beforeend', `<svg class="ffl-pclip" viewBox="0 0 24 94" aria-hidden="true"><defs><linearGradient id="${uid}p" x1="0" y1="0" x2="1" y2="0" gradientTransform="rotate(18 .5 .5)"><stop offset="0" stop-color="#8f96a8"/><stop offset=".3" stop-color="#F7F6F2"/><stop offset=".5" stop-color="#7c8296"/><stop offset=".72" stop-color="#eceef6"/><stop offset="1" stop-color="#6d7285"/></linearGradient></defs><path d="M9 26V72a4.5 4.5 0 0 0 9 0V12a8 8 0 0 0-16 0V80a10 10 0 0 0 20 0V30" fill="none" stroke="url(#${uid}p)" stroke-width="2.1" stroke-linecap="round"/></svg>`);
  cover.append(face);
  shell.append(cover);
  const spine = h('div', 'ffl-spine', { 'aria-hidden': 'true' });
  spine.style.width = SPINE * 100 + '%';
  shell.append(spine);
  // Kelebek kıskaç
  shell.insertAdjacentHTML('beforeend', `<svg class="ffl-bclip" viewBox="0 0 120 64" aria-hidden="true"><defs><linearGradient id="${uid}w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F7F6F2"/><stop offset=".5" stop-color="#8b91a3"/><stop offset="1" stop-color="#e3e5ee"/></linearGradient><linearGradient id="${uid}b" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2a2840"/><stop offset=".35" stop-color="#0E0C24"/><stop offset="1" stop-color="#1c1a36"/></linearGradient><linearGradient id="${uid}g" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".5"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><clipPath id="${uid}k"><path d="M76 5h30a5 5 0 0 1 5 5v44a5 5 0 0 1-5 5H76z"/></clipPath></defs><path d="M80 15C60 19 46 27 31 23.5a9 9 0 1 0 0 17C46 37 60 45 80 49" fill="none" stroke="url(#${uid}w)" stroke-width="2.6" stroke-linecap="round"/><path d="M76 5h30a5 5 0 0 1 5 5v44a5 5 0 0 1-5 5H76z" fill="url(#${uid}b)"/><g clip-path="url(#${uid}k)"><rect class="ffl-gloss" x="86" y="5" width="9" height="54" fill="url(#${uid}g)"/></g><path d="M76 5v54" stroke="#3a3856" stroke-width="1.4"/></svg>`);
  const bclip = shell.querySelector('.ffl-bclip'), pclip = shell.querySelector('.ffl-pclip');
  const grad = shell.querySelector(`#${uid}p`), gloss = shell.querySelector('.ffl-gloss');
  rig.append(shell);
  root.append(rig);
  const hint = h('button', 'ffl-hint', { type: 'button', 'aria-expanded': 'false' });
  const hintText = h('span'); hintText.textContent = openLabel;
  hint.append(h('i', '', { 'aria-hidden': 'true' }), hintText);
  root.append(hint);

  // ---- durum ----
  const state = { L: null, S: restState(n, false), open: false, raf: 0, last: 0, mx: 0, my: 0, tx: 0, ty: 0, vx: 0, vy: 0, hover: 0, lift: 0, vl: 0 };

  const paint = () => {
    const L = state.L;
    if (!L) return;
    const s = state, P = pose(L, s.S, s.lift);
    const amp = 10 - 7.5 * (P.angle / 180);
    shell.style.transformOrigin = `${(L.W / 2 - P.bx).toFixed(1)}px ${(L.cy - P.by).toFixed(1)}px`;
    shell.style.transform = `translate3d(${P.bx.toFixed(2)}px,${P.by.toFixed(2)}px,0) rotateX(${(-s.ty * amp).toFixed(3)}deg) rotateY(${(s.tx * amp).toFixed(3)}deg)`;
    shell.style.setProperty('--ffl-lx', (50 + s.tx * 40).toFixed(1) + '%');
    shell.style.setProperty('--ffl-ly', (38 + s.ty * 34).toFixed(1) + '%');
    shell.style.setProperty('--ffl-fl', P.flash.toFixed(3));
    cover.style.transform = `rotateY(${(-P.angle).toFixed(2)}deg)`;
    face.style.opacity = P.front ? '1' : '0';
    P.prints.forEach((q, i) => {
      const el = sheetEls[i];
      // Dosyanın içindeki baskılar kapaktan derinde durur; dosya eğildikçe ona göre hafifçe kayar.
      const deep = (1 - clamp01(q.p)) * L.fw * 0.007 * (1 + i * 0.2);
      el.style.transform = `translate3d(${(q.x - L.pw / 2 - P.bx - s.tx * deep).toFixed(2)}px,${(q.y - L.ph / 2 - P.by - s.ty * deep).toFixed(2)}px,0) rotate(${q.r.toFixed(3)}deg)`;
      el.style.zIndex = P.front ? '2' : '6';
    });
    // Kıskaç dosyanın değil masanın üstünde durur: dosyanın kendi yolculuğu geri alınır.
    bclip.style.transform = `translate3d(${(P.clip.x - L.jaw.x - (P.bx - L.closed.x)).toFixed(2)}px,${(P.clip.y - L.jaw.y).toFixed(2)}px,0) rotate(${P.clip.r.toFixed(2)}deg)`;
    grad.setAttribute('gradientTransform', `rotate(${(18 + s.tx * 50 + s.ty * 24).toFixed(1)} .5 .5)`);
    gloss.setAttribute('x', (86 + s.tx * 9).toFixed(1));
  };

  const kick = () => {
    if (state.raf) return;
    state.last = 0;
    const tick = () => {
      const s = state, now = performance.now();
      const dt = s.last ? Math.min(100, now - s.last) : 16;
      s.last = now;
      let still = true;
      if (reduced) {
        s.S = restState(n, s.open);
        s.tx = s.ty = s.vx = s.vy = s.lift = s.vl = 0;
      } else {
        still = step(s.S, s.open, dt);
        let left = dt / 1000;
        while (left > 1e-6) {
          const k = Math.min(left, 0.008);
          left -= k;
          s.vx += ((s.mx - s.tx) * 70 - s.vx * 11.5) * k; s.tx += s.vx * k;
          s.vy += ((s.my - s.ty) * 70 - s.vy * 11.5) * k; s.ty += s.vy * k;
          s.vl += ((s.hover - s.lift) * 150 - s.vl * 14) * k; s.lift += s.vl * k;
        }
        if (Math.abs(s.mx - s.tx) > 0.002 || Math.abs(s.my - s.ty) > 0.002 || Math.abs(s.vx) > 0.01 || Math.abs(s.vy) > 0.01) still = false;
        if (Math.abs(s.hover - s.lift) > 0.003 || Math.abs(s.vl) > 0.01) still = false;
      }
      paint();
      s.raf = still ? 0 : requestAnimationFrame(tick);
    };
    state.raf = requestAnimationFrame(tick);
  };

  const toggle = next => {
    const to = next === undefined ? !state.open : next;
    if (to === state.open) return;
    state.open = to;
    if (to) state.hover = 0;
    root.classList.toggle('ffl-open', to);
    hint.setAttribute('aria-expanded', String(to));
    hintText.textContent = to ? closeLabel : openLabel;
    sheetEls.forEach(el => el.setAttribute('aria-hidden', String(!to)));
    kick();
  };

  // Boyut değişince yerleşim yeniden kurulur; ölçüler CSS değişkenleri olarak yazılır.
  const resize = () => {
    const W = root.clientWidth, H = root.clientHeight;
    if (W < 10 || H < 10) return;
    const L = layoutFor(W, H, n);
    state.L = L;
    shell.style.width = L.fw + 'px'; shell.style.height = L.fh + 'px';
    tab.style.display = L.compact ? 'none' : '';
    sheetEls.forEach(el => { el.style.width = L.pw + 'px'; el.style.height = L.ph + 'px'; });
    const pcH = L.fh * 0.17;
    pclip.style.width = (pcH * 24 / 94) + 'px'; pclip.style.height = pcH + 'px'; pclip.style.top = (-pcH * 0.13) + 'px';
    Object.assign(bclip.style, { width: L.bcW + 'px', height: (L.bcW * 64 / 120) + 'px', marginLeft: (L.fw - L.bcW * 104 / 120) + 'px', marginTop: (L.fh * 0.415 - L.bcW * 32 / 120) + 'px', transformOrigin: '80% 50%' });
    const r4 = v => Math.round(v / 4) * 4;
    root.style.setProperty('--ffl-t', Math.max(12, Math.min(20, r4(L.fw * 0.031))) + 'px');
    root.style.setProperty('--ffl-s', Math.max(8, Math.min(12, r4(L.fw * 0.0165))) + 'px');
    root.style.setProperty('--ffl-c', Math.max(12, Math.min(16, r4(L.pw * 0.056))) + 'px');
    root.style.setProperty('--ffl-m', Math.max(8, r4(L.pw * 0.05)) + 'px');
    hint.style.bottom = L.vp + 'px';
    rig.style.visibility = 'visible';
    paint();
  };
  new ResizeObserver(resize).observe(root);

  // ---- etkileşim ----
  shell.addEventListener('click', () => toggle());
  hint.addEventListener('click', () => toggle());
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && state.open) toggle(false); });
  root.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || reduced) return;
    const r = root.getBoundingClientRect();
    state.mx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
    state.my = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1));
    kick();
  });
  root.addEventListener('pointerleave', () => { state.mx = state.my = 0; state.hover = 0; kick(); });
  shell.addEventListener('pointerenter', e => { if (e.pointerType !== 'mouse' || reduced) return; state.hover = state.open ? 0 : 1; kick(); });
  shell.addEventListener('pointerleave', e => { if (e.pointerType !== 'mouse' || reduced) return; state.hover = 0; kick(); });

  // Giriş: bölüm ekrana girince dosya aşağıdan yükselir ve plastiğin üstünden bir ışık geçer (bir kez).
  new IntersectionObserver((es, io) => {
    if (!es.some(e => e.isIntersecting)) return;
    io.disconnect();
    root.classList.add('ffl-in-view');
  }, { threshold: 0.35 }).observe(root);
}
