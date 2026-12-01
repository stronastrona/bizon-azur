// Plomien NAXER: dookola obrysu elementu z klasa .fire-ring rysowana jest jedna
// linia z jezykami ognia (canvas), ktore falują i migoca. Nic sie nie rozmywa -
// to ma wygladac jak plonacy obrys, a nie poswiata. Elementy pojawiajace sie
// pozniej (np. strzalka dodawana przez nav.js, karta odkrywana po wczytaniu
// danych) sa wykrywane automatycznie.

const COLOR_LINE = '#4a78ff';
const COLOR_INNER = '#cfe0ff';
const COLOR_GLOW = 'rgba(40, 80, 255, 0.85)';
const COLOR_FILL = 'rgba(30, 64, 230, 0.22)';

const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function rand(seed) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

// Punkty obrysu zaokraglonego prostokata (zgodnie z ruchem wskazowek zegara):
// pozycja, normalna na zewnatrz, styczna i dlugosc luku od startu.
function buildBase(W, H, r, step) {
  const pts = [];
  let s = 0;
  const add = (x, y, nx, ny, tx, ty) => { pts.push({ x, y, nx, ny, tx, ty, s }); };
  const line = (x0, y0, x1, y1, nx, ny, tx, ty) => {
    const len = Math.hypot(x1 - x0, y1 - y0);
    const n = Math.max(1, Math.ceil(len / step));
    for (let i = 0; i < n; i++) {
      const k = i / n;
      add(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, nx, ny, tx, ty);
      s += len / n;
    }
  };
  const arc = (cx, cy, a0) => {
    const len = (Math.PI / 2) * r;
    const n = Math.max(1, Math.ceil(len / step));
    for (let i = 0; i < n; i++) {
      const a = a0 + (Math.PI / 2) * (i / n);
      const c = Math.cos(a), sn = Math.sin(a);
      add(cx + r * c, cy + r * sn, c, sn, -sn, c);
      s += len / n;
    }
  };
  line(r, 0, W - r, 0, 0, -1, 1, 0);
  arc(W - r, r, -Math.PI / 2);
  line(W, r, W, H - r, 1, 0, 0, 1);
  arc(W - r, H - r, 0);
  line(W - r, H, r, H, 0, 1, -1, 0);
  arc(r, H - r, Math.PI / 2);
  line(0, H - r, 0, r, -1, 0, 0, -1);
  arc(r, r, Math.PI);
  return { pts, perimeter: s };
}

const instances = [];

