# Contract Events Reference

> **Auto-generated / CI-verified**: Generated from Soroban contract sources by `scripts/check-contract-events.py`.
> Do not edit by hand — run `python3 scripts/check-contract-events.py --write` to regenerate, and `python3 scripts/check-contract-events.py --check` to verify freshness.

For full indexer ingestion rules and schema evolution invariants, see [`onchain/docs/event-schema.md`](onchain/docs/event-schema.md).

---

## StellarHunts Game Contract (`onchain/contracts/stellar_hunts`)

| Topic Symbol | Emitter Entrypoint(s) | Payload Tuple | Payload Types | Trigger Condition |
| :--- | :--- | :--- | :--- | :--- |
| `game_initialized` | `init()` | `(admin, schema_version)` | `(Address, u32)` | Contract `init()` called successfully |
| `upgrader_updated` | `set_upgrader()` | `(upgrader,)` | `(Address,)` | `set_upgrader()` called by admin |
| `contract_upgraded` | `upgrade()` | `(upgrader, new_wasm_hash)` | `(Address, BytesN<32>)` | `upgrade()` invoked by authorized upgrader |
| `admin_transfer_proposed` | `propose_admin()` | `(current_admin, new_admin)` | `(Address, Address)` | `propose_admin()` called by active admin |
| `admin_transfer_accepted` | `accept_admin()` | `(previous_admin, new_admin)` | `(Address, Address)` | `accept_admin()` called by pending admin |
| `role_granted` | `grant_role()` | `(account, role)` | `(Address, Role)` | `grant_role()` called by admin |
| `role_revoked` | `revoke_role()` | `(account, role)` | `(Address, Role)` | `revoke_role()` called by admin |
| `question_added` | `add_question()`, `add_question_with_hash()` | `(question_id, level)` | `(u64, Levels)` | `add_question()` or `add_question_with_hash()` saves a new puzzle |
| `question_updated` | `update_question()` | `(question_id, level)` | `(u64, Levels)` | `update_question()` updates puzzle details/level |
| `question_per_level_updated` | `set_question_per_level()` | `(amount,)` | `(u32,)` | `set_question_per_level()` updates level capacity |
| `question_retired` | `retire_question()` | `(question_id,)` | `(u64,)` | `retire_question()` soft-deletes a puzzle |
| `nft_contract_updated` | `set_nft_contract_address()` | `(old_address, new_address)` | `(Option<Address>, Address)` | `set_nft_contract_address()` re-points NFT contract |
| `reward_token_updated` | `set_reward_token()` | `(token,)` | `(Address,)` | `set_reward_token()` configures reward payout token |
| `level_completed` | `submit_answer()` | `(caller, completed_level, next_level)` | `(Address, Levels, Levels)` | Final active question in level answered correctly |
| `answer_submitted` | `submit_answer()` | `(caller, question_id, level, is_correct)` | `(Address, u64, Levels, bool)` | Player calls `submit_answer()` |
| `puzzle_completed` | `complete_puzzle()` | `(caller, puzzle_id)` | `(Address, u64)` | `complete_puzzle()` verifies solution hash and records completion |
| `puzzle_nft_claimed` | `claim_puzzle_nft()` | `(caller, puzzle_id)` | `(Address, u64)` | `claim_puzzle_nft()` mints puzzle completion NFT reward |
| `reward_paid` | `try_payout_reward()` | `(recipient, puzzle_id, amount)` | `(Address, u64, i128)` | Reward token payout transferred during puzzle completion or claim |
| `hint_requested` | `request_hint()` | `(caller, question_id, level)` | `(Address, u64, Levels)` | Player requests hint via `request_hint()` |
| `level_badge_minted` | `mint_level_badge()` | `(player, level)` | `(Address, Levels)` | Player claims level completion NFT badge |
| `contract_paused` | `pause()` | `(admin,)` | `(Address,)` | Admin invokes `pause()` |
| `contract_unpaused` | `unpause()` | `(admin,)` | `(Address,)` | Admin invokes `unpause()` |
| `event_created` | `create_event()` | `(event_id, start_time, end_time, multiplier_bps)` | `(u64, u64, u64, u32)` | Admin creates hunt event via `create_event()` |
| `badge_staked` | `stake_badge()` | `(player, event_id, level)` | `(Address, u64, Levels)` | Player stakes level badge in active event |
| `badge_unstaked` | `unstake_badge()` | `(player, event_id, level)` | `(Address, u64, Levels)` | Player unstakes badge from event |
| `stake_slashed` | `slash_expired_stake()` | `(player, event_id, level)` | `(Address, u64, Levels)` | Stake is slashed after event expires |
| `schema_migrated` | `migrate_schema()` | `(from_version, to_version)` | `(u32, u32)` | Admin runs `migrate_schema()` |
| `player_initialized` | `initialize_player_progress()` | `(player, initial_level)` | `(Address, Levels)` | First player interaction auto-initializes progress |

---

## StellarHunts NFT Contract (`onchain/contracts/stellar_hunts_nft`)

| Topic Symbol | Emitter Entrypoint(s) | Payload Tuple | Payload Types | Trigger Condition |
| :--- | :--- | :--- | :--- | :--- |
| `nft_initialized` | `init()` | `(admin, game_contract)` | `(Address, Address)` | NFT contract `init()` called successfully |
| `admin_transfer_proposed` | `propose_admin()` | `(admin, new_admin)` | `(Address, Address)` | `propose_admin()` called by active admin |
| `admin_transfer_accepted` | `accept_admin()` | `(previous_admin, new_admin)` | `(Address, Address)` | `accept_admin()` called by pending admin |
| `nft_contract_paused` | `pause()` | `(admin,)` | `(Address,)` | Admin invokes `pause()` |
| `nft_contract_unpaused` | `unpause()` | `(admin,)` | `(Address,)` | Admin invokes `unpause()` |
| `level_badge_minted` | `mint_level_badge()` | `(recipient, level, minter, admin)` | `(Address, Levels, Address, Address)` | `mint_level_badge()` executed |
| `puzzle_reward_minted` | `mint_puzzle_reward_nft()` | `(recipient, puzzle_id, puzzle_name, difficulty)` | `(Address, u64, String, String)` | `mint_puzzle_reward_nft()` executed |
| `minter_role_granted` | `grant_minter_role()` | `(account,)` | `(Address,)` | Admin calls `grant_minter_role()` |
| `minter_role_revoked` | `revoke_minter_role()` | `(account,)` | `(Address,)` | Admin calls `revoke_minter_role()` |

---

## Updating Contract Event Documentation

Whenever an `env.events().publish(...)` call is added, modified, or removed under `onchain/contracts/`:

1. Update `EVENT_REGISTRY` in `scripts/check-contract-events.py` if adding/removing a topic or changing payload types.
2. Regenerate the documentation:
   ```bash
   python3 scripts/check-contract-events.py --write
   ```
3. Verify no drift remains:
   ```bash
   python3 scripts/check-contract-events.py --check
   ```
