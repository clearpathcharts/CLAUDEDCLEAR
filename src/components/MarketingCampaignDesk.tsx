import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  Clipboard,
  Download,
  ExternalLink,
  FileJson,
  Globe2,
  Megaphone,
  Search,
  ShieldCheck,
} from 'lucide-react';
import marketingMetadata from '../../data/marketing/clearpath-marketing-metadata.json';
import chartPlatformCompetitorData from '../../data/marketing/chart-platform-competitors.json';

const chartPlatformCompetitors = {
  ...chartPlatformCompetitorData,
  competitors: chartPlatformCompetitorData.competitors.filter((competitor) => competitor.id !== 'esignal'),
};
import searchIntelligence from '../../data/marketing/global-search-intelligence.json';
import GlobalSearchIntelligencePanel from './GlobalSearchIntelligencePanel';
import MarketingFunnelDashboard from './MarketingFunnelDashboard';
import MarketingIntelligenceDashboard from './MarketingIntelligenceDashboard';

type KeywordCluster = (typeof marketingMetadata.keywordClusters)[number];

const ROLLOUT = [
  {
    phase: '1 · Foundation',
    action: 'Connect analytics, validate conversions, and publish the metadata map.',
    gate: 'No spend until registrations and qualified visits can be attributed.',
  },
  {
    phase: '2 · Controlled pilot',
    action: 'Run two content pillars on YouTube, TikTok, Instagram, LinkedIn, Threads, Bluesky, and Reddit.',
    gate: 'Every public draft requires founder review; use platform-native copy.',
  },
  {
    phase: '3 · Learn',
    action: 'Compare qualified visits, page engagement, registrations, saves, and video completion.',
    gate: 'Do not optimize around impressions alone.',
  },
  {
    phase: '4 · Scale winners',
    action: 'Expand only the channel, audience, and creative combinations that produced evidence.',
    gate: 'Add paid media or another vendor as a bounded experiment, not an open-ended retainer.',
  },
];

const VENDOR_LINKS: Record<string, string> = {
  Mega: 'https://www.gomega.ai/pricing',
  Buffer: 'https://buffer.com/pricing',
  Metricool: 'https://metricool.com/pricing/',
  'Hootsuite with compliance tooling': 'https://www.hootsuite.com/financial-services',
};

const SEARCH_INTELLIGENCE_TERM_COUNT = new Set([
  ...searchIntelligence.masterGroups.flatMap((group) => group.keywords),
  ...searchIntelligence.platforms.flatMap((platform) => platform.keywords),
  ...searchIntelligence.brandAcquisitionTerms,
  ...searchIntelligence.officialBrandTerms,
  ...searchIntelligence.neurodivergentTerms,
].map((term) => term.toLowerCase())).size;

