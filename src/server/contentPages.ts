import { SEMANTIC_RECORDS, GENERAL_FAQS } from './semanticDatabase';
import {
  PRODUCT_DISAMBIGUATION,
  PRODUCT_FEATURE_LIST,
  PRODUCT_FOUR_DESKS_PHRASE,
  PRODUCT_HOME_H1,
  PRODUCT_NOT_LIST,
  PRODUCT_WHAT_IT_IS,
} from '../content/productIdentity';
import { GUIDE_RECORDS } from './contentData';
import { getSchool, getUnit } from '../education/curriculumData';
import { getLessonBody } from '../education/lessonContent';
import {
  REGIONAL_MARKETS,
  getRegionalMarket,
  getRegionalFxEnrichment,
  type RegionalCtaCopy,
} from './regionalSeo';
import {
  PROFILE_SEO,
  ECONOMY_TOPICS,
  lookupIndicator,
  lookupStock,
  lookupCrypto,
  lookupForex,
  lookupCommodity,
  lookupEconomy,
  relatedStocksBySector,
  relatedCryptoByCategory,
  featuredStocks,
  featuredCrypto,
  featuredForex,
  featuredCommodities,
  allIndicators,
  catalogCounts,
  lookupCompany,
  lookupLiteracyTrack,
  lookupLiteracyLesson,
  lookupLiteracyWiki,
} from './crawlCatalog';
import { featuredCompanies, relatedCompanies, COMPANY_DIRECTORY_DISCLAIMER, companyIndexPage, companyIndexPageCount } from '../lib/companyCatalog';
import {
  getGlossaryCatalog,
  glossaryCatalogCounts,
  glossaryLetters,
  glossaryLetterEntries,
  lookupGlossary,
  relatedGlossary,
  GLOSSARY_DISCLAIMER,
} from '../lib/glossaryCatalog';
import { knowledgeItemForHub, knowledgeItemForPath, standaloneKnowledgeRoutes } from '../lib/knowledgeBaseRoutes';
import { buildIndicators } from '../components/indicatorsData';
import { ENCYCLOPEDIA_KNOWLEDGE_BASE } from '../components/encyclopedia/KnowledgeBaseData';
import { CURRICULUM } from '../education/curriculumData';
import { LITERACY_TRACKS } from '../literacy/data/literacyCurriculum';
import { SEED_WIKI } from '../literacy/data/conceptSeed';
import { DESK_INDEX_SEO, DESK_SEO } from '../content/traderDesksCopy';
import { TRADER_DESK_IDS, TRADER_DESKS, isTraderDeskId } from '../lib/traderDesks';
import { PUBLIC_LEADERS, FOUNDER_LEADER } from '../content/leadershipPublic';
import {
  EXISTING_PUBLICATIONS,
  PROFESSIONAL_OPINIONS,
  PROFESSIONAL_OPINIONS_PATH,
  PROFESSIONAL_OPINIONS_TITLE,
} from '../content/professionalOpinionsPublic';
import {
  COMPANY_META_DESCRIPTION,
  ORG_FOUNDING_DATE,
  ORG_JURISDICTION_LABEL,
  ORG_LEGAL_NAME,
  ORG_PRODUCT_HISTORY_YEARS,
} from '../content/organizationPublic';
import { MEMBERSHIP_PLANS } from '../content/membershipPricing';
import {
  CEO_COMMITMENT_DETAILS,
  CEO_COMMITMENT_INTRO,
  CEO_COMMITMENT_SECTIONS,
  CEO_COMMITMENT_SIGNATURE,
} from '../content/ceoCommitmentStatement';
import {
  LANGUAGE_MOCK_PAGE_CSS,
  isUnknownLanguageMockPath,
  languageMockHtmlLang,
  renderLanguageMockLocale,
  renderLanguageWorldMockIndex,
  renderUnknownLanguageBody,
} from './languageWorldMock';
import { LANGUAGE_MOCK_INDEX_PATH } from '../i18n/top25WorldLanguages';

// ==========================================
// STATIC CONTENT PAGE RENDERER (SERVER-SIDE)
// Produces fully crawlable HTML documents for the public content routes
// (/learn, /guides, /glossary, /faq). These routes are not part of the
// logged-in SPA, so serving real server-rendered articles means both
// visitors and crawlers see actual content instead of the login screen.
// ==========================================

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Inline markdown: **bold** and same-site links `[text](/path)` (no external or scheme URLs). */
function inlineMd(text: string): string {
  return escapeHtml(text)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\((\/[A-Za-z0-9_\-/]*)\)/g, '<a href="$2">$1</a>');
}

/**
 * Minimal markdown-to-HTML converter covering the constructs used by
 * SEMANTIC_RECORDS and GUIDE_RECORDS: ###/#### headings, unordered and
 * ordered lists, $$ math blocks, and paragraphs.
 */
