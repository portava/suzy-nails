// Builds index.html (English), ko.html, zh.html, ja.html and vi.html from src/template.html.
// Each page is saved with its text already filled in, so Google and AI crawlers can read it
// without running JavaScript. Run from the suzy-website folder:  node src/build.js
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const BASE = 'https://suzynails.salon/';
const LOC = { en: 'en_US', ko: 'ko_KR', zh: 'zh_CN', ja: 'ja_JP', vi: 'vi_VN' };
const pages = { en: 'index.html', ko: 'ko.html', zh: 'zh.html', ja: 'ja.html', vi: 'vi.html' };
const alt = Object.entries(pages)
  .map(([l, f]) => `<link rel="alternate" hreflang="${l === 'zh' ? 'zh-Hans' : l}" href="${BASE}${f === 'index.html' ? '' : f}">`)
  .concat(`<link rel="alternate" hreflang="x-default" href="${BASE}">`).join('\n');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  for (const [lang, file] of Object.entries(pages)) {
    await page.goto('file://' + path.join(__dirname, 'template.html') + '?lang=' + lang);
    // Remove things the script adds at runtime, so they are not doubled when the page loads.
    await page.locator('#textMenu').evaluate((link, lang) => {
      const labels = { en: 'Services and prices', ko: '서비스 및 가격', ja: 'サービスと料金', zh: '服务与价格', vi: 'Dịch vụ và giá' };
      link.setAttribute('href', lang === 'en' ? 'ai.html' : `ai-${lang}.html`);
      link.textContent = labels[lang];
    }, lang);
    const html = await page.evaluate(() => {
      document.querySelectorAll('#social > *, #heroDots > *, #heroSlides .bg, #gmap iframe').forEach(e => e.remove());
      document.querySelectorAll('[data-v] video').forEach(e => e.remove()); // clips are added when a visitor reaches them
      document.querySelectorAll('.now').forEach(e => { e.textContent = ''; }); // depends on the time of day
      document.querySelectorAll('.walk [style]').forEach(e => ['z-index', 'visibility', 'opacity', 'transform', 'pointer-events'].forEach(k => e.style.removeProperty(k)));
      document.querySelectorAll('#heroSlides img.on').forEach(e => e.classList.remove('on'));
      return '<!doctype html>\n' + document.documentElement.outerHTML;
    });
    const meta = await page.evaluate(() => ({ t: document.title, d: document.querySelector('meta[name=description]').content }));
    const url = BASE + (file === 'index.html' ? '' : file);
    const esc = v => v.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
    const seo = [`<link rel="canonical" href="${url}">`, alt,
      `<meta property="og:url" content="${url}">`, `<meta property="og:title" content="${esc(meta.t)}">`,
      `<meta property="og:description" content="${esc(meta.d)}">`, `<meta property="og:locale" content="${LOC[lang]}">`,
      `<meta property="og:site_name" content="Suzy Nails &amp; Total Care">`,
      `<meta name="twitter:card" content="summary_large_image">`, `<meta name="twitter:title" content="${esc(meta.t)}">`,
      `<meta name="twitter:description" content="${esc(meta.d)}">`, `<meta name="twitter:image" content="${BASE}images/storefront.jpg">`].join('\n');
    fs.writeFileSync(path.join(root, file), html.replace('<!--ALT_LINKS-->', seo));
    console.log('built', file);
  }
  await browser.close();
  require('child_process').execFileSync('python3', [path.join(__dirname, 'build-menus.py')]);
})();
