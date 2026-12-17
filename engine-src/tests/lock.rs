// ONE staking: the engine turns a checked "transfer to myself" plan into the same transfer with that output locked,
// and refuses anything else. The plan here is assembled exactly like the official node's planner (noid_rpc planner.rs
// finish(): native outputs first, recipient then change, then NOID change).
use noid_poseidon2b::primitives::Address;
use noid_tx::native_assets::{transition::{NativeContext, NativeInputClaim, NativeOperation, NativeOutputClaim}, wire::NativeIntent, AssetId, NativeOpening, TokenBalance};
use noid_tx::{TxInput, TxOutput};
use p1w_engine::engine_call;
use serde_json::{json, Value};

const ONE: &str = "d39e112bd3b6fb5bc3d26e9a32676a888850d11de25c8390cd8b5a18e7de4eb8";
fn call(v: Value) -> Value { serde_json::from_str(&engine_call(&v.to_string())).unwrap() }
fn h32(t: &str) -> [u8; 32] { let mut b = [0u8; 32]; hex::decode_to_slice(t, &mut b).unwrap(); b }

/// A node-style plan: `units` of ONE from a 5,000-ONE balance to `recipient`, change back to the owner.
fn plan(master: &str, recipient_self: bool, units: u64) -> (Value, String) {
    let owner_s = call(json!({"op":"address","master_hex":master}))["address"].as_str().unwrap().to_string();
    let owner = Address::parse(&owner_s).unwrap();
    let recipient = if recipient_self { owner } else { Address::parse(call(json!({"op":"address","master_hex":"09".repeat(32)}))["address"].as_str().unwrap()).unwrap() };
    let asset = AssetId(h32(ONE));
    let chain = [7u8; 32]; let epoch = [5u8; 32]; let height = 400_001u64; let fee = 9000u64;
    let have = NativeOpening::TokenBalance(TokenBalance { asset, owner, units: 5_000_000_000, unlock_height: 0 });
    let inputs = vec![
        NativeInputClaim { input: TxInput { slot_index: 21, amount: 0, creation_id: noid_tx::native_assets::native_creation_id(77).unwrap() }, root: have.root(), opening: Some(have) },
        NativeInputClaim { input: TxInput { slot_index: 22, amount: 50_000, creation_id: 78 }, root: owner, opening: None },
    ];
    let to = NativeOpening::TokenBalance(TokenBalance { asset, owner: recipient, units, unlock_height: 0 });
    let change = NativeOpening::TokenBalance(TokenBalance { asset, owner, units: 5_000_000_000 - units, unlock_height: 0 });
    let outputs = vec![
        NativeOutputClaim { output: TxOutput { slot_index: 31, amount: 0, owner: to.root() }, opening: Some(to) },
        NativeOutputClaim { output: TxOutput { slot_index: 32, amount: 0, owner: change.root() }, opening: Some(change) },
        NativeOutputClaim { output: TxOutput { slot_index: 33, amount: 50_000 - fee, owner }, opening: None },
    ];
    let ctx = NativeContext { chain, height, authority: owner, fee };
    let intent = NativeIntent::from_claims(&ctx, epoch, NativeOperation::TransferToken { asset }, inputs, outputs).expect("intent");
    let bytes = intent.to_bytes().unwrap();
    let facts = intent.validate_structure().unwrap();
    let mut parent = vec![0u8; 212]; parent[104..112].copy_from_slice(&(height - 1).to_le_bytes());
    let parent_id = hex::encode(parent_id(&parent));
    let request = json!({"action":"transfer_token","asset_id":ONE,"units":units.to_string(),"recipient":recipient.to_string()});
    let req_bytes = serde_json::to_vec(&serde_json::from_value::<parano1d_authorization::native::types::NativeWalletRequest>(request.clone()).unwrap()).unwrap(); // field order as the node serializes it
    let mut h = blake3::Hasher::new(); h.update(b"NOIDNativeClientPlan1"); h.update(&parent); h.update(&owner.0); h.update(&epoch);
    h.update(&(req_bytes.len() as u32).to_le_bytes()); h.update(&req_bytes); h.update(&bytes);
    let np = json!({"schema_version":1,"plan_id":hex::encode(h.finalize().as_bytes()),"intent_id":hex::encode(facts.canonical_auth().tx_body_hash.0),"owner":owner_s,"candidate_height":height,
        "parent_header_hex":hex::encode(&parent),"chain_id":hex::encode(chain),"epoch_anchor":hex::encode(epoch),"owner_authorization_version":4,"intent_kind":"operation","unsigned_intent_hex":hex::encode(&bytes),
        "review":{"parent_hash":parent_id,"state_root":hex::encode([0u8;32]),"request":request,"fee_micronoid":fee.to_string(),"fee_limit_micronoid":null,"noid_debit_micronoid":fee.to_string(),"noid_credit_micronoid":"0",
          "reserve_deposit_micronoid":null,"initial_buy_cost_micronoid":null,"redemption_micronoid":null,"quoted_output":null,"minimum_output":null,"valid_until":null,"asset_id":ONE,"collection_id":null,"serial":null,"last_serial":null,
          "input_count":2,"output_count":3,"pending_quote":null}});
    (json!({"native_plan":np,"expected_request":request,"expected_chain":hex::encode(chain),"expected_parent_hash":parent_id,"maximum_fee_micronoid":"1000000"}), owner_s)
}
fn parent_id(b: &[u8]) -> [u8; 32] { parano1d_authorization::native::header::block_id(&parano1d_authorization::native::header::BlockHeader::from_bytes(b).unwrap()) }

