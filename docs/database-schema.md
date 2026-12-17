# Database schema and migrations

StellarHunts stores durable game state in PostgreSQL through TypeORM. The
core domain is defined by the baseline migration
`backend/src/database/migrations/1690000000000-create-core-tables.ts` and the
matching entity classes under `backend/src/`.

## Entity-relationship diagram

```mermaid
erDiagram
    USERS {
        uuid id PK
        varchar(100) name
        varchar(20) username UK
        varchar(255) email UK
        varchar password
        boolean isActive
        timestamp lastLoginAt UK
        varchar walletAddress
        text bio
        varchar avatarUrl
        timestamp createdAt
        timestamp updatedAt
    }

    PUZZLES {
        uuid id PK
        varchar(255) title
        text description
        varchar(50) difficulty
        varchar(255) hint
        text solution
        varchar(255) rewardId
        boolean isActive
        timestamp createdAt
        timestamp updatedAt
    }

    PUZZLE_COMPLETIONS {
        uuid id PK
        varchar(128) user_id FK
        varchar(255) puzzle_id FK
        timestamp completed_at
        timestamp created_at
    }

    REWARD {
        uuid id PK
        varchar(255) name
        text description
        reward_type_enum type
        jsonb metadata
        varchar(255) challengeId
        boolean isActive
        integer maxClaims
        integer currentClaims
        timestamp createdAt
        timestamp updatedAt
    }

    REWARD_CLAIMS {
        uuid id PK
        varchar(255) claimKey UK
        varchar(128) userId FK
        uuid rewardId FK
        varchar(255) challengeId
        timestamp claimDate
        varchar(255) transactionHash
        varchar(50) status
    }

    USERS ||--o{ PUZZLE_COMPLETIONS : "completes"
    PUZZLES ||--o{ PUZZLE_COMPLETIONS : "is completed in"
    USERS ||--o{ REWARD_CLAIMS : "claims"
    REWARD ||--o{ REWARD_CLAIMS : "is claimed as"
```

### Relationship notes

- `reward_claims.rewardId` is an enforced foreign key to `reward.id`
  (`ON DELETE CASCADE`).
- `puzzle_completions` and `reward_claims` store the acting user identifier
  as an opaque `varchar(128)`, matching the current entities. Those columns
  intentionally do not carry a database foreign key because progress can be
  recorded for wallet-authenticated identities before a `users` row exists.
  The relationships above are therefore logical for the actor columns.
- `puzzle_completions` has a unique index on `(user_id, puzzle_id)`, so a
  player can complete a puzzle once.
- `reward_claims` has a unique index on `(userId, rewardId)`, which is the
  final guard against duplicate claims when two requests race.

## Tables

| Table | Purpose | Key constraints |
|-------|---------|-----------------|
| `users` | Player accounts, credentials, and linked wallet address | Unique `username`, `email`, `lastLoginAt` |
| `puzzles` | Off-chain puzzle content and answer material | Index on `(isActive, difficulty)` for discovery |
| `puzzle_completions` | Per-player puzzle completion history | Unique `(user_id, puzzle_id)` |
| `reward` | Reward catalogue keyed by the challenge it belongs to | Index on `(challengeId, isActive)` |
| `reward_claims` | Reward claim ledger | Unique `(userId, rewardId)`, FK to `reward` |

Enum type: `reward_type_enum` with values `nft`, `token`, `badge`, `points`.

## Runtime entity migration coverage & schema strategy

`AppModule` configures `autoLoadEntities: true`, loading every entity registered via `TypeOrmModule.forFeature(...)` across feature modules. To eliminate schema drift and reliance on `synchronize`, migrations cover the complete runtime entity surface:

