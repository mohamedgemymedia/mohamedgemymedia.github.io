/* ============================================================================
   admin.js — لوحة تحكم موقع محمد جيمي
   • الدخول بحساب GitHub بتاعه (Device Flow): مفيش باسورد في الكود، ومفيش سر
     مخزّن في المستودع. التوكن اللي بيرجع بيقدر يكتب على المستودع بس.
   • الحفظ بيعمل كوميت واحد فيه كل الصفحات المولّدة + content.json.
   • الصفحات بتتولّد بنفس render.js اللي الـ build بيستخدمه، فالنتيجة متطابقة.
   ========================================================================== */

import { allPages, slugify, BASE, PLATFORMS, logEntries, fmtDate, PROFILE_STATS, renderHome, renderProfilePage } from '/_build/render.js?v=24';

const OWNER = 'mohamedgemymedia';
const REPO = 'mohamedgemymedia.github.io';
const BRANCH = 'main';
const ACCOUNT = 'moahemdgemy-max'; // the GitHub account that signs in here
const INVITE_URL = `https://github.com/${OWNER}/${REPO}/invitations`;
const TOKEN_URL =
  'https://github.com/settings/personal-access-tokens/new?name=' +
  encodeURIComponent('MOHAMED GEMY Media — Admin') +
  '&description=' +
  encodeURIComponent('Admin panel for mohamedgemymedia.github.io') +
  '&target_name=' +
  ACCOUNT +
  '&expires_in=365&contents=write';
const TOKEN_KEY = 'mg-admin-token';

const app = document.getElementById('app');
const signOutBtn = document.getElementById('signOut');
const logBtn = document.getElementById('logBtn');
const toastEl = document.getElementById('toast');

let token = '';
let state;
let base; // immutable content from the last load or successful save
let originalKeys = new WeakMap();
let saving = false;
let imageJobs = 0;
let pending = new Map(); // image path -> base64
let route = 'list'; // 'list' | 'profile-new'
let draft = null; // the profile being created on its own page
let savedSlug = '';
let visual = null;
let publishedPage = null; // check GitHub Pages before handing over a new link

/* ---------- tiny dom helpers ---------- */
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (v !== null && v !== undefined && v !== false) el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid) el.append(kid.nodeType ? kid : document.createTextNode(kid));
  return el;
}

let toastTimer;
function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('is-on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('is-on'), 3200);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------- github ---------- */
async function api(path, opts = {}) {
  const res = await fetch('https://api.github.com' + path, {
    ...opts,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: 'Bearer ' + token,
      'X-GitHub-Api-Version': '2022-11-28',
      ...(opts.headers || {}),
    },
  });
  if (res.status === 204) return null;
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const msg = (body && body.message) || res.statusText;
    const err = new Error(msg + ' (' + res.status + ')');
    err.status = res.status;
    throw err;
  }
  return body;
}

/* ---------- sign in: a GitHub token he creates once ---------- */
function signIn(msg) {
  const input = h('input', {
    type: 'password',
    id: 'tokenInput',
    dir: 'ltr',
    placeholder: 'github_pat_...',
    autocomplete: 'off',
    spellcheck: 'false',
  });
  const btn = h('button', { class: 'btn', onclick: () => useToken(input.value.trim(), btn) }, 'دخول');
  app.replaceChildren(
    h(
      'section',
      { class: 'signin' },
      h('h1', {}, 'دخول لوحة التحكم'),
      h('p', {}, 'الدخول بمفتاح من حساب GitHub بتاعك. المفتاح بيتحفظ في المتصفح ده بس، ومش بيتبعت لأي حد.'),
      h(
        'ol',
        { class: 'steps' },
        h(
          'li',
          {},
          'اقبل دعوة المشاركة على المستودع: ',
          h('a', { class: 'lnk', href: INVITE_URL, target: '_blank', rel: 'noopener' }, 'صفحة الدعوة'),
          ' — اضغط Accept invitation.'
        ),
        h('li', {}, h('a', { class: 'lnk', href: TOKEN_URL, target: '_blank', rel: 'noopener' }, 'افتح صفحة إنشاء المفتاح'), ' — الاسم والصلاحية متظبطين جاهزين.'),
        h('li', {}, 'في «Repository access» اختار ', h('b', {}, 'Only select repositories'), ' واختار ',
          h('b', {}, 'mohamedgemymedia.github.io'), '. اختيار «All repositories» مش هينفع لأن المستودع ملك حساب تاني.'),
        h('li', {}, 'اضغط ', h('b', {}, 'Generate token'), ' وانسخ المفتاح اللي هيظهر (بيظهر مرة واحدة بس).'),
        h('li', {}, 'الصقه هنا واضغط دخول.')
      ),
      h('div', { class: 'field' }, input),
      btn,
      msg ? h('p', { class: 'notice err' }, msg) : null
    )
  );
}

async function useToken(t, btn) {
  if (!t) return toast('الصق المفتاح الأول');
  btn.disabled = true;
  token = t;
  try {
    const me = await api('/user');
    if (!me || !me.login) throw new Error('المفتاح مش صالح، اعمل واحد جديد.');
    let repo;
    try {
      repo = await api(`/repos/${OWNER}/${REPO}`);
    } catch (e) {
      if (e.status === 404 || e.status === 403) {
        throw new Error(
          'المفتاح ده مش شايف المستودع ' + OWNER + '/' + REPO + '. يعني الحساب ' + me.login +
            ' مش متضاف على المستودع. اقبل دعوة المشاركة الأول، وبعدها اعمل مفتاح جديد من نفس اللينك.'
        );
      }
      throw e;
    }
    if (!repo.permissions || !repo.permissions.push)
      throw new Error(
        'الحساب ' + me.login + ' شايف المستودع ' + OWNER + '/' + REPO + ' بس من غير صلاحية كتابة. لازم صلاحية Write، وبعدها اعمل مفتاح جديد.'
      );
    localStorage.setItem(TOKEN_KEY, t);
    await boot();
  } catch (e) {
    token = '';
    btn.disabled = false;
    signIn(e.message);
  }
}

function signOut() {
  localStorage.removeItem(TOKEN_KEY);
  token = '';
  location.reload();
}

/* ---------- load ---------- */
const repoPath = `/repos/${OWNER}/${REPO}/git`;
const slugLists = ['services', 'works', 'profiles'];

