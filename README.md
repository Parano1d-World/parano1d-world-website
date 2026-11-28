# Parano1d World website

Source of [parano1dworld.com](https://parano1dworld.com): a self-custody NOID wallet, explorer, NFT gallery, private
chat and mining hub that runs in the browser. Published by KoAjent LLC for review and audit.

## What runs where
- **Keys stay in the browser.** Wallets are created on the device and kept encrypted (PBKDF2, 600,000 rounds, AES-GCM).
  The password or PIN unlocks them in memory only, with an idle lock. Nothing secret is sent to any server.
- **Payments are planned by the node and signed in the browser.** `engine-src/` is the Rust source of the WebAssembly
  engine (`deploy/js/engine/`), built from the official Parano1d SDK. The node verifies every authorization.
- **Strict page security:** a Content-Security-Policy with no inline script, Trusted Types and a sanitizer on every
  piece of HTML. The Cloudflare worker (`deploy/_worker.js`) serves the site and a small read-only API proxy; it never
  sees keys.
- **Private chat** is end-to-end encrypted (X25519 + XSalsa20-Poly1305, Ed25519-signed envelopes).

## Layout
| Path | What |
|---|---|
| `deploy/` | The site exactly as deployed (comments and notes removed by `tools/strip-release.mjs`) |
| `deploy/_worker.js` | Cloudflare Pages worker: security headers, API proxy, rate limits. No secret values. |
| `engine-src/` | Rust source of the payment engine (see `BUILD.md` there) |
| `tools/` | Release stripping and header generation |
| `tests/` | Unit tests: `node --test tests/*.test.mjs tests/*.test.cjs` (Node.js 22+) |

## Links
- Website: https://parano1dworld.com
- Security: see `SECURITY.md`
