// Tokens received in a confirmed transaction: trade_received reads
// the amount from the openings this wallet holds whose roots are outputs of that transaction; trade_received_check
// re-checks the proof against a receipt. Writes the shared vector to /tmp/trade-received-vector.json.
use noid_poseidon2b::native::{compress, compress_with_tag, domain::TAG_TXROOT};
use noid_poseidon2b::primitives::Address;
use noid_tx::native_assets::{transition::{NativeContext, NativeInputClaim, NativeOperation, NativeOutputClaim}, wire::NativeIntent, AssetId, NativeOpening, TokenBalance};
use noid_tx::{TxInput, TxOutput};
use p1w_engine::engine_call;
use parano1d_authorization::native::header::{block_id, BlockHeader};
use serde_json::{json, Value};

const ONE: &str = "d39e112bd3b6fb5bc3d26e9a32676a888850d11de25c8390cd8b5a18e7de4eb8";
const OTHER: &str = "bd81f4018fe73cbc0f6253f8c1fd290538ccbf12c667424943e29d9627b26852";
fn call(v: Value) -> Value { serde_json::from_str(&engine_call(&v.to_string())).unwrap() }
fn h32(t: &str) -> [u8; 32] { let mut b = [0u8; 32]; hex::decode_to_slice(t, &mut b).unwrap(); b }
fn addr(seed: u8) -> Address { Address::parse(call(json!({"op":"address","master_hex":format!("{seed:02x}").repeat(32)}))["address"].as_str().unwrap()).unwrap() }
fn bal(asset: &str, owner: Address, units: u64, unlock: u64) -> NativeOpening { NativeOpening::TokenBalance(TokenBalance { asset: AssetId(h32(asset)), owner, units, unlock_height: unlock }) }
fn ohex(o: &NativeOpening) -> String { hex::encode(o.to_bytes().unwrap()) }
fn root(o: &NativeOpening) -> String { hex::encode(o.root().0) }

/// A transfer of ONE from `from` (5,000 ONE) to the given outputs plus change; returns (intent bytes, output openings).
fn transfer(from: Address, outs: Vec<NativeOpening>) -> (Vec<u8>, Vec<NativeOpening>) {
    let asset = AssetId(h32(ONE)); let fee = 9000u64; let have_units = 5_000_000_000u64;
    let have = bal(ONE, from, have_units, 0);
    let inputs = vec![
        NativeInputClaim { input: TxInput { slot_index: 21, amount: 0, creation_id: noid_tx::native_assets::native_creation_id(77).unwrap() }, root: have.root(), opening: Some(have) },
        NativeInputClaim { input: TxInput { slot_index: 22, amount: 50_000, creation_id: 78 }, root: from, opening: None },
    ];
    let sent: u64 = outs.iter().map(|o| match o { NativeOpening::TokenBalance(b) => b.units, _ => 0 }).sum();
    let mut all = outs.clone(); all.push(bal(ONE, from, have_units - sent, 0));
    let mut outputs: Vec<NativeOutputClaim> = all.iter().enumerate().map(|(i, o)| NativeOutputClaim { output: TxOutput { slot_index: 31 + i as u32, amount: 0, owner: o.root() }, opening: Some(*o) }).collect();
    outputs.push(NativeOutputClaim { output: TxOutput { slot_index: 40, amount: 50_000 - fee, owner: from }, opening: None });
    let ctx = NativeContext { chain: [7u8; 32], height: 400_001, authority: from, fee };
    let intent = NativeIntent::from_claims(&ctx, [5u8; 32], NativeOperation::TransferToken { asset }, inputs, outputs).expect("intent");
    (intent.to_bytes().unwrap(), all)
}
fn tree_root(hashes: &[[u8; 32]]) -> [u8; 32] {
    let mut layer = vec![[0u8; 32]; 256]; layer[..hashes.len()].copy_from_slice(hashes);
    while layer.len() > 1 { layer = layer.chunks_exact(2).map(|p| compress(&p[0], &p[1])).collect(); }
    let mut c = [0u8; 32]; c[..16].copy_from_slice(&(hashes.len() as u128).to_le_bytes());
    compress_with_tag(TAG_TXROOT, &layer[0], &c)
}
/// A receipt for that transaction at position 1 of a two-transaction block.
fn receipt(intent: &[u8]) -> String {
    let txid = NativeIntent::from_bytes(intent).unwrap().validate_structure().unwrap().logical_txid.0;
    let hashes = [[3u8; 32], txid];
    let mut parent = vec![0u8; 212]; parent[104..112].copy_from_slice(&400_000u64.to_le_bytes());
    let mut header = vec![0u8; 212]; header[..32].copy_from_slice(&block_id(&BlockHeader::from_bytes(&parent).unwrap()));
    header[64..96].copy_from_slice(&tree_root(&hashes)); header[104..112].copy_from_slice(&400_001u64.to_le_bytes());
    hex::encode(parano1d_authorization::native::receipt::build(&header, &parent, intent, 1, &hashes).expect("receipt"))
}