export function markdownToHtml(md: string): string {
  const lines = md.split('\n');
  const out: string[] = [];
  let listMode: 'ul' | 'ol' | null = null;
  let inMath = false;
  const mathBuffer: string[] = [];

  const closeList = () => {
    if (listMode) {
      out.push(listMode === 'ul' ? '</ul>' : '</ol>');
      listMode = null;
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();

    if (line.startsWith('$$')) {
      closeList();
      if (!inMath) {
        inMath = true;
        const rest = line.slice(2).replace(/\$\$$/, '');
        if (rest) mathBuffer.push(rest);
        if (line.length > 2 && line.endsWith('$$')) {
          out.push(`<pre class="math">${escapeHtml(mathBuffer.join('\n'))}</pre>`);
          mathBuffer.length = 0;
          inMath = false;
        }
      } else {
        out.push(`<pre class="math">${escapeHtml(mathBuffer.join('\n'))}</pre>`);
        mathBuffer.length = 0;
        inMath = false;
      }
      continue;
    }
    if (inMath) {
      mathBuffer.push(line);
      continue;
    }

    if (!line) {
      closeList();
      continue;
    }
    if (line.startsWith('#### ')) {
      closeList();
      out.push(`<h3>${inlineMd(line.slice(5))}</h3>`);
    } else if (line.startsWith('### ')) {
      closeList();
      out.push(`<h2>${inlineMd(line.slice(4))}</h2>`);
    } else if (/^\*\s+/.test(line)) {
      if (listMode !== 'ul') {
        closeList();
        out.push('<ul>');
        listMode = 'ul';
      }
      out.push(`<li>${inlineMd(line.replace(/^\*\s+/, ''))}</li>`);
    } else if (/^\d+\.\s+/.test(line)) {
      if (listMode !== 'ol') {
        closeList();
        out.push('<ol>');
        listMode = 'ol';
      }
      out.push(`<li>${inlineMd(line.replace(/^\d+\.\s+/, ''))}</li>`);
    } else {
      closeList();
      out.push(`<p>${inlineMd(line)}</p>`);
    }
  }
  closeList();
  return out.join('\n');
}

const NAV_LINKS = [
  { href: '/', label: 'Terminal' },
  { href: '/about', label: 'About' },
  { href: '/accessibility', label: 'Accessibility · WCAG' },
  { href: '/ui', label: 'Accessible UI' },
  { href: '/learn', label: 'Learn' },
  { href: '/guides', label: 'Guides' },
  { href: '/glossary', label: 'Glossary' },
  { href: '/faq', label: 'FAQ' },
  { href: '/regions', label: 'Regions' },
  { href: '/education', label: 'Education' },
  { href: '/encyclopedia', label: 'Encyclopedia' },
  { href: '/indicators', label: 'Indicators' },
  { href: '/tools/position-size', label: 'Tools' },
];

const PAGE_CSS = `
  :root { color-scheme: dark; }
  /* Founder readability floor: every rem on these reference pages scales 1.5x. */
  html { font-size: 150%; }
  @media (max-width: 760px) { header.site { position: static; } }
  * { box-sizing: border-box; }
  body { margin: 0; background: #050505; color: #e5e5e5; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; line-height: 1.7; }
  header.site { position: sticky; top: 0; z-index: 50; background: rgba(0,0,0,0.92); backdrop-filter: blur(12px); border-bottom: 1px solid rgba(255,255,255,0.1); }
  header.site .inner { max-width: 60rem; margin: 0 auto; padding: 0.75rem 1rem; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 0.5rem; }
  header.site .brand { color: #00E5FF; font-weight: 900; font-size: 0.8rem; letter-spacing: 0.2em; text-transform: uppercase; text-decoration: none; }
  header.site nav { display: flex; gap: 0.85rem; flex-wrap: wrap; }
  header.site nav a { color: rgba(255,255,255,0.65); font-size: 0.7rem; font-weight: 800; letter-spacing: 0.12em; text-transform: uppercase; text-decoration: none; }
  header.site nav a:hover, header.site nav a[aria-current="page"] { color: #00E5FF; }
  main { max-width: 48rem; margin: 0 auto; padding: 2.5rem 1.25rem 4rem; }
  nav.breadcrumb { font-size: 0.75rem; color: rgba(255,255,255,0.45); margin-bottom: 1.5rem; }
  nav.breadcrumb a { color: rgba(0,229,255,0.8); text-decoration: none; }
  /* Headings use only bright stops (cyan / pink / amber). Deep violet is kept
     out of text fills so these pages stay contrast-tuned on #050505. */
  h1 { font-size: 1.9rem; line-height: 1.25; margin: 0 0 0.75rem; background: linear-gradient(100deg, #00E5FF, #FF2EA6 55%, #FF8A33); -webkit-background-clip: text; background-clip: text; color: transparent; }
  p.lead { color: rgba(255,255,255,0.7); font-size: 1.05rem; margin: 0 0 2rem; }
  article h2 { font-size: 1.35rem; margin: 2.25rem 0 0.75rem; background: linear-gradient(100deg, #00E5FF, #FF2EA6 70%); -webkit-background-clip: text; background-clip: text; color: transparent; }
  article h3 { font-size: 1.1rem; color: #fff; margin: 1.75rem 0 0.5rem; }
  article p { margin: 0 0 1rem; color: rgba(255,255,255,0.82); }
  article ul, article ol { margin: 0 0 1.25rem; padding-left: 1.4rem; color: rgba(255,255,255,0.82); }
  article li { margin-bottom: 0.4rem; }
  article a { color: #00D9FF; text-decoration: none; font-weight: 600; }
  article a:hover { text-decoration: underline; }
  pre.math { background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); border-radius: 8px; padding: 0.9rem 1rem; overflow-x: auto; font-size: 0.85rem; color: #9fe8ff; }
  .card-list { display: grid; gap: 1rem; margin: 0; padding: 0; list-style: none; }
  /* Cards were a flat rgba(255,255,255,0.03) on black, which is what made these
     pages read as one grey list. A lit top edge plus a wash separates them. */
  .card-list a.card { position: relative; display: block; overflow: hidden; border: 1px solid rgba(255,255,255,0.12); border-radius: 12px; padding: 1.1rem 1.25rem; text-decoration: none; background: linear-gradient(150deg, rgba(0,229,255,0.07), rgba(255,46,166,0.04) 55%, rgba(255,255,255,0.02)); transition: border-color 0.15s, transform 0.15s, box-shadow 0.15s; }
  .card-list a.card::before { position: absolute; top: 0; right: 14px; left: 14px; height: 2px; content: ""; background: linear-gradient(90deg, transparent, #00E5FF, #FF2EA6 58%, #FF8A33, transparent); opacity: 0.7; }
  .card-list a.card:hover { border-color: rgba(0,229,255,0.5); transform: translateY(-2px); box-shadow: 0 10px 26px rgba(0,229,255,0.1); }
  .card-list a.card:hover::before { opacity: 1; }
  .card-list .card h2 { margin: 0 0 0.35rem; font-size: 1.05rem; background: linear-gradient(100deg, #00E5FF, #FF2EA6 75%); -webkit-background-clip: text; background-clip: text; color: transparent; }
  .card-list .card p { margin: 0; font-size: 0.85rem; color: rgba(255,255,255,0.65); }
  dl.glossary dt { color: #00E5FF; font-weight: 800; font-size: 1rem; margin-top: 1.4rem; }
  dl.glossary dd { margin: 0.25rem 0 0; color: rgba(255,255,255,0.78); }
  section.faqs { margin-top: 2.5rem; border-top: 1px solid rgba(255,255,255,0.12); padding-top: 1.5rem; }
  section.faqs h2 { font-size: 1.3rem; color: #fff; }
  section.faqs h3 { color: #00E5FF; font-size: 1rem; margin: 1.4rem 0 0.35rem; }
  section.faqs p { color: rgba(255,255,255,0.78); margin: 0 0 0.75rem; }
  aside.cta { position: relative; overflow: hidden; margin-top: 3rem; border: 1px solid rgba(0,229,255,0.35); background: linear-gradient(130deg, rgba(0,229,255,0.1), rgba(255,46,166,0.07) 55%, rgba(255,138,51,0.05)); border-radius: 14px; padding: 1.4rem 1.5rem; }
  aside.cta::before { position: absolute; top: 0; right: 16px; left: 16px; height: 2px; content: ""; background: linear-gradient(90deg, transparent, #00E5FF, #FF2EA6 58%, #FF8A33, transparent); }
  aside.cta h2 { margin: 0 0 0.4rem; font-size: 1.1rem; color: #fff; }
  aside.cta p { margin: 0 0 0.9rem; font-size: 0.9rem; color: rgba(255,255,255,0.7); }
  /* Black on every stop of this gradient stays above 6:1, so the buttons keep
     their contrast while picking up the brand sweep. */
  aside.cta a, a.btn { display: inline-block; background: linear-gradient(100deg, #00E5FF, #FF2EA6 55%, #FF8A33); color: #000; font-weight: 900; font-size: 0.75rem; letter-spacing: 0.12em; text-transform: uppercase; padding: 0.65rem 1.2rem; border-radius: 8px; text-decoration: none; }
  a.btn.ghost { background: transparent; color: #00E5FF; border: 1px solid rgba(0,229,255,0.5); }
  .btn-row { display: flex; flex-wrap: wrap; gap: 0.75rem; margin: 1rem 0 1.5rem; }
  .tool-grid { display: grid; gap: 0.75rem; max-width: 28rem; }
  .tool-grid label { display: grid; gap: 0.25rem; font-size: 0.72rem; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: rgba(255,255,255,0.55); }
  .tool-grid input, .tool-grid select { background: rgba(0,0,0,0.45); border: 1px solid rgba(255,255,255,0.18); border-radius: 8px; color: #fff; padding: 0.55rem 0.7rem; font-size: 0.95rem; }
  .tool-result { margin-top: 1.25rem; border: 1px solid rgba(0,229,255,0.35); border-radius: 12px; padding: 1rem 1.1rem; background: linear-gradient(130deg, rgba(0,229,255,0.1), rgba(255,46,166,0.06)); }
  .tool-result .big { font-size: 1.6rem; font-weight: 900; color: #00E5FF; }
  .alpha-block { margin: 1.5rem 0; }
  .alpha-block h3 { color: #fff; font-size: 1rem; margin: 0 0 0.5rem; }
  .alpha-block .chip-row { display: flex; flex-wrap: wrap; gap: 0.4rem; }
  .alpha-block a.chip { font-size: 0.78rem; color: #00D9FF; text-decoration: none; border: 1px solid rgba(255,255,255,0.12); border-radius: 999px; padding: 0.25rem 0.65rem; background: rgba(255,255,255,0.03); }
  .alpha-block a.chip:hover { border-color: rgba(0,229,255,0.5); }
  aside.cta a.btn { display: inline-block; background: #00E5FF; color: #000; font-weight: 900; font-size: 0.75rem; letter-spacing: 0.12em; text-transform: uppercase; padding: 0.65rem 1.2rem; border-radius: 8px; text-decoration: none; }
  aside.cta .cta-actions { display: flex; flex-wrap: wrap; gap: 0.75rem; align-items: center; margin-bottom: 1.25rem; }
  .meta-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr)); gap: 0.75rem; margin: 0 0 1.5rem; }
  .meta-grid div { border: 1px solid rgba(255,255,255,0.1); border-radius: 10px; padding: 0.75rem 0.9rem; background: linear-gradient(150deg, rgba(0,229,255,0.07), rgba(255,255,255,0.02)); }
  .meta-grid .k { display: block; font-size: 0.65rem; letter-spacing: 0.12em; text-transform: uppercase; color: rgba(255,255,255,0.45); margin-bottom: 0.25rem; }
  .meta-grid .v { color: #fff; font-weight: 700; font-size: 0.95rem; }
  footer.site { border-top: 1px solid rgba(255,255,255,0.1); margin-top: 2rem; }
  footer.site .inner { max-width: 60rem; margin: 0 auto; padding: 1.5rem 1rem; display: flex; flex-wrap: wrap; gap: 1rem; font-size: 0.72rem; color: rgba(255,255,255,0.45); }
  footer.site a { color: rgba(255,255,255,0.55); text-decoration: none; }
  footer.site a:hover { color: #00E5FF; }
  @media (prefers-reduced-motion: reduce) {
    .card-list a.card { transition: none; }
    .card-list a.card:hover { transform: none; }
  }
${LANGUAGE_MOCK_PAGE_CSS}
`;

function renderShell(
  currentPath: string,
  bodyHtml: string,
  htmlLang = 'en',
  cta?: RegionalCtaCopy | null,
  robots = 'index, follow, max-image-preview:large',
): string {
  const nav = NAV_LINKS.map(
    (l) =>
      `<a href="${l.href}"${l.href === currentPath ? ' aria-current="page"' : ''}>${l.label}</a>`
  ).join('\n        ');

  const c =
    cta === null
      ? null
      : cta || {
          chartTitle: 'Put this knowledge on a live chart',
          chartBody:
            'ClearPath Trader is an educational financial markets site with a free plan: live charts, 5 indicators free (the full library on paid plans), automatic chart-pattern overlay on Gold, and a beginner-to-advanced education path.',
          launchLabel: 'Open the site',
          educationLabel: 'Start education',
          waitlistTitle: 'Private Login is your real access',
          waitlistBody:
            'There is no waitlist. Create a free account with your email and a password, confirm your email, then sign in.',
          firstNameLabel: 'First name',
          emailLabel: 'Email (updates only)',
          countryLabel: 'Country',
          countryPlaceholder: 'United States',
          experienceLabel: 'Experience',
          submitLabel: 'Email me launch notes',
          submittingMsg: 'Submitting…',
          successMsg: 'Saved for launch notes. Create your Private Login on the terminal for real access.',
        };

  const ctaHtml = c
    ? `
      <aside class="cta">
        <h2>${escapeHtml(c.chartTitle)}</h2>
        <p>${escapeHtml(c.chartBody)}</p>
        <div class="cta-actions">
          <a class="btn" href="/">${escapeHtml(c.launchLabel)}</a>
          <a class="btn" href="/education" style="background:transparent;color:#00E5FF;border:1px solid rgba(0,229,255,0.5)">${escapeHtml(c.educationLabel)}</a>
        </div>
        <h2 style="margin-top:0.5rem">${escapeHtml(c.waitlistTitle)}</h2>
        <p>${escapeHtml(c.waitlistBody)}</p>
        <div class="cta-actions">
          <a class="btn" href="/?login=1">Open Private Login</a>
        </div>
      </aside>`
    : '';

  return `<!doctype html>
<html lang="${htmlLang}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>ClearPathTrader</title>
    <meta name="robots" content="${escapeHtml(robots)}" />
    <style>${PAGE_CSS}</style>
  </head>
  <body>
    <header class="site">
      <div class="inner">
        <a class="brand" href="/">ClearPath Trader</a>
        <nav>
        ${nav}
        </nav>
      </div>
    </header>
    <main>
${bodyHtml}
${ctaHtml}
    </main>
    <footer class="site">
      <div class="inner">
        <span>&copy; ClearPathTrader — analytics &amp; education, not a brokerage.</span>
        <a href="/accessibility"><strong>Accessibility · WCAG</strong></a>
        <a href="/ui">Accessible UI Modes</a>
        <a href="/learn">Learn</a>
        <a href="/guides">Guides</a>
        <a href="/glossary">Glossary</a>
        <a href="/regions">Regions</a>
        <a href="/encyclopedia">Encyclopedia</a>
        <a href="/indicators">Indicators</a>
        <a href="/education">Education</a>
        <a href="/tools/position-size">Position size</a>
        <a href="/about">About</a>
        <a href="/terms.html">Terms</a>
        <a href="/privacy.html">Privacy</a>
        <a href="/disclaimer.html">Disclaimer</a>
      </div>
    </footer>
  </body>
</html>`;
}

function breadcrumbHtml(items: { name: string; url?: string }[]): string {
  const parts = items.map((item) =>
    item.url ? `<a href="${item.url}">${escapeHtml(item.name)}</a>` : escapeHtml(item.name)
  );
  return `<nav class="breadcrumb" aria-label="Breadcrumb">${parts.join(' › ')}</nav>`;
}

function faqSectionHtml(faqs: { question: string; answer: string }[]): string {
  if (!faqs.length) return '';
  const items = faqs
    .map((f) => `<h3>${escapeHtml(f.question)}</h3>\n<p>${escapeHtml(f.answer)}</p>`)
    .join('\n');
  return `<section class="faqs">\n<h2>Frequently asked questions</h2>\n${items}\n</section>`;
}

function renderLearnIndex(): string {
  const cards = Object.values(SEMANTIC_RECORDS)
    .map(
      (r) =>
        `<li><a class="card" href="/learn/${r.id}"><h2>${escapeHtml(r.title)}</h2><p>${escapeHtml(r.summary)}</p></a></li>`
    )
    .join('\n');
  return `${breadcrumbHtml([{ name: 'Home', url: '/' }, { name: 'Learn' }])}
<h1>Financial Education Library</h1>
<p class="lead">Institutional-grade explainers on the forces that move markets — inflation, liquidity, valuation, microstructure, and intermarket correlations — written in plain language.</p>
<article><ul class="card-list">${cards}</ul></article>`;
}

function renderLearnTopic(topicId: string): string | null {
  const record = SEMANTIC_RECORDS[topicId];
  if (!record) return null;
  return `${breadcrumbHtml([{ name: 'Home', url: '/' }, { name: 'Learn', url: '/learn' }, { name: record.title.split('?')[0] }])}
<h1>${escapeHtml(record.title)}</h1>
<p class="lead">${escapeHtml(record.summary)}</p>
<article>${markdownToHtml(record.content)}</article>
${faqSectionHtml(record.faqs)}`;
}

function renderGuidesIndex(): string {
  const cards = Object.values(GUIDE_RECORDS)
    .map(
      (g) =>
        `<li><a class="card" href="/guides/${g.id}"><h2>${escapeHtml(g.title)}</h2><p>${escapeHtml(g.summary)}</p></a></li>`
    )
    .join('\n');
  return `${breadcrumbHtml([{ name: 'Home', url: '/' }, { name: 'Guides' }])}
<h1>Strategic Trading Guides</h1>
<p class="lead">Deep, practical guides to the mechanics professionals actually use: macro spreads, arbitrage, and leverage risk management.</p>
<article>
<p>Most trading content explains <em>what</em> an indicator shows. These guides explain <strong>how the machinery underneath actually works</strong> — how the yield curve and credit spreads price risk before equity indices react, how convergence trades earn (and lose) money, and how position sizing math decides whether a strategy survives its losing streaks.</p>
<p>Each guide stands alone, ends with a practitioner FAQ, and links to the related <a href="/learn">Learn library</a> topics and <a href="/glossary">glossary</a> terms so you can go deeper on any concept.</p>
<ul class="card-list">${cards}</ul>
</article>`;
}

function renderGuide(slug: string): string | null {
  const guide = GUIDE_RECORDS[slug];
  if (!guide) return null;
  return `${breadcrumbHtml([{ name: 'Home', url: '/' }, { name: 'Guides', url: '/guides' }, { name: guide.title.split(':')[0] }])}
<h1>${escapeHtml(guide.title)}</h1>
<p class="lead">${escapeHtml(guide.summary)}</p>
<article>${markdownToHtml(guide.content)}</article>
${faqSectionHtml(guide.faqs)}`;
}

function renderGlossary(): string {
  const counts = glossaryCatalogCounts();
  const letters = glossaryLetters()
    .map(
      (l) =>
        `<li><a class="card" href="/glossary/letter/${l.letter}"><h2>${l.letter === '0' ? '#' : l.letter.toUpperCase()}</h2><p>${l.count.toLocaleString()} terms</p></a></li>`
    )
    .join('\n');
  const coreTerms = getGlossaryCatalog()
    .filter((t) => t.source === 'core')
    .slice(0, 24)
    .map(
      (t) =>
        `<li><a class="card" href="/glossary/${t.slug}"><h2>${escapeHtml(t.term)}</h2><p>${escapeHtml(t.seoDescription)}</p></a></li>`
    )
    .join('\n');
  return `${breadcrumbHtml([{ name: 'Home', url: '/' }, { name: 'Glossary' }])}
<h1>Financial Glossary</h1>
<p class="lead">${counts.total.toLocaleString()} educational terms: ${counts.core} core practitioner definitions and ${counts.seed.toLocaleString()} dictionary terms. ${GLOSSARY_DISCLAIMER}</p>
<article>
<h2>Browse A–Z</h2>
<ul class="card-list">${letters}</ul>
<h2>Core practitioner terms</h2>
<ul class="card-list">${coreTerms}</ul>
</article>`;
}

function renderGlossaryLetter(letter: string): string | null {
  const key = letter.toLowerCase() === '#' ? '0' : letter.toLowerCase();
  const rows = glossaryLetterEntries(key);
  if (!rows.length) return null;
  const label = key === '0' ? '#' : key.toUpperCase();
  const cards = rows
    .map(
      (t) =>
        `<li><a class="card" href="/glossary/${t.slug}"><h2>${escapeHtml(t.term)}</h2><p>${escapeHtml(t.source)} · ${escapeHtml(t.category)}</p></a></li>`
    )
    .join('\n');
  return `${breadcrumbHtml([
    { name: 'Home', url: '/' },
    { name: 'Glossary', url: '/glossary' },
    { name: label },
  ])}
<h1>Glossary · ${escapeHtml(label)}</h1>
<p class="lead">${rows.length.toLocaleString()} educational terms. ${GLOSSARY_DISCLAIMER}</p>
<article>
<ul class="card-list">${cards}</ul>
<p><a href="/glossary">← Glossary hub</a></p>
</article>`;
}

function renderGlossaryTerm(slug: string): string | null {
  const rec = lookupGlossary(slug);
  if (!rec) return null;
  const related = relatedGlossary(rec, 4);
  return `${breadcrumbHtml([
    { name: 'Home', url: '/' },
    { name: 'Glossary', url: '/glossary' },
    { name: rec.term },
  ])}
<h1>${escapeHtml(rec.term)}</h1>
<p class="lead">${escapeHtml(rec.definition)}</p>
${metaGrid([
  { k: 'Category', v: rec.category },
  { k: 'Source', v: rec.source },
  { k: 'Letter', v: rec.letter === '0' ? '#' : rec.letter.toUpperCase() },
])}
<article>
<p>${escapeHtml(GLOSSARY_DISCLAIMER)}</p>
<h2>How to use this term</h2>
<p>Treat “${escapeHtml(rec.term)}” as vocabulary for reading charts, filings, and lessons. It is not a live quote, not a trade idea, and not a brokerage definition of a product you can buy here.</p>
${faqSectionHtml([
  {
    question: `Is ${rec.term} a live data field?`,
    answer:
      'No. This is an educational glossary entry. Missing vendor cells stay DATA UNAVAILABLE.',
  },
  {
    question: 'Where should I study next?',
    answer:
      'Open the Learn library, ClearPath Education, and the Indicator encyclopedia. Regional desks stay on /desk — this page is vocabulary only.',
  },
])}
${relatedLinksSection(
  'Related terms',
  related.map((r) => ({
    href: `/glossary/${r.slug}`,
    label: r.term,
    blurb: r.category,
  }))
)}
<p><a href="/glossary/letter/${rec.letter}">← Letter ${rec.letter === '0' ? '#' : rec.letter.toUpperCase()}</a> · <a href="/glossary">Glossary</a> · <a href="/learn">Learn</a></p>
</article>`;
}

function renderFaqPage(): string {
  return `${breadcrumbHtml([{ name: 'Home', url: '/' }, { name: 'FAQ' }])}
<h1>Frequently Asked Questions</h1>
<p class="lead">What ClearPathTrader is, what it is not, and how the platform's analytics and education systems work.</p>
${faqSectionHtml(GENERAL_FAQS)}`;
}

function renderIndicatorDetail(slug: string): string | null {
  const ind = lookupIndicator(slug);
  if (!ind) return null;
  const stars = '★'.repeat(ind.complexity) + '☆'.repeat(Math.max(0, 5 - ind.complexity));
  const guide = ind.guide;
  const overlay = ind.chartAbbr
    ? `<p><strong>Live chart overlay:</strong> ${escapeHtml(String(ind.chartAbbr))}</p>`
    : '<p><strong>Study card</strong> — educational illustration only (no live overlay in Charts).</p>';
  const guideHtml = guide
    ? `<h2>Formula</h2><p>${escapeHtml(guide.formula)}</p>
<h2>How to read</h2><p>${escapeHtml(guide.howToRead)}</p>
<h2>Limitations</h2><p>${escapeHtml(guide.limitations)}</p>
<h2>Typical settings</h2><p>${escapeHtml(guide.typicalSettings)}</p>`
    : '';
  return `${breadcrumbHtml([
    { name: 'Home', url: '/' },
    { name: 'Indicators', url: '/indicators' },
    { name: ind.name },
  ])}
<h1>${escapeHtml(ind.name)}</h1>
<p class="lead">${escapeHtml(ind.description)}</p>
<article>
<p><strong>Category:</strong> ${escapeHtml(ind.category)} · <strong>Complexity:</strong> ${stars} (${ind.complexity}/5)</p>
<p><strong>Tags:</strong> ${ind.tags.map((t: string) => escapeHtml(t)).join(', ')}</p>
${overlay}
<p><img src="${escapeHtml(ind.img)}" alt="${escapeHtml(ind.name)} chart illustration" width="640" height="360" style="max-width:100%;height:auto;border:1px solid rgba(255,255,255,0.12);border-radius:12px;margin:1rem 0;background:#0a0a0a" /></p>
${guideHtml}
<p>${escapeHtml(ind.name)} is part of the ClearPath Encyclopedia of Indicators — ${buildIndicators().length} models explained with standard SVG illustrations, so you can study an indicator before you put it on a live chart.</p>
<p><a href="/indicators">Browse the full indicator directory →</a></p>
</article>`;
}

function renderEducationSchool(schoolId: string): string | null {
  const school = getSchool(schoolId);
  if (!school) return null;
  const units = school.units
    .map(
      (u) =>
        `<li><a class="card" href="/education/${school.id}/${u.id}"><h2>${escapeHtml(u.title)}</h2><p>${u.lessons.length} lessons</p></a></li>`
    )
    .join('\n');
  return `${breadcrumbHtml([
    { name: 'Home', url: '/' },
    { name: 'Education', url: '/education' },
    { name: school.name },
  ])}
<h1>${escapeHtml(school.name)} School</h1>
<p class="lead">${escapeHtml(school.tagline)}</p>
<article><ul class="card-list">${units}</ul></article>`;
}

function renderEducationUnit(schoolId: string, unitId: string): string | null {
  const school = getSchool(schoolId);
  const unit = getUnit(schoolId, unitId);
  if (!school || !unit) return null;
  const lessons = unit.lessons
    .map(
      (l) =>
        `<li><a class="card" href="/education/${school.id}/${unit.id}/${l.id}"><h2>${escapeHtml(l.title)}</h2></a></li>`
    )
    .join('\n');
  return `${breadcrumbHtml([
    { name: 'Home', url: '/' },
    { name: 'Education', url: '/education' },
    { name: school.name, url: `/education/${school.id}` },
    { name: unit.title },
  ])}
<h1>${escapeHtml(unit.title)}</h1>
<p class="lead">${escapeHtml(school.name)} · ${unit.lessons.length} lessons in this unit.</p>
<article><ul class="card-list">${lessons}</ul></article>`;
}

function renderEducationLesson(schoolId: string, unitId: string, lessonId: string): string | null {
  const school = getSchool(schoolId);
  const unit = getUnit(schoolId, unitId);
  const lesson = unit?.lessons.find((l) => l.id === lessonId);
  if (!school || !unit || !lesson) return null;
  const body = getLessonBody(lesson.id, lesson.title, school.name, unit.title);
  const sections = body.sections
    .map(
      (s) =>
        `<h2>${escapeHtml(s.heading)}</h2>\n${s.paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join('\n')}`
    )
    .join('\n');
  const takeaways = body.takeaways.map((t) => `<li>${escapeHtml(t)}</li>`).join('\n');
  return `${breadcrumbHtml([
    { name: 'Home', url: '/' },
    { name: 'Education', url: '/education' },
    { name: school.name, url: `/education/${school.id}` },
    { name: unit.title.split('—')[0].trim(), url: `/education/${school.id}/${unit.id}` },
    { name: lesson.title },
  ])}
<h1>${escapeHtml(lesson.title)}</h1>
<p class="lead">${escapeHtml(body.summary)}</p>
<article>
${sections}
<h2>Key takeaways</h2>
<ul>${takeaways}</ul>
<p><a href="/education/${school.id}/${unit.id}">← Back to ${escapeHtml(unit.title)}</a> · <a href="/education">All schools</a></p>
</article>`;
}

function renderTraderDesksIndex(): string {
  const cards = TRADER_DESK_IDS.map((id) => {
    const desk = TRADER_DESKS[id];
    const seo = DESK_SEO[id];
    return `<li><a class="card" href="${desk.href}"><h2>${escapeHtml(desk.title)}</h2><p>${escapeHtml(seo.lead)}</p></a></li>`;
  }).join('\n');
  return `${breadcrumbHtml([{ name: 'Home', url: '/' }, { name: 'Trader desks' }])}
<h1>${escapeHtml(DESK_INDEX_SEO.h1)}</h1>
<p class="lead">${escapeHtml(DESK_INDEX_SEO.description)}</p>
<article><ul class="card-list">${cards}</ul></article>`;
}

function renderTraderDesk(id: string): string | null {
  if (!isTraderDeskId(id)) return null;
  const desk = TRADER_DESKS[id];
  const seo = DESK_SEO[id];
  const others = TRADER_DESK_IDS.filter((d) => d !== id)
    .map((d) => `<li><a href="${TRADER_DESKS[d].href}">${escapeHtml(TRADER_DESKS[d].title)}</a></li>`)
    .join('\n');
  return `${breadcrumbHtml([
    { name: 'Home', url: '/' },
    { name: 'Trader desks', url: '/desk' },
    { name: desk.title },
  ])}
<h1>${escapeHtml(seo.h1)}</h1>
<p class="lead">${escapeHtml(seo.lead)}</p>
<article>
<p>${escapeHtml(seo.description)}</p>
<p><a href="${desk.href}?live=1">Open the interactive ${escapeHtml(desk.title)} desk</a> · <a href="/">Home</a></p>
<h2>Other desks</h2>
<ul>${others}</ul>
</article>`;
}

function renderUiIndex(): string {
  const cards = PROFILE_SEO.map(
    (p) =>
      `<li><a class="card" href="/ui/${p.slug}"><h2>${escapeHtml(p.name)}</h2><p>${escapeHtml(p.summary)}</p></a></li>`
  ).join('\n');
  return `${breadcrumbHtml([{ name: 'Home', url: '/' }, { name: 'UI Modes' }])}
<h1>Neurodivergent &amp; Accessible Trading Interfaces</h1>
<p class="lead">ClearPath Trader ships ${PROFILE_SEO.length} purpose-built UI modes — from calm focus and reading support to ADHD hyperfocus, autism-predictable layouts, and minimal-motion desks. Pick the interface that fits how you process markets.</p>
<article><ul class="card-list">${cards}</ul></article>`;
}

function renderUiProfile(slug: string): string | null {
  const profile = PROFILE_SEO.find((p) => p.slug === slug);
  if (!profile) return null;
  const benefits = profile.benefits.map((b) => `<li>${escapeHtml(b)}</li>`).join('\n');
  return `${breadcrumbHtml([
    { name: 'Home', url: '/' },
    { name: 'UI Modes', url: '/ui' },
    { name: profile.name },
  ])}
<h1>${escapeHtml(profile.name)}</h1>
<p class="lead">${escapeHtml(profile.headline)}</p>
<article>
<p>${escapeHtml(profile.summary)}</p>
<h2>What this mode optimizes for</h2>
<ul>${benefits}</ul>
<p>Open the ClearPath terminal with this interface pre-selected:</p>
<p><a href="/?profile=${encodeURIComponent(profile.id)}" style="display:inline-block;background:#00E5FF;color:#000;font-weight:900;font-size:0.75rem;letter-spacing:0.12em;text-transform:uppercase;padding:0.65rem 1.2rem;border-radius:8px;text-decoration:none;margin-top:0.5rem">Launch ${escapeHtml(profile.name)}</a></p>
<p style="margin-top:1.5rem"><a href="/ui">← All UI modes</a></p>
</article>`;
}

function liveDeskCta(path: string, label: string): string {
  return `<div class="btn-row">
  <a class="btn" href="${path}?live=1">${escapeHtml(label)}</a>
  <a class="btn ghost" href="/">Launch terminal</a>
</div>`;
}

/** Exact educational disclaimer required beside every Free Tools output panel. */
function freeToolsDisclaimerHtml(): string {
  return `<aside class="tool-disclaimer" style="margin-top:1rem;padding:1rem;border:1px solid currentColor;white-space:pre-wrap;font-size:0.9rem;line-height:1.45">EDUCATIONAL CALCULATOR — NOT ADVICE, NOT A BROKER, NOT A CTA

ClearPath Trader / Clear Path Markets Science Corp. provides this tool for
general educational mathematics only. It does not provide investment, trading,
tax, or legal advice; does not recommend any security, forex pair, metal,
contract, or strategy; and does not tell you what to buy, sell, enter, exit,
or size.

ClearPath is not a broker-dealer, exchange, custodian, introducing broker,
futures commission merchant, commodity trading advisor, or investment adviser,
and is not registered with the SEC, FINRA, CFTC, or NFA as such. We do not
execute orders, hold customer funds or securities, or manage accounts.

All inputs are yours. Outputs are arithmetic results of the numbers you enter
(or leave blank). They are not personalized recommendations, suitability or
best-interest determinations, performance predictions, or guarantees.

Trading securities, forex, and commodities involves substantial risk of loss
and is not appropriate for every person. Past results (including any example
numbers) do not predict future results. For investor education on forex and
online trading risks, see Investor.gov, CFTC.gov, and FINRA.org.

<a href="/disclaimer.html">Full disclaimer</a> · <a href="/terms.html">Terms</a></aside>`;
}

function freeToolsChartCtaHtml(): string {
  return `<p class="btn-row" style="margin-top:1.25rem"><a class="btn ghost" href="/">Open the live chart in ClearPath</a></p>
<p style="font-size:0.85rem;color:rgba(255,255,255,0.55);margin:0 0 1rem">Charts are for study. ClearPath is not a broker and does not place orders from Free Tools.</p>`;
}

const FREE_TOOL_PATHS = [
  '/tools',
  '/tools/position-size',
  '/tools/pip-lot-value',
  '/tools/risk-reward',
  '/tools/drawdown-streak',
  '/tools/session-clock',
] as const;

function renderEncyclopediaHub(): string {
  const counts = catalogCounts();
  const economyCards = ECONOMY_TOPICS.map(
    (t) =>
      `<li><a class="card" href="/economy/${t.slug}"><h2>${escapeHtml(t.title)}</h2><p>${escapeHtml(t.summary)}</p></a></li>`
  ).join('\n');
  return `${breadcrumbHtml([{ name: 'Home', url: '/' }, { name: 'Encyclopedia' }])}
<h1>Financial Encyclopedia</h1>
<p class="lead">A free student encyclopedia of stocks, crypto, forex, commodities, and economics. No ads and no sales pitches. ${counts.stocks.toLocaleString()} stock study pages, ${counts.crypto.toLocaleString()} crypto pages, ${counts.forex.toLocaleString()} FX pairs, and more. These are study notes, not investment advice, and not a claim that no other finance reference exists.</p>
${liveDeskCta('/encyclopedia', 'Open interactive encyclopedia')}
<article>
<h2>Browse by market</h2>
<ul class="card-list">
<li><a class="card" href="/stocks"><h2>Stocks</h2><p>${counts.stocks.toLocaleString()} equity profiles with sector context and study paths.</p></a></li>
<li><a class="card" href="/crypto"><h2>Crypto</h2><p>${counts.crypto.toLocaleString()} coins and protocols explained for literacy, not hype.</p></a></li>
<li><a class="card" href="/forex"><h2>Forex</h2><p>${counts.forex.toLocaleString()} currency pairs with macro drivers.</p></a></li>
<li><a class="card" href="/commodities"><h2>Commodities</h2><p>${counts.commodities} metals, energy, and agriculture profiles.</p></a></li>
<li><a class="card" href="/companies"><h2>Companies</h2><p>${counts.companies.toLocaleString()} real public issuers, each with a stock profile.</p></a></li>
<li><a class="card" href="/markets/bonds"><h2>Bonds</h2><p>Authored knowledge article on fixed income — education, not a live yield feed.</p></a></li>
</ul>
<h2>Sectors</h2>
<ul class="card-list">
<li><a class="card" href="/sectors/ai"><h2>AI</h2></a></li>
<li><a class="card" href="/sectors/semiconductors"><h2>Semiconductors</h2></a></li>
<li><a class="card" href="/sectors/energy"><h2>Energy</h2></a></li>
<li><a class="card" href="/sectors/biotech"><h2>Biotech</h2></a></li>
<li><a class="card" href="/sectors/banking"><h2>Banking sector</h2></a></li>
</ul>
<h2>Economy &amp; macro concepts</h2>
<ul class="card-list">${economyCards}</ul>
<h2>Keep learning</h2>
<ul>
<li><a href="/indicators">Encyclopedia of Indicators</a> — ${counts.indicators} visual explainers</li>
<li><a href="/education">ClearPath Education</a> — ${counts.education} school/unit/lesson pages</li>
<li><a href="/glossary">Glossary</a> — ${counts.glossary.toLocaleString()} crawlable terms</li>
<li><a href="/literacy">Literacy OS</a> — ${counts.literacy} track, lesson, and wiki pages</li>
<li><a href="/learn">Learn library</a> · <a href="/guides">Guides</a></li>
</ul>
</article>`;
}

function kbHubIntro(hub: '/stocks' | '/crypto' | '/forex' | '/commodities'): string {
  const kb = knowledgeItemForHub(hub);
  if (!kb) return '';
  return `<h2>${escapeHtml(kb.title)}</h2>
<p>${escapeHtml(kb.definition)}</p>
<p>${escapeHtml(kb.simplifiedExplanation)}</p>`;
}

function renderStocksHub(): string {
  const featured = featuredStocks(12);
  const cards = featured
    .map(
      (s) =>
        `<li><a class="card" href="/stocks/${String(s.ticker).toLowerCase()}"><h2>${escapeHtml(String(s.ticker).toUpperCase())} — ${escapeHtml(s.company)}</h2><p>${escapeHtml(s.sector || '')}${s.industry ? ' · ' + escapeHtml(s.industry) : ''}</p></a></li>`
    )
    .join('\n');
  const counts = catalogCounts();
  return `${breadcrumbHtml([
    { name: 'Home', url: '/' },
    { name: 'Encyclopedia', url: '/encyclopedia' },
    { name: 'Stocks' },
  ])}
<h1>Stock Encyclopedia</h1>
<p class="lead">${counts.stocks.toLocaleString()} equity profiles for education — sector, industry, and what tends to move each name. Not brokerage quotes.</p>
${liveDeskCta('/encyclopedia', 'Open interactive encyclopedia')}
<article>
${kbHubIntro('/stocks')}
<h2>Featured equities</h2>
<ul class="card-list">${cards}</ul>
<p>Every ticker in the catalog has its own URL under <code>/stocks/{ticker}</code> and is listed in <a href="/sitemap-stocks.xml">sitemap-stocks.xml</a> for crawlers.</p>
<p><a href="/education/stocks">Stocks school</a> · <a href="/learn/valuation">Valuation primer</a> · <a href="/tools/position-size">Position size calculator</a></p>
</article>`;
}

function renderCryptoHub(): string {
  const featured = featuredCrypto(12);
  const cards = featured
    .map(
      (c) =>
        `<li><a class="card" href="/crypto/${String(c.symbol).toLowerCase()}"><h2>${escapeHtml(c.name)} (${escapeHtml(String(c.symbol).toUpperCase())})</h2><p>${escapeHtml(c.category || '')}</p></a></li>`
    )
    .join('\n');
  const counts = catalogCounts();
  return `${breadcrumbHtml([
    { name: 'Home', url: '/' },
    { name: 'Encyclopedia', url: '/encyclopedia' },
    { name: 'Crypto' },
  ])}
<h1>Crypto Encyclopedia</h1>
<p class="lead">${counts.crypto.toLocaleString()} digital-asset profiles — ledgers, DeFi, and protocol categories explained in plain language.</p>
${liveDeskCta('/encyclopedia', 'Open interactive encyclopedia')}
<article>
${kbHubIntro('/crypto')}
<ul class="card-list">${cards}</ul>
<p><a href="/education/crypto">Crypto school</a> · <a href="/guides/leverage-risk">Leverage &amp; risk</a> · <a href="/learn/microstructure">Microstructure</a></p>
</article>`;
}

function renderForexHub(): string {
  const featured = featuredForex(10);
  const cards = featured
    .map((f) => {
      const key = String(f.pair).toLowerCase().replace('/', '');
      return `<li><a class="card" href="/forex/${key}"><h2>${escapeHtml(f.pair)}</h2><p>${escapeHtml(f.type || 'FX')} · ${escapeHtml(f.description || '')}</p></a></li>`;
    })
    .join('\n');
  const counts = catalogCounts();
  return `${breadcrumbHtml([
    { name: 'Home', url: '/' },
    { name: 'Encyclopedia', url: '/encyclopedia' },
    { name: 'Forex' },
  ])}
<h1>Forex Encyclopedia</h1>
<p class="lead">${counts.forex.toLocaleString()} currency pairs with type, drivers, and study links into macro education.</p>
${liveDeskCta('/encyclopedia', 'Open interactive encyclopedia')}
<article>
${kbHubIntro('/forex')}
<ul class="card-list">${cards}</ul>
<p><a href="/education/forex">Forex school</a> · <a href="/learn/correlations">Intermarket correlations</a> · <a href="/guides/macro-spreads">Macro spreads</a></p>
</article>`;
}

function renderCommoditiesHub(): string {
  const featured = featuredCommodities(12);
  const cards = featured
    .map(
      (c) =>
        `<li><a class="card" href="/commodities/${String(c.symbol).toLowerCase()}"><h2>${escapeHtml(c.name)} (${escapeHtml(String(c.symbol).toUpperCase())})</h2><p>${escapeHtml(c.category || '')}</p></a></li>`
    )
    .join('\n');
  return `${breadcrumbHtml([
    { name: 'Home', url: '/' },
    { name: 'Encyclopedia', url: '/encyclopedia' },
    { name: 'Commodities' },
  ])}
<h1>Commodities Encyclopedia</h1>
<p class="lead">Metals, energy, agriculture, and livestock — physical markets that still set the tone for inflation and risk appetite.</p>
${liveDeskCta('/encyclopedia', 'Open interactive encyclopedia')}
<article>
${kbHubIntro('/commodities')}
<ul class="card-list">${cards}</ul>
<p><a href="/education/commodities">Commodities school</a> · <a href="/economy/inflation">Inflation</a></p>
</article>`;
}

function renderCompaniesHub(): string {
  const counts = catalogCounts();
  const featured = featuredCompanies(12);
  const cards = featured
    .map((c) => {
      const href = c.status === 'Public' && c.ticker ? `/stocks/${c.ticker.toLowerCase()}` : `/companies/${c.slug}`;
      return `<li><a class="card" href="${href}"><h2>${escapeHtml(c.name)}</h2><p>${escapeHtml(c.status)}${c.ticker ? ' · ' + escapeHtml(c.ticker) : ''} · ${escapeHtml(c.sector || '')}</p></a></li>`;
    })
    .join('\n');
  return `${breadcrumbHtml([
    { name: 'Home', url: '/' },
    { name: 'Encyclopedia', url: '/encyclopedia' },
    { name: 'Companies' },
  ])}
<h1>Company Directory</h1>
<p class="lead">${counts.companies.toLocaleString()} real public issuers, each canonical on its stock profile. ${COMPANY_DIRECTORY_DISCLAIMER}</p>
${liveDeskCta('/encyclopedia', 'Open interactive encyclopedia')}
<article>
<h2>Featured public issuers</h2>
<ul class="card-list">${cards}</ul>
<p>Browse every issuer at <a href="/companies/page/1">/companies/page/1</a>. Company tickers 301 to <code>/stocks/{ticker}</code>.</p>
<p><a href="/stocks">Stock encyclopedia</a> · <a href="/learn/valuation">Valuation</a> · <a href="/desk/fundamental">Fundamental trader desk</a></p>
</article>`;
}

function renderCompanyProfile(slug: string): string | null {
  const rec = lookupCompany(slug);
  if (!rec || rec.status !== 'Subsidiary') return null;
  const parentHref = rec.parentTicker ? `/stocks/${rec.parentTicker.toLowerCase()}` : '/stocks';
  const peers = relatedCompanies(rec, 4);
  return `${breadcrumbHtml([
    { name: 'Home', url: '/' },
    { name: 'Encyclopedia', url: '/encyclopedia' },
    { name: 'Companies', url: '/companies' },
    { name: rec.name },
  ])}
<h1>${escapeHtml(rec.name)}</h1>
<p class="lead">${escapeHtml(rec.description)}</p>
${metaGrid([
  { k: 'Status', v: rec.status },
  { k: 'Parent issuer', v: rec.parentCompany || '' },
  { k: 'Parent ticker', v: rec.parentTicker || '' },
  { k: 'Study unit', v: rec.unitLabel || '' },
  { k: 'Sector', v: rec.sector || '' },
  { k: 'Industry', v: rec.industry || '' },
  { k: 'Capital tier', v: rec.capitalTier || '' },
])}
<article>
<h2>How to read this listing</h2>
<p>${escapeHtml(rec.name)} is a ClearPath educational study node, not a live company filing and not a trade idea. Use it to connect a corporate-tree role (${escapeHtml(rec.unitLabel || 'subsidiary')}) to the parent issuer’s stock encyclopedia page.</p>
<p><strong>DATA UNAVAILABLE</strong> for live revenue, filings, and quotes on this page. Open the parent stock profile for any vendor-backed cells.</p>
<h2>Parent issuer</h2>
<p><a href="${parentHref}">${escapeHtml(rec.parentCompany || rec.parentTicker || 'Stock profile')}</a> — educational equity encyclopedia entry.</p>
<h2>Study path</h2>
<ol>
<li>Read the parent <a href="${parentHref}">stock profile</a>.</li>
<li>Walk <a href="/learn/valuation">valuation</a> and <a href="/education/stocks">Stocks school</a>.</li>
<li>Open the <a href="/desk/fundamental">Fundamental trader desk</a> for statements when vendor data exists.</li>
</ol>
${faqSectionHtml([
  {
    question: `Is ${rec.name} a real SEC filer?`,
    answer:
      'This URL is an educational corporate-tree listing in the ClearPath encyclopedia. It is not a live filing, not a brokerage research note, and not investment advice. Missing financials stay DATA UNAVAILABLE.',
  },
  {
    question: 'Where is the public issuer?',
    answer: rec.parentTicker
      ? `The public issuer is ${rec.parentCompany} (${rec.parentTicker}). Its crawlable encyclopedia page is /stocks/${rec.parentTicker.toLowerCase()}.`
      : 'Open the stock encyclopedia hub at /stocks.',
  },
])}
${relatedLinksSection(
  'Related listings',
  peers.map((p) => ({
    href: p.status === 'Public' && p.ticker ? `/stocks/${p.ticker.toLowerCase()}` : `/companies/${p.slug}`,
    label: p.name,
    blurb: p.status === 'Public' ? `Public issuer ${p.ticker}` : p.unitLabel,
  }))
)}
<p><a href="/companies">← Company directory</a> · <a href="/stocks">Stocks</a> · <a href="/encyclopedia">Encyclopedia</a></p>
</article>`;
}

export function renderUnknownCompanyNotFound(reqPath: string): string {
  const pathClean = reqPath.toLowerCase().split('?')[0].replace(/\/$/, '') || '/';
  const slug = pathClean.split('/').filter(Boolean)[1] || '';
  const body = `${breadcrumbHtml([
    { name: 'Home', url: '/' },
    { name: 'Companies', url: '/companies' },
    { name: 'Not found' },
  ])}
<h1>Company listing not found</h1>
<p class="lead">No educational directory record matches <code>${escapeHtml(slug)}</code>.</p>
<p><a href="/companies">← Company directory</a> · <a href="/stocks">Stock encyclopedia</a></p>`;
  return renderShell(pathClean, body, 'en', null, 'noindex, follow');
}

function renderIndicatorsHub(): string {
  const indicators = allIndicators();
  const byLetter = new Map<string, { slug: string; name: string }[]>();
  for (const ind of indicators) {
    const letter = (ind.name[0] || '#').toUpperCase();
    const key = /[A-Z]/.test(letter) ? letter : '#';
    if (!byLetter.has(key)) byLetter.set(key, []);
    byLetter.get(key)!.push({ slug: ind.slug, name: ind.name });
  }
  const letters = [...byLetter.keys()].sort();
  const blocks = letters
    .map((letter) => {
      const chips = byLetter
        .get(letter)!
        .map((i) => `<a class="chip" href="/indicators/${i.slug}">${escapeHtml(i.name)}</a>`)
        .join('\n');
      return `<div class="alpha-block"><h3>${letter}</h3><div class="chip-row">${chips}</div></div>`;
    })
    .join('\n');
  return `${breadcrumbHtml([{ name: 'Home', url: '/' }, { name: 'Indicators' }])}
<h1>Encyclopedia of ${indicators.length}+ Trading Indicators</h1>
<p class="lead">Every indicator has its own crawlable page with category, complexity, and a visual explainer — RSI, MACD, Bollinger, Ichimoku, order-flow tools, and more.</p>
${liveDeskCta('/indicators', 'Open interactive indicator desk')}
<article>
<p>Use the interactive desk to filter by category, complexity, and live chart overlays. Each card uses a standard SVG chart illustration — no video players. Use the A–Z index below when you want a stable permalink for study or sharing.</p>
${blocks}
<p><a href="/education">ClearPath Education</a> · <a href="/guides">Guides</a> · <a href="/tools/position-size">Position size calculator</a></p>
</article>`;
}

function renderEducationHub(): string {
  const cards = CURRICULUM.map((school) => {
    const lessons = school.units.reduce((n, u) => n + u.lessons.length, 0);
    return `<li><a class="card" href="/education/${school.id}"><h2>${escapeHtml(school.name)}</h2><p>${escapeHtml(school.tagline)} · ${school.units.length} units · ${lessons} lessons</p></a></li>`;
  }).join('\n');
  return `${breadcrumbHtml([{ name: 'Home', url: '/' }, { name: 'Education' }])}
<h1>ClearPath Education</h1>
<p class="lead">Ten schools from crypto to economics — plain-language lessons, unit quizzes, and a path from first concepts to advanced structure.</p>
${liveDeskCta('/education', 'Open interactive classroom')}
<article>
<ul class="card-list">${cards}</ul>
<p><a href="/literacy">Literacy OS</a> · <a href="/learn">Learn library</a> · <a href="/encyclopedia">Encyclopedia</a></p>
</article>`;
}

function kbArticleHtml(kb: (typeof ENCYCLOPEDIA_KNOWLEDGE_BASE)[string]): string {
  return `
<p><em>${escapeHtml(kb.tagline)}</em></p>
<p>${escapeHtml(kb.definition)}</p>
<p>${escapeHtml(kb.simplifiedExplanation)}</p>
<h2>Academic framing</h2>
<p>${escapeHtml(kb.academicDeconstruction)}</p>
<h2>Causal chain</h2>
<ol>
${kb.relationshipDiagram.map((r) => `<li><strong>${escapeHtml(r.label)}:</strong> ${escapeHtml(r.explanation)}</li>`).join('\n')}
</ol>
<h2>Historical markers</h2>
<ul>
${kb.timeline.map((t) => `<li><strong>${escapeHtml(t.year)} — ${escapeHtml(t.title)}:</strong> ${escapeHtml(t.desc)}</li>`).join('\n')}
</ul>
<p><strong>Key takeaway:</strong> ${escapeHtml(kb.keyTakeaway)}</p>
${faqSectionHtml(kb.detailsDisclosures.map((d) => ({ question: d.q, answer: d.a })))}
`;
}

function renderKnowledgeStandalone(pathClean: string): string | null {
  const kb = knowledgeItemForPath(pathClean);
  if (!kb) return null;
  const parent = pathClean.startsWith('/sectors/') ? 'Sectors' : 'Markets';
  const siblings = standaloneKnowledgeRoutes()
    .filter((r) => r.path !== pathClean && r.path.startsWith(pathClean.startsWith('/sectors/') ? '/sectors/' : '/markets/'))
    .slice(0, 5);
  return `${breadcrumbHtml([
    { name: 'Home', url: '/' },
    { name: 'Encyclopedia', url: '/encyclopedia' },
    { name: parent, url: '/encyclopedia' },
    { name: kb.title },
  ])}
<h1>${escapeHtml(kb.title)}</h1>
<p class="lead">${escapeHtml(kb.definition)}</p>
<article>
${kbArticleHtml(kb)}
<p>Live market cells on desks stay <strong>DATA UNAVAILABLE</strong> unless a vendor fills them. This article is education, not a filing or a trade.</p>
${relatedLinksSection(
  'Related encyclopedia articles',
  siblings.map((r) => ({
    href: r.path,
    label: r.crumb,
  }))
)}
<p><a href="/encyclopedia">← Encyclopedia</a> · <a href="/education">Education</a> · <a href="/glossary">Glossary</a></p>
</article>`;
}

function renderLiteracyTrack(trackId: string): string | null {
  const track = lookupLiteracyTrack(trackId);
  if (!track) return null;
  const cards = track.lessons
    .map(
      (l) =>
        `<li><a class="card" href="/literacy/${track.id}/${l.id}"><h2>${escapeHtml(l.title)}</h2><p>${l.minutes} min · ${escapeHtml(l.neuroHint)}</p></a></li>`
    )
    .join('\n');
  return `${breadcrumbHtml([
    { name: 'Home', url: '/' },
    { name: 'Literacy OS', url: '/literacy' },
    { name: track.title },
  ])}
<h1>${escapeHtml(track.title)}</h1>
<p class="lead">${escapeHtml(track.summary)}</p>
${liveDeskCta('/literacy', 'Open Literacy OS')}
<article>
<ul class="card-list">${cards}</ul>
<p><a href="/literacy">← Literacy OS</a> · <a href="/education">ClearPath Education</a></p>
</article>`;
}

function renderLiteracyLesson(trackId: string, lessonId: string): string | null {
  const hit = lookupLiteracyLesson(trackId, lessonId);
  if (!hit) return null;
  const { track, lesson } = hit;
  const wikiCards = lesson.unlocksWikiIds
    .map((id) => lookupLiteracyWiki(id.replace(/^wiki_/, '')))
    .filter((w): w is NonNullable<typeof w> => Boolean(w))
    .map((w) => ({
      href: `/literacy/wiki/${w.id.replace(/^wiki_/, '')}`,
      label: w.title,
      blurb: w.summary,
    }));
  return `${breadcrumbHtml([
    { name: 'Home', url: '/' },
    { name: 'Literacy OS', url: '/literacy' },
    { name: track.title, url: `/literacy/${track.id}` },
    { name: lesson.title },
  ])}
<h1>${escapeHtml(lesson.title)}</h1>
<p class="lead">${escapeHtml(lesson.body)}</p>
${metaGrid([
  { k: 'Track', v: track.title },
  { k: 'Minutes', v: String(lesson.minutes) },
  { k: 'Neuro hint', v: lesson.neuroHint },
])}
<article>
<h2>How to study this</h2>
<p>${escapeHtml(lesson.body)}</p>
<p>${escapeHtml(lesson.neuroHint)}</p>
<p>This is a literacy drill, not a trade signal. Missing vendor cells stay DATA UNAVAILABLE.</p>
${relatedLinksSection('Concept wiki', wikiCards)}
<p><a href="/literacy/${track.id}">← ${escapeHtml(track.title)}</a> · <a href="/literacy">Literacy OS</a></p>
</article>`;
}

function renderLiteracyWiki(slug: string): string | null {
  const node = lookupLiteracyWiki(slug);
  if (!node) return null;
  const links = (node.links || [])
    .map((id) => lookupLiteracyWiki(String(id).replace(/^wiki_/, '')))
    .filter((w): w is NonNullable<typeof w> => Boolean(w))
    .map((w) => ({
      href: `/literacy/wiki/${w.id.replace(/^wiki_/, '')}`,
      label: w.title,
      blurb: w.summary,
    }));
  return `${breadcrumbHtml([
    { name: 'Home', url: '/' },
    { name: 'Literacy OS', url: '/literacy' },
    { name: 'Wiki' },
    { name: node.title },
  ])}
<h1>${escapeHtml(node.title)}</h1>
<p class="lead">${escapeHtml(node.summary)}</p>
<article>
<p>${escapeHtml(node.body)}</p>
<p>Concept wiki for study only — not a live data field. Missing quotes stay DATA UNAVAILABLE.</p>
${relatedLinksSection('Linked concepts', links)}
<p><a href="/literacy">← Literacy OS</a> · <a href="/education">Education</a> · <a href="/glossary">Glossary</a></p>
</article>`;
}

function renderCompaniesIndexPage(pageRaw: string): string | null {
  const n = Number(pageRaw);
  if (!Number.isFinite(n) || n < 1) return null;
  const { page, pages, rows } = companyIndexPage(n);
  if (page !== n && n > pages) return null;
  const cards = rows
    .map(
      (c) =>
        `<li><a class="card" href="/stocks/${escapeHtml(String(c.ticker || '').toLowerCase())}"><h2>${escapeHtml(c.name)}</h2><p>${escapeHtml(c.ticker || '')} · ${escapeHtml(c.sector)}</p></a></li>`
    )
    .join('\n');
  const prev = page > 1 ? `<a href="/companies/page/${page - 1}">← Previous</a>` : '';
  const next = page < pages ? `<a href="/companies/page/${page + 1}">Next →</a>` : '';
  return `${breadcrumbHtml([
    { name: 'Home', url: '/' },
    { name: 'Encyclopedia', url: '/encyclopedia' },
    { name: 'Companies', url: '/companies' },
    { name: `Page ${page}` },
  ])}
<h1>Public issuers · ${page} / ${pages}</h1>
<p class="lead">Index of real public issuers (${companyIndexPageCount().toLocaleString()} pages). ${COMPANY_DIRECTORY_DISCLAIMER}</p>
<article>
<ul class="card-list">${cards}</ul>
<p>${prev} ${next}</p>
<p><a href="/companies">← Company directory</a></p>
</article>`;
}

export function renderUnknownEncyclopediaNotFound(kind: string, slug: string, hubHref: string, hubLabel: string): string {
  const body = `${breadcrumbHtml([
    { name: 'Home', url: '/' },
    { name: hubLabel, url: hubHref },
    { name: 'Not found' },
  ])}
<h1>${escapeHtml(kind)} listing not found</h1>
<p class="lead">No educational encyclopedia record matches <code>${escapeHtml(slug)}</code>.</p>
<p><a href="${hubHref}">← ${escapeHtml(hubLabel)}</a> · <a href="/encyclopedia">Encyclopedia</a></p>`;
  return renderShell(hubHref, body, 'en', null, 'noindex, follow');
}

function renderLiteracyHub(): string {
  const tracks = LITERACY_TRACKS.map(
    (t) =>
      `<li><a class="card" href="/literacy/${t.id}"><h2>${escapeHtml(t.title)}</h2><p>${escapeHtml(t.summary)} · ${t.lessons.length} lessons</p></a></li>`
  ).join('\n');
  const wiki = SEED_WIKI.slice(0, 8)
    .map(
      (w) =>
        `<li><a class="card" href="/literacy/wiki/${w.id.replace(/^wiki_/, '')}"><h2>${escapeHtml(w.title)}</h2><p>${escapeHtml(w.summary)}</p></a></li>`
    )
    .join('\n');
  return `${breadcrumbHtml([{ name: 'Home', url: '/' }, { name: 'Literacy OS' }])}
<h1>Literacy OS</h1>
<p class="lead">A study system for reading markets with confidence — concept wiki, curriculum tracks, and sentinel sources without the brokerage pitch.</p>
${liveDeskCta('/literacy', 'Open Literacy OS')}
<article>
<h2>Curriculum tracks</h2>
<ul class="card-list">${tracks}</ul>
<h2>Concept wiki samples</h2>
<ul class="card-list">${wiki}</ul>
<p><a href="/education">ClearPath Education</a> · <a href="/glossary">Glossary</a></p>
</article>`;
}

function renderPositionSizeTool(): string {
  return `${breadcrumbHtml([
    { name: 'Home', url: '/' },
    { name: 'Tools', url: '/tools' },
    { name: 'Position size' },
  ])}
<h1>Position Size Calculator</h1>
<p class="lead">Educational arithmetic only: enter account equity, a risk percent you choose yourself, and a price distance you supply. The tool applies fixed-fractional sizing math to your inputs. It does not recommend a security, trade, size, or risk level.</p>
<article>
<div class="tool-grid" id="pos-tool">
  <label>Account equity ($)<input id="equity" type="number" min="0" step="any" placeholder="e.g. 10000" /></label>
  <label>Risk per trade (%)<input id="riskPct" type="number" min="0" max="100" step="any" placeholder="enter your own %" /></label>
  <label>Price A (your starting price input)<input id="entry" type="number" min="0" step="any" placeholder="e.g. 100" /></label>
  <label>Price B (your invalidation price input)<input id="stop" type="number" min="0" step="any" placeholder="e.g. 95" /></label>
  <label>Contract / share size (optional)<input id="contract" type="number" min="0" step="any" placeholder="e.g. 1" /></label>
</div>
<div class="tool-result">
  <div>Risk dollars: <strong id="riskDollars">—</strong></div>
  <div>Price distance (|A − B|): <strong id="stopDist">—</strong></div>
  <div class="big" id="qty">—</div>
  <div id="qtyLabel">Calculated position size (illustrative)</div>
</div>
${freeToolsDisclaimerHtml()}
${freeToolsChartCtaHtml()}
<h2>The formula</h2>
<p><strong>Position size = (Account equity × Risk %) ÷ |Price A − Price B| ÷ Contract size</strong></p>
<p>Illustrative arithmetic only (not a recommendation): if equity is 10000, risk input is 1, and |A − B| is 5, the formula yields 20 units. Leverage is an <em>output</em> of this math when you supply the inputs — never a suggested starting point from ClearPath.</p>
<h2>What the math shows</h2>
<ul>
<li>Changing the risk-percent input changes the arithmetic result linearly; the tool does not choose a percent for you.</li>
<li>A wider |A − B| distance yields a smaller size for the same risk dollars — that is algebra, not advice.</li>
<li>Read related educational framing in <a href="/guides/leverage-risk">Leverage &amp; Risk</a>.</li>
</ul>
${faqSectionHtml([
  {
    question: 'How does the risk percent input work?',
    answer:
      'ClearPath does not recommend a risk percent. The formula multiplies account equity by the percent you type, then divides by the absolute price distance you supply (and optional contract size). Enter only a percent you have already chosen for your own education. Placeholder text is illustrative only and is not a suggested value.',
  },
  {
    question: 'Does this include fees or slippage?',
    answer:
      'No. Fees and slippage are not modeled. If you want to reflect them in the arithmetic, widen the price distance you enter or reduce the size the formula returns. This tool is educational math only, not an order ticket.',
  },
  {
    question: 'Can I use this for forex or futures?',
    answer:
      'Yes if you express price distance in account-currency terms per unit (for example pip value × pip distance, or tick value × ticks). Set contract size to match your instrument’s unit multiplier. ClearPath does not recommend any pair, contract, or strategy.',
  },
])}
<p><a href="/tools">All Free Tools</a> · <a href="/guides/leverage-risk">Leverage guide</a> · <a href="/education">Education</a> · <a href="/disclaimer.html">Disclaimer</a></p>
</article>
<script>
window.__CLEARPATH_POSITION_SIZE__=1;
(function(){
  function n(id){ var el=document.getElementById(id); return el ? parseFloat(el.value) : NaN; }
  function money(x){ return isFinite(x) ? x.toLocaleString(undefined,{style:'currency',currency:'USD',maximumFractionDigits:2}) : '—'; }
  function calc(){
    var equity=n('equity'), riskPct=n('riskPct'), entry=n('entry'), stop=n('stop'), contract=n('contract')||1;
    var riskDollars = equity * (riskPct/100);
    var stopDist = Math.abs(entry - stop);
    var qty = (stopDist > 0 && contract > 0) ? riskDollars / stopDist / contract : NaN;
    document.getElementById('riskDollars').textContent = money(riskDollars);
    document.getElementById('stopDist').textContent = isFinite(stopDist) ? stopDist.toFixed(4) : '—';
    document.getElementById('qty').textContent = isFinite(qty) ? qty.toLocaleString(undefined,{maximumFractionDigits:4}) : '—';
    document.getElementById('qtyLabel').textContent = 'Calculated position size (illustrative)';
  }
  ['equity','riskPct','entry','stop','contract'].forEach(function(id){
    var el=document.getElementById(id); if(el) el.addEventListener('input', calc);
  });
  calc();
})();
</script>`;
}

function renderPipLotValueTool(): string {
  return `${breadcrumbHtml([
    { name: 'Home', url: '/' },
    { name: 'Tools', url: '/tools' },
    { name: 'Pip / lot value' },
  ])}
<h1>Pip &amp; Lot Value Calculator (Educational Math)</h1>
<p class="lead">Currency and metal unit conversion from numbers you supply. Enter contract units, pip/point size, and distance — the page multiplies them. It is not a forex or gold trade builder and does not recommend any pair, metal, or size.</p>
<article>
<div class="tool-grid" id="pip-tool">
  <label>Instrument style
    <select id="style">
      <option value="usd_quote">Forex — quote already in account currency</option>
      <option value="yen_style">Forex — convert via quote price you enter</option>
      <option value="metal">Metal / gold — ounces × point size</option>
    </select>
  </label>
  <label>Contract units<input id="units" type="number" min="0" step="any" placeholder="e.g. 100000 or 100" /></label>
  <label>Pip / point size<input id="pipSize" type="number" min="0" step="any" placeholder="e.g. 0.0001 or 0.01" /></label>
  <label>Pip / point distance<input id="pipDistance" type="number" min="0" step="any" placeholder="e.g. 10" /></label>
  <label>Quote price (only if converting)<input id="quotePrice" type="number" min="0" step="any" placeholder="leave blank if not needed" /></label>
  <label>Account conversion factor (optional)<input id="conversion" type="number" min="0" step="any" placeholder="e.g. 1" /></label>
</div>
<div class="tool-result">
  <div>Value per pip (quote terms): <strong id="pipQuote">—</strong></div>
  <div>Value per pip (account terms): <strong id="pipAccount">—</strong></div>
  <div class="big" id="moveValue">—</div>
  <div id="moveLabel">Calculated move value (illustrative)</div>
</div>
${freeToolsDisclaimerHtml()}
<p style="font-size:0.9rem;color:rgba(255,255,255,0.7)">Forex and metals involve substantial risk of loss. See the <a href="https://www.cftc.gov/LearnAndProtect/AdvisoriesAndArticles/CustomerAdvisory_MustKnowForex.html" rel="noopener noreferrer">CFTC forex advisory</a> and the <a href="https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/investor-bulletins/foreign" rel="noopener noreferrer">Investor.gov forex bulletin</a>.</p>
${freeToolsChartCtaHtml()}
<h2>The formula</h2>
<p><strong>Value per pip (quote) = Contract units × Pip/point size</strong></p>
<p>When you choose the convert-via-quote style and supply a quote price: <strong>Account value per pip = (Units × Pip size) ÷ Quote price × Conversion</strong>. Otherwise account value equals quote value × your conversion factor (default 1). Move value = account value per pip × distance.</p>
${faqSectionHtml([
  {
    question: 'What does contract units mean in this formula?',
    answer:
      'Contract units are whatever unit count you type — for example 100000 for a standard forex notional, 10000 for a mini, or 100 ounces for a metal contract illustration. ClearPath does not recommend a lot size; placeholders are illustrative only.',
  },
  {
    question: 'When do I enter a quote price?',
    answer:
      'Only when you select the convert-via-quote style and the pip value is not already in your account currency. The tool divides by the quote price you supply. If the quote already matches your account currency, leave quote price blank and use the first style.',
  },
  {
    question: 'Does this include leverage, spreads, or swaps?',
    answer:
      'No. The page multiplies the numbers you enter. Spreads, swaps, leverage, and fills are not modeled. This is educational unit conversion, not an order ticket.',
  },
])}
<p><a href="/tools">All Free Tools</a> · <a href="/education/forex">Forex school</a> · <a href="/disclaimer.html">Disclaimer</a></p>
</article>
<script>
window.__CLEARPATH_PIP_LOT__=1;
(function(){
  function n(id){ var el=document.getElementById(id); return el ? parseFloat(el.value) : NaN; }
  function fmt(x){ return isFinite(x) ? x.toLocaleString(undefined,{maximumFractionDigits:6}) : '—'; }
  function calc(){
    var units=n('units'), pipSize=n('pipSize'), distance=n('pipDistance'), quote=n('quotePrice'), conv=n('conversion');
    var styleEl=document.getElementById('style'); var style=styleEl ? styleEl.value : 'usd_quote';
    if(!(units>0) || !(pipSize>0) || !(distance>=0)){
      document.getElementById('pipQuote').textContent='—';
      document.getElementById('pipAccount').textContent='—';
      document.getElementById('moveValue').textContent='—';
      return;
    }
    var perQuote = units * pipSize;
    var conversion = (isFinite(conv) && conv>0) ? conv : 1;
    var perAccount = perQuote * conversion;
    if(style==='yen_style' && isFinite(quote) && quote>0){ perAccount = (perQuote / quote) * conversion; }
    document.getElementById('pipQuote').textContent = fmt(perQuote);
    document.getElementById('pipAccount').textContent = fmt(perAccount);
    document.getElementById('moveValue').textContent = fmt(perAccount * distance);
    document.getElementById('moveLabel').textContent = 'Calculated move value (illustrative)';
  }
  ['units','pipSize','pipDistance','quotePrice','conversion','style'].forEach(function(id){
    var el=document.getElementById(id); if(el) el.addEventListener('input', calc);
    if(el) el.addEventListener('change', calc);
  });
  calc();
})();
</script>`;
}

function renderRiskRewardTool(): string {
  return `${breadcrumbHtml([
    { name: 'Home', url: '/' },
    { name: 'Tools', url: '/tools' },
    { name: 'Risk / reward' },
  ])}
<h1>Risk / Reward &amp; Breakeven Calculator (Educational Math)</h1>
<p class="lead">Arithmetic from three prices you supply. The page computes distances and a ratio. It does not propose prices, grade setups, or tell you whether any numbers are worth using.</p>
<article>
<div class="tool-grid" id="rr-tool">
  <label>Price A (your reference)<input id="priceA" type="number" step="any" placeholder="e.g. 100" /></label>
  <label>Price B (your risk-side price)<input id="priceB" type="number" step="any" placeholder="e.g. 95" /></label>
  <label>Price C (your reward-side price)<input id="priceC" type="number" step="any" placeholder="e.g. 110" /></label>
</div>
<div class="tool-result">
  <div>Risk distance (|A − B|): <strong id="riskDist">—</strong></div>
  <div>Reward distance (|C − A|): <strong id="rewardDist">—</strong></div>
  <div class="big" id="rrRatio">—</div>
  <div id="rrLabel">Ratio from your inputs (illustrative)</div>
  <div style="margin-top:0.75rem">Breakeven win rate (ignoring fees): <strong id="beWin">—</strong></div>
</div>
${freeToolsDisclaimerHtml()}
<p style="font-size:0.9rem;color:rgba(255,255,255,0.7)">Fees and slippage are not included. Outputs are algebra on your inputs only.</p>
${freeToolsChartCtaHtml()}
<h2>The formula</h2>
<p><strong>Ratio = |Price C − Price A| ÷ |Price A − Price B|</strong></p>
<p><strong>Breakeven win rate (fees ignored) = 1 ÷ (1 + Ratio)</strong> — the win fraction at which expected R is zero when wins pay the ratio and losses cost 1R. This is textbook algebra, not a forecast and not a suggestion to take or skip any setup.</p>
${faqSectionHtml([
  {
    question: 'What do Price A, B, and C represent?',
    answer:
      'They are three numbers you choose. Common educational use maps A to a reference price, B to a risk-side price, and C to a reward-side price. ClearPath does not fill or suggest any of them.',
  },
  {
    question: 'Why is the breakeven win rate shown?',
    answer:
      'It is the closed-form solution of setting expectancy to zero under a 1R loss and Ratio×R win assumption, ignoring fees. It is not a prediction of how often outcomes will occur.',
  },
  {
    question: 'Are fees or slippage included?',
    answer:
      'No. If you want to illustrate costs, widen |A − B| or shrink |C − A| yourself. The calculator does not model costs.',
  },
])}
<p><a href="/tools">All Free Tools</a> · <a href="/guides/leverage-risk">Leverage guide</a> · <a href="/disclaimer.html">Disclaimer</a></p>
</article>
<script>
window.__CLEARPATH_RISK_REWARD__=1;
(function(){
  function n(id){ var el=document.getElementById(id); return el ? parseFloat(el.value) : NaN; }
  function fmt(x,d){ return isFinite(x) ? x.toLocaleString(undefined,{maximumFractionDigits:d==null?4:d}) : '—'; }
  function calc(){
    var a=n('priceA'), b=n('priceB'), c=n('priceC');
    var risk=Math.abs(a-b), reward=Math.abs(c-a);
    var ratio = (risk>0 && isFinite(risk) && isFinite(reward)) ? reward/risk : NaN;
    var be = isFinite(ratio) ? 1/(1+ratio) : NaN;
    document.getElementById('riskDist').textContent = fmt(risk);
    document.getElementById('rewardDist').textContent = fmt(reward);
    document.getElementById('rrRatio').textContent = isFinite(ratio) ? (ratio.toFixed(3)+' : 1') : '—';
    document.getElementById('rrLabel').textContent = 'Ratio from your inputs (illustrative)';
    document.getElementById('beWin').textContent = isFinite(be) ? ((be*100).toFixed(2)+'%') : '—';
  }
  ['priceA','priceB','priceC'].forEach(function(id){
    var el=document.getElementById(id); if(el) el.addEventListener('input', calc);
  });
  calc();
})();
</script>`;
}

function renderDrawdownStreakTool(): string {
  return `${breadcrumbHtml([
    { name: 'Home', url: '/' },
    { name: 'Tools', url: '/tools' },
    { name: 'Hypothetical streak math' },
  ])}
<h1>Hypothetical Streak Math (Drawdown &amp; Win-Rate Illustration)</h1>
<p class="lead">Closed-form arithmetic on assumptions you type. Results are <strong>not</strong> performance, not ClearPath trade history, and not a prediction. Hypothetical information; not actual results; not a guarantee of future results.</p>
<article>
<p style="border:1px solid rgba(255,46,166,0.45);padding:0.75rem 1rem;border-radius:8px;font-size:0.9rem">This page shows algebra only. It does not say whether any strategy will continue, recover, or fit any person. ClearPath does not import replay stats or chat context into these fields.</p>
<div class="tool-grid" id="streak-tool">
  <label>Starting equity<input id="equity" type="number" min="0" step="any" placeholder="e.g. 10000" /></label>
  <label>Risk fraction per loss trial (%)<input id="riskPct" type="number" min="0" max="99.999" step="any" placeholder="enter your own %" /></label>
  <label>Assumed win rate (%)<input id="winRate" type="number" min="0" max="100" step="any" placeholder="e.g. 40" /></label>
  <label>Win multiple (R)<input id="winR" type="number" step="any" placeholder="e.g. 2" /></label>
  <label>Loss multiple (R)<input id="lossR" type="number" step="any" placeholder="e.g. 1" /></label>
  <label>Consecutive losses (integer)<input id="streakN" type="number" min="0" step="1" placeholder="e.g. 10" /></label>
</div>
<div class="tool-result">
  <div>Arithmetic expectancy (R units): <strong id="expectancy">—</strong></div>
  <div>Equity after N fractional losses: <strong id="equityAfter">—</strong></div>
  <div>Compound drawdown fraction: <strong id="ddFrac">—</strong></div>
  <div class="big" id="streakProb">—</div>
  <div id="streakLabel">Calculated (1 − p)^N under independent trials (illustrative)</div>
</div>
${freeToolsDisclaimerHtml()}
${freeToolsChartCtaHtml()}
<h2>The formulas</h2>
<p><strong>Expectancy (R) = (winRate × winR) − ((1 − winRate) × lossR)</strong></p>
<p><strong>Equity after N losses = Starting equity × (1 − riskFraction)^N</strong></p>
<p><strong>Drawdown fraction = 1 − (1 − riskFraction)^N</strong></p>
<p><strong>Independent loss-streak probability = (1 − winRate)^N</strong></p>
<p>Each line is textbook probability/compounding on your inputs. None of them is a backtest, an edge claim, or a statement about what any account will do.</p>
${faqSectionHtml([
  {
    question: 'Is this a strategy analyzer or performance report?',
    answer:
      'No. It is hypothetical streak math. ClearPath does not load your history into this page. Outputs change only when you change the numbers.',
  },
  {
    question: 'What does arithmetic expectancy (R) mean here?',
    answer:
      'It is the weighted sum (p × winR) − ((1 − p) × lossR) using the win rate and R multiples you typed. It is not a dollar forecast and not a claim about future results.',
  },
  {
    question: 'Why show (1 − p)^N?',
    answer:
      'Under an independent Bernoulli assumption, that expression is the probability of N losses in a row given win probability p. Real outcomes are often not independent; the formula does not claim they are.',
  },
])}
<p><a href="/tools">All Free Tools</a> · <a href="/guides/leverage-risk">Leverage guide</a> · <a href="/disclaimer.html">Disclaimer</a></p>
</article>
<script>
window.__CLEARPATH_STREAK_MATH__=1;
(function(){
  function n(id){ var el=document.getElementById(id); return el ? parseFloat(el.value) : NaN; }
  function money(x){ return isFinite(x) ? x.toLocaleString(undefined,{style:'currency',currency:'USD',maximumFractionDigits:2}) : '—'; }
  function pct(x){ return isFinite(x) ? ((x*100).toFixed(4)+'%') : '—'; }
  function calc(){
    var equity=n('equity'), riskPct=n('riskPct'), winPct=n('winRate'), winR=n('winR'), lossR=n('lossR'), streakN=n('streakN');
    var f = riskPct/100, p = winPct/100;
    var ok = equity>0 && f>=0 && f<1 && p>=0 && p<=1 && isFinite(winR) && isFinite(lossR) && streakN>=0 && Math.floor(streakN)===streakN;
    if(!ok){
      document.getElementById('expectancy').textContent='—';
      document.getElementById('equityAfter').textContent='—';
      document.getElementById('ddFrac').textContent='—';
      document.getElementById('streakProb').textContent='—';
      return;
    }
    var exp = p*winR - (1-p)*lossR;
    var after = equity * Math.pow(1-f, streakN);
    var dd = 1 - Math.pow(1-f, streakN);
    var prob = Math.pow(1-p, streakN);
    document.getElementById('expectancy').textContent = isFinite(exp) ? exp.toFixed(4)+' R' : '—';
    document.getElementById('equityAfter').textContent = money(after);
    document.getElementById('ddFrac').textContent = pct(dd);
    document.getElementById('streakProb').textContent = pct(prob);
    document.getElementById('streakLabel').textContent = 'Calculated (1 − p)^N under independent trials (illustrative)';
  }
  ['equity','riskPct','winRate','winR','lossR','streakN'].forEach(function(id){
    var el=document.getElementById(id); if(el) el.addEventListener('input', calc);
  });
  calc();
})();
</script>`;
}

function renderSessionClockTool(): string {
  return `${breadcrumbHtml([
    { name: 'Home', url: '/' },
    { name: 'Tools', url: '/tools' },
    { name: 'Session clock' },
  ])}
<h1>Trading Session Clock (Informational)</h1>
<p class="lead">Approximate Sydney, Tokyo, London, and New York session windows in UTC. Labels are educational and venue-dependent. This page does not say when to trade or which session is preferable.</p>
<article>
<div class="tool-result" id="session-tool">
  <div>UTC now: <strong id="utcNow">—</strong></div>
  <div class="big" id="openList">—</div>
  <div id="openLabel">Sessions marked open at this UTC minute (illustrative)</div>
  <ul id="sessionList" style="margin:1rem 0 0;padding-left:1.1rem;color:rgba(255,255,255,0.8)"></ul>
</div>
${freeToolsDisclaimerHtml()}
${freeToolsChartCtaHtml()}
<h2>Approximate UTC windows used here</h2>
<ul>
<li>Sydney: 22:00–07:00 UTC</li>
<li>Tokyo: 00:00–09:00 UTC</li>
<li>London: 07:00–16:00 UTC</li>
<li>New York: 12:00–21:00 UTC</li>
</ul>
<p>Exchanges and dealers use different conventions; daylight-saving shifts change local wall clocks. Treat these rows as a study aid for market-structure education only.</p>
${faqSectionHtml([
  {
    question: 'Are these official exchange hours?',
    answer:
      'No. They are commonly cited OTC session approximations for education. Actual venue hours vary and can change with holidays and daylight-saving rules.',
  },
  {
    question: 'Does an “open” label mean I should trade?',
    answer:
      'No. Open/closed here only compares the current UTC hour to the approximate windows listed on this page. ClearPath does not recommend trading in any session.',
  },
  {
    question: 'What timezone is used?',
    answer:
      'Calculations use Coordinated Universal Time (UTC) from your browser clock. Convert to your local zone separately if you need wall-clock times.',
  },
])}
<p><a href="/tools">All Free Tools</a> · <a href="/education">Education</a> · <a href="/disclaimer.html">Disclaimer</a></p>
</article>
<script>
window.__CLEARPATH_SESSION_CLOCK__=1;
(function(){
  var SESSIONS=[
    {id:'sydney',label:'Sydney',open:22,close:7},
    {id:'tokyo',label:'Tokyo',open:0,close:9},
    {id:'london',label:'London',open:7,close:16},
    {id:'newyork',label:'New York',open:12,close:21}
  ];
  function isOpen(s,h){
    h=((h%24)+24)%24;
    if(s.open===s.close) return true;
    if(s.open<s.close) return h>=s.open && h<s.close;
    return h>=s.open || h<s.close;
  }
  function pad(n){ return n<10 ? '0'+n : String(n); }
  function tick(){
    var d=new Date();
    var h=d.getUTCHours()+d.getUTCMinutes()/60;
    document.getElementById('utcNow').textContent =
      pad(d.getUTCHours())+':'+pad(d.getUTCMinutes())+':'+pad(d.getUTCSeconds())+' UTC';
    var openNames=[];
    var html='';
    SESSIONS.forEach(function(s){
      var on=isOpen(s,h);
      if(on) openNames.push(s.label);
      html+='<li><strong>'+s.label+'</strong>: '+pad(s.open)+':00–'+pad(s.close)+':00 UTC — '+(on?'open now':'closed now')+'</li>';
    });
    document.getElementById('sessionList').innerHTML=html;
    document.getElementById('openList').textContent = openNames.length ? openNames.join(', ') : 'None of the listed windows';
    document.getElementById('openLabel').textContent = 'Sessions marked open at this UTC minute (illustrative)';
  }
  tick();
  setInterval(tick, 1000);
})();
</script>`;
}

function renderToolsIndex(): string {
  return `${breadcrumbHtml([{ name: 'Home', url: '/' }, { name: 'Tools' }])}
<h1>Free Trader Tools (Educational Calculators)</h1>
<p class="lead">User-driven arithmetic and an informational session clock. Every calculator uses only the numbers you enter. ClearPath does not recommend securities, forex pairs, metals, sizes, or strategies — and is not a broker.</p>
${freeToolsDisclaimerHtml()}
<article>
<ul class="card-list">
<li><a class="card" href="/tools/position-size"><h2>Position Size Calculator</h2><p>Educational fixed-fractional sizing from equity, risk %, and price distance you supply.</p></a></li>
<li><a class="card" href="/tools/pip-lot-value"><h2>Pip &amp; Lot Value Calculator</h2><p>Currency and metal unit conversion from contract units, pip size, and distance.</p></a></li>
<li><a class="card" href="/tools/risk-reward"><h2>Risk / Reward &amp; Breakeven</h2><p>Ratio and fee-ignored breakeven win rate from three prices you enter.</p></a></li>
<li><a class="card" href="/tools/drawdown-streak"><h2>Hypothetical Streak Math</h2><p>Drawdown and win-rate algebra on assumptions you type — not performance.</p></a></li>
<li><a class="card" href="/tools/session-clock"><h2>Trading Session Clock</h2><p>Which approximate Sydney/Tokyo/London/New York windows are open in UTC.</p></a></li>
</ul>
${freeToolsChartCtaHtml()}
<p><a href="/guides/leverage-risk">Leverage &amp; risk guide</a> · <a href="/education">Education</a> · <a href="/disclaimer.html">Disclaimer</a></p>
</article>`;
}

function renderFreeToolPage(pathClean: string): string | null {
  switch (pathClean) {
    case '/tools':
      return renderToolsIndex();
    case '/tools/position-size':
      return renderPositionSizeTool();
    case '/tools/pip-lot-value':
      return renderPipLotValueTool();
    case '/tools/risk-reward':
      return renderRiskRewardTool();
    case '/tools/drawdown-streak':
      return renderDrawdownStreakTool();
    case '/tools/session-clock':
      return renderSessionClockTool();
    default:
      return null;
  }
}

/**
 * Returns a complete crawlable HTML document for public content routes,
 * or null when the path is not a static content page (SPA handles it).
 * The result is passed through enrichHtmlWithMetadata for meta/JSON-LD.
 */
function listHtml(items: string[]): string {
  if (!items.length) return '';
  return `<ul>${items.map((i) => `<li>${escapeHtml(i)}</li>`).join('\n')}</ul>`;
}

function metaGrid(rows: { k: string; v: string }[]): string {
  return `<div class="meta-grid">${rows
    .filter((r) => r.v)
    .map((r) => `<div><span class="k">${escapeHtml(r.k)}</span><span class="v">${escapeHtml(r.v)}</span></div>`)
    .join('')}</div>`;
}

function relatedLinksSection(title: string, links: { href: string; label: string; blurb?: string }[]): string {
  if (!links.length) return '';
  const cards = links
    .map(
      (l) =>
        `<li><a class="card" href="${l.href}"><h2>${escapeHtml(l.label)}</h2>${
          l.blurb ? `<p>${escapeHtml(l.blurb)}</p>` : ''
        }</a></li>`
    )
    .join('\n');
  return `<h2>${escapeHtml(title)}</h2>\n<ul class="card-list">${cards}</ul>`;
}

function renderStockProfile(symbol: string): string | null {
  const stock = lookupStock(symbol);
  if (!stock) return null;
  const ticker = String(stock.ticker).toUpperCase();
  const peers = relatedStocksBySector(stock.sector || '', ticker, 4);
  const whatMoves = Array.isArray(stock.whatMoves) ? stock.whatMoves : [];
  const tags = Array.isArray(stock.tags) ? stock.tags : [];
  const relatedMarkets = Array.isArray(stock.relatedMarkets) ? stock.relatedMarkets : [];

  return `${breadcrumbHtml([
    { name: 'Home', url: '/' },
    { name: 'Encyclopedia', url: '/encyclopedia' },
    { name: 'Stocks', url: '/stocks' },
    { name: ticker },
  ])}
<h1>${escapeHtml(ticker)} — ${escapeHtml(stock.company || ticker)}</h1>
<p class="lead">${escapeHtml(stock.description || `${stock.company} equity profile in the ClearPath financial encyclopedia.`)}</p>
${metaGrid([
  { k: 'Exchange', v: String(stock.exchange || '') },
  { k: 'Sector', v: String(stock.sector || '') },
  { k: 'Industry', v: String(stock.industry || '') },
  { k: 'Market cap', v: 'DATA UNAVAILABLE' },
  { k: 'Founded', v: stock.founded != null ? String(stock.founded) : '' },
  { k: 'Headquarters', v: String(stock.headquarters || '') },
])}
<article>
<h2>What ${escapeHtml(ticker)} is</h2>
<p>${escapeHtml(stock.company || ticker)} (${escapeHtml(ticker)}) is listed on ${escapeHtml(
    stock.exchange || 'a major exchange'
  )} in the ${escapeHtml(stock.sector || 'equity')} sector${
    stock.industry ? `, specifically ${escapeHtml(stock.industry)}` : ''
  }. ClearPath profiles equities for education — this page is not a brokerage quote or trade recommendation. Live market cap stays <strong>DATA UNAVAILABLE</strong> unless a vendor cell is filled.</p>
${
  whatMoves.length
    ? `<h2>What tends to move the stock</h2>
<p>Traders and analysts commonly watch these drivers when studying ${escapeHtml(ticker)}:</p>
${listHtml(whatMoves)}`
    : ''
}
${tags.length ? `<h2>Theme tags</h2>${listHtml(tags)}` : ''}
${
  relatedMarkets.length
    ? `<h2>Related market themes</h2>
<p>Macro and sector themes often discussed alongside ${escapeHtml(ticker)}:</p>
${listHtml(relatedMarkets)}`
    : ''
}
<h2>How to study ${escapeHtml(ticker)} on ClearPath</h2>
<ol>
<li>Open the <a href="/encyclopedia">Financial Encyclopedia</a> for interactive charts and knowledge panels.</li>
<li>Review valuation mechanics in <a href="/learn/valuation">Discounted Cash Flow &amp; CAPM</a>.</li>
<li>Walk the <a href="/education/stocks">Stocks school</a> in ClearPath Education for a structured path.</li>
<li>Add context indicators from the <a href="/indicators">Indicator Encyclopedia</a> before drawing conclusions.</li>
<li>Launch the <a href="/">live terminal</a> to put ${escapeHtml(ticker)} on a chart with your preferred <a href="/ui">UI mode</a>.</li>
</ol>
${relatedLinksSection(
  'Related equity profiles',
  peers.map((p) => ({
    href: `/stocks/${String(p.ticker).toLowerCase()}`,
    label: `${String(p.ticker).toUpperCase()} — ${p.company}`,
    blurb: p.industry || p.sector,
  }))
)}
<p><a href="/stocks">← All stocks</a> · <a href="/encyclopedia">Encyclopedia hub</a> · <a href="/learn/liquidity">Liquidity primer</a></p>
</article>`;
}

function renderCryptoProfile(symbol: string): string | null {
  const coin = lookupCrypto(symbol);
  if (!coin) return null;
  const sym = String(coin.symbol).toUpperCase();
  const peers = relatedCryptoByCategory(coin.category || '', sym, 4);
  const whatMoves = Array.isArray(coin.whatMoves) ? coin.whatMoves : [];
  const related = Array.isArray(coin.relatedTopics) ? coin.relatedTopics : [];

  return `${breadcrumbHtml([
    { name: 'Home', url: '/' },
    { name: 'Encyclopedia', url: '/encyclopedia' },
    { name: 'Crypto', url: '/crypto' },
    { name: sym },
  ])}
<h1>${escapeHtml(coin.name || sym)} (${escapeHtml(sym)})</h1>
<p class="lead">${escapeHtml(coin.description || `${coin.name} cryptocurrency profile.`)}</p>
${metaGrid([
  { k: 'Symbol', v: sym },
  { k: 'Category', v: String(coin.category || '') },
  { k: 'Founded', v: coin.founded != null ? String(coin.founded) : '' },
  { k: 'Creator / origin', v: String(coin.creator || '') },
])}
<article>
<h2>Educational overview</h2>
<p>${escapeHtml(coin.description || '')}</p>
<p>${escapeHtml(coin.name || sym)} is documented here for literacy — ClearPath does not custody crypto, execute trades, or promise returns.</p>
${
  whatMoves.length
    ? `<h2>Common price drivers</h2>${listHtml(whatMoves)}`
    : ''
}
${related.length ? `<h2>Related concepts</h2>${listHtml(related)}` : ''}
<h2>Study path</h2>
<ol>
<li>Start with <a href="/education/crypto">Crypto school</a> if you are new to ledgers and wallets.</li>
<li>Read <a href="/learn/microstructure">market microstructure</a> to understand order books and spreads.</li>
<li>Browse related coins below, then open charts in the <a href="/">terminal</a>.</li>
</ol>
${relatedLinksSection(
  'Related crypto profiles',
  peers.map((c) => ({
    href: `/crypto/${String(c.symbol).toLowerCase()}`,
    label: `${c.name} (${String(c.symbol).toUpperCase()})`,
    blurb: c.category,
  }))
)}
<p><a href="/crypto">← All crypto</a> · <a href="/guides/leverage-risk">Leverage &amp; risk guide</a></p>
</article>`;
}

function renderForexProfile(pairKey: string): string | null {
  const fx = lookupForex(pairKey);
  if (!fx) return null;
  const enrich = getRegionalFxEnrichment(pairKey);
  const pair = enrich?.pairLabel || String(fx.pair);
  const affected = enrich?.drivers?.length
    ? enrich.drivers
    : Array.isArray(fx.affectedBy)
      ? fx.affectedBy
      : [];
  const educationMoves = enrich?.watchList?.length
    ? enrich.watchList
    : fx.education?.whatMoves || fx.education?.whatMovesThis || [];
  const relatedAssets = enrich?.relatedAssets?.length
    ? enrich.relatedAssets
    : fx.education?.relatedAssets || [];
  const lead =
    enrich?.lead || fx.description || `${pair} currency pair profile.`;
  const typeLabel = enrich?.type || String(fx.type || '');
  const countries = enrich?.countries?.length
    ? enrich.countries
    : Array.isArray(fx.countries)
      ? fx.countries
      : [];
  const hub = enrich ? getRegionalMarket(enrich.hubId) : null;

  return `${breadcrumbHtml([
    { name: 'Home', url: '/' },
    { name: 'Encyclopedia', url: '/encyclopedia' },
    { name: 'Forex', url: '/forex' },
    { name: pair },
  ])}
<h1>${escapeHtml(pair)} Forex Pair</h1>
<p class="lead">${escapeHtml(lead)}</p>
${metaGrid([
  { k: 'Pair', v: pair },
  { k: 'Type', v: typeLabel },
  {
    k: 'Countries',
    v: countries.join(', '),
  },
])}
<article>
<h2>How to read ${escapeHtml(pair)}</h2>
<p>${escapeHtml(lead)} FX prices reflect relative interest rates, growth differentials, and risk sentiment between the two currencies — not a single “stock story.”</p>
${affected.length ? `<h2>Primary drivers</h2>${listHtml(affected)}` : ''}
${educationMoves.length ? `<h2>What students should watch</h2>${listHtml(educationMoves)}` : ''}
${relatedAssets.length ? `<h2>Related assets</h2>${listHtml(relatedAssets)}` : ''}
${enrich?.contextHtml || ''}
${enrich?.faqs?.length ? faqSectionHtml(enrich.faqs) : ''}
${
  hub
    ? `<p><a href="${hub.hubPath}">← ${escapeHtml(hub.label)} regional hub</a> · <a href="/regions">All regions</a> · <a href="/forex">All forex pairs</a></p>`
    : ''
}
<h2>Continue learning</h2>
<ul>
<li><a href="/learn/correlations">Intermarket correlations</a> — how FX, yields, and commodities connect</li>
<li><a href="/learn/inflation">Inflation</a> — purchasing-power pressure on currencies</li>
<li><a href="/education/forex">Forex school</a> — structured lessons</li>
<li><a href="/guides/macro-spreads">Macro spreads guide</a> — yield curves and credit</li>
</ul>
${hub ? '' : '<p><a href="/forex">← All forex pairs</a></p>'}
</article>`;
}

export function isUnknownLanguagePath(reqPath: string): boolean {
  return isUnknownLanguageMockPath(reqPath);
}

/** Crawlable 404 for unknown /languages/:code (noindex). */
export function renderUnknownLanguageNotFound(reqPath: string): string {
  const pathClean = reqPath.toLowerCase().split('?')[0].replace(/\/$/, '') || '/';
  return renderShell(pathClean, renderUnknownLanguageBody(pathClean), 'en', null, 'noindex, follow');
}

/** True when path is /regions/:id and :id is not a known hub (should 404, not SPA). */
export function isUnknownRegionPath(reqPath: string): boolean {
  const pathClean = reqPath.toLowerCase().split('?')[0].replace(/\/$/, '') || '/';
  const parts = pathClean.split('/').filter(Boolean);
  return parts[0] === 'regions' && parts.length === 2 && !getRegionalMarket(parts[1]);
}

/** Crawlable 404 for unknown /regions/:id (noindex). */
export function renderUnknownRegionNotFound(reqPath: string): string {
  const pathClean = reqPath.toLowerCase().split('?')[0].replace(/\/$/, '') || '/';
  const slug = pathClean.split('/').filter(Boolean)[1] || '';
  const cards = REGIONAL_MARKETS.map(
    (m) =>
      `<li><a href="${m.hubPath}"><strong>${escapeHtml(m.label)}</strong></a> — ${escapeHtml(m.lead.slice(0, 120))}…</li>`
  ).join('\n');
  const body = `${breadcrumbHtml([
    { name: 'Home', url: '/' },
    { name: 'Regions', url: '/regions' },
    { name: 'Not found' },
  ])}
<h1>Regional hub not found</h1>
<p class="lead">No ClearPath language hub matches <code>${escapeHtml(slug)}</code>. Live hubs today: Russia / CIS, China, Japan, and the Philippines.</p>
<ul class="card-list">
${cards}
</ul>
<p><a href="/regions">← All regions</a> · <a href="/encyclopedia">Encyclopedia</a> · <a href="/">Launch terminal</a></p>`;
  return renderShell(pathClean, body, 'en', null, 'noindex, follow');
}

function renderCommodityProfile(symbol: string): string | null {
  const c = lookupCommodity(symbol);
  if (!c) return null;
  const sym = String(c.symbol).toUpperCase();
  const affected = Array.isArray(c.affectedBy) ? c.affectedBy : [];

  return `${breadcrumbHtml([
    { name: 'Home', url: '/' },
    { name: 'Encyclopedia', url: '/encyclopedia' },
    { name: 'Commodities', url: '/commodities' },
    { name: c.name || sym },
  ])}
<h1>${escapeHtml(c.name || sym)} (${escapeHtml(sym)})</h1>
<p class="lead">${escapeHtml(c.description || `${c.name} commodity profile.`)}</p>
${metaGrid([
  { k: 'Symbol', v: sym },
  { k: 'Category', v: String(c.category || '') },
])}
<article>
<h2>Market context</h2>
<p>${escapeHtml(c.description || '')}</p>
<p>Commodity prices are driven by physical supply, inventories, shipping, and the dollar’s path — study those forces before treating any chart pattern as a signal.</p>
${affected.length ? `<h2>Common drivers</h2>${listHtml(affected)}` : ''}
<h2>Related study</h2>
<ul>
<li><a href="/learn/correlations">Gold, yields, and intermarket links</a></li>
<li><a href="/education/commodities">Commodities school</a></li>
<li><a href="/guides/macro-spreads">Macro spreads</a></li>
<li><a href="/indicators">Indicator encyclopedia</a></li>
</ul>
<p><a href="/commodities">← All commodities</a></p>
</article>`;
}

function renderEconomyTopic(slug: string): string | null {
  const topic = lookupEconomy(slug);
  const kb = ENCYCLOPEDIA_KNOWLEDGE_BASE[`encyclopedia/economy/${slug}.html`];
  if (!topic && !kb) return null;

  const title = kb?.title || topic?.title || slug;
  const lead = kb?.definition || topic?.summary || '';
  const otherTopics = ECONOMY_TOPICS.filter((t) => t.slug !== slug).slice(0, 5);

  let body = '';
  if (kb) {
    body = `
<p><em>${escapeHtml(kb.tagline)}</em></p>
<p>${escapeHtml(kb.simplifiedExplanation)}</p>
<h2>Academic framing</h2>
<p>${escapeHtml(kb.academicDeconstruction)}</p>
<h2>Causal chain</h2>
<ol>
${kb.relationshipDiagram.map((r) => `<li><strong>${escapeHtml(r.label)}:</strong> ${escapeHtml(r.explanation)}</li>`).join('\n')}
</ol>
<h2>Historical markers</h2>
<ul>
${kb.timeline.map((t) => `<li><strong>${escapeHtml(t.year)} — ${escapeHtml(t.title)}:</strong> ${escapeHtml(t.desc)}</li>`).join('\n')}
</ul>
<p><strong>Key takeaway:</strong> ${escapeHtml(kb.keyTakeaway)}</p>
${faqSectionHtml(kb.detailsDisclosures.map((d) => ({ question: d.q, answer: d.a })))}
`;
  } else if (topic) {
    body = `<p>${escapeHtml(topic.summary)}</p>
<p>Read the related primers in <a href="/learn">Learn</a> and the <a href="/guides/macro-spreads">macro spreads guide</a> to connect this concept to live market structure.</p>`;
  }

  return `${breadcrumbHtml([
    { name: 'Home', url: '/' },
    { name: 'Encyclopedia', url: '/encyclopedia' },
    { name: title },
  ])}
<h1>${escapeHtml(title)}</h1>
<p class="lead">${escapeHtml(lead)}</p>
<article>
${body}
${relatedLinksSection(
  'More economy topics',
  otherTopics.map((t) => ({
    href: `/economy/${t.slug}`,
    label: t.title,
    blurb: t.summary,
  }))
)}
<p><a href="/learn/inflation">Inflation lesson</a> · <a href="/education/econ">Economics school</a> · <a href="/encyclopedia">Encyclopedia</a></p>
</article>`;
}

/**
 * Returns a complete crawlable HTML document for public content routes,
 * or null when the path is not a static content page (SPA handles it).
 * The result is passed through enrichHtmlWithMetadata for meta/JSON-LD.
 */
function renderAccessibilityPage(): string {
  return `${breadcrumbHtml([{ name: 'Home', url: '/' }, { name: 'Accessibility' }])}
<h1>Accessibility Statement</h1>
<p class="lead">ClearPath Trader aims to make market education and charting usable for people with disabilities, including keyboard-only users, screen-reader users, and neurodivergent traders.</p>
<article>
<h2>Our commitment</h2>
<p>We design public pages and terminal UI modes to align with the spirit of <strong>WCAG 2.2 Level AA</strong>: perceivable content, operable controls, understandable language, and robust markup. Accessibility is an ongoing program, not a one-time badge.</p>
<h2>What we support today</h2>
<ul>
<li><strong>Skip links</strong> to jump past navigation into main content</li>
<li><strong>Landmarks</strong> — header, primary navigation, main, and footer</li>
<li><strong>Keyboard focus</strong> with visible focus rings on interactive controls</li>
<li><strong>Semantic structure</strong> — headings, lists, labeled form fields, and breadcrumb navigation</li>
<li><strong>Reduced motion</strong> — decorative animation respects <code>prefers-reduced-motion</code></li>
<li><strong>Neurodivergent UI modes</strong> — calm focus, reading support, ADHD, autism-predictable layouts, minimal motion, and more at <a href="/ui">/ui</a></li>
<li><strong>Contrast-aware content pages</strong> — body text and links tuned for readable contrast on dark backgrounds</li>
</ul>
<h2>Known limitations</h2>
<p>Live chart canvases and dense terminal workspaces are inherently visual. We provide alternate text for indicator illustrations, plain-language education pages, and UI modes that reduce motion and visual noise. Some third-party embeds may not meet the same standard as first-party pages.</p>
<h2>How to get help or report a barrier</h2>
<p>If you encounter an accessibility barrier on clearpathtrader.com, email <a href="mailto:accessibility@clearpathtrader.com">accessibility@clearpathtrader.com</a> with the page URL, what you were trying to do, and the assistive technology you use (if any). We prioritize fixes that block core tasks: reading education, browsing the encyclopedia, and signing in.</p>
<h2>Standards &amp; scope</h2>
<p>This statement covers the public marketing site, education content, encyclopedia pages, and the authenticated ClearPath terminal. Last reviewed: August 2026.</p>
<p><a href="/ui">Explore accessible UI modes →</a> · <a href="/faq">FAQ</a> · <a href="/">Launch terminal</a></p>
</article>`;
}

function renderRegionsIndex(): string {
  const cards = REGIONAL_MARKETS.map(
    (m) => `<li><a class="card" href="${m.hubPath}">
  <h2>${escapeHtml(m.label)}</h2>
  <p>${escapeHtml(m.headline)}</p>
  <p>${escapeHtml(m.engines.join(' · '))}</p>
</a></li>`
  ).join('\n');
  return `${breadcrumbHtml([{ name: 'Home', url: '/' }, { name: 'Regions' }])}
<h1>ClearPath worldwide regions</h1>
<p class="lead">Hubs for follower markets — Russia / CIS, China, Japan (Tokyo), and the Philippines — with language-first landings that search engines can crawl.</p>
<ul class="card-list">
${cards}
</ul>
<p><a href="/learn">Learn</a> · <a href="/encyclopedia">Encyclopedia</a> · <a href="/">Launch terminal</a></p>`;
}

function renderRegionalHub(idOrAlias: string): string | null {
  const market = getRegionalMarket(idOrAlias);
  if (!market) return null;
  return `${breadcrumbHtml([
    { name: 'Home', url: '/' },
    { name: 'Regions', url: '/regions' },
    { name: market.label },
  ])}
<h1>${escapeHtml(market.headline)}</h1>
<p class="lead">${escapeHtml(market.lead)}</p>
${market.bodyHtml}`;
}

/** True when the request is from a major search / SEO crawler (not human browsers). */
export function isSearchEngineBot(userAgent: string | undefined | null): boolean {
  if (!userAgent) return false;
  return /googlebot|bingbot|bingpreview|adidxbot|yandex(?:bot|images|accessibility)?|baiduspider|duckduckbot|slurp|applebot|semrushbot|ahrefsbot|dotbot|petalbot|bytespider|facebookexternalhit|twitterbot|linkedinbot/i.test(
    userAgent,
  );
}

function renderHomeForBots(): string {
  const features = PRODUCT_FEATURE_LIST.map((f) => `<li>${escapeHtml(f)}</li>`).join('\n');
  const nots = PRODUCT_NOT_LIST.map((f) => `<li>${escapeHtml(f)}</li>`).join('\n');
  return `${breadcrumbHtml([{ name: 'Home' }])}
<h1>${escapeHtml(PRODUCT_HOME_H1)}</h1>
<p class="lead">${escapeHtml(PRODUCT_WHAT_IT_IS)}</p>
<h2>One chart site, four desks</h2>
<p>One chart website. Four workspaces — ${escapeHtml(PRODUCT_FOUR_DESKS_PHRASE)}. Not four companies and not four brokers.</p>
<ul>
<li><a href="/desk/institutional">Institutional Trader</a> — flow, liquidity, options, macro, and news around a multi-chart workspace.</li>
<li><a href="/desk/fundamental">Fundamental Trader</a> — statements, earnings, valuation, peers, filings, and FRED macro.</li>
<li><a href="/desk/retail">Retail Trader</a> — large chart, watchlist, news, economic wire, and plain-English education.</li>
<li><a href="/desk/neurodivergent">Neurodivergent Trader</a> — the same market data with calm-focus, ADHD, autism-predictable, and low-stim profiles.</li>
</ul>
<p><a href="/desk">See all four desks</a></p>
<h2>What is in the terminal</h2>
<ul>${features}</ul>
<h2>What this is not</h2>
<p>${escapeHtml(PRODUCT_DISAMBIGUATION)}</p>
<ul>${nots}</ul>
<p>Explore the <a href="/encyclopedia">Financial Encyclopedia</a>, <a href="/indicators">Indicator Encyclopedia</a>, <a href="/education">ClearPath Education</a>, <a href="/learn">Learn</a>, <a href="/guides">Guides</a>, and <a href="/regions">regional hubs</a> for Russia, China, Japan, and the Philippines.</p>
<p><a href="/?live=1">Open the interactive ClearPath Trader terminal</a> · <a href="/about">About</a> · <a href="/faq">FAQ</a></p>`;
}

function renderAboutPage(): string {
  const features = PRODUCT_FEATURE_LIST.map((f) => `<li>${escapeHtml(f)}</li>`).join('\n');
  const nots = PRODUCT_NOT_LIST.map((f) => `<li>${escapeHtml(f)}</li>`).join('\n');
  return `${breadcrumbHtml([{ name: 'Home', url: '/' }, { name: 'About' }])}
<h1>About ClearPath Trader</h1>
<p class="lead">${escapeHtml(PRODUCT_WHAT_IT_IS)}</p>
<h2>Not a website chatbot</h2>
<p>${escapeHtml(PRODUCT_DISAMBIGUATION)}</p>
<h2>What ships in the product</h2>
<ul>${features}</ul>
<h2>What we do not do</h2>
<ul>${nots}</ul>
<p><a href="/?live=1">Open the terminal</a> · <a href="/faq">FAQ</a> · <a href="/platform-scope.html">Platform scope</a></p>`;
}

function renderIdentityCompanyBody(): string {
  const incYear = new Date(`${ORG_FOUNDING_DATE}T12:00:00`).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });
  return `${breadcrumbHtml([{ name: 'Home', url: '/' }, { name: 'Company' }])}
<h1>${escapeHtml(ORG_LEGAL_NAME)}</h1>
<p class="lead">${escapeHtml(COMPANY_META_DESCRIPTION)}</p>
<p><strong>Form:</strong> ${escapeHtml(ORG_JURISDICTION_LABEL)} · <strong>Incorporated:</strong> ${escapeHtml(incYear)} · Platform history ~${ORG_PRODUCT_HISTORY_YEARS} years.</p>
<p>${escapeHtml(PRODUCT_WHAT_IT_IS)} Four trader desks: ${escapeHtml(PRODUCT_FOUR_DESKS_PHRASE)}.</p>
<p><a href="/meet-the-board">Meet the Board</a> · <a href="/press">Press kit</a> · <a href="/about">About</a></p>`;
}

