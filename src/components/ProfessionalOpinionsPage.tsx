import React from 'react';
import { ArrowLeft, MessageSquareQuote } from 'lucide-react';
import SEO from './SEO';
import { SurfBackground } from './SurfBackground';
import PublicSiteLinks from './PublicSiteLinks';
import {
  EXISTING_PUBLICATIONS,
  PROFESSIONAL_OPINIONS,
  PROFESSIONAL_OPINIONS_PATH,
  PROFESSIONAL_OPINIONS_TITLE,
} from '../content/professionalOpinionsPublic';

const CANONICAL = `https://clearpathtrader.com${PROFESSIONAL_OPINIONS_PATH}`;

export default function ProfessionalOpinionsPage() {
  return (
    <div className="min-h-[100dvh] w-full bg-[#050505] text-[#ccc8db] font-sans overflow-x-hidden relative">
      <SEO
        title={`${PROFESSIONAL_OPINIONS_TITLE} — ClearPath Trader`}
        description="Professional opinions and publications about ClearPath Trader. Sarah Weber, LSCSW, is an external professional giving her opinion about the site. No login required."
        canonical={CANONICAL}
      />
      <SurfBackground />

      <nav className="relative z-10 w-full px-4 py-5 md:px-10 flex items-center justify-between border-b border-white/10 bg-black/80 backdrop-blur-xl">
        <a
          href="/"
          className="flex items-center gap-2 text-xs md:text-sm font-black uppercase tracking-widest text-[#00E5FF] hover:text-white transition-colors"
        >
          <ArrowLeft size={16} />
          ClearPath Home
        </a>
        <span className="inline-flex items-center gap-1.5 text-[10px] md:text-xs font-black uppercase tracking-widest text-zinc-400 text-right max-w-[60%]">
          <MessageSquareQuote size={13} className="text-[#FF1493] shrink-0" />
          {PROFESSIONAL_OPINIONS_TITLE}
        </span>
      </nav>

      <main className="relative z-10 max-w-4xl mx-auto px-4 py-12 md:py-16 space-y-12">
        <header className="space-y-4 text-center md:text-left">
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-black text-white tracking-tight" style={{ fontFamily: "'Cinzel', serif" }}>
            {PROFESSIONAL_OPINIONS_TITLE}
          </h1>
          <p className="text-base sm:text-lg text-zinc-400 max-w-2xl">
            External professional opinion about ClearPath Trader. This page is public; no member login is required.
          </p>
        </header>

        <div className="grid gap-10">
          {PROFESSIONAL_OPINIONS.map((opinion) => (
            <article
              key={opinion.id}
              id={opinion.id}
              className="flex flex-col md:flex-row gap-6 md:gap-10 rounded-2xl border border-white/10 bg-black/40 p-6 md:p-8"
            >
              <div className="shrink-0 mx-auto md:mx-0 w-48 md:w-56 aspect-[4/5] overflow-hidden rounded-2xl border-2 border-white/15 shadow-lg bg-black/60">
                <img
                  src={opinion.imageUrl}
                  alt={opinion.photoAlt}
                  width={opinion.photoWidth}
                  height={opinion.photoHeight}
                  className="h-full w-full object-cover object-top"
                />
              </div>
              <div className="space-y-3 text-center md:text-left min-w-0">
                <h2 className="text-2xl md:text-3xl font-black text-white" style={{ fontFamily: "'Cinzel', serif" }}>
                  {opinion.displayName}
                </h2>
                <p className="text-[#00E5FF] font-mono text-xs uppercase tracking-[0.25em]">{opinion.professionalTitle}</p>
                <p className="text-[#FFD700] text-xs font-mono uppercase tracking-widest">{opinion.credentialLine}</p>
                <blockquote
                  data-professional-opinion={opinion.id}
                  className="mt-2 border-l-2 border-[#FFD700]/70 pl-4 sm:pl-5 space-y-3 text-left"
                >
                  <p className="text-sm sm:text-base leading-relaxed text-zinc-200 italic">“{opinion.quote}”</p>
                </blockquote>
                <p className="text-zinc-400 text-sm leading-relaxed">{opinion.disclaimer}</p>
              </div>
            </article>
          ))}
        </div>

        {EXISTING_PUBLICATIONS.length > 0 ? (
          <section className="space-y-4" aria-labelledby="existing-publications-heading">
            <h2 id="existing-publications-heading" className="text-2xl font-black text-white">
              Publications
            </h2>
            <ul className="space-y-2">
              {EXISTING_PUBLICATIONS.map((item) => (
                <li key={item.title}>
                  {item.href ? (
                    <a href={item.href} className="text-[#00E5FF] hover:underline">
                      {item.title}
                    </a>
                  ) : (
                    item.title
                  )}
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <PublicSiteLinks />
      </main>
    </div>
  );
}
