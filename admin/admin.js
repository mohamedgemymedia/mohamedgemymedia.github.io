/* ============================================================================
   admin.js — لوحة تحكم موقع محمد جيمي
   • الدخول بحساب GitHub بتاعه (Device Flow): مفيش باسورد في الكود، ومفيش سر
     مخزّن في المستودع. التوكن اللي بيرجع بيقدر يكتب على المستودع بس.
   • الحفظ بيعمل كوميت واحد فيه كل الصفحات المولّدة + content.json.
   • الصفحات بتتولّد بنفس render.js اللي الـ build بيستخدمه، فالنتيجة متطابقة.
   ========================================================================== */

import { allPages, slugify, BASE, PLATFORMS, logEntries, fmtDate } from '/_build/render.js?v=21';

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
let state = { head: '', tree: '', content: null, files: [], treePaths: [] };
let pending = new Map(); // image path -> base64
let route = 'list'; // 'list' | 'profile-new'
let draft = null; // the profile being created on its own page
let savedSlug = '';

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
async function boot() {
  app.replaceChildren(h('p', { class: 'adm-loading' }, 'بنجيب المحتوى…'));
  try {
    const ref = await api(`/repos/${OWNER}/${REPO}/git/ref/heads/${BRANCH}`);
    const head = ref.object.sha;
    const commit = await api(`/repos/${OWNER}/${REPO}/git/commits/${head}`);
    const tree = await api(`/repos/${OWNER}/${REPO}/git/trees/${commit.tree.sha}?recursive=1`);
    const entry = (tree.tree || []).find((t) => t.path === 'content.json');
    if (!entry) throw new Error('مفيش content.json في المستودع.');
    const blob = await api(`/repos/${OWNER}/${REPO}/git/blobs/${entry.sha}`);
    const json = JSON.parse(decodeURIComponent(escape(atob(blob.content.replace(/\s/g, '')))));
    state = {
      head,
      tree: commit.tree.sha,
      contentSha: entry.sha,
      content: json,
      treePaths: (tree.tree || []).filter((t) => t.type === 'blob').map((t) => t.path),
    };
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
  if (route === 'profile-new') {
    renderProfileEditor();
    return;
  }
  const c = state.content;
  const frag = document.createDocumentFragment();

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
      h('div', { class: 'state', id: 'pubState' }, 'جاهز. ', h('b', {}, 'الحفظ بينشر على الموقع')),
      h('button', { class: 'btn', id: 'saveBtn', onclick: save }, 'حفظ ونشر')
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

function profileCard(p, i) {
  const card = h('div', { class: 'card' });
  card.append(
    h(
      'div',
      { class: 'card-head' },
      h('div', {}, h('div', { class: 'card-title' }, p.name || 'بروفايل'), h('div', { class: 'card-sub' }, '/profiles/' + (p.slug || '') + '/')),
      h('span', { class: 'badge' }, p.photo ? 'بصورة' : 'من غير صورة')
    )
  );

  const thumb = h('div', { class: 'thumb', style: p.photo ? `background-image:url('${p.photo}')` : '' });
  const fileInput = h('input', {
    type: 'file',
    accept: 'image/*',
    onchange: async (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      try {
        const out = await shrink(f);
        const path = '/assets/profiles/' + slugify(p.name || p.slug) + '-' + Date.now().toString(36) + '.' + out.ext;
        pending.set(path.slice(1), out.base64);
        p.photo = path;
        thumb.style.backgroundImage = `url('${out.preview}')`;
        toast('الصورة اتظبطت، اضغط حفظ');
      } catch (err) {
        toast('مشكلة في الصورة: ' + err.message);
      }
    },
  });
  card.append(
    h('div', { class: 'field picker' }, thumb, h('div', {}, fileInput, h('p', { class: 'help' }, 'صورة البروفايل، بتتصغّر لوحدها')))
  );

  card.append(
    field('الاسم', p.name, (v) => {
      p.name = v;
      const sub = card.querySelector('.card-sub');
      if (sub) sub.textContent = '/profiles/' + (p.slug || '') + '/';
    }),
    field('اللينك (slug)', p.slug, (v) => (p.slug = slugify(v)), { dir: 'ltr', help: 'اللينك النهائي: ' + BASE + '/profiles/' + (p.slug || '') + '/' }),
    field('المسمى أو الوصف القصير', p.role, (v) => (p.role = v)),
    field('نبذة', (p.bio || []).join('\n\n'), (v) => (p.bio = v.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean)), {
      type: 'textarea',
      help: 'سيب سطر فاضي بين كل فقرة',
    })
  );

  const rows = h('div', { class: 'link-rows' });
  const drawLinks = () => {
    rows.replaceChildren(
      ...(p.links || []).map((l, li) =>
        h(
          'div',
          { class: 'link-row' },
          h(
            'select',
            { onchange: (e) => (l.brand = e.target.value) },
            BRANDS.map((b) => h('option', { value: b, selected: b === l.brand }, PLATFORMS[b]))
          ),
          h('input', { type: 'text', value: l.label || '', placeholder: 'الاسم الظاهر (اختياري)', oninput: (e) => (l.label = e.target.value) }),
          h('input', { type: 'url', dir: 'ltr', value: l.url || '', placeholder: 'https://', oninput: (e) => (l.url = e.target.value) }),
          h(
            'button',
            {
              class: 'btn sm danger',
              type: 'button',
              title: 'امسح اللينك',
              onclick: () => {
                p.links.splice(li, 1);
                drawLinks();
              },
            },
            'مسح'
          )
        )
      )
    );
  };
  drawLinks();
  card.append(
    h(
      'div',
      { class: 'field' },
      h('label', {}, 'اللينكات'),
      rows,
      h(
        'div',
        { class: 'row-actions' },
        h(
          'button',
          {
            class: 'btn sm ghost',
            type: 'button',
            onclick: () => {
              p.links = p.links || [];
              p.links.push({ brand: 'youtube', label: '', url: '' });
              drawLinks();
            },
          },
          '+ ضيف لينك'
        )
      )
    )
  );

  card.append(
    h(
      'div',
      { class: 'row-actions' },
      h('a', { class: 'btn sm ghost', href: '/profiles/' + (p.slug || '') + '/', target: '_blank', rel: 'noopener' }, 'معاينة'),
      h(
        'button',
        {
          class: 'btn sm danger',
          onclick: () => {
            if (!confirm('تحذف البروفايل ده؟')) return;
            state.content.profiles.splice(i, 1);
            render();
          },
        },
        'حذف'
      )
    )
  );
  return card;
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

/* ---------- commit (retries once if the branch moved under us) ---------- */
async function refreshHead() {
  const ref = await api(`/repos/${OWNER}/${REPO}/git/ref/heads/${BRANCH}`);
  state.head = ref.object.sha;
  const c = await api(`/repos/${OWNER}/${REPO}/git/commits/${state.head}`);
  state.tree = c.tree.sha;
}

async function pushCommit(entries) {
  // لو حد تاني حفظ قبلنا، منكتبش فوق شغله: بنرفض ونعيد تحميل آخر نسخة.
  const ref = await api(`/repos/${OWNER}/${REPO}/git/ref/heads/${BRANCH}`);
  if (ref.object.sha !== state.head) {
    const e = new Error('stale');
    e.stale = true;
    throw e;
  }
  const tree = await api(`/repos/${OWNER}/${REPO}/git/trees`, {
    method: 'POST',
    body: JSON.stringify({ base_tree: state.tree, tree: entries }),
  });
  const commit = await api(`/repos/${OWNER}/${REPO}/git/commits`, {
    method: 'POST',
    body: JSON.stringify({ message: 'admin: تحديث المحتوى', tree: tree.sha, parents: [state.head] }),
  });
  await api(`/repos/${OWNER}/${REPO}/git/refs/heads/${BRANCH}`, {
    method: 'PATCH',
    body: JSON.stringify({ sha: commit.sha, force: false }),
  });
  state.head = commit.sha;
  state.tree = tree.sha;
  return commit;
}

/* ---------- save ---------- */
async function save() {
  const c = state.content;
  const today = new Date().toISOString().slice(0, 10);
  for (const it of [...(c.works || []), ...(c.profiles || [])]) if (!it.published) it.published = today;

  // أي بروفايل أو عمل اتفتح واتقفل من غير ما يتكتب فيه حاجة بيتشال قبل الحفظ
  c.profiles = (c.profiles || []).filter((p) => {
    const links = (p.links || []).filter((l) => l && l.url && l.url.trim());
    const bio = (p.bio || []).filter((x) => x && x.trim());
    return !((!p.name || !p.name.trim() || p.name.trim() === 'بروفايل جديد') && !links.length && !bio.length && !(p.role || '').trim() && !p.photo);
  });
  c.works = (c.works || []).filter((w) => {
    const plats = (w.platforms || []).filter((x) => x && x.url && x.url.trim());
    const body = (w.body || []).filter((x) => x && x.trim());
    return !((!w.title || !w.title.trim() || w.title.trim() === 'عمل جديد') && !plats.length && !body.length && !(w.caption || '').trim() && !w.image && !(w.link || '').trim());
  });
  const btn = document.getElementById('saveBtn');
  const pubState = document.getElementById('pubState');
  const setState = (txt) => {
    if (pubState) pubState.textContent = txt;
  };

  // validate
  const seen = new Set();
  for (const s of c.services) {
    s.slug = slugify(s.slug || s.title);
    if (seen.has('s:' + s.slug)) return toast('فيه خدمتين بنفس اللينك');
    seen.add('s:' + s.slug);
    if (!s.title.trim()) return toast('خدمة من غير عنوان');
  }
  for (const p of c.profiles || []) {
    p.slug = slugify(p.slug || p.name);
    if (seen.has('p:' + p.slug)) return toast('فيه بروفايلين بنفس اللينك');
    seen.add('p:' + p.slug);
    if (!p.name.trim()) return toast('بروفايل من غير اسم');
    p.links = (p.links || []).filter((l) => l && l.url && l.url.trim());
  }
  for (const w of c.works || []) {
    w.slug = slugify(w.slug || w.title);
    if (seen.has('w:' + w.slug)) return toast('فيه عملين بنفس اللينك');
    seen.add('w:' + w.slug);
    if (!w.title.trim()) return toast('عمل من غير عنوان');
  }
  c.site.updated = new Date().toISOString().slice(0, 10);

  if (btn) btn.disabled = true;
  try {
    setState('بنرفع الصور…');
    const entries = [];
    for (const [path, base64] of pending) {
      const blob = await api(`/repos/${OWNER}/${REPO}/git/blobs`, {
        method: 'POST',
        body: JSON.stringify({ content: base64, encoding: 'base64' }),
      });
      entries.push({ path, mode: '100644', type: 'blob', sha: blob.sha });
    }

    setState('بنولّد الصفحات…');
    const pages = allPages(c);
    pages.push({ path: 'content.json', html: JSON.stringify(c, null, 2) + '\n' });
    for (const f of pages) entries.push({ path: f.path, mode: '100644', type: 'blob', content: f.html });

    // remove pages that no longer exist
    const wanted = new Set(pages.map((p) => p.path));
    for (const p of state.treePaths) {
      if (/^(services|works|profiles)\/(.+\/)?index\.html$/.test(p) && !wanted.has(p)) entries.push({ path: p, mode: '100644', type: 'blob', sha: null });
    }

    setState('بنعمل الكوميت…');
    const commit = await pushCommit(entries);
    pending.clear();
    setState('اتنشر ✓ — جيتهاب بيبني الموقع خلال دقيقة تقريبًا');
    toast('تم الحفظ والنشر');
    const t = await api('/repos/'+OWNER+'/'+REPO+'/git/trees/'+commit.tree.sha+'?recursive=1');
    state.treePaths = (t.tree || []).filter((x) => x.type === 'blob').map((x) => x.path);
    render();
  } catch (e) {
    if (e.stale) {
      setState('بنجيب آخر نسخة من المحتوى…');
      toast('المحتوى اتغير من مكان تاني (تاب أو موبايل تاني). بنجيب آخر نسخة، وبعدها احفظ تاني.');
      setTimeout(() => boot(), 1500);
      return;
    }
    setState('مشكلة: ' + e.message);
    toast('الحفظ فشل: ' + e.message);
  } finally {
    if (btn) btn.disabled = false;
  }
}

/* ---------- new profile: its own page ---------- */
const blankProfile = () => ({ slug: '', name: '', role: '', bio: [], photo: '', links: [], slugTouched: false });

function openNewProfile() {
  draft = blankProfile();
  savedSlug = '';
  route = 'profile-new';
  history.replaceState(null, '', location.pathname + '#/profile/new');
  render();
  window.scrollTo(0, 0);
}

function leaveEditor(ask) {
  if (ask && !confirm('تخرج من غير ما تحفظ؟')) return;
  draft = null;
  savedSlug = '';
  route = 'list';
  history.replaceState(null, '', location.pathname);
  render();
  window.scrollTo(0, 0);
}

function renderProfileEditor() {
  if (savedSlug) {
    renderProfileSaved();
    return;
  }
  if (!draft) draft = blankProfile();
  const p = draft;

  const slugInput = h('input', {
    type: 'text',
    dir: 'ltr',
    value: p.slug || '',
    oninput: (e) => {
      p.slugTouched = true;
      p.slug = slugify(e.target.value);
      e.target.value = p.slug;
      drawSlugHelp();
    },
  });
  const slugHelp = h('p', { class: 'help' });
  const drawSlugHelp = () => {
    slugHelp.replaceChildren(
      document.createTextNode('اللينك النهائي: '),
      h('span', { dir: 'ltr' }, BASE + '/profiles/' + (p.slug || '…') + '/')
    );
  };
  drawSlugHelp();

  const thumb = h('div', { class: 'thumb', style: p.photo ? `background-image:url('${p.photo}')` : '' });
  const fileInput = h('input', {
    type: 'file',
    accept: 'image/*',
    onchange: async (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      try {
        const out = await shrink(f);
        const path = '/assets/profiles/' + slugify(p.name || p.slug || 'profile') + '-' + Date.now().toString(36) + '.' + out.ext;
        pending.set(path.slice(1), out.base64);
        p.photo = path;
        thumb.style.backgroundImage = `url('${out.preview}')`;
        toast('الصورة اتظبطت');
      } catch (err) {
        toast('مشكلة في الصورة: ' + err.message);
      }
    },
  });

  const rows = h('div', { class: 'link-rows' });
  const drawLinks = () => {
    rows.replaceChildren(
      ...(p.links || []).map((l, li) =>
        h(
          'div',
          { class: 'link-row' },
          h(
            'select',
            { onchange: (e) => (l.brand = e.target.value) },
            BRANDS.map((b) => h('option', { value: b, selected: b === l.brand }, PLATFORMS[b]))
          ),
          h('input', { type: 'text', value: l.label || '', placeholder: 'الاسم الظاهر (اختياري)', oninput: (e) => (l.label = e.target.value) }),
          h('input', { type: 'url', dir: 'ltr', value: l.url || '', placeholder: 'https://', oninput: (e) => (l.url = e.target.value) }),
          h(
            'button',
            { class: 'btn sm danger', type: 'button', onclick: () => { p.links.splice(li, 1); drawLinks(); } },
            'مسح'
          )
        )
      )
    );
  };
  drawLinks();

  const page = h('section', { class: 'adm-page' });
  page.append(
    h(
      'div',
      { class: 'adm-page-head' },
      h('button', { class: 'btn sm ghost', type: 'button', onclick: () => leaveEditor(true) }, 'رجوع'),
      h(
        'div',
        {},
        h('h1', { class: 'adm-page-title' }, 'بروفايل جديد'),
        h('p', { class: 'adm-page-sub' }, 'املا الاسم والصورة واللينكات. أول ما تحفظ، الصفحة بتتنشر بلينك لوحدها.')
      )
    )
  );

  page.append(
    h('div', { class: 'field picker' }, thumb, h('div', {}, fileInput, h('p', { class: 'help' }, 'صورة البروفايل، بتتصغّر لوحدها'))),
    field('الاسم', p.name, (v) => {
      p.name = v;
      if (!p.slugTouched) {
        p.slug = v.trim() ? slugify(v) : '';
        slugInput.value = p.slug;
        drawSlugHelp();
      }
    }, { help: 'الاسم زي ما عايز يظهر على الصفحة' }),
    h('div', { class: 'field' }, h('label', {}, 'اللينك (slug)'), slugInput, slugHelp),
    field('المسمى أو الوصف القصير', p.role, (v) => (p.role = v)),
    field('نبذة', (p.bio || []).join('\n\n'), (v) => (p.bio = v.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean)), {
      type: 'textarea',
      help: 'سيب سطر فاضي بين كل فقرة',
    }),
    h(
      'div',
      { class: 'field' },
      h('label', {}, 'اللينكات'),
      rows,
      h(
        'div',
        { class: 'row-actions' },
        h(
          'button',
          { class: 'btn sm ghost', type: 'button', onclick: () => { p.links = p.links || []; p.links.push({ brand: 'youtube', label: '', url: '' }); drawLinks(); } },
          '+ ضيف لينك'
        )
      )
    )
  );

  page.append(
    h(
      'div',
      { class: 'adm-savebar' },
      h('button', { class: 'btn adm-save', id: 'saveDraftBtn', type: 'button', onclick: () => saveDraft() }, 'حفظ ونشر'),
      h('button', { class: 'btn sm ghost', type: 'button', onclick: () => leaveEditor(true) }, 'إلغاء')
    )
  );

  app.replaceChildren(page);
}

async function saveDraft() {
  const p = draft;
  if (!p) return;
  p.links = (p.links || []).filter((l) => l && l.url && l.url.trim());
  p.bio = (p.bio || []).filter((x) => x && x.trim());
  if (!p.name.trim() && !p.links.length && !p.bio.length && !p.photo) return toast('لسه فاضي — اكتب الاسم أو ضيف لينك');
  if (!p.name.trim()) return toast('اكتب اسم البروفايل الأول');
  p.slug = slugify(p.slug || p.name);
  const c = state.content;
  c.profiles = c.profiles || [];
  if (!c.profiles.includes(p)) c.profiles.push(p);
  const btn = document.getElementById('saveDraftBtn');
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'بننشر…';
  }
  await save();
  if (state.content.profiles.includes(p)) {
    savedSlug = p.slug;
    draft = null;
    render();
    window.scrollTo(0, 0);
  } else if (btn) {
    btn.disabled = false;
    btn.textContent = 'حفظ ونشر';
  }
}

function renderProfileSaved() {
  const url = '/profiles/' + savedSlug + '/';
  app.replaceChildren(
    h(
      'section',
      { class: 'adm-page' },
      h(
        'div',
        { class: 'adm-done' },
        h('h1', { class: 'adm-page-title' }, 'تم النشر ✓'),
        h('p', { class: 'adm-page-sub' }, 'البروفايل بقى له صفحة لوحده على الموقع:'),
        h('p', { class: 'adm-done-url', dir: 'ltr' }, BASE + url),
        h(
          'div',
          { class: 'row-actions' },
          h('a', { class: 'btn', href: url, target: '_blank', rel: 'noopener' }, 'افتح الصفحة'),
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