function attach(el) {
  const isCircle = el.classList.contains('nav-flame');
  const amp = isCircle ? 11 : 40;
  const bigSpacing = isCircle ? 26 : 52;
  const pad = Math.ceil(amp * 1.5) + 6;
  const step = isCircle ? 1.5 : 2.5;

  const canvas = document.createElement('canvas');
  canvas.className = 'fire-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  el.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  const inst = { el, canvas, ctx, amp, pad, W: 0, H: 0, base: null, tongues: [], tick: null };

  function layout() {
    const W = el.offsetWidth, H = el.offsetHeight;
    if (!W || !H) { inst.W = 0; return; }
    const dpr = window.devicePixelRatio || 1;
    const bw = el.clientLeft || 0;
    canvas.style.left = -(pad + bw) + 'px';
    canvas.style.top = -(pad + bw) + 'px';
    canvas.style.width = (W + pad * 2) + 'px';
    canvas.style.height = (H + pad * 2) + 'px';
    canvas.width = Math.round((W + pad * 2) * dpr);
    canvas.height = Math.round((H + pad * 2) * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    let r = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
    r = Math.max(1, Math.min(r, W / 2, H / 2));
    inst.W = W; inst.H = H;
    inst.base = buildBase(W, H, r, step);
    // duze jezyki ognia + mniejsze pomiedzy nimi (jak w prawdziwym plomieniu)
    inst.tongues = [];
    const groups = [
      { spacing: bigSpacing, widthK: 0.95, hScale: 1, speed: 1, seed: 0 },
      { spacing: bigSpacing / 2.4, widthK: 1, hScale: 0.4, speed: 1.6, seed: 100 },
    ];
    for (const gr of groups) {
      const n = Math.max(3, Math.round(inst.base.perimeter / gr.spacing));
      const sp = inst.base.perimeter / n;
      for (let k = 0; k < n; k++) {
        const q = gr.seed + k;
        inst.tongues.push({
          c: (k + 0.5) * sp,
          sp,
          w: sp * gr.widthK * (0.85 + rand(q + 1) * 0.3),
          hs: gr.hScale,
          a: (2.2 + rand(q + 7) * 2.2) * gr.speed,
          b: (4.2 + rand(q + 13) * 2.8) * gr.speed,
          pa: rand(q + 19) * 6.28,
          pb: rand(q + 29) * 6.28,
          da: 0.8 + rand(q + 41) * 1.2,
          pd: rand(q + 53) * 6.28,
        });
      }
    }
  }

  function frame(t) {
    if (!inst.W) return;
    const { pts, perimeter } = inst.base;
    const tg = inst.tongues;
    const n = pts.length;
    const hs = new Array(n);
    const heights = tg.map((g) => {
      const f = 0.5 + 0.5 * (0.6 * Math.sin(t * g.a + g.pa) + 0.4 * Math.sin(t * g.b + g.pb));
      return amp * g.hs * (0.3 + 0.7 * f);
    });
    const centers = tg.map((g) => g.c + Math.sin(t * g.da + g.pd) * g.sp * 0.25);
    for (let i = 0; i < n; i++) {
      const s = pts[i].s;
      let best = 0;
      for (let k = 0; k < tg.length; k++) {
        let d = Math.abs(s - centers[k]);
        d = Math.min(d, perimeter - d);
        const u = d / tg[k].w;
        if (u < 1) {
          const v = Math.pow(1 - u, 1.8) * heights[k];
          if (v > best) best = v;
        }
      }
      hs[i] = Math.max(best, amp * 0.1);
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.translate(pad, pad);

    const flamePath = (scale) => {
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const p = pts[i];
        const h = hs[i] * scale;
        // plomien ucieka na zewnatrz, ale z przechylem ku gorze;
        // przy tym lekko "chwieje sie" na boki
        const sway = Math.sin(t * 1.6 + p.s * 0.02) * 0.45 * h;
        const x = p.x + p.nx * 0.9 * h + p.tx * sway;
        const y = p.y + (p.ny - 0.35) * h + p.ty * sway;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
    };

    // delikatne wypelnienie miedzy obrysem a koncami jezykow
    flamePath(1);
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < n; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.fillStyle = COLOR_FILL;
    ctx.fill('evenodd');

    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    flamePath(1);
    ctx.shadowColor = COLOR_GLOW;
    ctx.shadowBlur = isCircle ? 5 : 8;
    ctx.strokeStyle = COLOR_LINE;
    ctx.lineWidth = isCircle ? 1.6 : 2.2;
    ctx.stroke();

    flamePath(0.55);
    ctx.shadowBlur = 0;
    ctx.strokeStyle = COLOR_INNER;
    ctx.lineWidth = isCircle ? 1 : 1.3;
    ctx.globalAlpha = 0.85;
    ctx.stroke();

    ctx.restore();
  }

  inst.tick = frame;
  layout();
  new ResizeObserver(() => { layout(); if (reduceMotion) frame(0); }).observe(el);
  if (reduceMotion) frame(0);
  instances.push(inst);
}

const attached = new WeakSet();
function scan() {
  document.querySelectorAll('.fire-ring').forEach((el) => {
    if (!attached.has(el)) { attached.add(el); attach(el); }
  });
}

function loop(ms) {
  const t = ms / 1000;
  for (const inst of instances) inst.tick(t);
  requestAnimationFrame(loop);
}

scan();
new MutationObserver(scan).observe(document.documentElement, { childList: true, subtree: true });
if (!reduceMotion) requestAnimationFrame(loop);
