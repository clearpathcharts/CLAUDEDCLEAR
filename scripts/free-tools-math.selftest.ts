/**
 * Educational Free Tools math — formulas only, no market data.
 * Run: npx tsx scripts/free-tools-math.selftest.ts
 */
import assert from 'node:assert/strict';
import {
  APPROX_SESSIONS,
  calculatePipLotValue,
  calculateRiskReward,
  calculateStreakMath,
  isSessionOpenAtUtcHour,
  sessionsOpenAt,
} from '../src/lib/freeToolsMath.ts';

// --- Pip / lot ---
{
  const major = calculatePipLotValue({
    contractUnits: 100_000,
    pipSize: 0.0001,
    pipDistance: 10,
    style: 'usd_quote',
  });
  assert.ok(major);
  assert.equal(major!.valuePerPipQuote, 10);
  assert.equal(major!.valuePerPipAccount, 10);
  assert.equal(major!.moveValueAccount, 100);

  const yen = calculatePipLotValue({
    contractUnits: 100_000,
    pipSize: 0.01,
    pipDistance: 1,
    quotePrice: 150,
    style: 'yen_style',
  });
  assert.ok(yen);
  assert.equal(yen!.valuePerPipQuote, 1000);
  assert.ok(Math.abs(yen!.valuePerPipAccount - 1000 / 150) < 1e-9);

  const gold = calculatePipLotValue({
    contractUnits: 100,
    pipSize: 0.01,
    pipDistance: 5,
    style: 'metal',
  });
  assert.ok(gold);
  assert.equal(gold!.valuePerPipQuote, 1);
  assert.equal(gold!.moveValueAccount, 5);

  assert.equal(calculatePipLotValue({ contractUnits: 0, pipSize: 0.0001, pipDistance: 1 }), null);
  assert.equal(calculatePipLotValue({ contractUnits: 1000, pipSize: -1, pipDistance: 1 }), null);
}

// --- Risk / reward ---
{
  const rr = calculateRiskReward({ priceA: 100, priceB: 95, priceC: 110 });
  assert.ok(rr);
  assert.equal(rr!.riskDistance, 5);
  assert.equal(rr!.rewardDistance, 10);
  assert.equal(rr!.ratio, 2);
  assert.ok(Math.abs(rr!.breakevenWinRate - 1 / 3) < 1e-12);

  assert.equal(calculateRiskReward({ priceA: 100, priceB: 100, priceC: 110 }), null);
}

// --- Streak / drawdown math ---
{
  const streak = calculateStreakMath({
    startingEquity: 10_000,
    riskFraction: 0.01,
    winRate: 0.4,
    winMultipleR: 2,
    lossMultipleR: 1,
    consecutiveLosses: 10,
  });
  assert.ok(streak);
  assert.ok(Math.abs(streak!.expectancyR - (0.4 * 2 - 0.6 * 1)) < 1e-12);
  assert.ok(Math.abs(streak!.equityAfterLossStreak - 10_000 * Math.pow(0.99, 10)) < 1e-6);
  assert.ok(Math.abs(streak!.drawdownFraction - (1 - Math.pow(0.99, 10))) < 1e-12);
  assert.ok(Math.abs(streak!.lossStreakProbability - Math.pow(0.6, 10)) < 1e-12);

  assert.equal(
    calculateStreakMath({
      startingEquity: 10_000,
      riskFraction: 1,
      winRate: 0.5,
      winMultipleR: 1,
      lossMultipleR: 1,
      consecutiveLosses: 1,
    }),
    null,
  );
}

// --- Session clock ---
{
  assert.equal(APPROX_SESSIONS.length, 4);
  assert.equal(isSessionOpenAtUtcHour(APPROX_SESSIONS[2]!, 8), true); // London
  assert.equal(isSessionOpenAtUtcHour(APPROX_SESSIONS[2]!, 17), false);
  assert.equal(isSessionOpenAtUtcHour(APPROX_SESSIONS[0]!, 23), true); // Sydney wraps
  assert.equal(isSessionOpenAtUtcHour(APPROX_SESSIONS[0]!, 8), false);

  const noonUtc = new Date(Date.UTC(2026, 0, 1, 12, 0, 0));
  const open = sessionsOpenAt(noonUtc);
  const byId = Object.fromEntries(open.map((s) => [s.id, s.open]));
  assert.equal(byId.sydney, false);
  assert.equal(byId.tokyo, false);
  assert.equal(byId.london, true);
  assert.equal(byId.newyork, true);
}

console.log('free-tools-math.selftest: ok');