function renderIdentityMeetTheBoardBody(): string {
  const cards = PUBLIC_LEADERS.map((l) => {
    const showTeamPhoto = l.id === 'brent' || l.id === 'brian-weber';
    return `<section id="${escapeHtml(l.id)}"><h2>${escapeHtml(l.displayName)}</h2>
<p><strong>${escapeHtml(l.jobTitle)}</strong>${l.roleLine ? ` · ${escapeHtml(l.roleLine)}` : ''}</p>
${showTeamPhoto ? `<p><img src="${escapeHtml(l.imageUrl)}" alt="${escapeHtml(`${l.displayName}, ${l.jobTitle}`)}" width="240" height="300"></p>` : ''}
<p>${escapeHtml(l.bio)}</p></section>`;
  }).join('\n');
  return `${breadcrumbHtml([{ name: 'Home', url: '/' }, { name: 'Meet the Board' }])}
<h1>Meet the Board</h1>
<p class="lead">Leadership of ${escapeHtml(ORG_LEGAL_NAME)} (ClearPath Trader). Public page — no login required.</p>
${cards}
<p><a href="/company">Company</a> · <a href="/founder">Founder</a> · <a href="/press">Press</a> · <a href="${PROFESSIONAL_OPINIONS_PATH}">${escapeHtml(PROFESSIONAL_OPINIONS_TITLE)}</a></p>`;
}

