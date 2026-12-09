# Wallet Link v1 (`p1wc1`)

A website connects to whichever Parano1d World wallet the person picks: the Chrome extension, the web wallet, the
Desktop Wallet, the iPhone app or the Android app. The extension and the web wallet work in the browser itself.
The phone apps and the Desktop Wallet pair through a QR code or a one-tap link and then talk through our relay,
sealed end to end. This file is the full contract; iOS, Android and Desktop must match it byte for byte
(test vectors: `tests/vectors/wallet-link.json`).

## Rules that never bend

- Keys never leave the wallet. Only public addresses the person picks, signatures and signed transactions travel.
- Every request is approved on the wallet itself, on the same review screens the wallet uses for its own sends.
- The relay keeps links in memory only (nothing on disk), sees only ciphertext and can't change which site is shown.
- The site's address comes from the site's own browser (`event.origin` in our wallet window), never from the page,
  and it is mixed into the keys: if anything along the way lied about it, no message would open.

## Who does what

1. The site loads `https://parano1dworld.com/sdk/parano1d-connect.js` and calls `Parano1dConnect.request({method:'p1w_requestAccounts'})`.
   The chooser lists the five wallets; the choice is remembered for that site (`Parano1dConnect.choose()` changes it).
2. For iPhone, Android or Desktop, our wallet window (`connect.html#<nonce>.<ios|android|desktop>`) makes a link:
   a random 16-byte `sid`, a fresh P-256 key pair, and `POST /api/wallet-link/open {sid, origin}` (same-origin only).
3. It shows the link as a QR code (another device), an "Open the Parano1d World app" button (on a phone), or
   "Open Desktop Wallet" (`parano1d-wallet://link#...`). A code works once, for 10 minutes.
