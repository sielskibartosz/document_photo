// Uruchamiany po "react-scripts build".
// GitHub Pages nie zna ścieżek Reacta - dla każdej podstrony zapisujemy osobny plik HTML
// (np. build/how-it-works.html, serwowany pod /how-it-works) z jej tytułem, opisem, canonical
// i treścią widoczną dla Google bez JavaScriptu. React po starcie zastępuje tę treść aplikacją.
// build/404.html łapie pozostałe ścieżki (np. /feedback/view/...), żeby aplikacja i tak wystartowała.
// Wersje językowe (/en/, /uk/...) to strony z polem "lang"; strony z tym samym "group" dostają
// wzajemne linki hreflang, a polska wersja jest x-default.
const fs = require("fs");
const path = require("path");

const SITE = "https://photoidcreator.com";
const BUILD = path.join(__dirname, "..", "build");
const PAGES = require("../src/constants/seoPages.json");

const NAV = {
  pl: [
    ["/", "Zdjęcie do dowodu online"],
    ["/id-requirements", "Wymagania zdjęcia do dowodu"],
    ["/zdjecie-do-paszportu", "Zdjęcie do paszportu"],
    ["/szablon-zdjecia-do-dowodu", "Szablon zdjęcia do dowodu 10×15"],
    ["/zdjecie-do-legitymacji", "Zdjęcie do legitymacji"],
    ["/zdjecie-do-prawa-jazdy", "Zdjęcie do prawa jazdy"],
    ["/karta-pobytu", "Zdjęcie do karty pobytu"],
    ["/how-it-works", "Jak to działa"],
    ["/foto-tips", "Jak zrobić zdjęcie telefonem"],
    ["/privacy-policy", "Polityka prywatności"],
    ["/en/", "English"],
    ["/uk/", "Українська"],
  ],
  en: [
    ["/en/", "Passport and ID photo online"],
    ["/en/residence-card", "Residence card photo"],
    ["/", "Polski"],
    ["/uk/", "Українська"],
  ],
  uk: [
    ["/uk/", "Фото на документи онлайн"],
    ["/uk/karta-pobytu", "Фото на карту побиту"],
    ["/", "Polski"],
    ["/en/", "English"],
  ],
};

const OG_LOCALE = { pl: "pl_PL", en: "en_US", uk: "uk_UA" };

const escapeHtml = (text) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function replaceOnce(html, pattern, replacement, label) {
  if (!pattern.test(html)) throw new Error(`prerender: nie znaleziono ${label} w build/index.html`);
  return html.replace(pattern, replacement);
}

function setMeta(html, attr, key, value) {
  const pattern = new RegExp(`<meta ${attr}="${key}" content="[^"]*"\\s*/?>`);
  return replaceOnce(html, pattern, `<meta ${attr}="${key}" content="${escapeHtml(value)}"/>`, `meta ${key}`);
}

// Podstrony "Jak to działa", "Wymagania" i "Wskazówki" mają treść w tłumaczeniach (locales/pl) -
// wstawiamy do HTML tę samą treść, którą pokazuje aplikacja, żeby Google widział całą stronę.
const PL = require("../src/locales/pl/translation.json");

function translationContent(key) {
  const t = key && PL[key];
  if (!t) return [];
  const parts = [];
  for (const text of [t.subtitle, t.header]) if (text) parts.push(`<p>${escapeHtml(text)}</p>`);
  const items = (t.steps || t.list || []).map((item) =>
    typeof item === "string" ? escapeHtml(item) : `<strong>${escapeHtml(item.primary)}</strong>: ${escapeHtml(item.secondary)}`
  );
  if (t.final_step) items.push(escapeHtml(t.final_step));
  if (items.length) parts.push(`<ol>${items.map((li) => `<li>${li}</li>`).join("")}</ol>`);
  if (t.footer) parts.push(`<p>${escapeHtml(t.footer)}</p>`);
  return parts;
}

// Wygląd strony, zanim załaduje się JavaScript - bez tego przez chwilę widać goły tekst na białym tle.
// Kolory i rozmiary odpowiadają ciemnemu motywowi aplikacji (styles/theme.js). Strona główna wygląda
// w aplikacji zupełnie inaczej niż ten tekst, więc najpierw pokazuje kółko ładowania, a tekst dopiero po 3 s.
const PRELOAD_CSS = [
  "html,body{background:#121212}",
  "#pre{box-sizing:border-box;width:80vw;margin:55px auto 20px;padding:32px;border-radius:12px;color:#fff;background:linear-gradient(135deg,#1f2937 0%,#374151 100%);font:400 1rem/1.5 Roboto,Helvetica,Arial,sans-serif}",
  "#pre>*{max-width:760px;margin-left:auto;margin-right:auto}",
  "#pre h1{margin-top:0;font-size:2.125rem;line-height:1.235;font-weight:600;text-align:center}",
  "#pre h1~p{color:rgba(255,255,255,.7)}",
  "#pre h2{margin-top:32px;font-size:1.25rem;font-weight:600}",
  "#pre h3{font-size:1rem;font-weight:500}",
  "#pre li{margin-bottom:4px;color:rgba(255,255,255,.7)}",
  "#pre a{color:#90caf9}",
  "#pre nav{margin-top:32px;font-size:12px}",
  "#pre nav ul{display:flex;flex-wrap:wrap;justify-content:center;gap:8px 16px;margin:0;padding:0;list-style:none}",
  "#pre.wait{min-height:80vh;position:relative}",
  "#pre.wait>*{animation:pre-show .3s 3s both}",
  "#pre.wait:before{content:'';position:absolute;top:35vh;left:50%;width:40px;height:40px;margin-left:-20px;box-sizing:border-box;border:4px solid rgba(144,202,249,.25);border-top-color:#90caf9;border-radius:50%;animation:pre-spin 1s linear infinite,pre-hide .1s 3s forwards}",
  "@keyframes pre-show{from{opacity:0}to{opacity:1}}",
  "@keyframes pre-hide{to{opacity:0}}",
  "@keyframes pre-spin{to{transform:rotate(360deg)}}",
  "@media(max-width:600px){#pre{width:95vw;padding:16px}#pre h1{font-size:1.5rem}}",
].join("");