async function loadSnapshot(known) {
  const ref = await api(`${repoPath}/ref/heads/${BRANCH}`, { cache: 'no-store' });
  const head = ref.object.sha;
  if (known && known.head === head) return known;
  const commit = await api(`${repoPath}/commits/${head}`);
  const tree = await api(`${repoPath}/trees/${commit.tree.sha}?recursive=1`);
  const entry = (tree.tree || []).find((t) => t.path === 'content.json');
  if (!entry) throw new Error('مفيش content.json في المستودع.');
  const blob = await api(`${repoPath}/blobs/${entry.sha}`);
  const bytes = Uint8Array.from(atob(blob.content.replace(/\s/g, '')), (ch) => ch.charCodeAt(0));
  return { head, tree: commit.tree.sha, content: JSON.parse(new TextDecoder().decode(bytes)),
    paths: (tree.tree || []).filter((item) => item.type === 'blob').map((item) => item.path) };
}

function setSnapshot(snapshot) {
  base = snapshot;
  state = { content: structuredClone(snapshot.content) };
  originalKeys = new WeakMap();
  for (const key of slugLists) {
    for (const item of state.content[key] || []) originalKeys.set(item, item.slug);
  }
}

async function boot() {
  app.replaceChildren(h('p', { class: 'adm-loading' }, 'بنجيب المحتوى…'));
  try {
    setSnapshot(await loadSnapshot());
    pending = new Map();
    signOutBtn.hidden = false;
    logBtn.hidden = false;
    render();
  } catch (e) {
    if (e.status === 401) {
      localStorage.removeItem(TOKEN_KEY);
      token = '';
      signIn('المفتاح مش شغال أو انتهت صلاحيته. اعمل واحد جديد.');
      return;
    }
    app.replaceChildren(
      h('div', { class: 'notice err' }, 'مشكلة في تحميل المحتوى: ' + e.message),
      h('button', { class: 'btn ghost', onclick: boot }, 'جرّب تاني')
    );
  }
}

/* ---------- editor ---------- */
function field(label, value, onInput, opts = {}) {
  const input =
    opts.type === 'textarea'
      ? h('textarea', { oninput: (e) => onInput(e.target.value) }, value || '')
      : opts.type === 'select'
      ? h(
          'select',
          { onchange: (e) => onInput(e.target.value) },
          (opts.options || []).map((o) => h('option', { value: o.value, selected: o.value === value }, o.label))
        )
      : h('input', {
          type: opts.type || 'text',
          value: value || '',
          dir: opts.dir || null,
          inputmode: opts.inputmode || null,
          oninput: (e) => onInput(e.target.value),
        });
  return h('div', { class: 'field' }, h('label', {}, label), input, opts.help ? h('p', { class: 'help' }, opts.help) : null);
}

function render() {
  if (route === 'profile-new' || route === 'profile-edit' || route === 'home-edit') {
    renderProfileEditor();
    return;
  }
  const c = state.content;
  const frag = document.createDocumentFragment();

  frag.append(h('section', {class: 'adm-sec'}, h('h2', {}, 'صفحتي'),
    h('button', {class: 'btn sm', type: 'button', onclick: openHomeVisual}, 'عدّل صفحتي على شكل الموقع')));

  /* --- works --- */
  const worksSec = h('section', { class: 'adm-sec' }, h('h2', {}, 'الأعمال'));
  (c.works || []).forEach((w, i) => worksSec.append(workCard(w, i)));
  worksSec.append(
    h(
      'div',
      { class: 'row-actions' },
      h(
        'button',
        {
          class: 'btn sm ghost',
          onclick: () => {
            c.works = c.works || [];
            c.works.push({ slug: 'work-' + Date.now().toString(36), title: 'عمل جديد', caption: '', image: '', link: '', youtube: '', tiktok: '', body: [] });
            render();
          },
        },
        '+ ضيف عمل'
      )
    )
  );
  frag.append(worksSec);

  /* --- profiles --- */
  const profSec = h('section', { class: 'adm-sec' }, h('h2', {}, 'البروفايلات'));
  (c.profiles || []).forEach((p, i) => profSec.append(profileCard(p, i)));
  profSec.append(
    h(
      'div',
      { class: 'row-actions' },
      h(
        'button',
        {
          class: 'btn sm ghost',
          onclick: () => openNewProfile(),
        },
        '+ ضيف بروفايل'
      )
    )
  );
  frag.append(profSec);


  /* --- services --- */
  const svcSec = h('section', { class: 'adm-sec' }, h('h2', {}, 'الخدمات'));
  c.services.forEach((s, i) => svcSec.append(serviceCard(s, i)));
  svcSec.append(
    h(
      'div',
      { class: 'row-actions' },
      h(
        'button',
        {
          class: 'btn sm ghost',
          onclick: () => {
            c.services.push({ slug: 'service-' + Date.now().toString(36), icon: 'montage', title: 'خدمة جديدة', short: '', body: [] });
            render();
          },
        },
        '+ ضيف خدمة'
      )
    )
  );
  frag.append(svcSec);

  /* --- profile --- */
  const p = c.site;
  frag.append(
    h(
      'section',
      { class: 'adm-sec' },
      h('h2', {}, 'البيانات الأساسية'),
      h(
        'div',
        { class: 'card' },
        field('الاسم', p.name, (v) => (p.name = v), { help: 'الاسم العربي: بيفضل في عنوان الصفحة والميتا والبيانات المنظمة.' }),
        field('الاسم الظاهر على الموقع', p.displayName || '', (v) => (p.displayName = v), { dir: 'ltr', help: 'ده اللي بيتكتب في الهيرو والفوتر، بالإنجليزي.' }),
        field('الجملة الإنجليزية (تاجلاين)', p.tagline, (v) => (p.tagline = v), { dir: 'ltr' }),
        field('النبذة', p.bio, (v) => (p.bio = v), { type: 'textarea' }),
        field('وصف الموقع لمحركات البحث', p.description, (v) => (p.description = v), { type: 'textarea' }),
        field('رقم واتساب', p.phone, (v) => (p.phone = v), { dir: 'ltr', help: 'بصيغة دولية زي +201110159221' }),
        field('رسالة واتساب الجاهزة', p.whatsappText, (v) => (p.whatsappText = v), { type: 'textarea' }),
        field('السطر تحت زر الواتساب', p.ctaNote, (v) => (p.ctaNote = v))
      )
    )
  );

  /* --- stats --- */
  const statsSec = h('section', { class: 'adm-sec' }, h('h2', {}, 'الأرقام'));
  (c.stats || []).forEach((s, i) => {
    statsSec.append(
      h(
        'div',
        { class: 'card' },
        h('div', { class: 'grid-3' },
          field('الرقم', s.value, (v) => (s.value = Number(v) || 0), { type: 'number', dir: 'ltr' }),
          field('قبله', s.prefix, (v) => (s.prefix = v), { dir: 'ltr' }),
          field('بعده', s.suffix, (v) => (s.suffix = v), { dir: 'ltr' })
        ),
        field('الوصف', s.label, (v) => (s.label = v))
      )
    );
  });
  frag.append(statsSec);

  /* --- links --- */
  const linksSec = h('section', { class: 'adm-sec' }, h('h2', {}, 'اللينكات'));
  (c.links || []).forEach((l, i) => {
    linksSec.append(
      h(
        'div',
        { class: 'card' },
        h('div', { class: 'card-head' }, h('div', { class: 'card-title' }, l.name || l.brand)),
        field('المنصة', l.brand, (v) => (l.brand = v), {
          type: 'select',
          options: BRANDS.map((b) => ({ value: b, label: PLATFORMS[b] })),
        }),
        field('الاسم', l.name, (v) => (l.name = v)),
        field('المعرّف الظاهر', l.handle, (v) => (l.handle = v), { dir: 'ltr' }),
        field('اللينك', l.url, (v) => (l.url = v), { dir: 'ltr', type: 'url' })
      )
    );
  });
  linksSec.append(
    h(
      'div',
      { class: 'row-actions' },
      h(
        'button',
        {
          class: 'btn sm ghost',
          onclick: () => {
            const used = (c.links || []).map((l) => l.brand);
            const brand = BRANDS.find((b) => !used.includes(b)) || 'instagram';
            c.links = c.links || [];
            c.links.push({ brand, name: PLATFORMS[brand], handle: '', url: '' });
            render();
          },
        },
        '+ ضيف لينك منصة'
      )
    )
  );
  frag.append(linksSec);

  frag.append(
    h(
      'div',
      { class: 'pubbar' },
      h('div', { class: 'state', id: 'pubState', role: 'status' }, 'جاهز. ', h('b', {}, 'الحفظ بينشر على الموقع')),
      h('button', { class: 'btn', id: 'saveBtn', onclick: () => save() }, 'حفظ ونشر')
    )
  );

  app.replaceChildren(frag);
}

