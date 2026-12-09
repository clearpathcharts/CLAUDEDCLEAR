/**
 * Optional Google Analytics 4 (gtag) injector for conversion measurement.
 * Set GA_MEASUREMENT_ID=G-XXXXXXXX on Cloud Run. Empty / "0" / "disabled" skips injection.
 * Complements Metricool (METRICOOL_WEB_TRACKER_HASH) — Foresight-style audits look for GA4.
 */

const GA_ID_RE = /^G-[A-Z0-9]+$/i;

export function resolveGaMeasurementId(): string | null {
  const raw = (process.env.GA_MEASUREMENT_ID ?? '').trim();
  if (!raw || raw === '0' || raw.toLowerCase() === 'disabled') return null;
  if (!GA_ID_RE.test(raw)) return null;
  return raw.toUpperCase();
}

export function injectGaWebTracker(html: string, cspNonce?: string): string {
  const id = resolveGaMeasurementId();
  if (!id || !html.includes('</head>')) return html;

  const safeNonce = (cspNonce || '').replace(/[^A-Za-z0-9+/=_-]/g, '');
  const nonceAttr = safeNonce ? ` nonce="${safeNonce}"` : '';
  const snippet = [
    `<script${nonceAttr} async src="https://www.googletagmanager.com/gtag/js?id=${id}"></script>`,
    `<script${nonceAttr}>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config',${JSON.stringify(id)},{anonymize_ip:true});</script>`,
  ].join('\n');

  return html.replace('</head>', `${snippet}\n</head>`);
}
