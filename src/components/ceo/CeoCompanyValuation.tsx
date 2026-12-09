import React from 'react';
import {
  VALUATION_DISCLAIMER,
  computeAllValuations,
  formatUsd,
  primaryValuation,
} from '../../content/companyValuation';

/** Founder-only illustrative SaaS worth panel for the CEO Dashboard. */
export default function CeoCompanyValuation() {
  const primary = primaryValuation();
  const rows = computeAllValuations();

  return (
    <section
      data-ceo-company-valuation
      className="mb-8 rounded-2xl border border-cyan-400/30 bg-black/70 p-5"
      aria-labelledby="ceo-valuation-heading"
    >
      <h2
        id="ceo-valuation-heading"
        className="m-0 text-sm font-black uppercase tracking-[0.18em] text-cyan-200"
      >
        Company worth (illustrative)
      </h2>
      <p className="mt-2 mb-4 max-w-3xl text-sm leading-relaxed text-zinc-300">
        Primary base-case equity value:{' '}
        <strong className="text-white">{formatUsd(primary.equityValueUsd)}</strong>
        {' · '}
        forward ARR {formatUsd(primary.arrUsd)} × {primary.scenario.arrMultiple}x ·{' '}
        {primary.scenario.payingMembers.toLocaleString()} paying members assumed.
      </p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[28rem] border-collapse text-left text-xs text-zinc-300">
          <thead>
            <tr className="border-b border-white/10 text-[10px] uppercase tracking-widest text-zinc-500">
              <th className="py-2 pr-3 font-bold">Scenario</th>
              <th className="py-2 pr-3 font-bold">Members</th>
              <th className="py-2 pr-3 font-bold">ARR</th>
              <th className="py-2 pr-3 font-bold">Multiple</th>
              <th className="py-2 font-bold">Equity value</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.scenario.id} className="border-b border-white/5">
                <td className="py-2 pr-3 font-semibold text-white">{row.scenario.label}</td>
                <td className="py-2 pr-3 tabular-nums">{row.scenario.payingMembers.toLocaleString()}</td>
                <td className="py-2 pr-3 tabular-nums">{formatUsd(row.arrUsd)}</td>
                <td className="py-2 pr-3 tabular-nums">{row.scenario.arrMultiple}x</td>
                <td className="py-2 tabular-nums text-cyan-200">{formatUsd(row.equityValueUsd)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 mb-0 text-[11px] leading-relaxed text-zinc-500">{VALUATION_DISCLAIMER}</p>
    </section>
  );
}