const BRANDS = Object.keys(PLATFORMS);

function platUrl(w, brand) {
  const hit = (w.platforms || []).find((p) => p.brand === brand);
  if (hit) return hit.url || '';
  return w[brand] || '';
}

function setPlat(w, brand, url) {
  const clean = url.trim();
  w.platforms = (w.platforms || []).filter((p) => p.brand !== brand);
  if (clean) w.platforms.push({ brand, url: clean });
  delete w[brand]; // migrate the old single-platform fields
}

function workCard(w, i) {
  const card = h('div', { class: 'card' });
  card.append(
    h(
      'div',
      { class: 'card-head' },
      h('div', {}, h('div', { class: 'card-title' }, w.title || 'عمل'), h('div', { class: 'card-sub' }, '/works/' + (w.slug || '') + '/')),
      h('span', { class: 'badge' }, w.image ? 'بصورة' : 'من غير صورة')
    )
  );

  const thumb = h('div', { class: 'thumb', style: w.image ? `background-image:url('${w.image}')` : '' });
  const fileInput = h('input', {
    type: 'file',
    accept: 'image/*',
    onchange: async (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      try {
        const out = await shrink(f);
        const path = '/assets/works/' + slugify(w.title || w.slug) + '-' + Date.now().toString(36) + '.' + out.ext;
        pending.set(path.slice(1), out.base64);
        w.image = path;
        thumb.style.backgroundImage = `url('${out.preview}')`;
        toast('الصورة اتظبطت، اضغط حفظ');
      } catch (err) {
        toast('مشكلة في الصورة: ' + err.message);
      }
    },
  });
  card.append(
    h('div', { class: 'field picker' }, thumb, h('div', {}, fileInput, h('p', { class: 'help' }, 'أي مقاس، والصورة بتتصغّر لوحدها'))),
    field('العنوان', w.title, (v) => {
      w.title = v;
      const sub = card.querySelector('.card-sub');
      if (sub) sub.textContent = '/works/' + (w.slug || '') + '/';
    }),
    field('اللينك (slug)', w.slug, (v) => (w.slug = slugify(v)), { dir: 'ltr', help: 'اللينك النهائي: ' + BASE + '/works/' + (w.slug || '') + '/' }),
    field('وصف قصير', w.caption, (v) => (w.caption = v), { type: 'textarea' }),
    field('كلام إضافي في صفحة العمل', (w.body || []).join('\n\n'), (v) => (w.body = v.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean)), {
      type: 'textarea',
      help: 'سيب سطر فاضي بين كل فقرة',
    }),
    h(
      'div',
      { class: 'field' },
      h('label', {}, 'المنصات — حط لينك العمل جنب كل منصة اتنشر عليها'),
      h(
        'div',
        { class: 'plat-list' },
        BRANDS.map((b) =>
          h(
            'div',
            { class: 'plat-row', 'data-brand': b },
            h('span', { class: 'plat-name' }, PLATFORMS[b]),
            h('input', {
              type: 'url',
              dir: 'ltr',
              placeholder: 'https://',
              value: platUrl(w, b),
              oninput: (e) => setPlat(w, b, e.target.value),
            })
          )
        )
      ),
      h('p', { class: 'help' }, 'سيب الخانة فاضية لو العمل مش على المنصة دي.')
    ),
    h(
      'div',
      { class: 'row-actions' },
      h('a', { class: 'btn sm ghost', href: '/works/' + (w.slug || '') + '/', target: '_blank', rel: 'noopener' }, 'معاينة'),
      h(
        'button',
        {
          class: 'btn sm danger',
          onclick: () => {
            if (!confirm('تحذف العمل ده؟')) return;
            state.content.works.splice(i, 1);
            render();
          },
        },
        'حذف'
      )
    )
  );
  return card;
}

function profileOptions(p) {
  const stats = h('div', { class: 'grid-3' }, PROFILE_STATS.map(({key, label}) =>
    field(label, p.stats?.[key] === 0 ? '0' : p.stats?.[key], (value) => {
      const next = {...p.stats};
      if (value === '') delete next[key];
      else next[key] = value;
      if (Object.keys(next).length) p.stats = next;
      else delete p.stats;
    }, {type: 'number', dir: 'ltr', inputmode: 'numeric'})
  ));
  const rows = h('div', {});
  const draw = () => rows.replaceChildren(...(p.services || []).map((service, i) => h('div', {class: 'card'},
    field('اسم الخدمة', service.title, (v) => (service.title = v)),
    field('وصف الخدمة', service.short, (v) => (service.short = v), {type: 'textarea'}),
    h('button', {class: 'btn sm danger', type: 'button', onclick: () => { p.services.splice(i, 1); draw(); }}, 'امسح الخدمة')
  )));
  draw();
  return h('details', {class: 'card'},
    h('summary', {class: 'card-title'}, 'الأرقام والخدمات وتفاصيل الصفحة (اختياري)'),
    field('الجملة تحت النبذة', p.tagline, (v) => (p.tagline = v)),
    h('p', {class: 'help'}, 'الأرقام تخص صاحب الصفحة. الخانة اللي تسيبها فاضية مش هتظهر.'),
    stats,
    rows,
    h('button', {class: 'btn sm ghost', type: 'button', onclick: () => {
      p.services = p.services || [];
      p.services.push({title: '', short: '', icon: 'spark'});
      draw();
    }}, '+ ضيف خدمة'),
    field('الجملة تحت زر واتساب', p.ctaNote, (v) => (p.ctaNote = v), {help: 'زر التواصل بيظهر بس لو ضفت لينك واتساب لصاحب الصفحة.'})
  );
}

