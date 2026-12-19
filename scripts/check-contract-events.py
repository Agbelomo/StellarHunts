#!/usr/bin/env python3
"""Generate or verify Soroban contract event documentation against Rust sources.

Parses every `env.events().publish(...)` call in the compiled Soroban contract
crates (`stellar_hunts` and `stellar_hunts_nft`), validates that every emitted
event is accounted for in the canonical event schema (`onchain/docs/event-schema.md`)
and the root `Contract-events.md` summary, and either checks freshness (`--check`,
default) or regenerates both Markdown files (`--write` / `--generate`).

Usage:
    python3 scripts/check-contract-events.py --check
    python3 scripts/check-contract-events.py --write
"""

from __future__ import annotations

import argparse
import re
import sys
from dataclasses import dataclass
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent

CONTRACTS = (
    (
        "stellar-hunts",
        "StellarHunts Game Contract (`stellar-hunts`)",
        REPO_ROOT / "onchain" / "contracts" / "stellar_hunts" / "src" / "lib.rs",
    ),
    (
        "stellar-hunts-nft",
        "StellarHunts NFT Contract (`stellar-hunts-nft`)",
        REPO_ROOT / "onchain" / "contracts" / "stellar_hunts_nft" / "src" / "lib.rs",
    ),
)

EVENT_SCHEMA_DOC = REPO_ROOT / "onchain" / "docs" / "event-schema.md"
ROOT_EVENTS_DOC = REPO_ROOT / "Contract-events.md"


@dataclass(frozen=True)
class EventSpec:
    payload_tuple: str
    payload_types: str
    trigger: str