function renderProfessionalOpinionsBody(): string {
  const cards = PROFESSIONAL_OPINIONS.map((opinion) => {
    return `<section id="${escapeHtml(opinion.id)}"><h2>${escapeHtml(opinion.displayName)}</h2>
<p><strong>${escapeHtml(opinion.professionalTitle)}</strong> · ${escapeHtml(opinion.credentialLine)}</p>
<p><img src="${escapeHtml(opinion.imageUrl)}" alt="${escapeHtml(opinion.photoAlt)}" width="240" height="300"></p>
<blockquote><p>${escapeHtml(opinion.quote)}</p></blockquote>
<p>${escapeHtml(opinion.disclaimer)}</p></section>`;
  }).join('\n');
  const publications =
    EXISTING_PUBLICATIONS.length > 0
      ? `<section><h2>Publications</h2><ul>${EXISTING_PUBLICATIONS.map(
          (item) =>
            `<li>${item.href ? `<a href="${escapeHtml(item.href)}">${escapeHtml(item.title)}</a>` : escapeHtml(item.title)}</li>`,
        ).join('')}</ul></section>`
      : '';
  return `${breadcrumbHtml([{ name: 'Home', url: '/' }, { name: PROFESSIONAL_OPINIONS_TITLE }])}
<h1>${escapeHtml(PROFESSIONAL_OPINIONS_TITLE)}</h1>
<p class="lead">External professional opinion about ClearPath Trader. Public page — no login required.</p>
${cards}
${publications}
<p><a href="/meet-the-board">Meet the Board</a> · <a href="/about">About</a></p>`;
}