function profileCard(p, i) {
  return h('div', {class: 'card'},
    h('div', {class: 'card-head'}, h('div', {}, h('div', {class: 'card-title'}, p.name), h('div', {class: 'card-sub', dir: 'ltr'}, '/profiles/' + p.slug + '/'))),
    h('div', {class: 'row-actions'},
      h('button', {class: 'btn sm', type: 'button', onclick: () => openProfileVisual(i)}, 'عدّل الصفحة'),
      h('a', {class: 'btn sm ghost', href: '/profiles/' + p.slug + '/', target: '_blank', rel: 'noopener'}, 'افتح الصفحة'),
      h('button', {class: 'btn sm danger', type: 'button', onclick: () => {
        if (!confirm('تحذف البروفايل ده؟')) return;
        state.content.profiles.splice(i, 1);
        render();
      }}, 'حذف')
    )
  );
}

function serviceCard(s, i) {
  const card = h('div', { class: 'card' });
  card.append(
    h(
      'div',
      { class: 'card-head' },
      h('div', {}, h('div', { class: 'card-title' }, s.title || 'خدمة'), h('div', { class: 'card-sub' }, '/services/' + (s.slug || '') + '/')),
      h('span', { class: 'badge' }, 'خدمة')
    ),
    field('العنوان', s.title, (v) => {
      s.title = v;
      const sub = card.querySelector('.card-sub');
      if (sub) sub.textContent = '/services/' + (s.slug || '') + '/';
    }),
    field('اللينك (slug)', s.slug, (v) => (s.slug = slugify(v)), { dir: 'ltr' }),
    field('الأيقونة', s.icon, (v) => (s.icon = v), {
      type: 'select',
      options: [
        { value: 'montage', label: 'مونتاج' },
        { value: 'spark', label: 'ذكاء اصطناعي' },
        { value: 'pen', label: 'تصميم' },
        { value: 'speaker', label: 'سوشيال ميديا' },
        { value: 'search', label: 'بحث / SEO' },
      ],
    }),
    field('وصف قصير', s.short, (v) => (s.short = v), { type: 'textarea' }),
    field('الشرح', (s.body || []).join('\n\n'), (v) => (s.body = v.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean)), {
      type: 'textarea',
      help: 'سيب سطر فاضي بين كل فقرة',
    }),
    h(
      'div',
      { class: 'row-actions' },
      h('a', { class: 'btn sm ghost', href: '/services/' + (s.slug || '') + '/', target: '_blank', rel: 'noopener' }, 'معاينة'),
      h(
        'button',
        {
          class: 'btn sm danger',
          onclick: () => {
            if (!confirm('تحذف الخدمة دي؟')) return;
            state.content.services.splice(i, 1);
            render();
          },
        },
        'حذف'
      )
    )
  );
  return card;
}

/* ---------- image shrink ---------- */
async function shrink(file) {
  imageJobs++;
  try {
    return await shrinkImage(file);
  } finally {
    imageJobs--;
  }
}

async function shrinkImage(file) {
  const bmp = await createImageBitmap(file);
  const max = 1600;
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
  const keepPng = file.type === 'image/png' && file.size < 300 * 1024;
  const ext = keepPng ? 'png' : 'jpg';
  const dataUrl = canvas.toDataURL(keepPng ? 'image/png' : 'image/jpeg', 0.85);
  return { ext, base64: dataUrl.split(',')[1], preview: dataUrl };
}

/* ---------- replay local changes on the latest saved content ---------- */
const absent = Symbol('absent');
const same = (a, b) => {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((v, i) => same(v, b[i]));
  if (!object(a) || !object(b)) return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((k) => Object.hasOwn(b, k) && same(a[k], b[k]));
};
const object = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const get = (obj, key) => Object.hasOwn(obj, key) ? obj[key] : absent;
const conflict = () => { throw new Error('overlap', { cause: 'overlap' }); };

function mergeValue(before, mine, theirs) {
  if (same(mine, before)) return theirs;
  if (same(theirs, before) || same(mine, theirs)) return mine;
  if (!object(before) || !object(mine) || !object(theirs)) return conflict();
  const keys = new Set([...Object.keys(theirs), ...Object.keys(mine), ...Object.keys(before)]);
  const entries = [...keys].map((key) => [key, mergeValue(get(before, key), get(mine, key), get(theirs, key))]);
  return Object.fromEntries(entries.filter(([, value]) => value !== absent));
}

function mergeSlugList(before, mine, theirs, keys) {
  const old = new Map(before.map((item) => [item.slug, item]));
  const remote = new Map(theirs.map((item) => [item.slug, item]));
  const local = new Map(mine.flatMap((item, i) => keys[i] === undefined ? [] : [[keys[i], item]]));
  const merged = new Map(remote);
  for (const [slug, was] of old) {
    const value = mergeValue(was, local.get(slug) ?? absent, remote.get(slug) ?? absent);
    if (value === absent) merged.delete(slug);
    else merged.set(slug, value);
  }
  const result = [...merged.values()];
  for (const [i, item] of mine.entries()) {
    if (keys[i] === undefined && !same(item, remote.get(item.slug))) result.push(item);
  }
  if (new Set(result.map((item) => item.slug)).size !== result.length) return conflict();
  return result;
}

function mergeContent(before, mine, theirs, keys) {
  const simple = (c) => Object.fromEntries(Object.entries(c).filter(([key]) => !slugLists.includes(key) && !['links', 'stats'].includes(key)));
  const next = mergeValue(simple(before), simple(mine), simple(theirs));
  for (const key of slugLists) {
    next[key] = mergeSlugList(before[key] || [], mine[key] || [], theirs[key] || [], keys[key]);
  }
  // These two lists have positional editors. Stats are fixed rows; site links can only append.
  for (const key of ['stats', 'links']) {
    const old = before[key] || [];
    const own = mine[key] || [];
    const latest = theirs[key] || [];
    if (same(own, old) || same(latest, old) || same(own, latest)) {
      next[key] = mergeValue(old, own, latest);
    } else {
      if (own.length < old.length || latest.length < old.length) return conflict();
      const saved = latest.slice(old.length);
      next[key] = [
        ...old.map((value, i) => mergeValue(value, own[i], latest[i])),
        ...saved,
        ...own.slice(old.length).filter((value) => !saved.some((v) => same(v, value))),
      ];
    }
  }
  return next;
}

