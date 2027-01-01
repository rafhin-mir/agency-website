import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const phone = matchMedia('(max-width: 639px)');
const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s);
const $$ = <T extends HTMLElement>(s: string) => [...document.querySelectorAll<T>(s)];
const toFooter = () => scrollTo({ top: document.documentElement.scrollHeight });

// Runs on every page view. Everything it adds is removed by `page.abort()` before the next one.
let page = new AbortController();

function setup() {
  page = new AbortController();
  const { signal } = page;
  header(signal);
  clips(signal);
  lift(signal);
  if ($('#reel')) hero(signal);
  if ($('#contact-form')) contact(signal);
}

/* The bar hides on the way down, returns on the way up, and goes dark over light sections */
function header(signal: AbortSignal) {
  const bar = $('header')!;
  const light = $$('.light');
  let was = scrollY;
  const update = () => {
    if (Math.abs(scrollY - was) > 6 || scrollY < 80) {
      bar.classList.toggle('up', scrollY > was && scrollY > 80);
      was = scrollY;
    }
    bar.classList.toggle('on-light', light.some((el) => {
      const { top, bottom } = el.getBoundingClientRect();
      return top < 32 && bottom > 32;
    }));
  };
  addEventListener('scroll', update, { passive: true, signal });
  update();
}

/* Every loop on screen plays. The open tile is the wide one; on touch screens it is also the one showing its text. */
function clips(signal: AbortSignal) {
  const videos = $$<HTMLVideoElement>('[data-clip]');
  const tiles = $$('.tile');
  const seen = new Set<Element>();

  // The footer sits behind the page, so its clips count as on screen only once the page has lifted
  const lid = $('#lid')!;
  const isLifted = () => lid.getBoundingClientRect().bottom < innerHeight;
  let lifted = isLifted();

  const sync = () => {
    for (const video of videos) {
      if (!still && seen.has(video) && (lifted || !video.closest('footer'))) {
        video.play().then(() => video.classList.add('playing'), () => {});
      } else {
        video.pause();
      }
    }
  };
  addEventListener('scroll', () => {
    if (isLifted() === lifted) return;
    lifted = !lifted;
    sync();
  }, { passive: true, signal });

  const open = (tile: HTMLElement) => {
    if (tile.classList.contains('on')) return;
    for (const other of tile.parentElement!.children) other.classList.toggle('on', other === tile);
  };
  for (const tile of tiles) {
    tile.addEventListener('pointerenter', () => !phone.matches && open(tile), { signal });
    tile.addEventListener('focus', () => !phone.matches && open(tile), { signal });
  }

  const centre = () => {
    if (!phone.matches || !tiles.length) return;
    const distance = (tile: HTMLElement) => {
      const { top, height } = tile.getBoundingClientRect();
      return Math.abs(top + height / 2 - innerHeight / 2);
    };
    const nearest = tiles.reduce((a, b) => (distance(b) < distance(a) ? b : a));
    if (nearest.classList.contains('on') && tiles.filter((t) => t.classList.contains('on')).length === 1) return;
    for (const tile of tiles) tile.classList.toggle('on', tile === nearest);
  };
  addEventListener('scroll', centre, { passive: true, signal });
  centre();
  phone.addEventListener('change', () => {
    if (phone.matches) return centre();
    for (const row of $$('.row')) [...row.children].forEach((tile, i) => tile.classList.toggle('on', i === 0));
  }, { signal });

  const watch = new IntersectionObserver((entries) => {
    for (const e of entries) e.isIntersecting ? seen.add(e.target) : seen.delete(e.target);
    sync();
  }, { rootMargin: '25% 0px' }); // start just before they scroll in
  videos.forEach((video) => watch.observe(video));
  signal.addEventListener('abort', () => watch.disconnect());
}

