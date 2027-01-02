import React from 'react';
import { PROFESSIONAL_OPINIONS_PATH, PROFESSIONAL_OPINIONS_TITLE } from '../content/professionalOpinionsPublic';

/** Shared footer links — commercial focus: About + Founder + thin Press (+ Plans). */
export default function PublicSiteLinks() {
  const linkClass =
    'text-[#00E5FF] hover:text-white transition-colors text-xs uppercase tracking-widest font-mono';

  return (
    <nav
      className="flex flex-wrap gap-x-4 gap-y-2 justify-center pt-6 border-t border-white/10"
      aria-label="Company and site links"
    >
      <a href="/" className={linkClass}>
        Home
      </a>
      <a href="/plans" className={linkClass}>
        Plans
      </a>
      <a href="/about" className={linkClass}>
        About
      </a>
      <a href="/founder" className={linkClass}>
        Founder
      </a>
      <a href="/press" className={linkClass}>
        Press
      </a>
      <a href={PROFESSIONAL_OPINIONS_PATH} className={linkClass}>
        {PROFESSIONAL_OPINIONS_TITLE}
      </a>
      <a href="/accessibility" className={linkClass}>
        Accessibility
      </a>
      <a
        href="https://www.instagram.com/clearpathtrader"
        className={linkClass}
        rel="noopener noreferrer"
        target="_blank"
      >
        Instagram
      </a>
    </nav>
  );
}
