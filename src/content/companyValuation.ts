/**
 * Founder-facing illustrative company valuation for ClearPath Trader SaaS.
 * Not audited financials, not a fairness opinion, not investment advice.
 * Scenarios use live Year-1 list prices from membershipPricing.
 */

import {
  membershipMonthlyCents,
  type PaidMembershipPlanId,
} from './membershipPricing';

export type ValuationScenarioId = 'conservative' | 'base' | 'upside';

export type ValuationScenario = {
  id: ValuationScenarioId;
  label: string;
  /** Assumed paying members at steady state for the scenario. */
  payingMembers: number;
  /** Mix of paid plans (must sum to ~1). */
  mix: Record<PaidMembershipPlanId, number>;
  /** SaaS revenue multiple applied to forward ARR. */
  arrMultiple: number;
};

export type ValuationBreakdown = {
  scenario: ValuationScenario;
  blendedArpuMonthlyCents: number;
  arrCents: number;
  equityValueCents: number;
  arrUsd: number;
  equityValueUsd: number;
};

/** Transparent scenario set — update when real Stripe ARR is known. */
export const VALUATION_SCENARIOS: readonly ValuationScenario[] = [
  {
    id: 'conservative',
    label: 'Conservative',
    payingMembers: 250,
    mix: { silver: 0.55, gold: 0.3, platinum: 0.15 },
    arrMultiple: 4,
  },
  {
    id: 'base',
    label: 'Base',
    payingMembers: 1_000,
    mix: { silver: 0.45, gold: 0.35, platinum: 0.2 },
    arrMultiple: 6,
  },
  {
    id: 'upside',
    label: 'Upside',
    payingMembers: 5_000,
    mix: { silver: 0.4, gold: 0.35, platinum: 0.25 },
    arrMultiple: 8,
  },
] as const;

/** Primary “worth” figure shown to the founder — base scenario equity value. */
export const PRIMARY_VALUATION_SCENARIO_ID: ValuationScenarioId = 'base';

export const VALUATION_DISCLAIMER =
  'Illustrative SaaS scenario math from list prices × assumed paying members × ARR multiple. Not audited, not a bank appraisal, not a capital raise pitch. Replace with Stripe ARR when live.';

export function blendedMonthlyArpuCents(
  mix: Record<PaidMembershipPlanId, number>,
  pricingYear?: number,
): number {
  const silver = membershipMonthlyCents('silver', pricingYear) * (mix.silver || 0);
  const gold = membershipMonthlyCents('gold', pricingYear) * (mix.gold || 0);
  const platinum = membershipMonthlyCents('platinum', pricingYear) * (mix.platinum || 0);
  return Math.round(silver + gold + platinum);
}

export function computeValuationScenario(
  scenario: ValuationScenario,
  pricingYear?: number,
): ValuationBreakdown {
  const blendedArpuMonthlyCents = blendedMonthlyArpuCents(scenario.mix, pricingYear);
  const arrCents = blendedArpuMonthlyCents * 12 * scenario.payingMembers;
  const equityValueCents = Math.round(arrCents * scenario.arrMultiple);
  return {
    scenario,
    blendedArpuMonthlyCents,
    arrCents,
    equityValueCents,
    arrUsd: arrCents / 100,
    equityValueUsd: equityValueCents / 100,
  };
}

export function computeAllValuations(pricingYear?: number): ValuationBreakdown[] {
  return VALUATION_SCENARIOS.map((s) => computeValuationScenario(s, pricingYear));
}

export function primaryValuation(pricingYear?: number): ValuationBreakdown {
  const scenario =
    VALUATION_SCENARIOS.find((s) => s.id === PRIMARY_VALUATION_SCENARIO_ID) ?? VALUATION_SCENARIOS[1]!;
  return computeValuationScenario(scenario, pricingYear);
}

export function formatUsd(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(amount);
}
