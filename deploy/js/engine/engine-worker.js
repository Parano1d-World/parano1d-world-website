import init, { engine_call } from './p1w-engine.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
const ready = init();
self.onmessage = async e => {
  const { id, request } = e.data || {};
  try { await ready; self.postMessage({ id, result: JSON.parse(engine_call(JSON.stringify(request))) }); }
  catch (x) { self.postMessage({ id, result: { ok: false, error: 'Wallet engine failed to run: ' + (x?.message || x) } }); }
};
