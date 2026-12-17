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
    // A stake can only ever be signed as a stake (13 Dec, matching iOS): a native plan signed without lock terms is
    // refused if any of its new token or NFT outputs is time-locked, so a node can't lock what you send or keep.
    if v.get("expected_lock").map_or(true, |l| l.is_null()) { if let WalletOperation::Native(n) = &op { refuse_hidden_lock(n)?; } }
    if let Some(l) = v.get("expected_lock").filter(|l| !l.is_null()) {
        let WalletOperation::Native(n) = &op else { return Err("Not a lock".into()); };
        let units: u64 = l["units"].as_str().and_then(|t| t.parse().ok()).ok_or("Invalid lock units")?;
        verify_lock(n, l["asset_id"].as_str().ok_or("Invalid lock asset")?, units, l["unlock_height"].as_u64().ok_or("Invalid unlock height")?)?;
    }
    let (job, pending) = prepare(&secret)?.begin(op)?;
    let proof = prove_job(&job)?;
    let intent = pending.finish(&proof)?;
    Ok(json!({ "intent_hex": hex::encode(&intent), "txid": review["txid"], "review": review }))
}

// ---------- ONE staking: a lock is a token transfer to the owner's own address whose new output carries an unlock
// height (noid_tx TokenBalance.unlock_height; consensus refuses to spend it before that block). The official node
// plans transfers but not locks, so the wallet asks it for the exact transfer to itself, checks that plan in full with
// the SDK, then sets the unlock height on that one output and re-derives the intent's ids. verify_lock re-checks the
// result from the intent bytes alone, and runs again right before signing.
use parano1d_authorization::native::NativeOperationPlan;
use parano1d_authorization::native::types::NativeWalletRequest;
use noid_tx::native_assets::{wire::NativeIntent, transition::NativeOperation, NativeOpening, AssetId};

/// Longest lock the wallet will sign: the longest published period (90 days) plus a margin, in blocks.
const MAX_LOCK_BLOCKS: u64 = 90 * 2880 + 64;

fn hash32(t: &str) -> R<[u8; 32]> { let mut b = [0u8; 32]; if t.len() != 64 { return Err("Invalid 32-byte identity".into()); } hex::decode_to_slice(t, &mut b).map_err(|_| "Invalid identity")?; Ok(b) }

/// The intent's single locked output, checked from its bytes: same asset, owner's own address, exact units, exact
/// unlock height; every other native output is the owner's and unlocked; the operation is a transfer of that asset.
fn verify_lock(op: &NativeOperationPlan, asset_hex: &str, units: u64, unlock: u64) -> R<()> {
    let p = &op.native_plan;
    let owner = Address::parse(&p.owner).map_err(|_| "Invalid owner")?;
    let asset = AssetId(hash32(asset_hex)?);
    let NativeWalletRequest::TransferToken { asset_id, units: req_units, recipient } = &op.expected_request else { return Err("A lock is planned as a transfer to the same wallet".into()); };
    if asset_id != asset_hex || recipient != &p.owner || req_units != &units.to_string() { return Err("The lock differs from the approved terms".into()); }
    if unlock <= p.candidate_height || unlock > p.candidate_height + MAX_LOCK_BLOCKS { return Err("Unlock block outside the allowed range".into()); }
    let bytes = hex::decode(&p.unsigned_intent_hex).map_err(|_| "Invalid native intent")?;
    let intent = NativeIntent::from_bytes(&bytes).map_err(|e| e.to_string())?;
    let facts = intent.validate_structure().map_err(|e| e.to_string())?;
    if facts.operation != (NativeOperation::TransferToken { asset }) || facts.authority != owner { return Err("Not a transfer of this token from this wallet".into()); }
    let (mut locked, mut total) = (0usize, 0u64);
    for o in intent.output_openings.iter().flatten() {
        let NativeOpening::TokenBalance(b) = o else { return Err("Unexpected native output in a lock".into()); };
        if b.asset != asset || b.owner != owner { return Err("A lock output is not this wallet's".into()); }
        total = total.checked_add(b.units).ok_or("Overflow")?;
        if b.unlock_height != 0 { if b.unlock_height != unlock || b.units != units { return Err("The lock differs from the approved terms".into()); } locked += 1; }
    }
    if locked != 1 || total < units { return Err("The lock differs from the approved terms".into()); }
    Ok(())
}

