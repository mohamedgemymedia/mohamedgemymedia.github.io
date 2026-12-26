/* ============================================================================
   render.js — the only place page HTML is written.
   Imported by build.mjs (Node) and by /admin/admin.js (browser), so a page the
   admin saves is byte-identical to one the build writes.
   No DOM access: every function returns a string.
   ========================================================================== */

export const BASE = 'https://mohamedgemymedia.github.io';

/* The company brand, shown next to his own name in titles, descriptions and on the page. */
export const BRAND_EN = 'Mohamed Gemy Media';
export const BRAND_AR = 'محمد جيمي ميديا';
const brandLine = `<p class="tagline">${BRAND_AR} <span aria-hidden="true">·</span> <span dir="ltr">${BRAND_EN}</span></p>`;

export const esc = (s = '') =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const slugify = (s = '') =>
  String(s)
    .trim()
    .toLowerCase()
    .replace(/[\u064B-\u0652]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'item';

export const serviceUrl = (s) => `/services/${s.slug}/`;
export const workUrl = (w) => `/works/${w.slug}/`;
export const profileUrl = (p) => `/profiles/${p.slug}/`;

/* only http(s) links are ever rendered; anything else is dropped */
const safeUrl = (u) => {
  const v = String(u || '').trim();
  return /^https?:\/\//i.test(v) ? v : '';
};

/* a readable handle for a link, shown under the platform name like the home cards */
export const linkHandle = (u = '') => {
  const isChannelId = (value) => /^UC[A-Za-z0-9_-]{22}$/.test(value);
  const value = String(u).trim();
  if (isChannelId(value)) return '';
  try {
    const url = new URL(value);
    const host = url.hostname.replace(/^www\./, '').replace(/\.$/, '');
    const parts = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
    const isYouTube = /(?:^|\.)youtube\.com$/.test(host);
    if (host === 'studio.youtube.com' ||
        (isYouTube && parts[0]?.toLowerCase() === 'channel') ||
        parts.some(isChannelId)) return '';
    if (/(^|\.)wa\.me$/.test(host) || /whatsapp/.test(host)) {
      const num = url.pathname.replace(/\D/g, '');
      return num ? '+' + num : host;
    }
    const seg = parts.at(-1);
    return seg || host;
  } catch {
    return '';
  }
};

const waLink = (site, extra) =>
  'https://wa.me/' + site.phone.replace(/\D/g, '') + '?text=' + encodeURIComponent(extra || site.whatsappText);

/* ---------- icons ---------- */

/* The one place the platform list lives. The admin imports it, and the work
   pages and home links render from it, so adding a platform here adds it
   everywhere. */
export const PLATFORMS = {
  youtube: 'يوتيوب',
  tiktok: 'تيك توك',
  instagram: 'إنستجرام',
  facebook: 'فيسبوك',
  whatsapp: 'واتساب',
  telegram: 'تليجرام',
  x: 'إكس',
  snapchat: 'سناب شات',
  spotify: 'سبوتيفاي',
  applemusic: 'آبل ميوزك',
  soundcloud: 'ساوند كلاود',
  anghami: 'أنغامي',
  deezer: 'ديزر',
  youtubemusic: 'يوتيوب ميوزك',
};

const BRAND_ICONS = {
  youtube: '<path d="M21.6 7.2a2.8 2.8 0 0 0-2-2C17.9 4.8 12 4.8 12 4.8s-5.9 0-7.6.4a2.8 2.8 0 0 0-2 2A29 29 0 0 0 2 12a29 29 0 0 0 .4 4.8 2.8 2.8 0 0 0 2 2c1.7.4 7.6.4 7.6.4s5.9 0 7.6-.4a2.8 2.8 0 0 0 2-2A29 29 0 0 0 22 12a29 29 0 0 0-.4-4.8z"/><path d="M10 15.2V8.8L15.5 12z" fill="var(--icon-cut)"/>',
  tiktok:
    '<path d="M16.6 2h-3v13.1a2.6 2.6 0 1 1-2.6-2.6c.3 0 .6 0 .9.1V9.5a5.9 5.9 0 1 0 4.7 5.8V8.6a6.6 6.6 0 0 0 3.9 1.3V6.8a3.7 3.7 0 0 1-3.9-3.6V2z"/>',
  facebook:
    '<path d="M22 12a10 10 0 1 0-11.6 9.9v-7H7.9V12h2.5V9.8c0-2.5 1.5-3.9 3.7-3.9 1.1 0 2.2.2 2.2.2v2.4h-1.2c-1.2 0-1.6.8-1.6 1.6V12h2.7l-.4 2.9h-2.3v7A10 10 0 0 0 22 12z"/>',
  whatsapp:
    '<path d="M12 2a9.9 9.9 0 0 0-8.5 15L2 22l5.2-1.4A9.9 9.9 0 1 0 12 2zm0 18a8 8 0 0 1-4.1-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8 8 0 1 1 12 20zm4.5-5.9c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.5.1l-.8.9c-.1.2-.3.2-.5.1a6.6 6.6 0 0 1-3.2-2.8c-.1-.2 0-.4.1-.5l.7-.8c.1-.2.1-.3 0-.5l-.7-1.7c-.1-.3-.3-.3-.5-.3h-.5c-.2 0-.5.1-.7.4-.3.3-.9 1-.9 2.2s.9 2.5 1 2.7c.1.2 1.7 2.7 4.2 3.7 1.6.6 2.2.7 3 .6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2z"/>',
  instagram:
    '<path d="M8 3.2h8A4.8 4.8 0 0 1 20.8 8v8a4.8 4.8 0 0 1-4.8 4.8H8A4.8 4.8 0 0 1 3.2 16V8A4.8 4.8 0 0 1 8 3.2z" fill="none" stroke="currentColor" stroke-width="1.9"/><circle cx="12" cy="12" r="3.9" fill="none" stroke="currentColor" stroke-width="1.9"/><circle cx="17.1" cy="6.9" r="1.35"/>',
  telegram:
    '<path d="M21.7 4.4L2.9 11.3c-.8.3-.8 1.4.1 1.6l4.3 1.2 1.6 5c.2.8 1.2 1 1.8.4l2.3-2.2 4.3 3.2c.7.5 1.6.1 1.8-.7l3-13.8c.2-.9-.7-1.6-1.4-1.3zM9.4 13.9l8.3-5.2-6.4 6.1-.2 2.9z"/>',
  x: '<path d="M3 3h4.3l4.5 6.1L16.9 3h4l-6.7 8.5L21.3 21h-4.3l-4.9-6.6L6.4 21H2.4l7.1-9z"/>',
  snapchat:
    '<path d="M12 3.4c2.6 0 4.2 1.9 4.2 4.4 0 .9-.1 1.7-.1 2.3.5.2 1-.4 1.5-.2.5.2.4.9-.1 1.3-.4.3-1 .6-1 1.1 0 .5.8 1.4 2 1.9.6.2.5.7-.1.9-.7.2-1.2.2-1.4.6-.1.3 0 .7-.4.8-.5.1-1.2-.3-2-.3-1.4 0-1.7 1.6-3.6 1.6s-2.2-1.6-3.6-1.6c-.8 0-1.5.4-2 .3-.4-.1-.3-.5-.4-.8-.2-.4-.7-.4-1.4-.6-.6-.2-.7-.7-.1-.9 1.2-.5 2-1.4 2-1.9 0-.5-.6-.8-1-1.1-.5-.4-.6-1.1-.1-1.3.5-.2 1 .4 1.5.2 0-.6-.1-1.4-.1-2.3 0-2.5 1.6-4.4 4.2-4.4z"/>',
  spotify:
    '<circle cx="12" cy="12" r="9.4" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M7.4 9.6c3.2-.8 6.4-.4 9.2 1.1M8 12.6c2.6-.6 5.2-.3 7.6 1M8.6 15.5c2-.5 4-.2 5.9.8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
  applemusic:
    '<path d="M9 18.2V6.6l9-2.2v11.4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="6.8" cy="18.2" r="2.6"/><circle cx="15.8" cy="15.8" r="2.6"/>',
  soundcloud:
    '<path d="M3 15.6v-3.2M5.5 16.2v-5.4M8 16.6V9.4M10.5 17V8M13 17V7.4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M15.6 17h2.5a3 3 0 0 0 0-6c-.2-2.6-2.2-4.5-4.6-4.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  anghami:
    '<path d="M4 16.6c2.6-6.2 5.1-9.2 8-9.2s5.4 3 8 9.2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="16.8" r="2.4"/>',
  deezer: '<path d="M3 17.2h3.8v3H3zM8.2 13.4h3.8v6.8H8.2zM13.4 9.6h3.8v10.6h-3.8zM18.6 5.8H22v14.4h-3.4z"/>',
  youtubemusic:
    '<circle cx="12" cy="12" r="9.3" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M10 8.8l6 3.2-6 3.2z"/>',
};

const SERVICE_ICONS = {
  montage:
    '<rect class="dr" x="2.6" y="9.2" width="18.8" height="11.8" rx="2.6"/><path class="dr" d="M2.9 9.2l2.4-4.6 3.3 1.7 2.9-1.7 3.3 1.7 2.9-1.7 3.2 4.6"/>',
  spark:
    '<path class="dr" d="M12 2.8v3.4M12 17.8v3.4M2.8 12h3.4M17.8 12h3.4"/><circle class="dr" cx="12" cy="12" r="4.4"/><path class="dr" d="M18.6 5.4l1.9-1.9M5.4 18.6l-1.9 1.9"/>',
  pen: '<path class="dr" d="M4 20l4.6-1.2L20.2 7.2a2.2 2.2 0 0 0-3.1-3.1L5.2 15.8 4 20z"/><path class="dr" d="M14.6 5.6l4 4"/>',
  speaker:
    '<path class="dr" d="M3.4 10.2v3.6a2 2 0 0 0 2 2h1.5l8.6 4V4.2l-8.6 4H5.4a2 2 0 0 0-2 2z"/><path class="dr" d="M19.4 8.6a5.4 5.4 0 0 1 0 6.8"/>',
  search: '<circle class="dr" cx="10.6" cy="10.6" r="6.8"/><path class="dr" d="M15.6 15.6L21 21M8 10.6h5.2M10.6 8v5.2"/>',
};

const brandIcon = (b) =>
  `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true">${BRAND_ICONS[b] || BRAND_ICONS.whatsapp}</svg>`;

const platformsOf = (w) => {
  if (Array.isArray(w.platforms) && w.platforms.length)
    return w.platforms.filter((p) => p && p.brand && safeUrl(p.url)).map((p) => ({ brand: p.brand, url: safeUrl(p.url) }));
  const legacy = ['youtube', 'tiktok', 'instagram', 'facebook', 'telegram', 'whatsapp'].filter((b) => safeUrl(w[b]));
  return legacy.map((b) => ({ brand: b, url: safeUrl(w[b]) }));
};

const platformName = (b) => PLATFORMS[b] || b;

const serviceIcon = (i) =>
  `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${
    SERVICE_ICONS[i] || SERVICE_ICONS.montage
  }</svg>`;

const badge =
  '<span class="vbadge" role="img" aria-label="حساب موثّق"><svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path d="M12 1.8l2.6 2 3.2-.3 1 3.1 2.6 2-1.4 3 .4 3.2-3 1.2-1.9 2.6-3.1-.9-3.1.9-1.9-2.6-3-1.2.4-3.2-1.4-3 2.6-2 1-3.1 3.2.3z" fill="url(#badgeGrad)"/><path d="M8.4 12.3l2.3 2.3 4.7-4.9" fill="none" stroke="#07070c" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/><defs><linearGradient id="badgeGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a855f7"/><stop offset="1" stop-color="#22d3ee"/></linearGradient></defs></svg></span>';

const arrowIcon =
  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 6l-6 6 6 6"/></svg>';

const shareIcon =
  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5.5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="18.5" r="2.6"/><path d="M8.3 10.8l7.4-4M8.3 13.2l7.4 4"/></svg>';

const themeToggle = (label = 'تبديل الوضع الليلي والنهاري') =>
  `<button class="theme-toggle" id="themeToggle" type="button" aria-label="${label}" aria-pressed="false">
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
    <circle class="sun-core" cx="12" cy="12" r="4.2"/>
    <g class="sun-rays"><path d="M12 2.6v2.2M12 19.2v2.2M2.6 12h2.2M19.2 12h2.2M5.4 5.4l1.6 1.6M17 17l1.6 1.6M18.6 5.4L17 7M7 17l-1.6 1.6"/></g>
    <path class="moon" d="M20 14.4A8.4 8.4 0 0 1 9.6 4a8.4 8.4 0 1 0 10.4 10.4z"/>
  </svg>
</button>`;

/* ---------- head ---------- */

function head({ site, title, description, path, image, jsonld, noindex, locale = 'ar_EG' }) {
  const url = BASE + path;
  const img = esc(BASE + (image || '/assets/og-image.jpg'));
  return `<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="robots" content="${noindex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large, max-snippet:-1'}">
<link rel="canonical" href="${url}">
<meta name="author" content="${esc(site.name)}">
<meta name="theme-color" content="#07070c" media="(prefers-color-scheme: dark)">
<meta name="theme-color" content="#f3f4fa" media="(prefers-color-scheme: light)">
<meta property="og:type" content="profile">
<meta property="og:site_name" content="${esc(site.brand)}">
<meta property="og:locale" content="${esc(locale)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${img}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(site.name)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${img}">
<link rel="icon" href="/assets/favicon.ico" sizes="any">
<link rel="icon" type="image/png" sizes="32x32" href="/assets/favicon-32.png">
<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
<link rel="preload" href="/assets/fonts/cairo-arabic.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/assets/fonts/cairo-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/site.css?v=8">
<script>(function(){try{var s=localStorage.getItem('mg-theme');var t=s||(window.matchMedia('(prefers-color-scheme: light)').matches?'light':'dark');document.documentElement.dataset.theme=t;if(sessionStorage.getItem('mg-seen'))document.documentElement.classList.add('seen');document.documentElement.classList.add('js');}catch(e){}})();</script>${jsonld ? '\n<script type="application/ld+json">' + JSON.stringify(jsonld).replace(/</g, '\\u003c') + '</script>' : ''}`;
}

/* ---------- shared blocks ---------- */

const background = `<div class="bg" aria-hidden="true">
  <span class="blob b1"></span><span class="blob b2"></span><span class="blob b3"></span>
  <canvas id="particles"></canvas>
  <span class="spotlight" id="spotlight"></span>
</div>`;

const toast = '<div class="toast" id="toast" role="status" aria-live="polite"></div>';

const footer = (content) => { const site = content.site; return `<footer class="foot">
  <p class="foot-name">${esc(BRAND_EN)}</p>
  <p class="foot-tag">${esc(site.tagline.replace(/\.$/, ''))}</p>
  <p class="foot-copy">© <span id="year">2026</span> ${esc(BRAND_AR)} — كل الحقوق محفوظة</p>
  <p class="foot-links">
    <a href="https://wa.me/${site.phone.replace(/\D/g, '')}" target="_blank" rel="noopener">واتساب</a>
    <span aria-hidden="true">·</span>
    <a href="https://youtube.com/@AlamBogy" target="_blank" rel="noopener">يوتيوب</a>
    <span aria-hidden="true">·</span>
    <a href="https://tiktok.com/@alambogy_" target="_blank" rel="noopener">تيك توك</a>
  </p>
</footer>`; };

const cta = (site, url = waLink(site), labels = {}) => `<section class="cta" aria-labelledby="cta-title">
  <h2 id="cta-title" class="sr-only">${esc(labels.title || 'اطلب خدمتك')}</h2>
  <a class="cta-btn" href="${esc(url)}" target="_blank" rel="noopener">
    <span class="cta-glow" aria-hidden="true"></span>
    <svg class="cta-ico" viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true">${BRAND_ICONS.whatsapp}</svg>
    <span>${esc(labels.btn || 'اطلب خدمتك على واتساب')}</span>
  </a>
  ${site.ctaNote ? `<p class="cta-note">${esc(site.ctaNote)}</p>` : ''}
</section>`;

const topbar = (site, backHref, backLabel) => `<header class="topbar">
  <a class="back" href="${backHref}">${arrowIcon}<span>${esc(backLabel)}</span></a>
  <a class="topbar-id" href="/">
    <img src="/assets/profile.webp" width="40" height="40" alt="${esc(site.displayName || 'Mohamed Gemy')}" decoding="async">
    <span>${esc(site.displayName || 'Mohamed Gemy')}</span>
  </a>
</header>`;

const shell = ({ headHtml, body, mainClass = '', scriptVersion = '', lang = 'ar', dir = 'rtl', skipLabel = 'تخطَّ إلى المحتوى' }) => `<!doctype html>
<html lang="${lang}" dir="${dir}">
<head>
${headHtml}
</head>
<body>
<a class="skip" href="#main">${esc(skipLabel)}</a>
${background}
${themeToggle()}
<main id="main" class="${mainClass || (/class="topbar"/.test(body) ? 'main-wide' : '')}">
${body}
</main>
${toast}
<script src="/assets/site.js${scriptVersion}" defer></script>
</body>
</html>
`;

/* ---------- home ---------- */

const linkCard = (l) => `<a class="link-card" href="${esc(safeUrl(l.url) || '#')}" target="_blank" rel="noopener" aria-label="${esc(l.name)}${l.handle ? `، ${esc(l.handle)}` : ''}" data-brand="${esc(l.brand)}">
      <span class="lc-icon" aria-hidden="true">${brandIcon(l.brand)}</span>
      <span class="lc-text"><span class="lc-name">${esc(l.name)}</span>${l.handle ? `<span class="lc-handle" dir="ltr">${esc(l.handle)}</span>` : ''}</span>
      <span class="lc-arrow" aria-hidden="true">${arrowIcon}</span>
    </a>`;

const serviceRow = (s) => `<li class="svc reveal">
        <span class="svc-icon" aria-hidden="true">${serviceIcon(s.icon)}</span>
        <div class="svc-body">
          <h3><a href="${serviceUrl(s)}">${esc(s.title)}</a></h3>
          <p>${esc(s.short)}</p>
        </div>
      </li>`;

const workCard = (w, i) => `<a class="work-card reveal" href="${workUrl(w)}" style="--i:${i}">
      <span class="work-thumb">${
        w.image ? `<img src="${esc(w.image)}" alt="${esc(w.title)}" loading="lazy" decoding="async">` : ''
      }</span>
      <span class="work-body">
        <span class="work-title">${esc(w.title)}</span>
        ${w.caption ? `<span class="work-cap">${esc(w.caption)}</span>` : ''}
        ${
          platformsOf(w).length
            ? `<span class="work-plats">${platformsOf(w)
                .map((p) => `<span class="plat-chip" data-brand="${esc(p.brand)}">${esc(platformName(p.brand))}</span>`)
                .join('')}</span>`
            : ''
        }
      </span>
    </a>`;

const pageLoader = `<div class="loader" id="loader" aria-hidden="true">
  <svg class="mono" viewBox="0 0 140 120" width="104" height="90" fill="none" stroke="url(#mgGrad)" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">
    <defs><linearGradient id="mgGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a855f7"/><stop offset="1" stop-color="#22d3ee"/></linearGradient></defs>
    <path class="d d1" d="M12 92V30l24 34 24-34v62"/>
    <path class="d d2" d="M118 43A26 26 0 1 0 118 79V61H100"/>
  </svg>
</div>`;

const pageAvatar = (photo, name, opts = {}) => `<div class="avatar-wrap">
      <span class="avatar-glow" aria-hidden="true"></span>
      <span class="avatar-ring" aria-hidden="true"></span>
      ${photo
        ? `<img class="avatar${opts.full ? ' avatar--full' : ''}" src="${esc(photo)}" width="512" height="512" alt="${esc(name)}" fetchpriority="high" decoding="async">`
        : `<span class="avatar avatar--empty" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="9" r="3.5"/><path d="M4.9 20.2c.8-3.6 3.6-5.7 7.1-5.7s6.3 2.1 7.1 5.7"/></svg></span>`}
    </div>`;

const pageTagline = (text) => `<p class="tagline">
      <span class="tw-wrap" dir="ltr"><span class="tw" id="tw" data-text="${esc(text)}">${esc(text)}</span><span class="cursor" aria-hidden="true"></span></span>
    </p>`;

const pageShare = (name, label = 'مشاركة الموقع') => `<button class="share" id="shareBtn" type="button"${name ? ` data-share-text="${esc(name)}"` : ''}>${shareIcon}<span>${esc(label)}</span></button>`;

const pageStats = (stats) => `<ul class="stats">
${stats
  .map(
    (s) =>
      `      <li><b class="count" dir="ltr" data-count="${Number(s.value)}" data-prefix="${esc(s.prefix || '')}" data-suffix="${esc(
        s.suffix || ''
      )}">${esc((s.prefix || '') + s.value + (s.suffix || ''))}</b><span>${esc(s.label)}</span></li>`
  )
  .join('\n')}
    </ul>`;

export const PROFILE_STATS = [
  { key: 'projects', label: 'مشروع منفّذ', prefix: '+', suffix: '' },
  { key: 'clients', label: 'عميل', prefix: '+', suffix: '' },
  { key: 'years', label: 'سنين خبرة', prefix: '', suffix: '+' },
];

const profileStats = (p) => PROFILE_STATS.flatMap(({key, ...stat}) => {
  const raw = p.stats?.[key];
  const value = Number(raw);
  const label = (p.statLabels && String(p.statLabels[key] || '').trim()) || stat.label;
  return raw !== undefined && raw !== null && raw !== '' && Number.isSafeInteger(value) && value >= 0 ? [{...stat, label, value}] : [];
});

/* Every profile page carries the site owner's footer, not the profile owner's. */
const PROFILE_FOOTER_NAME = 'Mohamed Gemy';
const PROFILE_FOOTER_RIGHTS = 'Mohamed Gemy — All rights reserved';

const profileFooter = (p, links) => `<footer class="foot">
  <p class="foot-name">${esc(p.footerName || PROFILE_FOOTER_NAME)}</p>
  ${p.tagline ? `<p class="foot-tag">${esc(p.tagline.replace(/\.$/, ''))}</p>` : ''}
  <p class="foot-copy" dir="ltr">© <span id="year">2026</span> ${esc(p.footerRights || PROFILE_FOOTER_RIGHTS)}</p>
  ${links.length ? `<p class="foot-links">
    ${links.map((l) => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.name)}</a>`).join(' <span aria-hidden="true">·</span> ')}
  </p>` : ''}
</footer>`;

