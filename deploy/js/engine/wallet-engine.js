
export class UnavailableEngine {
  status() {
    return { available: false, engine: 'none', version: null, reason: 'No verified Parano1d NativeCore WebAssembly build is integrated in this release.' };
  }
  #refuse() { throw new Error('Wallet engine unavailable: refusing to generate, restore or sign in the browser.'); }
  async deriveAddress() { this.#refuse(); }
  async createWallet() { this.#refuse(); }
  async restoreWallet() { this.#refuse(); }
  async authorize() { this.#refuse(); }
  lock() {}
}

export async function verifyVectors(engine, vectors) {
  const results = [];
  for (const v of vectors) {
    if (!/^[a-f0-9]{64}$/.test(v.masterSecretHex || '')) { results.push({ id: v.id, ok: false, error: 'bad vector' }); continue; }
    try {
      const bytes = Uint8Array.from(v.masterSecretHex.match(/../g).map(h => parseInt(h, 16)));
      const got = await engine.deriveAddress(bytes);
      results.push({ id: v.id, ok: got === v.expectedAddress, got });
    } catch (e) { results.push({ id: v.id, ok: false, error: e.message }); }
  }
  return { total: vectors.length, passed: results.filter(r => r.ok).length, results };
}

export const walletEngine = new UnavailableEngine();
