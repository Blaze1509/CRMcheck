/* CallFlow main page: pricing switch and booking form.
   Works with or without the motion layer (fx.js). The form posts to the CallFlow backend
   named in <meta name="callflow-api">; on localhost it uses http://localhost:4000. */
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const anim = () => window.gsap && !reduce;
  const refresh = () => window.ScrollTrigger && window.ScrollTrigger.refresh();

  /* billing switch: monthly / yearly, prices count to the new figure */
  const toggle = $('.bill-toggle');
  if (toggle) {
    const thumb = $('i', toggle);
    const buttons = $$('button', toggle);
    const fmt = (n) => n.toLocaleString('en-IN');
    const current = () => buttons.find((b) => b.getAttribute('aria-pressed') === 'true') || buttons[0];
    const place = (b) => {
      thumb.style.width = `${b.offsetWidth}px`;
      thumb.style.transform = `translateX(${b.offsetLeft - 4}px)`;
    };
    const set = (mode, animate) => {
      buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.bill === mode)));
      place(current());
      $$('.plan-price b').forEach((el) => {
        const to = Number(el.dataset[mode]);
        if (animate && anim()) {
          const o = { v: Number(el.textContent.replace(/\D/g, '')) };
          window.gsap.to(o, { v: to, duration: 0.7, ease: 'power3.out', onUpdate: () => { el.textContent = fmt(Math.round(o.v)); } });
          window.gsap.fromTo(el, { yPercent: mode === 'y' ? 18 : -18, opacity: 0.4 }, { yPercent: 0, opacity: 1, duration: 0.5, ease: 'power3.out' });
        } else {
          el.textContent = fmt(to);
        }
      });
      $$('.plan-bill').forEach((el) => { el.textContent = mode === 'y' ? 'billed yearly' : 'billed monthly'; });
    };
    buttons.forEach((b) => b.addEventListener('click', () => set(b.dataset.bill, true)));
    set('m', false);
    window.addEventListener('resize', () => place(current()));
    document.fonts?.ready.then(() => place(current()));
  }

  /* booking form */
  const form = $('.book-form');
  const done = $('.book-done');
  if (!form || !done) return;
  const error = $('.book-error', form);
  const plan = $('select[name="plan"]', form);
  const date = $('input[name="date"]', form);
  const today = new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD in local time
  date.min = today;

  // "Book a demo" on a plan card picks that plan in the form
  $$('a[data-plan]').forEach((a) => a.addEventListener('click', () => {
    plan.value = a.dataset.plan;
    plan.closest('.field').classList.remove('is-bad');
  }));

  const field = (name) => form.elements[name];
  const box = (el) => (el instanceof RadioNodeList ? $('.slots', form) : el).closest('.field');
  const digits = (v) => {
    const d = v.replace(/\D/g, '');
    return d.length === 12 && d.startsWith('91') ? d.slice(2) : d;
  };
  const CHECKS = [
    ['name', (v) => v.trim().length >= 2, 'Please add your name'],
    ['business', (v) => v.trim().length >= 2, 'Please add your business name'],
    ['phone', (v) => digits(v).length === 10, 'Please enter a 10-digit phone number'],
    ['email', (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()), 'Please enter a valid email'],
    ['team', (v) => !!v, 'Please choose your team size'],
    ['plan', (v) => !!v, 'Please choose a plan'],
    ['date', (v) => !!v && v >= today, 'Please pick a date from today onwards'],
    ['slot', (v) => !!v, 'Please pick a time'],
  ];

  const validate = () => {
    let first = null;
    CHECKS.forEach(([name, ok, msg]) => {
      const el = field(name);
      const bad = !ok(el.value);
      box(el).classList.toggle('is-bad', bad);
      if (bad && !first) first = { el, msg };
    });
    error.textContent = first ? first.msg : '';
    return first;
  };

  form.addEventListener('input', (e) => {
    const f = e.target.closest('.field');
    if (f && f.classList.contains('is-bad')) {
      f.classList.remove('is-bad');
      if (!$('.is-bad', form)) error.textContent = '';
    }
  });

  const local = ['localhost', '127.0.0.1'].includes(location.hostname);
  const api = ($('meta[name="callflow-api"]')?.content || (local ? 'http://localhost:4000' : '')).replace(/\/+$/, '');
  const send = async () => {
    const failed = 'We could not send your request. Please try again in a few minutes.';
    if (!api) { console.error('Set <meta name="callflow-api"> to the backend address'); throw new Error(failed); }
    let response;
    try {
      response = await fetch(`${api}/platform/demo-requests`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.fromEntries(new FormData(form))),
      });
    } catch { throw new Error(failed); }
    if (response.ok) return;
    const data = await response.json().catch(() => ({}));
    throw new Error([400, 429].includes(response.status) && data.error ? data.error : failed);
  };
  const button = $('button[type="submit"]', form);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (button.disabled) return;
    const bad = validate();
    if (bad) {
      const target = bad.el instanceof RadioNodeList ? bad.el[0] : bad.el;
      target.focus();
      if (anim()) window.gsap.fromTo(form, { x: -8 }, { x: 0, duration: 0.5, ease: 'elastic.out(1, 0.3)' });
      return;
    }
    error.textContent = '';
    button.disabled = true;
    try { await send(); }
    catch (failure) { error.textContent = failure.message; return; }
    finally { button.disabled = false; }
    const [y, m, d] = field('date').value.split('-').map(Number);
    const when = new Date(y, m - 1, d).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
    $('.book-sum', done).textContent = `${field('plan').value} demo for ${field('business').value.trim()}, ${when}, ${field('slot').value}.`;
    form.hidden = true;
    done.hidden = false;
    refresh();
    if (anim()) {
      const g = window.gsap;
      g.fromTo(done, { autoAlpha: 0, y: 30, scale: 0.97 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.7, ease: 'power3.out' });
      g.fromTo($('.book-tick', done), { scale: 0, rotation: -90 }, { scale: 1, rotation: 0, duration: 0.8, ease: 'back.out(2)', delay: 0.15 });
      const path = $('.book-tick path', done);
      path.setAttribute('pathLength', '1');
      g.fromTo(path, { strokeDasharray: 1, strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.6, ease: 'power2.out', delay: 0.45 });
      g.fromTo($$(':scope > :not(.book-tick)', done), { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 0.5, stagger: 0.08, delay: 0.3 });
    }
    $('h3', done).setAttribute('tabindex', '-1');
    $('h3', done).focus({ preventScroll: true });
  });

  $('.book-again', done).addEventListener('click', () => {
    form.reset();
    $$('.is-bad', form).forEach((f) => f.classList.remove('is-bad'));
    error.textContent = '';
    done.hidden = true;
    form.hidden = false;
    refresh();
    field('name').focus({ preventScroll: true });
  });
})();