function renderContent(page, lang) {
  if (!page.h1) return "";
  const parts = [`<h1>${escapeHtml(page.h1)}</h1>`];
  for (const p of page.paragraphs || []) parts.push(`<p>${escapeHtml(p)}</p>`);
  if (page.list) parts.push(`<ul>${page.list.map((li) => `<li>${escapeHtml(li)}</li>`).join("")}</ul>`);
  parts.push(...translationContent(page.i18n));
  for (const section of page.sections || []) {
    parts.push(`<h2>${escapeHtml(section.h2)}</h2>`);
    for (const p of section.paragraphs || []) parts.push(`<p>${escapeHtml(p)}</p>`);
    if (section.list) parts.push(`<ul>${section.list.map((li) => `<li>${escapeHtml(li)}</li>`).join("")}</ul>`);
    if (section.links) {
      const items = section.links.map(([href, label, note]) => `<li><a href="${href}">${escapeHtml(label)}</a> – ${escapeHtml(note)}</li>`);
      parts.push(`<ul>${items.join("")}</ul>`);
    }
    if (section.link) parts.push(`<p><a href="${section.link[0]}">${escapeHtml(section.link[1])}</a></p>`);
  }
  if (page.faq) {
    parts.push(`<h2>Najczęstsze pytania</h2>`);
    for (const { q, a } of page.faq) parts.push(`<h3>${escapeHtml(q)}</h3><p>${escapeHtml(a)}</p>`);
  }
  parts.push(`<nav><ul>${NAV[lang].map(([href, label]) => `<li><a href="${href}">${escapeHtml(label)}</a></li>`).join("")}</ul></nav>`);
  return `<main id="pre"${page.group === "home" ? ' class="wait"' : ""}>${parts.join("")}</main>`;
}

// linki hreflang do wszystkich wersji językowych tej samej strony
function alternateLinks(page) {
  if (!page.group) return "";
  const versions = Object.entries(PAGES).filter(([, p]) => p.group === page.group);
  const links = versions.map(
    ([route, p]) => `<link rel="alternate" hreflang="${p.lang || "pl"}" href="${SITE + route}"/>`
  );
  const polish = versions.find(([, p]) => !p.lang);
  if (polish) links.push(`<link rel="alternate" hreflang="x-default" href="${SITE + polish[0]}"/>`);
  return links.join("");
}

// dane strukturalne FAQPage - Google może pokazać pytania bezpośrednio w wynikach wyszukiwania
function faqJsonLd(page) {
  if (!page.faq) return "";
  const data = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: page.faq.map(({ q, a }) => ({
      "@type": "Question",
      name: q,
      acceptedAnswer: { "@type": "Answer", text: a },
    })),
  };
  return `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`;
}

function renderPage(template, route, page) {
  const url = SITE + route;
  const lang = page.lang || "pl";
  let html = template;
  html = replaceOnce(html, /<html lang="[^"]*"/, `<html lang="${lang}"`, "<html lang>");
  html = setMeta(html, "property", "og:locale", OG_LOCALE[lang]);
  html = replaceOnce(html, /<title>[^<]*<\/title>/, `<title>${escapeHtml(page.title)}</title>`, "title");
  html = setMeta(html, "name", "description", page.description);
  html = setMeta(html, "property", "og:url", url);
  html = setMeta(html, "property", "og:title", page.title);
  html = setMeta(html, "property", "og:description", page.description);
  html = setMeta(html, "name", "twitter:url", url);
  html = setMeta(html, "name", "twitter:title", page.title);
  html = setMeta(html, "name", "twitter:description", page.description);

  const headExtra = page.noindex
    ? `<meta name="robots" content="noindex"/>`
    : `<link rel="canonical" href="${url}"/>${alternateLinks(page)}${faqJsonLd(page)}`;
  html = replaceOnce(html, /<\/head>/, `<style>${PRELOAD_CSS}</style>${headExtra}</head>`, "</head>");
  html = replaceOnce(html, /<div id="root"><\/div>/, `<div id="root">${renderContent(page, lang)}</div>`, "#root");
  return html;
}

const template = fs.readFileSync(path.join(BUILD, "index.html"), "utf8");

for (const [route, page] of Object.entries(PAGES)) {
  // "/en/" -> en/index.html (GitHub Pages serwuje katalog), "/en/residence-card" -> en/residence-card.html
  const file = route.endsWith("/") ? `${route.slice(1)}index.html` : `${route.slice(1)}.html`;
  fs.mkdirSync(path.dirname(path.join(BUILD, file)), { recursive: true });
  fs.writeFileSync(path.join(BUILD, file), renderPage(template, route, page));
  console.log(`prerender: ${route} -> build/${file}`);
}

// zapasowa strona dla ścieżek bez własnego pliku - startuje aplikację, ale nie jest indeksowana
fs.writeFileSync(
  path.join(BUILD, "404.html"),
  renderPage(template, "/", { ...PAGES["/"], h1: null, noindex: true })
);
console.log("prerender: build/404.html");