async function pushCommit(snapshot, entries) {
  const tree = await api(`${repoPath}/trees`, {
    method: 'POST',
    body: JSON.stringify({ base_tree: snapshot.tree, tree: entries }),
  });
  const commit = await api(`${repoPath}/commits`, {
    method: 'POST',
    body: JSON.stringify({ message: 'admin: تحديث المحتوى', tree: tree.sha, parents: [snapshot.head] }),
  });
  try {
    await api(`${repoPath}/refs/heads/${BRANCH}`, {
      method: 'PATCH',
      body: JSON.stringify({ sha: commit.sha, force: false }),
    });
  } catch (e) {
    if (e.status === 422 || e.status === 409) throw new Error('branch moved', { cause: 'branch-moved' });
    throw e;
  }
  return { head: commit.sha, tree: tree.sha };
}

function saveNotice(text, error = false) {
  const el = document.getElementById('pubState');
  if (el) {
    el.textContent = text;
    el.classList.toggle('err', error);
  }
}

/* ---------- save ---------- */
async function save(profile = null, editing = null) {
  if (saving) return false;
  if (imageJobs) return toast('استنى الصورة تخلص تجهيز، وبعدها اضغط حفظ.');
  const source = state.content;
  const c = structuredClone(source);
  const keys = Object.fromEntries(slugLists.map((k) => [k, (source[k] || []).map((item) => originalKeys.get(item))]));
  if (editing?.owner) {
    for (const key of ['site', 'stats', 'links']) c[key] = structuredClone(editing.owner[key]);
    c.services = structuredClone(editing.owner.services);
  }
  if (profile && editing?.index != null) c.profiles[editing.index] = structuredClone(profile);
  else if (profile) {
    c.profiles = c.profiles || [];
    c.profiles.push(structuredClone(profile));
    keys.profiles.push(undefined);
  }
  const isUseful = (item, isProfile) => {
    const title = (isProfile ? item.name : item.title || '')?.trim();
    const placeholder = isProfile ? 'بروفايل جديد' : 'عمل جديد';
    if (title && title !== placeholder) return true;
    return isProfile
      ? Boolean(item.photo || item.role?.trim() || item.bio?.some((v) => v?.trim()) || item.links?.some((v) => v?.url?.trim()))
      : Boolean(item.image || item.caption?.trim() || item.link?.trim() || item.body?.some((v) => v?.trim()) || item.platforms?.some((v) => v?.url?.trim()));
  };
  const today = new Date().toISOString().slice(0, 10);
  for (const group of slugLists) {
    const list = c[group] || [];
    const seen = new Set();
    const keep = [];
    const oldKeys = [];
    for (const [i, item] of list.entries()) {
      const original = keys[group][i];
      if (!original && group !== 'services' && !isUseful(item, group === 'profiles')) continue;
      const name = group === 'profiles' ? item.name : item.title;
      if (!name?.trim()) return toast({ services: 'خدمة من غير عنوان', profiles: 'بروفايل من غير اسم', works: 'عمل من غير عنوان' }[group]);
      item.slug = slugify(item.slug || name);
      if (seen.has(item.slug)) return toast({ services: 'فيه خدمتين بنفس اللينك', profiles: 'فيه بروفايلين بنفس اللينك', works: 'فيه عملين بنفس اللينك' }[group]);
      seen.add(item.slug);
      if (group === 'profiles') {
        item.links = (item.links || []).filter((l) => l?.url?.trim());
        if (item.stats) {
          for (const {key, label} of PROFILE_STATS) {
            const raw = item.stats[key];
            if (raw === undefined) continue;
            if (String(raw).trim() === '' || !Number.isSafeInteger(Number(raw)) || Number(raw) < 0) return toast(`${label}: اكتب رقم صحيح من صفر وطالع.`);
            item.stats[key] = Number(raw);
          }
        }
        if (item.services) item.services = item.services.filter((service) => service.title?.trim());
      }
      if (!original && group !== 'services' && !item.published) item.published = today;
      keep.push(item);
      oldKeys.push(original);
    }
    c[group] = keep;
    keys[group] = oldKeys;
  }

  saving = true;
  app.querySelectorAll('input,textarea,select,button').forEach((field) => {
    if (!field.disabled) {
      field.disabled = true;
      field.dataset.pauseForSave = '';
    }
  });
  signOutBtn.disabled = true;
  logBtn.disabled = true;
  const btn = document.getElementById('saveBtn') || document.getElementById('saveDraftBtn');
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'بننشر…';
  }
  const uploads = new Map();
  let snapshot = base;
  try {
    for (let attempt = 0; attempt < 2; attempt++) {
      saveNotice(attempt ? 'الموقع اتحدّث، بنعيد الحفظ تلقائيًا…' : 'بنتأكد من آخر نسخة…');
      snapshot = await loadSnapshot(snapshot);
      const merged = structuredClone(mergeContent(base.content, c, snapshot.content, keys));
      merged.site.updated = today;
      const imagePaths = new Set([merged.site.photo, ...(merged.works || []).map((w) => w.image), ...(merged.profiles || []).map((p) => p.photo)]);
      const entries = [];
      for (const [path, base64] of pending) {
        if (!imagePaths.has('/' + path)) continue;
        if (!uploads.has(path)) {
          saveNotice('بنرفع الصور…');
          const blob = await api(`${repoPath}/blobs`, {
            method: 'POST',
            body: JSON.stringify({ content: base64, encoding: 'base64' }),
          });
          uploads.set(path, blob.sha);
        }
        entries.push({ path, mode: '100644', type: 'blob', sha: uploads.get(path) });
      }
      saveNotice('بنولّد الصفحات…');
      const pages = allPages(merged);
      pages.push({ path: 'content.json', html: JSON.stringify(merged, null, 2) + '\n' });
      for (const f of pages) entries.push({ path: f.path, mode: '100644', type: 'blob', content: f.html });
      const wanted = new Set(pages.map((p) => p.path));
      const existing = new Set(snapshot.paths);
      if (existing.has('profiles/index.html') && !wanted.has('profiles/index.html')) {
        entries.push({ path: 'profiles/index.html', mode: '100644', type: 'blob', sha: null });
      }
      for (const group of slugLists) {
        for (const item of snapshot.content[group] || []) {
          const path = `${group}/${item.slug}/index.html`;
          if (existing.has(path) && !wanted.has(path)) entries.push({ path, mode: '100644', type: 'blob', sha: null });
        }
      }
      saveNotice('بننشر على الموقع…');
      try {
        const result = await pushCommit(snapshot, entries);
        const paths = new Set(snapshot.paths || []);
        for (const entry of entries) {
          if (entry.sha === null) paths.delete(entry.path);
          else paths.add(entry.path);
        }
        setSnapshot({ ...result, content: merged, paths: [...paths] });
        pending.clear();
        if (profile) {
          savedSlug = slugify(profile.slug || profile.name);
          publishedPage = {
            path: '/profiles/' + savedSlug + '/',
            html: pages.find((page) => page.path === `profiles/${savedSlug}/index.html`)?.html,
            ready: false,
            checking: false,
          };
          draft = null;
        }
        if (editing?.owner && visual) {
          visual.model = structuredClone(merged);
          visual.previewPhoto = '';
          visual.dirty = false;
        }
        render();
        saveNotice('اتنشر ✓');
        if (profile) {
          window.scrollTo(0, 0);
          void checkPublishedPage();
        } else toast('تم الحفظ والنشر');
        return true;
      } catch (e) {
        if (e.cause !== 'branch-moved' || attempt > 0) throw e;
      }
    }
  } catch (e) {
    const msg = e.cause === 'branch-moved'
      ? 'الموقع اتحدّث وإنت بتحفظ. تعديلاتك لسه موجودة هنا. اضغط «حفظ ونشر» تاني.'
      : e.cause === 'overlap'
        ? 'نفس البيانات اتعدّلت من مكان تاني. تعديلاتك لسه هنا. افتح اللوحة في تبويب تاني وشوف النسخة الجديدة قبل ما تكمّل.'
        : e.status === 401 || e.status === 403
          ? 'الحفظ ما تمّش. اتأكد إن مفتاح الدخول لسه شغال وله صلاحية كتابة. تعديلاتك لسه هنا.'
          : 'الحفظ ما تمّش. تعديلاتك لسه هنا. جرّب «حفظ ونشر» تاني.';
    saveNotice(msg, true);
    toast(msg);
  } finally {
    saving = false;
    app.querySelectorAll('[data-pause-for-save]').forEach((field) => {
      field.disabled = false;
      delete field.dataset.pauseForSave;
    });
    signOutBtn.disabled = false;
    logBtn.disabled = false;
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'حفظ ونشر';
    }
  }
  return false;
}

