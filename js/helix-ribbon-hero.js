// Sarmal şerit girişi (Helix Ribbon Hero). Kaynak: kullanıcının gönderdiği React bileşeni (kedhareswer, 21st.dev); React'siz çevrildi.
// Düz renk zeminde iki satırlık başlık gelir. Kaydırınca satırlar iki yana ayrılır, işlerden oluşan bir şerit sarmal
// çizerek ekranın altından yükselir, dönerek geçer ve gider. Ardından sayfa bir sonraki bölüme (buzlu dosya) akar.
// Uyarlama: gömülü Inter + ikinci satırda vurgu fontu (TAN Meringue), dikey işler için kart oranı, kırpılarak (cover)
// yerleşen görseller, başlığın yanında imza işareti, alt başlık, ikinci satırda daktilo döngüsü, 4 px grid.
//
// Kullanım: mountHelixRibbonHero(section, { greeting, name, subtitle, projects: [{ src, title }], ... })

const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
const seg = (p, a, b) => clamp01((p - a) / (b - a));
const easeInOut = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeSine = t => 0.5 - 0.5 * Math.cos(Math.PI * t);
const sleep = ms => new Promise(r => setTimeout(r, ms));

// Hikâyenin kaydırma aralıkları, sabitlenmiş bölüm boyunca 0–1.
const PHASE = { bio: [0, 0.06], split: [0.08, 0.4], helix: [0.02, 0.97], calmOut: [0.04, 0.2] };
const HELIX = { perTurn: 7, slices: 4, pitch: 1.34, tiltZ: -17, tiltX: -9 };

const headline = p => { const t = easeInOut(seg(p, PHASE.split[0], PHASE.split[1])); return { l1: t, l2: -t, gone: t >= 1 }; };
const helixAt = p => { const t = seg(p, PHASE.helix[0], PHASE.helix[1]); return { rise: easeSine(t) * 0.35 + t * 0.65, spin: -0.85 * Math.PI + t * 2.1 * Math.PI, t }; };
const px = v => v.toFixed(2) + 'px';

const h = (tag, cls, attrs = {}) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
};

// Bir satırın fontu için büyük harf yüksekliği ve line-height: 1 kutusunda taban çizgisi, yazı boyutunun oranı olarak.
function metrics(el) {
  const cs = getComputedStyle(el);
  const ctx = document.createElement('canvas').getContext('2d');
  ctx.font = `${cs.fontWeight} 100px ${cs.fontFamily}`;
  const cap = ctx.measureText('H').actualBoundingBoxAscent / 100;
  const probe = h('span');
  probe.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
  el.append(probe);
  const base = probe.offsetTop / 100;
  probe.remove();
  return { cap: cap || 0.727, base: base || 0.864 };
}

