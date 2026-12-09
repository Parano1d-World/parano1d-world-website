const C = () => window.Parano1dConnect, out = document.getElementById('dv-out'), shown = document.getElementById('dv-req');
const ONE = 'd39e112bd3b6fb5bc3d26e9a32676a888850d11de25c8390cd8b5a18e7de4eb8';
const show = (v, isErr) => { out.textContent = (isErr ? 'Error ' : '') + JSON.stringify(v, null, 2); out.dataset.state = isErr ? 'error' : 'ok'; };
async function call(method, params = []) {
  shown.textContent = JSON.stringify({ method, params }, null, 2); out.textContent = 'Waiting for your wallet…';
  try { show(await C().request({ method, params })); } catch (e) { show({ code: e?.code ?? null, message: String(e?.message || e) }, true); }
}
document.getElementById('dv-connect').onclick = () => call('p1w_requestAccounts');
document.getElementById('dv-change').onclick = async () => { try { const v = await C().choose(); show({ wallet: v }); } catch (e) { show({ message: String(e?.message || e) }, true); } };
document.getElementById('dv-chain').onclick = () => call('p1w_chainId');
document.getElementById('dv-accounts').onclick = () => call('p1w_accounts');
document.getElementById('dv-sign').onclick = async () => {
  let acc = []; try { acc = await C().request({ method: 'p1w_accounts' }); } catch {}
  if (!acc[0]) { show({ message: 'Connect a wallet first (step 1).' }, true); return; }
  call('p1w_signMessage', [{ address: acc[0], message: 'Parano1d World developer test' }]);
};
document.getElementById('dv-trade').onclick = () => call('p1w_nativeRequest', [{ request: { action: 'trade', asset_id: ONE, buy: true, gross_input: '1', slippage_bps: 100 } }]);