/* ---------- new profile: its own page ---------- */
const blankProfile = () => ({ slug: '', name: '', role: '', bio: [], photo: '', links: [], slugTouched: false });

function openNewProfile() {
  draft = blankProfile();
  visual = {model: draft, owner: false, index: null};
  savedSlug = '';
  publishedPage = null;
  route = 'profile-new';
  history.replaceState(null, '', location.pathname + '#/profile/new');
  render();
  window.scrollTo(0, 0);
}

function leaveEditor(ask) {
  if (ask && visual?.dirty && !confirm('تخرج من غير ما تحفظ؟')) return;
  draft = null;
  visual = null;
  savedSlug = '';
  publishedPage = null;
  route = 'list';
  history.replaceState(null, '', location.pathname);
  render();
  window.scrollTo(0, 0);
}

function openProfileVisual(index) {
  const current = state.content.profiles[index];
  draft = {...structuredClone(current), slugTouched: true};
  visual = {model: draft, owner: false, index};
  route = 'profile-edit';
  savedSlug = '';
  publishedPage = null;
  render();
  window.scrollTo(0, 0);
}

function openHomeVisual() {
  visual = {model: structuredClone(state.content), owner: true};
  route = 'home-edit';
  savedSlug = '';
  publishedPage = null;
  render();
  window.scrollTo(0, 0);
}

