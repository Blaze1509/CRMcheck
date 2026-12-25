/* CallFlow scroll story (see story.css). Time-based intro when the chapter comes into view, then one
   scroll progress value drives the cards and the process text.
   Uses GSAP's ScrollTrigger for progress and pinning, so it rides on fx.js's ScrollSmoother when that is on. */
(() => {
  'use strict';
  const S = document.querySelector('.st');
  if (!S || !window.gsap || !window.ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const range = (v, a, b) => clamp((v - a) / (b - a));
  const eOut = (t) => 1 - (1 - t) ** 3;
  const eInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
  const backOut = (t, s = 1.15) => 1 + (s + 1) * (t - 1) ** 3 + s * (t - 1) ** 2;
  const bezier = (x1, y1, x2, y2) => (x) => { // cubic-bezier timing function
    if (x <= 0 || x >= 1) return clamp(x);
    let t = x;
    for (let i = 0; i < 8; i += 1) {
      const cx = 3 * x1 * t * (1 - t) ** 2 + 3 * x2 * t * t * (1 - t) + t ** 3 - x;
      const dx = 3 * x1 * (1 - t) ** 2 + 6 * (x2 - x1) * t * (1 - t) + 3 * (1 - x2) * t * t;
      if (Math.abs(cx) < 1e-5 || !dx) break;
      t = clamp(t - cx / dx);
    }
    return 3 * y1 * t * (1 - t) ** 2 + 3 * y2 * t * t * (1 - t) + t ** 3;
  };
  const eGlide = bezier(0.25, 0.75, 0.2, 1);
  const follow = (w, dt) => 1 - (1 - w) ** (dt / 16.67);

  /* ── pixel icons: send, call, repair, challan, customer, order, report ── */
  const PAL = { k: '#10182b', b: '#385cf4', w: '#ffffff', l: '#d7f36b' };
  const ICONS = [
    ['...kkkkkk', '....kbbbk', '.....kbbk', '....kbkbk', '...kbk.kk', '..kbk....', '.kbk.....', 'kbk......', 'kk.......'],
    ['.kk......', 'kbbk.....', 'kbbk.....', '.kbk.....', '.kbbk....', '..kbbk.kk', '...kbbkbk', '....kbbbk', '.....kkk.'],
    ['.....k.k.', '....kb.bk', '....kbbbk', '...kbbbk.', '..kbbk...', '.kbbk....', 'kbbk.....', 'kbk......', '.k.......'],
    ['.kkkkkk..', '.kwwwwkk.', '.kwbbwwkk', '.kwwwwwwk', '.kwbbbbwk', '.kwwwwwwk', '.kwbbbbwk', '.kwwwwwwk', '.kkkkkkkk'],
    ['...kkk...', '..kbbbk..', '..kbbbk..', '...kkk...', '..kkkkk..', '.kbbbbbk.', 'kbbbbbbbk', 'kbbbbbbbk', 'kkkkkkkkk'],
    ['kkkkkkkkk', 'klllklllk', 'kkkkkkkkk', 'kwwwkwwwk', 'kwwwkwwwk', 'kwwwwwwwk', 'kwwwwwwwk', 'kwwwwwwwk', 'kkkkkkkkk'],
    ['......kkk', '......klk', '...kkkklk', '...kbkklk', 'kkkkbkklk', 'kbkkbkklk', 'kbkkbkklk', 'kbkkbkklk', 'kkkkkkkkk'],
  ];
  const iconSvg = (rows) => {
    let r = '';
    rows.forEach((row, y) => [...row].forEach((c, x) => { if (PAL[c]) r += `<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${PAL[c]}"/>`; }));
    return `<svg viewBox="0 0 9 9" aria-hidden="true">${r}</svg>`;
  };

  /* ── cards: CallFlow screens on brand tiles ── */
  const CARDS = [ // [screen it was cropped from, tile, ink, label, tag, crop size %, x %, y %]
    ['04-customers', '#dfe7ff', '', 'Customers', '04', 230, 40, 2],
    ['05-sales-activity', '#f7cbb8', '', 'Sales visits', '05', 250, 42, 24],
    ['01-service-calls', '#d7f36b', '', 'Service calls', '01', 250, 44, 0.6],
    ['02-workshop', '#ffffff', '', 'Workshop', '02', 240, 44, 30],
    ['03-challans', '#d9edce', '', 'Challans', '03', 250, 40, 22],
    ['06-orders', '#10182b', '#fff', 'Orders', '06', 240, 46, 40],
    ['07-team-access', '#e8e3ff', '', 'Team access', '07', 250, 46, 20],
    ['08-engineer-performance', '#d7f36b', '', 'Engineers', '08', 230, 42, 6],
    ['02-workshop', '#f7cbb8', '', 'Repairs', '02', 300, 70, 46],
    ['06-orders', '#dfe7ff', '', 'Billing', '06', 300, 78, 56],
    ['01-service-calls', '#10182b', '#fff', 'Assignments', '01', 300, 70, 2],
    ['04-customers', '#ffffff', '', 'Follow-ups', '04', 300, 74, 6],
  ];
  const cardsEl = $('.st-cards', S);
  const cards = CARDS.map(([, bg, fg, label, tag], i) => {
    const el = document.createElement('div');
    el.className = 'st-card';
    el.style.cssText = `--bg:${bg};${fg ? `--fg:${fg};` : ''}--img:url(screenshots/cards/card-${String(i).padStart(2, '0')}.webp)`;
    el.innerHTML = `<b>${label}<small>${tag}</small></b><i></i>`;
    cardsEl.append(el);
    return { el, cur: null, tf: '', op: '' };
  });

  /* ── headline: characters + icons laid out as one centred group ── */
  const TEXT = 'Work in flow';
  const title = $('.st-title', S);
  const chars = [...TEXT].map((c) => {
    const el = document.createElement('span');
    el.className = 'st-ch';
    el.textContent = c;
    title.append(el);
    return { el, c, w: 0 };
  });
  const icons = ICONS.map((rows) => {
    const el = document.createElement('span');
    el.className = 'st-ic';
    el.innerHTML = iconSvg(rows);
    title.append(el);
    return el;
  });
  $('.st-chip', S).innerHTML = iconSvg(ICONS[0]); // the brand arrow, as a lime chip in the process line
  const LETTERS = chars.filter((c) => c.c !== ' ').length;
  const plane = $('.st-plane', S);

  /* ── sizes ── */
  let W = 0; let H = 0; let mobile = false; let cw = 200; let hfs = 100; let ic = 60; let u = 1;
  const measure = () => {
    W = innerWidth; H = innerHeight;
    mobile = W < 820 && W < H * 1.1;
    u = Math.min(W / 1440, H / 800);
    hfs = mobile ? Math.min(W * 0.12, H * 0.09) : Math.min(W * 0.074, H * 0.135);
    ic = hfs * 0.62;
    const pfs = mobile ? Math.min(W * 0.085, 40) : Math.min(W * 0.0335, H * 0.062);
    cw = mobile ? Math.min(W * 0.3, H * 0.2) : Math.min(W / 1440, H / 780) * 218;
    const r = document.documentElement.style;
    [['--u', u], ['--hfs', hfs], ['--ic', ic], ['--pfs', pfs]].forEach(([k, v]) => r.setProperty(k, `${v}px`));
    S.style.setProperty('--cw', cw.toFixed(2));
    chars.forEach((c) => { c.w = c.c === ' ' ? hfs * 0.26 : c.el.getBoundingClientRect().width; });
  };

  /* ── poses [x, y, rot, scale, opacity] ── */
  const step = (R) => 2 * Math.asin(Math.min(1, (1.05 * cw) / (2 * R))) * (180 / Math.PI);
  const rad = (d) => (d * Math.PI) / 180;
  const fan = (i) => {
    if (i > 5) return [W * 0.5, H * 1.4, 0, 1, 0];
    const R = mobile ? W * 1.35 : (1250 * W) / 1440;
    const th = (i - 2.5) * step(R);
    const cx = mobile ? W * 0.5 : W * 0.55; const cy = H * 0.86 + R;
    return [cx + R * Math.sin(rad(th)) - (mobile ? 0 : W * 0.02), cy - R * Math.cos(rad(th)) + (mobile ? cw * 0.2 : 0), th, 1, 1];
  };
  const SCATTER = [[0.08, 0.46, -20], [0.2, 0.86, -12], [0.8, 0.84, 14], [0.38, 1.04, -8], [0.92, 0.42, 16], [0.62, 1.04, 9]];
  const SCATTER_M = [[0.06, 0.6, -20], [0.45, 0.66, 12], [0.94, 0.6, 16], [0.22, 0.93, -14], [0.72, 0.96, 9], [0.5, 1.3, 0]];
  const scatter = (i) => {
    if (i > 5) return [W * 0.5, H * 1.4, 0, 1, 0];
    const [fx, fy, r] = (mobile ? SCATTER_M : SCATTER)[i];
    return [W * fx, H * (H < 500 && fy < 0.1 ? fy + 0.08 : fy), r, 1, 1];
  };
  const pile = (i) => [W * 0.5 + ((i % 3) - 1) * cw * 0.08, H * 0.62 + (((i * 7) % 5) - 2) * cw * 0.04, (i % 2 ? 1 : -1) * (4 + i * 1.3), 1, 1];
  const wheel = (i, rot) => {
    const R = mobile ? W * 1.2 : (900 * W) / 1440;
    const slot = (((i + rot) % 12) + 12) % 12 - 5.5;
    const a = slot * step(R);
    const cy = (mobile ? H * 0.76 : H * 0.82) + R;
    return [W * 0.5 + R * Math.sin(rad(a)), cy - R * Math.cos(rad(a)), a, 1, clamp((62 - Math.abs(a)) / 6)];
  };
  const mix = (a, b, t) => a.map((v, k) => lerp(v, b[k], t));

  /* ── intro (time-based) ── */
  let t0 = -1; // intro start, performance.now() ms
  const PATH = [[0.33, -3, 73], [0.45, 4, 71], [0.6, 13, 65], [0.7, 22, 55], [0.8, 31, 44], [0.87, 32.5, 47.5], [0.93, 26, 48], [1, 21.5, 45], [1.07, 22.5, 51.5], [1.15, 27, 52]];
  const RISE = [[5, 0.53], [2, 0.6], [0, 0.63], [1, 0.7], [3, 0.8], [4, 0.86]];
  const MORPH = 1.9; const STEP = 0.22;

  const layout = (n) => { // n characters shown → x of every char and live icon, group centred on 0
    const left = chars.slice(n).filter((c) => c.c !== ' ').length;
    const alive = Math.ceil((7 * left) / LETTERS);
    const gap = ic * 0.2;
    let lw = 0; const cx = [];
    chars.forEach((c, i) => { cx.push(lw); if (i < n) lw += c.w; });
    const iw = alive ? alive * ic + (alive - 1) * gap + (n ? gap * 1.6 : 0) : 0;
    const total = lw + iw; const x0 = -total / 2;
    const ix = icons.map((_, j) => {
      const r = j - (7 - alive);
      return r < 0 ? null : x0 + lw + (n ? gap * 1.6 : 0) + r * (ic + gap);
    });
    return { cx: cx.map((v) => x0 + v), ix, alive };
  };

  const drawIntro = (t) => {
    const mid = W / 2;
    // headline
    const k = t < MORPH ? 0 : Math.min(chars.length, Math.floor((t - MORPH) / STEP) + 1);
    const f = t < MORPH ? 1 : k >= chars.length && t - MORPH >= chars.length * STEP ? 1 : clamp((t - MORPH - (k - 1) * STEP) / STEP);
    const A = layout(Math.max(0, k - 1)); const B = layout(k);
    const g = eGlide(f);
    chars.forEach((c, i) => {
      const x = mid + lerp(A.cx[i], B.cx[i], g);
      let show = 0;
      if (i < k - 1) show = 1; else if (i === k - 1) show = range(f, 0.32, 0.9);
      c.el.style.transform = `translate(${x.toFixed(1)}px,-50%)`;
      c.el.style.clipPath = show >= 1 ? 'none' : `inset(-10% ${((1 - show) * 100).toFixed(1)}% -20% 0)`;
    });
    icons.forEach((el, j) => {
      const xa = A.ix[j]; const xb = B.ix[j];
      if (xa === null && xb === null) { el.style.opacity = 0; return; }
      if (t < MORPH) { // pop in
        const at = 1.27 + (j ? 0.03 + (j - 1) * 0.07 : 0.03);
        const p = range(t, at, at + 0.32);
        el.style.opacity = j ? range(t, at, at + 0.12) : range(t, 1.27, 1.33);
        el.style.transform = `translateX(${(mid + xb).toFixed(1)}px) scale(${(j ? backOut(p) : 1).toFixed(3)})`;
        el.style.filter = 'none';
        return;
      }
      if (xb === null) { // consumed during this step: squash into an ink stroke, then fade
        const a = range(f, 0, 0.45); const b = range(f, 0.45, 1);
        el.style.opacity = (1 - b).toFixed(3);
        el.style.filter = `brightness(${(1 - a).toFixed(3)})`;
        el.style.transform = `translateX(${(mid + xa).toFixed(1)}px) rotate(${(-28 * a - 62 * b).toFixed(1)}deg) scale(${(1 + 0.25 * a).toFixed(3)},${(1 - 0.84 * a).toFixed(3)})`;
        return;
      }
      el.style.opacity = 1; el.style.filter = 'none';
      el.style.transform = `translateX(${(mid + lerp(xa, xb, g)).toFixed(1)}px)`;
    });
    // paper plane, Catmull-Rom through PATH, landing on the first icon slot
    const land = [1.27, ((mid + layout(0).ix[0] + ic / 2) / W) * 100, (title.offsetTop / H) * 100];
    const pts = [...PATH, land];
    if (t >= 0.33 && t <= 1.33) {
      let s = pts.length - 2;
      for (let i = 0; i < pts.length - 1; i += 1) if (t <= pts[i + 1][0]) { s = i; break; }
      const P = (i) => pts[clamp(i, 0, pts.length - 1)];
      const uu = range(t, P(s)[0], P(s + 1)[0]);
      const cr = (d) => {
        const p0 = P(s - 1)[d]; const p1 = P(s)[d]; const p2 = P(s + 1)[d]; const p3 = P(s + 2)[d];
        const v = 0.5 * (2 * p1 + (-p0 + p2) * uu + (2 * p0 - 5 * p1 + 4 * p2 - p3) * uu * uu + (-p0 + 3 * p1 - 3 * p2 + p3) * uu ** 3);
        const dv = 0.5 * ((-p0 + p2) + 2 * (2 * p0 - 5 * p1 + 4 * p2 - p3) * uu + 3 * (-p0 + 3 * p1 - 3 * p2 + p3) * uu * uu);
        return [v, dv];
      };
      const [x, dx] = cr(1); const [y, dy] = cr(2);
      const ang = (Math.atan2((dy * H) / 100, (dx * W) / 100) * 180) / Math.PI + 18;
      const end = range(t, 1.27, 1.33);
      plane.style.opacity = (1 - end).toFixed(3);
      plane.style.transform = `translate(${((x * W) / 100).toFixed(1)}px,${((y * H) / 100).toFixed(1)}px) rotate(${(t > 1.27 ? 18 : ang).toFixed(1)}deg) scale(${(1 - 0.4 * end).toFixed(3)})`;
    } else plane.style.opacity = 0;
  };

  /* ── process word reveal (time-based, run once per entry) ── */
  const procWords = $$('.st-ph .w', S);
  const sub = $('.st-sub', S); const cta = $('.st-process .button', S);
  const process = $('.st-process', S);
  let procT = -1;
  let procKey = '';
  const drawProcess = (now) => {
    const t = procT < 0 ? -1 : (now - procT) / 1000;
    const key = t < 0 ? 'off' : t > 1.6 ? 'done' : ''; // settled states are written once, not every frame
    if (key && key === procKey) return;
    procKey = key;
    procWords.forEach((w, i) => {
      const p = t < 0 ? 0 : eOut(range(t, i * 0.11, i * 0.11 + 0.55));
      w.style.opacity = p.toFixed(3);
      w.style.transform = `translateY(${((1 - p) * 0.35).toFixed(3)}em)`;
      w.style.filter = p < 1 ? `blur(${((1 - p) * 6).toFixed(2)}px)` : 'none';
    });
    [[sub, 0.7], [cta, 0.85]].forEach(([el, a]) => {
      const p = t < 0 ? 0 : eOut(range(t, a, a + 0.5));
      el.style.opacity = p.toFixed(3);
      el.style.transform = `translateY(${((1 - p) * 8).toFixed(1)}px)`;
    });
  };
  /* ── reduced motion: finished headline over the fan ── */
  if (reduce) {
    S.classList.add('is-static');
    const still = () => {
      measure();
      const n = layout(chars.length);
      chars.forEach((c, i) => { c.el.style.transform = `translate(${(W / 2 + n.cx[i]).toFixed(1)}px,-50%)`; c.el.style.clipPath = 'none'; });
      cards.forEach((c, i) => {
        const [x, y, r, s, o] = fan(i);
        c.el.style.transform = `translate(${x}px,${y}px) rotate(${r}deg) scale(${s})`;
        c.el.style.opacity = o;
      });
    };
    document.fonts.ready.then(still);
    addEventListener('resize', still);
    return;
  }

  S.classList.add('is-live');
  const stage = $('.st-stage', S); const hero = $('.st-hero', S);

  // p is the smoothed progress the scene draws; pRaw is where the scroll is. p eases toward pRaw with a speed
  // limit, so a burst of fast wheel flicks plays out at a steady pace instead of jumping ahead.
  let p = 0; let pRaw = 0; let last = performance.now(); let visible = false; let introDone = false;
  const MAX_SPEED = 0.38; // story progress per second
  const stST = ScrollTrigger.create({
    trigger: S, start: 'top top', end: 'bottom bottom', pin: stage, pinSpacing: false,
    onUpdate: (s) => { pRaw = s.progress; },
  });
  ScrollTrigger.create({ trigger: S, start: 'top 55%', once: true, onEnter: () => { if (t0 < 0) t0 = performance.now(); } });
  ScrollTrigger.create({ trigger: S, start: 'top bottom', end: 'bottom top', onToggle: (s) => { visible = s.isActive; } });
  const frame = () => {
    const now = performance.now();
    const dt = Math.min(64, now - last); last = now;

    if (!visible) { p = pRaw; return; }
    const cap = (MAX_SPEED * dt) / 1000;
    p += clamp((pRaw - p) * follow(0.16, dt), -cap, cap);
    if (Math.abs(pRaw - p) < 1e-5) p = pRaw;

    const t = t0 < 0 ? 0 : (now - t0) / 1000;
    if (!introDone && p < 0.12) { // the headline only redraws while it is still building
      drawIntro(t0 < 0 ? 0 : t);
      if (t0 >= 0 && t > MORPH + chars.length * STEP + 0.5) introDone = true;
    }

    // hero headline leaves before it reaches the top
    hero.style.opacity = (1 - range(p, 0.03, 0.09)).toFixed(3);

    // cards
    const a1 = eInOut(range(p, 0.006, 0.16));
    const a2 = eInOut(range(p, 0.26, 0.4));
    const a3 = eGlide(range(p, 0.4, 0.53));
    const rot = -2 * eInOut(range(p, 0.53, 0.7));
    cards.forEach((c, i) => {
      let tgt = mix(fan(i), scatter(i), a1);
      const pl = pile(i); if (i > 5) pl[4] = a2;
      tgt = mix(tgt, pl, a2);
      if (i > 5 && a2 < 1) tgt[4] = a2;
      tgt = a3 > 0 ? mix(tgt, wheel(i, rot), a3) : tgt;
      if (a3 > 0 && a3 < 1) tgt[4] = lerp(tgt[4], wheel(i, rot)[4], a3);
      // intro rise
      const r = RISE.find(([j]) => j === i);
      if (p < 0.006) {
        if (r) {
          const q = t0 < 0 ? 0 : clamp((t - r[1]) / 0.7);
          const e = backOut(q);
          tgt = [tgt[0], lerp(H + cw * 1.2, tgt[1], e), lerp(tgt[2] + 8, tgt[2], e), 1, q > 0 ? 1 : 0];
        }
        c.cur = tgt.slice();
      } else {
        if (!c.cur) c.cur = tgt.slice();
        const k = follow(0.085 + (i % 4) * 0.01, dt);
        c.cur = c.cur.map((v, n) => v + (tgt[n] - v) * k);
      }
      let [x, y, rr, s, o] = c.cur;
      // exit: as the wheel comes to rest the cards sink and fade one after another, left to right, so the
      // stage is clear when it unpins and the copy scrolls straight on into the next section (applied directly, no lag)
      const from = 0.7 + clamp(x / W, 0, 1) * 0.1;
      const ex = eInOut(range(p, from, from + 0.2));
      if (ex > 0) {
        const e = ex;
        y += e * H * 0.28; rr += e * 6; s *= 1 - 0.08 * e; o *= 1 - eOut(ex);
      }
      const tf = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) rotate(${rr.toFixed(2)}deg) scale(${s.toFixed(3)})`;
      const op = clamp(o).toFixed(3);
      if (tf !== c.tf) { c.el.style.transform = tf; c.tf = tf; } // write only what changed
      if (op !== c.op) { c.el.style.opacity = op; c.op = op; }
    });

    // process text
    if (p < 0.09) { process.style.visibility = 'hidden'; procT = -1; } else {
      process.style.visibility = 'visible';
      process.style.opacity = range(p, 0.09, 0.14).toFixed(3);
      // hand-over: as the cards leave, the copy glides down so it meets the next section with no empty band
      const down = eInOut(range(p, 0.7, 1)) * H * (mobile ? 0.4 : 0.48);
      process.style.transform = `translateY(${down.toFixed(1)}px)`;
      if (p > 0.145 && procT < 0) procT = now;
    }
    drawProcess(now);

  };

  const ready = () => { measure(); ScrollTrigger.refresh(); };
  document.fonts.ready.then(ready);
  addEventListener('resize', () => { measure(); introDone = false; cards.forEach((c) => { c.cur = null; c.tf = ''; }); });
  measure();
  gsap.ticker.add(frame);
  window.__story = { st: stST, get p() { return p; } };
})();