# Canonical payload metadata keyed by (contract_name, topic_symbol).
# When adding or changing a `publish(...)` call in Rust, update this registry
# and run `python3 scripts/check-contract-events.py --write`.
EVENT_REGISTRY: dict[tuple[str, str], EventSpec] = {
    # ── stellar-hunts (game contract) ─────────────────────────────────────
    ("stellar-hunts", "game_initialized"): EventSpec(
        "(admin, schema_version)",
        "(Address, u32)",
        "Contract `init()` called successfully",
    ),
    ("stellar-hunts", "upgrader_updated"): EventSpec(
        "(upgrader,)",
        "(Address,)",
        "`set_upgrader()` called by admin",
    ),
    ("stellar-hunts", "contract_upgraded"): EventSpec(
        "(upgrader, new_wasm_hash)",
        "(Address, BytesN<32>)",
        "`upgrade()` invoked by authorized upgrader",
    ),
    ("stellar-hunts", "admin_transfer_proposed"): EventSpec(
        "(current_admin, new_admin)",
        "(Address, Address)",
        "`propose_admin()` called by active admin",
    ),
    ("stellar-hunts", "admin_transfer_accepted"): EventSpec(
        "(previous_admin, new_admin)",
        "(Address, Address)",
        "`accept_admin()` called by pending admin",
    ),
    ("stellar-hunts", "role_granted"): EventSpec(
        "(account, role)",
        "(Address, Role)",
        "`grant_role()` called by admin",
    ),
    ("stellar-hunts", "role_revoked"): EventSpec(
        "(account, role)",
        "(Address, Role)",
        "`revoke_role()` called by admin",
    ),
    ("stellar-hunts", "question_added"): EventSpec(
        "(question_id, level)",
        "(u64, Levels)",
        "`add_question()` or `add_question_with_hash()` saves a new puzzle",
    ),
    ("stellar-hunts", "question_updated"): EventSpec(
        "(question_id, level)",
        "(u64, Levels)",
        "`update_question()` updates puzzle details/level",
    ),
    ("stellar-hunts", "question_per_level_updated"): EventSpec(
        "(amount,)",
        "(u32,)",
        "`set_question_per_level()` updates level capacity",
    ),
    ("stellar-hunts", "question_retired"): EventSpec(
        "(question_id,)",
        "(u64,)",
        "`retire_question()` soft-deletes a puzzle",
    ),
    ("stellar-hunts", "nft_contract_updated"): EventSpec(
        "(old_address, new_address)",
        "(Option<Address>, Address)",
        "`set_nft_contract_address()` re-points NFT contract",
    ),
    ("stellar-hunts", "reward_token_updated"): EventSpec(
        "(token,)",
        "(Address,)",
        "`set_reward_token()` configures reward payout token",
    ),
    ("stellar-hunts", "level_completed"): EventSpec(
        "(caller, completed_level, next_level)",
        "(Address, Levels, Levels)",
        "Final active question in level answered correctly",
    ),
    ("stellar-hunts", "answer_submitted"): EventSpec(
        "(caller, question_id, level, is_correct)",
        "(Address, u64, Levels, bool)",
        "Player calls `submit_answer()`",
    ),
    ("stellar-hunts", "puzzle_completed"): EventSpec(
        "(caller, puzzle_id)",
        "(Address, u64)",
        "`complete_puzzle()` verifies solution hash and records completion",
    ),
    ("stellar-hunts", "puzzle_nft_claimed"): EventSpec(
        "(caller, puzzle_id)",
        "(Address, u64)",
        "`claim_puzzle_nft()` mints puzzle completion NFT reward",
    ),
    ("stellar-hunts", "reward_paid"): EventSpec(
        "(recipient, puzzle_id, amount)",
        "(Address, u64, i128)",
        "Reward token payout transferred during puzzle completion or claim",
    ),
    ("stellar-hunts", "hint_requested"): EventSpec(
        "(caller, question_id, level)",
        "(Address, u64, Levels)",
        "Player requests hint via `request_hint()`",
    ),
    ("stellar-hunts", "level_badge_minted"): EventSpec(
        "(player, level)",
        "(Address, Levels)",
        "Player claims level completion NFT badge",
    ),
    ("stellar-hunts", "contract_paused"): EventSpec(
        "(admin,)",
        "(Address,)",
        "Admin invokes `pause()`",
    ),
    ("stellar-hunts", "contract_unpaused"): EventSpec(
        "(admin,)",
        "(Address,)",
        "Admin invokes `unpause()`",
    ),
    ("stellar-hunts", "event_created"): EventSpec(
        "(event_id, start_time, end_time, multiplier_bps)",
        "(u64, u64, u64, u32)",
        "Admin creates hunt event via `create_event()`",
    ),
    ("stellar-hunts", "badge_staked"): EventSpec(
        "(player, event_id, level)",
        "(Address, u64, Levels)",
        "Player stakes level badge in active event",
    ),
    ("stellar-hunts", "badge_unstaked"): EventSpec(
        "(player, event_id, level)",
        "(Address, u64, Levels)",
        "Player unstakes badge from event",
    ),
    ("stellar-hunts", "stake_slashed"): EventSpec(
        "(player, event_id, level)",
        "(Address, u64, Levels)",
        "Stake is slashed after event expires",
    ),
    ("stellar-hunts", "schema_migrated"): EventSpec(
        "(from_version, to_version)",
        "(u32, u32)",
        "Admin runs `migrate_schema()`",
    ),
    ("stellar-hunts", "player_initialized"): EventSpec(
        "(player, initial_level)",
        "(Address, Levels)",
        "First player interaction auto-initializes progress",
    ),
    # ── stellar-hunts-nft (NFT badge contract) ────────────────────────────
    ("stellar-hunts-nft", "nft_initialized"): EventSpec(
        "(admin, game_contract)",
        "(Address, Address)",
        "NFT contract `init()` called successfully",
    ),
    ("stellar-hunts-nft", "admin_transfer_proposed"): EventSpec(
        "(admin, new_admin)",
        "(Address, Address)",
        "`propose_admin()` called by active admin",
    ),
    ("stellar-hunts-nft", "admin_transfer_accepted"): EventSpec(
        "(previous_admin, new_admin)",
        "(Address, Address)",
        "`accept_admin()` called by pending admin",
    ),
    ("stellar-hunts-nft", "nft_contract_paused"): EventSpec(
        "(admin,)",
        "(Address,)",
        "Admin invokes `pause()`",
    ),
    ("stellar-hunts-nft", "nft_contract_unpaused"): EventSpec(
        "(admin,)",
        "(Address,)",
        "Admin invokes `unpause()`",
    ),
    ("stellar-hunts-nft", "level_badge_minted"): EventSpec(
        "(recipient, level, minter, admin)",
        "(Address, Levels, Address, Address)",
        "`mint_level_badge()` executed",
    ),
    ("stellar-hunts-nft", "puzzle_reward_minted"): EventSpec(
        "(recipient, puzzle_id, puzzle_name, difficulty)",
        "(Address, u64, String, String)",
        "`mint_puzzle_reward_nft()` executed",
    ),
    ("stellar-hunts-nft", "minter_role_granted"): EventSpec(
        "(account,)",
        "(Address,)",
        "Admin calls `grant_minter_role()`",
    ),
    ("stellar-hunts-nft", "minter_role_revoked"): EventSpec(
        "(account,)",
        "(Address,)",
        "Admin calls `revoke_minter_role()`",
    ),
}

