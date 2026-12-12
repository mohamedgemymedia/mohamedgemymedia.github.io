/* ============================================================================
   site.js — page behaviour. No libraries. Everything animates transform/opacity.
   ========================================================================== */
(function () {
  'use strict';

  var doc = document;
  var root = doc.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var $ = function (s, c) { return (c || doc).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || doc).querySelectorAll(s)); };

  /* ---------- loader ---------- */
  var loader = $('#loader');
  if (loader) {
    var seen = false;
    try { seen = !!sessionStorage.getItem('mg-seen'); } catch (e) {}
    if (seen || reduce) {
      loader.classList.add('is-done');
    } else {
      window.setTimeout(function () {
        loader.classList.add('is-done');
        try { sessionStorage.setItem('mg-seen', '1'); } catch (e) {}
      }, 600);
    }
  }

  /* ---------- theme ---------- */
  var toggle = $('#themeToggle');
  function syncToggle() {
    if (toggle) toggle.setAttribute('aria-pressed', root.dataset.theme === 'light' ? 'true' : 'false');
  }
  syncToggle();
  if (toggle) {
    toggle.addEventListener('click', function () {
      var next = root.dataset.theme === 'light' ? 'dark' : 'light';
      root.dataset.theme = next;
      try { localStorage.setItem('mg-theme', next); } catch (e) {}
      syncToggle();
      var meta = doc.querySelector('meta[name="theme-color"]:not([media])');
      if (!meta) {
        meta = doc.createElement('meta');
        meta.setAttribute('name', 'theme-color');
        doc.head.appendChild(meta);
      }
      meta.setAttribute('content', next === 'light' ? '#f3f4fa' : '#07070c');
    });
  }

  /* ---------- toast ---------- */
  var toastEl = $('#toast');
  var toastTimer;
  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('is-on');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () { toastEl.classList.remove('is-on'); }, 2600);
  }

  /* ---------- typewriter tagline ---------- */
  var tw = $('#tw');
  if (tw) {
    var full = tw.getAttribute('data-text') || tw.textContent;
    if (reduce) {
      tw.textContent = full;
    } else {
      tw.textContent = '';
      var i = 0;
      window.setTimeout(function type() {
        tw.textContent = full.slice(0, ++i);
        if (i < full.length) window.setTimeout(type, 62);
      }, 900);
    }
  }

  /* ---------- share ---------- */
  var shareBtn = $('#shareBtn');
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast('تم نسخ اللينك'); }, fallback);
    } else {
      fallback();
    }
    function fallback() {
      var ta = doc.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      doc.body.appendChild(ta);
      ta.select();
      try { doc.execCommand('copy'); toast('تم نسخ اللينك'); } catch (e) { toast('انسخ اللينك من العنوان'); }
      doc.body.removeChild(ta);
    }
  }
  if (shareBtn) {
    shareBtn.addEventListener('click', function () {
      var data = {
        title: doc.title,
        text: shareBtn.dataset.shareText || 'محمد جيمي — مونتاج، فيديوهات AI، تصميم وتسويق',
        url: location.href
      };
      if (navigator.share) {
        navigator.share(data).catch(function () {});
        return;
      }
      copyText(location.href);
    });
  }

  /* ---------- reveal on scroll + counters ---------- */
  var reveals = $$('.reveal');
  var counters = $$('.count');

  function countUp(el) {
    var target = parseInt(el.getAttribute('data-count'), 10) || 0;
    var pre = el.getAttribute('data-prefix') || '';
    var suf = el.getAttribute('data-suffix') || '';
    if (reduce) { el.textContent = pre + target + suf; return; }
    var t0 = 0;
    var dur = 1100;
    function step(ts) {
      if (!t0) t0 = ts;
      var p = Math.min((ts - t0) / dur, 1);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = pre + Math.round(target * eased) + suf;
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        en.target.classList.remove('will-reveal');
        en.target.classList.add('is-in');
        if (en.target.classList.contains('stats')) {
          counters.forEach(countUp);
          counters = [];
        }
        io.unobserve(en.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });

    reveals.forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (r.top < window.innerHeight * 0.92) {
        el.classList.add('is-in'); /* already on screen: never hide it */
      } else {
        el.classList.add('will-reveal');
        io.observe(el);
      }
    });
    var stats = $('.stats');
    if (stats) io.observe(stats);
  } else {
    reveals.forEach(function (el) { el.classList.add('is-in'); });
    counters.forEach(countUp);
  }

  /* ---------- pointer spotlight (desktop) ---------- */
  var spot = $('#spotlight');
  if (spot && fine && !reduce) {
    var raf = 0, mx = 0, my = 0;
    window.addEventListener('pointermove', function (e) {
      mx = e.clientX; my = e.clientY;
      if (!raf) raf = requestAnimationFrame(function () {
        spot.style.left = mx + 'px';
        spot.style.top = my + 'px';
        spot.classList.add('is-on');
        raf = 0;
      });
    }, { passive: true });
  }

  /* ---------- 3d tilt on link cards (desktop) ---------- */
  if (fine && !reduce) {
    $$('.link-card').forEach(function (card) {
      card.addEventListener('pointermove', function (e) {
        var r = card.getBoundingClientRect();
        var px = (e.clientX - r.left) / r.width - 0.5;
        var py = (e.clientY - r.top) / r.height - 0.5;
        card.style.transform =
          'perspective(700px) rotateX(' + (-py * 7).toFixed(2) + 'deg) rotateY(' + (px * 7).toFixed(2) + 'deg) translateY(-3px) scale(1.015)';
      });
      card.addEventListener('pointerleave', function () { card.style.transform = ''; });
    });
  }

  /* ---------- tap ripple ---------- */
  $$('.link-card, .cta-btn, .pill-btn').forEach(function (el) {
    el.addEventListener('pointerdown', function (e) {
      if (reduce) return;
      var r = el.getBoundingClientRect();
      var d = Math.max(r.width, r.height) * 1.4;
      var ink = doc.createElement('span');
      ink.style.cssText =
        'position:absolute;border-radius:50%;pointer-events:none;background:rgba(255,255,255,.35);width:' + d + 'px;height:' + d +
        'px;left:' + (e.clientX - r.left - d / 2) + 'px;top:' + (e.clientY - r.top - d / 2) + 'px;transform:scale(0);opacity:.7;transition:transform .55s ease-out,opacity .55s ease-out';
      el.appendChild(ink);
      requestAnimationFrame(function () {
        ink.style.transform = 'scale(1)';
        ink.style.opacity = '0';
      });
      window.setTimeout(function () { ink.remove(); }, 600);
    });
  });

  /* ---------- footer year ---------- */
  var year = $('#year');
  if (year) year.textContent = new Date().getFullYear();

  /* ---------- particles ---------- */
  var canvas = $('#particles');
  if (canvas && !reduce) {
    var ctx = canvas.getContext('2d');
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = 0, h = 0, parts = [], running = true, anim = 0;
    var count = window.innerWidth < 640 ? 16 : 34;

    function size() {
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function make() {
      parts = [];
      for (var i = 0; i < count; i++) {
        parts.push({
          x: Math.random() * w, y: Math.random() * h,
          r: Math.random() * 1.8 + 0.5,
          vx: (Math.random() - 0.5) * 0.16,
          vy: (Math.random() - 0.5) * 0.16,
          a: Math.random() * 0.4 + 0.15
        });
      }
    }
    function draw() {
      if (!running) return;
      ctx.clearRect(0, 0, w, h);
      var light = root.dataset.theme === 'light';
      for (var i = 0; i < parts.length; i++) {
        var p = parts[i];
        p.x += p.vx; p.y += p.vy;
        if (p.x < -10) p.x = w + 10;
        if (p.x > w + 10) p.x = -10;
        if (p.y < -10) p.y = h + 10;
        if (p.y > h + 10) p.y = -10;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = light ? 'rgba(124,58,237,' + p.a + ')' : 'rgba(190,200,255,' + p.a + ')';
        ctx.fill();
      }
      anim = requestAnimationFrame(draw);
    }
    size(); make(); draw();
    window.addEventListener('resize', function () { size(); make(); }, { passive: true });
    doc.addEventListener('visibilitychange', function () {
      if (doc.hidden) { running = false; cancelAnimationFrame(anim); }
      else if (!running) { running = true; draw(); }
    });
  }
})();