function renderIdentityFounderBody(): string {
  return `${breadcrumbHtml([{ name: 'Home', url: '/' }, { name: 'Founder' }])}
<h1>${escapeHtml(FOUNDER_LEADER.displayName)}</h1>
<p><strong>${escapeHtml(FOUNDER_LEADER.jobTitle)}</strong> · ${escapeHtml(ORG_LEGAL_NAME)}</p>
<p>${escapeHtml(FOUNDER_LEADER.bio)}</p>
<p><a href="/press">Full press kit</a> · <a href="/meet-the-board">Meet the Board</a></p>`;
}

function renderCeoCommitmentStatementBody(): string {
  const details = CEO_COMMITMENT_DETAILS.map(
    ([label, value]) => `<li><strong>${escapeHtml(label)}:</strong> ${escapeHtml(value)}</li>`,
  ).join('\n');
  const intro = CEO_COMMITMENT_INTRO.map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`).join('\n');
  const sections = CEO_COMMITMENT_SECTIONS.map(
    (section, index) => `<section><h2>${index + 1}. ${escapeHtml(section.title)}</h2>
${section.paragraphs.map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`).join('\n')}</section>`,
  ).join('\n');

  return `${breadcrumbHtml([{ name: 'Home', url: '/' }, { name: "CEO's Certified Statement" }])}
<h1>CEO's Certified Statement</h1>
<p class="lead">One-Year Voluntary Salary Waiver &amp; Customer-First Commitment</p>
<p><strong>Clear Path Markets Science Corp. · ClearPathTrader</strong></p>
<ul>${details}</ul>
<h2>Official Statement</h2>
${intro}
${sections}
<section><h2>Digital Signature</h2>
<p><em>${escapeHtml(CEO_COMMITMENT_SIGNATURE.notation)}</em></p>
<p><strong>${escapeHtml(CEO_COMMITMENT_SIGNATURE.name)}</strong><br>
${escapeHtml(CEO_COMMITMENT_SIGNATURE.title)}<br>
${escapeHtml(CEO_COMMITMENT_SIGNATURE.company)}<br>
${escapeHtml(CEO_COMMITMENT_SIGNATURE.product)}<br>
${escapeHtml(CEO_COMMITMENT_SIGNATURE.location)}</p>
<p><strong>Date:</strong> ${escapeHtml(CEO_COMMITMENT_SIGNATURE.date)}</p>
<p>${escapeHtml(CEO_COMMITMENT_SIGNATURE.disclaimer)}</p></section>
<p><a href="/company">Company</a> · <a href="/founder">Founder</a> · <a href="/meet-the-board">Meet the Board</a></p>`;
}