4. The wallet opens the link, reads `GET /api/wallet-link/info?sid=` (the site's origin), derives the keys, shows the
   site and the 6-digit code, and only after the person presses **Link** posts its hello with its public key.
5. Requests and answers flow as sealed messages until either side disconnects (`{type:'bye'}`) or the link is idle
   for a day.

## Link

```
https://parano1dworld.com/walletlink#p1wc1.<sid>.<sitePub>      (iPhone, Android, or a browser without the app)
parano1d-wallet://link#p1wc1.<sid>.<sitePub>                     (Desktop Wallet)
```
- `sid`: 16 random bytes, base64url without padding (22 characters).
- `sitePub`: the site window's P-256 public key, uncompressed (65 bytes, first byte 0x04), base64url (87 characters).
- Anything else is refused. The payload is in the fragment, so it never reaches a server log.
- Apps: claim `https://parano1dworld.com/walletlink` (Apple: in apple-app-site-association; Android: an App Links
  intent filter for that path). The page itself also works as a web wallet when the app isn't installed.

## Keys and sealing

```
shared  = ECDH(myPrivate, theirPublic)                 32-byte x-coordinate
s2w     = HKDF-SHA256(ikm=shared, salt=sid bytes, info="p1wc1|s2w|" + origin, 32 bytes)   site -> wallet
w2s     = HKDF-SHA256(ikm=shared, salt=sid bytes, info="p1wc1|w2s|" + origin, 32 bytes)   wallet -> site
code    = first 4 bytes of HKDF-SHA256(..., info="p1wc1|code|" + origin, 4 bytes), big-endian, mod 1,000,000,
          6 digits with leading zeros, shown as "123 456"
seal    = AES-256-GCM, nonce = 4 zero bytes + 8-byte big-endian counter n,
          AAD = "p1wc1|" + sid + "|" + dir + "|" + n (sid as base64url text, n in decimal)
box     = n + "." + base64url(ciphertext with the 16-byte tag)
```
- Each direction counts 1, 2, 3 ... and refuses any `n` not higher than the last one it opened (replays, reordering).
- `origin` is `https://host[:port]` exactly as the browser reported it (lowercase).
- Plaintext is UTF-8 JSON, at most 32 KiB; a box is at most 48 KiB.

## Messages

- Wallet hello (first message, posted with `walletPub`): `{"type":"hello","app":"ios|android|desktop|web","name":"","v":1}`
- Request (site to wallet): `{"id":"q...","method":"p1w_...","params":[...]}` (methods: `connect-rules.js` RPC_METHODS)
- Answer (wallet to site): `{"id":"q...","result":...}` or `{"id":"q...","error":{"code":4001,"message":"..."}}`
- Disconnect (either side): `{"type":"bye"}`
- Error codes as the extension: 4001 rejected, 4100 not connected, 4200 unsupported, 4900 not available.

## Relay (`/api/wallet-link/*`)

| Call | Who | Body / query | Answer |
|---|---|---|---|
| `POST open` | our wallet window only (same-origin) | `{sid, origin, return?}` | `{ok, expiresInSec}` |
| `GET info` | wallets | `sid` | `{ok, origin, paired, return?}` (404 when expired) |
| `POST send` | both | `{sid, to:'site'|'wallet', box, walletPub?}` | `{ok}`; a second wallet key gets 409 |
| `GET recv` | both | `sid, side, after, wait` | `{ok, msgs:[{n, box, walletPub?}]}`, held up to 20 s |
| `POST close` | our wallet window only | `{sid}` | `{ok}` |

Apps send `x-p1w-client: parano1d-wallet-ios` / `parano1d-wallet-android` (the Desktop Wallet's proxy adds its own).
Limits: 32 waiting messages per side, 10 minutes to pair, a day idle, 20 opens a minute per address.

### Backup relay

Our second node runs the same relay (same rules, memory only). Sites and wallets keep using `/api/wallet-link/*` and
never choose a relay: `open` goes to the main relay and only if it can't answer to the backup; every other call asks
the main relay first and the backup when the main one doesn't know the link. "Expired" (404) is returned only when
both relays say so; if one can't answer, the answer is 503 ("not answering"), so retry rather than end the link.

### Same-phone return page (optional)

When the site's wallet window runs on the phone itself, `open` may carry `return`: an https page on exactly the
site's origin (no user or password, no query or fragment kept, at most 512 characters). `info` then also returns
`return`. A wallet that supports it may show **Back to <site>** after an approval, and only for that address; the
link format itself is unchanged, so older wallets simply ignore it.

## Trade requests from a site

A site asks for a swap with `p1w_nativeRequest`, params `[{ request: { ... } }]`. Phone wallets accept exactly one of
two shapes (all fields required, nothing else allowed) and refuse anything else:

| Shape | Fields |
|---|---|
| Price protection | `action:"trade"`, `asset_id` (64 hex), `buy` (true/false), `gross_input` (whole micro-units, number or string), `slippage_bps` (50, 100 or 300) |
| Set minimum | `action:"trade"`, `asset_id`, `buy`, `gross_input`, `minimum_output` (whole micro-units), `valid_until` (block height, at most 20 past the height quoted at) |

Rules every wallet applies, whatever the site says:
- The wallet re-quotes the swap itself and shows its own review, never the site's description. A review older than
  15 seconds is quoted again before approval.
- Price impact: a warning over 5 %, refused over 15 % (to protect the person). Parano1d World's Markets shows the same rule.
- Large trades are never refused for size: above the person's own limit the wallet asks for one extra step (the key
  passphrase if set, otherwise typing the amount). A cold phone is optional.
- Every approval needs a fresh unlock; the site gets back only the transaction id.
- Answer 4200 from a wallet means trade approvals are switched off for this site in that wallet.

The browser extension, web wallet and Desktop Wallet also accept the combined form (both `slippage_bps` and
`minimum_output` + `valid_until`) and check it the same way.

For a site: `Parano1dConnect.wallet()` says which wallet is in use (`ext`, `web`, `desktop`, `ios`, `android`). Send
the combined form to the first three and the price-protection shape to `ios` and `android` (this is what
parano1dworld.com's Markets does).

## Remembered sites

The site's wallet window keeps each link in this browser (the AES keys as non-extractable WebCrypto keys in IndexedDB,
never readable as bytes) and reconnects without a new code while the relay still knows the link (a day idle at most).
A wallet may keep its side the same way (for example in the iOS Keychain, this device only) and must forget it after
24 hours idle, after "Disconnect", or when the relay answers 404. Remembering a site never approves anything: every
request is still reviewed and unlocked on the wallet.

## Developer test page

`https://parano1dworld.com/developers.html` connects with any wallet through the same SDK and sends `p1w_chainId`,
`p1w_accounts`, a message signature and a sample swap of 0.000001 NOID. There is no Parano1d test network; the page
says so, and the sample swap is real only if you approve it.

## Test vectors (fixed TEST keys only)

- `sid` `AAECAwQFBgcICQoLDA0ODw`, origin `https://noidium.com`
- link `https://parano1dworld.com/walletlink#p1wc1.AAECAwQFBgcICQoLDA0ODw.BJQIQ2vbDApacTDgkh7D_xaRJyOMKs31EGpHgXQ35_6FlSqhzd382yqsilo4RnnOFnc__25Yo5CzdrQpK9VanfI`
- code `799 150`
- sealed hello / request / answer: see `tests/vectors/wallet-link.json` (`messages[]`, exact strings: AES-GCM with a
  fixed key and nonce is deterministic, so an implementation that matches produces exactly these boxes).

## Known limits (v1)

- Someone who sees a QR code before you scan it could link first; the site then shows "Another wallet already
  answered", and the codes on both screens would differ. Compare the code if in doubt.
- A program that is not a browser can open a link while claiming any site address. The wallet always shows the
  address and warns about look-alikes; every request is still reviewed in full on the wallet.
- Signing from the web wallet and Desktop Wallet through a link uses the same switch as the web wallet window
  (locked until the release checks pass). The phone apps sign with their own review screens.
