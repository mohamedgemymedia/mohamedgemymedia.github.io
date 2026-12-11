/* build.mjs — regenerate every page from content.json.
   Run: node _build/build.mjs
   The admin (browser) uses the same render.js, so both paths produce the same HTML. */

import { readFile, writeFile, mkdir, rm, readdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { allPages, BASE } from './render.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

/* Old URLs from the previous version of the site. They get a redirect stub so
   nothing that was already indexed turns into a 404. */
const LEGACY = {
  'about/index.html': '/',
  'articles/index.html': '/',
  'articles/ai-video-that-does-not-look-fake/index.html': '/services/ai-video/',
  'articles/seo-for-one-page/index.html': '/services/seo/',
  'articles/social-media-calendar/index.html': '/services/social/',
  'articles/video-editing-rhythm/index.html': '/services/montage/',
  'contact/index.html': '/',
  'pages/index.html': '/',
  'platforms/index.html': '/',
  'platforms/facebook/index.html': '/',
  'platforms/tiktok/index.html': '/',
  'platforms/youtube/index.html': '/',
  'platforms/whatsapp/index.html': '/',
  'privacy/index.html': '/',
  'terms/index.html': '/',
  'works/lbetcjc/index.html': '/works/',
};

const redirectStub = (to) => `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<title>انتقلت الصفحة</title>
<link rel="canonical" href="${BASE}${to}">
<meta name="robots" content="noindex, follow">
<meta http-equiv="refresh" content="0; url=${to}">
</head>
<body><p>الصفحة دي انتقلت. <a href="${to}">افتح الصفحة الجديدة</a>.</p></body>
</html>
`;

async function write(path, html) {
  const full = join(root, path);
  await mkdir(dirname(full), { recursive: true });
  await writeFile(full, html, 'utf8');
}

async function main() {
  const content = JSON.parse(await readFile(join(root, 'content.json'), 'utf8'));

  // wipe the generated trees so a removed item stops being served
  for (const dir of ['services', 'works']) await rm(join(root, dir), { recursive: true, force: true });

  const pages = allPages(content);
  for (const p of pages) await write(p.path, p.html);

  for (const [path, to] of Object.entries(LEGACY)) await write(path, redirectStub(to));

  // stale legacy dirs that no longer exist in LEGACY are left alone; list what was written
  const dirs = await readdir(root);
  console.log(`wrote ${pages.length} pages + ${Object.keys(LEGACY).length} redirects`);
  console.log('top level:', dirs.filter((d) => !d.startsWith('.')).sort().join(' '));
  console.log('services:', content.services.map((s) => s.slug).join(', '));
  console.log('works:', (content.works || []).map((w) => w.slug).join(', ') || '(none)');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
