// Runs only after tools/capture-explorer.mjs has saved real NOID Scan responses.
// Confirms the worker recognizes live data (no "format not recognized" in production).
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
const dir = new URL('./fixtures/live/', import.meta.url);
const load = k => { try { return JSON.parse(fs.readFileSync(new URL(k + '.json', dir), 'utf8')); } catch { return null; } };
const src = fs.readFileSync(new URL('../deploy/_worker.js', import.meta.url), 'utf8');
const { project } = await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));
const net = load('network'), addr = load('address'), tx = load('transaction');
test('live network stats: tip height recognized', { skip: !net && 'no live capture yet' }, () => assert.notEqual(project('network', net.body).height, null, 'height field not mapped'));
test('live address: balance recognized', { skip: !addr && 'no live capture yet' }, () => assert.notEqual(project('address', addr.body).balance_micronoid, null, 'balance field not mapped'));
test('live address: transaction list recognized (or confirmed absent)', { skip: !addr && 'no live capture yet' }, () => {
  const p = project('address', addr.body);
  if (!p.transactions) console.log('NOTE: address endpoint has no transaction list; a dedicated history endpoint is needed (P2).');
  else assert.ok(p.transactions.every(t => t.txid === null || /^[a-f0-9]{64}$/.test(t.txid)));
});
test('live transaction: height recognized', { skip: !tx && 'no live capture yet' }, () => assert.notEqual(project('transaction', tx.body).height, null));
