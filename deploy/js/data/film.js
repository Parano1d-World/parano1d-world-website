export const FILM_CHAPTERS = [
 {
  "at": 0,
  "title": "How Parano1d works",
  "say": "You send 7 NOID. How does the network know you can spend it, and how does the recipient get paid?",
  "note": "The film follows a hypothetical 7 NOID payment. The lights, nonce counter, peer layout and time scale are illustrative. No live chain data or wallet connection is required.",
  "source": "https://docs.parano1d.org/architecture/overview"
 },
 {
  "at": 10,
  "title": "Prove the right to spend",
  "say": "Your wallet makes a zero-knowledge proof for this exact payment. The spending secret stays private. The amount is public.",
  "note": "The wallet creates a fresh authorization proof for this transaction. It hides the spending secret. Addresses, amounts, fees and references to prior outputs are public. The miner separately proves the inputs are still spendable.",
  "source": "https://docs.parano1d.org/concepts/signatureless-ownership"
 },
 {
  "at": 20,
  "title": "Why no signature?",
  "say": "An ordinary address is a hash of a 256-bit secret. The wallet proves knowledge of that secret without an elliptic-curve signature.",
  "note": "The wallet derives an owner secret for each address. Poseidon2b hashes that secret into the address. The proof binds the owner to the complete payment ID. Changing an output or fee invalidates the authorization. Ordinary spends use no elliptic-curve signature.",
  "source": "https://docs.parano1d.org/concepts/signatureless-ownership"
 },
 {
  "at": 30,
  "title": "Two kinds of identity",
  "say": "Hash-based spending proofs aim to resist quantum attacks. Nodes use Ed25519 signatures for peer identity. A peer key cannot spend NOID.",
  "note": "A sufficiently capable quantum computer running Shor’s algorithm could undermine elliptic-curve signatures. Ordinary Parano1d spending avoids that assumption. It relies on Poseidon2b and a proof system using binary-field arithmetic, including FROST-GKR and FRI-Binius. The project’s Category 1 assessment is conditional. It carries no NIST certification. Ed25519 still authenticates network peers and has no spending authority.",
  "source": "https://docs.parano1d.org/protocol/security-model"
 },
 {
  "at": 40,
  "title": "Relay the payment",
  "say": "Nodes check the payment’s format, proof and possible conflicts before relaying it. The payment is still pending.",
  "note": "Each node applies its own admission policy and checks authorization and conflicts. A payment can enter one node’s pending pool, or mempool, without entering a block. Relay time, block inclusion and finality measure different events.",
  "source": "https://docs.parano1d.org/architecture/networking"
 },
 {
  "at": 50,
  "title": "Where the money goes",
  "say": "A miner groups compatible payments. In this example, spending 10 NOID frees one slot. Payment and change fill two empty slots.",
  "note": "10.00 NOID in = 7.00 to the recipient + 2.97 back to the sender + 0.03 in fees. The example creates one net new slot. Its growth charge is burned. The miner may claim the rest of the fee. The fee shown is illustrative. Actual minimums depend on input and output counts and state occupancy.",
  "source": "https://docs.parano1d.org/protocol/transactions"
 },
 {
  "at": 60,
  "title": "One payment, one ID",
  "say": "Our payment fits on one page. A page holds up to eight inputs and two outputs. A larger payment can span pages and still count as one transaction.",
  "note": "A 323-byte Tx8x2 page can describe up to eight inputs and two outputs. An ordinary payment can span up to 128 pages if it fits the selected block limits. The pages share one transaction ID, one fee and one separate authorization capsule. The whole payment succeeds or fails together.",
  "source": "https://docs.parano1d.org/protocol/transactions"
 },
 {
  "at": 70,
  "title": "How a block fills",
  "say": "A miner selects compatible payments by fee rate from its pending pool. Pages, inputs and calls have limits. Miners can also build partial blocks.",
  "note": "The first highlighted page carries our payment. The Small example fills 63 user pages with one-page payments. The primary mining reward is separate. An extra required system page reduces user room to 62 pages in Small or Native and 205 in Large. Inputs, calls, state and other proof limits can bind earlier.",
  "source": "https://docs.parano1d.org/protocol/parameters"
 },
 {
  "at": 80,
  "title": "Three ways to build a block",
  "say": "Miners compare Small and Native blocks and can enable Large. They choose the candidate with the most claimable fees and build one proof.",
  "note": "Small and Native each allow 63 pages. Native adds operations such as token trades and NFTs. Optional Large allows 206 pages for ordinary payments and ABI 3 calls. Each class limits ordinary live inputs to 504 and calls to 63. A call uses one page and one input. Large can fit 63 calls plus 143 one-page payments if the other limits allow.",
  "source": "https://docs.parano1d.org/reference/performance"
 },
 {
  "at": 90,
  "title": "How fast can payments go?",
  "say": "Divide one-page payments by the 30-second target interval. These are capacity estimates. Actual rates depend on demand, block mix and timing.",
  "note": "At the 30-second target, 63 ÷ 30 = 2.10 and 206 ÷ 30 ≈ 6.87 one-page payments per second. These examples assume full blocks, enough inputs and no extra system page. Actual TPS requires counting included logical transactions over elapsed time. Multi-page payments count once. The figures here are calculated capacity estimates.",
  "source": "https://docs.parano1d.org/reference/performance"
 },
 {
  "at": 100,
  "title": "Prove the update",
  "say": "The miner proves the proposed state change. The new proof also checks the previous proof, linking the update back to the first block.",
  "note": "HistoryStep checks the prior recursive proof while proving the new transition. For a fixed proof profile, checking the most recent proof takes bounded work as history grows. Reading headers and downloading the current state still take time.",
  "source": "https://docs.parano1d.org/protocol/consensus"
 },
 {
  "at": 110,
  "title": "Find a winning nonce",
  "say": "Once the proof is ready, miners vary a number called a nonce until the Poseidon2b header hash falls below the target.",
  "note": "The node fixes the proven block contents before trying a 128-bit nonce. A valid Poseidon2b digest must be strictly below the target. ASERT adjusts difficulty toward a mean of 30 seconds for the whole interval, including preparation, proving, search and propagation. A specific payment has no guaranteed inclusion time.",
  "source": "https://docs.parano1d.org/architecture/mining"
 },
 {
  "at": 120,
  "title": "Check the block",
  "say": "Peers announce the header first. Nodes fetch the body and verify the recursive proof, state change and proof of work.",
  "note": "For a new block, a node obtains the matching body and recursive proof after the header announcement. It checks parent linkage, timestamp, exact target, proof of work, payment and reward rules, resulting state and proof. A successful hash alone cannot make invalid data valid.",
  "source": "https://docs.parano1d.org/protocol/consensus"
 },
 {
  "at": 130,
  "title": "Which chain wins?",
  "say": "Of the valid chains that preserve finalized history, the one with the most total work wins. Here it includes your 7 NOID payment.",
  "note": "For clarity each pictured block adds the same work. In the protocol, each block’s contribution depends on the target. When work ties, the lexicographically smaller tip hash wins. Nodes reject forks that alter finalized history. A rollback must be less than 18 blocks.",
  "source": "https://docs.parano1d.org/protocol/consensus"
 },
 {
  "at": 140,
  "title": "The forgotten chain",
  "say": "Nodes keep headers permanently. They can drop older block bodies because proofs carry forward the history of valid updates. Others may keep copies.",
  "note": "Nodes keep permanent headers and the current state. The standard serving window covers 42 recent blocks. Old bodies can leave active storage. Local caches, independent archives and saved receipts can outlast the window. Pruning never guarantees global deletion or anonymity.",
  "source": "https://docs.parano1d.org/architecture/overview"
 },
 {
  "at": 150,
  "title": "What a node can skip",
  "say": "Compare 100,000 headers at 212 bytes each with 63 payment pages per block. A new node can skip the old pages. State and proofs still add data.",
  "note": "For 100,000 hypothetical blocks, 100,000 × 212 header bytes = 21.2 MB. With 63 payment pages each, 100,000 × 63 × 323 bytes = 2,034.9 MB of page data. These are separate components measured in decimal MB. A real sync also includes state, proofs, recent blocks, verification data and network overhead. These numbers do not predict total bandwidth or a fixed speedup.",
  "source": "https://docs.parano1d.org/protocol/parameters"
 },
 {
  "at": 160,
  "title": "A new node joins",
  "say": "A new node checks headers, a proven snapshot and recent blocks. Skipping old execution saves work. Sync time depends on data, bandwidth and hardware.",
  "note": "In deep sync the node validates headers and total work, checks a proof at the finalized boundary, verifies snapshot segments and reconstructs the state root. It then verifies the tip proof and applies up to 18 recent linked bodies. A node at most 18 blocks behind can take the shorter path. Sync duration depends on chain height, live state, peers and hardware.",
  "source": "https://docs.parano1d.org/architecture/synchronization"
 },
 {
  "at": 170,
  "title": "A node on your phone",
  "say": "Parano1d World’s apps for iPhone, Android and Mac each run their own node. In this example, Paramo1d runs its own node on a supported Android phone.",
  "note": "Parano1d World includes web, mobile and desktop wallets. The relay illustrated here uses a separate app. Paramo1d for supported Android phones verifies chain evidence locally. Its normal mode uses a configured RPC service for transport. Paranoid mode talks directly to peers. Offline, Bluetooth can deliver an authorized packet to a nearby helper who has internet access. The helper can return a receipt but cannot decide whether the payment is valid. Other wallet apps may work differently.",
  "source": "https://github.com/ignotusnemo/paramo1d/blob/main/android/README.md"
 },
 {
  "at": 180,
  "title": "Check the receipt offline",
  "say": "The phone combines the payment with eight sibling hashes to rebuild the transaction root. A match proves inclusion under that root.",
  "note": "The receipt supplies the payment, its position and count, eight sibling hashes, claimed root and height. The phone rebuilds the root through a 256-leaf tree. A match proves inclusion relative to the supplied root. It still needs an independently verified header. Save receipts separately because restoring a spending secret alone cannot recreate them.",
  "source": "https://docs.parano1d.org/concepts/receipts"
 },
 {
  "at": 190,
  "title": "Did the 7 NOID arrive?",
  "say": "The phone checks the recipient and amount, then matches the root to its verified header at that height. Finality comes 18 blocks later.",
  "note": "Paramo1d checks the expected transaction ID or the invoice recipient and amount. It verifies inclusion against the header at the claimed height, including the root and timestamp. If the phone is behind, it must catch up. A payment in block H reaches the app’s finalized boundary at H + 18 if it remains on that chain. At target pace those 18 additional blocks take about nine minutes after inclusion.",
  "source": "https://github.com/ignotusnemo/paramo1d/blob/b2952cae609c274b9dee52dda1b8d438de1f79c1/src/courier_api.rs#L357-L415"
 }
];