/// Any time-locked output in a plan that is not a stake is refused (trade intents carry no openings to lock).
fn refuse_hidden_lock(op: &NativeOperationPlan) -> R<()> {
    if op.native_plan.intent_kind != parano1d_authorization::native::types::NativeClientIntentKind::Operation { return Ok(()); }
    let bytes = hex::decode(&op.native_plan.unsigned_intent_hex).map_err(|_| "Invalid native intent")?;
    let intent = NativeIntent::from_bytes(&bytes).map_err(|e| e.to_string())?;
    if intent.output_openings.iter().flatten().any(|o| matches!(o, NativeOpening::TokenBalance(_) | NativeOpening::NftItem(_)) && o.unlock_height() != 0) { return Err("This transfer would lock tokens until a later block, which you did not ask for. Nothing was signed.".into()); }
    Ok(())
}

/// Turn the node's checked plan "transfer `units` of `asset` to myself" into the same transfer with that output
/// locked until `unlock_height`. Returns the new operation (authorize it like any native plan) and its review.
fn plan_lock(v: &Value) -> R<Value> {
    let mut op: NativeOperationPlan = serde_json::from_value(v["operation"].clone()).map_err(|_| "Invalid operation")?;
    let units = u(v, "units")?; let unlock: u64 = v["unlock_height"].as_u64().ok_or("Invalid unlock height")?; let asset_hex = s(v, "asset_id")?;
    WalletOperation::Native(op.clone()).review()?; // the node's plan, checked in full first
    let owner = Address::parse(&op.native_plan.owner).map_err(|_| "Invalid owner")?;
    let NativeWalletRequest::TransferToken { asset_id, units: req_units, recipient } = &op.expected_request else { return Err("Expected a transfer to this wallet".into()); };
    if asset_id != asset_hex || recipient != &op.native_plan.owner || req_units != &units.to_string() { return Err("The plan differs from the requested lock".into()); }
    let mut intent = NativeIntent::from_bytes(&hex::decode(&op.native_plan.unsigned_intent_hex).map_err(|_| "Invalid native intent")?).map_err(|e| e.to_string())?;
    // the recipient output: the first native output (the SDK's transfer check pins it to the recipient and the units)
    let slot = intent.output_openings.iter_mut().flatten().next().ok_or("No token output")?;
    let NativeOpening::TokenBalance(b) = slot else { return Err("Unexpected native output".into()); };
    if b.owner != owner || b.units != units || b.unlock_height != 0 || hex::encode(b.asset.0) != asset_hex { return Err("The plan differs from the requested lock".into()); }
    let old_root = NativeOpening::TokenBalance(*b).root();
    b.unlock_height = unlock;
    let new_root = NativeOpening::TokenBalance(*b).root();
    let mut hits = 0;
    for page in intent.pages.iter_mut() { for out in page.body.outputs.iter_mut() { if out.owner == old_root { out.owner = new_root; hits += 1; } } }
    if hits != 1 { return Err("Could not place the lock in the transfer".into()); }
    let bytes = intent.to_bytes().map_err(|e| e.to_string())?;
    let facts = NativeIntent::from_bytes(&bytes).map_err(|e| e.to_string())?.validate_structure().map_err(|e| e.to_string())?;
    let p = &mut op.native_plan;
    p.intent_id = hex::encode(facts.canonical_auth().tx_body_hash.0);
    p.unsigned_intent_hex = hex::encode(&bytes);
    // plan id, the same way the node derives it (authorization native.rs context())
    let parent = hex::decode(&p.parent_header_hex).map_err(|_| "Invalid parent header")?;
    let request = serde_json::to_vec(&op.expected_request).map_err(|e| e.to_string())?;
    let mut h = blake3::Hasher::new();
    h.update(b"NOIDNativeClientPlan1"); h.update(&parent); h.update(&owner.0); h.update(&hash32(&p.epoch_anchor)?);
    h.update(&(request.len() as u32).to_le_bytes()); h.update(&request); h.update(&bytes);
    p.plan_id = hex::encode(h.finalize().as_bytes());
    let review = WalletOperation::Native(op.clone()).review()?; // the locked plan passes the SDK's full check too
    verify_lock(&op, asset_hex, units, unlock)?;
    Ok(json!({ "operation": WalletOperation::Native(op), "review": review, "lock": { "asset_id": asset_hex, "units": units.to_string(), "unlock_height": unlock } }))
}

// ---- Tokens received in a confirmed transaction (13 Dec 2026) ----
// A native output in a transaction is only the Poseidon2b root of its opening, so the amount is read from the openings
// this wallet holds: each one that hashes to an output root of that transaction, is a token balance of `asset_id` and is
// owned by `owner`. Pure: no network, no clock. The proof (receipt + those openings) re-checks anywhere.

fn hex_root(t: &str) -> R<[u8; 32]> { if t.len() != 64 || t.bytes().any(|c| !matches!(c, b'0'..=b'9' | b'a'..=b'f')) { return Err("Invalid output root".into()); } hash32(t) }
fn canonical_owner(t: &str) -> R<Address> { let a = Address::parse(t).map_err(|_| "Invalid owner address")?; if a.to_string() != t { return Err("Owner address is not canonical".into()); } Ok(a) }