PUBLISH_PATTERN = re.compile(
    r'events\(\)\s*\.publish\(\s*\(\s*Symbol::new\([^,]+,\s*"([a-z0-9_]+)"\s*\)\s*,?\s*\)\s*,\s*(\([^;]+?\))\s*,?\s*\)',
    re.DOTALL,
)


def tuple_arity(tuple_expr: str) -> int:
    """Count top-level tuple elements in a Rust/doc tuple expression like `(a, b)` or `(a,)`."""
    inner = tuple_expr.strip()
    if inner.startswith("(") and inner.endswith(")"):
        inner = inner[1:-1].strip()
    if not inner:
        return 0
    depth = 0
    parts: list[str] = []
    current: list[str] = []
    for ch in inner:
        if ch in "([<":
            depth += 1
            current.append(ch)
        elif ch in ")]>":
            depth -= 1
            current.append(ch)
        elif ch == "," and depth == 0:
            parts.append("".join(current).strip())
            current = []
        else:
            current.append(ch)
    tail = "".join(current).strip()
    if tail:
        parts.append(tail)
    return len(parts)


@dataclass(frozen=True)
class ExtractedEvent:
    contract: str
    topic: str
    arity: int
    functions: tuple[str, ...]


def find_enclosing_fn(source: str, offset: int) -> str:
    prefix = source[:offset]
    matches = list(re.finditer(r"\b(?:pub\s+)?fn\s+([a-zA-Z0-9_]+)\s*\(", prefix))
    return matches[-1].group(1) if matches else "<unknown>"


def extract_contract_events(contract_name: str, rust_path: Path) -> list[ExtractedEvent]:
    source = rust_path.read_text(encoding="utf-8")
    by_topic: dict[str, tuple[int, list[str]]] = {}

    for match in PUBLISH_PATTERN.finditer(source):
        topic = match.group(1)
        payload_expr = match.group(2)
        arity = tuple_arity(payload_expr)
        fn_name = find_enclosing_fn(source, match.start())

        if topic in by_topic:
            prev_arity, fns = by_topic[topic]
            if prev_arity != arity:
                raise ValueError(
                    f"{contract_name} emits topic '{topic}' with inconsistent payload arity "
                    f"({prev_arity} vs {arity})"
                )
            if fn_name not in fns:
                fns.append(fn_name)
        else:
            by_topic[topic] = (arity, [fn_name])

    return [
        ExtractedEvent(
            contract=contract_name,
            topic=topic,
            arity=arity,
            functions=tuple(fns),
        )
        for topic, (arity, fns) in by_topic.items()
    ]