function renderProfileEditor() {
  if (savedSlug) return renderProfileSaved();
  if (!visual) visual = {model: draft || blankProfile(), owner: false, index: null};
  const active = visual;
  const {model, owner} = active;
  const frame = h('iframe', {class: 'visual-frame', title: 'معاينة الصفحة وتعديلها', sandbox: 'allow-scripts'});
  const dialog = h('dialog', {class: 'visual-dialog', 'aria-labelledby': 'visual-dialog-title'});
  const status = h('p', {class: 'visual-state', id: 'pubState', role: 'status'}, 'التعديلات مش بتظهر للناس إلا بعد الحفظ.');
  const tab = (txt, part) => h('button', {class: 'btn sm ghost', type: 'button', onclick: () => openPart(part)}, txt);
  const bar = h('nav', {class: 'visual-tools', 'aria-label': 'أقسام تعديل الصفحة'},
    tab('الصورة والاسم', 'identity'), tab('اللينكات', 'links'), tab('الأرقام والخدمات', 'details'),
    h('button', {class: 'btn sm ghost', type: 'button', onclick: () => leaveEditor(true)}, 'رجوع')
  );
  const saveButton = h('button', {class: 'btn', id: 'saveDraftBtn', type: 'button', onclick: saveDraft}, 'حفظ ونشر');
  const visualSave = h('div', {class: 'visual-save'}, status, saveButton);
  const page = h('section', {class: 'visual-page'}, bar, frame, visualSave, dialog);
  const channel = crypto.randomUUID();
  let scrollY = 0;
  let timer = 0;
  let partOpen = '';
  let previewTheme = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';

  const paint = () => {
    if (!frame.isConnected) return;
    const preview = owner ? renderHome({...model, site: {...model.site, photo: active.previewPhoto || model.site.photo}}) : renderProfilePage(state.content, {
      ...model, name: model.name || 'اسم صاحب الصفحة', slug: slugify(model.slug || model.name || 'preview'),
      photo: active.previewPhoto || model.photo,
    });
    const origin = location.origin;
    const csp = `default-src 'none'; script-src 'unsafe-inline' ${origin}; style-src 'unsafe-inline' ${origin}; img-src ${origin} data:; font-src ${origin}; connect-src 'none'; form-action 'none'; base-uri 'none'`;
    const bridge = `<style>.visual-editable{cursor:pointer}.visual-editable:focus-visible,[contenteditable]:focus-visible{outline:2px dashed #a855f7;outline-offset:4px}[contenteditable]{cursor:text}</style><script>
      (() => {
        document.documentElement.dataset.theme = ${JSON.stringify(previewTheme)};
        document.documentElement.classList.add('js');
        const key = ${JSON.stringify(channel)};
        const send = (kind, data) => parent.postMessage({key, kind, data}, ${JSON.stringify(origin)});
        document.querySelector('#themeToggle')?.addEventListener('click', () => queueMicrotask(() => send('theme', document.documentElement.dataset.theme)));
        const editable = '.hero,.links,.services,.cta,.foot';
        const part = n => n.matches('.links') ? 'links' : n.matches('.services,.cta') ? 'details' : 'identity';
        for (const el of document.querySelectorAll(editable)) {
          el.tabIndex = 0;
          el.classList.add('visual-editable');
          el.setAttribute('title', 'اضغط للتعديل');
          el.addEventListener('keydown', e => {
            if (e.target === el && (e.key === 'Enter' || e.key === ' ')) {e.preventDefault(); send('edit', part(el));}
          });
        }
        const direct = [[document.querySelector('.hero h1 .grad-text'),'name'], [document.querySelector('.hero > .bio'), 'bio']];
        for (const [el, field] of direct) {
          if (!el) continue;
          const initial = el.textContent;
          el.setAttribute('contenteditable', 'plaintext-only');
          el.setAttribute('role', 'textbox');
          el.setAttribute('aria-label', field === 'name' ? 'عدّل الاسم' : 'عدّل الوصف');
          el.addEventListener('input', () => send('text', {field, text: el.textContent}));
          el.addEventListener('keydown', e => {if (e.key === 'Enter') {e.preventDefault(); el.blur();}});
          el.addEventListener('blur', () => {if (el.textContent !== initial) send('refresh');});
        }
        document.addEventListener('click', e => {
          if (e.target.closest('#themeToggle,[contenteditable]')) return;
          const el = e.target.closest(editable);
          if (e.target.closest('a,button') || el) {e.preventDefault(); e.stopImmediatePropagation();}
          if (el) send('edit', part(el));
        }, true);
        addEventListener('load', () => scrollTo(0, ${Number(scrollY) || 0}), {once:true});
        let queued = false;
        addEventListener('scroll', () => {
          if (queued) return;
          queued = true;
          requestAnimationFrame(() => {queued = false; send('scroll', scrollY);});
        }, {passive:true});
      })();
    </script>`;
    frame.srcdoc = preview.replace('<head>', `<head><meta http-equiv="Content-Security-Policy" content="${csp}">`).replace('</body>', bridge + '</body>');
  };
  const refresh = () => {
    active.dirty = true;
    clearTimeout(timer);
    timer = setTimeout(paint, 250);
  };
  const setting = (label, value, fn, opts) => field(label, value, (v) => {fn(v); refresh();}, opts);
  const textEdit = (obj, key, label, opts) => setting(label, obj[key], (v) => (obj[key] = v), opts);

  const identity = () => {
    const upload = h('input', {type: 'file', accept: 'image/*', 'aria-label': 'صورة صاحب الصفحة', onchange: async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const out = await shrink(file);
        if (visual !== active || !frame.isConnected) return;
        const path = '/assets/profiles/' + slugify((owner ? model.site.name : model.name) || 'profile') + '-' + Date.now().toString(36) + '.' + out.ext;
        pending.set(path.slice(1), out.base64);
        (owner ? model.site : model).photo = path;
        active.previewPhoto = out.preview;
        refresh();
      } catch { toast('الصورة ما اترفعتش. جرّب صورة تانية.'); }
    }});
    const photoField = h('div', {class: 'field'}, h('label', {}, 'الصورة'), upload);
    if (owner) {
      const p = model.site;
      return [photoField, textEdit(p, 'displayName', 'الاسم الظاهر', {dir: 'ltr'}), textEdit(p, 'name', 'الاسم في عنوان الصفحة'),
        textEdit(p, 'bio', 'النبذة', {type: 'textarea'}), textEdit(p, 'tagline', 'الجملة تحت النبذة'),
        textEdit(p, 'description', 'وصف الصفحة لمحركات البحث', {type: 'textarea'})];
    }
    const output = h('p', {class: 'help', dir: 'ltr'});
    const slug = setting('عنوان اللينك', model.slug, (v) => {
      model.slugTouched = !!v.trim(); model.slug = v.trim() ? slugify(v) : slugify(model.name || ''); updateUrl();
    }, {dir: 'ltr'});
    const updateUrl = () => { output.textContent = BASE + '/profiles/' + (model.slug || '…') + '/'; };
    updateUrl();
    return [photoField, setting('الاسم', model.name, (v) => {
      model.name = v;
      if (!model.slugTouched) {model.slug = v.trim() ? slugify(v) : ''; slug.querySelector('input').value = model.slug; updateUrl();}
    }), textEdit(model, 'role', 'المسمى أو الوصف القصير'), setting('النبذة', (model.bio || []).join('\n\n'), (v) => {
      model.bio = v.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);
    }, {type: 'textarea'}), textEdit(model, 'tagline', 'الجملة تحت النبذة'), slug, output];
  };

  const links = () => {
    const list = model.links || (model.links = []);
    const rows = h('div', {});
    const draw = () => rows.replaceChildren(...list.map((l, i) => h('div', {class: 'card'},
      setting('المنصة', l.brand, (v) => {l.brand = v;}, {type:'select', options: BRANDS.map((b) => ({value:b,label:PLATFORMS[b]}))}),
      textEdit(l, owner ? 'name' : 'label', 'الاسم الظاهر'),
      owner ? textEdit(l, 'handle', 'المعرّف الظاهر', {dir:'ltr'}) : null,
      textEdit(l, 'url', 'اللينك', {type:'url',dir:'ltr'}),
      h('button', {class:'btn sm danger', type:'button', onclick: () => {list.splice(i,1); draw(); refresh();}}, 'مسح اللينك')
    )));
    draw();
    return [rows, h('button', {class:'btn sm ghost', type:'button', onclick: () => {
      const brand = BRANDS.find((b) => !list.some((l) => l.brand === b)) || 'youtube';
      list.push(owner ? {brand, name:PLATFORMS[brand], handle:'', url:''} : {brand, label:'', url:''});
      draw(); refresh();
    }}, '+ ضيف لينك')];
  };

  const details = () => {
    if (owner) return [
      ...model.stats.map((s) => h('div', {class: 'card'},
        textEdit(s, 'label', 'وصف الرقم'), setting('الرقم', String(s.value), (v) => (s.value = Number(v) || 0), {type:'number',dir:'ltr'}),
        textEdit(s, 'prefix', 'قبل الرقم'), textEdit(s, 'suffix', 'بعد الرقم'))),
      ...model.services.map((s) => h('div', {class:'card'}, textEdit(s,'title','اسم الخدمة'), textEdit(s,'short','وصف الخدمة', {type:'textarea'}))),
      textEdit(model.site, 'phone', 'رقم واتساب', {dir:'ltr'}), textEdit(model.site, 'whatsappText', 'رسالة واتساب الجاهزة', {type:'textarea'}),
      textEdit(model.site, 'ctaNote', 'الجملة تحت زر واتساب')];
    const block = profileOptions(model);
    block.open = true;
    block.addEventListener('input', refresh);
    block.addEventListener('click', (e) => {if (e.target.closest('button')) refresh();});
    return [block];
  };

  function openPart(part) {
    if (saving || !frame.isConnected || dialog.open) return;
    partOpen = part;
    const title = {identity:'الصورة والاسم والنبذة', links:'لينكات الصفحة', details:'الأرقام والخدمات والتواصل'}[part];
    const fields = {identity, links, details}[part]();
    dialog.replaceChildren(h('div', {class:'visual-dialog-head'}, h('h2', {id:'visual-dialog-title'}, title),
      h('button', {class:'btn sm ghost', type:'button', onclick: () => dialog.close()}, 'تم')), ...fields);
    dialog.showModal();
  }
  dialog.addEventListener('close', () => {partOpen = ''; refresh();});
  const receive = (e) => {
    if (!frame.isConnected) {window.removeEventListener('message', receive); return;}
    if (e.source !== frame.contentWindow || e.origin !== 'null' || e.data?.key !== channel) return;
    if (e.data.kind === 'text' && !saving && typeof e.data.data?.text === 'string') {
      active.dirty = true;
      const {field, text} = e.data.data;
      if (field === 'name') {
        if (owner) model.site.displayName = text;
        else {model.name = text; if (!model.slugTouched) model.slug = text.trim() ? slugify(text) : '';}
      }
      if (field === 'bio') {
        if (owner) model.site.bio = text;
        else model.role = text;
      }
    }
    if (e.data.kind === 'refresh' && !saving) refresh();
    if (e.data.kind === 'theme' && ['light','dark'].includes(e.data.data)) previewTheme = e.data.data;
    if (e.data.kind === 'scroll' && Number.isFinite(e.data.data)) scrollY = e.data.data;
    if (e.data.kind === 'edit' && !partOpen && ['identity','links','details'].includes(e.data.data)) openPart(e.data.data);
  };
  window.addEventListener('message', receive);
  // Keep listeners scoped to the panel instance, even if the frame never sent a message.
  const observer = new MutationObserver(() => {
    if (!frame.isConnected) { observer.disconnect(); window.removeEventListener('message', receive); clearTimeout(timer); }
  });
  app.replaceChildren(page);
  observer.observe(app, {childList:true});
  paint();
}

