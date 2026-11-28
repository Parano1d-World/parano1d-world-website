// Parano1d World browser wallet engine: builds ordinary NOID payment pages from node data and authorizes
// payments and native (token / NFT) plans with the same SDK authorization the official browser wallet uses.
// Secret material arrives as the wallet master and is zeroized after use; nothing here touches the network.
use noid_core::Block128;
use noid_poseidon2b::{native::compression::Poseidon2bSponge, primitives::{derive_address, Address, SpendSecret}};
use noid_tx::{output_bitmap_bit, TxBody, TxInput, TxOutput, TxPage, PAGED_SPEND_END_BIT, PAGED_SPEND_START_BIT, TX_BODY_WIRE_SIZE};
use parano1d_authorization::{prepare, prove_job, verify_intent, Operation, WalletOperation};
use serde_json::{json, Value};
use wasm_bindgen::prelude::*;
use zeroize::{Zeroize, Zeroizing};

type R<T> = Result<T, String>;
fn s<'a>(v: &'a Value, k: &str) -> R<&'a str> { v[k].as_str().ok_or_else(|| format!("Missing {k}")) }
fn u(v: &Value, k: &str) -> R<u64> { let t = s(v, k)?; let n: u64 = t.parse().map_err(|_| format!("Invalid {k}"))?; if n.to_string() != t { return Err(format!("Noncanonical {k}")); } Ok(n) }

/// Same derivation as the Parano1d app (courier_api::spend_secret).
pub fn spend_secret(seed: &[u8; 32], index: u32) -> SpendSecret {
    let mut f = Zeroizing::new([Block128(u128::from_le_bytes(seed[..16].try_into().unwrap())), Block128(u128::from_le_bytes(seed[16..].try_into().unwrap()))]);
    let mut sp = Poseidon2bSponge::with_iv([Block128(0); 2]);
    sp.absorb(f[0]); sp.absorb(f[1]); f.zeroize();
    sp.absorb(Block128(index as u128)); sp.absorb(Block128(0x6E6F69642D64657269));
    let mut out = Zeroizing::new(sp.finalize());
    let secret = SpendSecret::from_bytes(*out); out.zeroize(); secret
}
fn master(v: &Value) -> R<Zeroizing<[u8; 32]>> {
    let h = s(v, "master_hex")?; if h.len() != 64 { return Err("Invalid master key".into()); }
    let mut b = Zeroizing::new([0u8; 32]); hex::decode_to_slice(h, &mut *b).map_err(|_| "Invalid master key")?; Ok(b)
}