def validate_against_registry(extracted: dict[str, list[ExtractedEvent]]) -> list[str]:
    errors: list[str] = []
    seen_keys: set[tuple[str, str]] = set()

    for contract_name, events in extracted.items():
        for ev in events:
            key = (contract_name, ev.topic)
            seen_keys.add(key)
            spec = EVENT_REGISTRY.get(key)
            if spec is None:
                errors.append(
                    f"Undocumented contract event `{ev.topic}` (arity {ev.arity}) in "
                    f"`{contract_name}` (emitted by {', '.join(ev.functions)}). "
                    "Add it to EVENT_REGISTRY in scripts/check-contract-events.py and run --write."
                )
                continue
            reg_tuple_arity = tuple_arity(spec.payload_tuple)
            reg_types_arity = tuple_arity(spec.payload_types)
            if ev.arity != reg_tuple_arity or ev.arity != reg_types_arity:
                errors.append(
                    f"Arity mismatch for `{contract_name}::{ev.topic}`: Rust emits {ev.arity} "
                    f"field(s), registry documents tuple={reg_tuple_arity}, types={reg_types_arity}."
                )

    for key in EVENT_REGISTRY:
        if key not in seen_keys:
            errors.append(
                f"Stale registry entry `{key[0]}::{key[1]}` is no longer emitted by Rust sources."
            )

    return errors


def render_event_table(events: list[ExtractedEvent], include_functions: bool = False) -> str:
    if include_functions:
        lines = [
            "| Topic Symbol | Emitter Entrypoint(s) | Payload Tuple | Payload Types | Trigger Condition |",
            "| :--- | :--- | :--- | :--- | :--- |",
        ]
    else:
        lines = [
            "| Topic Symbol | Payload Tuple | Payload Types | Trigger Condition |",
            "| :--- | :--- | :--- | :--- |",
        ]

    for ev in events:
        spec = EVENT_REGISTRY[(ev.contract, ev.topic)]
        if include_functions:
            fns = ", ".join(f"`{fn}()`" for fn in ev.functions)
            lines.append(
                f"| `{ev.topic}` | {fns} | `{spec.payload_tuple}` | `{spec.payload_types}` | {spec.trigger} |"
            )
        else:
            lines.append(
                f"| `{ev.topic}` | `{spec.payload_tuple}` | `{spec.payload_types}` | {spec.trigger} |"
            )

    return "\n".join(lines)


def render_event_schema_md(extracted: dict[str, list[ExtractedEvent]]) -> str:
    game_table = render_event_table(extracted["stellar-hunts"], include_functions=False)
    nft_table = render_event_table(extracted["stellar-hunts-nft"], include_functions=False)

    return f"""# StellarHunts On-Chain Event Schema

> **Auto-generated / CI-verified**: Run `python3 scripts/check-contract-events.py --write` after modifying contract events. CI enforces freshness via `python3 scripts/check-contract-events.py --check`.

This document specifies the canonical event schema emitted by StellarHunts Soroban smart contracts (`stellar-hunts` and `stellar-hunts-nft`). Indexers, analytics services, and off-chain daemons can rely on this specification for parsing and indexing on-chain state transitions.

---

## 1. Design & Versioning Invariants

1. **Positional Payload Invariant**: Soroban SDK emits event payloads as positional tuples. Decoders rely on exact field ordering and types. Fields must **never** be reordered or removed in existing topics.
2. **Schema Evolution**:
   - Minor additions that extend an existing event should be added by introducing a new topic (e.g. `answer_submitted_v2`) or documenting appended fields with backward-compatible decoders.
   - Topics use snake_case symbols (e.g. `question_added`, `badge_staked`).
3. **Emitter Namespacing**:
   - `stellar-hunts` (game contract) and `stellar-hunts-nft` (NFT badge contract) each have distinct contract addresses.
   - Topics that share similar names (e.g., `level_badge_minted`) are distinguished by their contract address and payload arity (see table below).

---

## 2. StellarHunts Game Contract (`stellar-hunts`) Events

All mutating entrypoints publish structured events.

{game_table}

---

## 3. StellarHunts NFT Contract (`stellar-hunts-nft`) Events

{nft_table}

> **Note on `level_badge_minted` topic**:
> - When emitted by `stellar-hunts`, payload is `(player, level)` (2 elements).
> - When emitted by `stellar-hunts-nft`, payload is `(recipient, level, minter, admin)` (4 elements).
> Indexers must either match on contract address or discriminate based on payload tuple length.

---

## 4. Indexer Ingestion & Validation Guidelines

1. **Extract Topics**: Topic 0 is the Symbol identifier.
2. **Arity Validation**: Match tuple element count against table above.
3. **Type Conversions**:
   - `Address`: Stellar StrKey format (`G...` or `C...`).
   - `u64`: Unsigned 64-bit integer (represented as bigint or string in JS).
   - `u32`: Unsigned 32-bit integer.
   - `i128`: Signed 128-bit integer (token amounts in stroops / smallest unit).
   - `Levels`: Enum variants `0: Easy`, `1: Medium`, `2: Hard`, `3: Master`.
   - `Role`: Enum variants `Minter`, `Upgrader`.
   - `String`: UTF-8 Soroban string.
   - `bool`: Boolean `true` or `false`.
   - `BytesN<32>`: 32-byte hex-encoded string.
"""