export function renderHome(content) {
  const { site, stats, links, services, works = [] } = content;
  const sameAs = [
    ...new Set(
      links
        .filter((l) => l.brand !== 'whatsapp' && safeUrl(l.url))
        .map((l) => safeUrl(l.url))
        .concat((site.sameAsExtra || []).map((u) => safeUrl(u)).filter(Boolean))
    ),
  ];
  const jsonld = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Person',
        '@id': BASE + '/#person',
        name: site.name,
        alternateName: ['Mohamed Gemy', 'Mohamed Gemi', 'Alam Bogy', 'عالم بوجي'],
        jobTitle: 'مونتير ومصمم وصانع محتوى',
        description: site.bio,
        image: BASE + '/assets/og-image.jpg',
        url: BASE + '/',
        telephone: site.phone,
        knowsAbout: services.map((s) => s.title),
        sameAs,
      },
      {
        '@type': 'WebSite',
        '@id': BASE + '/#website',
        url: BASE + '/',
        name: site.name,
        inLanguage: 'ar',
        publisher: { '@id': BASE + '/#person' },
      },
      {
        '@type': 'ProfessionalService',
        '@id': BASE + '/#service',
        name: site.name + ' — خدمات المونتاج والتصميم والتسويق',
        description: services.map((s) => s.short).join(' '),
        url: BASE + '/',
        image: BASE + '/assets/og-image.jpg',
        telephone: site.phone,
        priceRange: '$$',
        areaServed: { '@type': 'Country', name: 'مصر' },
        founder: { '@id': BASE + '/#person' },
        hasOfferCatalog: {
          '@type': 'OfferCatalog',
          name: 'الخدمات',
          itemListElement: services.map((s) => ({
            '@type': 'Offer',
            itemOffered: { '@type': 'Service', name: s.title, url: BASE + serviceUrl(s) },
          })),
        },
      },
    ],
  };

  const worksBlock = works.length
    ? `  <section class="works-home" aria-labelledby="works-title">
    <div class="sec-head">
      <h2 id="works-title" class="sec-title">أعمالي</h2>
      <a class="sec-more" href="/works/">كل الأعمال ${arrowIcon}</a>
    </div>
    <div class="work-list">
${works.slice(0, 3).map(workCard).join('\n')}
    </div>
  </section>

`
    : '';

  const body = `${pageLoader}

  <header class="hero">
    ${pageAvatar(site.photo || '/assets/profile.webp', site.displayName || 'Mohamed Gemy')}

    <h1 class="name">
      <span class="grad-text">${esc(site.displayName || 'Mohamed Gemy')}</span>
      ${badge}
    </h1>

    ${brandLine}

    <p class="bio">${esc(site.bio)}</p>

    ${pageTagline(site.tagline)}

    ${pageShare()}
  </header>

  <nav class="links" aria-label="حساباتي على السوشيال ميديا">
    ${links.map(linkCard).join('\n    ')}
  </nav>

${worksBlock}  <section class="services" aria-labelledby="services-title">
    <h2 id="services-title" class="sec-title">الخدمات</h2>

    ${pageStats(stats)}

    <ul class="svc-list">
      ${services.map(serviceRow).join('\n      ')}
    </ul>
    <p class="sec-more-wrap"><a class="sec-more" href="/services/">تفاصيل كل خدمة ${arrowIcon}</a></p>
  </section>

  <p class="sec-more-wrap"><a class="sec-more" href="https://mansheet.github.io/articles/mohamed-gemy.html">محمد جيمي — خبير سوشيال ميديا ${arrowIcon}</a></p>

  ${cta(site)}

  ${footer(content)}`;

  return shell({
    headHtml: head({
      site,
      title: `${site.name} (${BRAND_EN}) — مونتاج وفيديوهات AI وتصميم وتسويق وSEO`,
      description: site.description,
      path: '/',
      jsonld,
    }),
    body,
  });
}

