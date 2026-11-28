use p1w_engine::engine_call;
use serde_json::{json, Value};
#[test]
fn plan_authorize_verify() {
    let m = "07".repeat(32);
    let me: Value = serde_json::from_str(&engine_call(&json!({"op":"address","master_hex":m}).to_string())).unwrap();
    let owner = me["address"].as_str().unwrap().to_string();
    let to: Value = serde_json::from_str(&engine_call(&json!({"op":"address","master_hex":"09".repeat(32)}).to_string())).unwrap();
    println!("owner {owner}");
    let plan: Value = serde_json::from_str(&engine_call(&json!({"op":"plan_payment","owner":owner,"to":to["address"],"amount_micronoid":"1500000","anchor_hex":"ab".repeat(32),
        "slots":[{"slot_index":11,"value":2000000u64,"creation_id":5u64,"owner":owner,"empty":false},{"slot_index":12,"value":900000u64,"creation_id":(0u64),"owner":"o1other","empty":false}],"fees":[9000u64,12000u64],"empty":[11,40,41]}).to_string())).unwrap();
    assert_eq!(plan["ok"], true, "{plan}");
    let t = std::time::Instant::now();
    let a: Value = serde_json::from_str(&engine_call(&json!({"op":"authorize","master_hex":m,"operation":plan["operation"],"expected_txid":plan["review"]["txid"]}).to_string())).unwrap();
    println!("authorize {:?} {}", t.elapsed(), a["ok"]);
    assert_eq!(a["ok"], true, "{a}");
    let wrong: Value = serde_json::from_str(&engine_call(&json!({"op":"authorize","master_hex":"09".repeat(32),"operation":plan["operation"]}).to_string())).unwrap();
    assert_eq!(wrong["ok"], false);
    let v: Value = serde_json::from_str(&engine_call(&json!({"op":"verify_intent","intent_hex":a["intent_hex"],"height":"400000"}).to_string())).unwrap();
    println!("verify {v}");
    std::fs::write("/tmp/engine-vector.json", json!({"master":m,"owner":owner,"plan":plan,"intent":a}).to_string()).unwrap();
}