export function mountHelixRibbonHero(root, {
  height = '100svh',
  screens = 4,
  greeting = 'Dijital Tasarımda',
  name = 'Yeni Çağ.',
  subtitle = '',
  portrait,
  portraitAlt = '',
  portraitRatio = 1,     // imza görselinin genişlik / yükseklik oranı
  projects = [],
  bio = '',
  scrollHint = 'Aşağı kaydırın',
  cardRatio = 1 / 1.5,   // kart yüksekliği / genişliği; dikey işler için > 1
  cardWidth = 0.4,       // kart genişliği, sahne ölçüsünün oranı
  waitFor = null,        // verilirse giriş bu Promise çözülünce oynar (örneğin logo girişi bitince)
} = {}) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ribbon = projects.slice(0, 12).reverse();
  const S = HELIX.slices;

  root.classList.add('hrh-root');
  root.style.height = `calc(${height} * ${screens + 1})`;

  // ---- işaretleme ----
  const stage = h('div', 'hrh-stage'); stage.style.height = height;
  const view = h('div', 'hrh-view');
  const scene = h('div', 'hrh-scene');
  let delay = 0.08;
  const letters = (el, text) => {
    for (const c of text) {
      const s = h('span', 'hrh-ch');
      s.style.animationDelay = `${delay.toFixed(3)}s`;
      delay += 0.045;
      if (c === ' ') { s.style.width = '0.24em'; } else s.textContent = c;
      el.append(s);
    }
  };
  const l1 = h('h1', 'hrh-line', { 'aria-label': `${greeting} ${name}` });
  const words = greeting.split(' ');
  const lead = h('span', 'hrh-lead');
  letters(lead, words[0] + ' ');
  l1.append(lead);
  letters(l1, words.slice(1).join(' '));
  const port = h('div', 'hrh-port');
  if (portrait) port.append(h('img', '', { src: portrait, alt: portraitAlt, draggable: 'false' }));
  const l2 = h('div', 'hrh-line hrh-accent', { 'aria-hidden': 'true' });
  delay = 0.3;
  letters(l2, name);
  const sub = h('p', 'hrh-sub'); sub.textContent = subtitle;
  const group = h('div', 'hrh-group', { 'aria-hidden': 'true' }); group.style.visibility = 'hidden';
  const screw = h('div', 'hrh-screw');
  for (const pr of ribbon) for (let j = 0; j < S * 2; j++) {
    const sl = h('div', 'hrh-slice');
    sl.style.backgroundImage = `url(${JSON.stringify(pr.src)})`;
    screw.append(sl);
  }
  group.append(screw);
  scene.append(l1, port, l2, sub, group);
  view.append(scene);

  const foot = h('div', 'hrh-foot');
  const bioEl = h('p', 'hrh-bio hrh-fade'); bioEl.textContent = bio;
  const hint = h('span', 'hrh-hint hrh-fade'); hint.textContent = scrollHint;
  foot.append(bioEl, hint);

  stage.append(view, foot);
  root.append(stage);

  const slices = [...screw.children];
  const n = ribbon.length;

  // Görsellerin oranı: şeritte kırpılarak (cover) yerleşsinler diye bilinmeli.
  const aspect = ribbon.map(() => 1);
  ribbon.forEach((pr, i) => { const im = new Image(); im.onload = () => { aspect[i] = im.naturalWidth / im.naturalHeight; if (started) layout(); }; im.src = pr.src; });

  // ---- yerleşim; boyut değişince ve fontlar gelince yeniden ----
  const L = { zBack: 0, W: 0, H: 0, R: 0, cw: 0, ch: 0, pitch: 0, dTheta: 0, persp: 0 };
  function layout() {
    const W = stage.clientWidth, H = stage.clientHeight;
    if (!W || !H) return;
    L.W = W; L.H = H;
    const mobile = W < 720;

    // sarmal
    const U = Math.max(Math.min(W, H * 1.6), H * 0.62);
    L.cw = U * cardWidth;
    L.ch = L.cw * cardRatio;
    L.dTheta = (Math.PI * 2) / HELIX.perTurn;
    L.R = L.cw / L.dTheta;
    L.pitch = L.ch * HELIX.pitch;
    L.persp = U * 1.05;
    view.style.perspective = px(L.persp);
    const sw = 2 * L.R * Math.sin(L.dTheta / S / 2);
    const dy = (L.pitch * (L.dTheta / S)) / (Math.PI * 2);
    const skew = (Math.atan2(dy, sw) * 180) / Math.PI;
    // Her dilimin iki yüzü var ve ikisi de okunur: arka yüz döndürülüp aynadaki parçayı gösterir.
    for (let k = 0; k < slices.length; k++) {
      const back = k % 2;
      const i = Math.floor(k / (2 * S));
      const j = Math.floor(k / 2) % S;
      const a = i * L.dTheta + (j + 0.5) * (L.dTheta / S);
      const y = -(L.pitch * a) / (Math.PI * 2);
      const el = slices[k];
      const cardW = sw * S, ar = aspect[i];
      const bw = Math.max(cardW, L.ch * ar), bh = bw / ar;
      const ox = (cardW - bw) / 2, oy = (L.ch - bh) / 2;
      el.style.width = px(sw + 2);
      el.style.height = px(L.ch);
      el.style.backgroundSize = `${px(bw)} ${px(bh)}`;
      el.style.backgroundPosition = `${px(1 + ox - (back ? S - 1 - j : j) * sw)} ${px(oy)}`;
      el.style.transform = `rotateY(${((a * 180) / Math.PI).toFixed(3)}deg) translate3d(${px(-sw / 2 - 1)},${px(y - L.ch / 2 + dy / 2)},${px(L.R)}) skewY(${(-skew).toFixed(3)}deg)` +
        (back ? ` translateX(${px(sw + 2)}) rotateY(180deg)` : '');
    }

    // Başlık: 100 px'te ölçülür, sonra sığdırılır. Derinliği 0'da durur, perspektif onu ölçeklemez ve yazı net kalır.
    // Şerit geriye itilir (zBack); yakın kartlar yine başlığın önünden geçer.
    L.zBack = -L.R * 0.55;
    l1.style.fontSize = l2.style.fontSize = '100px';
    const m1 = metrics(l1), m2 = metrics(l2);
    const w1 = l1.offsetWidth;
    // Vurgu fontunun büyük harfleri Inter'den iri: ikinci satır, büyük harfi birinciden %20 yüksek olacak kadar ölçeklenir.
    const k2 = Math.min(1, (m1.cap * 1.2) / m2.cap);
    const w2 = l2.offsetWidth * k2;
    m2.cap *= k2; m2.base *= k2;
    const o2 = lead.offsetWidth / 100;
    const pw = portrait ? m1.cap * portraitRatio : 0;
    const gap = portrait ? 0.08 : 0;
    const lg = m1.cap * 0.44;               // alt uzantılar (j, g, ç) için satır arası
    const subGap = m2.cap * 0.5, subH = subtitle ? 0.2 : 0;
    const bw = Math.max(w1 / 100 + gap + pw, o2 + w2 / 100);
    const bh = m1.cap + lg + m2.cap + (subtitle ? subGap + subH : 0);
    const f = Math.min((mobile ? 0.9 : 0.68) * W / bw, (mobile ? 0.34 : 0.4) * H / bh);
    const left = -(bw * f) / 2 + (mobile ? 0 : W * 0.015);
    const topY = H * (mobile ? -0.06 : -0.04) - (bh * f) / 2;
    const place = (el, x, capTop, m) => {
      el.style.fontSize = px(f);
      el.dataset.x = String(x);
      el.dataset.y = String(capTop - m.base * f + m.cap * f);
    };
    const top2 = topY + (m1.cap + lg) * f;
    place(l1, left, topY, m1);
    place(l2, left + o2 * f, top2, m2);
    l2.style.fontSize = px(f * k2);
    port.style.width = px(pw * f);
    port.style.height = px(m1.cap * f);
    port.dataset.x = String(left + (w1 / 100 + gap) * f);
    port.dataset.y = String(topY);
    // Alt başlık ikinci satırın hizasında; telefonda satıra sığsın diye birinci satırın hizasına alınır.
    sub.style.fontSize = px(mobile ? 16 : Math.max(16, Math.round((f * 0.16) / 4) * 4));
    sub.dataset.x = String(mobile ? left : left + o2 * f);
    sub.dataset.y = String(top2 + (m2.cap + subGap) * f);
    draw(true);
  }

  // ---- her kare ----
  let cur = 0, goal = 0;
  const shade = new Float32Array(slices.length).fill(-1);
  function draw(force) {
    const p = cur, { W, H } = L;
    if (!W) return;

    const hd = headline(p);
    const out = reduced ? 1 - seg(p, PHASE.calmOut[0], PHASE.calmOut[1]) : 1;
    const shift = W * 0.95;
    const setHead = (el, dx) => {
      const x = Number(el.dataset.x) + dx, y = Number(el.dataset.y);
      el.style.transform = `translate3d(${px(Math.round(x))},${px(Math.round(y))},0)`;
      el.style.opacity = reduced ? String(out) : hd.gone ? '0' : '1';
    };
    setHead(l1, reduced ? 0 : hd.l1 * shift);
    setHead(port, reduced ? 0 : hd.l1 * shift);
    setHead(l2, reduced ? 0 : hd.l2 * shift);
    setHead(sub, reduced ? 0 : hd.l2 * shift);
    const bioT = reduced ? 1 - out : seg(p, PHASE.bio[0], PHASE.bio[1]);
    foot.style.opacity = String(1 - bioT);
    foot.style.transform = `translateY(${px(bioT * 40)})`;

    const hx = helixAt(p);
    if (reduced || hx.t <= 0 || hx.t >= 1) group.style.visibility = 'hidden';
    else {
      group.style.visibility = 'visible';
      const span = (L.pitch * ((n - 1) * L.dTheta)) / (Math.PI * 2);
      const reach = H / 2 + span / 2 + L.ch * 1.6;
      const rise = reach - hx.rise * 2 * reach;
      const phi = hx.spin;
      const screwY = -(L.pitch * phi) / (Math.PI * 2);
      const centre = -(span / 2) + screwY;
      group.style.transform = `translate3d(${px(-W * 0.04)},${px(rise - centre)},${px(L.zBack)}) rotateZ(${HELIX.tiltZ}deg) rotateX(${HELIX.tiltX}deg)`;
      screw.style.transform = `rotateY(${((phi * 180) / Math.PI).toFixed(3)}deg) translateY(${px(screwY)})`;
      for (let k = 0; k < slices.length; k++) {
        const i = Math.floor(k / (2 * S)), j = Math.floor(k / 2) % S;
        const a = i * L.dTheta + (j + 0.5) * (L.dTheta / S) + phi;
        const c = k % 2 ? -Math.cos(a) : Math.cos(a);
        if (c < -0.05) continue;
        const b = 0.66 + 0.34 * Math.max(0, c);
        if (force || Math.abs(b - shade[k]) > 0.015) { shade[k] = b; slices[k].style.filter = `brightness(${b.toFixed(3)})`; }
      }
    }
  }

  // ---- "Yeni Çağ." daktilo döngüsü: yazılır, bekler, kısa bir kayma (glitch) ile silinir, yeniden yazılır ----
  // Harfler visibility ile gizlenir, satırın genişliği hiç değişmez. İmleç sıfır genişlikte bir öğedir.
  const caret = h('span', 'hrh-caret');
  async function typeLoop() {
    const ch = [...l2.querySelectorAll('.hrh-ch')];
    const set = k => {
      ch.forEach((c, i) => c.classList.toggle('hrh-off', i >= k));
      if (k) ch[k - 1].after(caret); else l2.prepend(caret);
    };
    l2.append(caret);
    await sleep(4200);
    for (;;) {
      l2.classList.add('hrh-glitch');
      await sleep(360);
      l2.classList.remove('hrh-glitch');
      l2.classList.add('hrh-typing');
      for (let k = ch.length; k >= 0; k--) { set(k); await sleep(44); }
      await sleep(520);
      for (let k = 1; k <= ch.length; k++) { set(k); await sleep(96 + Math.random() * 64); }
      l2.classList.remove('hrh-typing');
      await sleep(5200);
    }
  }

  // ---- kaydırma ve döngü; bölüm ekran dışındayken uyur ----
  const target = () => {
    const r = root.getBoundingClientRect();
    const run = r.height - stage.offsetHeight;
    return run > 0 ? clamp01(-r.top / run) : 0;
  };
  let raf = 0, last = performance.now(), visible = false;
  const tick = now => {
    const dt = Math.min(64, now - last);
    last = now;
    goal = target();
    if (reduced) cur = goal;
    else {
      cur += (goal - cur) * (1 - Math.exp(-dt / 110));
      if (Math.abs(goal - cur) < 0.00005) cur = goal;
    }
    draw();
    raf = visible ? requestAnimationFrame(tick) : 0;
  };
  const io = new IntersectionObserver(es => {
    visible = es[es.length - 1].isIntersecting;
    if (visible && !raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
  });
  // Giriş (harflerin yükselişi) bölüm ekranın üçte birine gelince bir kez oynar; sayfa başka bir bölümle başladığı için kaçmaz.
  const intro = new IntersectionObserver(async es => {
    if (!es.some(e => e.isIntersecting)) return;
    intro.disconnect();
    await waitFor;
    root.dataset.ready = 'true';
    setTimeout(() => root.classList.add('hrh-done'), 1600);
    if (!reduced) typeLoop();
  }, { rootMargin: '0px 0px -33% 0px' });

  // Yüzler gelince (en geç 2,5 sn) yerleş; başlık bir kez ölçülür.
  let started = false;
  const go = () => {
    if (started) return;
    started = true;
    io.observe(root);
    intro.observe(root);
    new ResizeObserver(() => layout()).observe(stage);
    layout();
    cur = target();
    draw(true);
  };
  setTimeout(go, 2500);
  Promise.all([document.fonts.load('700 100px Inter'), document.fonts.load('400 100px "TAN Meringue"', 'Çğ')])
    .catch(() => {}).then(go);
}