/* ---------- services ---------- */

export function renderServicesIndex(content) {
  const { site, services } = content;
  const body = `${topbar(site, '/', 'الرئيسية')}

  <article class="page-head">
    <p class="kicker">الخدمات</p>
    <h1 class="page-title">خمس خدمات، وكل واحدة ليها صفحة</h1>
    ${brandLine}
    <p class="lead">اللي تحت بيشرح كل خدمة بتعمل إيه بالظبط، وإمتى تحتاجها.</p>
  </article>

  <ul class="svc-list svc-list--pages">
    ${services
      .map(
        (s, i) => `<li class="svc reveal" style="--i:${i}">
      <span class="svc-icon" aria-hidden="true">${serviceIcon(s.icon)}</span>
      <div class="svc-body">
        <h2 class="svc-h"><a href="${serviceUrl(s)}">${esc(s.title)}</a></h2>
        <p>${esc(s.short)}</p>
      </div>
      <span class="svc-go" aria-hidden="true">${arrowIcon}</span>
    </li>`
      )
      .join('\n    ')}
  </ul>

  ${cta(site)}

  ${footer(content)}`;

  return shell({
    headHtml: head({
      site,
      title: 'الخدمات | ' + site.name + ' (' + BRAND_EN + ')',
      description: 'خدمات محمد جيمي ميديا (Mohamed Gemy Media): المونتاج الاحترافي، فيديوهات الذكاء الاصطناعي، التصميم الجرافيكي، إدارة وتسويق السوشيال ميديا، وتحسين محركات البحث SEO.',
      path: '/services/',
      jsonld: {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: 'الخدمات',
        url: BASE + '/services/',
        inLanguage: 'ar',
        hasPart: services.map((s) => ({ '@type': 'Service', name: s.title, url: BASE + serviceUrl(s) })),
      },
    }),
    body,
  });
}