/// Ordinary NOID payment pages (Tx8x2 paging), exactly like the app's planner.
/// inputs: [{slot_index, value, creation_id}] already filtered to this owner's spendable NOID coins, largest first;
/// empty: two empty output slots; fee: node's required fee for (inputs, 2 outputs); anchor_hex: getEpochAnchor.
fn plan_payment(v: &Value) -> R<Value> {
    let owner = Address::parse(s(v, "owner")?).map_err(|_| "Invalid owner")?;
    let to = Address::parse(s(v, "to")?).map_err(|_| "Invalid recipient address: its checksum does not match. Copy the whole address again.")?;
    let amount = u(v, "amount_micronoid")?;
    if amount == 0 { return Err("Amount must be positive".into()); }
    let mut anchor = [0u8; 32]; hex::decode_to_slice(s(v, "anchor_hex")?, &mut anchor).map_err(|_| "Invalid epoch anchor")?;
    // Owner's live slots from the node; ordinary NOID coins only (native token / NFT slots are never spent here),
    // largest first, then the app's selection rule with the node's fee for each input count.
    let slots = v["slots"].as_array().ok_or("Missing slots")?;
    let fees = v["fees"].as_array().ok_or("Missing fee table")?;
    let reserved: std::collections::BTreeSet<u64> = v["reserved"].as_array().map(|a| a.iter().filter_map(|x| x.as_u64()).collect()).unwrap_or_default();
    let mut coins = Vec::new();
    for i in slots {
        if i["empty"].as_bool() == Some(true) || i["owner"].as_str() != Some(owner.to_string().as_str()) { continue; }
        let slot = i["slot_index"].as_u64().ok_or("Invalid slot")? as u32; let val = i["value"].as_u64().ok_or("Invalid value")?; let cid = i["creation_id"].as_u64().ok_or("Invalid creation id")?;
        if val == 0 || reserved.contains(&(slot as u64)) || noid_tx::native_assets::native_sequence(cid).is_ok() { continue; }
        coins.push((slot, val, cid));
    }
    coins.sort_by_key(|(slot, val, _)| (std::cmp::Reverse(*val), *slot));
    let empty = v["empty"].as_array().ok_or("Missing empty slots")?;
    let free: Vec<u32> = empty.iter().filter_map(|x| x.as_u64()).map(|x| x as u32).filter(|x| !coins.iter().any(|c| c.0 == *x) && !reserved.contains(&(*x as u64))).collect();
    if free.len() < 2 { return Err("Refresh to obtain available output slots".into()); }
    let (e0, e1) = (free[0], free[1]);
    let mut sel = Vec::new(); let mut total = 0u64; let mut fee = 0u64;
    for c in coins.into_iter().take(504) {
        total = total.checked_add(c.1).ok_or("Overflow")?; sel.push(c);
        fee = fees.get(sel.len() - 1).and_then(|f| f.as_u64()).ok_or("Fee table too short for this many coins; consolidate first")?;
        if total >= amount.checked_add(fee).ok_or("Overflow")? { break; }
    }
    let need = amount.checked_add(fee).ok_or("Overflow")?;
    if total < need { return Err(format!("Insufficient available NOID (have {total}, need {need} including the fee)")); }
    let change = total - need;
    let mut pages = Vec::new(); let n = sel.len().div_ceil(8);
    for (index, chunk) in sel.chunks(8).enumerate() {
        let mut body = TxBody { epoch_anchor: anchor, fee: if index == 0 { fee } else { 0 }, input_owner: owner, inputs: [TxInput::dummy(); 8], outputs: [TxOutput::dummy(); 2], validity_bitmap: 0, is_coinbase: false };
        for (o, (slot, val, cid)) in chunk.iter().enumerate() { body.inputs[o] = TxInput { slot_index: *slot, amount: *val, creation_id: *cid }; body.validity_bitmap |= 1 << o; }
        if index == 0 {
            body.validity_bitmap |= PAGED_SPEND_START_BIT | output_bitmap_bit(0);
            body.outputs[0] = TxOutput { slot_index: e0, amount, owner: to };
            if change > 0 { body.validity_bitmap |= output_bitmap_bit(1); body.outputs[1] = TxOutput { slot_index: e1, amount: change, owner }; }
        }
        if index + 1 == n { body.validity_bitmap |= PAGED_SPEND_END_BIT; }
        pages.push(TxPage::new(body).map_err(|e| format!("Payment layout: {e}"))?);
    }
    let mut bytes = Vec::with_capacity(pages.len() * TX_BODY_WIRE_SIZE);
    for p in &pages { bytes.extend_from_slice(&p.to_bytes().map_err(|e| e.to_string())?); }
    let op = Operation { pages_hex: hex::encode(&bytes), opening_hex: None, call_height: None };
    let review = WalletOperation::Spend(op.clone()).review()?;
    Ok(json!({ "operation": op, "review": review, "change_micronoid": change.to_string(), "fee_micronoid": fee.to_string(), "inputs": sel.len() }))
}

/// Authorize a reviewed operation (ordinary payment or native plan) with the wallet's spend key.
fn authorize(v: &Value) -> R<Value> {
    let m = master(v)?; let index = v["account_index"].as_u64().unwrap_or(0) as u32;
    let secret = spend_secret(&m, index);
    let op: WalletOperation = serde_json::from_value(v["operation"].clone()).map_err(|_| "Invalid operation")?;
    let review = op.review()?;
    let me = derive_address(&secret).to_string();
    if review["authority"].as_str() != Some(me.as_str()) { return Err("This operation is not from this wallet".into()); }
    if let Some(expect) = v["expected_txid"].as_str() { if review["txid"].as_str() != Some(expect) { return Err("Payment differs from the approved review".into()); } }
    let (job, pending) = prepare(&secret)?.begin(op)?;
    let proof = prove_job(&job)?;
    let intent = pending.finish(&proof)?;
    Ok(json!({ "intent_hex": hex::encode(&intent), "txid": review["txid"], "review": review }))
}

fn run(v: &Value) -> R<Value> {
    match s(v, "op")? {
        "address" => { let m = master(v)?; Ok(json!({ "address": derive_address(&spend_secret(&m, v["account_index"].as_u64().unwrap_or(0) as u32)).to_string() })) }
        "plan_payment" => plan_payment(v),
        "review" => { let op: WalletOperation = serde_json::from_value(v["operation"].clone()).map_err(|_| "Invalid operation")?; Ok(json!({ "review": op.review()? })) }
        "authorize" => authorize(v),
        "verify_intent" => { let b = hex::decode(s(v, "intent_hex")?).map_err(|_| "Invalid intent")?; Ok(json!({ "txid": verify_intent(&b, u(v, "height")?)? })) }
        _ => Err("Unknown operation".into()),
    }
}

/// JSON in, JSON out: {"ok":true,...} or {"ok":false,"error":"..."}. The request string is wiped by the caller.
#[wasm_bindgen]
pub fn engine_call(request: &str) -> String {
    let out = match serde_json::from_str::<Value>(request) { Ok(mut v) => { let r = run(&v); if let Some(m) = v.get_mut("master_hex") { *m = Value::Null; } r } Err(_) => Err("Invalid request".into()) };
    match out { Ok(mut v) => { v["ok"] = json!(true); v.to_string() } Err(e) => json!({ "ok": false, "error": e }).to_string() }
}
