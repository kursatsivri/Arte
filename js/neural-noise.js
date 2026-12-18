// Nöral parazit: hero'nun arkasında damar ya da sinir ağı gibi kıvrılan ince ışık desenleri. İmlecin (telefonda
// parmağın) yakınında desen canlanır. Kaynak: kullanıcının gönderdiği React "NeuralNoise" bileşeni; React'siz
// çevrildi. Farklar: tam ekrana sabitlenmez, verilen kutuyu doldurur; yalnızca kutu ekrandayken çizilir;
// hareketi azaltma ayarında tek bir kare çizilir.
//
// Kullanım: mountNeuralNoise(kutu, { color: [r, g, b] (0–1), speed })

const VS = `
attribute vec2 a_position;
varying vec2 vUv;
void main() { vUv = 0.5 * (a_position + 1.0); gl_Position = vec4(a_position, 0.0, 1.0); }`;

const FS = `
precision mediump float;
varying vec2 vUv;
uniform float u_time, u_ratio, u_speed;
uniform vec2 u_pointer;
uniform vec3 u_color;
vec2 rotate(vec2 uv, float th) { return mat2(cos(th), sin(th), -sin(th), cos(th)) * uv; }
float neuro_shape(vec2 uv, float t, float p) {
  vec2 sine_acc = vec2(0.0), res = vec2(0.0);
  float scale = 8.0;
  for (int j = 0; j < 15; j++) {
    uv = rotate(uv, 1.0);
    sine_acc = rotate(sine_acc, 1.0);
    vec2 layer = uv * scale + float(j) + sine_acc - t;
    sine_acc += sin(layer) + 2.4 * p;
    res += (0.5 + 0.5 * cos(layer)) / scale;
    scale *= 1.2;
  }
  return res.x + res.y;
}
void main() {
  vec2 uv = 0.5 * vUv;
  uv.x *= u_ratio;
  vec2 pointer = vUv - u_pointer;
  pointer.x *= u_ratio;
  float p = clamp(length(pointer), 0.0, 1.0);
  p = 0.5 * pow(1.0 - p, 2.0);
  float noise = neuro_shape(uv, u_speed * u_time, p);
  noise = 1.2 * pow(noise, 3.0);
  noise += pow(noise, 10.0);
  noise = max(0.0, noise - 0.5);
  noise *= (1.0 - length(vUv - 0.5));
  gl_FragColor = vec4(u_color * noise, noise);
}`;

export function mountNeuralNoise(host, { color = [0.24, 0.35, 1.0], speed = 0.001 } = {}) {
  const canvas = document.createElement('canvas');
  canvas.className = 'nn-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  host.prepend(canvas);
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) { canvas.remove(); return null; }

  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { canvas.remove(); return null; }
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'a_position');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = n => gl.getUniformLocation(prog, n);
  const uTime = U('u_time'), uRatio = U('u_ratio'), uPointer = U('u_pointer');
  gl.uniform3f(U('u_color'), color[0], color[1], color[2]);
  gl.uniform1f(U('u_speed'), speed);

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // İmleç kutuya göre 0–1; başlangıçta ortanın biraz altında durur.
  const ptr = { x: 0.5, y: 0.4, tx: 0.5, ty: 0.4 };
  let raf = 0, visible = false;

  const resize = () => {
    // ponytail: devicePixelRatio 1,5 ile sınırlı; desen yumuşak, tam çözünürlüğe gerek yok.
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    canvas.width = Math.max(1, Math.round(host.clientWidth * dpr));
    canvas.height = Math.max(1, Math.round(host.clientHeight * dpr));
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform1f(uRatio, canvas.width / canvas.height);
    if (!raf) draw(performance.now());
  };
  const draw = now => {
    ptr.x += (ptr.tx - ptr.x) * 0.08;
    ptr.y += (ptr.ty - ptr.y) * 0.08;
    gl.uniform1f(uTime, reduced ? 20000 : now);
    gl.uniform2f(uPointer, ptr.x, ptr.y);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  const tick = now => { draw(now); raf = visible && !reduced ? requestAnimationFrame(tick) : 0; };

  const onMove = (x, y) => {
    const r = host.getBoundingClientRect();
    ptr.tx = (x - r.left) / r.width;
    ptr.ty = 1 - (y - r.top) / r.height;
  };
  addEventListener('pointermove', e => onMove(e.clientX, e.clientY), { passive: true });
  addEventListener('touchmove', e => { const t = e.touches[0]; if (t) onMove(t.clientX, t.clientY); }, { passive: true });

  new ResizeObserver(resize).observe(host);
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && !raf && !reduced) raf = requestAnimationFrame(tick);
  }).observe(host);
  resize();
  return canvas;
}