export function renderServicePage(content, s) {
  const { site, services } = content;
  const others = services.filter((x) => x.slug !== s.slug).slice(0, 4);
  const body = `${topbar(site, '/services/', 'كل الخدمات')}

  <article class="detail">
    <p class="kicker">خدمة</p>
    <h1 class="page-title">${esc(s.title)}</h1>
    ${brandLine}
    <p class="lead">${esc(s.short)}</p>
    <div class="prose">
${s.body.map((p) => `      <p>${esc(p)}</p>`).join('\n')}
    </div>
    <div class="detail-cta">
      <a class="cta-btn" href="${waLink(site, 'السلام عليكم محمد، عايز أطلب خدمة ' + s.title + ' من موقعك.')}" target="_blank" rel="noopener">
        <span class="cta-glow" aria-hidden="true"></span>
        <span>اطلب ${esc(s.title)} على واتساب</span>
      </a>
      <p class="cta-note">${esc(site.ctaNote)}</p>
    </div>
  </article>

  <section class="related" aria-labelledby="rel-title">
    <h2 id="rel-title" class="sec-title">خدمات تانية</h2>
    <ul class="svc-list">
      ${others
        .map(
          (o) => `<li class="svc">
        <span class="svc-icon" aria-hidden="true">${serviceIcon(o.icon)}</span>
        <div class="svc-body">
          <h3><a href="${serviceUrl(o)}">${esc(o.title)}</a></h3>
          <p>${esc(o.short)}</p>
        </div>
      </li>`
        )
        .join('\n      ')}
    </ul>
  </section>

  ${footer(content)}`;

  return shell({
    headHtml: head({
      site,
      title: `${s.title} | ${site.name} (${BRAND_EN})`,
      description: `${s.title} من محمد جيمي ميديا (Mohamed Gemy Media): ${s.short}`,
      path: serviceUrl(s),
      jsonld: {
        '@context': 'https://schema.org',
        '@type': 'Service',
        name: s.title,
        description: s.short,
        serviceType: s.title,
        url: BASE + serviceUrl(s),
        provider: { '@type': 'Person', name: site.name, url: BASE + '/', telephone: site.phone },
        areaServed: { '@type': 'Country', name: 'مصر' },
      },
    }),
    body,
  });
}

