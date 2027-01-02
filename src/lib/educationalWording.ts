/** Educational terminology for customer-facing generated content. */
export const EDUCATIONAL_WORDING_RULE =
  'ClearPath is an educational platform. Never use the words "signal" or "signals" (or inflections such as "signaling") in customer-facing text. Use natural educational wording such as "formation", "update", or "alert", depending on context. Refer to the MACD smoothing line as the "smoothed average". Do not add trading instructions or recommendations.';

function matchCase(original: string, replacement: string): string {
  if (original.length > 1 && original === original.toUpperCase()) return replacement.toUpperCase();
  if (original[0] === original[0].toUpperCase()) {
    return replacement[0].toUpperCase() + replacement.slice(1);
  }
  return replacement;
}

/** Preserve URLs, email addresses, and technical identifiers. */
const PROTECTED = /(https?:\/\/[^\s<>"')\]]+|www\.[^\s<>"')\]]+|[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,})/gi;

function rewriteProse(text: string): string {
  let out = text.replace(
    /\b(not|never|no)\s+(?:(a|an)\s+)?(?:(trade|trading|broker)\s+)?signals?\b/gi,
    (match, negation: string, article: string | undefined, kind: string | undefined) => {
      const plural = /signals$/i.test(match);
      const noun = plural ? 'recommendations' : 'recommendation';
      return [negation, article, kind, noun].filter(Boolean).join(' ');
    },
  );

  out = out.replace(/\bsignal(?:s)?([\s-]+)(line|lines|ema|ma|cross|crosses|crossing|crossover|crossovers)\b/gi,
    (_match, separator: string, suffix: string, offset: number, whole: string) => {
      const original = whole.slice(offset, offset + 6);
      const noun = suffix.toLowerCase();
      let replacement: string;
      if (noun === 'line' || noun === 'lines') {
        replacement = noun === 'lines' ? 'smoothed averages' : 'smoothed average';
      } else {
        replacement = `smoothed${separator}average${separator}${suffix}`;
      }
      return matchCase(original, replacement);
    });

  out = out.replace(/\bsignal\s+(?:service|services|provider|providers)\b/gi, (match) =>
    matchCase(match, /s$/i.test(match) ? 'trading recommendation services' : 'trading recommendation service'));

  // Verb usage: "the curve signals expansion", "can signal a reversal".
  out = out.replace(
    /\b(can|could|may|might|will|would|should|often|usually|typically|to|does|did|don't|doesn't)\s+signal\b/gi,
    (_match, prefix: string) => `${prefix} indicate`,
  );
  out = out.replace(
    /\b(it|this|that|which|price|curve|index|crossover|pattern|formation|market|indicator|divergence|cross)\s+signals\s+(?=(?:a|an|the|that|strong|weak|potential|possible|increasing|decreasing|improving|expansion|growth|fear|reversal|continuation)\b)/gi,
    (_match, subject: string) => `${subject} indicates `,
  );

  return out.replace(
    /(^|[^A-Za-z0-9_./])(signals|signal|signaled|signalled|signaling|signalling)(?=$|[^A-Za-z0-9_])/gi,
    (match, before: string, word: string, offset: number, whole: string) => {
      const after = whole.slice(offset + match.length);
      // Leave path segments and query parameters intact.
      if (/^(?:\/[A-Za-z0-9_./-]+|\?[A-Za-z0-9_-]+=|=)/.test(after)) return match;
      const lower = word.toLowerCase();
      let replacement = 'formation';
      if (lower === 'signals') replacement = 'formations';
      else if (lower === 'signaled' || lower === 'signalled') replacement = 'indicated';
      else if (lower === 'signaling' || lower === 'signalling') replacement = 'indicating';
      return before + matchCase(word, replacement);
    },
  );
}

export function educationalWording(text: string): string {
  if (!text || !/signal/i.test(text)) return text;
  return text
    .split(PROTECTED)
    .map((part, index) => (index % 2 === 1 ? part : rewriteProse(part)))
    .join('');
}

/** Rewrite displayed labels in Pine Script while preserving executable identifiers. */
export function educationalPineLabels(source: string): string {
  if (!source || !/signal/i.test(source)) return source;
  return source.replace(
    /(\b(?:title|text|message|tooltip)\s*=\s*)(["'])((?:\\.|(?!\2)[^\\\r\n])*)\2|\b(indicator|strategy)\s*\(\s*(["'])((?:\\.|(?!\5)[^\\\r\n])*)\5/g,
    (match, prefix, quote, value, fn, fnQuote, fnValue) => {
      if (fn) return `${fn}(${fnQuote}${educationalWording(fnValue)}${fnQuote}`;
      return `${prefix}${quote}${educationalWording(value)}${quote}`;
    },
  );
}

export function educationalGeneratedText(text: string): string {
  if (!text || !/signal/i.test(text)) return text;
  return text
    .split(/(```[\s\S]*?(?:```|$))/g)
    .map((part, index) => {
      if (index % 2 === 1) return educationalPineLabels(part);
      if (/^\s*\/\/@version\s*=/i.test(part)) return educationalPineLabels(part);
      return part
        .split(/(`[^`\n]*`)/g)
        .map((piece, i) => (i % 2 === 1 ? piece : educationalWording(piece)))
        .join('');
    })
    .join('');
}

export function educationalHtml(html: string): string {
  if (!html || !/signal/i.test(html)) return html;
  return html.replace(
    /<!--[\s\S]*?-->|<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>|<[^>]+>|[^<]+/gi,
    (part) => {
      if (part.startsWith('<!--')) return part;
      if (/^<(?:script|style)\b/i.test(part)) {
        if (/^<script\b[^>]*type\s*=\s*["']application\/ld\+json["']/i.test(part)) {
          return part.replace(/^(<script\b[^>]*>)([\s\S]*)(<\/script\s*>)$/i, (full, open, body, close) => {
            try {
              const parsed = JSON.parse(body);
              return open + JSON.stringify(educationalData(parsed)).replace(/</g, '\\u003c') + close;
            } catch {
              return full;
            }
          });
        }
        return part;
      }
      if (part.startsWith('<')) {
        return part.replace(
          /(\s(?:alt|title|aria-label|placeholder)\s*=\s*)(["'])(.*?)\2/gi,
          (_m, prefix: string, quote: string, value: string) => prefix + quote + educationalWording(value) + quote,
        ).replace(/^<meta\b[^>]*>/i, (meta) => {
          if (!/\b(?:name|property)\s*=\s*["'](?:description|keywords|og:title|og:description|twitter:title|twitter:description)["']/i.test(meta)) return meta;
          return meta.replace(/(\scontent\s*=\s*)(["'])(.*?)\2/i,
            (_m, prefix: string, quote: string, value: string) => prefix + quote + educationalWording(value) + quote);
        });
      }
      return educationalWording(part);
    },
  );
}

const DISPLAY_FIELDS = new Set([
  'name', 'title', 'headline', 'description', 'summary', 'text', 'body', 'caption',
  'hook', 'voiceover', 'question', 'answer', 'message', 'subtitle',
  'executiveSummary', 'audienceIntent', 'contentOutline', 'measurementPlan',
  'claimReview', 'ideas', 'rationale',
]);

/** Normalize every text value in a generated marketing plan, preserving its keys. */
export function educationalGeneratedData<T>(value: T): T {
  if (typeof value === 'string') return educationalGeneratedText(value) as T;
  if (Array.isArray(value)) return value.map((item) => educationalGeneratedData(item)) as T;
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, educationalGeneratedData(item)]),
    ) as T;
  }
  return value;
}

/** Normalize display fields without changing object keys, identifiers, or links. */
export function educationalData<T>(value: T, display = false): T {
  if (typeof value === 'string') {
    return (display ? educationalGeneratedText(value) : value) as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => educationalData(item, display)) as T;
  }
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        educationalData(item, DISPLAY_FIELDS.has(key) || (display && typeof item === 'object' && item !== null)),
      ]),
    ) as T;
  }
  return value;
}
