/* CallFlow main page — motion layer (GSAP 3 + ScrollTrigger, ScrollSmoother, SplitText; all bundled in vendor/).
   1 smooth scroll · 2 split headline + underline · 3 hero depth · 4 pinned showcase · 5 spotlight cards · 6 cursor (+ lightbox) */
(() => {
  'use strict';
  if (!window.gsap) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const root = document.documentElement;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const clamp = gsap.utils.clamp(-1, 1);
  let smoother = null;

  setupLightbox();
  if (reduce) return; // reduced motion: original page, no smoothing, parallax, or pointer accent

  gsap.registerPlugin(ScrollTrigger, ScrollSmoother, SplitText);
  root.classList.add('fx');

  /* 1 ─ smooth scroll */
  $('.hero-art')?.setAttribute('data-speed', '0.93');
  smoother = ScrollSmoother.create({ wrapper: '#smooth-wrapper', content: '#smooth-content', smooth: 1.15, effects: true });
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute('href');
    const target = id === '#top' ? 0 : $(id);
    if (target === null) return;
    e.preventDefault();
    smoother.scrollTo(target, true, 'top 24px');
    history.replaceState(null, '', id);
  });

  /* 2 ─ split headline with a hand-drawn underline under "better flow." */
  const h1 = $('.hero-copy h1');
  const NS = 'http://www.w3.org/2000/svg';
  const under = document.createElementNS(NS, 'svg');
  under.setAttribute('class', 'fx-under');
  under.setAttribute('aria-hidden', 'true');
  const stroke = document.createElementNS(NS, 'path');
  under.appendChild(stroke);
  h1.style.isolation = 'isolate';

  const placeUnderline = (words) => {
    const accent = words.filter((w) => w.closest('em'));
    const span = accent.length ? accent : words.slice(-2);
    const h = h1.getBoundingClientRect();
    const a = span[0].getBoundingClientRect();
    const b = span[span.length - 1].getBoundingClientRect();
    const w = Math.max(40, b.right - a.left);
    under.style.left = `${a.left - h.left}px`;
    under.style.top = `${b.bottom - h.top - 22}px`;
    under.style.width = `${w}px`;
    under.style.zIndex = '-1';
    under.setAttribute('viewBox', `0 0 ${w} 26`);
    stroke.setAttribute('d', `M4 16 C ${w * 0.16} 6, ${w * 0.33} 23, ${w * 0.5} 14 S ${w * 0.83} 7, ${w - 4} 13`);
    h1.appendChild(under);
    return stroke.getTotalLength();
  };

  const heroCopy = ['.hero-copy .eyebrow', '.hero-copy > p', '.hero-actions', '.hero-foot'];
  gsap.set(heroCopy, { autoAlpha: 0, y: 22 });
  gsap.set('.hero-art', { autoAlpha: 0 });
  document.fonts.ready.then(() => {
    let first = true;
    SplitText.create(h1, {
      type: 'lines,words', mask: 'lines', linesClass: 'fx-line', autoSplit: true,
      onSplit(self) {
        const len = placeUnderline(self.words);
        gsap.set(stroke, { strokeDasharray: len, strokeDashoffset: first ? len : 0 });
        if (!first) return undefined;
        first = false;
        return gsap.timeline()
          .from(self.words, { yPercent: 115, duration: 1.05, ease: 'power4.out', stagger: 0.07 })
          .to(stroke, { strokeDashoffset: 0, duration: 0.9, ease: 'power2.inOut' }, '-=0.45');
      },
    });
    gsap.to(heroCopy, { autoAlpha: 1, y: 0, duration: 0.9, ease: 'power3.out', stagger: 0.1, delay: 0.45 });
    gsap.to('.hero-art', { autoAlpha: 1, duration: 1.2, ease: 'power2.out', delay: 0.25 });
  });

  /* 3 ─ hero depth: the device tilts to the cursor, orbits and floating cards sit on different layers */
  const art = $('.hero-art');
  if (art) {
    let tx = 0; let ty = 0; let cx = 0; let cy = 0;
    if (fine) {
      window.addEventListener('pointermove', (e) => {
        const r = art.getBoundingClientRect();
        const near = e.clientX > r.left - 240 && e.clientX < r.right + 240 && e.clientY > r.top - 200 && e.clientY < r.bottom + 200;
        tx = near ? clamp((e.clientX - (r.left + r.width / 2)) / (r.width / 2)) : 0;
        ty = near ? clamp((e.clientY - (r.top + r.height / 2)) / (r.height / 2)) : 0;
      }, { passive: true });
      document.addEventListener('pointerleave', () => { tx = 0; ty = 0; });
    }
    const loop = (time) => {
      cx += (tx - cx) * 0.07; cy += (ty - cy) * 0.07;
      art.style.setProperty('--mx', cx.toFixed(4));
      art.style.setProperty('--my', cy.toFixed(4));
      art.style.setProperty('--fy', (Math.sin(time * 0.9) * 7).toFixed(2));
    };
    ScrollTrigger.create({
      trigger: art, start: 'top bottom', end: 'bottom top',
      onToggle: (s) => (s.isActive ? gsap.ticker.add(loop) : gsap.ticker.remove(loop)),
    });
  }

  /* 4 ─ pinned screenshot showcase: rows replace each other with an upward wipe while you scroll */
  const mm = gsap.matchMedia();
  mm.add('(min-width: 1000px)', () => {
    const sc = $('.showcase');
    if (!sc) return undefined;
    const rows = $$('.product-row', sc);
    const labels = $$('.showcase-nav span', sc);
    const bar = $('.showcase-nav b', sc);
    const copy = (r) => $('.product-copy', r);
    const stack = (r) => $('.screen-stack', r);
    sc.classList.add('is-pinned');
    // stacked rows never count as "near the viewport" for lazy loading, so fetch these screenshots up front
    $$('img', sc).forEach((img) => { img.loading = 'eager'; });
    const open = 'inset(0% 0% 0% 0% round 22px)';
    gsap.set(stack(rows[0]), { clipPath: open });
    rows.slice(1).forEach((r) => {
      gsap.set(copy(r), { autoAlpha: 0, y: 60 });
      gsap.set(stack(r), { clipPath: 'inset(100% 0% 0% 0% round 22px)' });
    });
    const steps = rows.length - 1;
    const tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: sc, start: 'top top', end: () => `+=${window.innerHeight * steps * 1.1}`,
        pin: true, scrub: 0.8, invalidateOnRefresh: true, anticipatePin: 1,
        onUpdate: (s) => {
          const i = Math.min(steps, Math.round(s.progress * steps));
          labels.forEach((l, j) => l.classList.toggle('is-on', j === i));
        },
      },
    });
    tl.to(bar, { scaleX: 1, duration: steps }, 0);
    rows.forEach((row, i) => {
      if (!i) return;
      const prev = rows[i - 1];
      const at = i - 1 + 0.12;
      tl.to(copy(prev), { autoAlpha: 0, y: -60, duration: 0.3, ease: 'power1.in' }, at)
        .to(stack(row), { clipPath: open, duration: 0.55, ease: 'power2.inOut' }, at)
        .to(stack(prev), { scale: 0.92, autoAlpha: 0.25, duration: 0.55, ease: 'power1.inOut' }, at)
        .to(copy(row), { autoAlpha: 1, y: 0, duration: 0.35, ease: 'power2.out' }, at + 0.3);
    });
    tl.to({}, { duration: 0.15 });
    return () => sc.classList.remove('is-pinned');
  });

  /* 7 ─ aurora: soft colour fields that melt into each other behind the hero and the closing card */
  const addAurora = (host, mod) => {
    if (!host) return null;
    const a = document.createElement('div');
    a.className = `fx-aurora fx-aurora--${mod}`;
    a.setAttribute('aria-hidden', 'true');
    a.innerHTML = '<i></i><i></i><i></i>';
    host.prepend(a);
    return a;
  };
  const heroSec = $('.hero');
  const heroAurora = addAurora(heroSec, 'hero');
  addAurora($('.final'), 'final');
  if (heroAurora) {
    const blobs = $$('i', heroAurora);
    gsap.to(blobs, { yPercent: (i) => [36, -24, 48][i], ease: 'none', scrollTrigger: { trigger: heroSec, start: 'top top', end: 'bottom top', scrub: 1 } });
    if (fine) {
      const movers = blobs.map((b, i) => ({
        x: gsap.quickTo(b, 'x', { duration: 2.4 + i * 0.5, ease: 'power3' }),
        y: gsap.quickTo(b, 'y', { duration: 2.4 + i * 0.5, ease: 'power3' }),
        k: (i % 2 ? -1 : 1) * (60 + i * 30),
      }));
      window.addEventListener('pointermove', (e) => {
        const nx = e.clientX / window.innerWidth - 0.5; const ny = e.clientY / window.innerHeight - 0.5;
        movers.forEach((m) => { m.x(nx * m.k); m.y(ny * m.k); });
      }, { passive: true });
    }
  }
  gsap.to('.final-star', { rotation: 200, ease: 'none', scrollTrigger: { trigger: '.final', start: 'top bottom', end: 'bottom top', scrub: 1 } });

  /* 8 ─ handwritten notes (Caveat), like the 5174 landing page */
  const font = document.createElement('link');
  font.rel = 'stylesheet';
  font.href = 'https://fonts.googleapis.com/css2?family=Caveat:wght@600;700&display=swap';
  document.head.appendChild(font);
  const note = (host, mod, html) => {
    if (!host) return null;
    const p = document.createElement('p');
    p.className = `fx-hand fx-hand--${mod}`;
    p.setAttribute('aria-hidden', 'true');
    p.innerHTML = html;
    host.appendChild(p);
    return p;
  };
  const ARROW_DOWN = '<svg viewBox="0 0 60 40"><path d="M6 6 C 26 4, 44 12, 50 32 M40 26 L50 33 L54 21"/></svg>';
  note($('.hero-art'), 'hero', `live, it updates by itself${ARROW_DOWN}`);

  /* 9 ─ live device: the workspace card in the hero runs a small loop of real-looking events */
  const list = $('.device-list');
  const ICONS = {
    call: '<svg viewBox="0 0 24 24"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/></svg>',
    repair: '<svg viewBox="0 0 24 24"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.8-3.8a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9z"/></svg>',
    visit: '<svg viewBox="0 0 24 24"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/></svg>',
  };
  if (list) {
    const kinds = ['call', 'repair', 'visit'];
    [...list.children].forEach((row, i) => { $('.list-icon', row).innerHTML = ICONS[kinds[i % 3]]; });
    const floatOne = $('.hero-float-one');
    const EVENTS = [
      { add: ['New service call', 'Patel Clinic · Navrangpura', 'New', '', 'call'] },
      { row: 0, status: 'Assigned', sub: 'Assigned to Kiran' },
      { row: 1, status: 'Completed', sub: 'Closed by Ravi' },
      { add: ['Sales visit logged', 'Shreeji Traders · GPS ±12 m', 'Logged', 'lime', 'visit'] },
      { row: 1, status: 'Visited', sub: 'Remark added on site' },
      { add: ['Workshop repair', 'HP LaserJet · ready to collect', 'Ready', 'cream', 'repair'] },
      { row: 2, status: 'Completed', sub: 'Collected by customer' },
    ];
    const flash = (row) => gsap.fromTo(row, { backgroundColor: 'rgba(56, 92, 244, .12)' }, { backgroundColor: 'rgba(56, 92, 244, 0)', duration: 1.4, ease: 'power2.out' });
    const swapText = (els, apply) => gsap.timeline()
      .to(els, { autoAlpha: 0, y: -6, duration: 0.18, ease: 'power1.in' })
      .call(apply)
      .fromTo(els, { y: 6 }, { autoAlpha: 1, y: 0, duration: 0.32, ease: 'power2.out' });
    const tellFloat = (title, sub) => {
      if (!floatOne) return;
      const s = $('strong', floatOne); const m = $('small', floatOne);
      swapText([s, m], () => { s.textContent = title; m.textContent = sub; });
      gsap.fromTo(floatOne, { '--pop': 0.92 }, { '--pop': 1, duration: 0.6, ease: 'back.out(3)' });
    };
    let n = 0;
    const run = () => {
      const ev = EVENTS[n % EVENTS.length];
      n += 1;
      if (ev.add) {
        const [title, sub, status, tone, icon] = ev.add;
        const row = list.firstElementChild.cloneNode(true);
        const ic = $('.list-icon', row);
        ic.className = `list-icon${tone ? ` ${tone}` : ''}`;
        ic.innerHTML = ICONS[icon];
        $('strong', row).textContent = title;
        $('small', row).textContent = sub;
        $('b', row).textContent = status;
        list.prepend(row);
        gsap.from(row, { height: 0, paddingTop: 0, paddingBottom: 0, autoAlpha: 0, duration: 0.6, ease: 'power3.out', clearProps: 'height,paddingTop,paddingBottom' });
        flash(row);
        const rows = [...list.children];
        if (rows.length > 3) {
          const last = rows[rows.length - 1];
          gsap.to(last, { height: 0, paddingTop: 0, paddingBottom: 0, autoAlpha: 0, duration: 0.45, ease: 'power2.in', onComplete: () => last.remove() });
        }
        tellFloat('Just now', title);
      } else {
        const row = list.children[ev.row];
        if (row) {
          const b = $('b', row); const m = $('small', row);
          swapText([b, m], () => { b.textContent = ev.status; m.textContent = ev.sub; });
          flash(row);
          tellFloat('Just now', `${$('strong', row).textContent} · ${ev.status.toLowerCase()}`);
        }
      }
    };
    let timer = null;
    const loop = () => { run(); timer = gsap.delayedCall(2.6, loop); };
    ScrollTrigger.create({
      trigger: list, start: 'top bottom', end: 'bottom top',
      onToggle: (s) => { timer?.kill(); timer = s.isActive ? gsap.delayedCall(1.8, loop) : null; },
    });
  }

  /* 10 ─ ticker: two marquee bands crossing in an X, running opposite ways, both react to scroll speed */
  const ticker = $('.ticker');
  if (ticker && ticker.firstElementChild) {
    const band2 = document.createElement('div');
    band2.className = 'ticker fx-ticker-2';
    band2.setAttribute('aria-hidden', 'true');
    band2.innerHTML = '<div> LIVE UPDATES <span>✳</span> ENGINEER PERFORMANCE <span>✳</span> DELIVERY CHALLANS <span>✳</span> GPS FIELD VISITS <span>✳</span> ROLES &amp; ACCESS <span>✳</span> EXCEL EXPORTS </div>';
    const cross = document.createElement('div');
    cross.className = 'fx-tk-x';
    ticker.before(cross);
    cross.append(ticker, band2);
    const marquee = (band, from, to) => {
      const inner = band.firstElementChild;
      const track = document.createElement('div');
      track.className = 'fx-tk';
      band.replaceChild(track, inner);
      track.append(inner, inner.cloneNode(true), inner.cloneNode(true), inner.cloneNode(true));
      [...track.children].slice(1).forEach((c) => c.setAttribute('aria-hidden', 'true'));
      return gsap.fromTo(track, { xPercent: from }, { xPercent: to, duration: 34, ease: 'none', repeat: -1 });
    };
    const tws = [marquee(ticker, 0, -50), marquee(band2, -50, 0)];
    let settle = null;
    ScrollTrigger.create({
      trigger: cross, start: 'top bottom', end: 'bottom top',
      onToggle: (s) => tws.forEach((tw) => (s.isActive ? tw.play() : tw.pause())),
      onUpdate: (s) => {
        const v = s.getVelocity();
        const dir = v < 0 ? -1 : 1;
        gsap.to(tws, { timeScale: dir * (1 + Math.min(Math.abs(v) / 350, 6)), duration: 0.25, overwrite: true });
        settle?.kill();
        settle = gsap.delayedCall(0.25, () => gsap.to(tws, { timeScale: dir, duration: 1, overwrite: true }));
      },
    });
  }

  /* 11 ─ a flowing line under the three feature cards: one record moving through every team */
  const grid = $('.feature-grid');
  if (grid) {
    const strip = document.createElement('div');
    strip.className = 'fx-flow wrap';
    strip.setAttribute('aria-hidden', 'true');
    strip.innerHTML = `<svg class="fx-flow-svg"><path class="fx-flow-bg"/><path class="fx-flow-line"/></svg>
      <span class="fx-node"><i></i>Call logged</span><span class="fx-node"><i></i>Customer record</span><span class="fx-node"><i></i>Order billed</span>`;
    grid.after(strip);
    note(strip, 'flow', `one record, flowing through every team${'<svg viewBox="0 0 60 40"><path d="M54 32 C 36 30, 18 22, 10 6 M4 16 L10 6 L20 11"/></svg>'}`);
    const svg = $('svg', strip);
    const bg = $('.fx-flow-bg', strip);
    const line = $('.fx-flow-line', strip);
    const nodes = $$('.fx-node i', strip);
    const NS2 = 'http://www.w3.org/2000/svg';
    const dots = [0, 1, 2, 3, 4, 5].map((i) => {
      const c = document.createElementNS(NS2, 'circle');
      c.setAttribute('r', i % 2 ? 3.5 : 5);
      c.setAttribute('class', `fx-flow-dot fx-flow-dot--${i % 3}`);
      svg.appendChild(c);
      return c;
    });
    let len = 0; let xs = [];
    const build = () => {
      const r = strip.getBoundingClientRect();
      xs = nodes.map((nd) => { const b = nd.getBoundingClientRect(); return [b.left - r.left + b.width / 2, b.top - r.top + b.height / 2]; });
      const y = xs[0][1];
      const [a, b, c] = xs;
      const d = `M0 ${y} C ${a[0] * 0.5} ${y}, ${a[0] * 0.6} ${y}, ${a[0]} ${y} C ${a[0] + (b[0] - a[0]) * 0.4} ${y - 34}, ${b[0] - (b[0] - a[0]) * 0.4} ${y + 34}, ${b[0]} ${y} C ${b[0] + (c[0] - b[0]) * 0.4} ${y - 34}, ${c[0] - (c[0] - b[0]) * 0.4} ${y + 34}, ${c[0]} ${y} L ${r.width} ${y}`;
      bg.setAttribute('d', d); line.setAttribute('d', d);
      len = line.getTotalLength();
      gsap.set(line, { strokeDasharray: len, strokeDashoffset: len });
    };
    build();
    new ResizeObserver(build).observe(strip);
    gsap.to(line, { strokeDashoffset: 0, ease: 'none', scrollTrigger: { trigger: strip, start: 'top 90%', end: 'top 45%', scrub: 0.6 } });
    let t0 = performance.now();
    const flow = () => {
      const t = (performance.now() - t0) / 1000;
      const lit = [0, 0, 0];
      dots.forEach((dot, i) => {
        const p = (t * 0.11 + i / dots.length) % 1;
        const pt = line.getPointAtLength(p * len);
        dot.setAttribute('cx', pt.x); dot.setAttribute('cy', pt.y);
        dot.setAttribute('opacity', Math.min(1, Math.sin(p * Math.PI) * 3).toFixed(2));
        xs.forEach(([x], k) => { if (Math.abs(pt.x - x) < 14) lit[k] = 1; });
      });
      nodes.forEach((nd, k) => nd.classList.toggle('is-lit', !!lit[k]));
    };
    ScrollTrigger.create({
      trigger: strip, start: 'top bottom', end: 'bottom top',
      onToggle: (s) => { if (s.isActive) { t0 = performance.now() - 2000; gsap.ticker.add(flow); } else gsap.ticker.remove(flow); },
    });
  }

  /* 11b ─ a live service call card beside "More context. Less back-and-forth.": it walks the real call workflow */
  const ph = $('.product-heading');
  const phP = ph && $(':scope > p', ph);
  if (phP) {
    const right = document.createElement('div');
    right.className = 'fx-ph-right';
    phP.before(right);
    const card = document.createElement('div');
    card.className = 'fx-mini';
    card.setAttribute('aria-hidden', 'true');
    card.innerHTML = '<div class="fx-mini-top"><span>Service call #1284</span><span class="fx-mini-live"><i></i>LIVE</span></div>'
      + '<div class="fx-mini-track"><div class="fx-mini-rail"><b class="fx-mini-fill"></b><div class="fx-mini-run"><b></b></div></div>'
      + '<span><i></i><em>New</em></span><span><i></i><em>Assigned</em></span><span><i></i><em>Visited</em></span><span><i></i><em>Completed</em></span></div>'
      + '<div class="fx-mini-log"><span class="fx-mini-av">NS</span><p>Neha logged a new service call</p><time>just now</time></div>';
    right.append(card, phP);
    const stops = $$('.fx-mini-track > span', card);
    const fill = $('.fx-mini-fill', card);
    const run = $('.fx-mini-run', card);
    const av = $('.fx-mini-av', card);
    const msg = $('.fx-mini-log p', card);
    const STEPS = [
      ['NS', 'Neha logged a new service call'],
      ['KP', 'Assigned to Kiran, engineer on the west route'],
      ['KP', 'Kiran marked it visited, remark added'],
      ['KP', 'Job completed and closed'],
    ];
    const say = (k) => gsap.timeline()
      .to([av, msg], { autoAlpha: 0, y: -6, duration: 0.2 })
      .call(() => { av.textContent = STEPS[k][0]; msg.textContent = STEPS[k][1]; stops.forEach((st, i) => st.classList.toggle('is-on', i <= k)); })
      .fromTo([av, msg], { autoAlpha: 0, y: 6 }, { autoAlpha: 1, y: 0, duration: 0.3 });
    gsap.set(run, { xPercent: -100 });
    const tl = gsap.timeline({ repeat: -1, paused: true });
    tl.add(say(0));
    for (let k = 1; k < 4; k++) {
      tl.to(fill, { scaleX: k / 3, duration: 0.9, ease: 'power2.inOut' }, '+=1.2')
        .to(run, { xPercent: -100 + (k * 100) / 3, duration: 0.9, ease: 'power2.inOut' }, '<')
        .add(say(k), '-=0.2');
    }
    tl.to([fill, run], { autoAlpha: 0, duration: 0.4 }, '+=1.6')
      .set(fill, { scaleX: 0 }).set(run, { xPercent: -100 })
      .set([fill, run], { autoAlpha: 1 });
    ScrollTrigger.create({ trigger: card, start: 'top bottom', end: 'bottom top', onToggle: (s) => (s.isActive ? tl.play() : tl.pause()) });
  }

  /* 12 ─ scroll reveals: headlines rise word by word, text and cards flow in as you reach them */
  $$('main h2').filter((h) => !h.closest('.showcase, .st')).forEach((h) => {
    SplitText.create(h, {
      type: 'lines,words', mask: 'lines', linesClass: 'fx-line', autoSplit: true,
      onSplit: (self) => gsap.from(self.words, { yPercent: 115, duration: 0.95, ease: 'power4.out', stagger: 0.045, scrollTrigger: { trigger: h, start: 'top 86%', once: true } }),
    });
  });
  const outside = (els) => els.filter((el) => !el.closest('.showcase'));
  const rise = (els, extra = {}) => {
    if (!els.length) return;
    const baseY = (el) => (el.matches('.plan.featured') && window.innerWidth > 900 ? -12 : 0);
    gsap.set(els, { autoAlpha: 0, y: (i, el) => baseY(el) + 46, rotation: extra.rotation || 0 });
    ScrollTrigger.batch(els, {
      start: 'top 90%', once: true,
      onEnter: (batch) => gsap.to(batch, { autoAlpha: 1, y: (i, el) => baseY(el), rotation: 0, duration: 1, ease: 'power3.out', stagger: 0.09, overwrite: true }),
    });
  };
  rise(outside($$('.section-tag, .intro > p, .capabilities-head > p, .fx-ph-right, .plans-head > p, .founders-intro > p, .book-intro > p, .final p, .final .button, .plans-note')));
  /* 13 ─ every card family gets its own entrance (and a small move of its own on hover) */
  const once = (el, fn, start = 'top 85%') => ScrollTrigger.create({ trigger: el, start, once: true, onEnter: fn });
  const wide = window.innerWidth > 900;
  const draw = (scope) => {
    const shapes = $$('path, circle', scope);
    shapes.forEach((s) => s.setAttribute('pathLength', '1'));
    return gsap.fromTo(shapes, { strokeDasharray: 1, strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.9, ease: 'power2.inOut', stagger: 0.08 });
  };

  // features: dealt onto the table like three cards, then each icon does its own thing
  const feats = $$('.feature');
  if (feats.length) {
    const icons = feats.map((f) => $('.feature-icon', f));
    gsap.set(feats, { autoAlpha: 0, y: 140, rotation: (i) => [-10, 0, 10][i % 3], xPercent: (i) => (wide ? [35, 0, -35][i % 3] : 0) });
    gsap.set(icons, { autoAlpha: 0 });
    const spin = gsap.to(icons[0], { rotation: '+=360', duration: 14, ease: 'none', repeat: -1, paused: true });
    once(feats[0], () => {
      gsap.to(feats, { autoAlpha: 1, y: 0, rotation: 0, xPercent: 0, duration: 1.2, ease: 'power4.out', stagger: 0.13 });
      gsap.timeline({ delay: 0.7 })
        .fromTo(icons[0], { autoAlpha: 0, scale: 0, rotation: -180 }, { autoAlpha: 1, scale: 1, rotation: 0, duration: 1, ease: 'back.out(1.8)', onComplete: () => spin.play() })
        .fromTo(icons[1], { autoAlpha: 0, scale: 0 }, { autoAlpha: 1, scale: 1, duration: 1.1, ease: 'elastic.out(1, 0.45)' }, 0.12)
        .add(() => icons[1].classList.add('is-ping'), 0.5)
        .fromTo(icons[2], { autoAlpha: 0, x: -50, y: 50 }, { autoAlpha: 1, x: 0, y: 0, duration: 0.8, ease: 'power3.out' }, 0.24);
    });
    // hover: the star spins up, the dot pings again, the arrow shoots off and comes back round
    feats[0].addEventListener('pointerenter', () => gsap.to(spin, { timeScale: 8, duration: 0.4 }));
    feats[0].addEventListener('pointerleave', () => gsap.to(spin, { timeScale: 1, duration: 1.2 }));
    feats[1].addEventListener('pointerenter', () => { icons[1].classList.remove('is-ping'); void icons[1].offsetWidth; icons[1].classList.add('is-ping'); });
    feats[2].addEventListener('pointerenter', () => {
      if (gsap.isTweening(icons[2])) return;
      gsap.timeline()
        .to(icons[2], { x: 60, y: -60, autoAlpha: 0, duration: 0.35, ease: 'power2.in' })
        .set(icons[2], { x: -40, y: 40 })
        .to(icons[2], { x: 0, y: 0, autoAlpha: 1, duration: 0.5, ease: 'power3.out' });
    });
  }

  // capabilities: tiles flip up from the table one diagonal at a time, then the icon pops and draws itself
  const caps = $$('.capability-grid article');
  if (caps.length) {
    const CAP_ICONS = [
      ICONS.call,
      ICONS.repair,
      '<svg viewBox="0 0 24 24"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/></svg>',
      ICONS.visit,
      '<svg viewBox="0 0 24 24"><path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/></svg>',
      '<svg viewBox="0 0 24 24"><path d="M3 3v18h18"/><path d="M8 16v-4M13 16V8M18 16v-7"/></svg>',
    ];
    caps.forEach((c, i) => { const s = $(':scope > span', c); if (s) s.innerHTML = CAP_ICONS[i % CAP_ICONS.length]; });
    const boxes = caps.map((c) => $(':scope > span', c));
    gsap.set(caps, { autoAlpha: 0, rotationX: -85, y: 40, transformOrigin: '50% 0%', transformPerspective: 900 });
    gsap.set(boxes, { scale: 0, rotation: -60 });
    once(caps[0], () => {
      gsap.to(caps, { autoAlpha: 1, rotationX: 0, y: 0, duration: 1, ease: 'power3.out', stagger: { each: 0.1, grid: 'auto', from: 'start' } });
      gsap.to(boxes, { scale: 1, rotation: 0, duration: 0.7, ease: 'back.out(2.2)', stagger: { each: 0.1, grid: 'auto', from: 'start' }, delay: 0.45 });
      boxes.forEach((b, i) => gsap.delayedCall(0.55 + i * 0.1, () => draw(b)));
    });
  }

  // plans: the two side plans slide in from the edges, then the featured plan rises up between them
  const plans = $$('.plan');
  if (plans.length) {
    const featured = plans.find((p) => p.matches('.featured'));
    const sides = plans.filter((p) => p !== featured);
    const badge = featured && $('.plan-badge', featured);
    const items = $$('.plan li');
    const endY = (el) => (el === featured && wide ? -12 : 0);
    gsap.set(sides, { autoAlpha: 0, x: (i) => (wide ? [-160, 160][i % 2] : 0), y: wide ? 0 : 50, rotation: (i) => (wide ? [-7, 7][i % 2] : 0) });
    if (featured) gsap.set(featured, { autoAlpha: 0, y: 160, scale: 0.86 });
    if (badge) gsap.set(badge, { autoAlpha: 0, y: -18, rotation: -8 });
    gsap.set(items, { autoAlpha: 0, x: -16 });
    once(plans[0], () => {
      const tl = gsap.timeline();
      tl.to(sides, { autoAlpha: 1, x: 0, y: 0, rotation: 0, duration: 1.1, ease: 'power4.out', stagger: 0.08 });
      if (featured) tl.to(featured, { autoAlpha: 1, y: endY(featured), scale: 1, duration: 1.1, ease: 'expo.out' }, 0.35);
      if (badge) tl.to(badge, { autoAlpha: 1, y: 0, rotation: 0, duration: 0.7, ease: 'back.out(2.5)' }, 0.95);
      tl.to(items, { autoAlpha: 1, x: 0, duration: 0.45, ease: 'power2.out', stagger: 0.05 }, 0.8);
      // prices count up from zero as the cards land
      $$('.plan-price b').forEach((el, i) => {
        const to = Number(el.textContent.replace(/\D/g, ''));
        const o = { v: 0 };
        el.textContent = '0';
        tl.to(o, { v: to, duration: 1.1, ease: 'power3.out', onUpdate: () => { el.textContent = Math.round(o.v).toLocaleString('en-IN'); } }, 0.5 + i * 0.1);
      });
    });
    gsap.set($('.bill-row'), { autoAlpha: 0, y: 20 });
    once($('.bill-row'), () => gsap.to($('.bill-row'), { autoAlpha: 1, y: 0, duration: 0.8, ease: 'back.out(1.6)' }), 'top 92%');
  }

  // founders: each card is unveiled top to bottom from opposite sides, the avatar turns round to face you
  const founders = $$('.founder-card');
  if (founders.length) {
    const PERSON = '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1"/></svg>';
    const avatars = founders.map((f) => $('.founder-avatar', f)).filter(Boolean);
    avatars.forEach((a) => { a.innerHTML = PERSON; });
    const contacts = $$('.founder-contact a');
    gsap.set(founders, { clipPath: 'inset(0% 0% 100% 0% round 17px)', y: 40 });
    gsap.set(avatars, { rotationY: 180, transformPerspective: 600, autoAlpha: 0 });
    gsap.set(contacts, { autoAlpha: 0, x: (i) => (i % 2 ? 20 : -20) });
    once(founders[0], () => {
      const tl = gsap.timeline();
      tl.to(founders, { clipPath: 'inset(0% 0% 0% 0% round 17px)', y: 0, duration: 1.2, ease: 'power4.inOut', stagger: 0.18 })
        .to(avatars, { rotationY: 0, autoAlpha: 1, duration: 0.9, ease: 'back.out(1.6)', stagger: 0.18 }, 0.6)
        .add(() => avatars.forEach((a) => draw(a)), 0.7)
        .to(contacts, { autoAlpha: 1, x: 0, duration: 0.6, ease: 'power3.out', stagger: 0.06 }, 0.9);
    });
  }

  // booking: the three steps drop in one by one, the form card rises and its fields fill in row by row
  const bookForm = $('.book-form');
  if (bookForm) {
    const steps = $$('.book-steps li');
    const fields = $$('.book-grid > .field, .book-foot', bookForm);
    gsap.set(steps, { autoAlpha: 0, x: -30 });
    gsap.set($$('.book-steps b'), { scale: 0 });
    gsap.set(bookForm, { autoAlpha: 0, y: 80, rotation: 2 });
    gsap.set(fields, { autoAlpha: 0, y: 18 });
    once($('.book-steps'), () => {
      gsap.to(steps, { autoAlpha: 1, x: 0, duration: 0.8, ease: 'power3.out', stagger: 0.15 });
      gsap.to($$('.book-steps b'), { scale: 1, duration: 0.6, ease: 'back.out(2.4)', stagger: 0.15, delay: 0.2 });
    });
    once(bookForm, () => {
      gsap.timeline()
        .to(bookForm, { autoAlpha: 1, y: 0, rotation: 0, duration: 1, ease: 'power4.out' })
        .to(fields, { autoAlpha: 1, y: 0, duration: 0.5, ease: 'power2.out', stagger: 0.05 }, 0.35);
    });
  }

  // faq: rows slide in from the right with their plus spinning into place; answers ease open
  const faqs = $$('.faq-list details');
  if (faqs.length) {
    const pluses = faqs.map((d) => $('summary span', d));
    gsap.set(faqs, { autoAlpha: 0, x: 90 });
    gsap.set(pluses, { rotation: -270, scale: 0 });
    once(faqs[0], () => {
      gsap.to(faqs, { autoAlpha: 1, x: 0, duration: 0.9, ease: 'power3.out', stagger: 0.1 });
      gsap.to(pluses, { rotation: 0, scale: 1, duration: 0.8, ease: 'back.out(2)', stagger: 0.1, delay: 0.35 });
    });
    faqs.forEach((d) => d.addEventListener('toggle', () => {
      const p = $('p', d);
      gsap.to($('summary span', d), { rotation: d.open ? 45 : 0, duration: 0.35, ease: 'back.out(2)' });
      if (d.open && p) gsap.fromTo(p, { autoAlpha: 0, y: -10 }, { autoAlpha: 1, y: 0, duration: 0.45, ease: 'power2.out' });
    }));
  }

  if (!fine) return;

  /* 5 ─ spotlight cards: a soft light follows the cursor and the card tilts a little */
  $$('.plan, .capability-grid article, .feature').forEach((card) => {
    card.classList.add('spot');
    gsap.set(card, { transformPerspective: 900 });
    const rx = gsap.quickTo(card, 'rotationX', { duration: 0.6, ease: 'power3' });
    const ry = gsap.quickTo(card, 'rotationY', { duration: 0.6, ease: 'power3' });
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      const x = e.clientX - r.left; const y = e.clientY - r.top;
      card.style.setProperty('--x', `${x}px`);
      card.style.setProperty('--y', `${y}px`);
      ry((x / r.width - 0.5) * 7);
      rx(-(y / r.height - 0.5) * 7);
    });
    card.addEventListener('pointerleave', () => {
      rx(0); ry(0);
      card.style.setProperty('--x', '-999px');
      card.style.setProperty('--y', '-999px');
    });
  });

  /* 6 ─ pointer accent: small dots fade along the mouse path */
  const trail = $('.cursor-trail');
  const trailDots = Array.from({ length: 32 }, () => ({
    element: document.createElement('span'),
    animation: null
  }));
  trail.append(...trailDots.map(({ element }) => element));
  const dotSpacing = 16;
  const maxDotsPerMove = 10;
  const dotFade = [
    { transform: 'scale(.92)', opacity: 0.5, offset: 0 },
    { transform: 'scale(1)', opacity: 0.6, offset: 0.08, easing: 'ease-out' },
    { transform: 'scale(.55)', opacity: 0, offset: 1 }
  ];
  let nextDot = 0;
  let lastPoint = null;
  const clearTrail = () => {
    lastPoint = null;
    for (const dot of trailDots) {
      dot.animation?.cancel();
      dot.animation = null;
    }
  };
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') {
      if (lastPoint) clearTrail();
      return;
    }
    const { clientX, clientY } = e;
    if (!lastPoint) {
      lastPoint = { x: clientX, y: clientY };
      return;
    }
    const dx = clientX - lastPoint.x;
    const dy = clientY - lastPoint.y;
    const distance = Math.hypot(dx, dy);
    if (distance < dotSpacing) return;
    const stepX = dx / distance;
    const stepY = dy / distance;
    // Spread dots across each fast swipe while keeping the last dot behind the pointer.
    const dotCount = Math.min(Math.floor(distance / dotSpacing), maxDotsPerMove);
    const spacing = Math.max(dotSpacing, (distance - dotSpacing) / (maxDotsPerMove - 1));
    for (let index = 0; index < dotCount; index++) {
      const dot = trailDots[nextDot];
      nextDot = (nextDot + 1) % trailDots.length;
      const remaining = distance - index * spacing;
      dot.animation?.cancel();
      dot.element.style.translate = `${clientX - stepX * remaining}px ${clientY - stepY * remaining}px`;
      dot.animation = dot.element.animate(dotFade, 230);
    }
    const remaining = Math.max(0, distance - dotCount * spacing);
    lastPoint = { x: clientX - stepX * remaining, y: clientY - stepY * remaining };
  }, { passive: true });
  root.addEventListener('pointerleave', clearTrail);
  window.addEventListener('blur', clearTrail);

  /* lightbox for the screenshots (works with or without motion) */
  function setupLightbox() {
    const box = document.createElement('div');
    box.className = 'lightbox';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', 'Screenshot');
    box.innerHTML = '<figure><img alt=""><figcaption><span></span><button type="button">Close ✕</button></figcaption></figure>';
    document.body.appendChild(box);
    const img = box.querySelector('img');
    const cap = box.querySelector('figcaption span');
    const closeBtn = box.querySelector('button');
    let last = null;
    const show = (fig) => {
      const src = fig.querySelector('img');
      img.src = src.currentSrc || src.src;
      img.alt = src.alt;
      cap.textContent = fig.querySelector('figcaption')?.textContent || '';
      last = fig;
      smoother?.paused(true);
      if (reduce) gsap.set(box, { autoAlpha: 1 });
      else gsap.fromTo(box, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.25 }) && gsap.fromTo(box.firstChild, { scale: 0.94, y: 20 }, { scale: 1, y: 0, duration: 0.45, ease: 'power3.out' });
      closeBtn.focus();
    };
    const hide = () => {
      if (box.style.visibility !== 'inherit' && getComputedStyle(box).visibility === 'hidden') return;
      gsap.to(box, { autoAlpha: 0, duration: reduce ? 0 : 0.2, onComplete: () => { smoother?.paused(false); last?.focus(); } });
    };
    document.querySelectorAll('.screen').forEach((fig) => {
      fig.setAttribute('tabindex', '0');
      fig.setAttribute('role', 'button');
      fig.setAttribute('aria-label', `Open ${fig.querySelector('figcaption')?.textContent || 'screenshot'} screenshot`);
      fig.addEventListener('click', () => show(fig));
      fig.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); show(fig); } });
    });
    box.addEventListener('click', (e) => { if (e.target === box || e.target === closeBtn) hide(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hide(); });
  }
})();