/* ---------- works ---------- */

export function renderWorksIndex(content) {
  const { site, works = [] } = content;
  const list = works.length
    ? `<div class="work-list">
${works.map(workCard).join('\n')}
    </div>`
    : `<p class="empty">مفيش أعمال منشورة لسه. أول ما يضيف عمل من لوحة التحكم هيظهر هنا بصورته ووصفه.</p>`;

  const body = `${topbar(site, '/', 'الرئيسية')}

  <article class="page-head">
    <p class="kicker">أعمالي</p>
    <h1 class="page-title">شغل منفّذ</h1>
    ${brandLine}
    <p class="lead">كل عمل بصورة ووصف، وصفحة مستقلة تقدر تشاركها لوحدها.</p>
  </article>

  ${list}

  ${cta(site)}

  ${footer(content)}`;

  return shell({
    headHtml: head({
      site,
      title: 'أعمالي | ' + site.name + ' (' + BRAND_EN + ')',
      description: 'أعمال محمد جيمي ميديا (Mohamed Gemy Media): مونتاج، فيديوهات AI، تصميم، وسوشيال ميديا.',
      path: '/works/',
      jsonld: {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: 'أعمالي',
        url: BASE + '/works/',
        inLanguage: 'ar',
        hasPart: works.map((w) => ({ '@type': 'CreativeWork', name: w.title, url: BASE + workUrl(w) })),
      },
    }),
    body,
  });
}

