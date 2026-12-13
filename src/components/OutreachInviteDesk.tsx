import React, { useCallback, useEffect, useState } from 'react';
import { Mail, Pause, Play, RefreshCw, ShieldAlert, Square } from 'lucide-react';

type OutreachStatus = {
  ok: boolean;
  safeByDefault: boolean;
  investorExclusionNote: string;
  counts: {
    total: number;
    eligible: number;
    excludedInvestor: number;
    skippedNoEmail: number;
    step1Sent: number;
    step2Sent: number;
    failed: number;
    unsubscribed: number;
    queued: number;
    sentTotal: number;
  };
  config: {
    sendingEnabled: boolean;
    paused: boolean;
    copyApproved: boolean;
    updatedAt: string;
  };
  copyApprovedInFile: boolean;
  smtpConfigured: boolean;
  postalAddressConfigured: boolean;
  fromAddress: string;
  cronSecretConfigured: boolean;
  preview: {
    step1: { subject: string; text: string };
    step2: { subject: string; text: string };
  };
  excludedInvestors: Array<{ organization: string; email: string | null; reason: string | null }>;
};

export default function OutreachInviteDesk({
  getHeaders,
}: {
  getHeaders: () => Promise<Record<string, string>>;
}) {
  const [status, setStatus] = useState<OutreachStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const headers = await getHeaders();
      const res = await fetch('/api/admin/outreach/status', {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: '{}',
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body?.message || body?.error || `HTTP ${res.status}`);
      setStatus(body as OutreachStatus);
    } catch (e: any) {
      setError(e?.message || 'Could not load outreach status.');
    } finally {
      setLoading(false);
    }
  }, [getHeaders]);

  useEffect(() => {
    void load();
  }, [load]);

  const patchConfig = async (patch: Record<string, unknown>) => {
    setBusy(true);
    setMsg(null);
    setError(null);
    try {
      const headers = await getHeaders();
      const res = await fetch('/api/admin/outreach/config', {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body?.message || body?.error || `HTTP ${res.status}`);
      setMsg(
        patch.sendingEnabled === true
          ? 'Live sending ENABLED. Cron will send for real on the next Mon/Sat 09:00 America/Los_Angeles window.'
          : patch.sendingEnabled === false
            ? 'Live sending DISABLED (safe default).'
            : patch.paused === true
              ? 'Outreach paused.'
              : patch.paused === false
                ? 'Outreach unpaused.'
                : 'Config updated.'
      );
      await load();
    } catch (e: any) {
      setError(e?.message || 'Config update failed.');
    } finally {
      setBusy(false);
    }
  };

  const runDryRun = async () => {
    setBusy(true);
    setMsg(null);
    setError(null);
    try {
      const headers = await getHeaders();
      const res = await fetch('/api/admin/outreach/dry-run', {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ limit: 5 }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body?.message || body?.error || `HTTP ${res.status}`);
      setMsg(`Dry-run OK (no SMTP). ${body.message || ''}`);
    } catch (e: any) {
      setError(e?.message || 'Dry-run failed.');
    } finally {
      setBusy(false);
    }
  };

  const c = status?.counts;
  const cfg = status?.config;

  return (
    <section
      data-ceo-outreach-invite
      className="mb-8 rounded-xl border border-[#00E5FF]/25 bg-zinc-950/80 p-5 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="m-0 flex items-center gap-2 text-sm font-black uppercase tracking-widest text-[#00E5FF]">
            <Mail size={16} aria-hidden="true" />
            Partnership invite sequence
          </h2>
          <p className="mt-2 mb-0 text-xs text-zinc-400 max-w-3xl leading-relaxed">
            Monday invitation + Saturday follow-up to B2B prospects. Safe by default: dry-run until you
            approve <span className="font-mono text-zinc-200">outreach/email-drafts.md</span> and enable
            sending. Cron is GitHub Actions (not Cloud Scheduler); Cloud Run may scale to zero.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading || busy}
          className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-zinc-600 text-zinc-200 text-xs font-mono uppercase tracking-widest hover:bg-zinc-900 disabled:opacity-50"
        >
          <RefreshCw size={14} aria-hidden="true" />
          {loading ? 'Loading…' : 'Refresh'}
        </button>
      </div>

      <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-3 text-xs text-amber-50 leading-relaxed">
        <div className="flex items-start gap-2">
          <ShieldAlert size={16} className="shrink-0 mt-0.5" aria-hidden="true" />
          <p className="m-0">
            <strong className="text-amber-100">Investor rows never emailed.</strong>{' '}
            {status?.investorExclusionNote ||
              'Rows tagged investor or investor/venture/accelerator orgs are marked excluded: investor pending securities-lawyer review.'}
          </p>
        </div>
      </div>

      {error ? (
        <p className="m-0 text-sm font-mono text-red-200 bg-red-950/40 border border-red-500/40 rounded-lg px-3 py-2">
          {error}
        </p>
      ) : null}
      {msg ? (
        <p className="m-0 text-sm font-mono text-emerald-100 bg-emerald-950/30 border border-emerald-500/30 rounded-lg px-3 py-2 whitespace-pre-wrap">
          {msg}
        </p>
      ) : null}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          ['List (eligible)', c?.eligible ?? '—'],
          ['Excluded investors', c?.excludedInvestor ?? '—'],
          ['Step 1 sent', c?.step1Sent ?? 0],
          ['Step 2 sent', c?.step2Sent ?? 0],
        ].map(([label, value]) => (
          <div key={String(label)} className="rounded-lg border border-zinc-800 bg-black/40 px-3 py-3">
            <div className="text-[10px] uppercase tracking-widest text-zinc-500 font-mono">{label}</div>
            <div className="text-xl font-black text-white mt-1">{value}</div>
          </div>
        ))}
      </div>

      <div className="grid md:grid-cols-2 gap-3 text-xs font-mono text-zinc-300">
        <div className="rounded-lg border border-zinc-800 px-3 py-3 space-y-1">
          <div>
            Sending:{' '}
            <span className={cfg?.sendingEnabled ? 'text-red-300' : 'text-emerald-300'}>
              {cfg?.sendingEnabled ? 'ENABLED (live)' : 'DISABLED (dry-run)'}
            </span>
          </div>
          <div>
            Paused: <span className="text-zinc-100">{cfg?.paused ? 'yes' : 'no'}</span>
          </div>
          <div>
            Copy approved (dashboard):{' '}
            <span className="text-zinc-100">{cfg?.copyApproved ? 'yes' : 'no'}</span>
          </div>
          <div>
            Copy file flag: <span className="text-zinc-100">{status?.copyApprovedInFile ? 'true' : 'false'}</span>
          </div>
        </div>
        <div className="rounded-lg border border-zinc-800 px-3 py-3 space-y-1">
          <div>SMTP: {status?.smtpConfigured ? 'configured' : 'missing SMTP_*'}</div>
          <div>Postal address: {status?.postalAddressConfigured ? 'set' : 'OUTREACH_POSTAL_ADDRESS unset'}</div>
          <div>Cron secret: {status?.cronSecretConfigured ? 'set' : 'OUTREACH_CRON_SECRET unset'}</div>
          <div className="truncate">From: {status?.fromAddress || '—'}</div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => void runDryRun()}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#00E5FF]/40 bg-[#00E5FF]/10 text-[#00E5FF] text-xs font-mono uppercase tracking-widest hover:bg-[#00E5FF]/20 disabled:opacity-50"
        >
          <Play size={14} aria-hidden="true" />
          Dry-run (5)
        </button>
        <button
          type="button"
          disabled={busy || cfg?.sendingEnabled === true}
          onClick={() => {
            if (
              !window.confirm(
                'Enable LIVE partnership emails?\n\nOnly after you reviewed outreach/email-drafts.md.\nThis is not legal advice — have counsel review copy.\n\nContinue?'
              )
            ) {
              return;
            }
            void patchConfig({ sendingEnabled: true, copyApproved: true, acknowledgeCopy: true, paused: false });
          }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-red-500/50 bg-red-500/15 text-red-100 text-xs font-mono uppercase tracking-widest hover:bg-red-500/25 disabled:opacity-50"
        >
          Master enable (live)
        </button>
        <button
          type="button"
          disabled={busy || cfg?.sendingEnabled === false}
          onClick={() => void patchConfig({ sendingEnabled: false })}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-zinc-600 text-zinc-100 text-xs font-mono uppercase tracking-widest hover:bg-zinc-900 disabled:opacity-50"
        >
          Disable sending
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void patchConfig({ paused: true, sendingEnabled: false })}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-100 text-xs font-mono uppercase tracking-widest hover:bg-amber-500/20 disabled:opacity-50"
        >
          <Pause size={14} aria-hidden="true" />
          Stop / pause
        </button>
        <button
          type="button"
          disabled={busy || cfg?.paused === false}
          onClick={() => void patchConfig({ paused: false })}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-zinc-600 text-zinc-100 text-xs font-mono uppercase tracking-widest hover:bg-zinc-900 disabled:opacity-50"
        >
          <Square size={14} aria-hidden="true" />
          Clear pause
        </button>
      </div>

      {status?.preview ? (
        <div className="grid md:grid-cols-2 gap-3">
          {(
            [
              ['Step 1 — Monday', status.preview.step1],
              ['Step 2 — Saturday', status.preview.step2],
            ] as const
          ).map(([title, preview]) => (
            <div key={title} className="rounded-lg border border-zinc-800 bg-black/50 px-3 py-3">
              <div className="text-[10px] uppercase tracking-widest text-zinc-500 font-mono mb-2">{title}</div>
              <div className="text-xs text-[#00E5FF] font-bold mb-2">{preview.subject}</div>
              <pre className="m-0 whitespace-pre-wrap text-[11px] leading-relaxed text-zinc-300 font-mono max-h-56 overflow-auto">
                {preview.text}
              </pre>
            </div>
          ))}
        </div>
      ) : null}

      {status?.excludedInvestors?.length ? (
        <details className="text-xs text-zinc-400">
          <summary className="cursor-pointer text-zinc-300 font-mono uppercase tracking-widest">
            Excluded investors ({status.excludedInvestors.length})
          </summary>
          <ul className="mt-2 space-y-1 pl-4">
            {status.excludedInvestors.map((row) => (
              <li key={row.organization}>
                <span className="text-zinc-200">{row.organization}</span>
                {row.email ? ` · ${row.email}` : ''} — never emailed
              </li>
            ))}
          </ul>
        </details>
      ) : null}

      <p className="m-0 text-[11px] text-zinc-500 leading-relaxed">
        Not legal advice. Have your lawyer review outreach copy before enabling live sends. Env required
        before go-live: SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS, SMTP_FROM or
        OUTREACH_FROM_ADDRESS, OUTREACH_POSTAL_ADDRESS, OUTREACH_CRON_SECRET (also as GitHub Actions
        secret).
      </p>
    </section>
  );
}