/* The page lifts to reveal the footer fixed behind it */
function lift(signal: AbortSignal) {
  const lid = $('#lid')!;
  const footer = $('footer')!;
  let tween: gsap.core.Tween | undefined;

  const fit = () => {
    tween?.scrollTrigger?.kill();
    tween?.kill();
    gsap.set(lid, { clearProps: 'clipPath' });
    const height = footer.offsetHeight;
    const fits = height <= innerHeight && !still;
    document.body.classList.toggle('lifts', fits);
    lid.style.marginBottom = fits ? `${height}px` : '';
    if (!fits) return;
    tween = gsap.fromTo(lid,
      { clipPath: 'inset(0% 0% 0% 0% round 0px 0px 0px 0px)' },
      {
        clipPath: 'inset(0% 1.3% 0% 1.3% round 0px 0px 22px 22px)',
        ease: 'sine.inOut',
        immediateRender: false,
        scrollTrigger: { trigger: lid, start: 'bottom bottom', end: `+=${height}`, scrub: true },
      });
  };
  // Fires once straight away, then whenever the footer or the page changes size
  const size = new ResizeObserver(fit);
  size.observe(footer);
  size.observe(lid);
  addEventListener('resize', fit, { signal });

  // The footer is behind the page until the end, so bring it into view when it is asked for
  footer.addEventListener('focusin', () => {
    if (document.body.classList.contains('lifts') && footer.querySelector(':focus-visible')) toFooter();
  }, { signal });

  signal.addEventListener('abort', () => {
    size.disconnect();
    tween?.scrollTrigger?.kill();
    tween?.kill();
  });
}

/* The hero video and its full view */
function hero(signal: AbortSignal) {
  const reel = $<HTMLVideoElement>('#reel')!;
  const play = $('#play-reel')!;
  const close = $('#close-reel')!;
  let visible = true;
  const full = () => document.body.classList.contains('theatre');

  const sync = () => {
    if (visible && (!still || full())) reel.play().catch(() => {});
    else reel.pause();
  };

  const view = (on: boolean) => {
    if (on) scrollTo({ top: 0, behavior: 'instant' });
    document.body.classList.toggle('theatre', on);
    for (const el of $$('header, footer, .over, .hero ~ section')) el.inert = on;
    (on ? close : play).focus({ preventScroll: true });
    sync();
  };
  play.addEventListener('click', () => view(true), { signal });
  close.addEventListener('click', () => view(false), { signal });
  addEventListener('keydown', (e) => e.key === 'Escape' && full() && view(false), { signal });

  const watch = new IntersectionObserver(([e]) => { visible = e.isIntersecting; sync(); });
  watch.observe(reel);
  signal.addEventListener('abort', () => {
    watch.disconnect();
    for (const el of $$('header')) el.inert = false; // the header is kept between pages
  });
}

/* The contact form: checks each field, then posts it, or opens an email if no form service is set */
function contact(signal: AbortSignal) {
  const form = $<HTMLFormElement>('#contact-form')!;
  const status = $('#form-status')!;
  const button = form.querySelector('button')!;
  const fields = [...form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('[required]')];
  form.noValidate = true;

  const check = (field: (typeof fields)[number]) => {
    const ok = field.checkValidity() && field.value.trim() !== '';
    field.setAttribute('aria-invalid', String(!ok));
    document.getElementById(`${field.id}-error`)!.textContent = ok ? '' : field.dataset.error!;
    return ok;
  };
  for (const field of fields) {
    field.addEventListener('blur', () => field.value && check(field), { signal });
    field.addEventListener('input', () => field.ariaInvalid === 'true' && check(field), { signal });
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    status.textContent = '';
    const wrong = fields.filter((field) => !check(field));
    if (wrong.length) return wrong[0].focus();

    const data = new FormData(form);
    if (form.action.startsWith('mailto:')) {
      const subject = encodeURIComponent(`Project enquiry from ${data.get('name')}`);
      const body = encodeURIComponent(`${data.get('message')}\n\n${data.get('name')}\n${data.get('email')}`);
      location.href = `${form.action}?subject=${subject}&body=${body}`;
      status.textContent = 'Your email app should open with this ready to send.';
      return;
    }
    button.disabled = true;
    status.textContent = 'Sending…';
    try {
      const reply = await fetch(form.action, { method: 'POST', body: data, headers: { Accept: 'application/json' } });
      if (!reply.ok) throw new Error(String(reply.status));
      form.reset();
      status.textContent = 'Thanks. We’ll be in touch soon.';
    } catch {
      status.textContent = 'That didn’t send. Your message is still here, so try again or email us directly.';
    }
    button.disabled = false;
  }, { signal });
}

document.addEventListener('astro:before-swap', () => page.abort());
document.addEventListener('astro:page-load', setup);
