// Site başlığı: solda imza logosu, sağda "Proje başlat" ve menü düğmesi; düğme tam ekran menüyü açar.
// Tam ekran menü: kullanıcının gönderdiği ekran kaydındaki yapı (büyük bağlantı listesi, solda iletişim, altta sosyal,
//   sağ altta üzerine gelinen bağlantının görseli).
//
// Kullanım: mountSiteNav(header, { brand, items: [{ id, label, href, image }], cta, contact, social })

const h = (tag, cls, attrs = {}) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
};

export function mountSiteNav(header, { brand, items = [], cta, contact = [], social = [] }) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  header.classList.add('sn');

  // ---- başlık çubuğu ----
  const brandA = h('a', 'sn-brand', { href: '#', 'aria-label': brand.label });
  brandA.append(h('img', '', { src: brand.logo, alt: '' }));

  const right = h('div', 'sn-right');
  if (cta) { const a = h('a', 'sn-cta', { href: cta.href }); a.textContent = cta.label; right.append(a); }
  const burger = h('button', 'sn-round sn-burger', { type: 'button', 'aria-expanded': 'false', 'aria-controls': 'sn-menu', 'aria-label': 'Menüyü aç' });
  burger.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h16M4 16h16"/></svg>';
  right.append(burger);
  header.append(brandA, right);

  // ---- tam ekran menü ----
  const menu = h('div', 'sn-menu', { id: 'sn-menu', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Menü', hidden: '' });
  const top = h('div', 'sn-menu-top');
  const mBrand = brandA.cloneNode(true);
  const close = h('button', 'sn-round sn-close', { type: 'button', 'aria-label': 'Menüyü kapat' });
  close.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  top.append(mBrand, close);

  const body = h('div', 'sn-menu-body');
  const info = h('div', 'sn-info');
  for (const c of contact) {
    const block = h('div', 'sn-block');
    const lab = h('p', 'sn-label'); lab.textContent = c.label;
    const a = h('a', 'sn-arrow', { href: c.href }); a.textContent = c.text;
    block.append(lab, a);
    info.append(block);
  }
  const navBox = h('nav', 'sn-menu-nav', { 'aria-label': 'Menü bağlantıları' });
  const navLab = h('p', 'sn-label'); navLab.textContent = 'Menü';
  const ul = h('ul', 'sn-menu-list');
  const mLinks = items.map((it, i) => {
    const li = h('li');
    const a = h('a', '', { href: it.href, 'data-i': String(i) });
    a.style.setProperty('--i', String(i));
    const s = h('span'); s.textContent = it.label;
    a.append(s);
    li.append(a);
    ul.append(li);
    return a;
  });
  navBox.append(navLab, ul);
  const pic = h('div', 'sn-pic', { 'aria-hidden': 'true' });
  const pics = items.map((it, i) => { const im = h('img', i ? '' : 'on', { src: it.image, alt: '', loading: 'lazy' }); pic.append(im); return im; });
  body.append(info, navBox, pic);

  const foot = h('div', 'sn-menu-foot');
  const soc = h('div', 'sn-social');
  for (const s of social) { const a = h('a', 'sn-arrow', { href: s.href, target: '_blank', rel: 'noopener' }); a.textContent = s.label; soc.append(a); }
  const copy = h('p', 'sn-copy'); copy.textContent = 'arte.7 © 2026';
  foot.append(soc, copy);
  menu.append(top, body, foot);
  document.body.append(menu);

  const showPic = i => { pics.forEach((im, k) => im.classList.toggle('on', k === i)); mLinks.forEach((a, k) => a.classList.toggle('on', k === i)); };
  mLinks.forEach((a, i) => { a.addEventListener('pointerenter', () => showPic(i)); a.addEventListener('focus', () => showPic(i)); });

  let lastFocus = null;
  const focusables = () => [...menu.querySelectorAll('a, button')];
  const open = () => {
    lastFocus = document.activeElement;
    menu.hidden = false;
    document.documentElement.classList.add('sn-lock');
    burger.setAttribute('aria-expanded', 'true');
    showPic(Math.max(0, items.findIndex(it => it.id === activeId)));
    requestAnimationFrame(() => { menu.classList.add('open'); close.focus(); });
  };
  const shut = (restore = true) => {
    menu.classList.remove('open');
    burger.setAttribute('aria-expanded', 'false');
    document.documentElement.classList.remove('sn-lock');
    setTimeout(() => { if (!menu.classList.contains('open')) menu.hidden = true; }, reduced ? 0 : 480);
    if (restore) lastFocus?.focus();
  };
  burger.addEventListener('click', open);
  close.addEventListener('click', () => shut());
  menu.addEventListener('click', e => { if (e.target.closest('.sn-menu-list a, .sn-brand')) shut(false); });
  document.addEventListener('keydown', e => {
    if (menu.hidden) return;
    if (e.key === 'Escape') shut();
    // Odak menünün içinde kalır.
    if (e.key === 'Tab') {
      const f = focusables(), first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  // Sayfa kayınca başlık hafif bir gölge alır, içerik altından okunaklı geçer.
  const onScroll = () => header.classList.toggle('sn-scrolled', scrollY > 8);
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}