#[test]
fn lock_plan_is_checked_built_and_signed() {
    let m = "07".repeat(32);
    let (op, owner) = plan(&m, true, 1_000_000_000);
    std::fs::write("/tmp/lock-vector.json", json!({"master":m,"owner":owner,"operation":op,"asset_id":ONE,"units":"1000000000","unlock_height":400_001u64 + 30 * 2880 + 32}).to_string()).unwrap();
    let base = call(json!({"op":"review","operation":op}));
    assert_eq!(base["ok"], true, "the node-style self transfer passes the SDK check: {base}");
    let unlock = 400_001u64 + 30 * 2880 + 32;
    let l = call(json!({"op":"plan_lock","operation":op,"asset_id":ONE,"units":"1000000000","unlock_height":unlock}));
    assert_eq!(l["ok"], true, "{l}");
    assert_ne!(l["review"]["txid"], base["review"]["txid"], "a new transaction id for the locked transfer");
    // the locked output is really in the intent
    let bytes = hex::decode(l["operation"]["native_plan"]["unsigned_intent_hex"].as_str().unwrap()).unwrap();
    let intent = NativeIntent::from_bytes(&bytes).unwrap();
    let locked: Vec<_> = intent.output_openings.iter().flatten().filter_map(|o| if let NativeOpening::TokenBalance(b) = o { Some(*b) } else { None }).collect();
    assert_eq!(locked[0].unlock_height, unlock); assert_eq!(locked[0].units, 1_000_000_000); assert_eq!(locked[0].owner.to_string(), owner); assert_eq!(locked[1].unlock_height, 0);
    intent.checked([7u8; 32], 400_001).expect("the locked transfer is a valid native transition");
    // signing re-checks the lock, and only exactly that lock
    let lock = json!({"asset_id":ONE,"units":"1000000000","unlock_height":unlock});
    let a = call(json!({"op":"authorize","master_hex":m,"operation":l["operation"],"expected_txid":l["review"]["txid"],"expected_lock":lock}));
    assert_eq!(a["ok"], true, "{a}");
    let bad = call(json!({"op":"authorize","master_hex":m,"operation":l["operation"],"expected_txid":l["review"]["txid"],"expected_lock":{"asset_id":ONE,"units":"1000000000","unlock_height":unlock + 1}}));
    assert_eq!(bad["ok"], false, "a different unlock block is refused before signing");
    let bad2 = call(json!({"op":"authorize","master_hex":m,"operation":op,"expected_txid":base["review"]["txid"],"expected_lock":lock}));
    assert_eq!(bad2["ok"], false, "an unlocked plan can't be signed as a lock");
    // and a lock can't be signed as a plain transfer: without lock terms, review and signing both refuse it
    assert_eq!(call(json!({"op":"review","operation":l["operation"]}))["ok"], false, "a locked plan reviewed as a plain transfer is refused");
    assert_eq!(call(json!({"op":"authorize","master_hex":m,"operation":l["operation"],"expected_txid":l["review"]["txid"]}))["ok"], false, "a locked plan signed as a plain transfer is refused");
    assert_eq!(call(json!({"op":"authorize","master_hex":m,"operation":op,"expected_txid":base["review"]["txid"]}))["ok"], true, "a plain transfer still signs normally");
}

#[test]
fn refuses_what_is_not_a_lock() {
    let m = "07".repeat(32);
    let (op, _) = plan(&m, false, 1_000_000_000);
    let r = call(json!({"op":"plan_lock","operation":op,"asset_id":ONE,"units":"1000000000","unlock_height":500000}));
    assert_eq!(r["ok"], false, "a transfer to someone else never becomes a lock: {r}");
    let (op, _) = plan(&m, true, 1_000_000_000);
    for (units, unlock) in [("999", 450_000u64), ("1000000000", 400_001), ("1000000000", 400_001 + 91 * 2880)] {
        let r = call(json!({"op":"plan_lock","operation":op,"asset_id":ONE,"units":units,"unlock_height":unlock}));
        assert_eq!(r["ok"], false, "wrong units or an unlock block out of range is refused: {units} {unlock}");
    }
    let mut tampered = op.clone(); tampered["expected_request"]["units"] = json!("2000000000");
    assert_eq!(call(json!({"op":"plan_lock","operation":tampered,"asset_id":ONE,"units":"2000000000","unlock_height":450000}))["ok"], false, "a plan that doesn't match its request is refused");
}
