# p1w-engine (website wallet engine)

Built from the Parano1d SDK workspace vendored in the iOS source (`Vendor/parano1d-sdk`, pinned to Parano1d v2.1.0).
Copy this folder to `Vendor/parano1d-sdk/crates/p1w-engine`, add it to the workspace members, then:

    RUSTC_BOOTSTRAP=1 cargo build --release -p p1w-engine --target wasm32-unknown-unknown -Zbuild-std=std,panic_abort
    wasm-bindgen 0.2.129 --target web --no-typescript --out-dir out target/wasm32-unknown-unknown/release/p1w_engine.wasm

Ship `out/p1w_engine.js` as `deploy/js/engine/p1w-engine.js` (wasm path renamed to `p1w-engine.wasm`) and the `.wasm`.
`cargo test -p p1w-engine` runs the native plan → authorize → verify test; `tests/engine.test.mjs` checks the shipped WASM.


13 Dec 2026: adds `plan_lock` (ONE staking) and the optional `expected_lock` check on `authorize`. Built from the SDK vendored in `github-export/parano1d-world-wallet-ios/Vendor/parano1d-sdk` (commit 6ecef54) with the stable toolchain (`cargo +stable`, rust-src present). `cargo test -p p1w-engine --release --test lock` builds a node-style plan and checks the lock end to end, signing included; it also writes the vector used by tests/engine-lock.test.mjs.

## 13 Dec 2026: trade_received
New ops `trade_received`, `trade_received_check` and `receipt_outputs`. New dependencies: `serde` (derive) and `bincode` 1.3, both already in the SDK workspace lock through `parano1d-authorization`. Test: `tests/received.rs` writes the shared vector to `/tmp/trade-received-vector.json`, shipped as `tests/vectors/trade-received.json` and checked against the WebAssembly by `tests/engine-received.test.mjs`.
