import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve('.');
const read = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8');
const exists = (rel: string) => fs.existsSync(path.join(root, rel));

// Public /pitch deck and broker pass-through modules are permanently removed.
assert.equal(exists('src/pitch/pitchDeckData.ts'), false, 'src/pitch/pitchDeckData.ts must not exist');
assert.equal(exists('src/components/pitch'), false, 'src/components/pitch must not exist');
assert.equal(exists('src/server/broker'), false, 'src/server/broker must not exist');
assert.equal(exists('src/components/broker'), false, 'src/components/broker must not exist');
assert.equal(exists('src/components/profile/BrokerConnectPanel.tsx'), false, 'BrokerConnectPanel must not exist');
assert.equal(exists('src/api/brokerConnect.ts'), false, 'brokerConnect.ts must not exist');
assert.equal(exists('src/hooks/useBrokerConnection.ts'), false, 'useBrokerConnection.ts must not exist');
assert.equal(exists('src/content/usBrokerCatalog.ts'), false, 'usBrokerCatalog.ts must not exist');
assert.equal(exists('src/lib/passThroughBrokerModel.ts'), false, 'passThroughBrokerModel.ts must not exist');

const appSrc = read('src/App.tsx');
assert.doesNotMatch(appSrc, /isPitchPath|InvestorPitchDeck|PitchIntroLanding/, 'App must not route or mount /pitch');
assert.doesNotMatch(appSrc, /isBrokerNetworkPath|UsBrokerNetworkPage/, 'App must not route or mount /brokers');

const pub = read('src/lib/publicIdentityRoutes.ts');
assert.doesNotMatch(pub, /\/pitch/, 'publicIdentityRoutes must not expose /pitch');

const serverSrc = read('server.ts');
assert.match(serverSrc, /pathLower === '\/pitch'/, 'server.ts must explicitly 404 /pitch');
assert.match(serverSrc, /pathLower === '\/brokers'/, 'server.ts must explicitly 404 /brokers');
assert.match(serverSrc, /pathLower === '\/broker-connect'/, 'server.ts must explicitly 404 /broker-connect');
assert.doesNotMatch(serverSrc, /createBrokerRouter|\/api\/broker/, 'server.ts must not mount /api/broker');

const secretsSrc = read('src/server/secrets.ts');
assert.doesNotMatch(secretsSrc, /BROKER_PASS_THROUGH_ENABLED|ALPACA_CLIENT_ID|ALPACA_CLIENT_SECRET/, 'secrets.ts must not expose broker/Alpaca config');

console.log('pitch-deck.selftest: ok (pitch and broker pass-through permanently removed)');
