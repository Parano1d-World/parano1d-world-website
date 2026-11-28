# p1w-engine (website wallet engine)

Built from the Parano1d SDK workspace vendored in the iOS source (`Vendor/parano1d-sdk`, pinned to Parano1d v2.1.0).
Copy this folder to `Vendor/parano1d-sdk/crates/p1w-engine`, add it to the workspace members, then:

    RUSTC_BOOTSTRAP=1 cargo build --release -p p1w-engine --target wasm32-unknown-unknown -Zbuild-std=std,panic_abort
    wasm-bindgen 0.2.129 --target web --no-typescript --out-dir out target/wasm32-unknown-unknown/release/p1w_engine.wasm

Ship `out/p1w_engine.js` as `deploy/js/engine/p1w-engine.js` (wasm path renamed to `p1w-engine.wasm`) and the `.wasm`.
`cargo test -p p1w-engine` runs the native plan → authorize → verify test; `tests/engine.test.mjs` checks the shipped WASM.
