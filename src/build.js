// Builds the five language pages from src/template.html: / (English), /ko/, /zh/, /ja/ and /vi/.
// Each page is saved with its text already filled in, so Google and AI crawlers can read it
// without running JavaScript. Also writes sitemap.xml, the text menus (ai*.html) and the small
// pages that forward the old addresses (ko.html ...). Run from the project folder:  node src/build.js
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const BASE = 'https://suzynails.salon/';
const LOC = { en: 'en_US', ko: 'ko_KR', zh: 'zh_CN', ja: 'ja_JP', vi: 'vi_VN' };
const LANGS = Object.keys(LOC);
const url = l => BASE + (l === 'en' ? '' : l + '/');
const hreflang = l => (l === 'zh' ? 'zh-Hans' : l);
const ALTS = LANGS.map(l => [hreflang(l), url(l)]).concat([['x-default', BASE]]);
const esc = v => v.replace(/&/g, '&amp;').replace(/"/g, '&quot;');

// TODO: business name, street address and phone for the schema, once they are confirmed.
// While a value is null it is left out of the schema (never published as a guess).
const NAP = {
  name: null, // TODO e.g. 'Business name'
  address: null, // TODO e.g. { '@type': 'PostalAddress', streetAddress: '...', addressLocality: 'Đà Nẵng', addressCountry: 'VN' }
  telephone: null, // TODO e.g. '+84...'
};

// text: the page's own strings (T[lang] in template.html), so the schema matches what visitors read
function schema(lang, text) {
  const priced = [['p_design', '550000'], ['p_basic', '350000'], ['p_gelext', '350000'], ['p_cuticle', '200000'], ['p_f7', '350000'], ['p_f8', '500000'], ['p_vip', '400000']]
    .map(([k, price]) => ({ '@type': 'Offer', name: text[k], price, priceCurrency: 'VND' }));
  const other = ['fm', 's4', 'c_shave', 'c_sham', 'c_face', 'c_body']
    .map(k => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name: text[k] } }));
  const known = Object.fromEntries(Object.entries(NAP).filter(([, v]) => v));
  const data = {
    '@context': 'https://schema.org', '@type': 'NailSalon', '@id': BASE + '#business', ...known,
    description: text.ld_desc, url: url(lang), logo: BASE + 'brand/logo.png',
    image: ['storefront', 'salon', 'nails1'].map(n => `${BASE}images/${n}.jpg`),
    priceRange: '200,000–550,000 VND', currenciesAccepted: 'VND',
    areaServed: { '@type': 'City', name: 'Da Nang' },
    openingHoursSpecification: { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], opens: '09:00', closes: '22:00' },
    hasMap: 'https://maps.app.goo.gl/kn7EjaDZ1heai2TW9',
    sameAs: ['https://www.instagram.com/danang.suzynails/', 'http://pf.kakao.com/_ueJzn', 'https://maps.app.goo.gl/kn7EjaDZ1heai2TW9'],
    knowsLanguage: LANGS, foundingDate: '2019',
    hasOfferCatalog: { '@type': 'OfferCatalog', name: text.svc_title, itemListElement: [...priced, ...other] },
  };
  const todo = Object.keys(NAP).filter(k => !NAP[k]);
  return (todo.length ? `<!-- TODO schema: ${todo.join(', ')} not confirmed yet. Set in NAP in src/build.js, then rebuild. -->\n` : '')
    + `<script type="application/ld+json">\n${JSON.stringify(data, null, 1).replace(/</g, '\\u003c')}\n</script>`;
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  for (const lang of LANGS) {
    await page.goto('file://' + path.join(__dirname, 'template.html') + '?lang=' + lang);
    // Remove things the script adds at runtime, so they are not doubled when the page loads.
    await page.locator('#textMenu').evaluate((link, lang) => {
      const labels = { en: 'Services and prices', ko: '서비스 및 가격', ja: 'サービスと料金', zh: '服务与价格', vi: 'Dịch vụ và giá' };
      link.setAttribute('href', lang === 'en' ? '/ai.html' : `/ai-${lang}.html`);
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
    const text = await page.evaluate(lang => T[lang], lang);
    const title = esc(text.meta_title), desc = esc(text.meta_desc);
    const seo = [`<link rel="canonical" href="${url(lang)}">`,
      ...ALTS.map(([h, u]) => `<link rel="alternate" hreflang="${h}" href="${u}">`),
      `<meta property="og:url" content="${url(lang)}">`, `<meta property="og:title" content="${title}">`,
      `<meta property="og:description" content="${desc}">`, `<meta property="og:locale" content="${LOC[lang]}">`,
      ...LANGS.filter(l => l !== lang).map(l => `<meta property="og:locale:alternate" content="${LOC[l]}">`),
      `<meta property="og:site_name" content="Suzy Nails &amp; Total Care">`,
      `<meta name="twitter:card" content="summary_large_image">`, `<meta name="twitter:title" content="${title}">`,
      `<meta name="twitter:description" content="${desc}">`, `<meta name="twitter:image" content="${BASE}images/storefront.jpg">`].join('\n');
    const out = html.replace('<!--ALT_LINKS-->', () => seo).replace('<!--SCHEMA-->', () => schema(lang, text))
      // Site files are linked from the root, so the same path works on / and on /ko/
      .replace(/(["'`(]|&quot;)(?=(?:images|icons|video|brand)\/|favicon\.svg)/g, '$1/');
    const dir = lang === 'en' ? root : path.join(root, lang);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), out);
    if (lang !== 'en') fs.writeFileSync(path.join(root, lang + '.html'), `<!doctype html>
<html lang="${lang}"><head><meta charset="utf-8"><title>${title}</title>
<link rel="canonical" href="${url(lang)}">
<script>location.replace("/${lang}/"+location.search+location.hash)</script>
<meta http-equiv="refresh" content="0;url=/${lang}/"></head>
<body><a href="/${lang}/">${url(lang)}</a></body></html>
`);
    console.log('built', url(lang));
  }
  await browser.close();

  const today = new Date().toISOString().slice(0, 10);
  const links = ALTS.map(([h, u]) => `  <xhtml:link rel="alternate" hreflang="${h}" href="${u}"/>`).join('\n');
  fs.writeFileSync(path.join(root, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${LANGS.map(l => `<url><loc>${url(l)}</loc><lastmod>${today}</lastmod>\n${links}\n</url>`).join('\n')}
${LANGS.map(l => `<url><loc>${BASE}ai${l === 'en' ? '' : '-' + l}.html</loc></url>`).join('\n')}
</urlset>
`);
  require('child_process').execFileSync('python3', [path.join(__dirname, 'build-menus.py')]);
})();
