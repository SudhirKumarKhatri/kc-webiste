/**
 * Kirtan Connect blog builder.
 * Reads  content/blog/*.md  ->  writes  blog/index.html, blog/<slug>/index.html, sitemap.xml
 * Runs automatically on every Netlify deploy (see netlify.toml).
 */
const fs = require('fs');
const path = require('path');
const matter = require('gray-matter');
const { marked } = require('marked');

const SITE = 'https://kirtanconnect.in';
const SRC = path.join(__dirname, 'content', 'blog');
const OUT = path.join(__dirname, 'blog');
const DEFAULT_IMAGE = '/images/background.png';
const GA_ID = 'G-G1KQFKLF5V';

const esc = (s = '') =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const toDate = (d) => {
  const x = d instanceof Date ? d : new Date(d);
  return isNaN(x) ? new Date(0) : x;
};
const iso = (d) => toDate(d).toISOString().slice(0, 10);
const pretty = (d, lang) =>
  toDate(d).toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
  });
const abs = (p) => (/^https?:\/\//.test(p) ? p : SITE + (p.startsWith('/') ? p : '/' + p));
const slugify = (s) =>
  String(s).toLowerCase().trim().replace(/[^a-z0-9\u0900-\u097f]+/g, '-').replace(/^-+|-+$/g, '');
const readTime = (text) => Math.max(1, Math.round(text.split(/\s+/).filter(Boolean).length / 200));

/* ---------- shared page pieces (nav / footer mirror index.html) ---------- */
const head = ({ title, description, canonical, image, type = 'website', lang = 'en', extra = '' }) => `<!DOCTYPE html>
<html lang="${lang}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="robots" content="index, follow, max-image-preview:large">
<meta name="theme-color" content="#8B1A1A">
<link rel="canonical" href="${canonical}">
<meta property="og:type" content="${type}">
<meta property="og:site_name" content="Kirtan Connect">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${abs(image)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${abs(image)}">
<link rel="icon" type="image/png" href="/favicon.png">
<link rel="apple-touch-icon" href="/images/app-icon.png">
<link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;600;700&family=Inter:wght@300;400;500;600;700&family=Noto+Sans+Devanagari:wght@400;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/css/blog.css">
<script src="/site-nav.js" defer></script>
<script async src="https://www.googletagmanager.com/gtag/js?id=${GA_ID}"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${GA_ID}');</script>
${extra}
</head>
<body>
`;

const nav = `<nav data-site-nav>
  <a class="nav-logo" href="/" style="text-decoration:none">
    <img class="nav-logo-icon" src="/images/app-icon.png" alt="Kirtan Connect logo" width="42" height="42">
    <span class="nav-logo-text">Kirtan Connect</span>
  </a>
  <ul class="nav-links" id="primary-navigation" data-menu>
    <li><a href="/">Home</a></li>
    <li><a href="/#about">About Us</a></li>
    <li><a href="/#cities">Available Cities</a></li>
    <li><a href="/#mandlies">For Mandlies</a></li>
    <li><a href="/#gallery">Gallery</a></li>
    <li><a href="/#app-preview">App Preview</a></li>
    <li><a href="/#how">How It Works</a></li>
    <li><a href="/blog/" class="active">Blog</a></li>
    <li><a href="/press-release.html">Press</a></li>
    <li><a href="/#contact">Contact Us</a></li>
    <li><a href="https://kirtan-admin-dashboard.vercel.app/mandli-registration">Register your Mandli</a></li>
    <li><a href="https://kirtan-admin-dashboard.vercel.app/mandli/login">Mandli login</a></li>
    <li class="mobile-nav-cta"><a href="/#app-download">Book Mandli</a></li>
  </ul>
  <button class="btn-book-nav" onclick="location.href='/#app-download'">Book Mandli</button>
  <button class="menu-toggle" type="button" aria-label="Open navigation menu" aria-controls="primary-navigation" aria-expanded="false" data-menu-toggle>
    <span></span><span></span><span></span>
  </button>
</nav>
`;

const footer = `<footer>
  <div class="footer-grid">
    <div class="footer-brand">
      <div class="nav-logo" style="margin-bottom:0">
        <img class="nav-logo-icon" src="/images/app-icon.png" alt="Kirtan Connect logo" width="42" height="42">
        <span class="nav-logo-text">Kirtan Connect</span>
      </div>
      <p>Connecting devotees and kirtan mandlies to spread the holy name and devotion through music.</p>
      <a class="footer-email" href="mailto:connectbykirtan@gmail.com"><span aria-hidden="true">✉</span> connectbykirtan@gmail.com</a>
      <a class="footer-email" href="https://wa.me/917728871277" target="_blank" rel="noopener noreferrer"><span aria-hidden="true">◉</span> WhatsApp: +91 7728871277</a>
      <div class="social-links">
        <a class="social-link" href="https://www.facebook.com/profile.php?id=61592043054084" target="_blank" rel="noopener noreferrer" aria-label="Kirtan Connect on Facebook">f</a>
        <a class="social-link" href="https://www.instagram.com/kirtanconnect/" target="_blank" rel="noopener noreferrer" aria-label="Kirtan Connect on Instagram">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"></rect><circle cx="12" cy="12" r="4"></circle><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"></circle></svg>
        </a>
      </div>
    </div>
    <div class="footer-col">
      <h4>Quick Links</h4>
      <ul>
        <li><a href="/">Home</a></li>
        <li><a href="/#about">About Us</a></li>
        <li><a href="/#mandlies">For Mandlies</a></li>
        <li><a href="/#gallery">Gallery</a></li>
        <li><a href="/#how">How It Works</a></li>
        <li><a href="/blog/">Blog</a></li>
        <li><a href="/#contact">Contact Us</a></li>
        <li><a href="/press-release.html">Press</a></li>
        <li><a href="https://kirtan-admin-dashboard.vercel.app/mandli-registration">Register your Mandli</a></li>
        <li><a href="https://kirtan-admin-dashboard.vercel.app/mandli/login">Mandli login</a></li>
      </ul>
    </div>
    <div class="footer-qr">
      <h4>Download Our App</h4>
      <p>Available now on Android<br>Scan to open Google Play</p>
      <img class="footer-qr-image" src="/images/google-play-qr.png" alt="Scan to download Kirtan Connect from Google Play" width="100" height="100" loading="lazy">
      <a href="https://play.google.com/store/apps/details?id=com.kirtanconnect.app" class="btn-google-play" style="font-size:11px;padding:8px 12px;" target="_blank" rel="noopener noreferrer">GET IT ON Google Play</a>
    </div>
  </div>
  <div class="footer-bottom">
    <p>© ${new Date().getFullYear()} Kirtan Connect. All rights reserved.</p>
    <div class="footer-bottom-links">
      <a href="/privacy-policy.html">Privacy Policy</a>
      <a href="/terms.html">Terms &amp; Conditions</a>
    </div>
  </div>
</footer>
</body>
</html>
`;

/* ---------- load posts ---------- */
function loadPosts() {
  if (!fs.existsSync(SRC)) return [];
  const posts = [];
  for (const file of fs.readdirSync(SRC).filter((f) => f.endsWith('.md'))) {
    const raw = fs.readFileSync(path.join(SRC, file), 'utf8');
    const { data, content } = matter(raw);
    if (data.draft === true) continue;
    const base = file.replace(/\.md$/, '');
    const slug = slugify(data.slug || base) || slugify(base);
    posts.push({
      slug,
      title: data.title || base,
      description: data.description || content.replace(/[#*_>`\[\]()!-]/g, '').trim().slice(0, 155),
      date: data.date || fs.statSync(path.join(SRC, file)).mtime,
      image: data.image || DEFAULT_IMAGE,
      author: data.author || 'Kirtan Connect',
      lang: data.lang === 'hi' ? 'hi' : 'en',
      html: marked.parse(content),
      minutes: readTime(content),
    });
  }
  posts.sort((a, b) => toDate(b.date) - toDate(a.date));
  return posts;
}

const card = (p) => `    <a class="blog-card" href="/blog/${p.slug}/">
      <img src="${esc(p.image)}" alt="${esc(p.title)}" loading="lazy" width="640" height="360">
      <div class="blog-card-body">
        <span class="blog-meta">${pretty(p.date, p.lang)} · ${p.minutes} min read</span>
        <h2>${esc(p.title)}</h2>
        <p>${esc(p.description)}</p>
        <span class="read-more">Read more →</span>
      </div>
    </a>`;

/* ---------- pages ---------- */
function indexPage(posts) {
  const desc = 'Guides and stories on kirtan, bhajan, satsang and booking trusted Kirtan Mandlis in Rajasthan, from the Kirtan Connect team.';
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'Blog',
    name: 'Kirtan Connect Blog',
    url: SITE + '/blog/',
    publisher: { '@type': 'Organization', name: 'Kirtan Connect', url: SITE + '/' },
  };
  return (
    head({
      title: 'Blog | Kirtan Connect',
      description: desc,
      canonical: SITE + '/blog/',
      image: posts[0] ? posts[0].image : DEFAULT_IMAGE,
      extra: `<script type="application/ld+json">${JSON.stringify(ld)}</script>`,
    }) +
    nav +
    `<header class="blog-hero">
  <h1>Kirtan Connect Blog</h1>
  <p>Stories, guides and updates on kirtan, bhajan and devotional events.</p>
</header>
<main class="blog-wrap">
${
  posts.length
    ? `  <div class="blog-grid">\n${posts.map(card).join('\n')}\n  </div>`
    : '  <p class="blog-empty">New articles are coming soon.</p>'
}
</main>
` +
    footer
  );
}

function postPage(p, posts) {
  const url = `${SITE}/blog/${p.slug}/`;
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: p.title,
    description: p.description,
    image: abs(p.image),
    datePublished: iso(p.date),
    dateModified: iso(p.date),
    inLanguage: p.lang,
    mainEntityOfPage: url,
    author: { '@type': 'Organization', name: p.author },
    publisher: {
      '@type': 'Organization',
      name: 'Kirtan Connect',
      logo: { '@type': 'ImageObject', url: SITE + '/images/app-icon.png' },
    },
  };
  const more = posts.filter((x) => x.slug !== p.slug).slice(0, 3);
  return (
    head({
      title: `${p.title} | Kirtan Connect`,
      description: p.description,
      canonical: url,
      image: p.image,
      type: 'article',
      lang: p.lang,
      extra: `<script type="application/ld+json">${JSON.stringify(ld)}</script>`,
    }) +
    nav +
    `<main>
<article class="post-wrap">
  <div class="crumbs"><a href="/blog/">← All articles</a></div>
  <header class="post-header">
    <h1>${esc(p.title)}</h1>
    <div class="post-meta">${esc(p.author)} · ${pretty(p.date, p.lang)} · ${p.minutes} min read</div>
    <img class="post-cover" src="${esc(p.image)}" alt="${esc(p.title)}" width="640" height="360">
  </header>
  <div class="post-content">
${p.html}
  </div>
  <div class="post-cta">
    <h3>Looking for a Kirtan Mandli?</h3>
    <p>Find and book trusted Mandlis for your bhajan, satsang or jagran with the Kirtan Connect app.</p>
    <a href="/#app-download">Book a Mandli</a>
  </div>
</article>
${
  more.length
    ? `<section class="more-posts"><div class="blog-wrap">
  <h2>More articles</h2>
  <div class="blog-grid">\n${more.map(card).join('\n')}\n  </div>
</div></section>`
    : ''
}
</main>
` +
    footer
  );
}

/**
 * Adds the blog URLs to your existing sitemap.xml (keeps all your other entries).
 * Safe to run on every deploy: old /blog/ entries are removed first, then re-added.
 */
function updateSitemap(posts) {
  const file = path.join(__dirname, 'sitemap.xml');
  let xml = fs.existsSync(file)
    ? fs.readFileSync(file, 'utf8')
    : '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n</urlset>\n';
  const eol = xml.includes('\r\n') ? '\r\n' : '\n';
  // drop any previous blog entries
  xml = xml.replace(/[ \t]*<url>(?:(?!<\/url>)[\s\S])*?<loc>[^<]*\/blog\/[^<]*<\/loc>[\s\S]*?<\/url>\s*/g, '');
  const entry = (loc, lastmod, freq, prio) =>
    ['  <url>', `    <loc>${loc}</loc>`, `    <lastmod>${lastmod}</lastmod>`,
     `    <changefreq>${freq}</changefreq>`, `    <priority>${prio}</priority>`, '  </url>'].join(eol) + eol;
  const block =
    entry(SITE + '/blog/', posts[0] ? iso(posts[0].date) : iso(new Date()), 'weekly', '0.7') +
    posts.map((p) => entry(`${SITE}/blog/${p.slug}/`, iso(p.date), 'monthly', '0.6')).join('');
  xml = xml.replace(/\s*<\/urlset>\s*$/, eol + block + '</urlset>' + eol);
  fs.writeFileSync(file, xml);
}

/* ---------- run ---------- */
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

const posts = loadPosts();
fs.writeFileSync(path.join(OUT, 'index.html'), indexPage(posts));
for (const p of posts) {
  fs.mkdirSync(path.join(OUT, p.slug), { recursive: true });
  fs.writeFileSync(path.join(OUT, p.slug, 'index.html'), postPage(p, posts));
}
updateSitemap(posts);
console.log(`Blog built: ${posts.length} post(s).`);
