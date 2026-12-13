/**
 * Pure educational arithmetic for ClearPath Free Tools.
 * No market data, no advice — formulas only from caller-supplied numbers.
 */

export type PipLotStyle = 'usd_quote' | 'yen_style' | 'metal';

export interface PipLotInput {
  /** Contract size in units (e.g. 100000 for a standard forex lot, 100 for gold ounces). */
  contractUnits: number;
  /** Pip / point size in price terms (e.g. 0.0001, 0.01). */
  pipSize: number;
  /** How many pips/points of distance to value (user-supplied). */
  pipDistance: number;
  /**
   * Quote price used only when converting a non-account quote into account terms.
   * Leave blank/NaN when the quote currency already matches the account currency.
   */
  quotePrice?: number;
  /** Optional FX conversion factor from quote currency into account currency (user-supplied). */
  accountConversion?: number;
  style?: PipLotStyle;
}

export interface PipLotResult {
  valuePerPipQuote: number;
  valuePerPipAccount: number;
  moveValueAccount: number;
}

/** Value of one pip/point and of a pip-distance move from user inputs. */
export function calculatePipLotValue(input: PipLotInput): PipLotResult | null {
  const units = input.contractUnits;
  const pipSize = input.pipSize;
  const distance = input.pipDistance;
  if (!(units > 0) || !(pipSize > 0) || !(distance >= 0)) return null;

  const valuePerPipQuote = units * pipSize;
  const conversion =
    input.accountConversion != null && isFinite(input.accountConversion) && input.accountConversion > 0
      ? input.accountConversion
      : 1;

  let valuePerPipAccount = valuePerPipQuote * conversion;
  const quote = input.quotePrice;
  // Yen-style / cross: when the quote is not the account currency, divide by the quote price
  // the user supplies (classic textbook conversion). Only applied when quotePrice is positive.
  if (quote != null && isFinite(quote) && quote > 0 && input.style === 'yen_style') {
    valuePerPipAccount = (valuePerPipQuote / quote) * conversion;
  }

  return {
    valuePerPipQuote,
    valuePerPipAccount,
    moveValueAccount: valuePerPipAccount * distance,
  };
}

export interface RiskRewardInput {
  priceA: number;
  priceB: number;
  priceC: number;
}

export interface RiskRewardResult {
  riskDistance: number;
  rewardDistance: number;
  ratio: number;
  /** Win fraction that makes expected R = 0 when wins pay `ratio` and losses cost 1R (fees ignored). */
  breakevenWinRate: number;
}

/** Ratio and breakeven win-rate from three user prices. */
export function calculateRiskReward(input: RiskRewardInput): RiskRewardResult | null {
  const { priceA, priceB, priceC } = input;
  if (![priceA, priceB, priceC].every((x) => isFinite(x))) return null;
  const riskDistance = Math.abs(priceA - priceB);
  const rewardDistance = Math.abs(priceC - priceA);
  if (!(riskDistance > 0)) return null;
  const ratio = rewardDistance / riskDistance;
  const breakevenWinRate = 1 / (1 + ratio);
  return { riskDistance, rewardDistance, ratio, breakevenWinRate };
}

export interface StreakMathInput {
  startingEquity: number;
  /** Fraction of equity at risk per loss trial, e.g. 0.01 for 1%. */
  riskFraction: number;
  /** Win probability in [0, 1]. */
  winRate: number;
  /** Reward multiple in R-units when a trial is a win. */
  winMultipleR: number;
  /** Loss multiple in R-units when a trial is a loss (typically 1). */
  lossMultipleR: number;
  /** Consecutive losses for the compound arithmetic illustration. */
  consecutiveLosses: number;
}

export interface StreakMathResult {
  /** (p × winR) − ((1 − p) × lossR) — arithmetic expectancy in R, not money performance. */
  expectancyR: number;
  /** Equity after N independent fractional losses: E × (1 − f)^N. */
  equityAfterLossStreak: number;
  /** Fractional drawdown 1 − (1 − f)^N. */
  drawdownFraction: number;
  /** (1 − p)^N under an independent Bernoulli assumption (illustrative only). */
  lossStreakProbability: number;
}

/** Hypothetical streak / expectancy arithmetic from user inputs. */
export function calculateStreakMath(input: StreakMathInput): StreakMathResult | null {
  const { startingEquity, riskFraction, winRate, winMultipleR, lossMultipleR, consecutiveLosses } = input;
  if (
    !(startingEquity > 0) ||
    !(riskFraction >= 0 && riskFraction < 1) ||
    !(winRate >= 0 && winRate <= 1) ||
    !isFinite(winMultipleR) ||
    !isFinite(lossMultipleR) ||
    !(consecutiveLosses >= 0) ||
    !Number.isInteger(consecutiveLosses)
  ) {
    return null;
  }

  const expectancyR = winRate * winMultipleR - (1 - winRate) * lossMultipleR;
  const equityAfterLossStreak = startingEquity * Math.pow(1 - riskFraction, consecutiveLosses);
  const drawdownFraction = 1 - Math.pow(1 - riskFraction, consecutiveLosses);
  const lossStreakProbability = Math.pow(1 - winRate, consecutiveLosses);

  return { expectancyR, equityAfterLossStreak, drawdownFraction, lossStreakProbability };
}

export interface SessionWindow {
  id: string;
  label: string;
  /** Inclusive start hour in UTC [0, 23]. */
  openUtcHour: number;
  /** Exclusive end hour in UTC [0, 24]; may wrap past midnight. */
  closeUtcHour: number;
}

/** Approximate OTC session windows used for education (venue-dependent). */
export const APPROX_SESSIONS: readonly SessionWindow[] = [
  { id: 'sydney', label: 'Sydney', openUtcHour: 22, closeUtcHour: 7 },
  { id: 'tokyo', label: 'Tokyo', openUtcHour: 0, closeUtcHour: 9 },
  { id: 'london', label: 'London', openUtcHour: 7, closeUtcHour: 16 },
  { id: 'newyork', label: 'New York', openUtcHour: 12, closeUtcHour: 21 },
] as const;

export function isSessionOpenAtUtcHour(session: SessionWindow, utcHour: number): boolean {
  const h = ((utcHour % 24) + 24) % 24;
  if (session.openUtcHour === session.closeUtcHour) return true;
  if (session.openUtcHour < session.closeUtcHour) {
    return h >= session.openUtcHour && h < session.closeUtcHour;
  }
  // Wraps midnight (e.g. Sydney 22→07).
  return h >= session.openUtcHour || h < session.closeUtcHour;
}

export function sessionsOpenAt(date: Date = new Date()): Array<{ id: string; label: string; open: boolean }> {
  const utcHour = date.getUTCHours() + date.getUTCMinutes() / 60;
  return APPROX_SESSIONS.map((s) => ({
    id: s.id,
    label: s.label,
    open: isSessionOpenAtUtcHour(s, utcHour),
  }));
}