fn received(owner_text: &str, asset_hex: &str, roots: &[String], openings: &[String]) -> R<Value> {
    let owner = canonical_owner(owner_text)?;
    let asset_b = hex_root(asset_hex).map_err(|_| "Invalid asset id")?; let asset = AssetId(asset_b);
    let mut seen_roots = std::collections::HashSet::new();
    let root_b: Vec<[u8; 32]> = roots.iter().map(|r| hex_root(r)).collect::<R<_>>()?;
    for r in &root_b { if !seen_roots.insert(*r) { return Err("An output root appears twice in the transaction list".into()); } }
    let mut by_root: std::collections::HashMap<[u8; 32], (u64, u64, String)> = std::collections::HashMap::new();
    let mut opened = std::collections::HashSet::new();
    for o in openings {
        let bytes = hex::decode(o).map_err(|_| "An opening does not decode")?;
        let op = NativeOpening::from_bytes(&bytes).map_err(|_| "An opening does not decode")?;
        let root = op.root().0;
        if !opened.insert(root) { return Err("Two openings give the same root".into()); }
        let NativeOpening::TokenBalance(b) = op else { continue };
        if b.asset != asset || b.owner != owner || !seen_roots.contains(&root) { continue; }
        by_root.insert(root, (b.units, b.unlock_height, hex::encode(op.to_bytes().map_err(|e| e.to_string())?)));
    }
    let (mut total, mut outs, mut proof_openings) = (0u128, Vec::new(), Vec::new());
    for r in &root_b { if let Some((units, unlock, hexo)) = by_root.get(r) {
        total = total.checked_add(*units as u128).ok_or("Overflow")?;
        outs.push(json!({ "root": hex::encode(r), "units": units.to_string(), "unlock_height": unlock }));
        proof_openings.push(hexo.clone()); } }
    Ok(json!({ "units": total.to_string(), "outputs": outs,
        "proof": { "v": 1, "asset_id": asset_hex, "owner": owner_text, "openings": proof_openings, "tx_output_roots": roots } }))
}
fn strings(v: &Value, k: &str, max: usize) -> R<Vec<String>> {
    let a = v[k].as_array().ok_or_else(|| format!("Missing {k}"))?; if a.len() > max { return Err(format!("Too many {k}")); }
    a.iter().map(|x| x.as_str().map(str::to_owned).or_else(|| x["opening_hex"].as_str().map(str::to_owned)).ok_or_else(|| format!("Invalid {k}"))).collect()
}
fn trade_received(v: &Value) -> R<Value> {
    received(s(v, "owner")?, s(v, "asset_id")?, &strings(v, "tx_output_roots", 4096)?, &strings(v, "openings", 4096)?)
}

#[derive(serde::Serialize, serde::Deserialize)]
struct RSummary { logical_txid: [u8; 32], inputs: Vec<(u32, Address)>, outputs: Vec<(u32, u64, Address)>, fee_micronoid: u64, confirmed_height: u64, confirmed_unix: u64 }
#[derive(serde::Serialize, serde::Deserialize)]
struct RReceipt { construction_marker: u8, paged_spend: Vec<u8>, tx_index: u16, tx_count: u16, merkle_path: [[u8; 32]; 8], claimed_root: [u8; 32], claimed_height: u64, summary: RSummary }

fn path_ok(leaf: [u8; 32], path: &[[u8; 32]; 8], index: usize, count: usize, root: [u8; 32]) -> bool {
    use noid_poseidon2b::native::{compress, compress_with_tag, domain::TAG_TXROOT};
    if !(1..=256).contains(&count) || index >= count { return false; }
    let mut cur = leaf;
    for (level, sib) in path.iter().enumerate() { cur = if (index >> level) & 1 == 1 { compress(sib, &cur) } else { compress(&cur, sib) }; }
    let mut c = [0u8; 32]; c[..16].copy_from_slice(&(count as u128).to_le_bytes());
    compress_with_tag(TAG_TXROOT, &cur, &c) == root
}