export function renderWorkPage(content, w) {
  const { site, works = [] } = content;
  const others = works.filter((x) => x.slug !== w.slug).slice(0, 4);
  const out = [];
  if (safeUrl(w.link)) out.push(`<a class="pill-btn" href="${esc(safeUrl(w.link))}" target="_blank" rel="noopener">شوف العمل</a>`);
  for (const p of platformsOf(w))
    out.push(
      `<a class="pill-btn plat-btn" data-brand="${esc(p.brand)}" href="${esc(p.url)}" target="_blank" rel="noopener">` +
        `<span class="plat-dot" aria-hidden="true"></span>شوف على ${esc(platformName(p.brand))}</a>`
    );

  const body = `${topbar(site, '/works/', 'كل الأعمال')}

  <article class="detail detail--work">
    <p class="kicker">عمل</p>
    <h1 class="page-title">${esc(w.title)}</h1>
    ${brandLine}
    ${
      w.image
        ? `<figure class="work-hero"><img src="${esc(w.image)}" alt="${esc(w.title)}" decoding="async"></figure>`
        : ''
    }
    ${w.caption ? `<p class="lead">${esc(w.caption)}</p>` : ''}
    ${w.body && w.body.length ? `<div class="prose">${w.body.map((p) => `<p>${esc(p)}</p>`).join('')}</div>` : ''}
    ${out.length ? `<div class="work-actions">${out.join('')}</div>` : ''}
  </article>

  ${
    others.length
      ? `<section class="related" aria-labelledby="rel-title">
    <h2 id="rel-title" class="sec-title">أعمال تانية</h2>
    <div class="work-list">
${others.map(workCard).join('\n')}
    </div>
  </section>`
      : ''
  }

  ${footer(content)}`;

  return shell({
    headHtml: head({
      site,
      title: `${w.title} | ${site.name} (${BRAND_EN})`,
      description: `${w.caption || w.title} — محمد جيمي ميديا (Mohamed Gemy Media)`,
      path: workUrl(w),
      image: w.image || undefined,
      jsonld: {
        '@context': 'https://schema.org',
        '@type': 'CreativeWork',
        name: w.title,
        description: w.caption || w.title,
        url: BASE + workUrl(w),
        image: w.image ? BASE + w.image : BASE + '/assets/og-image.jpg',
        creator: { '@type': 'Person', name: site.name, url: BASE + '/' },
      },
    }),
    body,
  });
}

/* ---------- 404 ---------- */

export function render404(content) {
  const { site } = content;
  const body = `${topbar(site, '/', 'الرئيسية')}

  <article class="page-head page-head--404">
    <p class="kicker">404</p>
    <h1 class="page-title">الصفحة دي مش موجودة</h1>
    <p class="lead">يمكن اللينك اتغيّر أو الصفحة اتشالت. ارجع للصفحة الرئيسية أو كلّم محمد على واتساب.</p>
    <div class="work-actions">
      <a class="pill-btn" href="/">الرئيسية</a>
      <a class="pill-btn" href="/services/">الخدمات</a>
      <a class="pill-btn" href="/works/">أعمالي</a>
    </div>
  </article>

  ${footer(content)}`;

  return shell({
    headHtml: head({
      site,
      title: 'الصفحة مش موجودة | ' + site.name + ' (' + BRAND_EN + ')',
      description: 'الصفحة المطلوبة مش موجودة.',
      path: '/404.html',
      noindex: true,
    }),
    body,
  });
}

/* ---------- profiles ---------- */

const personCard = (p, i) => `<a class="work-card work-card--person reveal" href="${profileUrl(p)}" style="--i:${i}">
      <span class="work-thumb">${
        p.photo ? `<img src="${esc(p.photo)}" alt="${esc(p.name)}" loading="lazy" decoding="async">` : ''
      }</span>
      <span class="work-body">
        <span class="work-title">${esc(p.name)}</span>
        ${p.role ? `<span class="work-cap">${esc(p.role)}</span>` : ''}
        ${
          (p.links || []).length
            ? `<span class="work-plats">${p.links
                .slice(0, 5)
                .map((l) => `<span class="plat-chip" data-brand="${esc(l.brand)}">${esc(platformName(l.brand))}</span>`)
                .join('')}</span>`
            : ''
        }
      </span>
    </a>`;