#[test]
fn trade_received_cases_and_vector() {
    let me = addr(7); let seller = addr(9); let me_s = me.to_string();
    let mut cases = Vec::new();
    let mut case = |name: &str, input: Value, cases: &mut Vec<Value>| -> Value { let out = call(input.clone()); cases.push(json!({"name":name,"input":input,"output":out})); out };

    // (a) one matching output
    let a_out = bal(ONE, me, 558_890_000, 0);
    let (a_tx, a_all) = transfer(seller, vec![a_out]);
    let a_roots: Vec<String> = a_all.iter().map(root).chain([hex::encode(seller.0)]).collect();
    let r = case("a: one matching output", json!({"op":"trade_received","owner":me_s,"asset_id":ONE,"tx_output_roots":a_roots,"openings":[{"opening_hex":ohex(&a_out)}]}), &mut cases);
    assert_eq!(r["ok"], true, "{r}"); assert_eq!(r["units"], "558890000"); assert_eq!(r["outputs"][0]["root"], root(&a_out));

    // (b) two matching outputs, summed; (c) a same-token opening from another transaction is ignored
    let (b1, b2) = (bal(ONE, me, 400_000_000, 0), bal(ONE, me, 158_890_000, 0));
    let (b_tx, b_all) = transfer(seller, vec![b1, b2]);
    let b_roots: Vec<String> = b_all.iter().map(root).chain([hex::encode(seller.0)]).collect();
    let r = case("b: two matching outputs, summed", json!({"op":"trade_received","owner":me_s,"asset_id":ONE,"tx_output_roots":b_roots,"openings":[ohex(&b2), ohex(&b1)]}), &mut cases);
    assert_eq!(r["units"], "558890000"); assert_eq!(r["outputs"].as_array().unwrap().len(), 2); assert_eq!(r["outputs"][0]["root"], root(&b1), "kept in transaction order");
    let proof_b = r["proof"].clone();
    let elsewhere = bal(ONE, me, 77, 0);
    let r = case("c: a same-token opening from another transaction is ignored", json!({"op":"trade_received","owner":me_s,"asset_id":ONE,"tx_output_roots":b_roots,"openings":[ohex(&b1), ohex(&elsewhere), ohex(&b2)]}), &mut cases);
    assert_eq!(r["units"], "558890000");
    // (d) another address's output in the transaction (the counterparty's change) is ignored
    let change = b_all.last().unwrap();
    let r = case("d: another address's output in the transaction is ignored", json!({"op":"trade_received","owner":me_s,"asset_id":ONE,"tx_output_roots":b_roots,"openings":[ohex(&b1), ohex(change)]}), &mut cases);
    assert_eq!(r["units"], "400000000");
    // (e) a different asset whose root is in the list is ignored
    let other = bal(OTHER, me, 5, 0); let mut e_roots = a_roots.clone(); e_roots.push(root(&other));
    let r = case("e: a different asset whose root is in the transaction is ignored", json!({"op":"trade_received","owner":me_s,"asset_id":ONE,"tx_output_roots":e_roots,"openings":[ohex(&a_out), ohex(&other)]}), &mut cases);
    assert_eq!(r["units"], "558890000");
    // (f) duplicates refused: a root twice in the list, or two openings with the same root
    let mut dup = a_roots.clone(); dup.push(a_roots[0].clone());
    let r = case("f1: an output root twice in the list is refused", json!({"op":"trade_received","owner":me_s,"asset_id":ONE,"tx_output_roots":dup,"openings":[ohex(&a_out)]}), &mut cases);
    assert_eq!(r["ok"], false);
    let r = case("f2: two openings with the same root are refused", json!({"op":"trade_received","owner":me_s,"asset_id":ONE,"tx_output_roots":a_roots,"openings":[ohex(&a_out), ohex(&a_out)]}), &mut cases);
    assert_eq!(r["ok"], false);
    // (g) an opening that doesn't decode is refused
    let mut bad = ohex(&a_out); bad.truncate(bad.len() - 2);
    let r = case("g: an undecodable opening is refused", json!({"op":"trade_received","owner":me_s,"asset_id":ONE,"tx_output_roots":a_roots,"openings":[bad]}), &mut cases);
    assert_eq!(r["ok"], false);
    // (h) a locked output counts, with its unlock height
    let h_out = bal(ONE, me, 1_000, 486_433);
    let (_h_tx, h_all) = transfer(seller, vec![h_out]);
    let h_roots: Vec<String> = h_all.iter().map(root).collect();
    let r = case("h: a locked output counts, with its unlock height", json!({"op":"trade_received","owner":me_s,"asset_id":ONE,"tx_output_roots":h_roots,"openings":[ohex(&h_out)]}), &mut cases);
    assert_eq!(r["units"], "1000"); assert_eq!(r["outputs"][0]["unlock_height"], 486_433);
    // zero matches: "0" and no outputs (the caller says "not yet verified")
    let r = case("zero matches", json!({"op":"trade_received","owner":me_s,"asset_id":ONE,"tx_output_roots":a_roots,"openings":[ohex(&elsewhere)]}), &mut cases);
    assert_eq!(r["units"], "0"); assert_eq!(r["outputs"], json!([]));
    // a non-canonical owner is refused
    let r = case("non-canonical owner refused", json!({"op":"trade_received","owner":me_s.to_uppercase(),"asset_id":ONE,"tx_output_roots":a_roots,"openings":[ohex(&a_out)]}), &mut cases);
    assert_eq!(r["ok"], false);

    // receipts: the transaction's output roots come from the receipt's own bytes
    let rb = receipt(&b_tx);
    let r = case("receipt_outputs: the roots of (b)'s transaction", json!({"op":"receipt_outputs","receipt_hex":rb}), &mut cases);
    assert_eq!(r["ok"], true, "{r}"); assert_eq!(r["tx_output_roots"], json!(b_roots)); assert_eq!(r["receipt_checked_against_chain"], false);
    let ins = r["tx_inputs"].as_array().unwrap(); assert_eq!(ins.len(), 2);
    assert!(ins.iter().any(|i| i["slot_index"] == 22 && i["creation_id"] == "78") && ins.iter().any(|i| i["slot_index"] == 21), "the spent inputs, with creation ids: {ins:?}");
    // (i) the proof from (b) checks against the receipt
    let r = case("i: the proof from (b) checks against its receipt", json!({"op":"trade_received_check","proof":proof_b,"receipt_hex":rb}), &mut cases);
    assert_eq!(r["ok"], true, "{r}"); assert_eq!(r["units"], "558890000"); assert_eq!(r["receipt_checked_against_chain"], false);
    // the same proof against another transaction's receipt is refused
    let ra = receipt(&a_tx);
    let r = case("i2: the proof against another transaction's receipt is refused", json!({"op":"trade_received_check","proof":proof_b,"receipt_hex":ra}), &mut cases);
    assert_eq!(r["ok"], false);
    // a proof whose opening is not an output of the transaction is refused
    let mut p2 = proof_b.clone(); p2["openings"] = json!([ohex(&b1), ohex(&elsewhere)]);
    let r = case("i3: a proof with an opening outside the transaction is refused", json!({"op":"trade_received_check","proof":p2,"receipt_hex":rb}), &mut cases);
    assert_eq!(r["ok"], false);
    // a receipt whose summary was edited is refused
    let mut tampered = hex::decode(&rb).unwrap(); let n = tampered.len(); tampered[n - 20] ^= 1;
    let r = case("i4: an edited receipt is refused", json!({"op":"receipt_outputs","receipt_hex":hex::encode(tampered)}), &mut cases);
    assert_eq!(r["ok"], false);

    std::fs::write("/tmp/trade-received-vector.json", serde_json::to_string_pretty(&json!({"v":1,"about":"trade_received / trade_received_check / receipt_outputs cases. Each case: the engine request and its exact answer.","cases":cases})).unwrap()).unwrap();
}
