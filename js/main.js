const menu = document.querySelector('.menu');
const nav = document.querySelector('#nav');
const expanded = () => menu.getAttribute('aria-expanded') === 'true';

menu.addEventListener('click', () => menu.setAttribute('aria-expanded', !expanded()));
document.addEventListener('click', event => {
  if (!menu.contains(event.target)) menu.setAttribute('aria-expanded', 'false');
});
document.addEventListener('focusin', event => {
  if (!nav.contains(event.target) && event.target !== menu) menu.setAttribute('aria-expanded', 'false');
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && expanded()) {
    menu.setAttribute('aria-expanded', 'false');
    menu.focus();
  }
});
document.querySelectorAll('.social [aria-disabled]').forEach(link => {
  link.addEventListener('click', event => event.preventDefault());
});

const fan = document.querySelector('.fan');
const cards = [...fan.children];
const controls = document.querySelector('.controls');
const counter = controls.querySelector('output');
const dialog = document.querySelector('dialog');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const count = cards.length;
const grid = value => Math.round(value / 4) * 4;
let selected = 7;
let position = selected;
let frame;
let previousTime = 0;

fan.classList.add('ready');
function draw(time) {
  frame = null;
  const top = fan.getBoundingClientRect().top;
  const width = cards[0].offsetWidth;
  const halfWidth = fan.clientWidth / 2;
  const progress = Math.max(0, Math.min(1, 1 - top / window.innerHeight));
  const motion = reduced.matches ? 0 : progress - .5;
  const delta = selected - position;
  const elapsed = Math.min(48, time - previousTime);
  previousTime = time;
  if (reduced.matches || Math.abs(delta) < .005) position = selected;
  else {
    position += delta * (1 - Math.exp(-elapsed / 96));
    schedule();
  }

  cards.forEach((card, index) => {
    // En yakındaki kartı öne al, dizinin sonunu başına bağla.
    const d = index - position - count * Math.round((index - position) / count);
    const distance = Math.abs(d);
    const x = grid(width * d * (.78 + motion * .2));
    const y = grid(width * distance ** 1.6 * (.12 - motion * .08));
    card.style.setProperty('--x', x + 'px');
    card.style.setProperty('--y', y + 'px');
    card.style.setProperty('--z', grid(-distance * 64) + 'px');
    card.style.setProperty('--tilt', d * (8 - motion * 6) + 'deg');
    card.style.setProperty('--turn', -d * 8 + 'deg');
    card.style.zIndex = Math.round(80 - distance * 10);
    card.inert = Math.abs(x) > halfWidth + width * .4 || distance > 3;
  });
}
function schedule() {
  if (!frame) frame = requestAnimationFrame(draw);
}
function move(step) {
  selected += step;
  const index = ((selected % count) + count) % count;
  counter.textContent = String(index + 1).padStart(2, '0') + ' / ' + count;
  schedule();
}
controls.firstElementChild.onclick = () => move(-1);
controls.lastElementChild.onclick = () => move(1);
window.addEventListener('resize', schedule);
window.addEventListener('scroll', schedule, { passive: true });
reduced.addEventListener('change', schedule);
move(0);

cards.forEach(card => {
  card.addEventListener('click', event => {
    event.preventDefault();
    dialog.querySelector('.preview').replaceChildren(card.firstChild.cloneNode());
    dialog.showModal();
  });
});
dialog.addEventListener('click', event => {
  if (event.target === dialog || event.target.closest('button')) dialog.close();
});