function saveJson(filename: string, value: unknown) {
  const blob = new Blob([`${JSON.stringify(value, null, 2)}\n`], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export default function MarketingCampaignDesk({
  getHeaders,
}: {
  getHeaders: () => Promise<Record<string, string>>;
}) {
  const [query, setQuery] = useState('');
  const [copied, setCopied] = useState(false);
  const socialOsUrl =
    (typeof import.meta !== 'undefined' &&
      (import.meta as { env?: { VITE_SOCIAL_OS_PUBLIC_URL?: string } }).env?.VITE_SOCIAL_OS_PUBLIC_URL) ||
    '';

  const filteredClusters = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return marketingMetadata.keywordClusters;
    return marketingMetadata.keywordClusters
      .map((cluster) => ({
        ...cluster,
        keywords: cluster.keywords.filter((keyword) => keyword.toLowerCase().includes(needle)),
      }))
      .filter(
        (cluster) =>
          cluster.keywords.length > 0 ||
          cluster.id.toLowerCase().includes(needle) ||
          cluster.intent.toLowerCase().includes(needle),
      );
  }, [query]);

  const keywordCount = marketingMetadata.keywordClusters.reduce(
    (total, cluster) => total + cluster.keywords.length,
    0,
  );

  const copyKeywords = async () => {
    const text = marketingMetadata.keywordClusters
      .flatMap((cluster) => cluster.keywords)
      .join('\n');
    await navigator.clipboard.writeText(text);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <section
      data-ceo-marketing-campaign
      className="mb-10 overflow-hidden rounded-2xl border border-fuchsia-400/30 bg-[#120a18] shadow-[0_0_30px_rgba(217,70,239,0.09)]"
    >
      <header className="border-b border-white/10 bg-gradient-to-r from-fuchsia-500/15 via-violet-500/10 to-cyan-500/10 px-5 py-6 md:px-7">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-3xl">
            <p className="m-0 flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.28em] text-fuchsia-300">
              <Megaphone size={14} aria-hidden="true" /> Founder marketing command center
            </p>
            <h2 className="mt-2 text-2xl font-black tracking-tight text-white md:text-3xl">
              {marketingMetadata.campaign.name}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-zinc-300">
              {marketingMetadata.campaign.objective}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => saveJson('clearpath-marketing-metadata.json', marketingMetadata)}
              className="inline-flex items-center gap-2 rounded-lg border border-cyan-400/40 bg-cyan-500/10 px-3 py-2 text-xs font-black uppercase tracking-wider text-cyan-100 hover:bg-cyan-500/20"
            >
              <Download size={14} aria-hidden="true" /> Download metadata
            </button>
            <button
              type="button"
              onClick={() => void copyKeywords()}
              className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-black uppercase tracking-wider text-zinc-100 hover:bg-white/10"
            >
              <Clipboard size={14} aria-hidden="true" /> {copied ? 'Copied' : 'Copy keywords'}
            </button>
          </div>
        </div>
      </header>

      <div className="space-y-8 px-5 py-6 md:px-7">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <div className="rounded-xl border border-white/10 bg-black/30 p-4">
            <p className="m-0 text-[10px] uppercase tracking-widest text-zinc-500">Keyword map</p>
            <p className="mt-1 text-2xl font-black text-white">{keywordCount}</p>
            <p className="mt-1 text-xs text-zinc-400">{marketingMetadata.keywordClusters.length} intent clusters</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-black/30 p-4">
            <p className="m-0 text-[10px] uppercase tracking-widest text-zinc-500">Search database</p>
            <p className="mt-1 text-2xl font-black text-white">{SEARCH_INTELLIGENCE_TERM_COUNT}</p>
            <p className="mt-1 text-xs text-zinc-400">Unique research terms</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-black/30 p-4">
            <p className="m-0 text-[10px] uppercase tracking-widest text-zinc-500">Audience routes</p>
            <p className="mt-1 text-2xl font-black text-white">{marketingMetadata.audiences.length}</p>
            <p className="mt-1 text-xs text-zinc-400">Each points to a relevant page</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-black/30 p-4">
            <p className="m-0 text-[10px] uppercase tracking-widest text-zinc-500">Search channels</p>
            <p className="mt-1 text-2xl font-black text-white">{searchIntelligence.platforms.length}</p>
            <p className="mt-1 text-xs text-zinc-400">Platform-native language maps</p>
          </div>
          <div className="rounded-xl border border-emerald-400/20 bg-emerald-500/[0.06] p-4">
            <p className="m-0 flex items-center gap-1 text-[10px] uppercase tracking-widest text-emerald-300">
              <ShieldCheck size={12} /> Publishing gate
            </p>
            <p className="mt-2 text-sm font-bold text-emerald-50">Founder approval required</p>
            <p className="mt-1 text-xs text-emerald-100/60">No autonomous public posting or ad spend</p>
          </div>
        </div>

        <MarketingFunnelDashboard getHeaders={getHeaders} />

        <GlobalSearchIntelligencePanel />

        <MarketingIntelligenceDashboard getHeaders={getHeaders} />

        <div className="grid gap-5 xl:grid-cols-[1.2fr_0.8fr]">
          <article className="rounded-xl border border-amber-400/20 bg-amber-500/[0.05] p-5">
            <h3 className="m-0 flex items-center gap-2 text-sm font-black uppercase tracking-widest text-amber-200">
              <FileJson size={17} aria-hidden="true" /> PDF decision translated into action
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-zinc-300">
              The supplied comparison favors Mega when fully managed acquisition is the priority and
              Ryze when founder control and experimentation matter more. ClearPath already owns a direct
              Social OS, so the lowest-risk next move is a measured pilot in that system—not an immediate
              full-service migration.
            </p>
            <ul className="mt-4 space-y-2 text-sm text-zinc-300">
              <li className="flex gap-2">
                <CheckCircle2 className="mt-0.5 shrink-0 text-emerald-400" size={15} />
                Keep analytics, creative ownership, and approval with ClearPath.
              </li>
              <li className="flex gap-2">
                <CheckCircle2 className="mt-0.5 shrink-0 text-emerald-400" size={15} />
                Test organic messages before buying reach.
              </li>
              <li className="flex gap-2">
                <CheckCircle2 className="mt-0.5 shrink-0 text-emerald-400" size={15} />
                Evaluate Mega later for a tightly scoped SEO or Google/Meta paid-media experiment.
              </li>
            </ul>
          </article>

          <article className="rounded-xl border border-cyan-400/20 bg-cyan-500/[0.05] p-5">
            <h3 className="m-0 flex items-center gap-2 text-sm font-black uppercase tracking-widest text-cyan-200">
              <Globe2 size={17} aria-hidden="true" /> Distribution console
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-zinc-300">
              The existing publisher supports a broad channel catalog and packages drafts when a network
              is not credentialed. Connect only accounts ClearPath owns.
            </p>
            {socialOsUrl ? (
              <a
                href={socialOsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-cyan-400 px-4 py-2 text-xs font-black uppercase tracking-wider text-black hover:bg-cyan-300"
              >
                Open ClearPath Social OS <ExternalLink size={13} />
              </a>
            ) : (
              <p className="mt-4 rounded-lg border border-amber-400/25 bg-black/30 px-3 py-2 text-xs text-amber-100">
                Publisher URL not configured. Set <span className="font-mono">SOCIAL_OS_PUBLIC_URL</span>{' '}
                and <span className="font-mono">VITE_SOCIAL_OS_PUBLIC_URL</span> on the dedicated host.
              </p>
            )}
          </article>
        </div>

        <div>
          <div className="mb-3 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <div>
              <h3 className="m-0 flex items-center gap-2 text-sm font-black uppercase tracking-widest text-white">
                <Search size={17} className="text-fuchsia-300" /> Keyword and metadata file
              </h3>
              <p className="mt-1 text-xs text-zinc-500">
                Search by phrase, cluster, or intent. The JSON download is the source file for SEO,
                campaign briefs, and platform descriptions.
              </p>
            </div>
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search keywords…"
              aria-label="Search marketing keywords"
              className="w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-sm text-white outline-none placeholder:text-zinc-600 focus:border-fuchsia-400/50 md:max-w-xs"
            />
          </div>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {filteredClusters.map((cluster: KeywordCluster) => (
              <article key={cluster.id} className="rounded-xl border border-white/10 bg-black/25 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h4 className="m-0 text-sm font-black capitalize text-zinc-100">
                      {cluster.id.replace(/-/g, ' ')}
                    </h4>
                    <p className="mt-1 text-[10px] uppercase tracking-wider text-fuchsia-300">
                      {cluster.intent}
                    </p>
                  </div>
                  <a
                    href={cluster.destination}
                    className="rounded border border-white/10 px-2 py-1 font-mono text-[10px] text-cyan-300 hover:bg-white/5"
                  >
                    {cluster.destination}
                  </a>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {cluster.keywords.map((keyword) => (
                    <span
                      key={keyword}
                      className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-1 text-[11px] text-zinc-300"
                    >
                      {keyword}
                    </span>
                  ))}
                </div>
              </article>
            ))}
          </div>
          {filteredClusters.length === 0 && (
            <p className="rounded-xl border border-white/10 bg-black/20 p-5 text-sm text-zinc-500">
              No keyword matches “{query}”.
            </p>
          )}
        </div>

        <div>
          <h3 className="m-0 flex items-center gap-2 text-sm font-black uppercase tracking-widest text-white">
            <BarChart3 size={17} className="text-cyan-300" /> Controlled rollout
          </h3>
          <div className="mt-3 grid gap-3 lg:grid-cols-4">
            {ROLLOUT.map((item) => (
              <article key={item.phase} className="rounded-xl border border-white/10 bg-black/25 p-4">
                <p className="m-0 text-xs font-black uppercase tracking-wider text-cyan-300">{item.phase}</p>
                <p className="mt-2 text-sm leading-relaxed text-zinc-200">{item.action}</p>
                <p className="mt-3 border-t border-white/10 pt-3 text-xs leading-relaxed text-zinc-500">
                  Gate: {item.gate}
                </p>
              </article>
            ))}
          </div>
        </div>

        <div>
          <h3 className="m-0 text-sm font-black uppercase tracking-widest text-white">Vendor decision matrix</h3>
          <div className="mt-3 overflow-x-auto rounded-xl border border-white/10">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-black/45 text-[10px] uppercase tracking-widest text-zinc-500">
                <tr>
                  <th className="px-4 py-3">Platform</th>
                  <th className="px-4 py-3">Best fit</th>
                  <th className="px-4 py-3">ClearPath decision</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {marketingMetadata.distribution.vendorNotes.map((vendor) => (
                  <tr key={vendor.name} className="bg-black/20 align-top">
                    <td className="px-4 py-3 font-bold text-white">
                      <a
                        href={VENDOR_LINKS[vendor.name]}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 hover:text-cyan-300"
                      >
                        {vendor.name} <ExternalLink size={12} />
                      </a>
                    </td>
                    <td className="px-4 py-3 text-zinc-300">{vendor.fit}</td>
                    <td className="px-4 py-3 text-zinc-400">{vendor.decision}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-zinc-600">
            Vendor features and prices change. Verify the linked official pages before approving a subscription or ad spend.
          </p>
        </div>

        <div className="rounded-xl border border-fuchsia-400/20 bg-fuchsia-500/[0.04] p-5">
          <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
            <div>
              <h3 className="m-0 flex items-center gap-2 text-sm font-black uppercase tracking-widest text-fuchsia-200">
                <Globe2 size={17} aria-hidden="true" /> Metricool competitor catalog
              </h3>
              <p className="mt-2 max-w-3xl text-sm leading-relaxed text-zinc-300">
                {chartPlatformCompetitors.competitors.length} charting and terminal brands ClearPath tracks for SEO and
                founder recon. Metricool itself tracks each brand&apos;s <strong className="font-bold text-zinc-100">public social accounts</strong>{' '}
                (Facebook Page, Instagram pro, YouTube where supported) — not the desktop app name. Starter plan: up to{' '}
                {chartPlatformCompetitors.metricool.paidPlanLimitPerNetwork} competitors per network; the five starters
                below are a sensible first batch, not a hard cap.
              </p>
              <p className="mt-2 text-xs text-zinc-500">
                Live site guide:{' '}
                <a href="/guides/charting-platform-landscape" className="text-cyan-300 underline">
                  /guides/charting-platform-landscape
                </a>
                · Public JSON:{' '}
                <a href="/api/marketing/chart-competitors" className="text-cyan-300 underline">
                  /api/marketing/chart-competitors
                </a>
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <button
                type="button"
                onClick={() => saveJson('clearpath-chart-platform-competitors.json', chartPlatformCompetitors)}
                className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-xs font-black uppercase tracking-wider text-white hover:border-fuchsia-400/40"
              >
                <Download size={14} /> Download JSON
              </button>
              <a
                href={chartPlatformCompetitors.metricool.competitorsHelpUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-lg bg-fuchsia-400 px-3 py-2 text-xs font-black uppercase tracking-wider text-black hover:bg-fuchsia-300"
              >
                Metricool help <ExternalLink size={13} />
              </a>
            </div>
          </div>
          <p className="mt-4 text-[10px] font-black uppercase tracking-widest text-zinc-500">Free-plan starter set</p>
          <ul className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {chartPlatformCompetitors.metricool.freePlanStarterIds.map((id) => {
              const row = chartPlatformCompetitors.competitors.find((c) => c.id === id);
              if (!row) return null;
              return (
                <li key={id} className="rounded-lg border border-white/10 bg-black/25 px-3 py-2 text-xs">
                  <a href={row.website} target="_blank" rel="noopener noreferrer" className="font-bold text-white hover:text-cyan-300">
                    {row.name}
                  </a>
                  <p className="m-0 mt-1 text-zinc-500">{row.focus}</p>
                </li>
              );
            })}
          </ul>
        </div>

        <footer className="rounded-xl border border-rose-400/20 bg-rose-500/[0.05] px-4 py-3 text-xs leading-relaxed text-rose-100/80">
          <strong className="text-rose-100">Claims guardrail:</strong>{' '}
          {marketingMetadata.brand.requiredDisclaimer} Never publish{' '}
          {marketingMetadata.brand.prohibitedClaims.join(', ').toLowerCase()}.
        </footer>
      </div>
    </section>
  );
}
