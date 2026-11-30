import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve('.');
const read = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8');
const exists = (rel: string) => fs.existsSync(path.join(root, rel));

// Public /pitch deck, broker pass-through, and investor-relations modules are permanently removed.
assert.equal(exists('src/pitch/pitchDeckData.ts'), false, 'src/pitch/pitchDeckData.ts must not exist');
assert.equal(exists('src/components/pitch'), false, 'src/components/pitch must not exist');
assert.equal(exists('src/server/broker'), false, 'src/server/broker must not exist');
assert.equal(exists('src/components/broker'), false, 'src/components/broker must not exist');
assert.equal(exists('src/components/profile/BrokerConnectPanel.tsx'), false, 'BrokerConnectPanel must not exist');
assert.equal(exists('src/api/brokerConnect.ts'), false, 'brokerConnect.ts must not exist');
assert.equal(exists('src/hooks/useBrokerConnection.ts'), false, 'useBrokerConnection.ts must not exist');
assert.equal(exists('src/content/usBrokerCatalog.ts'), false, 'usBrokerCatalog.ts must not exist');
assert.equal(exists('src/lib/passThroughBrokerModel.ts'), false, 'passThroughBrokerModel.ts must not exist');

for (const gone of [
  'src/components/investor',
  'src/content/investorTechnologyOpportunity.ts',
  'src/content/brentOutreach.ts',
  'src/content/nonBrokerPlatformLetter.ts',
  'src/server/brentOutreachRoutes.ts',
  'src/server/brentOutreachService.ts',
  'src/server/investorDesk.ts',
  'src/server/usInvestorRoster.ts',
  'src/components/ceo/CeoBrentOutreachBento.tsx',
  'docs/data-room',
]) {
  assert.equal(exists(gone), false, `${gone} must not exist`);
}

const appSrc = read('src/App.tsx');
assert.doesNotMatch(appSrc, /TechnologyInvestmentOpportunity|BrentMarketingDepartment|isCommunicationsPath/, 'App must not route investor or Brent communications pages');
assert.doesNotMatch(appSrc, /isPitchPath|InvestorPitchDeck|PitchIntroLanding/, 'App must not route or mount /pitch');
assert.doesNotMatch(appSrc, /isBrokerNetworkPath|UsBrokerNetworkPage/, 'App must not route or mount /brokers');

const pub = read('src/lib/publicIdentityRoutes.ts');
assert.doesNotMatch(pub, /\/pitch|technology-opportunity|\/invest'|\/communications/, 'publicIdentityRoutes must not expose removed investor routes');

const serverSrc = read('server.ts');
assert.match(serverSrc, /pathLower === '\/pitch'/, 'server.ts must explicitly 404 /pitch');
assert.match(serverSrc, /pathLower === '\/brokers'/, 'server.ts must explicitly 404 /brokers');
assert.match(serverSrc, /pathLower === '\/broker-connect'/, 'server.ts must explicitly 404 /broker-connect');
assert.match(serverSrc, /pathLower === '\/technology-opportunity'/, 'server.ts must explicitly 404 /technology-opportunity');
assert.match(serverSrc, /pathLower === '\/invest'/, 'server.ts must explicitly 404 /invest');
assert.match(serverSrc, /pathLower === '\/communications'/, 'server.ts must explicitly 404 /communications');
assert.doesNotMatch(serverSrc, /createBrokerRouter|\/api\/broker/, 'server.ts must not mount /api/broker');
assert.doesNotMatch(serverSrc, /createBrentOutreachRouter|\/api\/communications'/, 'server.ts must not mount Brent outreach APIs');
assert.doesNotMatch(serverSrc, /recordInvestorAction|pinInvestorResearch|daily-ops\/investor/, 'server.ts must not expose investor pipeline APIs');

const secretsSrc = read('src/server/secrets.ts');
assert.doesNotMatch(secretsSrc, /BROKER_PASS_THROUGH_ENABLED|ALPACA_CLIENT_ID|ALPACA_CLIENT_SECRET/, 'secrets.ts must not expose broker/Alpaca config');

console.log('pitch-deck.selftest: ok (pitch, broker pass-through, and investor-relations material permanently removed)');
