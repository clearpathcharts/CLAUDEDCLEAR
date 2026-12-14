import React, { useEffect, useMemo, useState } from 'react';
import { ChartSymbolSearch } from './charts/ChartSymbolSearch';
import { ChartBackgroundToggle } from './charts/ChartBackgroundToggle';
import { LightweightCandles } from './charts/LightweightCandles';
import { resolveMarketAsset } from '../constants/marketAssets';
import {
  DEFAULT_MARKET_SYMBOLS,
  desktopStackedMarketChartHeight,
  mobileStackedMarketChartHeight,
} from '../constants/chartLayout';
import {
  NARROW_CHART_MQ,
  SHORT_CHART_MQ,
  isNarrowChartViewport,
  isShortChartViewport,
} from '../lib/charts/chartOverlayPrefs';
import { TimeframeMenu } from './charts/TimeframeMenu';
import { themeProfiles, type ThemeProfileId } from '../lib/theme/profiles';

/** Same key the desks and Auth use, so a signed-in /ui choice still paints here. */
const PROFILE_STORAGE_KEY = 'clearpath_current_profile_id';

function readStoredProfile(): ThemeProfileId {
  try {
    const saved = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (saved && saved in themeProfiles) return saved as ThemeProfileId;
  } catch {
    /* storage blocked — fall through to the default */
  }
  return 'calm_focus';
}

export default function PublicLiveChart() {
  const [symbol, setSymbol] = useState<string>(DEFAULT_MARKET_SYMBOLS[0]);
  const [timeframe, setTimeframe] = useState<string>('1h');
  const [bodyHeight, setBodyHeight] = useState(720);
  const [narrow, setNarrow] = useState(() => isNarrowChartViewport());
  const [shortViewport, setShortViewport] = useState(() => isShortChartViewport());
  // Front page no longer mounts the neuro profile grid — profile comes from
  // storage (or calm_focus). Full picker lives on signed-in desks / UI Modes.
  const [profileId] = useState<ThemeProfileId>(readStoredProfile);

  const asset = useMemo(() => resolveMarketAsset(symbol), [symbol]);
  const assetName = asset.label.toUpperCase() === symbol.toUpperCase() ? '' : asset.label;

  useEffect(() => {
    const measure = () => {
      const phone = isNarrowChartViewport();
      const short = isShortChartViewport();
      // Height can still follow visualViewport for fill math; chrome mode does not.
      const vh =
        (typeof window !== 'undefined' && window.visualViewport?.height) ||
        (typeof window !== 'undefined' ? window.innerHeight : 720);
      setShortViewport(short);
      if (phone) {
        const reserved = short ? 56 : 140;
        setBodyHeight(Math.max(mobileStackedMarketChartHeight(vh), vh - reserved));
      } else {
        setBodyHeight(desktopStackedMarketChartHeight(vh, 160));
      }
      setNarrow(phone);
    };
    measure();
    window.addEventListener('resize', measure);
    window.addEventListener('orientationchange', measure);
    window.visualViewport?.addEventListener('resize', measure);
    const narrowMq = typeof window.matchMedia === 'function' ? window.matchMedia(NARROW_CHART_MQ) : null;
    const shortMq = typeof window.matchMedia === 'function' ? window.matchMedia(SHORT_CHART_MQ) : null;
    narrowMq?.addEventListener('change', measure);
    shortMq?.addEventListener('change', measure);
    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('orientationchange', measure);
      window.visualViewport?.removeEventListener('resize', measure);
      narrowMq?.removeEventListener('change', measure);
      shortMq?.removeEventListener('change', measure);
    };
  }, []);

  const chrome = (
    <>
      <ChartSymbolSearch
        compact={narrow}
        showActiveSymbol={!shortViewport}
        placeholder="Search AAPL, EURUSD, XAUUSD…"
        activeSymbol={symbol}
        onSubmit={(raw) => setSymbol(resolveMarketAsset(raw).value)}
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <TimeframeMenu compact={narrow || shortViewport} value={timeframe} onChange={setTimeframe} />
      </div>
      {/* Mobile-only: desktop keeps a single picker inside the chart toolbar. */}
      {narrow || shortViewport ? (
        <ChartBackgroundToggle compact={narrow || shortViewport} />
      ) : null}
    </>
  );

  return (
    <section
      id="public-chart"
      className="relative w-full px-1.5 sm:px-4 pb-6 sm:pb-10 z-20 scroll-mt-14 md:scroll-mt-28"
      aria-labelledby="public-chart-heading"
      data-mobile-chart-first={narrow ? 'true' : 'false'}
      data-short-viewport={shortViewport ? 'true' : 'false'}
    >
      <div className="w-full rounded-[16px] sm:rounded-[22px] overflow-hidden border border-white/15 bg-black/80 shadow-[0_0_40px_rgba(0,255,255,0.08)]">
        <div className="px-2 sm:px-5 pt-2 sm:pt-4 pb-1.5 sm:pb-3 border-b border-white/10 space-y-1.5 sm:space-y-3">
          <h2 id="public-chart-heading" className="sr-only">
            {`Live chart — ${symbol}${assetName ? ` (${assetName})` : ''}, ${timeframe} timeframe. Search any market.`}
          </h2>
          {shortViewport ? (
            <details className="rounded-md border border-white/10 bg-black/50" data-public-chart-controls="">
              <summary
                className="cursor-pointer px-2 py-1.5 text-[10px] font-black uppercase tracking-wider text-zinc-300"
                data-public-chart-title=""
              >
                <span className="text-white">{symbol}</span>
                <span className="mx-1.5 text-[#7FE9FF]">{timeframe}</span>
                · search · appearance
              </summary>
              <div className="space-y-1.5 px-2 pb-2">{chrome}</div>
            </details>
          ) : (
            <>
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1" data-public-chart-title="">
                <span className="text-2xl sm:text-4xl font-black uppercase leading-none tracking-tight text-white">
                  {symbol}
                </span>
                <span className="rounded-md border border-[#00E5FF]/45 bg-[#00E5FF]/10 px-2 py-0.5 font-mono text-[11px] sm:text-sm font-black uppercase tracking-wider text-[#7FE9FF]">
                  {timeframe}
                </span>
                {assetName ? (
                  <span className="text-xs sm:text-base font-semibold text-zinc-400">{assetName}</span>
                ) : null}
              </div>
              {chrome}
            </>
          )}
        </div>

        <div
          className={`relative w-full ${narrow ? (shortViewport ? 'min-h-[70dvh]' : 'min-h-[55vh]') : 'min-h-[85vh]'}`}
          style={{
            height: shortViewport
              ? `max(70dvh, ${bodyHeight}px)`
              : narrow
                ? `max(55vh, ${bodyHeight}px)`
                : `max(85vh, ${bodyHeight}px)`,
          }}
          data-public-chart-plot=""
        >
          <LightweightCandles
            symbol={symbol}
            profileId={profileId}
            timeframe={timeframe}
            height={bodyHeight}
            fillParent
            hideChartToolbar={narrow}
          />
        </div>
      </div>
    </section>
  );
}