function renderIdentityPressBody(): string {
  return `${breadcrumbHtml([{ name: 'Home', url: '/' }, { name: 'Press' }])}
<h1>Press Kit — ${escapeHtml(FOUNDER_LEADER.displayName)}</h1>
<p class="lead">Official media page for the founder of ClearPath Trader (${escapeHtml(ORG_LEGAL_NAME)}).</p>
<p>${escapeHtml(FOUNDER_LEADER.bio)}</p>
<p><a href="/company">Company facts</a> · <a href="/meet-the-board">Board</a></p>`;
}

function renderIdentityPlansBody(): string {
  const rows = MEMBERSHIP_PLANS.map(
    (p) => `<li><strong>${escapeHtml(p.name)}</strong> — ${escapeHtml(p.priceLabel)}/month (feature sheet; sign in to subscribe on this site)</li>`,
  ).join('\n');
  return `${breadcrumbHtml([{ name: 'Home', url: '/' }, { name: 'Plans' }])}
<h1>Membership plans</h1>
<p class="lead">Educational platform tiers for ClearPath Trader. Not a brokerage. Not investment advice.</p>
<ul>${rows}</ul>
<p><a href="/?live=1">Open the terminal</a> to compare features when signed in.</p>`;
}

function renderCommunityOutreachBody(): string {
  return `${breadcrumbHtml([{ name: 'Home', url: '/' }, { name: 'Community Outreach' }])}
<h1>Clear Path Community Outreach</h1>
<p class="lead">Education. Digital Inclusion. Financial Literacy. Community Resources.</p>
<p>Clear Path Community Outreach is a proposed community education initiative associated with Clear Path Markets Science Corp. Its mission is to expand access to financial literacy, digital education, technology safety, consumer protection, and accessible educational resources.</p>
<p><strong>Honesty:</strong> Institutional listings are potential contacts — not confirmed partners, endorsements, or government authorizations. A future community food shelf / food bank coordination initiative is proposed for Riverside County and is <strong>not yet operational</strong>.</p>
<p>Need food today? Use <a href="https://www.cafoodbanks.org/find-food/">California Food Banks find-food / 2-1-1</a>, <a href="https://www.feedingamericaie.org/find-a-pantry">Feeding America Riverside | San Bernardino pantry finder</a>, and <a href="https://rivcodpss.org/calfresh-food-assistance">Riverside County DPSS CalFresh</a>.</p>
<p><a href="/community-outreach">Open the full Community Outreach portal</a> · <a href="/company">Company</a> · <a href="/about">About</a></p>`;
}