export function renderProfilesIndex(content) {
  const { site, profiles = [] } = content;
  const list = profiles.length
    ? `<div class="work-list">
${profiles.map(personCard).join('\n')}
    </div>`
    : `<p class="empty">مفيش بروفايلات لسه. أول ما يضيف بروفايل من لوحة التحكم هيظهر هنا بصورته ولينكاته.</p>`;

  const body = `${topbar(site, '/', 'الرئيسية')}

  <article class="page-head">
    <p class="kicker">البروفايلات</p>
    <h1 class="page-title">ناس بنشتغل معاها</h1>
    ${brandLine}
    <p class="lead">كل بروفايل بصورة ونبذة ولينكات، وصفحة مستقلة تقدر تشاركها لوحدها.</p>
  </article>

  ${list}

  ${cta(site)}

  ${footer(content)}`;

  return shell({
    headHtml: head({
      site,
      title: 'البروفايلات | ' + site.name + ' (' + BRAND_EN + ')',
      description: 'بروفايلات محمد جيمي ميديا (Mohamed Gemy Media): صور ونبذات ولينكات، وكل واحد بصفحة مستقلة.',
      path: '/profiles/',
      jsonld: {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: 'البروفايلات',
        url: BASE + '/profiles/',
        inLanguage: 'ar',
        hasPart: profiles.map((p) => ({ '@type': 'Person', name: p.name, url: BASE + profileUrl(p) })),
      },
    }),
    body,
  });
}

const profileServiceRow = (s) => {
  const detail = (s.detail || []).map((d) => String(d || '').trim()).filter(Boolean);
  return `<li class="svc reveal">
        <span class="svc-icon" aria-hidden="true">${serviceIcon(s.icon)}</span>
        <div class="svc-body"><h3>${esc(s.title)}</h3>${s.short ? `<p>${esc(s.short)}</p>` : ''}${
    detail.length ? `<div class="svc-detail">${detail.map((d) => `<p>${esc(d)}</p>`).join('')}</div>` : ''
  }</div>
      </li>`;
};

export function renderProfilePage(_content, p) {
  const links = (p.links || [])
    .filter((l) => l && safeUrl(l.url))
    .map((l) => ({
      brand: l.brand,
      name: l.label || platformName(l.brand),
      handle: l.showHandle === false ? '' : linkHandle(l.url),
      url: safeUrl(l.url),
    }));
  const stats = profileStats(p);
  const services = (p.services || []).filter((s) => s?.title?.trim());
  const whatsapp = links.find((l) => {
    if (l.brand !== 'whatsapp') return false;
    try { return /^(?:wa\.me|(?:[a-z]+\.)?whatsapp\.com)$/.test(new URL(l.url).hostname); }
    catch { return false; }
  });
  const role = (p.role || '').trim();
  const roleClean = role
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
  const jobTitle = (p.jobTitle || roleClean).trim();
  const description = [p.name, roleClean].filter(Boolean).join(' — ') || p.bio?.[0] || p.name;
  const gallery = (p.gallery || []).filter((g) => g && /^(https?:\/\/|\/)/i.test(String(g.image || '').trim())).slice(0, 6);
  const galleryHtml = gallery.length ? `<section class="works-home" aria-labelledby="works-title">
    <h2 id="works-title" class="sec-title">من أعماله</h2>
    <div class="work-list">
      ${gallery.map((g, i) => `<figure class="work-card reveal" style="--i:${i}">
        <span class="work-thumb"><img src="${esc(g.image)}" alt="${esc(g.caption || p.name)}" loading="lazy" decoding="async"></span>
        ${g.caption ? `<figcaption class="work-body"><span class="work-cap">${esc(g.caption)}</span></figcaption>` : ''}
      </figure>`).join('\n      ')}
    </div>
  </section>` : '';
  const aboutBody = ((p.about && p.about.body) || []).map((x) => String(x || '').trim()).filter(Boolean);
  const aboutHtml = aboutBody.length
    ? `<section class="services" aria-labelledby="about-title">
    <h2 id="about-title" class="sec-title">${esc((p.about && p.about.title) || 'نبذة')}</h2>
    <div class="svc svc--about reveal">
      <div class="svc-body">
        ${aboutBody.map((x) => `<p>${esc(x)}</p>`).join('\n        ')}
      </div>
    </div>
  </section>

  `
    : '';
  const body = `${pageLoader}

  <header class="hero">
    ${pageAvatar(p.photo, p.name, { full: p.photoFit === 'contain' })}

    <h1 class="name"><span class="grad-text">${esc(p.name)}</span>
      ${p.alias ? `<span class="alias" style="font-size:clamp(12px,3.2vw,14px);font-weight:800;color:var(--muted);border:1px solid var(--line);border-radius:999px;padding:2px 10px;line-height:1.6">${esc(p.alias)}</span>` : ''}
      ${badge}
    </h1>

    ${p.role ? `<p class="bio">${esc(p.role)}</p>` : ''}
    ${(p.bio || []).length ? `<div class="prose prose--hero">${p.bio.map((x) => `<p>${esc(x)}</p>`).join('')}</div>` : ''}
    ${p.tagline ? pageTagline(p.tagline) : ''}
    ${pageShare(p.name, p.lang === 'en' ? 'Share site' : undefined)}
  </header>

  ${links.length ? `<nav class="links" aria-label="لينكات ${esc(p.name)}">
    ${links.map(linkCard).join('\n    ')}
  </nav>` : ''}

  ${aboutHtml}${stats.length || services.length ? `<section class="services" aria-labelledby="services-title">
    <h2 id="services-title" class="sec-title">${services.length ? 'الخدمات' : 'الأرقام'}</h2>
    ${stats.length ? pageStats(stats) : ''}
    ${services.length ? `<ul class="svc-list">
      ${services.map(profileServiceRow).join('\n      ')}
    </ul>` : ''}
  </section>` : ''}

  ${galleryHtml}

  ${whatsapp ? cta({ctaNote: p.ctaNote || ''}, whatsapp.url, p.lang === 'en' ? {title: 'Get in touch', btn: 'Message on WhatsApp'} : undefined) : ''}

  ${profileFooter(p, links)}`.replace(/^[ \t]+$/gm, '');

  return shell({
    headHtml: head({
      site: {name: p.name, brand: p.name},
      title: p.seoTitle || p.name,
      description,
      path: profileUrl(p),
      image: p.photo ? `/assets/profiles/og/${p.slug}.jpg` : undefined,
      locale: p.lang === 'en' ? 'en_US' : 'ar_EG',
      jsonld: {
        '@context': 'https://schema.org',
        '@type': 'Person',
        name: p.name,
        ...(jobTitle ? {jobTitle} : {}),
        description,
        url: BASE + profileUrl(p),
        ...(p.photo ? {image: BASE + p.photo} : {}),
        sameAs: links.map((l) => l.url),
      },
    }),
    body,
    scriptVersion: '?v=23',
    lang: p.lang || 'ar',
    dir: p.dir || 'rtl',
    skipLabel: p.lang === 'en' ? 'Skip to content' : undefined,
  });
}

