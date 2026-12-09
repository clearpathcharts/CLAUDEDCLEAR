import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { injectGaWebTracker, resolveGaMeasurementId } from '../src/server/gaWebTracker.ts';

const prev = process.env.GA_MEASUREMENT_ID;
delete process.env.GA_MEASUREMENT_ID;
assert.equal(resolveGaMeasurementId(), null);

process.env.GA_MEASUREMENT_ID = 'G-TEST1234';
assert.equal(resolveGaMeasurementId(), 'G-TEST1234');
const injected = injectGaWebTracker('<html><head></head><body></body></html>', 'testnonce123');
assert.match(injected, /googletagmanager\.com\/gtag\/js\?id=G-TEST1234/);
assert.match(injected, /gtag\('config',"G-TEST1234"/);
assert.match(injected, /nonce="testnonce123"/);

process.env.GA_MEASUREMENT_ID = '0';
assert.equal(injectGaWebTracker('<html><head></head></html>'), '<html><head></head></html>');

process.env.GA_MEASUREMENT_ID = 'not-a-ga-id';
assert.equal(resolveGaMeasurementId(), null);

if (prev === undefined) delete process.env.GA_MEASUREMENT_ID;
else process.env.GA_MEASUREMENT_ID = prev;

const serverSrc = fs.readFileSync(path.join(process.cwd(), 'server.ts'), 'utf8');
assert.match(serverSrc, /www\.googletagmanager\.com/, 'prod CSP must allow GA gtag scripts');
assert.match(serverSrc, /www\.google-analytics\.com/, 'prod CSP connectSrc must allow GA');

const semantic = fs.readFileSync(path.join(process.cwd(), 'src/server/semanticDatabase.ts'), 'utf8');
assert.match(semantic, /injectGaWebTracker/, 'HTML enrich must inject GA when configured');

console.log('ga-web-tracker.selftest: ok');