async function saveDraft() {
  if (saving) return;
  if (visual?.owner) return save(null, {owner: visual.model});
  if (!draft || !draft.name.trim()) return toast('اكتب اسم البروفايل الأول');
  const { slugTouched, ...profile } = draft;
  await save(profile, {index: visual?.index});
}

async function checkPublishedPage() {
  const check = publishedPage;
  if (!check || check.ready || check.checking) return;
  check.checking = true;
  render();
  // Check the unauthenticated public URL, not the GitHub commit response.
  for (const delay of [0, 5000, 10000, 15000, 20000, 20000]) {
    if (delay) await sleep(delay);
    if (publishedPage !== check) return;
    try {
      const response = await fetch(check.path, { cache: 'reload', redirect: 'error', signal: AbortSignal.timeout(6000) });
      if (response.ok && (await response.text()) === check.html) {
        check.ready = true;
        break;
      }
    } catch { /* Still building, or temporarily unavailable. */ }
  }
  if (publishedPage !== check) return;
  check.checking = false;
  render();
}

function renderProfileSaved() {
  const check = publishedPage;
  if (!check) return;
  const ready = check.ready;
  app.replaceChildren(
    h(
      'section',
      { class: 'adm-page' },
      h(
        'div',
        { class: 'adm-done', role: 'status' },
        h('h1', { class: 'adm-page-title' }, ready ? 'تم النشر ✓' : 'اتحفظت، والصفحة لسه بتنشر'),
        h('p', { class: 'adm-page-sub' }, ready
          ? 'الصفحة جاهزة وده اللينك اللي تقدر تشاركه:'
          : check.checking ? 'استنى دقيقة. اللينك هيظهر هنا أول ما الصفحة تفتح.' : 'النشر أخد وقت أطول. مش محتاج تحفظ تاني. اضغط «اتأكد من النشر».'),
        ready ? h('p', { class: 'adm-done-url', dir: 'ltr' }, BASE + check.path) : null,
        h(
          'div',
          { class: 'row-actions' },
          ready ? h('a', { class: 'btn', href: check.path, target: '_blank', rel: 'noopener' }, 'افتح الصفحة') : null,
          !ready && !check.checking ? h('button', { class: 'btn', type: 'button', onclick: checkPublishedPage }, 'اتأكد من النشر') : null,
          h('button', { class: 'btn sm ghost', type: 'button', onclick: () => leaveEditor(false) }, 'رجوع للبروفايلات')
        )
      )
    )
  );
}

/* ---------- log sheet ---------- */
function openLog() {
  const rows = logEntries(state.content || {});
  const overlay = h('div', { class: 'log-sheet' });
  const onKey = (e) => {
    if (e.key === 'Escape') close();
  };
  const close = () => {
    overlay.remove();
    document.removeEventListener('keydown', onKey);
  };
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) close();
  });
  const inner = h(
    'div',
    { class: 'log-sheet-inner' },
    h(
      'div',
      { class: 'log-sheet-head' },
      h('h2', {}, 'السجل'),
      h(
        'div',
        { class: 'log-sheet-acts' },
        h('a', { class: 'adm-ghost', href: '/log/', target: '_blank', rel: 'noopener' }, 'صفحة السجل'),
        h('button', { class: 'adm-ghost', type: 'button', onclick: close }, 'قفل')
      )
    ),
    rows.length
      ? h(
          'div',
          {},
          ...rows.map((e) =>
            h(
              'div',
              { class: 'card log-card' },
              h('time', { class: 'log-when' }, fmtDate(e.date) || 'من غير تاريخ'),
              h('span', { class: 'log-tag' }, e.kindLabel),
              h('b', { class: 'log-name' }, e.title),
              h('a', { class: 'btn sm ghost', href: BASE + e.url, target: '_blank', rel: 'noopener' }, 'افتح الصفحة')
            )
          )
        )
      : h('p', { class: 'log-sheet-empty' }, 'لسه مفيش حاجة منشورة. أول ما تحفظ عمل أو بروفايل هيظهر هنا بتاريخه ولينك صفحته.')
  );
  overlay.append(inner);
  document.body.append(overlay);
  document.addEventListener('keydown', onKey);
}
logBtn.addEventListener('click', openLog);

/* ---------- start ---------- */
signOutBtn.addEventListener('click', signOut);
token = localStorage.getItem(TOKEN_KEY) || '';
if (token) boot();
else signIn();