| Migration | Tables / Objects Covered |
|-----------|--------------------------|
| `1690000000000-create-core-tables.ts` | `users`, `puzzles`, `puzzle_completions`, `reward`, `reward_claims` |
| `1700000000000-create-contents-table.ts` | `contents` |
| `1730000000000-add-unique-wallet-address.ts` | `UQ_USERS_WALLET_ADDRESS` constraint on `users` |
| `1730000001000-create-achievement-tables.ts` | `achievement`, `player_achievement` |
| `1735000000000-create-wallet-auth-tables.ts` | `wallet_challenges`, `wallet_sessions` |
| `1740000000000-validate-puzzle-difficulty.ts` | `CHK_PUZZLES_DIFFICULTY` check constraint on `puzzles` |
| `1745000000000-create-remaining-runtime-tables.ts` | `activity`, `admins`, `analytic`, `analytic_events`, `analytics_events`, `puzzle_stats_mv`, `api_keys`, `audit_logs`, `badges`, `user_badges`, `content_ratings`, `daily_reward_logs`, `indexed_events`, `feedback`, `geostat`, `hint`, `in_app_notifications`, `maintenance_config`, `milestone_templates`, `user_milestones`, `user_progress`, `puzzle_matches`, `puzzle_queue`, `nft_listing`, `nft_trade_offer`, `outbox_events`, `progress`, `promo_codes`, `promo_code_redemptions`, `puzzle_access_logs`, `categories`, `category_puzzles`, `puzzle_categories`, `puzzle_dependencies`, `draft_puzzles`, `forked_puzzles`, `puzzle_reviews`, `review_moderation`, `puzzle_answer_attempts`, `puzzle_submission`, `puzzle_test_cases`, `validation_results`, `puzzle_translations`, `puzzle_versions`, `quizzes`, `quiz_questions`, `quiz_options`, `referral_codes`, `referral_invites`, `referral_bonuses`, `report`, `prize_pools`, `prize_pool_payouts`, `sessions`, `streaks`, `streak_activities`, `time_trials`, `activity_logs`, `user_inventory_badges`, `nfts`, `inventory`, `user_rank`, `reactions`, `report_cards`, `user_settings`, `token_history`, `wallet`, plus `reward_claims.dedupeKey` and extended `puzzles` columns |

> **Excluded / placeholder classes**:
> - `src/game-mechanic/entities/*` are unwired prototype classes excluded from `AppModule` and `LEGACY_ENTITY_DIRS` (`entity-registration.ts`).
> - `PuzzleComment` (`puzzle-comment.entity.ts`) and `RewardShop` (`reward-shop.entity.ts`) are non-decorated in-memory stubs without `@Entity()` decorators and do not map to database tables.

### Production schema safety (`synchronize` disabled)

Production deployments enforce `synchronize: false` at three layers:
1. **Startup validation (`src/config/config.validation.ts`)**: `DATABASE_SYNC` defaults to `false` and rejects `DATABASE_SYNC=true` at boot when `NODE_ENV=production`.
2. **Database config (`config/database.config.ts`)**: Evaluates `process.env.NODE_ENV !== 'production' && process.env.DATABASE_SYNC === 'true'`.
3. **TypeORM factory (`src/app.module.ts` & `src/database/data-source.ts`)**: Explicitly guards `synchronize` behind `NODE_ENV !== 'production'`, while `AppDataSource` hardcodes `synchronize: false`.

Deployments must apply schema changes either as a pre-deploy step (`npm --prefix backend run db:migrate`) or via `DATABASE_MIGRATIONS_RUN=true`.

## Running migrations

Migrations are **versioned by the timestamp prefix in the filename** and run
in ascending order. The file name and the exported class name must both end
with the same timestamp (`<timestamp>-<description>.ts` /
`<Description><timestamp>`).

```bash
cd backend

# Apply every pending migration
npm run db:migrate

# Inspect applied / pending migrations
npm run db:migrations

# Roll back the most recent migration
npm run db:migrate:revert
```

The CLI uses `backend/src/database/data-source.ts`, which reads the same
`DATABASE_*` variables as the application. Never enable
`DATABASE_SYNC=true` against a database whose schema is migration-managed;
`DATABASE_SYNC` is for throwaway local databases only.

### Adding a migration

1. Create `backend/src/database/migrations/<epoch-ms>-<description>.ts`
   (or a feature-local `migrations/` directory on the same convention).
2. Implement `up()` and a symmetric `down()`; both use the `QueryRunner` API.
3. Use the timestamp of the change, not a placeholder such as `xxxx-`, so
   ordering is deterministic.
4. Run `npm run db:migrate` followed by `npm run db:migrate:revert` on an
   empty database to prove both directions.
5. Update this document and the ER diagram if tables or relationships change.

## Seed data

The core seed is additive and idempotent. It inserts a demo player, three
puzzles, two rewards, two completions, and one reward claim using stable IDs,
so repeat runs do not duplicate rows.

```bash
cd backend
npm run db:seed        # after npm run db:migrate
# or both in one step
npm run db:setup
```

| Variable | Default | Purpose |
|----------|---------|---------|
| `SEED_DEMO_PASSWORD` | `DemoPassw0rd!` | Password for the `demo_player` account; override for any shared environment |
| `SEED_ALLOW_PRODUCTION` | unset | The script refuses to run with `NODE_ENV=production` unless this is `true` |

Demo credentials after seeding: username `demo_player`, password from
`SEED_DEMO_PASSWORD` (or the default above). Change or remove the account
before exposing an environment publicly.

## Related documentation

- [Architecture](architecture.md#database) — where the database sits in the
  system and how modules register entities.
- [API conventions](api-conventions.md) — route prefixes used by the
  endpoints that read and write these tables.