const IDENTITY_BOT_PATHS: Record<string, () => string> = {
  '/company': renderIdentityCompanyBody,
  '/meet-the-board': renderIdentityMeetTheBoardBody,
  [PROFESSIONAL_OPINIONS_PATH]: renderProfessionalOpinionsBody,
  '/founder': renderIdentityFounderBody,
  '/ceo-statement': renderCeoCommitmentStatementBody,
  '/press': renderIdentityPressBody,
  '/press-kit': renderIdentityPressBody,
  '/plans': renderIdentityPlansBody,
  '/community-outreach': renderCommunityOutreachBody,
};

/** Crawlable identity & commerce pages for search bots (humans keep the React SPA). */
export function renderStaticIdentityPageForBots(pathClean: string): string | null {
  const key = pathClean.toLowerCase().split('?')[0].replace(/\/$/, '') || '/';
  const render = IDENTITY_BOT_PATHS[key];
  if (!render) return null;
  const canonical = key === '/press-kit' ? '/press' : key;
  return renderShell(canonical, render(), 'en');
}

/** Crawlable homepage HTML for search bots (humans still get the SPA shell). */
export function renderStaticHomeForBots(): string {
  return renderShell('/', renderHomeForBots(), 'en');
}

/** Crawlable /about for search bots only — humans keep the designed SPA About page. */
export function renderStaticAboutForBots(): string {
  return renderShell('/about', renderAboutPage(), 'en');
}

