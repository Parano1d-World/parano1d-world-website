# Connect with Parano1d World: integration guide for websites (for example Noidium)

Parano1d World is a self-custodial wallet, like MetaMask. Your site connects to it, sees only the public addresses the person chooses, and asks the wallet to sign. The wallet shows the request and the person approves it. Keys never leave the person's device, and your site never receives them.

## 1. Add the script
```html
<script src="https://parano1dworld.com/sdk/parano1d-connect.js"></script>
```
`window.Parano1dConnect.request({ method, params })` uses the Parano1d World browser extension when it is installed (`window.parano1d`). Otherwise it opens a wallet window on parano1dworld.com. Both behave the same way.

Show a **Connect with Parano1d World** button that calls `p1w_requestAccounts`. Use Parano1d World's official logo from the brand kit; don't redraw it.

## 2. Methods
| Method | Params | Returns | Asks the person? |
|---|---|---|---|
| `p1w_requestAccounts` | none | `["o1…"]`, the addresses they chose | Yes, the first time |
| `p1w_accounts` | none | the connected addresses, or `[]` | No |
| `p1w_chainId` | none | `"parano1d:mainnet"` | No |
| `p1w_getBalance` | `["o1…"]` (a connected address) | `{ address, balanceMicro, provenance }` (1 NOID = 1,000,000 micro) | No |
| `p1w_getAssets` | `["o1…"]` | `{ address, height, assets: [...] }` (tokens and NFTs, checked against on-chain roots) | No |
| `p1w_signMessage` | `[{ address, message }]` (message ≤ 2,048 characters) | the signature | Yes, every time |
| `p1w_signTransaction` / `p1w_sendTransaction` | `[{ tx, summary }]` | the signed transaction / its id | Yes, every time |
| `p1w_disconnect` | none | `true` | No |

**Events** (extension): `parano1d.on('accountsChanged', accounts => …)`. An empty array means the person disconnected your site.

**Errors** follow EIP-1193:
- `4001` the person rejected or closed the window
- `4100` not connected, or not a connected address
- `4200` unsupported method, or signing not enabled yet
- `-32002` a request from your site is already waiting
- `-32602` invalid parameters
- `4900` the wallet is unavailable

## 3. Rules the wallet enforces
- **Secure pages only.** Only top-level `https://` pages can ask. Iframes and plain `http://` pages are refused.
- **The site name comes from the browser.** The site shown is the one the browser reports, never anything your page claims. Look-alike addresses (punycode, names imitating Parano1d World or Noidium) get a warning.
- **One request at a time.** Each site gets one waiting request; a second is refused with `-32002`.
- **Only chosen addresses.** A site sees only the addresses the person chose. Each site is separate, and the person can disconnect any site in Settings at any time.
- **The wallet decodes before it signs.** It will decode a transaction itself before signing and show exactly what leaves the wallet and what comes back. Your `summary` is shown only as "described by the site", and is never trusted.
- **Status today:** signing is locked until the wallet's release checks pass. Approve is disabled, and requests are refused with code `4200`. Connecting, addresses, balances and assets work now.

## 4. Privacy
- **Nothing extra shared.** The wallet sends your site nothing beyond the chosen public addresses and the public data for them.
- **No traffic to your site.** The wallet makes no requests to your site, and adds no tracking or referrer.