def render_root_contract_events_md(extracted: dict[str, list[ExtractedEvent]]) -> str:
    game_table = render_event_table(extracted["stellar-hunts"], include_functions=True)
    nft_table = render_event_table(extracted["stellar-hunts-nft"], include_functions=True)

    return f"""# Contract Events Reference

> **Auto-generated / CI-verified**: Generated from Soroban contract sources by `scripts/check-contract-events.py`.
> Do not edit by hand — run `python3 scripts/check-contract-events.py --write` to regenerate, and `python3 scripts/check-contract-events.py --check` to verify freshness.

For full indexer ingestion rules and schema evolution invariants, see [`onchain/docs/event-schema.md`](onchain/docs/event-schema.md).

---

## StellarHunts Game Contract (`onchain/contracts/stellar_hunts`)

{game_table}

---

## StellarHunts NFT Contract (`onchain/contracts/stellar_hunts_nft`)

{nft_table}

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
"""


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument(
        "--check",
        action="store_true",
        help="Verify event docs match contract Rust sources (default).",
    )
    mode.add_argument(
        "--write",
        "--generate",
        dest="write",
        action="store_true",
        help="Regenerate Contract-events.md and onchain/docs/event-schema.md.",
    )
    args = parser.parse_args()

    extracted: dict[str, list[ExtractedEvent]] = {}
    for contract_name, _label, rust_path in CONTRACTS:
        if not rust_path.exists():
            print(f"error: missing contract source {rust_path}", file=sys.stderr)
            return 1
        extracted[contract_name] = extract_contract_events(contract_name, rust_path)

    errors = validate_against_registry(extracted)
    if errors:
        for err in errors:
            print(f"❌ {err}", file=sys.stderr)
        return 1

    expected_schema_doc = render_event_schema_md(extracted)
    expected_root_doc = render_root_contract_events_md(extracted)

    if args.write:
        EVENT_SCHEMA_DOC.write_text(expected_schema_doc, encoding="utf-8")
        ROOT_EVENTS_DOC.write_text(expected_root_doc, encoding="utf-8")
        print(
            f"✅ Wrote {ROOT_EVENTS_DOC.relative_to(REPO_ROOT)} and "
            f"{EVENT_SCHEMA_DOC.relative_to(REPO_ROOT)} "
            f"({sum(len(v) for v in extracted.values())} contract events)."
        )
        return 0

    stale_files: list[Path] = []
    for doc_path, expected in (
        (ROOT_EVENTS_DOC, expected_root_doc),
        (EVENT_SCHEMA_DOC, expected_schema_doc),
    ):
        current = doc_path.read_text(encoding="utf-8") if doc_path.exists() else ""
        if current != expected:
            stale_files.append(doc_path)

    if stale_files:
        rels = ", ".join(str(p.relative_to(REPO_ROOT)) for p in stale_files)
        print(
            f"❌ Contract event documentation is out of date: {rels}\n"
            "Run `python3 scripts/check-contract-events.py --write` and commit the updated files.",
            file=sys.stderr,
        )
        return 1

    print(
        f"✅ Contract event documentation is up to date "
        f"({sum(len(v) for v in extracted.values())} events verified across {len(CONTRACTS)} contracts)."
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