/// Parse a receipt and re-derive its transaction from the bytes it carries: the transaction id, its place in the block's
/// transaction tree, and every live output. Its summary must match exactly. Whether that block is on the chain is the
/// verifier's own check against its node (receipt_checked_against_chain: false).
fn receipt_outputs(receipt_hex: &str) -> R<(String, u64, Vec<String>, Value)> {
    let bytes = hex::decode(receipt_hex).map_err(|_| "Invalid receipt")?;
    let r: RReceipt = bincode::deserialize(&bytes).map_err(|_| "Invalid receipt")?;
    if bincode::serialize(&r).map_err(|_| "Invalid receipt")? != bytes || r.construction_marker != 2 { return Err("Invalid receipt".into()); }
    let (pages, txid, fee) = if r.paged_spend.starts_with(b"NAR1") {
        let b = &r.paged_spend[4..]; if b.len() < 424 { return Err("Invalid receipt".into()); }
        let header = parano1d_authorization::native::header::BlockHeader::from_bytes(&b[..212]).map_err(|_| "Invalid receipt header")?;
        if header.height != r.claimed_height || header.tx_root != r.claimed_root || header.timestamp != r.summary.confirmed_unix { return Err("The receipt's block header differs from its claim".into()); }
        let intent = NativeIntent::from_bytes(&b[424..]).map_err(|e| e.to_string())?;
        let facts = intent.validate_structure().map_err(|e| e.to_string())?;
        (intent.pages, facts.logical_txid.0, facts.fee)
    } else {
        let intent = noid_tx::PagedSpendIntent::from_bytes(&r.paged_spend).map_err(|e| e.to_string())?;
        let facts = noid_tx::validate_paged_spend(&intent.pages).map_err(|e| e.to_string())?;
        (intent.pages, facts.logical_txid.0, facts.fee)
    };
    if fee != r.summary.fee_micronoid || r.summary.confirmed_height != r.claimed_height { return Err("The receipt's summary differs from its transaction".into()); }
    let ins: Vec<(u32, Address)> = pages.iter().flat_map(|p| p.body.live_inputs().map(|(_, i)| (i.slot_index, p.body.input_owner))).collect();
    if ins != r.summary.inputs { return Err("The receipt's inputs differ from its transaction".into()); }
    if txid != r.summary.logical_txid { return Err("The receipt's transaction id differs from its bytes".into()); }
    if !path_ok(txid, &r.merkle_path, r.tx_index as usize, r.tx_count as usize, r.claimed_root) { return Err("The receipt's inclusion path does not reach its block".into()); }
    let outs: Vec<(u32, u64, Address)> = pages.iter().flat_map(|p| p.body.live_outputs().map(|(_, o)| (o.slot_index, o.amount, o.owner))).collect();
    if outs != r.summary.outputs { return Err("The receipt's outputs differ from its transaction".into()); }
    // The inputs it spends (slot and creation id): a trade execution spends the exact funding inputs of each order it fills.
    let spent: Vec<Value> = pages.iter().flat_map(|p| p.body.live_inputs().map(|(_, i)| json!({ "slot_index": i.slot_index, "creation_id": i.creation_id.to_string() }))).collect();
    Ok((hex::encode(txid), r.claimed_height, outs.iter().map(|o| hex::encode(o.2 .0)).collect(), json!(spent)))
}
fn trade_received_check(v: &Value) -> R<Value> {
    let p = &v["proof"]; if p["v"].as_u64() != Some(1) { return Err("Unknown proof version".into()); }
    let (txid, height, roots, _) = receipt_outputs(s(v, "receipt_hex")?)?;
    let proof_roots = strings(p, "tx_output_roots", 4096)?;
    if proof_roots != roots { return Err("The proof is for another transaction".into()); }
    let openings = strings(p, "openings", 4096)?;
    let mut r = received(s(p, "owner")?, s(p, "asset_id")?, &roots, &openings)?;
    if r["outputs"].as_array().map_or(0, |a| a.len()) != openings.len() || openings.is_empty() { return Err("An opening in the proof is not an output of this transaction".into()); }
    r["txid"] = json!(txid); r["height"] = json!(height); r["receipt_checked_against_chain"] = json!(false);
    if let Some(o) = r.as_object_mut() { o.remove("proof"); }
    Ok(r)
}

fn run(v: &Value) -> R<Value> {
    match s(v, "op")? {
        "address" => { let m = master(v)?; Ok(json!({ "address": derive_address(&spend_secret(&m, v["account_index"].as_u64().unwrap_or(0) as u32)).to_string() })) }
        "plan_payment" => plan_payment(v),
        "review" => { let op: WalletOperation = serde_json::from_value(v["operation"].clone()).map_err(|_| "Invalid operation")?; let review = op.review()?;
            if v.get("expected_lock").map_or(true, |l| l.is_null()) { if let WalletOperation::Native(n) = &op { refuse_hidden_lock(n)?; } }
            Ok(json!({ "review": review })) }
        "authorize" => authorize(v),
        "plan_lock" => plan_lock(v),
        "trade_received" => trade_received(v),
        "trade_received_check" => trade_received_check(v),
        "receipt_outputs" => { let (txid, height, roots, inputs) = receipt_outputs(s(v, "receipt_hex")?)?; Ok(json!({ "txid": txid, "height": height, "tx_output_roots": roots, "tx_inputs": inputs, "receipt_checked_against_chain": false })) }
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