export function renderStaticContentPage(reqPath: string): string | null {
  const pathClean = reqPath.toLowerCase().split('?')[0].replace(/\/$/, '') || '/';
  const parts = pathClean.split('/').filter(Boolean);

  let body: string | null = null;
  if (pathClean === '/learn') body = renderLearnIndex();
  else if (pathClean.startsWith('/learn/')) body = renderLearnTopic(pathClean.slice('/learn/'.length));
  else if (pathClean === '/guides') body = renderGuidesIndex();
  else if (pathClean.startsWith('/guides/')) body = renderGuide(pathClean.slice('/guides/'.length));
  else if (pathClean === '/glossary') body = renderGlossary();
  else if (parts[0] === 'glossary' && parts[1] === 'letter' && parts.length === 3) body = renderGlossaryLetter(parts[2]);
  else if (parts[0] === 'glossary' && parts.length === 2) body = renderGlossaryTerm(parts[1]);
  else if (pathClean === '/faq') body = renderFaqPage();
  else if (pathClean === '/accessibility') body = renderAccessibilityPage();
  else if (pathClean === '/regions') body = renderRegionsIndex();
  else if (parts[0] === 'regions' && parts.length === 2) body = renderRegionalHub(parts[1]);
  else if (pathClean === LANGUAGE_MOCK_INDEX_PATH) body = renderLanguageWorldMockIndex();
  else if (parts[0] === 'languages' && parts.length === 2) body = renderLanguageMockLocale(parts[1]);
  else if (pathClean === '/encyclopedia' || pathClean === '/financial-encyclopedia') body = renderEncyclopediaHub();
  else if (pathClean === '/stocks') body = renderStocksHub();
  else if (pathClean === '/crypto') body = renderCryptoHub();
  else if (pathClean === '/forex') body = renderForexHub();
  else if (pathClean === '/commodities') body = renderCommoditiesHub();
  else if (pathClean === '/companies') body = renderCompaniesHub();
  else if (parts[0] === 'companies' && parts[1] === 'page' && parts.length === 3) body = renderCompaniesIndexPage(parts[2]);
  else if (parts[0] === 'companies' && parts.length === 2) body = renderCompanyProfile(parts[1]);
  else if (parts[0] === 'markets' && parts.length === 2) body = renderKnowledgeStandalone(pathClean);
  else if (parts[0] === 'sectors' && parts.length === 2) body = renderKnowledgeStandalone(pathClean);
  else if (pathClean === '/indicators' || pathClean === '/encyclopedia-of-indicators') body = renderIndicatorsHub();
  else if (parts[0] === 'indicators' && parts.length === 2) body = renderIndicatorDetail(parts[1]);
  else if (pathClean === '/education' || pathClean === '/clearpath-education') body = renderEducationHub();
  else if (parts[0] === 'education' && parts.length === 2) body = renderEducationSchool(parts[1]);
  else if (parts[0] === 'education' && parts.length === 3) body = renderEducationUnit(parts[1], parts[2]);
  else if (parts[0] === 'education' && parts.length === 4) {
    body = renderEducationLesson(parts[1], parts[2], parts[3]);
  } else if (pathClean === '/literacy' || pathClean === '/literacy-os') body = renderLiteracyHub();
  else if (parts[0] === 'literacy' && parts[1] === 'wiki' && parts.length === 3) body = renderLiteracyWiki(parts[2]);
  else if (parts[0] === 'literacy' && parts.length === 2) body = renderLiteracyTrack(parts[1]);
  else if (parts[0] === 'literacy' && parts.length === 3) body = renderLiteracyLesson(parts[1], parts[2]);
  else if (pathClean === '/ui') body = renderUiIndex();
  else if (pathClean === '/desk') body = renderTraderDesksIndex();
  else if (parts[0] === 'desk' && parts.length === 2) body = renderTraderDesk(parts[1]);
  else if (pathClean === '/fundamental' || (parts[0] === 'fundamental' && parts.length <= 2)) {
    body = renderTraderDesk('fundamental');
  }
  else if (parts[0] === 'ui' && parts.length === 2) body = renderUiProfile(parts[1]);
  else if ((FREE_TOOL_PATHS as readonly string[]).includes(pathClean)) {
    body = renderFreeToolPage(pathClean);
  } else if (parts[0] === 'stocks' && parts.length === 2) body = renderStockProfile(parts[1]);
  else if (parts[0] === 'crypto' && parts.length === 2) body = renderCryptoProfile(parts[1]);
  else if (parts[0] === 'forex' && parts.length === 2) body = renderForexProfile(parts[1]);
  else if (parts[0] === 'commodities' && parts.length === 2) body = renderCommodityProfile(parts[1]);
  else if (parts[0] === 'economy' && parts.length === 2) body = renderEconomyTopic(parts[1]);

  if (body === null) return null;
  const market =
    parts[0] === 'regions' && parts.length === 2 ? getRegionalMarket(parts[1]) : null;
  const htmlLang =
    parts[0] === 'languages'
      ? languageMockHtmlLang(pathClean)
      : market?.lang?.split('-')[0] || 'en';
  const robots =
    parts[0] === 'languages' ? 'noindex, follow' : undefined;
  return renderShell(
    pathClean,
    body,
    htmlLang,
    market?.cta,
    robots ?? 'index, follow, max-image-preview:large',
  );
}