/* ---------- log: publishing record ---------- */

export const fmtDate = (iso) => {
  const v = String(iso || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return '';
  const d = new Date(v + 'T00:00:00');
  if (isNaN(d.getTime())) return '';
  return d.toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' });
};

export const logEntries = (content) => {
  const out = [];
  for (const w of content.works || [])
    out.push({ kind: 'work', kindLabel: 'عمل', title: w.title, sub: w.caption || '', url: workUrl(w), date: String(w.published || '').slice(0, 10) });
  for (const p of content.profiles || [])
    out.push({ kind: 'profile', kindLabel: 'بروفايل', title: p.name, sub: p.role || '', url: profileUrl(p), date: String(p.published || '').slice(0, 10) });
  return out.sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(a.title).localeCompare(String(b.title), 'ar'));
};

const logRow = (e) => `<li class="log-item">
      <time class="log-date" datetime="${esc(e.date)}">${esc(fmtDate(e.date) || 'من غير تاريخ')}</time>
      <span class="log-kind">${esc(e.kindLabel)}</span>
      <a class="log-title" href="${esc(e.url)}">${esc(e.title)}</a>
      ${e.sub ? `<span class="log-sub">${esc(e.sub)}</span>` : ''}
    </li>`;

export function renderLog(content) {
  const { site } = content;
  const entries = logEntries(content);
  const list = entries.length
    ? `<ul class="log-list">
${entries.map(logRow).join('\n')}
    </ul>`
    : `<p class="empty">لسه مفيش حاجة منشورة. أول ما تنشر عمل أو بروفايل من لوحة التحكم هيتسجل هنا بتاريخه ولينك صفحته.</p>`;

  const body = `${topbar(site, '/', 'الرئيسية')}

  <article class="page-head">
    <p class="kicker">السجل</p>
    <h1 class="page-title">كل اللي اتنشر</h1>
    <p class="lead">سجل النشر: كل عمل وكل بروفايل، الأحدث الأول، وكل واحد بتاريخه ولينك صفحته.</p>
  </article>

  ${list}

  ${cta(site)}

  ${footer(content)}`;

  return shell({
    headHtml: head({
      site,
      title: 'السجل | ' + site.name + ' (' + BRAND_EN + ')',
      description: 'سجل النشر على موقع محمد جيمي ميديا (Mohamed Gemy Media): كل عمل وكل بروفايل بتاريخ نشره ولينك صفحته.',
      path: '/log/',
      jsonld: {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: 'السجل',
        url: BASE + '/log/',
        inLanguage: 'ar',
        hasPart: entries.map((e) => ({
          '@type': e.kind === 'profile' ? 'Person' : 'CreativeWork',
          name: e.title,
          url: BASE + e.url,
          ...(e.date ? { datePublished: e.date } : {}),
        })),
      },
    }),
    body,
  });
}

/* ---------- sitemap ---------- */

export function renderSitemap(content) {
  const { site, services, works = [], profiles = [] } = content;
  const today = site.updated || new Date().toISOString().slice(0, 10);
  const rows = [
    { loc: '/', priority: '1.0', freq: 'weekly' },
    { loc: '/services/', priority: '0.9', freq: 'monthly' },
    ...services.map((s) => ({ loc: serviceUrl(s), priority: '0.8', freq: 'monthly' })),
    { loc: '/works/', priority: '0.9', freq: 'weekly' },
    ...works.map((w) => ({ loc: workUrl(w), priority: '0.7', freq: 'monthly' })),
    ...(profiles.length ? [{ loc: '/profiles/', priority: '0.9', freq: 'weekly' }] : []),
    ...profiles.map((p) => ({ loc: profileUrl(p), priority: '0.7', freq: 'monthly' })),
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${rows
  .map(
    (r) => `  <url>
    <loc>${BASE}${r.loc}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${r.freq}</changefreq>
    <priority>${r.priority}</priority>
  </url>`
  )
  .join('\n')}
</urlset>
`;
}

/* ---------- every page, one list ---------- */

export function allPages(content) {
  const pages = [
    { path: 'index.html', html: renderHome(content) },
    { path: 'services/index.html', html: renderServicesIndex(content) },
    { path: 'works/index.html', html: renderWorksIndex(content) },
    { path: 'log/index.html', html: renderLog(content) },
    { path: '404.html', html: render404(content) },
    { path: 'sitemap.xml', html: renderSitemap(content) },
  ];
  for (const s of content.services) pages.push({ path: `services/${s.slug}/index.html`, html: renderServicePage(content, s) });
  for (const w of content.works || []) pages.push({ path: `works/${w.slug}/index.html`, html: renderWorkPage(content, w) });
  if ((content.profiles || []).length) {
    pages.push({ path: 'profiles/index.html', html: renderProfilesIndex(content) });
    for (const p of content.profiles) pages.push({ path: `profiles/${p.slug}/index.html`, html: renderProfilePage(content, p) });
  }
  return pages;
}
